import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { abrirBusca, escapar } from "../../../helpers/modal_busca.js";
import { buscarProduto } from "../../../helpers/buscas/produto.js";
import { buscarGrupoProduto, textoGrupo } from "../../../helpers/buscas/grupo.js";
import { buscarClassificacaoFiscal } from "../../../helpers/buscas/classificacao_fiscal.js";
import { configBuscaPedidoFornecedor } from "../../../helpers/buscas/orcamento_compra.js";
import { abrirDiferencas } from "./diferencas_xml_nota.js";
import { ehNfse, abrirNfse, iniciarNfse, remover as removerNfse, conferirContextoNfse, nfseParaSalvar } from "./importar_nfse_nota.js";

/*
 * Importar o XML da NF-e do fornecedor na nota de entrada (computador e celular; api/docs/nota_entrada/03_importar_xml.md).
 * O arquivo vai para a API (POST /faturamentos/entrada/xml), que devolve a conferência: fornecedor, destinatário, produto
 * e unidade de cada item, pedidos e avisos. A janela mostra o que falta resolver e chama a API de novo a cada escolha.
 * O XML de uma nota de serviço (NFS-e) segue para importar_nfse_nota.js.
 * Com tudo resolvido, preenche a nota; ao salvar, a API lê o XML outra vez e grava produtos novos e nota juntos.
 */

const num = (v) => Number(v) || 0;
const qtd = (v) => num(v).toLocaleString("pt-BR", { maximumFractionDigits: 7 });
const reais = (v, casas = 2) => `R$ ${num(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: casas })}`;
const dataBr = (d) => String(d || "").split("-").reverse().join("/");
const campoNumero = (v) => { const t = String(v ?? "").trim(); return num(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t); };
const centavos = (v) => Math.round(num(v) * 100);
const valorBr = (v) => num(v).toFixed(2).replace(".", ",");
const LIMITE_ARQUIVO = 10 * 1024 * 1024;

let opcoes = {};      // funções da tela (iniciarImportarXml)
let conferindo = null; // { xml, filial, transacao, itens, pedidos, confirmado, r } enquanto a janela está aberta
let nota = null;      // XML que está na nota: { xml, filial, transacao, fornecedor, dados, confirmado, parcelas, forma }
let recebido = null;  // NF-e aberta por Documentos fiscais recebidos (?documento=) ou pelas Notas Fiscais Qive (?qive=), até entrar na nota
let ultima = 0;       // só vale a resposta da última conferência

export const temXml = () => !!nota;
const itensDoXml = () => (window.produtosSelecionados || []).filter((p) => p.xml);
const semPermissao = (acao) => $("#btn-importar-xml").attr(`data-aviso-${acao}`) || "";
function negado(acao) {
    const aviso = semPermissao(acao);
    if (aviso) Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
    return !!aviso;
}

/* ------------------------------------------------------------------ arquivo */

/** Texto do XML na codificação declarada nele (há emissor que usa ISO-8859-1). */
async function lerArquivo(arquivo) {
    const bytes = new Uint8Array(await arquivo.arrayBuffer());
    const inicio = new TextDecoder("latin1").decode(bytes.slice(0, 200));
    const declarada = (/encoding=["']([\w-]+)["']/i.exec(inicio) || [])[1] || "utf-8";
    try { return new TextDecoder(declarada).decode(bytes); } catch (e) { return new TextDecoder("utf-8").decode(bytes); }
}

async function escolherArquivo(arquivo) {
    if (!arquivo) return;
    if (arquivo.size > LIMITE_ARQUIVO) { toastr.error("O arquivo passa de 10 MB: escolha o XML de uma nota só"); return; }
    await conferirXml(await lerArquivo(arquivo));
}

/** Confere o XML com a empresa e a transação da tela e abre a janela. */
async function conferirXml(xml) {
    if (ehNfse(xml)) { await abrirNfse(xml); return; }
    conferindo = { xml, filial: $("#filial_id").val(), transacao: $("#transacao").val(), itens: {}, pedidos: null, confirmado: false, r: null };
    const c = conferindo;
    if (await conferir()) abrirJanela();
    else if (conferindo === c) conferindo = null;
}

/** Manda o XML e as escolhas para a API. false = erro já mostrado. */
async function conferir() {
    const c = conferindo;
    const pedido = ++ultima;
    const r = await api_requisicao("POST", "/faturamentos/entrada/xml", {
        xml: c.xml, filial: c.filial, transacao: c.transacao, itens: c.itens, ...(c.pedidos ? { pedidos: c.pedidos } : {}),
    });
    if (pedido !== ultima || conferindo !== c) return false;
    if (!r.ok) {
        if (r.status === 409) Swal.fire({ icon: "warning", title: "Nota já lançada", text: r.mensagem, confirmButtonText: "Entendi" });
        else avisarErroApi(r, "Não foi possível importar o XML");
        return false;
    }
    c.r = r.dados;
    if (c.r.pedidos.length) c.pedidos = c.r.pedidos;
    return true;
}
async function atualizar() { if (await conferir()) desenhar(); }

/* ------------------------------------------------------------------ janela de conferência */

function abrirJanela() {
    $("#modal-importar-xml").remove();
    $("body").append(`
        <div class="modal fade" id="modal-importar-xml" tabindex="-1" role="dialog" aria-labelledby="titulo_importar_xml" aria-hidden="true" data-backdrop="static">
            <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document"><div class="modal-content">
                <div class="modal-header">
                    <div><h5 class="modal-title" id="titulo_importar_xml">Conferir o XML da nota</h5><div class="grid-subtitulo" id="xml_subtitulo"></div></div>
                    <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
                </div>
                <div class="modal-body" id="xml_corpo"></div>
                <div class="modal-footer">
                    <span class="mr-auto small" id="xml_pendencias" aria-live="polite"></span>
                    <button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
                    <button type="button" class="btn btn-primary" id="xml_preencher"><i class="fas fa-check mr-1" aria-hidden="true"></i>Preencher a nota</button>
                </div>
            </div></div>
        </div>`);
    const $m = $("#modal-importar-xml");
    $m.on("click", "[data-xml-acao]", function () { acao($(this).data("xml-acao"), num($(this).closest("[data-item]").data("item")), $(this)); });
    $m.on("change", "[data-xml-campo]", function () { mudar($(this).data("xml-campo"), num($(this).closest("[data-item]").data("item")), this); });
    $m.on("change", "#xml_confirmar", function () { conferindo.confirmado = this.checked; rodape(); });
    $m.on("click", "#xml_preencher", preencher);
    // Janela escondida para cadastrar o fornecedor volta depois; fechada de vez, a conferência acaba
    $m.on("hidden.bs.modal", (e) => { if (e.target === $m[0] && !(conferindo && conferindo.cadastrando)) { conferindo = null; $m.remove(); } });
    desenhar();
    $m.modal("show");
}

const alerta = (tipo, html) => `<div class="alert alert-${tipo} py-2 px-3 mb-2 small">${html}</div>`;
const ORIGENS = {
    codigo_proprio: "código do Maestria ERP", codigo_fornecedor: "código do fornecedor", descricao_fornecedor: "descrição do fornecedor",
    codigo_barras: "código de barras", outros_codigos: "referência ou outro código",
};

function desenhar() {
    const { r, confirmado } = conferindo;
    const n = r.nota;
    $("#xml_subtitulo").text(`NF-e nº ${n.numero}, série ${n.serie} · emitida em ${dataBr(n.emissao)} · ${reais(n.total)}`);
    const fornecedor = r.fornecedor
        ? `<div class="mb-2"><small class="text-muted d-block">Fornecedor</small><b>${escapar(r.fornecedor.codigo)} - ${escapar(r.fornecedor.nome)}</b> <span class="grid-subtitulo">${escapar(n.documento)}</span></div>`
        : alerta("warning", `<b>Fornecedor não cadastrado:</b> ${escapar(n.emitente)} (${escapar(n.documento)}).
            <button type="button" class="btn btn-sm btn-primary ml-2" data-xml-acao="fornecedor"><i class="fas fa-plus mr-1" aria-hidden="true"></i>Cadastrar com os dados do XML</button>`);
    const confirmacoes = r.confirmacoes.map((c) => alerta("warning", `${escapar(c.mensagem)}
        <div class="custom-control custom-checkbox mt-1"><input type="checkbox" class="custom-control-input" id="xml_confirmar" ${confirmado ? "checked" : ""}>
        <label class="custom-control-label" for="xml_confirmar">Conferi e quero lançar a nota nesta empresa</label></div>`)).join("");
    const avisos = r.avisos.length ? alerta("info", `<ul class="pl-3 mb-0">${r.avisos.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul>`) : "";
    const pedidos = r.aceita_pedido && r.fornecedor
        ? `<div class="d-flex flex-wrap align-items-center mb-3" style="gap:.5rem"><button type="button" class="btn btn-sm btn-outline-primary" data-xml-acao="pedidos"><i class="fas fa-file-import mr-1" aria-hidden="true"></i>Pedido de compra</button>
            <span class="small text-muted">${r.pedidos.length ? `Ligando ao${r.pedidos.length > 1 ? "s pedidos" : " pedido"} ${r.pedidos.join(", ")}.` : "Escolha os pedidos que esta nota atende (opcional)."}</span>
            ${r.pedidos.length ? '<button type="button" class="btn btn-sm btn-link p-0" data-xml-acao="sem-pedidos">Não ligar a pedido</button>' : ""}</div>` : "";
    const rolagem = $("#xml_corpo").scrollTop();
    $("#xml_corpo").html(fornecedor + confirmacoes + avisos + pedidos
        + `<h6 class="mb-2">Itens da nota (${r.itens.length})</h6>${r.itens.map(cartaoItem).join("")}`).scrollTop(rolagem);
    rodape();
}

function rodape() {
    const { r, confirmado } = conferindo;
    const faltas = [
        !r.fornecedor ? "cadastre o fornecedor" : "",
        r.confirmacoes.length && !confirmado ? "confirme o destinatário" : "",
        r.pendentes ? `resolva ${r.pendentes} ${r.pendentes === 1 ? "item" : "itens"}` : "",
    ].filter(Boolean);
    $("#xml_pendencias").toggleClass("text-danger", faltas.length > 0).toggleClass("text-success", !faltas.length)
        .text(faltas.length ? `Falta: ${faltas.join(", ")}.` : "Tudo resolvido.");
    $("#xml_preencher").prop("disabled", faltas.length > 0);
}

const opcao = (valor, texto, atual) => `<option value="${escapar(valor)}" ${String(valor) === String(atual ?? "") ? "selected" : ""}>${escapar(texto)}</option>`;
const botao = (acaoXml, icone, texto, cor = "outline-primary", extra = "") => `<button type="button" class="btn btn-sm btn-${cor} mr-1 mb-1" data-xml-acao="${acaoXml}" ${extra}><i class="fas ${icone} mr-1" aria-hidden="true"></i>${texto}</button>`;

function blocoUnidade(i) {
    const escolha = conferindo.itens[i.item] || {};
    const nova = escolha.unidade_nova;
    if (!i.produto || i.impedimento || !i.unidades.length) return "";
    const base = i.unidades.find((u) => Math.abs(num(u.fator_qtde) - 1) < 1e-7);
    const id = `xml_un_${i.item}`;
    const seletor = `<label class="small mb-0" for="${id}">Unidade no Maestria ERP</label>
        <select class="form-control form-control-sm" id="${id}" data-xml-campo="unidade">
            ${i.unidade || nova ? "" : '<option value="">Escolha a unidade</option>'}
            ${i.unidades.map((u) => opcao(u.id, num(u.fator_qtde) === 1 ? u.sigla : `${u.sigla} (×${qtd(u.fator_qtde)}${base ? ` ${base.sigla}` : ""})`, nova ? "" : i.unidade && i.unidade.id)).join("")}
            ${opcao("nova", "Incluir outra unidade no produto…", nova ? "nova" : "")}
        </select>`;
    const campos = nova ? `<div class="form-row mt-1">
        <div class="col-6"><label class="small mb-0" for="xml_nu_${i.item}">Unidade nova</label><select class="form-control form-control-sm" id="xml_nu_${i.item}" data-xml-campo="nova-unidade">${opcao("", "Escolha", nova.codunid)}${conferindo.r.opcoes.unidades.map((u) => opcao(u.codunid, `${u.sigla} - ${u.descricao}`, nova.codunid)).join("")}</select></div>
        <div class="col-6"><label class="small mb-0" for="xml_ft_${i.item}">Quantas ${escapar(base ? base.sigla : "unidades base")} em 1</label><input type="text" inputmode="decimal" class="form-control form-control-sm" id="xml_ft_${i.item}" data-xml-campo="nova-fator" value="${nova.fator_qtde ? escapar(String(nova.fator_qtde).replace(".", ",")) : ""}"></div></div>` : "";
    const conversao = i.unidade && num(i.unidade.fator_qtde) !== 1 ? `<div class="grid-subtitulo">Entram no estoque ${qtd(i.quantidade * num(i.unidade.fator_qtde))} ${escapar(base ? base.sigla : "")}</div>` : "";
    return seletor + campos + conversao;
}

function formularioProduto(i) {
    const p = conferindo.itens[i.item].produto_novo;
    const id = (c) => `xml_p_${c}_${i.item}`;
    const campo = (c, rotulo, html, col = "col-md-4 col-6", obrigatorio = true) => `<div class="${col} mb-2"><label class="small mb-0 ${obrigatorio ? "obrigatorio" : ""}" for="${id(c)}">${rotulo}</label>${html}</div>`;
    const busca = (c, texto, vazio) => `<button type="button" class="btn btn-sm btn-light border btn-block text-left text-truncate" id="${id(c)}" data-xml-acao="${c}">${escapar(texto || vazio)}</button>`;
    return `<div class="border rounded p-2 mt-2">
        <div class="d-flex justify-content-between align-items-start"><b class="small">Produto novo</b><button type="button" class="btn btn-sm btn-link p-0" data-xml-acao="desistir-produto">Escolher um já cadastrado</button></div>
        <div class="form-row mt-1">
            ${campo("descricao", "Descrição", `<input type="text" maxlength="150" class="form-control form-control-sm" id="${id("descricao")}" data-xml-campo="p-descricao" value="${escapar(p.descricao)}">`, "col-12 col-md-8")}
            ${campo("tipo", "Tipo", `<select class="form-control form-control-sm" id="${id("tipo")}" data-xml-campo="p-tipo">${conferindo.r.opcoes.tipos.map((t) => opcao(t.codigo, t.nome, p.tipo)).join("")}</select>`, "col-12 col-md-4")}
            ${campo("grupo", "Grupo", busca("grupo", p.grupo_texto, "Escolher o grupo"))}
            ${campo("ncm", "NCM", busca("ncm", p.class_fiscal ? p.ncm : "", "Escolher o NCM"))}
            ${campo("codunid", "Unidade", `<select class="form-control form-control-sm" id="${id("codunid")}" data-xml-campo="p-codunid">${opcao("0", "Escolha", p.codunid)}${conferindo.r.opcoes.unidades.map((u) => opcao(u.codunid, `${u.sigla} - ${u.descricao}`, p.codunid)).join("")}</select>`)}
            ${campo("num_fabricante", "Código de barras", `<input type="text" maxlength="20" class="form-control form-control-sm" id="${id("num_fabricante")}" data-xml-campo="p-num_fabricante" value="${escapar(p.num_fabricante)}">`, "col-md-4 col-6", false)}
            <div class="col-12 col-md-8 d-flex align-items-end mb-2"><div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="${id("lote")}" data-xml-campo="p-lote" ${p.contr_lote_serie === "S" ? "checked" : ""}><label class="custom-control-label small" for="${id("lote")}">Controla lote ou série</label></div></div>
        </div>
        <div class="small text-muted">O produto é cadastrado ao salvar a nota, e a primeira unidade dele é a do XML (fator 1).</div></div>`;
}

function cartaoItem(i) {
    const escolha = conferindo.itens[i.item] || {};
    let produto = "";
    if (escolha.produto_novo) produto = formularioProduto(i);
    else if (i.produto) {
        produto = `<div class="small"><i class="fas ${i.impedimento ? "fa-ban text-danger" : "fa-check-circle text-success"} mr-1" aria-hidden="true"></i><b>${escapar(i.produto.codigo)} - ${escapar(i.produto.descricao)}</b>
            ${i.origem && i.situacao !== "escolhido" ? `<span class="grid-subtitulo">pelo ${ORIGENS[i.origem]}</span>` : ""}
            <button type="button" class="btn btn-sm btn-link p-0 ml-1" data-xml-acao="produto">Trocar</button></div>`;
    } else {
        const titulo = i.situacao === "ambiguo" ? "Mais de um produto com este código: escolha qual é." : i.situacao === "confirmar" ? "Achado só pela referência ou outro código: confirme se é este." : "Produto não encontrado no cadastro.";
        produto = `<div class="small text-danger mb-1">${titulo}</div>
            ${i.candidatos.slice(0, 5).map((p) => botao("candidato", "fa-check", `${escapar(p.codigo)} - ${escapar(p.descricao)}`, "outline-secondary", `data-codigo="${p.codigo}"`)).join("")}
            ${botao("produto", "fa-search", "Escolher produto")}${botao("novo", "fa-plus", "Cadastrar produto")}`;
    }
    const pedidos = i.linhas.filter((l) => l.pedido).map((l) => `Pedido ${l.pedido.codigo}: ${qtd(l.quantidade)} ${escapar(i.unidade ? i.unidade.sigla : "")}`);
    const lotes = i.linhas.flatMap((l) => l.lotes).map((l) => `${escapar(l.lote)} (${qtd(l.quantidade)})`);
    const erros = [i.impedimento, ...i.erros].filter(Boolean).map((e) => `<div class="small text-danger">${escapar(e)}</div>`).join("");
    return `<div class="border rounded p-2 mb-2 ${i.falta ? "border-danger" : ""}" data-item="${i.item}">
        <div class="d-flex flex-wrap justify-content-between" style="gap:.25rem 1rem">
            <div><span class="badge badge-light border mr-1">${i.item}</span><b>${escapar(i.descricao)}</b>
                <div class="grid-subtitulo">${[`Cód. ${escapar(i.codigo)}`, i.ncm ? `NCM ${escapar(i.ncm)}` : "", i.gtin ? `EAN ${escapar(i.gtin)}` : "", i.cfop ? `CFOP ${escapar(i.cfop)}` : "CFOP pela regra"].filter(Boolean).join(" · ")}</div></div>
            <div class="text-right grid-numero small">${qtd(i.quantidade)} ${escapar(i.unidade_xml)} × ${reais(i.valor_unitario, 7)}<br><b>${reais(i.total - i.desconto)}</b>${i.desconto ? ` <span class="grid-subtitulo">com desconto de ${reais(i.desconto)}</span>` : ""}</div>
        </div>
        <div class="form-row mt-1"><div class="${escolha.produto_novo ? "col-12" : "col-12 col-md-8"}">${produto}</div><div class="col-12 col-md-4">${escolha.produto_novo ? "" : blocoUnidade(i)}</div></div>
        ${erros}
        ${pedidos.length ? `<div class="small text-muted">${pedidos.join(" · ")}</div>` : ""}${lotes.length ? `<div class="small text-muted">Lotes: ${lotes.join(", ")}</div>` : ""}
        ${i.avisos.length ? `<details class="small text-muted mt-1"><summary>${i.avisos.length} ${i.avisos.length === 1 ? "aviso" : "avisos"}</summary><ul class="pl-3 mb-0">${i.avisos.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul></details>` : ""}
    </div>`;
}

/* ------------------------------------------------------------------ escolhas */

const itemDe = (numero) => conferindo.r.itens.find((i) => i.item === numero);
/** A escolha vale para todos os itens com o mesmo código do fornecedor que ainda não foram resolvidos. */
function escolherParaTodos(numero, escolha) {
    const atual = itemDe(numero);
    conferindo.r.itens.filter((i) => i.item === numero || (i.codigo && i.codigo === atual.codigo && i.falta === "produto" && !conferindo.itens[i.item]))
        .forEach((i) => { conferindo.itens[i.item] = { ...escolha }; });
    return atualizar();
}

function acao(nome, numero, $botao) {
    const i = numero ? itemDe(numero) : null;
    if (nome === "candidato") return escolherParaTodos(numero, { produto_id: num($botao.data("codigo")) });
    if (nome === "produto") return buscarProduto({ titulo: `Produto do item ${numero}: ${i.descricao}`, aoSelecionar: (p) => escolherParaTodos(numero, { produto_id: num(p.codigo) }) });
    if (nome === "novo") return negado("produto-novo") ? null : escolherParaTodos(numero, { produto_novo: { ...i.sugestao } });
    if (nome === "desistir-produto") { delete conferindo.itens[numero]; return atualizar(); }
    if (nome === "grupo") return buscarGrupoProduto({ aoSelecionar: (g) => mudarProduto(numero, { grupo: num(g.codigo), grupo_texto: textoGrupo(g) }) });
    if (nome === "ncm") return buscarClassificacaoFiscal({ aoSelecionar: (c) => mudarProduto(numero, { class_fiscal: num(c.codigo), ncm: c.ncm }) });
    if (nome === "fornecedor") return cadastrarFornecedor();
    if (nome === "sem-pedidos") { conferindo.pedidos = []; return atualizar(); }
    if (nome === "pedidos") {
        return abrirBusca({
            ...configBuscaPedidoFornecedor({ params: { filial: conferindo.filial, fornecedor: conferindo.r.fornecedor.codigo, transacao: conferindo.transacao } }),
            multiplo: {
                rotulo: "Ligar à nota", resumo: (m) => (m.length ? `${m.length} ${m.length === 1 ? "pedido marcado" : "pedidos marcados"}` : "Marque um ou mais pedidos"),
                aoConfirmar: (marcados) => { conferindo.pedidos = marcados.map((p) => num(p.codigo)); atualizar(); return true; },
            },
        });
    }
    return null;
}

const mudarProduto = (numero, campos) => { Object.assign(conferindo.itens[numero].produto_novo, campos); return atualizar(); };

function mudar(campo, numero, el) {
    if (campo.startsWith("p-")) {
        const c = campo.slice(2);
        if (c === "lote") return mudarProduto(numero, { contr_lote_serie: el.checked ? "S" : "N" });
        return mudarProduto(numero, { [c]: c === "tipo" || c === "codunid" ? num(el.value) : el.value.trim() });
    }
    const produto = itemDe(numero).produto.codigo;
    const atual = conferindo.itens[numero] || {};
    if (campo === "unidade") {
        if (el.value === "nova") {
            if (negado("produto-alterar")) { desenhar(); return null; }
            const { opcoes: listas } = conferindo.r;
            const igual = listas.unidades.find((u) => u.sigla.toUpperCase() === itemDe(numero).unidade_xml.toUpperCase());
            conferindo.itens[numero] = { produto_id: produto, unidade_nova: { codunid: igual ? igual.codunid : 0, fator_qtde: "" } };
            desenhar();
            $(`#xml_${igual ? "ft" : "nu"}_${numero}`).trigger("focus");
            return null;
        }
        conferindo.itens[numero] = { produto_id: produto, unidade_id: num(el.value) };
        return atualizar();
    }
    const nova = { ...atual.unidade_nova };
    if (campo === "nova-unidade") nova.codunid = num(el.value); else nova.fator_qtde = campoNumero(el.value) || "";
    conferindo.itens[numero] = { produto_id: produto, unidade_nova: nova };
    if (nova.codunid && nova.fator_qtde) return atualizar();
    return null;
}

/** Fornecedor do XML: abre o cadastro da tela preenchido e volta para a conferência ao fechar. */
function cadastrarFornecedor() {
    abrirCadastroFornecedor(conferindo.r.fornecedor_xml, "#modal-importar-xml", {
        antes: () => { conferindo.cadastrando = true; },
        depois: async () => {
            if (!conferindo) return;
            await conferir();
            conferindo.cadastrando = false;
            desenhar();
            $("#modal-importar-xml").modal("show");
        },
    });
}
function abrirCadastroFornecedor(f, janela, { antes, depois }) {
    if (negado("fornecedor-novo")) return;
    const $f = $("#modal-novo_fornecedor");
    const por = (nome, valor) => $f.find(`[name="${nome}"]`).val(valor || "").trigger("change");
    $f.find(f.tipo === "F" ? "#tipo_f" : "#tipo_j").trigger("click");
    Object.entries({
        doc: f.documento, razao_social: f.razao_social, nome_fantasia: f.nome_fantasia, inscricao: f.inscricao, telefone: f.telefone, email: f.email, cep: f.cep,
        logradouro: f.logradouro, numero: f.numero, complemento: f.complemento, bairro: f.bairro, cidade: f.cidade, estado: f.estado, codibge: f.codigo_ibge,
    }).forEach(([campo, valor]) => por(campo, valor));
    antes();
    $(janela).one("hidden.bs.modal", () => $f.modal("show")).modal("hide");
    $f.one("hidden.bs.modal", depois);
}

/* ------------------------------------------------------------------ preencher a nota */

async function preencher() {
    const { r, xml, filial, transacao, itens: escolhas, confirmado } = conferindo;
    if ((window.produtosSelecionados || []).length) {
        const s = await Swal.fire({
            icon: "question", title: "Substituir os itens da nota?", text: "A nota já tem itens. Eles saem para entrar os do XML.",
            showCancelButton: true, confirmButtonText: "Substituir", cancelButtonText: "Voltar",
        });
        if (!s.isConfirmed) return;
    }
    removerNfse();
    if (nota) remover();
    const linhas = r.itens.flatMap((i) => i.linhas.map((l) => {
        const escolha = escolhas[i.item] || {};
        const novo = escolha.produto_novo || null;
        const unidadeNova = !novo && i.unidade && i.unidade.nova ? escolha.unidade_nova : null;
        const sigla = novo ? (r.opcoes.unidades.find((u) => u.codunid === num(novo.codunid)) || {}).sigla || "" : i.unidade.sigla;
        const criada = novo || unidadeNova ? { id: "nova", sigla, fator_qtde: novo ? 1 : i.unidade.fator_qtde, padr_ent: "N", padr_sai: "N", fracionavel: "S" } : null;
        return {
            uniqueKey: `${Date.now()}_${Math.random()}`, id: novo ? `novo:${i.codigo || i.item}` : String(i.produto.codigo), codigo: novo ? "Novo" : String(i.produto.codigo),
            descricao: novo ? novo.descricao : i.produto.descricao, unidades: criada ? [criada, ...i.unidades] : i.unidades,
            unidade_id: criada ? "nova" : i.unidade.id, unidade: sigla, fator_qtde: criada ? num(criada.fator_qtde) : num(i.unidade.fator_qtde) || 1,
            quantidade: l.quantidade, preco: i.valor_unitario, descontoTipo: "valor", descontoValor: l.desconto, cfop: i.cfop,
            contr_lote_serie: i.controla_lote, lotes: l.lotes, ...(l.pedido ? { pedido: l.pedido } : {}),
            xml: { item: i.item, tributos: l.tributos, produto_novo: novo, unidade_nova: unidadeNova, quantidade: l.quantidade, preco: i.valor_unitario, desconto: l.desconto },
        };
    }));
    const soma = r.parcelas.reduce((s, p) => s + centavos(p.valor), 0);
    nota = {
        xml, filial: String(filial), transacao: String(transacao), fornecedor: String(r.fornecedor.codigo), confirmado, dados: r.nota, cabecalho: r.cabecalho,
        parcelas: r.parcelas.length && r.parcelas.every((p) => p.vencimento) && soma === centavos(r.nota.total) ? r.parcelas : [], forma: "",
    };
    conferindo = null;
    soltarRecebido();
    $("#modal-importar-xml").modal("hide");

    await opcoes.definirFornecedor(r.fornecedor.codigo);
    opcoes.escolherSerie();
    const c = r.cabecalho;
    $("#valor_frete").val(valorBr(c.valor_frete));
    $("#valor_seguro").val(valorBr(c.valor_seguro));
    opcoes.definirOutras(c.valor_outras_despesas);
    if (c.frete && $(`#frete option[value="${c.frete}"]`).length) $("#frete").val(c.frete).trigger("change");
    const obs = String($("#observacoes").val() || "");
    if (c.observacoes && !obs.includes(c.observacoes)) $("#observacoes").val(obs ? `${obs}\n${c.observacoes}` : c.observacoes);
    window.produtosSelecionados = linhas;
    if (linhas.some((l) => l.pedido)) opcoes.ligarPedido(r.pedido_cabecalho, { filial: nota.filial, fornecedor: nota.fornecedor, rateio: r.pedido_rateio });
    documento();
    desenharFaixa();
    opcoes.aoMudar();
    if ($("#forma_pagamento_id").val()) opcoes.SetParcelas();
    toastr.success(`XML da nota nº ${r.nota.numero} importado. Confira os dados e salve.`);
}

/** Número, chave e emissão são os do XML: ficam só para leitura enquanto ele está na nota. */
function documento() {
    const c = nota && nota.cabecalho;
    if (c) {
        $("#numero_nf").val(c.numero_nf);
        $("#chave_nfe").val($("#campo_chave_nfe").hasClass("d-none") ? "" : c.chave_nfe);
        $("#data_emissao").val(c.data_emissao);
    }
    $("#numero_nf, #chave_nfe, #data_emissao").prop("readonly", !!c);
}

function desenharFaixa() {
    $("#xml_na_nota").remove();
    if (!nota) return;
    const semParcelas = nota.parcelas.length ? "As parcelas são as do XML; escolha a forma de pagamento para vê-las." : "O XML não traz parcelas que somem o total: valem as da forma de pagamento.";
    $("#campo_bloco_produtos .card-body").first().prepend(`<div id="xml_na_nota" class="alert alert-light border small m-2 d-flex flex-wrap justify-content-between align-items-center" style="gap:.25rem 1rem">
        <span><i class="fas fa-file-code mr-1" aria-hidden="true"></i><b>XML da NF-e nº ${escapar(nota.dados.numero)}</b> · ${escapar(nota.dados.emitente)} · ${reais(nota.dados.total)}. ${semParcelas}</span>
        <span><button type="button" class="btn btn-sm btn-outline-primary mr-1" id="btn-diferencas-xml">Comparar com a regra fiscal</button><button type="button" class="btn btn-sm btn-outline-danger" id="btn-remover-xml">Remover XML</button></span></div>`);
}

/** Tira o XML da nota. Os itens ficam, menos os que só existem por causa dele (produto ou unidade a cadastrar). */
function remover() {
    if (!nota) return 0;
    nota = null;
    const antes = window.produtosSelecionados.length;
    window.produtosSelecionados = window.produtosSelecionados.filter((p) => !(p.xml && (p.xml.produto_novo || p.unidade_id === "nova")));
    window.produtosSelecionados.forEach((p) => { delete p.xml; });
    $("#valor_frete, #valor_seguro").val("0");
    documento();
    $("#chave_nfe").val("");
    desenharFaixa();
    opcoes.aoMudar();
    if ($("#forma_pagamento_id").val()) opcoes.SetParcelas();
    return antes - window.produtosSelecionados.length;
}

/** Impostos do XML × regra fiscal nos itens que já têm produto cadastrado. */
function comparar() {
    const entrada = opcoes.entrada();
    const linhas = window.produtosSelecionados || [];
    if (!nota || !entrada) return;
    const produtos = entrada.produtos.map((p, i) => ({ ...p, xml_item: linhas[i].xml ? linhas[i].xml.item : undefined, cfop: linhas[i].cfop })).filter((p, i) => p.xml_item && !linhas[i].xml.produto_novo);
    if (!produtos.length) { toastr.warning("Os itens deste XML são produtos novos: a comparação só é feita com produto já cadastrado."); return; }
    abrirDiferencas({ ...entrada, produtos, xml: nota.xml });
}

async function perguntarRemover(texto) {
    const s = await Swal.fire({
        icon: "question", title: "Remover o XML da nota?", html: texto, showCancelButton: true, confirmButtonText: "Remover XML", cancelButtonText: "Voltar",
    });
    if (s.isConfirmed) remover();
}

/* ------------------------------------------------------------------ usado pela tela da nota */

/** Empresa, transação ou fornecedor trocados: o XML foi conferido para os de antes. */
export function conferirContextoXml() {
    conferirContextoNfse();
    if (!nota) return;
    const mudou = String($("#filial_id").val() || "") !== nota.filial || String($("#fornecedor_id").val() || "") !== nota.fornecedor
        || ($("#transacao").val() && String($("#transacao").val()) !== nota.transacao);
    if (!mudou) return;
    const sairam = remover();
    toastr.warning(`O XML saiu da nota porque a empresa, o fornecedor ou a transação mudou${sairam ? ` (com ${sairam} ${sairam === 1 ? "item a cadastrar" : "itens a cadastrar"})` : ""}. Importe de novo para usá-lo.`);
}

/** Item do XML não sai sozinho: a nota precisa ter todos. true = tratado aqui. */
export function impedirRemocao(p) {
    if (!nota || !p || !p.xml) return false;
    perguntarRemover("A nota importada precisa ter todos os itens do XML. Para lançar sem este item, remova o XML: os outros itens continuam na nota, e os impostos passam a ser os da regra fiscal.");
    return true;
}

const igualAoXml = (p, desconto) => Math.abs(p.quantidade - p.xml.quantidade) < 1e-6 && Math.abs(p.preco - p.xml.preco) < 1e-7 && centavos(desconto) === centavos(p.xml.desconto);

/** Impostos do XML para a prévia; os valores exatos só valem com quantidade, preço e desconto iguais aos dele. */
export function tributosDoXml(p, desconto) {
    if (!nota || !p.xml || !p.xml.tributos) return undefined;
    return igualAoXml(p, desconto) ? p.xml.tributos : { ...p.xml.tributos, valores: undefined };
}

/** Etiqueta do item na grade. */
export function linhaXml(p) {
    if (!p.xml) return "";
    return `<div class="grid-subtitulo"><span class="badge badge-light border mr-1">Item ${escapar(p.xml.item)} do XML</span>${p.xml.produto_novo ? '<span class="badge badge-info mr-1">Produto novo</span>' : ""}${p.unidade_id === "nova" && !p.xml.produto_novo ? '<span class="badge badge-info">Unidade nova</span>' : ""}</div>`;
}

export const freteSeguroXml = () => (nota ? { frete: nota.cabecalho.valor_frete, seguro: nota.cabecalho.valor_seguro } : {});

/**
 * Prévia dos impostos quando há produto que ainda não existe (a API não tem como calcular pela regra): valem os do XML.
 * null = calcular na API.
 */
export function previaSemCalculo(itens, outras) {
    if (!nota || !itensDoXml().some((p) => p.xml.produto_novo)) return null;
    const t = { icms: 0, icmsSt: 0, ipi: 0, fcp: 0, fcpSt: 0, pis: 0, cofins: 0, ii: 0 };
    let desonerado = 0;
    let devolvido = 0;
    let liquido = 0;
    window.produtosSelecionados.forEach((p, n) => {
        liquido += itens[n].quantidade * itens[n].valor_unitario - itens[n].valor_desconto;
        const v = (p.xml && p.xml.tributos && p.xml.tributos.valores) || {};
        Object.keys(t).forEach((g) => { t[g] += num(v[g] && v[g].valor); });
        desonerado += num(v.icms && v.icms.desonerado);
        devolvido += num(v.ipi && v.ipi.valorDevolvido);
    });
    const { frete, seguro } = freteSeguroXml();
    const total = liquido + num(frete) + num(seguro) + num(outras) + t.ipi + devolvido + t.icmsSt + t.fcpSt - desonerado;
    return {
        total: { total: Math.round(total * 100) / 100 }, produtos: { totais: t },
        avisos: ["Há produto novo na nota: o cálculo completo é feito ao salvar."],
    };
}

/** Campos do XML no item e na nota ao salvar. */
export const itemParaSalvar = (p) => (nota && p.xml ? {
    xml_item: p.xml.item,
    produto_novo: p.xml.produto_novo ? { ...p.xml.produto_novo, grupo_texto: undefined } : undefined,
    unidade_nova: p.unidade_id === "nova" && !p.xml.produto_novo ? p.xml.unidade_nova : undefined,
} : {});
export const notaParaSalvar = () => (nota ? {
    importacao_xml: { xml: nota.xml, confirmar_destinatario: nota.confirmado || undefined },
    valor_frete: nota.cabecalho.valor_frete, valor_seguro: nota.cabecalho.valor_seguro,
} : nfseParaSalvar());

/* ------------------------------------------------------------------ parcelas do XML */

const totalDaTela = () => campoNumero($("#total_geral").val());
const parcelasValem = () => nota && nota.parcelas.length > 0 && nota.parcelas.reduce((s, p) => s + centavos(p.valor), 0) === centavos(totalDaTela());

/** O total foi calculado de novo. true = as parcelas da tela são as do XML e continuam valendo. */
export const manterParcelas = () => $("#tb_parcelas [data-parcela-xml]").length > 0 && parcelasValem();

/**
 * As parcelas são desenhadas pela forma de pagamento (helper_form_sale.js); com o XML, as linhas são refeitas com o
 * vencimento e o valor dele. O campo do valor tem outro id para a divisão do total pela forma não mexer nele.
 */
function aplicarParcelas() {
    const $tb = $("#tb_parcelas");
    const $linhas = $tb.children();
    if (!nota || !nota.parcelas.length || !$linhas.length || $linhas.first().is("[data-parcela-xml]")) return;
    const forma = String($("#forma_pagamento_id").val() || "");
    if (nota.forma && nota.forma !== forma) { nota.parcelas = []; desenharFaixa(); return; } // trocou a forma: passam a valer as dela
    if (!parcelasValem()) return;
    nota.forma = forma;
    const modelo = $linhas.first().prop("outerHTML");
    const dias = ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"];
    const hoje = new Date(`${new Date().toLocaleDateString("sv-SE")}T12:00:00`);
    const novas = nota.parcelas.map((p, i) => {
        const $l = $(modelo.replace(/valor_parcela_0/g, `xml_valor_parcela_${i}`).replace(/(parcela_(?:vencimento|semana|span|tipo_recebimento))_0/g, `$1_${i}`)).attr("data-parcela-xml", i);
        const dia = new Date(`${p.vencimento}T12:00:00`);
        $l.find(".parcelas_seq").val(i + 1).attr("value", i + 1);
        if ($l.is("tr")) $l.children("td").first().contents().filter((_, no) => no.nodeType === 3).each((_, no) => { no.textContent = i + 1; });
        else $l.find(".badge").first().html(`<i class="fas fa-file-invoice-dollar mr-1"></i> Parcela ${i + 1}`);
        $l.find(".parcelas_valor").val(valorBr(p.valor));
        $l.find(".parcelas_vencimento").val(p.vencimento);
        $l.find(`#parcela_semana_${i}`).text(dias[dia.getDay()]);
        $l.find(`#parcela_span_${i}`).text(Math.round((dia - hoje) / 86400000));
        return $l;
    });
    $tb.empty().append(novas);
}

/** NF-e de Documentos fiscais recebidos ou da Qive: busca o XML na rota e confere assim que a transação é escolhida. */
async function abrirRecebido(rota) {
    const r = await api_requisicao("GET", rota);
    if (!r.ok) { avisarErroApi(r, "Não foi possível abrir a NF-e recebida"); return; }
    recebido = r.dados;
    $(".content > .container-fluid").first().prepend(`<div class="alert alert-light border d-flex flex-wrap align-items-center" id="aviso_recebido" role="status" style="gap:.5rem">
        <span class="mr-auto"><i class="fas fa-file-import mr-1" aria-hidden="true"></i>Lançando a <b>NF-e nº ${escapar(recebido.numero)}</b> de ${escapar(recebido.emitente)} (${reais(recebido.valor)}). Escolha a transação para conferir o XML.</span>
        <button type="button" class="btn btn-sm btn-link p-0" id="btn-soltar-recebido">Não usar este XML</button></div>`);
    $("#btn-soltar-recebido").on("click", soltarRecebido);
    const conferirSePuder = () => { if (recebido && !conferindo && $("#filial_id").val() && $("#transacao").val()) conferirXml(recebido.xml); };
    $(document).on("change.recebido", "#transacao", () => setTimeout(conferirSePuder));
    conferirSePuder();
}
function soltarRecebido() {
    recebido = null;
    $(document).off("change.recebido");
    $("#aviso_recebido").remove();
}

/**
 * Liga o botão "Importar XML".
 * @param {object} o funções da tela: definirFornecedor(codigo), escolherSerie(), definirOutras(valor), aoMudar(),
 *   SetParcelas(), ligarPedido(cabecalho, contexto), entrada() → corpo do cálculo dos impostos
 */
export function iniciarImportarXml(o) {
    opcoes = o;
    iniciarNfse({ ...o, cadastrarFornecedor: abrirCadastroFornecedor, removerNfe: remover });
    const $arquivo = $('<input type="file" accept=".xml,text/xml,application/xml" class="d-none" id="arquivo_xml_nota" aria-label="Arquivo XML da NF-e ou da NFS-e">').appendTo("body");
    $("#btn-importar-xml, #btn-importar-nfse").off("click").on("click", () => {
        if (!$("#filial_id").val() || !$("#transacao").val()) { toastr.error("Escolha a empresa e a transação antes de importar o XML"); return; }
        if (recebido) { conferirXml(recebido.xml); return; }
        $arquivo.val("").trigger("click");
    });
    $arquivo.on("change", function () { escolherArquivo(this.files[0]); });
    $(document).on("click", "#btn-remover-xml", () => perguntarRemover("Os itens continuam na nota, menos os produtos e as unidades que seriam cadastrados. Os impostos passam a ser os da regra fiscal."));
    $(document).off("click.diferencas").on("click.diferencas", "#btn-diferencas-xml", comparar);
    // Depois do tratamento da série (que limpa o número): volta o documento do XML
    $(document).on("change.xml_nota", "#serie", () => { if (nota) documento(); });
    const parcelas = document.getElementById("tb_parcelas");
    if (parcelas) new MutationObserver(aplicarParcelas).observe(parcelas, { childList: true });
    const url = new URLSearchParams(location.search);
    if (/^\d+$/.test(url.get("documento") || "")) abrirRecebido(`/dfe/documentos/${url.get("documento")}/entrada`);
    else if (/^\d{44}$/.test(url.get("qive") || "")) abrirRecebido(`/notas_qive/entrada?${new URLSearchParams({ chave: url.get("qive"), empresa: url.get("empresa") || "", tipo: url.get("tipo") || "" })}`);
}
