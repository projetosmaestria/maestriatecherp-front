import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, qtd, moeda, dataBr, base } from "../../../helpers/acoes_registro.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { buscarOrdemProducao } from "../../../helpers/buscas/ordem_producao.js";
import { buscarProduto, textoProduto } from "../../../helpers/buscas/produto.js";
import { distribuirLotes, resumoLotes } from "../../../helpers/buscas/lote_serie.js";
import { avisoPermissao } from "../../../helpers/permissao.js";

/*
 * PPCP > Ajuste de empenho (1038), tela de operação por ordem de produção (desktop PCP/AjustesEmpenho.pas).
 *   Componentes: utilizado, perdido e setor por item (gravados juntos no "Salvar", PUT /ordens_producao/:id/empenho),
 *     "Utilizado = quantidade" na linha e em todos, lotes/séries pela distribuição compartilhada (sugestão FIFO da API),
 *     incluir, trocar e excluir componente (na hora, 1038.03). As alterações ainda não salvas continuam na tela depois
 *     dessas ações (a lista é recarregada e as edições reaplicadas).
 *   Motivos de perda: registrar e remover (na hora, 1038.04); a perda apontada na operação só sai pelo apontamento (409).
 *   Histórico agrupado (componentes, perdas e a OP) e custos previsto × real.
 * Sem permissão nada some: o clique mostra o aviso (bloqueio_permissao na view e data-aviso-* da .tela); a API confere
 * de novo. OP encerrada abre só para leitura.
 */

const id = Number($(".tela").data("id")) || 0;
const url = (resto = "") => `/ordens_producao/${id}/empenho${resto}`;
const num = (v) => {
    const n = typeof v === "number" ? v : parseFloat(String(v ?? "").replace(",", "."));
    return Number.isFinite(n) ? n : 0;
};
const arred = (v) => Math.round(num(v) * 1e7) / 1e7;
const casas = (v) => (String(v).includes("e") ? 99 : (String(v).split(".")[1] || "").length);
const chave = (c) => `${c.item}:${c.produto}`;
const dataHora = (d) => (d ? `${dataBr(String(d).slice(0, 10))}${String(d).length > 10 ? ` ${String(d).slice(11, 16)}` : ""}` : "");

let dados = null;
// Edições ainda não salvas, por "item:produto": { utilizado, perdido, setor, lotes } (lotes = [{ lote_serie_id, lote, serie, quantidade, tipo }])
const edicoes = new Map();

/* ------------------------------------------------------------------ escolha da OP (menu) */

function abrirBuscaOp() {
    buscarOrdemProducao({
        titulo: "Ajuste de empenho: escolher a ordem de produção",
        aoSelecionar: (o) => { location.href = `${base()}/ppcp/production_orders/${encodeURIComponent(o.codigo)}/empenho`; },
    });
}

/* ------------------------------------------------------------------ valores e regras da tela */

function valores(c) {
    const e = edicoes.get(chave(c)) || {};
    return {
        utilizado: e.utilizado !== undefined ? e.utilizado : num(c.utilizado),
        perdido: e.perdido !== undefined ? e.perdido : num(c.perdido),
        setor: e.setor !== undefined ? e.setor : Number(c.setor) || 0,
        lotesEditados: e.lotes !== undefined ? e.lotes : null,
    };
}

/** Lotes que valem para o componente: os escolhidos na tela; senão os gravados (só no mesmo setor). */
function lotesEfetivos(c) {
    const v = valores(c);
    if (v.lotesEditados) return v.lotesEditados;
    return Number(v.setor) === Number(c.setor) ? (c.lotes || []) : [];
}

function lotesPendentes(c) {
    if (!c.lote_serie) return false;
    const v = valores(c);
    const total = arred(v.utilizado + v.perdido);
    const soma = arred(lotesEfetivos(c).reduce((s, l) => s + num(l.quantidade), 0));
    return total > 0 && Math.abs(soma - total) > 0.000001;
}

function alterado(c) {
    const v = valores(c);
    return arred(v.utilizado) !== arred(c.utilizado) || arred(v.perdido) !== arred(c.perdido) || Number(v.setor) !== Number(c.setor) || !!v.lotesEditados;
}

/** Passa do estoque do setor? (só se dá para saber no setor gravado; o estoque de outro setor vem ao salvar, nos avisos) */
function acimaDoEstoque(c) {
    const v = valores(c);
    // Ordem encerrada: o estoque já foi baixado, a comparação não vale mais
    if (dados.somente_leitura || !v.setor || Number(v.setor) !== Number(c.setor)) return false;
    const aBaixar = Math.max(0, arred(v.utilizado + v.perdido - num(c.baixado_perda)));
    return aBaixar > num(c.estoque_setor) + 0.000001;
}

const haAlteracoes = () => !!dados && dados.componentes.some(alterado);

/* ------------------------------------------------------------------ desenho */

function setoresDe(atual) {
    const meus = dados.setores || [];
    if (!Number(atual) || meus.some((s) => Number(s.codigo) === Number(atual))) return meus;
    return [...meus, ...(dados.todos_setores || []).filter((s) => Number(s.codigo) === Number(atual))];
}

const opcoesSetor = (lista, atual) => `<option value="0">—</option>${lista.map((s) => `<option value="${s.codigo}"${Number(s.codigo) === Number(atual) ? " selected" : ""}>${escapar(s.nome)}</option>`).join("")}`;

function infoHtml(c) {
    const v = valores(c);
    const un = escapar(c.unidade || "");
    const partes = [];
    if (!c.cadastrado) partes.push('<span class="badge badge-danger">Produto não cadastrado</span>');
    if (v.setor && Number(v.setor) === Number(c.setor)) {
        partes.push(`<span class="badge ${acimaDoEstoque(c) ? "badge-danger" : "badge-light border"}" title="Estoque do componente no setor">Estoque no setor: ${qtd(c.estoque_setor)} ${un}</span>`);
    } else if (v.setor) {
        partes.push('<span class="badge badge-light border">Setor trocado: o estoque é conferido ao salvar</span>');
    }
    if (num(c.baixado_perda) > 0) partes.push(`<span class="badge badge-warning" title="Perda apontada na operação, já baixada do estoque: o perdido não fica menor que isso">Já baixado como perda: ${qtd(c.baixado_perda)}</span>`);
    if (c.lote_serie) {
        const lotes = lotesEfetivos(c);
        if (lotesPendentes(c)) partes.push(`<span class="badge badge-warning">Lotes/séries: ${lotes.length ? `${escapar(resumoLotes(agrupar(lotes)))} · não somam o utilizado + perdido` : "não informados"}</span>`);
        else if (lotes.length) partes.push(`<span class="badge badge-info">Lotes/séries: ${escapar(resumoLotes(agrupar(lotes)))}</span>`);
        else partes.push('<span class="badge badge-light border">Controla lote/série</span>');
    }
    return partes.join("");
}

function linhaHtml(c) {
    const v = valores(c);
    const leitura = dados.somente_leitura;
    const desab = leitura ? "disabled" : "";
    const k = escapar(chave(c));
    const avisoComp = avisoPermissao("componentes");
    const acaoComp = (acao, icone, texto, classe = "") => `<a class="dropdown-item ${classe}" href="#" ${avisoComp ? `data-sem-permissao="${escapar(avisoComp)}"` : `data-acao="${acao}"`}><i class="fas ${icone} fa-fw mr-2 text-muted"></i>${texto}</a>`;
    const menu = leitura ? "" : `
        <div class="dropdown">
            <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false" title="Mais ações do componente" aria-label="Mais ações do componente"><i class="fas fa-ellipsis-v"></i></button>
            <div class="dropdown-menu dropdown-menu-right">
                ${acaoComp("trocar", "fa-exchange-alt", "Trocar o produto")}
                ${acaoComp("quantidade", "fa-sort-numeric-up", "Alterar a quantidade prevista")}
                <div class="dropdown-divider"></div>
                ${acaoComp("excluir", "fa-trash-alt", "Excluir o componente", "text-danger")}
            </div>
        </div>`;
    return `
        <div class="emp${acimaDoEstoque(c) ? " acima" : ""}${alterado(c) ? " alterado" : ""}" data-chave="${k}">
            <div class="emp-produto">
                <div class="grid-titulo">${escapar(c.descricao || `Produto ${c.produto}`)}</div>
                <div class="grid-subtitulo">Item ${escapar(c.item)} · cód. ${escapar(c.produto)} · quantidade <strong class="grid-numero">${qtd(c.previsto, 4)}</strong> ${escapar(c.unidade || "")} · custo ${moeda(c.custo)}</div>
                <div class="emp-info">${infoHtml(c)}</div>
            </div>
            <div class="emp-setor">
                <label class="emp-rotulo" for="setor_${k}">Setor</label>
                <select class="form-control" id="setor_${k}" data-campo="setor" aria-label="Setor" ${desab}>${opcoesSetor(setoresDe(v.setor), v.setor)}</select>
            </div>
            <div>
                <label class="emp-rotulo" for="utilizado_${k}">Utilizado</label>
                <div class="emp-util">
                    <input type="number" min="0" step="any" class="form-control text-right" id="utilizado_${k}" data-campo="utilizado" value="${v.utilizado}" aria-label="Utilizado" inputmode="decimal" ${desab}>
                    ${leitura ? "" : '<button type="button" class="btn btn-outline-secondary" data-acao="igualar" title="Utilizado = quantidade prevista" aria-label="Utilizado igual à quantidade prevista"><i class="fas fa-equals"></i></button>'}
                </div>
            </div>
            <div>
                <label class="emp-rotulo" for="perdido_${k}">Perdido</label>
                <input type="number" min="0" step="any" class="form-control text-right" id="perdido_${k}" data-campo="perdido" value="${v.perdido}" aria-label="Perdido" inputmode="decimal" ${desab}>
            </div>
            <div class="emp-acoes">
                ${c.lote_serie && !leitura ? '<button type="button" class="btn btn-outline-secondary" data-acao="lotes" title="Escolher os lotes/séries"><i class="fas fa-layer-group mr-1"></i>Lotes</button>' : ""}
                ${menu}
            </div>
        </div>`;
}

function desenharComponentes() {
    const lista = dados.componentes;
    $("#resumo_componentes").text(`· ${lista.length} ${lista.length === 1 ? "item" : "itens"}`);
    $("#lista_componentes").html(lista.length
        ? `<div class="emp cabecalho"><div>Componente</div><div>Setor</div><div class="text-right">Utilizado</div><div class="text-right">Perdido</div><div></div></div>${lista.map(linhaHtml).join("")}`
        : '<p class="text-muted mb-0">Esta ordem não tem componentes.</p>');
    totais();
}

function totais() {
    const previsto = dados.componentes.reduce((s, c) => s + num(c.custo) * num(c.previsto), 0);
    const real = dados.componentes.reduce((s, c) => { const v = valores(c); return s + num(c.custo) * (num(v.utilizado) + num(v.perdido)); }, 0);
    $("#custo_previsto").text(moeda(previsto));
    $("#custo_real").text(moeda(real));
    $("#custo_diferenca").text(moeda(real - previsto)).toggleClass("text-danger", real - previsto > 0.005).toggleClass("text-success", real - previsto < -0.005);
}

function desenharPerdas() {
    const perdas = dados.perdas || [];
    $("#resumo_perdas").text(perdas.length ? `· ${perdas.length}` : "");
    const avisoPerdas = avisoPermissao("perdas");
    const leitura = dados.somente_leitura;
    $("#lista_perdas").html(perdas.length
        ? `<div class="perdas-lista">${perdas.map((p) => `
            <div class="perda" data-item="${p.item}">
                <div><div class="grid-titulo">${escapar(p.descricao || `Produto ${p.produto}`)}</div>
                    <div class="grid-subtitulo">Perda ${p.item}${p.data_hora ? ` · ${dataHora(p.data_hora)}` : ""} · cód. ${escapar(p.produto)}${p.origem === "apontamento" ? ` · <span class="badge badge-warning">Apontada na operação${p.baixada ? ", já baixada" : ""}</span>` : ""}</div></div>
                <div><div>${escapar(p.motivo_descricao || `Motivo ${p.motivo}`)}</div>
                    <div class="grid-subtitulo">Destino: ${p.destino && p.destino !== p.produto ? `${escapar(p.destino)} - ${escapar(p.destino_descricao)}` : "o próprio componente"}</div></div>
                <div class="text-right"><strong class="grid-numero text-danger">${qtd(p.quantidade, 4)}</strong>${p.lote ? `<div class="grid-subtitulo">Lote ${escapar(p.lote)}</div>` : ""}</div>
                <div class="text-right">${leitura ? "" : `<button type="button" class="btn btn-sm btn-outline-danger" ${avisoPerdas ? `data-sem-permissao="${escapar(avisoPerdas)}"` : 'data-acao="remover-perda"'} title="Remover a perda" aria-label="Remover a perda ${p.item}"><i class="fas fa-trash-alt"></i></button>`}</div>
            </div>`).join("")}</div>`
        : '<p class="text-muted mb-0">Nenhuma perda registrada nesta ordem.</p>');
    const comp = dados.componentes.map((c) => `<option value="${c.item}">Item ${c.item} - ${escapar(c.descricao || c.produto)}</option>`).join("");
    const atual = $("#perda_componente").val();
    $("#perda_componente").html(`<option value="">Selecione</option>${comp}`).val(atual && dados.componentes.some((c) => String(c.item) === atual) ? atual : "");
    const motivoAtual = $("#perda_motivo").val();
    $("#perda_motivo").html(`<option value="">Selecione</option>${(dados.motivos || []).map((m) => `<option value="${m.codigo}">${escapar(m.descricao)}</option>`).join("")}`).val(motivoAtual || "");
}

function desenharCabecalho() {
    const d = dados;
    const un = escapar(d.produto.unidade || "");
    const situacao = d.situacao === "E" ? '<span class="badge badge-success">Encerrada</span>' : '<span class="badge badge-primary">Aberta</span>';
    $("#subtitulo_empenho").text(`${d.produto.codigo} - ${d.produto.descricao} · ${qtd(d.quantidade, 4)} ${d.produto.unidade || ""}`.trim());
    $("#selo_situacao").html(situacao);
    $("#op_produto").text(d.produto.descricao || `Produto ${d.produto.codigo}`);
    $("#op_produto_detalhe").text(`Cód. ${d.produto.codigo}`);
    $("#op_quantidade").html(`${qtd(d.quantidade, 4)} ${un}`);
    $("#op_situacao").html(situacao);
    $("#op_lote").text(d.lote || "—");
    $("#op_cod_producao").text(d.cod_producao || "—");
    $("#op_inicio").text(dataHora(d.inicio) || "—");
    $("#op_termino").text(dataHora(d.termino) || "—");
    $("#aviso_leitura").toggleClass("d-none", !d.somente_leitura).html(d.somente_leitura ? `<i class="fas fa-lock mr-1"></i>${escapar(d.aviso_somente_leitura)}` : "");
    $(".edicao-empenho, #btn_salvar").toggleClass("d-none", !!d.somente_leitura);
    if (d.somente_leitura) $("#painel_incluir").addClass("d-none");
}

function desenharAvisos(avisos) {
    const lista = (avisos || []).filter(Boolean);
    $("#avisos_empenho").toggleClass("d-none", !lista.length)
        .html(lista.length ? `<strong><i class="fas fa-exclamation-triangle mr-1"></i>Confira antes de encerrar a ordem:</strong><ul class="mb-0 mt-1 small">${lista.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul>` : "");
}

function desenhar() {
    desenharCabecalho();
    desenharComponentes();
    desenharPerdas();
    desenharAvisos(dados.avisos);
}

/* ------------------------------------------------------------------ carga */

async function carregar() {
    const r = await api_requisicao("GET", url());
    if (!r.ok) {
        $("#carregando_empenho").addClass("d-none");
        if (!dados) {
            $("#erro_empenho").removeClass("d-none").text(r.mensagem && r.status !== 403 ? r.mensagem : (r.status === 403 ? "Você não tem permissão para consultar o ajuste de empenho." : "Não foi possível carregar o ajuste de empenho agora."));
            $("#subtitulo_empenho").text("");
        }
        avisarErroApi(r, "Ajuste de empenho");
        return false;
    }
    dados = r.dados;
    // Edições de itens que não existem mais (excluídos ou trocados) deixam de valer
    const chaves = new Set(dados.componentes.map(chave));
    [...edicoes.keys()].forEach((k) => { if (!chaves.has(k)) edicoes.delete(k); });
    $("#carregando_empenho").addClass("d-none");
    $("#form-empenho").removeClass("d-none");
    desenhar();
    return true;
}

/* ------------------------------------------------------------------ edição dos componentes */

const componentePorChave = (k) => dados.componentes.find((c) => chave(c) === String(k));

function editar(c, campo, valor) {
    const e = { ...(edicoes.get(chave(c)) || {}) };
    e[campo] = valor;
    // Lotes escolhidos em outro setor não valem mais
    if (campo === "setor" && e.lotes) delete e.lotes;
    edicoes.set(chave(c), e);
}

function atualizarLinha(c) {
    const $l = $(`.emp[data-chave="${CSS.escape(chave(c))}"]`);
    $l.toggleClass("acima", acimaDoEstoque(c)).toggleClass("alterado", alterado(c));
    $l.find(".emp-info").html(infoHtml(c));
    totais();
}

/** Soma por lote (a distribuição compartilhada não separa utilizado de perdido). */
function agrupar(lotes) {
    const mapa = new Map();
    (lotes || []).forEach((l) => {
        const id = Number(l.lote_serie_id);
        const atual = mapa.get(id) || { lote_serie_id: id, lote: l.lote || "", serie: l.serie || "", quantidade: 0 };
        atual.quantidade = arred(atual.quantidade + num(l.quantidade));
        mapa.set(id, atual);
    });
    return [...mapa.values()];
}

/** Divide os lotes escolhidos em utilizado (U) e perdido (P), na ordem da escolha: primeiro o utilizado. */
function dividir(lotes, utilizado) {
    let restante = arred(utilizado);
    const saida = [];
    lotes.forEach((l) => {
        const q = arred(l.quantidade);
        const u = Math.min(q, Math.max(0, restante));
        restante = arred(restante - u);
        if (u > 0) saida.push({ lote_serie_id: Number(l.lote_serie_id), lote: l.lote || "", serie: l.serie || "", quantidade: arred(u), tipo: "U" });
        if (q - u > 0.0000001) saida.push({ lote_serie_id: Number(l.lote_serie_id), lote: l.lote || "", serie: l.serie || "", quantidade: arred(q - u), tipo: "P" });
    });
    return saida;
}

async function escolherLotes(c) {
    const v = valores(c);
    const total = arred(v.utilizado + v.perdido);
    if (!Number(v.setor) || !(total > 0)) {
        Swal.fire({ icon: "info", title: "Lotes do componente", text: "Informe o setor e o utilizado (ou o perdido) do componente antes de escolher os lotes.", confirmButtonColor: "#3d5170" });
        return;
    }
    let atuais = agrupar(lotesEfetivos(c));
    if (!atuais.length) {
        // Sem escolha: começa pela sugestão da API (os separados para a ordem e depois os mais antigos com saldo no setor)
        const r = await api_requisicao("GET", url(`/componentes/${encodeURIComponent(c.item)}/lotes?${new URLSearchParams({ setor: v.setor })}`));
        if (!r.ok) { avisarErroApi(r, "Lotes do componente"); return; }
        const nomes = new Map((r.dados.lotes || []).map((l) => [Number(l.lote_serie_id), l]));
        atuais = (r.dados.sugestao || []).map((s) => ({ ...s, lote: (nomes.get(Number(s.lote_serie_id)) || {}).lote || "", serie: (nomes.get(Number(s.lote_serie_id)) || {}).serie || "" }));
        if (num(r.dados.falta) > 0) toastr["warning"](`Os lotes com saldo no setor não cobrem a quantidade: faltam ${qtd(r.dados.falta, 4)}.`, "Lotes do componente");
    }
    const escolhidos = await distribuirLotes({ produto: { codigo: c.produto, descricao: c.descricao }, quantidade: total, unidade: c.unidade || "", setor: v.setor, entSai: "S", lotes: atuais, ordem: { producao: dados.codigo, item: c.item } });
    if (!escolhidos) return;
    editar(c, "lotes", dividir(escolhidos, v.utilizado));
    atualizarLinha(c);
}

/* ------------------------------------------------------------------ salvar */

function pendenciasDoAjuste() {
    const pendentes = [];
    const decimais = dados.parametros && dados.parametros.decimais !== null && dados.parametros.decimais !== undefined ? Number(dados.parametros.decimais) : null;
    dados.componentes.forEach((c) => {
        const v = valores(c);
        const nome = `Item ${c.item} - ${c.descricao || c.produto}`;
        const k = CSS.escape(chave(c));
        const sel = (campo) => `.emp[data-chave="${k}"] [data-campo="${campo}"]`;
        if (v.utilizado < 0) pendentes.push([`${nome}: o utilizado não pode ser negativo.`, sel("utilizado")]);
        if (v.perdido < 0) pendentes.push([`${nome}: o perdido não pode ser negativo.`, sel("perdido")]);
        if (decimais !== null && (casas(v.utilizado) > decimais || casas(v.perdido) > decimais)) pendentes.push([`${nome}: a quantidade aceita até ${decimais} casa(s) decimal(is).`, sel(casas(v.utilizado) > decimais ? "utilizado" : "perdido")]);
        if (v.utilizado > 0 && !Number(v.setor)) pendentes.push([`${nome}: informe o setor de onde sai o componente.`, sel("setor")]);
        if (num(c.baixado_perda) > 0 && arred(v.perdido) + 0.0000001 < num(c.baixado_perda)) pendentes.push([`${nome}: o perdido não pode ficar menor que o já baixado como perda no apontamento (${qtd(c.baixado_perda, 4)}).`, sel("perdido")]);
        if (dados.parametros && dados.parametros.lote_obrigatorio && alterado(c) && lotesPendentes(c)) pendentes.push([`${nome}: escolha os lotes/séries (a soma tem de ser igual ao utilizado + perdido).`, `.emp[data-chave="${k}"] [data-acao="lotes"]`]);
    });
    return pendentes;
}

async function salvar() {
    if (!dados || dados.somente_leitura) return;
    const pendentes = pendenciasDoAjuste();
    if (pendentes.length) {
        await Swal.fire({ icon: "warning", title: "Confira o ajuste de empenho", returnFocus: false, html: `<ul class="text-left small mb-0">${pendentes.map(([t]) => `<li>${escapar(t)}</li>`).join("")}</ul>`, confirmButtonColor: "#3d5170" });
        $(pendentes[0][1]).first().trigger("focus");
        return;
    }
    const componentes = dados.componentes.filter(alterado).map((c) => {
        const v = valores(c);
        const corpo = { item: c.item, produto: c.produto, utilizado: arred(v.utilizado), perdido: arred(v.perdido), setor: Number(v.setor) || 0 };
        if (v.lotesEditados) corpo.lotes = v.lotesEditados.map((l) => ({ lote_serie_id: l.lote_serie_id, quantidade: l.quantidade, tipo: l.tipo }));
        // Setor trocado: os lotes gravados no setor antigo deixam de valer
        else if (c.lote_serie && Number(v.setor) !== Number(c.setor) && (c.lotes || []).length) corpo.lotes = [];
        return corpo;
    });
    if (!componentes.length) {
        toastr["info"]("Nenhuma alteração para gravar.", "Ajuste de empenho");
        return;
    }
    const r = await api_requisicao("PUT", url(), { componentes });
    if (!r.ok) {
        // 422/409/403 com o texto da API; os dados continuam na tela
        avisarErroApi(r, "Ajuste de empenho não gravado");
        return;
    }
    edicoes.clear();
    await carregar();
    const avisos = (r.dados && r.dados.avisos) || [];
    if (avisos.length) {
        Swal.fire({ icon: "warning", title: "Ajuste gravado, com avisos", html: `<p class="small text-left mb-2">${escapar(r.mensagem)}</p><ul class="text-left small mb-0">${avisos.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul>`, confirmButtonColor: "#3d5170" });
    } else {
        toastr["success"](r.mensagem || "Ajuste de empenho gravado.", "Ajuste de empenho");
    }
}

/* ------------------------------------------------------------------ incluir, trocar e excluir componente */

function limparIncluir() {
    $("#novo_produto, #novo_produto_texto, #novo_quantidade").val("");
    $("#alerta_novo_produto, #alerta_novo_quantidade, #alerta_novo_setor").text("");
}

function abrirIncluir() {
    limparIncluir();
    $("#novo_setor").html(opcoesSetor(dados.setores || [], 0));
    $("#painel_incluir").removeClass("d-none");
    $("#btn_buscar_novo_produto").trigger("focus");
}

async function confirmarIncluir() {
    const produto = Number($("#novo_produto").val()) || 0;
    const quantidade = num($("#novo_quantidade").val());
    const setor = Number($("#novo_setor").val()) || 0;
    $("#alerta_novo_produto").text(produto ? "" : "Escolha o produto.");
    $("#alerta_novo_quantidade").text(quantidade > 0 ? "" : "Informe a quantidade (maior que zero).");
    $("#alerta_novo_setor").text(setor ? "" : "Escolha o setor.");
    const pendentes = [[!produto, "Escolha o produto do componente.", "#btn_buscar_novo_produto"], [!(quantidade > 0), "Informe a quantidade prevista (maior que zero).", "#novo_quantidade"], [!setor, "Escolha o setor de onde sai o componente.", "#novo_setor"]].filter(([falta]) => falta);
    if (pendentes.length) {
        await Swal.fire({ icon: "warning", title: "Confira o componente", returnFocus: false, html: `<ul class="text-left small mb-0">${pendentes.map(([, t]) => `<li>${escapar(t)}</li>`).join("")}</ul>`, confirmButtonColor: "#3d5170" });
        $(pendentes[0][2]).trigger("focus");
        return;
    }
    const r = await api_requisicao("POST", url("/componentes"), { produto, quantidade, setor });
    if (!r.ok) { avisarErroApi(r, "Componente não incluído"); return; }
    $("#painel_incluir").addClass("d-none");
    limparIncluir();
    await carregar();
    toastr["success"](r.mensagem || "Componente incluído.", "Ajuste de empenho");
}

function trocar(c) {
    buscarProduto({
        titulo: `Trocar o componente do item ${c.item}`,
        aoSelecionar: async (p) => {
            if (Number(p.codigo) === Number(c.produto)) return;
            const resp = await Swal.fire({
                icon: "question", title: "Trocar o componente?",
                html: `<p class="small text-left mb-2">Item ${escapar(c.item)}: <strong>${escapar(c.produto)} - ${escapar(c.descricao)}</strong> passa a ser <strong>${escapar(textoProduto(p))}</strong>.</p>
                    <p class="small text-left mb-2">O item recomeça com utilizado e perdido zerados, sem lotes, e com o custo médio atual do produto novo.</p>
                    <label for="troca_quantidade" class="small d-block text-left mb-1">Quantidade prevista</label>
                    <input id="troca_quantidade" type="number" min="0" step="any" class="form-control text-right" value="${num(c.previsto)}">`,
                showCancelButton: true, confirmButtonText: "Trocar", cancelButtonText: "Cancelar", confirmButtonColor: "#3d5170", focusConfirm: false,
                preConfirm: () => {
                    const q = num(document.getElementById("troca_quantidade").value);
                    if (!(q > 0)) { Swal.showValidationMessage("Informe a quantidade prevista (maior que zero)."); return false; }
                    return q;
                },
            });
            if (!resp.isConfirmed) return;
            const r = await api_requisicao("PUT", url(`/componentes/${encodeURIComponent(c.item)}`), { produto: p.codigo, quantidade: resp.value });
            if (!r.ok) { avisarErroApi(r, "Componente não trocado"); return; }
            await carregar();
            toastr["success"](r.mensagem || "Componente trocado.", "Ajuste de empenho");
        },
    });
}

async function alterarQuantidade(c) {
    const resp = await Swal.fire({
        icon: "question", title: "Quantidade prevista",
        html: `<p class="small text-left mb-2">Item ${escapar(c.item)} - ${escapar(c.descricao)}</p>
            <input id="nova_quantidade" type="number" min="0" step="any" class="form-control text-right" value="${num(c.previsto)}" aria-label="Quantidade prevista">`,
        showCancelButton: true, confirmButtonText: "Gravar", cancelButtonText: "Cancelar", confirmButtonColor: "#3d5170", focusConfirm: false,
        didOpen: () => document.getElementById("nova_quantidade").select(),
        preConfirm: () => {
            const q = num(document.getElementById("nova_quantidade").value);
            if (!(q > 0)) { Swal.showValidationMessage("Informe a quantidade prevista (maior que zero)."); return false; }
            return q;
        },
    });
    if (!resp.isConfirmed) return;
    const r = await api_requisicao("PUT", url(`/componentes/${encodeURIComponent(c.item)}`), { quantidade: resp.value });
    if (!r.ok) { avisarErroApi(r, "Quantidade não alterada"); return; }
    await carregar();
    toastr["success"](r.mensagem || "Componente alterado.", "Ajuste de empenho");
}

async function excluir(c) {
    const resp = await Swal.fire({
        icon: "warning", title: "Excluir o componente?",
        html: `<p class="small text-left mb-2">Item ${escapar(c.item)}: <strong>${escapar(c.produto)} - ${escapar(c.descricao)}</strong>.</p><p class="small text-left mb-0">Componente com baixa de estoque, perda registrada ou lote separado não é excluído: nesse caso, zere o utilizado dele.</p>`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar", confirmButtonColor: "#c82333",
    });
    if (!resp.isConfirmed) return;
    const r = await api_requisicao("DELETE", url(`/componentes/${encodeURIComponent(c.item)}`));
    if (!r.ok) { avisarErroApi(r, "Componente não excluído"); return; }
    edicoes.delete(chave(c));
    await carregar();
    toastr["success"](r.mensagem || "Componente excluído.", "Ajuste de empenho");
}

/* ------------------------------------------------------------------ perdas */

function limparPerda() {
    $("#perda_quantidade, #perda_lote, #perda_destino, #perda_destino_texto").val("");
    $("#perda_somar").prop("checked", false);
    $("#alerta_perda_componente, #alerta_perda_motivo, #alerta_perda_quantidade").text("");
}

async function registrarPerda() {
    const item = Number($("#perda_componente").val()) || 0;
    const motivo = Number($("#perda_motivo").val()) || 0;
    const quantidade = num($("#perda_quantidade").val());
    const c = dados.componentes.find((x) => Number(x.item) === item);
    const pendentes = [
        [!c, "Escolha o componente de origem da perda.", "#perda_componente", "#alerta_perda_componente"],
        [!motivo, "Escolha o motivo da perda.", "#perda_motivo", "#alerta_perda_motivo"],
        [!(quantidade > 0), "Informe a quantidade perdida (maior que zero).", "#perda_quantidade", "#alerta_perda_quantidade"],
    ];
    pendentes.forEach(([falta, texto, , alerta]) => $(alerta).text(falta ? texto : ""));
    const faltam = pendentes.filter(([falta]) => falta);
    if (faltam.length) {
        await Swal.fire({ icon: "warning", title: "Confira a perda", returnFocus: false, html: `<ul class="text-left small mb-0">${faltam.map(([, t]) => `<li>${escapar(t)}</li>`).join("")}</ul>`, confirmButtonColor: "#3d5170" });
        $(faltam[0][2]).trigger("focus");
        return;
    }
    const corpo = { item, motivo, quantidade, lote: $("#perda_lote").val().trim() };
    if (Number($("#perda_destino").val())) corpo.produto_destino = Number($("#perda_destino").val());
    const somar = $("#perda_somar").is(":checked");
    if (somar) corpo.perdido_componente = arred(valores(c).perdido + quantidade);
    const r = await api_requisicao("POST", url("/perdas"), corpo);
    if (!r.ok) { avisarErroApi(r, "Perda não registrada"); return; }
    if (somar) {
        // O perdido do componente já foi gravado pela API
        const e = { ...(edicoes.get(chave(c)) || {}) };
        delete e.perdido;
        edicoes.set(chave(c), e);
    }
    limparPerda();
    await carregar();
    toastr["success"](r.mensagem || "Perda registrada.", "Motivos de perda");
}

async function removerPerda(item) {
    const p = (dados.perdas || []).find((x) => Number(x.item) === Number(item));
    if (!p) return;
    const resp = await Swal.fire({
        icon: "warning", title: `Remover a perda ${escapar(item)}?`,
        html: `<p class="small text-left mb-0">${escapar(p.descricao)} · ${qtd(p.quantidade, 4)} · ${escapar(p.motivo_descricao)}. O perdido do componente não muda: ajuste-o na lista de componentes, se precisar.</p>`,
        showCancelButton: true, confirmButtonText: "Remover", cancelButtonText: "Cancelar", confirmButtonColor: "#c82333",
    });
    if (!resp.isConfirmed) return;
    const r = await api_requisicao("DELETE", url(`/perdas/${encodeURIComponent(item)}`));
    if (!r.ok) { avisarErroApi(r, "Perda não removida"); return; }
    await carregar();
    toastr["success"](r.mensagem || "Perda removida.", "Motivos de perda");
}

/* ------------------------------------------------------------------ eventos */

function ligar() {
    $("#lista_componentes").on("input change", "[data-campo]", function () {
        const c = componentePorChave($(this).closest(".emp").data("chave"));
        if (!c) return;
        const campo = $(this).data("campo");
        editar(c, campo, campo === "setor" ? Number($(this).val()) || 0 : num($(this).val()));
        atualizarLinha(c);
    });
    $("#lista_componentes").on("click", "[data-acao]", function (e) {
        e.preventDefault();
        const c = componentePorChave($(this).closest(".emp").data("chave"));
        if (!c) return;
        switch ($(this).data("acao")) {
            case "igualar": {
                const $i = $(this).closest(".emp").find('[data-campo="utilizado"]');
                $i.val(num(c.previsto)).trigger("change");
                break;
            }
            case "lotes": escolherLotes(c); break;
            case "trocar": trocar(c); break;
            case "quantidade": alterarQuantidade(c); break;
            case "excluir": excluir(c); break;
            default: break;
        }
    });
    // "Utilizado = quantidade" em todos os itens (como o desktop, não vale para os que controlam lote/série)
    $("#btn_utilizado_todos").on("click", () => {
        let n = 0;
        dados.componentes.filter((c) => !c.lote_serie).forEach((c) => {
            if (arred(valores(c).utilizado) !== arred(c.previsto)) { editar(c, "utilizado", num(c.previsto)); n += 1; }
        });
        desenharComponentes();
        toastr["info"](n ? `Utilizado igual à quantidade em ${n} ${n === 1 ? "item" : "itens"}. Confira e clique em Salvar.` : "Todos os itens já estão com o utilizado igual à quantidade.", "Ajuste de empenho");
    });
    $("#btn_incluir_componente").on("click", abrirIncluir);
    $("#btn_cancelar_incluir").on("click", () => { $("#painel_incluir").addClass("d-none"); limparIncluir(); });
    $("#btn_confirmar_incluir").on("click", confirmarIncluir);
    $("#btn_buscar_novo_produto, #novo_produto_texto").on("click", () => buscarProduto({
        titulo: "Incluir componente",
        aoSelecionar: (p) => { $("#novo_produto").val(p.codigo); $("#novo_produto_texto").val(textoProduto(p)); $("#alerta_novo_produto").text(""); $("#novo_quantidade").trigger("focus"); },
    }));
    $("#btn_buscar_destino, #perda_destino_texto").on("click", () => buscarProduto({
        titulo: "Produto destino da perda",
        aoSelecionar: (p) => { $("#perda_destino").val(p.codigo); $("#perda_destino_texto").val(textoProduto(p)); },
        aoLimpar: () => $("#perda_destino, #perda_destino_texto").val(""),
        temValor: () => !!$("#perda_destino").val(),
    }));
    $("#btn_limpar_destino").on("click", () => $("#perda_destino, #perda_destino_texto").val(""));
    $("#btn_registrar_perda").on("click", registrarPerda);
    // A mensagem do campo sai quando ele é preenchido
    $("#form_perda, #painel_incluir").on("input change", "input, select", function () { $(this).closest(".form-group").find(".campo-alerta").text(""); });
    $("#lista_perdas").on("click", '[data-acao="remover-perda"]', function () { removerPerda($(this).closest(".perda").data("item")); });
    $("#btn_salvar").on("click", salvar);
    $("#btn_trocar_op").on("click", abrirBuscaOp);
    window.addEventListener("beforeunload", (e) => {
        if (!haAlteracoes()) return;
        e.preventDefault();
        e.returnValue = "";
    });
}

$(async () => {
    if (!id) {
        $("#btn_buscar_op, #btn_trocar_op").on("click", abrirBuscaOp);
        abrirBuscaOp();
        return;
    }
    ligar();
    iniciarHistorico({ endpoint: url("/historico") });
    await carregar();
});
