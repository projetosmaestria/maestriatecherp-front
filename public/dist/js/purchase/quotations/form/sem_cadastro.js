import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { janela, base } from "../../../helpers/acoes_registro.js";
import { buscarProduto, textoProduto } from "../../../helpers/buscas/produto.js";
import { buscarServico, textoServico } from "../../../helpers/buscas/servico.js";
import { escapar } from "../utils/listagem.js";
import { avisar } from "../utils/acoes.js";

/*
 * Itens sem cadastro da cotação de compra na visualização (decisões de 18/11/2026, contrato da API em
 * api/docs/compras/item_sem_cadastro.md): produto ou serviço que ainda não existe no cadastro (pedido pelo solicitante
 * ou incluído pelo comprador). Para cada item: descrição, especificação, solicitações juntadas, a oferta escolhida no
 * mapa (marca, modelo e descrição da oferta do fornecedor), os anexos (do comprador, das solicitações e dos
 * fornecedores: abrir, enviar e excluir) e os botões
 *   - "Cadastrar produto" / "Cadastrar serviço" (029.03 + 009.02 / 013.02): cadastro rápido pré-preenchido com a oferta
 *     escolhida (GET …/sugestao_cadastro), feito pelo próprio cadastro de produtos/serviços da API (422 com `problemas`,
 *     409 com `confirmar` para código de barras ou referência repetidos);
 *   - "Associar a um existente" (029.03): busca compartilhada de produto ou de serviço.
 * Depois disso o item vira um item normal da cotação (fica aqui só como histórico, "Cadastrado como …").
 * Sem a permissão os botões aparecem e o clique mostra o aviso (data-aviso-* da .tela); a API confere de novo.
 */

const MAX_ANEXO = 5 * 1024 * 1024;
const ACEITOS = ".pdf,.jpg,.jpeg,.png,.gif,.webp,.doc,.docx,.xls,.xlsx,.txt";
const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
const dataHoraBr = (d) => (dataBr(d) ? `${dataBr(d)} ${String(d).slice(11, 16)}`.trim() : "");
const moeda = (v, casas = 2) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: Math.max(2, casas) });
const qtd = (v, casas = 3) => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: casas });
const tamanho = (b) => (b >= 1048576 ? `${(b / 1048576).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round((Number(b) || 0) / 1024))} KB`);
const nomeTipo = (i) => (i.tipo === "S" ? "serviço" : "produto");

/** Atributo de "sem permissão" (o clique mostra o aviso) para os botões montados aqui. */
function semPermissao(chave) {
    const aviso = avisoPermissao(chave);
    return aviso ? `data-sem-permissao="${escapar(aviso)}"` : "";
}

function negado(chave) {
    const aviso = avisoPermissao(chave);
    if (!aviso) return false;
    Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#758da6", confirmButtonText: "Entendi" });
    return true;
}

/** Link da solicitação juntada ao item (produto sem cadastro N-12 ou serviço S-12). */
function linkSolicitacao(i, x) {
    const numero = x.numero || `${i.tipo === "S" ? "S" : "N"}-${x.codigo}`;
    const rota = i.tipo === "S" ? "servico" : "sem_cadastro";
    const titulo = [x.solicitante_nome, x.ligada === false ? "não está mais ligada a esta cotação" : "", x.situacao === "R" ? "rejeitada" : ""].filter(Boolean).join(" · ");
    return `<a href="${base()}/purchase/purchase_requests/${rota}/view/${encodeURIComponent(x.codigo)}" class="badge badge-info mr-1" title="${escapar(titulo)}">${escapar(numero)}</a>`;
}

function nomeFornecedor(cotacao, codigo) {
    const f = (cotacao.fornecedores || []).find((x) => Number(x.fornecedor) === Number(codigo));
    return f ? f.nome : `Fornecedor ${codigo}`;
}

function htmlOferta(cotacao, i) {
    const o = i.oferta_escolhida;
    if (!o) {
        const temOferta = (cotacao.ofertas || []).some((x) => x.sem_cadastro === i.id && x.preco > 0);
        return `<div class="small text-muted mt-1"><i class="fas fa-info-circle mr-1"></i>${temOferta ? "Escolha a oferta no mapa comparativo antes de cadastrar: o cadastro rápido vem preenchido com ela." : "Ainda sem oferta dos fornecedores."}${i.ofertas_rascunho ? ` ${i.ofertas_rascunho} ${i.ofertas_rascunho === 1 ? "fornecedor está" : "fornecedores estão"} preenchendo (rascunho, ainda fora do mapa).` : ""}</div>`;
    }
    const casas = cotacao.regras ? cotacao.regras.decimais_unitario : 2;
    const partes = [o.marca ? `marca ${escapar(o.marca)}` : "", o.modelo ? `modelo ${escapar(o.modelo)}` : "", o.codigo_fornecedor ? `código ${escapar(o.codigo_fornecedor)}` : ""].filter(Boolean).join(" · ");
    return `<div class="border rounded p-2 mt-2 small">
        <div><i class="fas fa-check-circle text-primary mr-1"></i>Oferta escolhida: <b>${escapar(o.fornecedor_nome || nomeFornecedor(cotacao, o.fornecedor))}</b> · ${moeda(o.preco, i.tipo === "S" ? 2 : casas)}${o.desconto ? ` (desc. ${moeda(o.desconto)})` : ""}${o.perc_ipi ? ` · IPI ${qtd(o.perc_ipi, 2)}%` : ""}${o.prazo_entrega_dias ? ` · ${o.prazo_entrega_dias} dias` : ""}</div>
        ${partes ? `<div class="grid-subtitulo">${partes}</div>` : ""}
        ${o.descricao_oferta ? `<div class="grid-subtitulo" style="white-space:pre-line">${escapar(o.descricao_oferta)}</div>` : ""}
    </div>`;
}

function htmlAnexos(cotacao, i, aberto) {
    const anexos = i.anexos || [];
    const doComprador = anexos.filter((a) => a.origem === "item" && a.enviado_por === "usuario").length;
    const origem = (a) => (a.enviado_por === "fornecedor" ? `enviado por ${escapar(nomeFornecedor(cotacao, a.fornecedor))}`
        : a.origem === "item" ? `do comprador${a.enviar_fornecedor === "S" ? " · vai aos fornecedores" : ""}`
            : `da solicitação ${escapar(a.solicitacao || "")}${a.enviar_fornecedor === "S" ? " · vai aos fornecedores" : ""}`);
    const linhas = anexos.map((a) => `<li class="d-flex flex-wrap align-items-center justify-content-between py-1" style="gap:.5rem">
            <span class="text-break"><a href="#" class="sc-anexo-abrir" data-item="${i.id}" data-anexo="${a.id}" data-origem="${escapar(a.origem)}" data-nome="${escapar(a.nome)}"><i class="fas fa-paperclip mr-1"></i>${escapar(a.nome)}</a>
                <span class="grid-subtitulo d-block">${origem(a)} · ${tamanho(a.tamanho)}</span></span>
            ${aberto && a.origem === "item" ? `<button type="button" class="btn btn-sm btn-link text-danger p-0 sc-anexo-excluir" data-item="${i.id}" data-anexo="${a.id}" data-nome="${escapar(a.nome)}" ${semPermissao("anexos-item")} title="Excluir o arquivo"><i class="fas fa-trash-alt"></i></button>` : ""}
        </li>`).join("");
    const enviar = aberto ? `<div class="d-flex flex-wrap align-items-center mt-1" style="gap:.75rem">
            <label class="btn btn-sm btn-light border mb-0${doComprador >= 5 ? " disabled" : ""}" for="sc_anexo_${i.id}" ${semPermissao("anexos-item")}><i class="fas fa-paperclip mr-1"></i>Anexar arquivo</label>
            <input type="file" id="sc_anexo_${i.id}" class="d-none sc-anexo-enviar" data-item="${i.id}" accept="${ACEITOS}" ${doComprador >= 5 || avisoPermissao("anexos-item") ? "disabled" : ""}>
            <label class="mb-0 small"><input type="checkbox" class="sc-anexo-fornecedor" data-item="${i.id}" checked> enviar aos fornecedores</label>
        </div>` : "";
    if (!linhas && !enviar) return "";
    return `<div class="mt-2"><span class="font-weight-bold small">Anexos</span>${linhas ? `<ul class="list-unstyled mb-0">${linhas}</ul>` : '<div class="small text-muted">Nenhum arquivo.</div>'}${enviar}</div>`;
}

function cartao(cotacao, i) {
    const aberto = i.situacao === "A";
    const editavel = aberto && cotacao.situacao === "EA";
    const casas = i.tipo === "S" ? 2 : (cotacao.regras ? cotacao.regras.decimais_quantidade : 3);
    const selo = aberto
        ? '<span class="badge badge-warning">Sem cadastro</span>'
        : `<span class="badge badge-success">${i.cadastro && i.cadastro.forma === "E" ? "Associado" : "Cadastrado"}</span>`;
    const detalhe = [`${qtd(i.quantidade, casas)} ${escapar(i.unidade || "")}`, i.grupo_nome ? `grupo ${escapar(i.grupo_nome)}` : "", i.data_previsao ? `para ${dataBr(i.data_previsao)}` : ""].filter(Boolean).join(" · ");
    const solic = (i.solicitacoes_info || []).map((x) => linkSolicitacao(i, x)).join("");
    const cadastro = i.cadastro
        ? `<div class="small mt-1"><i class="fas fa-check-circle text-success mr-1"></i>${i.cadastro.forma === "E" ? "Associado a" : "Cadastrado como"} <a href="${base()}/${i.cadastro.tipo === "S" ? "general/services" : "general/products"}/view/${encodeURIComponent(i.cadastro.codigo)}" target="_blank" rel="noopener">${escapar(`${i.cadastro.codigo} - ${i.cadastro.descricao}`)}</a>${i.cadastro.por ? ` por ${escapar(i.cadastro.por)}` : ""}${i.cadastro.em ? ` em ${dataHoraBr(i.cadastro.em)}` : ""}: agora é um item normal da cotação.</div>`
        : "";
    const tipo = i.tipo === "S" ? "servico" : "produto";
    const botoes = editavel ? `<div class="d-flex flex-wrap mt-2" style="gap:.5rem">
            <button type="button" class="btn btn-sm btn-primary sc-cadastrar" data-item="${i.id}" ${semPermissao(`cadastrar-${tipo}`)}><i class="fas fa-plus-circle mr-1"></i>Cadastrar ${nomeTipo(i)}</button>
            <button type="button" class="btn btn-sm btn-outline-secondary sc-associar" data-item="${i.id}" ${semPermissao("associar-item")}><i class="fas fa-link mr-1"></i>Associar a um ${nomeTipo(i)} existente</button>
        </div>` : "";
    return `<div class="item-cotacao pb-2" id="item_sc_${i.id}" data-item="${i.id}">
        <div class="d-flex flex-wrap justify-content-between" style="gap:.5rem">
            <div><div class="grid-titulo" style="font-size:inherit">${escapar(i.descricao)} <span class="badge badge-light border">${i.tipo === "S" ? "Serviço" : "Produto"}</span> ${selo}</div>
                <div class="grid-subtitulo">${detalhe}${solic ? ` · ${solic}` : ""}</div></div>
        </div>
        ${i.especificacao ? `<div class="small text-muted mt-1" style="white-space:pre-line">${escapar(i.especificacao)}</div>` : ""}
        ${cadastro}
        ${aberto ? htmlOferta(cotacao, i) : ""}
        ${aberto ? htmlAnexos(cotacao, i, editavel) : ""}
        ${botoes}
    </div>`;
}

/** HTML do card "Itens sem cadastro" na visualização (abertos primeiro; os cadastrados ficam como histórico). */
export function desenharItensSemCadastro(cotacao) {
    const itens = cotacao.itens_sem_cadastro || [];
    const abertos = itens.filter((i) => i.situacao === "A");
    const feitos = itens.filter((i) => i.situacao !== "A");
    const aviso = abertos.length && cotacao.situacao === "EA"
        ? `<div class="alert alert-warning small mb-2"><i class="fas fa-exclamation-triangle mr-1"></i>${abertos.length === 1 ? "1 item ainda não tem cadastro" : `${abertos.length} itens ainda não têm cadastro`}. Escolha a oferta no mapa e use <b>Cadastrar</b> (cadastro rápido com a oferta) ou <b>Associar a um existente</b>: o orçamento do fornecedor escolhido só é gerado depois disso.</div>`
        : "";
    return `${aviso}${abertos.map((i) => cartao(cotacao, i)).join("")}${feitos.length ? `<div class="mapa-bloco-titulo">Já cadastrados ou associados</div>${feitos.map((i) => cartao(cotacao, i)).join("")}` : ""}`;
}

/* ---------- Anexos ---------- */

async function abrirAnexo(cotacao, item, anexo, origem, nome) {
    try {
        const r = await fetch(`${api_url}/cotacoes_compra/${encodeURIComponent(cotacao.codigo)}/itens_sem_cadastro/${encodeURIComponent(item)}/anexos/${encodeURIComponent(anexo)}?origem=${encodeURIComponent(origem || "item")}`, { headers });
        if (!r.ok) throw new Error(String(r.status));
        const url = URL.createObjectURL(await r.blob());
        const a = document.createElement("a");
        a.href = url; a.target = "_blank"; a.rel = "noopener";
        if (!/\.(pdf|png|jpe?g|gif|webp|txt)$/i.test(nome || "")) a.download = nome || "anexo";
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) {
        Swal.fire({ icon: "error", title: "Não foi possível abrir o anexo", text: "Tente de novo em instantes." });
    }
}

const lerBase64 = (arquivo) => new Promise((ok) => {
    const leitor = new FileReader();
    leitor.onload = () => ok(String(leitor.result || "").replace(/^data:[^,]*,/, ""));
    leitor.onerror = () => ok("");
    leitor.readAsDataURL(arquivo);
});

/* ---------- Cadastro rápido ---------- */

let listas = null;
/** Listas do cadastro rápido de produto (uma vez por tela): unidades, grupos, marcas e regras (níveis). */
async function carregarListas() {
    if (listas) return listas;
    const lista = (endpoint, params = {}) => api_get(endpoint, { limit: -1, offset: 0, ...params }).then((r) => (r && Array.isArray(r.data) ? r.data : [])).catch(() => []);
    const [unidades, grupos, marcas, novo] = await Promise.all([
        lista("/unidade_medida/", { ativo: "S", ordem: JSON.stringify([{ campo: "sigla", ordem: "asc" }]) }),
        lista("/grupo/", { ativo: "S", ordem: JSON.stringify([{ campo: "nome", ordem: "asc" }]) }),
        lista("/marca/", { ativo: "S", ordem: JSON.stringify([{ campo: "descricao", ordem: "asc" }]) }),
        api_get("/produto/cadastro/novo").catch(() => null),
    ]);
    listas = { unidades, grupos, marcas, regras: (novo && novo.regras) || {} };
    return listas;
}

function tiposProduto() {
    try { return JSON.parse($("#card_sem_cadastro").attr("data-tipos-produto") || "{}"); } catch (e) { return {}; }
}

const opcoes = (lista, valor, texto, atual, vazio = "Selecione") => `<option value="">${vazio}</option>${lista.map((x) => `<option value="${escapar(valor(x))}"${String(valor(x)) === String(atual ?? "") ? " selected" : ""}>${escapar(texto(x))}</option>`).join("")}`;

const NOMES_FALTAM = { class_fiscal: "classificação fiscal (NCM)", grupo: "grupo", tipo: "tipo do produto", unidades: "unidade", marca: "marca", modelo: "modelo" };

function resumoOferta(s) {
    const o = s.oferta;
    if (!o) return '<div class="alert alert-light border small mb-2">Nenhuma oferta escolhida no mapa: o cadastro vem com a descrição do item. Se quiser os dados do fornecedor (marca, modelo, código), escolha a oferta no mapa antes.</div>';
    return `<div class="alert alert-light border small mb-2"><b>Oferta escolhida:</b> ${escapar(o.fornecedor_nome || "")}${o.marca ? ` · marca ${escapar(o.marca)}` : ""}${o.modelo ? ` · modelo ${escapar(o.modelo)}` : ""}${o.codigo_fornecedor ? ` · código ${escapar(o.codigo_fornecedor)}` : ""}${o.descricao_oferta ? `<div class="text-muted" style="white-space:pre-line">${escapar(o.descricao_oferta)}</div>` : ""}</div>`;
}

/** Envia o cadastro; 409 `confirmar` pergunta e reenvia; devolve true se cadastrou e associou. */
async function enviarCadastro(cotacao, item, corpo, $m) {
    const r = await api_requisicao("POST", `/cotacoes_compra/${cotacao.codigo}/itens_sem_cadastro/${item.id}/cadastrar`, corpo);
    if (r.ok) {
        toastr["success"](r.mensagem || "Cadastrado.", "Sucesso");
        return true;
    }
    const d = r.dados || {};
    if (r.status === 409 && d.confirmar) {
        const ok = await Swal.fire({ icon: "question", title: d.titulo || "Confirmar", text: r.mensagem, showCancelButton: true, confirmButtonText: "Gravar assim mesmo", cancelButtonText: "Voltar", confirmButtonColor: "#375265" });
        return ok.isConfirmed ? enviarCadastro(cotacao, item, { ...corpo, [`confirmar_${d.confirmar}`]: true }, $m) : false;
    }
    const lista = Array.isArray(d.problemas) ? d.problemas : (Array.isArray(d.erros) ? d.erros : null);
    if ((r.status === 422 || r.status === 409) && $m && lista && lista.length) {
        $m.find(".sc-problemas").html(`<div class="alert alert-danger small mb-2"><b>Corrija para cadastrar:</b><ul class="mb-0 pl-3">${lista.map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>${d.cadastrado ? `<div class="mt-1">O cadastro ${escapar(d.cadastrado)} ficou gravado: use "Associar a um existente".</div>` : ""}</div>`);
        $m.find(".modal-body").scrollTop(0);
        return false;
    }
    if (d.cadastrado) {
        await Swal.fire({ icon: "warning", title: "Cadastro gravado, item não associado", text: r.mensagem, confirmButtonColor: "#758da6" });
        return true;
    }
    await avisar(r, `Não foi possível cadastrar o ${nomeTipo(item)}`);
    return false;
}

/** Busca de NCM dentro do modal (sem abrir outro modal por cima). */
function ligarBuscaNcm($m) {
    let tempo = null;
    $m.on("input", "#cr_ncm_busca", function () {
        clearTimeout(tempo);
        const texto = $(this).val().trim();
        tempo = setTimeout(async () => {
            if (texto.length < 2) { $m.find("#cr_ncm_lista").html(""); return; }
            const r = await api_get("/class_fiscal/", { texto, limit: 8, offset: 0, ordem: JSON.stringify([{ campo: "ncm", ordem: "asc" }]) }).catch(() => null);
            const lista = r && Array.isArray(r.data) ? r.data : [];
            const ultimo = (t) => String(t || "").split(";").map((x) => x.replace(/^[\s-]+/, "").trim()).filter(Boolean).pop() || "";
            $m.find("#cr_ncm_lista").html(lista.length ? lista.map((c) => `<button type="button" class="list-group-item list-group-item-action py-1 small cr-ncm-item" data-codigo="${c.codigo}" data-texto="${escapar(`${c.ncm} - ${ultimo(c.descricao)}`)}"><b>${escapar(c.ncm)}</b> ${escapar(ultimo(c.descricao).slice(0, 120))}</button>`).join("")
                : '<div class="small text-muted p-1">Nenhum NCM encontrado.</div>');
        }, 350);
    });
    $m.on("click", ".cr-ncm-item", function () {
        $m.find("#cr_ncm").val($(this).data("codigo"));
        $m.find("#cr_ncm_escolhido").text($(this).data("texto")).removeClass("text-muted");
        $m.find("#cr_ncm_lista").html("");
        $m.find("#cr_ncm_busca").val("");
    });
}

async function cadastrarProduto(cotacao, item, s, recarregar) {
    const [l] = await Promise.all([carregarListas()]);
    const p = s.produto || {};
    const tipos = tiposProduto();
    const unidade = (p.unidades && p.unidades[0]) ? p.unidades[0].codunid : "";
    const niveis = (l.regras.niveis || []).filter((n) => n.ativo !== "N");
    const campo = (id, rotulo, html, obrigatorio = false, col = "col-12 col-md-6", ajuda = "") => `<div class="${col}"><div class="form-group mb-2"><label for="${id}" class="${obrigatorio ? "obrigatorio" : ""}">${rotulo}</label>${html}${ajuda ? `<small class="form-text text-muted">${ajuda}</small>` : ""}</div></div>`;
    const $m = janela(`Cadastrar produto: ${escapar(item.descricao)}`, `Cotação ${cotacao.codigo} · cadastro rápido com a oferta escolhida`, "modal-lg");
    const faltam = (s.faltam || []).map((f) => NOMES_FALTAM[f] || f);
    $m.find(".modal-body").html(`
        <div class="sc-problemas"></div>
        ${resumoOferta(s)}
        ${(s.avisos || []).map((a) => `<div class="alert alert-warning small py-1 mb-2">${escapar(a)}</div>`).join("")}
        ${faltam.length ? `<p class="small text-muted mb-2">Complete: ${escapar(faltam.join(", "))}. Os demais dados do produto (preços, fotos, códigos de barras) ficam para o cadastro de produtos.</p>` : ""}
        <div class="row">
            ${campo("cr_descricao", "Descrição", `<input type="text" id="cr_descricao" class="form-control" maxlength="120" value="${escapar(p.descricao || item.descricao)}">`, true, "col-12")}
            ${campo("cr_tipo", "Tipo do produto", `<select id="cr_tipo" class="form-control">${opcoes(Object.entries(tipos), (t) => t[0], (t) => t[1], p.tipo)}</select>`, true)}
            ${campo("cr_unidade", "Unidade", `<select id="cr_unidade" class="form-control">${opcoes(l.unidades, (u) => u.codigo, (u) => `${u.sigla} - ${u.descricao}`, unidade)}</select>`, true, "col-12 col-md-6", `Pedida como ${escapar(item.unidade || "")}.`)}
            ${campo("cr_grupo", "Grupo", `<select id="cr_grupo" class="form-control">${opcoes(l.grupos, (g) => g.codigo, (g) => `${g.codigo} - ${g.nome}`, p.grupo || item.grupo)}</select>`, true)}
            ${niveis.length ? campo("cr_nivel", "Nível", `<select id="cr_nivel" class="form-control">${opcoes(niveis, (n) => n.sigla, (n) => `${n.sigla}${n.descricao ? ` - ${n.descricao}` : ""}`, p.nivel || l.regras.nivel_padrao || "")}</select>`, true) : ""}
            <div class="col-12"><div class="form-group mb-2"><label for="cr_ncm_busca" class="obrigatorio">Classificação fiscal (NCM)</label>
                <input type="hidden" id="cr_ncm" value="${escapar(p.class_fiscal || "")}">
                <div id="cr_ncm_escolhido" class="small mb-1 text-muted">${p.class_fiscal ? `NCM ${escapar(p.class_fiscal)}` : "Nenhum escolhido"}</div>
                <input type="search" id="cr_ncm_busca" class="form-control" placeholder="Digite o NCM (ex.: 8528.72) ou parte da descrição" autocomplete="off">
                <div id="cr_ncm_lista" class="list-group mt-1"></div></div></div>
            ${campo("cr_marca", "Marca", `<select id="cr_marca" class="form-control">${opcoes(l.marcas, (m) => m.codigo, (m) => m.descricao, p.marca, "Sem marca")}</select>`)}
            ${campo("cr_referencia", l.regras.rotulo_identificacao_1 || "Referência", `<input type="text" id="cr_referencia" class="form-control" maxlength="80" value="${escapar(p.num_original || "")}">`, false, "col-12 col-md-6", "O modelo informado pelo fornecedor.")}
        </div>`);
    ligarBuscaNcm($m);
    $m.find(".modal-footer").html('<button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button><button type="button" class="btn btn-primary" id="cr_salvar"><i class="fas fa-save mr-1"></i>Cadastrar e usar na cotação</button>');
    $m.on("shown.bs.modal", () => $m.find("#cr_descricao").trigger("focus"));
    $m.on("click", "#cr_salvar", async function () {
        const v = (id) => String($m.find(id).val() || "").trim();
        const pend = [];
        if (!v("#cr_descricao")) pend.push("descrição");
        if (v("#cr_tipo") === "") pend.push("tipo do produto");
        if (!v("#cr_unidade")) pend.push("unidade");
        if (!v("#cr_grupo")) pend.push("grupo");
        if (niveis.length && !v("#cr_nivel")) pend.push("nível");
        if (!v("#cr_ncm")) pend.push("classificação fiscal (NCM)");
        if (pend.length) {
            $m.find(".sc-problemas").html(`<div class="alert alert-warning small mb-2">Preencha: ${escapar(pend.join(", "))}.</div>`);
            $m.find(".modal-body").scrollTop(0);
            return;
        }
        const corpo = {
            descricao: v("#cr_descricao"), tipo: Number(v("#cr_tipo")), grupo: Number(v("#cr_grupo")), class_fiscal: Number(v("#cr_ncm")),
            marca: Number(v("#cr_marca")) || 0, num_original: v("#cr_referencia"),
            unidades: [{ codunid: Number(v("#cr_unidade")), fator_qtde: 1, fator_val: 1, padr_ent: "S", padr_sai: "S", fracionavel: "S" }],
        };
        if (niveis.length) corpo.nivel = v("#cr_nivel");
        $(this).prop("disabled", true);
        const ok = await enviarCadastro(cotacao, item, corpo, $m);
        $(this).prop("disabled", false);
        if (ok) { $m.modal("hide"); recarregar(); }
    });
}

async function cadastrarServico(cotacao, item, s, recarregar) {
    const p = await api_get("/servico/cadastro_padroes", {}).catch(() => null);
    if (!p) { Swal.fire({ icon: "error", title: "Não foi possível abrir o cadastro", text: "Tente de novo em instantes." }); return; }
    if (!p.pode_cadastrar) { Swal.fire({ icon: "error", title: "Acesso Negado", html: p.aviso_permissao, confirmButtonColor: "#758da6", confirmButtonText: "Entendi" }); return; }
    const sv = s.servico || {};
    const sel = (id, lista, atual) => `<select id="${id}" class="form-control">${opcoes(lista || [], (x) => x.codigo, (x) => x.nome, atual)}</select>`;
    const $m = janela(`Cadastrar serviço: ${escapar(item.descricao)}`, `Cotação ${cotacao.codigo} · cadastro rápido com a oferta escolhida`, "modal-lg");
    $m.find(".modal-body").html(`
        <div class="sc-problemas"></div>
        ${resumoOferta(s)}
        <div class="form-group mb-2"><label for="cs_descricao" class="obrigatorio">Descrição</label><input type="text" id="cs_descricao" class="form-control" maxlength="255" value="${escapar(sv.descricao || item.descricao)}"></div>
        <div class="form-group mb-2"><label for="cs_grupo" class="obrigatorio">Grupo</label>${sel("cs_grupo", p.grupos, sv.grupo || item.grupo)}</div>
        ${p.exige_modelo_marca ? `<div class="form-group mb-2"><label for="cs_marca" class="obrigatorio">Marca</label>${sel("cs_marca", p.marcas, sv.marca)}</div>
            <div class="form-group mb-2"><label for="cs_modelo" class="obrigatorio">Modelo</label>${sel("cs_modelo", p.modelos, sv.modelo)}</div>` : ""}`);
    $m.find(".modal-footer").html('<button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button><button type="button" class="btn btn-primary" id="cs_salvar"><i class="fas fa-save mr-1"></i>Cadastrar e usar na cotação</button>');
    $m.on("click", "#cs_salvar", async function () {
        const v = (id) => String($m.find(id).val() || "").trim();
        const pend = [];
        if (!v("#cs_descricao")) pend.push("descrição");
        if (!v("#cs_grupo")) pend.push("grupo");
        if (p.exige_modelo_marca && !v("#cs_marca")) pend.push("marca");
        if (p.exige_modelo_marca && !v("#cs_modelo")) pend.push("modelo");
        if (pend.length) { $m.find(".sc-problemas").html(`<div class="alert alert-warning small mb-2">Preencha: ${escapar(pend.join(", "))}.</div>`); return; }
        $(this).prop("disabled", true);
        const ok = await enviarCadastro(cotacao, item, { descricao: v("#cs_descricao"), grupo: Number(v("#cs_grupo")), marca: Number(v("#cs_marca")) || 0, modelo: Number(v("#cs_modelo")) || 0 }, $m);
        $(this).prop("disabled", false);
        if (ok) { $m.modal("hide"); recarregar(); }
    });
}

/** "Cadastrar produto/serviço": lê a sugestão (oferta escolhida) e abre o cadastro rápido. */
export async function cadastrarItem(cotacao, id, recarregar) {
    const item = (cotacao.itens_sem_cadastro || []).find((i) => Number(i.id) === Number(id));
    if (!item) return;
    const r = await api_requisicao("GET", `/cotacoes_compra/${cotacao.codigo}/itens_sem_cadastro/${item.id}/sugestao_cadastro`);
    if (!r.ok) { await avisar(r, "Não foi possível abrir o cadastro"); if (r.status === 409) recarregar(); return; }
    if (r.dados.permissoes && r.dados.permissoes.cadastrar === false) {
        const chave = item.tipo === "S" ? "cadastrar-servico" : "cadastrar-produto";
        if (!negado(chave)) Swal.fire({ icon: "error", title: "Acesso Negado", text: `Você não tem permissão para cadastrar ${item.tipo === "S" ? "serviços" : "produtos"}.`, confirmButtonColor: "#758da6" });
        return;
    }
    if (item.tipo === "S") cadastrarServico(cotacao, item, r.dados, recarregar);
    else cadastrarProduto(cotacao, item, r.dados, recarregar);
}

/** "Associar a um existente": busca compartilhada de produto ou serviço e grava. */
export function associarItem(cotacao, id, recarregar) {
    const item = (cotacao.itens_sem_cadastro || []).find((i) => Number(i.id) === Number(id));
    if (!item) return;
    const servico = item.tipo === "S";
    const jaNaCotacao = (codigo) => (servico ? (cotacao.servicos || []).some((x) => Number(x.servico) === Number(codigo)) : (cotacao.itens || []).some((x) => Number(x.produto) === Number(codigo)));
    const gravar = async (codigo, texto) => {
        const ok = await Swal.fire({
            icon: "question", title: `Associar a este ${nomeTipo(item)}?`,
            html: `<p class="text-left">"${escapar(item.descricao)}" passa a ser <b>${escapar(texto)}</b> na cotação, com as ofertas e a escolha que já tem.</p>
                <p class="text-left small text-muted mb-0">${servico ? "As solicitações de serviço juntadas ficam associadas a ele." : "Cada solicitação juntada ganha uma solicitação de produto aguardando, ligada à cotação; o solicitante é avisado."}</p>`,
            showCancelButton: true, confirmButtonText: "Associar", cancelButtonText: "Voltar", confirmButtonColor: "#375265",
        });
        if (!ok.isConfirmed) return;
        const r = await api_requisicao("POST", `/cotacoes_compra/${cotacao.codigo}/itens_sem_cadastro/${item.id}/associar`, servico ? { servico: Number(codigo) } : { produto: Number(codigo) });
        if (!r.ok) { await avisar(r, "Não foi possível associar"); if (r.status === 409) recarregar(); return; }
        toastr["success"](r.mensagem || "Item associado.", "Sucesso");
        recarregar();
    };
    if (servico) {
        buscarServico({ titulo: `Serviço do cadastro para "${item.descricao}"`, detalhe: (s) => (jaNaCotacao(s.codigo) ? "Já está na cotação" : ""), aoSelecionar: (s) => gravar(s.codigo, textoServico(s)) });
    } else {
        buscarProduto({ titulo: `Produto do cadastro para "${item.descricao}"`, detalhe: (p) => (jaNaCotacao(p.codigo) ? "Já está na cotação" : ""), aoSelecionar: (p) => gravar(p.codigo, textoProduto(p)) });
    }
}

/** Liga os botões do card (cadastrar, associar, anexos). */
export function ligarItensSemCadastro({ obterCotacao, recarregar }) {
    const $c = $("#lista_sem_cadastro");
    $c.on("click", ".sc-cadastrar", function () {
        if ($(this).is("[data-sem-permissao]")) return;
        cadastrarItem(obterCotacao(), $(this).data("item"), recarregar);
    });
    $c.on("click", ".sc-associar", function () {
        if ($(this).is("[data-sem-permissao]")) return;
        associarItem(obterCotacao(), $(this).data("item"), recarregar);
    });
    $c.on("click", ".sc-anexo-abrir", function (e) {
        e.preventDefault();
        abrirAnexo(obterCotacao(), $(this).data("item"), $(this).data("anexo"), $(this).data("origem"), String($(this).data("nome") || ""));
    });
    $c.on("click", ".sc-anexo-excluir", async function () {
        if ($(this).is("[data-sem-permissao]")) return;
        const k = obterCotacao();
        const ok = await Swal.fire({ icon: "warning", title: `Excluir o arquivo ${escapar($(this).data("nome"))}?`, text: "A exclusão não pode ser desfeita.", showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#dc2626" });
        if (!ok.isConfirmed) return;
        const r = await api_requisicao("DELETE", `/cotacoes_compra/${k.codigo}/itens_sem_cadastro/${$(this).data("item")}/anexos/${$(this).data("anexo")}`);
        if (!r.ok) { await avisarErroApi(r, "Não foi possível excluir o arquivo"); return; }
        toastr["success"](r.mensagem || "Arquivo excluído.", "Sucesso");
        recarregar();
    });
    $c.on("click", "label[for^='sc_anexo_'][data-sem-permissao]", function (e) { e.preventDefault(); });
    $c.on("change", ".sc-anexo-enviar", async function () {
        const arquivo = this.files && this.files[0];
        this.value = "";
        if (!arquivo) return;
        if (arquivo.size > MAX_ANEXO) { Swal.fire({ icon: "warning", title: "Arquivo grande demais", text: `${arquivo.name} passa de 5 MB.`, confirmButtonColor: "#758da6" }); return; }
        const item = $(this).data("item");
        const conteudo = await lerBase64(arquivo);
        if (!conteudo) { Swal.fire({ icon: "error", title: "Não foi possível ler o arquivo" }); return; }
        const enviar = $c.find(`.sc-anexo-fornecedor[data-item="${item}"]`).is(":checked") ? "S" : "N";
        const r = await api_requisicao("POST", `/cotacoes_compra/${obterCotacao().codigo}/itens_sem_cadastro/${item}/anexos`, { nome: arquivo.name, conteudo, enviar_fornecedor: enviar });
        if (!r.ok) { await avisar(r, "Não foi possível anexar o arquivo"); return; }
        toastr["success"](r.mensagem || "Arquivo anexado.", "Sucesso");
        recarregar();
    });
}
