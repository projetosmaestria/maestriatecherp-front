import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { escapar, dataBr } from "../../helpers/acoes_registro.js";

/*
 * Compras > Parametrização da avaliação de fornecedores (1031): página única com um card por assunto, cada um
 * gravado no seu endpoint (GET/PUT /avaliacao_fornecedor_parametros[/categorias|/faixas|/documentos]):
 *   - categorias de compra: nome, pesos dos 5 critérios (soma 100, ao vivo), padrão, aceita fornecedor não
 *     homologado, ativa, grupos de produto e de serviço, documentos obrigatórios;
 *   - faixas de nota de cada indicador, penalidades e classes;
 *   - documentos da homologação;
 *   - os parâmetros do sistema da avaliação, só para consulta.
 * Sem 1031.02 tudo fica só leitura e os botões mostram o aviso. A API valida (422 com a lista), não exclui o que está
 * em uso (409) e grava o histórico (registro 0: a lista inteira).
 */

const LEITURA = $(".tela").data("leitura") === 1 || $(".tela").data("leitura") === "1";
const desabilitado = LEITURA ? "disabled" : "";
const CRITERIOS = [["qualidade", "Qualidade"], ["prazo", "Prazo / OTIF"], ["preco", "Preço"], ["atendimento", "Atendimento"], ["conformidade", "Conformidade"]];
const INDICADORES_PERCENTUAIS = ["otd", "otif", "aceitacao", "divergencia"];
const PENALIDADES = ["AVARIA", "RECLAMACAO", "LEVE", "MEDIA", "GRAVE"];
const SEM_LIMITE = 999999;

let dados = null;
const originais = { categorias: "", faixas: "", documentos: "" };
let novos = 0;

const num = (v) => {
    const x = parseFloat(String(v ?? "").replace(",", "."));
    return Number.isFinite(x) ? x : NaN;
};
const fmt = (v) => (Number.isFinite(Number(v)) ? String(Number(v)).replace(".", ",") : "");

function negado() {
    const aviso = avisoPermissao("alterar");
    if (!aviso) return false;
    Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#758da6", confirmButtonText: "Entendi" });
    return true;
}

// ---------------------------------------------------------------- Categorias

function opcoesGrupos(lista, marcados) {
    const sel = new Set((marcados || []).map(Number));
    return lista.map((g) => `<option value="${escapar(g.codigo)}" ${sel.has(Number(g.codigo)) ? "selected" : ""}>${escapar(`${g.codigo} - ${g.nome}`)}</option>`).join("");
}

function htmlCategoria(c) {
    const chave = c.id ? `c${c.id}` : `n${++novos}`;
    const pesos = c.pesos || {};
    const docs = (dados.documentos || []).filter((d) => d.ativo !== "N" || (c.documentos || []).includes(d.id));
    return `
        <div class="af-categoria" data-id="${escapar(c.id || "")}" data-chave="${chave}">
            <div class="af-categoria-topo">
                <div class="form-group" style="flex:1 1 220px">
                    <label for="cat_nome_${chave}" class="obrigatorio">Nome</label>
                    <input type="text" id="cat_nome_${chave}" class="form-control af-cat-nome" maxlength="60" value="${escapar(c.nome || "")}" ${desabilitado}>
                </div>
                <div class="form-group">
                    <div class="custom-control custom-radio">
                        <input type="radio" class="custom-control-input af-cat-padrao" name="categoria_padrao" id="cat_padrao_${chave}" ${c.padrao === "S" ? "checked" : ""} ${desabilitado}>
                        <label class="custom-control-label" for="cat_padrao_${chave}" title="Recebe os itens cujo grupo não está ligado a nenhuma categoria">Padrão</label>
                    </div>
                </div>
                <div class="form-group">
                    <div class="custom-control custom-switch">
                        <input type="checkbox" class="custom-control-input af-cat-ativo" id="cat_ativo_${chave}" ${c.ativo !== "N" ? "checked" : ""} ${desabilitado}>
                        <label class="custom-control-label" for="cat_ativo_${chave}">Ativa</label>
                    </div>
                </div>
                <div class="form-group">
                    <div class="custom-control custom-switch">
                        <input type="checkbox" class="custom-control-input af-cat-sem-homologacao" id="cat_hom_${chave}" ${c.permite_sem_homologacao !== "N" ? "checked" : ""} ${desabilitado}>
                        <label class="custom-control-label" for="cat_hom_${chave}" title="Desmarcado: a compra nesta categoria exige fornecedor homologado (etapa da homologação)">Aceita fornecedor não homologado</label>
                    </div>
                </div>
                <div class="form-group ml-auto">
                    <button type="button" class="btn btn-sm btn-light border text-danger af-remover-categoria" title="Remover a categoria" ${LEITURA ? `data-sem-permissao="${escapar(avisoPermissao("alterar"))}"` : ""}>
                        <i class="fas fa-trash-alt"></i><span class="sr-only">Remover</span>
                    </button>
                </div>
            </div>
            <div class="af-pesos">
                ${CRITERIOS.map(([k, r]) => `
                    <div class="form-group">
                        <label for="cat_peso_${k}_${chave}">${r} (%)</label>
                        <input type="number" inputmode="decimal" min="0" max="100" step="0.01" id="cat_peso_${k}_${chave}" class="form-control af-peso" data-criterio="${k}" value="${escapar(fmt(pesos[k] ?? 0).replace(",", "."))}" ${desabilitado}>
                    </div>`).join("")}
                <div class="form-group af-soma-caixa"><span class="small text-muted">Soma dos pesos</span><span class="af-soma" aria-live="polite"></span></div>
            </div>
            <div class="row mt-2">
                <div class="col-12 col-lg-4">
                    <div class="form-group mb-2">
                        <label for="cat_gp_${chave}">Grupos de produto</label>
                        <select id="cat_gp_${chave}" class="form-control af-cat-grupos" data-tipo="P" multiple ${desabilitado}>${opcoesGrupos(dados.grupos_produto || [], c.grupos_produto)}</select>
                    </div>
                </div>
                <div class="col-12 col-lg-4">
                    <div class="form-group mb-2">
                        <label for="cat_gs_${chave}">Grupos de serviço</label>
                        <select id="cat_gs_${chave}" class="form-control af-cat-grupos" data-tipo="S" multiple ${desabilitado}>${opcoesGrupos(dados.grupos_servico || [], c.grupos_servico)}</select>
                    </div>
                </div>
                <div class="col-12 col-lg-4">
                    <div class="form-group mb-2">
                        <label for="cat_docs_${chave}">Documentos obrigatórios</label>
                        <select id="cat_docs_${chave}" class="form-control af-cat-docs" multiple ${desabilitado}>${docs.map((d) => `<option value="${escapar(d.id)}" ${(c.documentos || []).includes(d.id) ? "selected" : ""}>${escapar(d.nome)}</option>`).join("")}</select>
                    </div>
                </div>
            </div>
        </div>`;
}

function ligarSelect2($area) {
    if (!$.fn.select2) return;
    $area.find(".af-cat-grupos").select2({ width: "100%", theme: "bootstrap4", language: "pt-BR", placeholder: "Nenhum grupo", closeOnSelect: false });
    $area.find(".af-cat-docs").select2({ width: "100%", theme: "bootstrap4", language: "pt-BR", placeholder: "Nenhum documento", closeOnSelect: false });
}

function atualizarSoma($cat) {
    const soma = $cat.find(".af-peso").toArray().reduce((s, el) => s + (Number.isFinite(num(el.value)) ? num(el.value) : 0), 0);
    const arred = Math.round(soma * 100) / 100;
    const ok = Math.abs(arred - 100) < 0.001;
    $cat.find(".af-soma").toggleClass("af-soma-ok", ok).toggleClass("af-soma-erro", !ok)
        .text(ok ? "100% ✓" : `${fmt(arred)}% (${arred < 100 ? `faltam ${fmt(Math.round((100 - arred) * 100) / 100)}` : `sobram ${fmt(Math.round((arred - 100) * 100) / 100)}`})`);
}

function desenharCategorias() {
    const $lista = $("#lista_categorias");
    $lista.find(".af-cat-grupos, .af-cat-docs").each(function () { if ($(this).data("select2")) $(this).select2("destroy"); });
    $lista.html((dados.categorias || []).map(htmlCategoria).join("") || '<p class="text-muted">Nenhuma categoria cadastrada.</p>');
    $lista.find(".af-categoria").each(function () { atualizarSoma($(this)); });
    ligarSelect2($lista);
}

function lerCategorias() {
    return $("#lista_categorias .af-categoria").toArray().map((el, i) => {
        const $c = $(el);
        return {
            id: Number($c.data("id")) || 0,
            nome: String($c.find(".af-cat-nome").val() || "").trim(),
            pesos: Object.fromEntries($c.find(".af-peso").toArray().map((p) => [p.dataset.criterio, num(p.value)])),
            permite_sem_homologacao: $c.find(".af-cat-sem-homologacao").is(":checked") ? "S" : "N",
            padrao: $c.find(".af-cat-padrao").is(":checked") ? "S" : "N",
            ativo: $c.find(".af-cat-ativo").is(":checked") ? "S" : "N",
            ordem: i + 1,
            grupos_produto: ($c.find('.af-cat-grupos[data-tipo="P"]').val() || []).map(Number),
            grupos_servico: ($c.find('.af-cat-grupos[data-tipo="S"]').val() || []).map(Number),
            documentos: ($c.find(".af-cat-docs").val() || []).map(Number),
        };
    });
}

/** Pendências das categorias (todas numa mensagem); devolve [mensagens, primeiro campo]. */
function conferirCategorias(lista) {
    const pendentes = [];
    let primeiro = null;
    const $cats = $("#lista_categorias .af-categoria");
    const nomes = new Map();
    lista.forEach((c, i) => {
        const $c = $cats.eq(i);
        const rot = `Categoria ${i + 1}${c.nome ? ` (${c.nome})` : ""}`;
        if (!c.nome) { pendentes.push(`${rot}: informe o nome.`); primeiro = primeiro || $c.find(".af-cat-nome"); }
        else if (nomes.has(c.nome.toLowerCase())) { pendentes.push(`${rot}: já existe outra categoria com esse nome.`); primeiro = primeiro || $c.find(".af-cat-nome"); }
        nomes.set(c.nome.toLowerCase(), true);
        const pesos = Object.values(c.pesos);
        if (pesos.some((p) => !Number.isFinite(p) || p < 0 || p > 100)) { pendentes.push(`${rot}: cada peso deve ficar entre 0 e 100.`); primeiro = primeiro || $c.find(".af-peso").first(); }
        else {
            const soma = Math.round(pesos.reduce((s, p) => s + p, 0) * 100) / 100;
            if (Math.abs(soma - 100) > 0.001) { pendentes.push(`${rot}: a soma dos pesos deve ser 100% (está ${fmt(soma)}%).`); primeiro = primeiro || $c.find(".af-peso").first(); }
        }
    });
    const ativas = lista.filter((c) => c.ativo === "S");
    if (ativas.length && ativas.filter((c) => c.padrao === "S").length !== 1) {
        pendentes.push("Marque uma (e só uma) categoria ativa como padrão: ela recebe os itens cujo grupo não está ligado a nenhuma categoria.");
        primeiro = primeiro || $cats.find(".af-cat-padrao").first();
    }
    return [pendentes, primeiro];
}

// ---------------------------------------------------------------- Faixas, penalidades e classes

function linhaFaixa(ind, f, preco) {
    const semLimite = preco && Number(f.limite) >= SEM_LIMITE;
    const limite = semLimite
        ? `<span class="text-muted" style="min-width:9.6rem">acima das demais</span><input type="hidden" class="af-limite" value="${SEM_LIMITE}">`
        : `<span>${preco ? "até" : "a partir de"}</span><input type="number" inputmode="decimal" step="0.01" min="0" class="form-control form-control-sm af-limite" aria-label="Limite (%)" value="${escapar(f.limite ?? "")}" ${desabilitado}><span>%</span>`;
    return `
        <div class="af-faixa-linha" data-indicador="${ind}">
            ${limite}
            <span>→ nota</span>
            <input type="number" inputmode="decimal" step="0.01" min="0" max="100" class="form-control form-control-sm af-nota-faixa" aria-label="Nota" value="${escapar(f.nota ?? "")}" ${desabilitado}>
            <button type="button" class="btn btn-sm btn-light border af-remover-faixa" title="Remover a faixa" ${LEITURA ? "disabled" : ""}><i class="fas fa-times"></i><span class="sr-only">Remover</span></button>
        </div>`;
}

function desenharFaixas() {
    const faixas = dados.faixas || {};
    const indicadores = dados.indicadores || {};
    const blocos = [...INDICADORES_PERCENTUAIS, "preco"].map((ind) => {
        const preco = ind === "preco";
        const lista = [...(faixas[ind] || [])].sort((a, b) => (preco ? Number(a.limite) - Number(b.limite) : Number(b.limite) - Number(a.limite)));
        return `
            <div class="af-faixa-bloco" data-bloco="${ind}">
                <h3>${escapar(indicadores[ind] || ind)}</h3>
                <div class="af-linhas">${lista.map((f) => linhaFaixa(ind, f, preco)).join("")}</div>
                <button type="button" class="btn btn-link btn-sm px-0 af-adicionar-faixa" data-indicador="${ind}" ${LEITURA ? `data-sem-permissao="${escapar(avisoPermissao("alterar"))}"` : ""}><i class="fas fa-plus mr-1"></i>Adicionar faixa</button>
            </div>`;
    });
    $("#lista_faixas").html(blocos.join(""));

    const pontos = Object.fromEntries((faixas.penalidade || []).map((f) => [String(f.rotulo).toUpperCase(), f.limite]));
    const rotulosPen = dados.penalidades || {};
    $("#lista_penalidades").html(PENALIDADES.map((p) => `
        <div class="af-faixa-linha">
            <label for="pen_${p}" class="mb-0" style="flex:1 1 auto">${escapar(rotulosPen[p] || p)}</label>
            <span>−</span><input type="number" inputmode="decimal" step="0.01" min="0" max="100" id="pen_${p}" class="form-control form-control-sm af-penalidade" data-rotulo="${p}" value="${escapar(pontos[p] ?? 0)}" ${desabilitado}><span>ponto(s)</span>
        </div>`).join(""));

    const classes = Object.fromEntries((faixas.classe || []).map((f) => [String(f.rotulo).toUpperCase(), f.limite]));
    const nomes = { A: "preferencial", B: "aprovado", C: "aprovado com restrição", D: "bloqueado ou em reavaliação" };
    $("#lista_classes").html(["A", "B", "C", "D"].map((c) => `
        <div class="af-faixa-linha">
            <span class="af-classe af-classe-${c}">${c}</span>
            <label for="classe_${c}" class="mb-0" style="flex:1 1 auto">${nomes[c]}: IQF a partir de</label>
            <input type="number" inputmode="decimal" step="0.01" min="0" max="100" id="classe_${c}" class="form-control form-control-sm af-classe-limite" data-rotulo="${c}" value="${escapar(classes[c] ?? "")}" ${desabilitado}>
        </div>`).join(""));
}

function lerFaixas() {
    const faixas = {};
    [...INDICADORES_PERCENTUAIS, "preco"].forEach((ind) => {
        faixas[ind] = $(`#lista_faixas [data-bloco="${ind}"] .af-faixa-linha`).toArray().map((el) => ({
            limite: num($(el).find(".af-limite").val()), nota: num($(el).find(".af-nota-faixa").val()),
        }));
    });
    faixas.penalidade = $("#lista_penalidades .af-penalidade").toArray().map((el) => ({ rotulo: el.dataset.rotulo, limite: num(el.value) }));
    faixas.classe = $("#lista_classes .af-classe-limite").toArray().map((el) => ({ rotulo: el.dataset.rotulo, limite: num(el.value) }));
    return faixas;
}

function conferirFaixas(faixas) {
    const pendentes = [];
    let primeiro = null;
    const indicadores = dados.indicadores || {};
    [...INDICADORES_PERCENTUAIS, "preco"].forEach((ind) => {
        const $bloco = $(`#lista_faixas [data-bloco="${ind}"]`);
        const l = faixas[ind];
        if (!l.length) { pendentes.push(`${indicadores[ind] || ind}: informe ao menos uma faixa.`); primeiro = primeiro || $bloco.find(".af-adicionar-faixa"); return; }
        if (l.some((f) => !Number.isFinite(f.limite) || !Number.isFinite(f.nota) || f.nota < 0 || f.nota > 100)) {
            pendentes.push(`${indicadores[ind] || ind}: cada faixa precisa de um limite e de uma nota entre 0 e 100.`);
            primeiro = primeiro || $bloco.find("input").filter((_, el) => !Number.isFinite(num(el.value))).first();
            if (!primeiro.length) primeiro = $bloco.find(".af-nota-faixa").first();
        } else if (new Set(l.map((f) => f.limite)).size !== l.length) {
            pendentes.push(`${indicadores[ind] || ind}: há dois limites iguais.`);
            primeiro = primeiro || $bloco.find(".af-limite").first();
        }
    });
    if (faixas.penalidade.some((f) => !Number.isFinite(f.limite) || f.limite < 0 || f.limite > 100)) {
        pendentes.push("Penalidades: os pontos ficam entre 0 e 100.");
        primeiro = primeiro || $("#lista_penalidades input").first();
    }
    const c = Object.fromEntries(faixas.classe.map((f) => [f.rotulo, f.limite]));
    if (["A", "B", "C", "D"].some((k) => !Number.isFinite(c[k]) || c[k] < 0 || c[k] > 100)) {
        pendentes.push("Classes: o IQF mínimo de cada classe fica entre 0 e 100.");
        primeiro = primeiro || $("#lista_classes input").first();
    } else if (!(c.A > c.B && c.B > c.C && c.C >= c.D)) {
        pendentes.push("Classes: o IQF mínimo deve diminuir de A para D (ex.: A 85, B 70, C 50, D 0).");
        primeiro = primeiro || $("#classe_A");
    }
    return [pendentes, primeiro];
}

// ---------------------------------------------------------------- Documentos

function htmlDocumento(d) {
    const chave = d.id ? `d${d.id}` : `nd${++novos}`;
    return `
        <div class="form-row align-items-end border-bottom pb-2 mb-2 af-documento" data-id="${escapar(d.id || "")}">
            <div class="col-12 col-md-5 form-group mb-1">
                <label for="doc_nome_${chave}" class="obrigatorio">Documento</label>
                <input type="text" id="doc_nome_${chave}" class="form-control af-doc-nome" maxlength="80" value="${escapar(d.nome || "")}" ${desabilitado}>
            </div>
            <div class="col-6 col-md-2 form-group mb-1">
                <div class="custom-control custom-switch">
                    <input type="checkbox" class="custom-control-input af-doc-validade" id="doc_val_${chave}" ${d.exige_validade !== "N" ? "checked" : ""} ${desabilitado}>
                    <label class="custom-control-label" for="doc_val_${chave}">Exige validade</label>
                </div>
            </div>
            <div class="col-6 col-md-2 form-group mb-1">
                <label for="doc_dias_${chave}">Avisar (dias antes)</label>
                <input type="number" inputmode="numeric" min="0" max="180" step="1" id="doc_dias_${chave}" class="form-control af-doc-dias" value="${escapar(d.dias_aviso ?? 15)}" ${desabilitado}>
            </div>
            <div class="col-6 col-md-2 form-group mb-1">
                <div class="custom-control custom-switch">
                    <input type="checkbox" class="custom-control-input af-doc-ativo" id="doc_ativo_${chave}" ${d.ativo !== "N" ? "checked" : ""} ${desabilitado}>
                    <label class="custom-control-label" for="doc_ativo_${chave}">Ativo</label>
                </div>
            </div>
            <div class="col-6 col-md-1 form-group mb-1 text-right">
                <button type="button" class="btn btn-sm btn-light border text-danger af-remover-documento" title="Remover o documento" ${LEITURA ? `data-sem-permissao="${escapar(avisoPermissao("alterar"))}"` : ""}>
                    <i class="fas fa-trash-alt"></i><span class="sr-only">Remover</span>
                </button>
            </div>
        </div>`;
}

function desenharDocumentos() {
    $("#lista_documentos").html((dados.documentos || []).map(htmlDocumento).join("") || '<p class="text-muted">Nenhum documento cadastrado.</p>');
}

function lerDocumentos() {
    return $("#lista_documentos .af-documento").toArray().map((el, i) => {
        const $d = $(el);
        return {
            id: Number($d.data("id")) || 0,
            nome: String($d.find(".af-doc-nome").val() || "").trim(),
            exige_validade: $d.find(".af-doc-validade").is(":checked") ? "S" : "N",
            dias_aviso: parseInt($d.find(".af-doc-dias").val(), 10) || 0,
            ativo: $d.find(".af-doc-ativo").is(":checked") ? "S" : "N",
            ordem: i + 1,
        };
    });
}

function conferirDocumentos(lista) {
    const pendentes = [];
    let primeiro = null;
    const nomes = new Set();
    const $docs = $("#lista_documentos .af-documento");
    lista.forEach((d, i) => {
        if (!d.nome) { pendentes.push(`Documento ${i + 1}: informe o nome.`); primeiro = primeiro || $docs.eq(i).find(".af-doc-nome"); }
        else if (nomes.has(d.nome.toLowerCase())) { pendentes.push(`Documento ${d.nome}: repetido.`); primeiro = primeiro || $docs.eq(i).find(".af-doc-nome"); }
        nomes.add(d.nome.toLowerCase());
        if (d.dias_aviso < 0 || d.dias_aviso > 180) { pendentes.push(`Documento ${d.nome || i + 1}: o aviso fica entre 0 e 180 dias.`); primeiro = primeiro || $docs.eq(i).find(".af-doc-dias"); }
    });
    return [pendentes, primeiro];
}

// ---------------------------------------------------------------- Parâmetros do sistema (só leitura)

function desenharParametros() {
    const p = dados.parametros || {};
    const sn = (v) => (v ? "Sim" : "Não");
    const itens = [
        ["Usar a avaliação de fornecedores", sn(p.ativa)],
        ["Início do cálculo", p.inicio ? dataBr(p.inicio) : "não informado"],
        ["Janela da avaliação", `${p.janela} meses`],
        ["Peso dos últimos 3 meses", `${p.pesoRecentes}×`],
        ["Mínimo de recebimentos para a nota valer", p.minimo],
        ["Tolerância de atraso", `${p.tolerancia} dia(s)`],
        ["Previsão de entrega obrigatória no pedido de compra", sn(p.previsaoObrigatoria)],
        ["Nota de atendimento obrigatória para quem compra", sn(p.notaAtendimentoObrigatoria)],
        ["Nota de conformidade obrigatória para quem recebe", sn(p.notaConformidadeObrigatoria)],
        ["Exigir aprovação para comprar de fornecedor classe C", sn(p.bloquearC)],
        ["Bloquear compra de fornecedor classe D", sn(p.bloquearD)],
        ["Peso do preço na nota da cotação", `${p.pesoPrecoCotacao}%`],
    ];
    $("#lista_parametros").html(itens.map(([r, v]) => `<dt class="col-12 col-md-7">${escapar(r)}</dt><dd class="col-12 col-md-5">${escapar(v)}</dd>`).join(""));
}

// ---------------------------------------------------------------- Carga, gravação e alterações

const LEITORES = { categorias: lerCategorias, faixas: lerFaixas, documentos: lerDocumentos };
const estado = (card) => JSON.stringify(LEITORES[card]());
const alterados = () => Object.keys(LEITORES).filter((card) => originais[card] !== "" && estado(card) !== originais[card]);

// Cópia do que está gravado (para o "Desfazer" de cada card)
let gravado = null;

function desenharTudo() {
    gravado = JSON.parse(JSON.stringify(dados));
    desenharCategorias();
    desenharFaixas();
    desenharDocumentos();
    desenharParametros();
    Object.keys(LEITORES).forEach((card) => { originais[card] = estado(card); });
}

async function carregar() {
    const r = await api_requisicao("GET", "/avaliacao_fornecedor_parametros");
    if (!r.ok || !r.dados) {
        $("#parametrizacao_status").html(r.status === 403 ? r.mensagem : "Não foi possível carregar a parametrização agora. Tente novamente.");
        return false;
    }
    dados = r.dados;
    $("#parametrizacao_status").addClass("d-none");
    $("#form-parametrizacao").removeClass("d-none");
    desenharTudo();
    return true;
}

function mostrarPendencias(titulo, pendentes, $primeiro) {
    return Swal.fire({
        icon: "warning",
        title: titulo,
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>`,
        confirmButtonColor: "#375265",
        returnFocus: false,
    }).then(() => { if ($primeiro && $primeiro.length) $primeiro.trigger("focus"); });
}

const TITULOS = { categorias: "Categorias de compra", faixas: "Faixas de nota", documentos: "Documentos da homologação" };

/** Grava um card. Devolve true se gravou (ou não havia o que gravar). */
async function salvarCard(card, { silencioso = false } = {}) {
    if (negado()) return false;
    const conferencias = {
        categorias: () => conferirCategorias(lerCategorias()),
        faixas: () => conferirFaixas(lerFaixas()),
        documentos: () => conferirDocumentos(lerDocumentos()),
    };
    const [pendentes, primeiro] = conferencias[card]();
    if (pendentes.length) {
        await mostrarPendencias(`${TITULOS[card]}: revise antes de salvar`, pendentes, primeiro);
        return false;
    }
    const corpo = { categorias: { categorias: lerCategorias() }, faixas: { faixas: lerFaixas() }, documentos: { documentos: lerDocumentos() } }[card];
    const r = await api_requisicao("PUT", `/avaliacao_fornecedor_parametros/${card}`, corpo);
    if (!r.ok) {
        // 422: lista dos problemas; 409: o que está em uso (inative em vez de excluir); 403: caminho da permissão
        if (r.status === 422 && r.dados && Array.isArray(r.dados.problemas) && r.dados.problemas.length) {
            await mostrarPendencias(`${TITULOS[card]}: não foi gravado`, r.dados.problemas, null);
        } else {
            await avisarErroApi(r, `${TITULOS[card]}: não foi gravado`);
        }
        return false;
    }
    // Recarrega tudo (ids das linhas novas, documentos novos na lista das categorias) mantendo os outros cards editados
    const pendentesOutros = alterados().filter((c) => c !== card).map((c) => [c, LEITORES[c]()]);
    const novosDados = await api_requisicao("GET", "/avaliacao_fornecedor_parametros");
    if (novosDados.ok && novosDados.dados) {
        dados = novosDados.dados;
        const anteriores = { ...originais };
        desenharTudo();
        // Cards ainda não salvos voltam com o que o usuário digitou
        pendentesOutros.forEach(([c, valor]) => {
            if (c === "categorias") { dados.categorias = valor; desenharCategorias(); }
            if (c === "documentos") { dados.documentos = valor; desenharDocumentos(); }
            if (c === "faixas") { dados.faixas = Object.fromEntries(Object.entries(valor)); desenharFaixas(); }
            originais[c] = anteriores[c];
        });
    }
    if (!silencioso) toastr["success"](r.mensagem || "Gravado.", "Sucesso");
    return true;
}

$(async function () {
    const ok = await carregar();
    if (!ok) return;

    // Histórico das três listas (a API grava com o registro 0)
    iniciarHistorico({ tabela: "fornecedor_avaliacao_categoria", registroId: 0, secao: "#secao_historico_categorias" });
    iniciarHistorico({ tabela: "fornecedor_avaliacao_faixa", registroId: 0, secao: "#secao_historico_faixas" });
    iniciarHistorico({ tabela: "fornecedor_avaliacao_documento", registroId: 0, secao: "#secao_historico_documentos" });

    $("#lista_categorias").on("input change", ".af-peso", function () { atualizarSoma($(this).closest(".af-categoria")); });

    // Um grupo fica numa categoria só: ao escolher aqui, sai da outra (com aviso)
    $("#lista_categorias").on("select2:select", ".af-cat-grupos", function (e) {
        const valor = String(e.params.data.id);
        const tipo = $(this).data("tipo");
        const $esta = $(this).closest(".af-categoria");
        $(`#lista_categorias .af-cat-grupos[data-tipo="${tipo}"]`).not(this).each(function () {
            const vals = ($(this).val() || []).map(String);
            if (!vals.includes(valor)) return;
            $(this).val(vals.filter((v) => v !== valor)).trigger("change.select2");
            const outra = $(this).closest(".af-categoria").find(".af-cat-nome").val() || "outra categoria";
            toastr["info"](`${e.params.data.text} saiu de "${outra}" e passou para "${$esta.find(".af-cat-nome").val() || "esta categoria"}".`);
        });
    });

    $("#btn_adicionar_categoria").on("click", function () {
        if ($(this).is("[data-sem-permissao]")) return;
        const ativa = !$("#lista_categorias .af-categoria").length;
        const $nova = $(htmlCategoria({ id: 0, nome: "", pesos: { qualidade: 30, prazo: 30, preco: 25, atendimento: 10, conformidade: 5 }, padrao: ativa ? "S" : "N", ativo: "S", permite_sem_homologacao: "S", grupos_produto: [], grupos_servico: [], documentos: [] }));
        $("#lista_categorias > p").remove();
        $("#lista_categorias").append($nova);
        atualizarSoma($nova);
        ligarSelect2($nova);
        $nova.find(".af-cat-nome").trigger("focus");
    });
    $("#lista_categorias").on("click", ".af-remover-categoria", async function () {
        if ($(this).is("[data-sem-permissao]")) return;
        const $c = $(this).closest(".af-categoria");
        const nome = $c.find(".af-cat-nome").val() || "nova categoria";
        if ($c.data("id")) {
            const resp = await Swal.fire({
                icon: "question", title: `Remover "${nome}"?`,
                text: "A categoria sai quando você salvar as categorias. Se ela já tiver recebimentos avaliados, nada é excluído: inative-a.",
                showCancelButton: true, confirmButtonText: "Remover", cancelButtonText: "Cancelar",
            });
            if (!resp.isConfirmed) return;
        }
        $c.find(".af-cat-grupos, .af-cat-docs").each(function () { if ($(this).data("select2")) $(this).select2("destroy"); });
        $c.remove();
    });

    $("#lista_faixas").on("click", ".af-adicionar-faixa", function () {
        if ($(this).is("[data-sem-permissao]")) return;
        const ind = $(this).data("indicador");
        const $linha = $(linhaFaixa(ind, { limite: "", nota: "" }, ind === "preco"));
        $(this).siblings(".af-linhas").append($linha);
        $linha.find(".af-limite").trigger("focus");
    });
    $("#lista_faixas").on("click", ".af-remover-faixa", function () { $(this).closest(".af-faixa-linha").remove(); });

    $("#btn_adicionar_documento").on("click", function () {
        if ($(this).is("[data-sem-permissao]")) return;
        const $novo = $(htmlDocumento({ id: 0, nome: "", exige_validade: "S", dias_aviso: 15, ativo: "S" }));
        $("#lista_documentos > p").remove();
        $("#lista_documentos").append($novo);
        $novo.find(".af-doc-nome").trigger("focus");
    });
    $("#lista_documentos").on("click", ".af-remover-documento", function () {
        if ($(this).is("[data-sem-permissao]")) return;
        $(this).closest(".af-documento").remove();
    });

    $(".btn-desfazer").on("click", function () {
        const card = $(this).data("card");
        if (gravado) dados[card] = JSON.parse(JSON.stringify(gravado[card]));
        ({ categorias: desenharCategorias, faixas: desenharFaixas, documentos: desenharDocumentos })[card]();
        originais[card] = estado(card);
    });
    $(".btn-salvar-card").on("click", function () {
        if ($(this).is("[data-sem-permissao]")) return;
        salvarCard($(this).data("card"));
    });
    // Barra de ações: grava os cards alterados, um de cada vez (para no primeiro que não gravar)
    $("#btn_salvar").on("click", async function () {
        if ($(this).is("[data-sem-permissao]")) return;
        const lista = alterados();
        if (!lista.length) return toastr["info"]("Nada foi alterado.");
        for (const card of lista) {
            if (!await salvarCard(card, { silencioso: true })) return;
        }
        toastr["success"]("Alterações gravadas. A nota é recalculada na próxima rotina (ou em Recalcular, no painel).", "Sucesso");
    });

    // Aviso de alterações não salvas ao sair
    window.addEventListener("beforeunload", (e) => {
        if (LEITURA || !dados || !alterados().length) return;
        e.preventDefault();
        e.returnValue = "";
    });
});
