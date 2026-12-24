import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { abrirBusca, escapar } from "../../../helpers/modal_busca.js";
import { buscarServico, textoServico } from "../../../helpers/buscas/servico.js";
import { configBuscaPedidoFornecedor } from "../../../helpers/buscas/orcamento_compra.js";
import { definirRetencoes, incluirServicos, limparServicos, listaServicos, soltarXmlDosServicos, totaisServicos } from "./servicos_nota.js";

/*
 * Importar o XML da NFS-e do prestador na nota de entrada (computador e celular; api/docs/nota_entrada/08_xml_nfse.md).
 * importar_xml_nota.js lê o arquivo, reconhece a NFS-e e chama abrirNfse(). A API confere (POST /faturamentos/entrada/xml):
 * fornecedor, tomador, serviço do Maestria ERP, impostos retidos e pedido de compra. Com tudo resolvido, o serviço vai para o
 * quadro Serviços; ao salvar, a API lê o XML outra vez.
 */

const num = (v) => Number(v) || 0;
const reais = (v) => `R$ ${num(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const perc = (v) => `${num(v).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
const dataBr = (d) => String(d || "").split("-").reverse().join("/");
const ORIGENS = { fornecedor: "o da última nota deste fornecedor", empresa: "o serviço padrão da empresa", lista: "o único do cadastro com este item da lista de serviços" };

let opcoes = {};       // funções da tela, as mesmas de iniciarImportarXml, e cadastrarFornecedor(dados, modal, aoVoltar)
let conferindo = null; // { xml, filial, transacao, servico, pedidos, pedido_item, confirmado, r } com a janela aberta
let nota = null;       // NFS-e que está na nota: { xml, filial, transacao, fornecedor, confirmado, dados }
let ultima = 0;

export const ehNfse = (xml) => /<(?:[\w-]+:)?(?:infNFSe|InfNfse)[\s>]/.test(String(xml || ""));
export const temNfse = () => !!nota;

/** Confere o XML com a empresa e a transação da tela e abre a janela. */
export async function abrirNfse(xml) {
    const c = { xml, filial: $("#filial_id").val(), transacao: $("#transacao").val(), servico: 0, pedidos: [], pedido_item: null, confirmado: false, r: null };
    conferindo = c;
    if (await conferir()) abrirJanela();
    else if (conferindo === c) conferindo = null;
}

async function conferir() {
    const c = conferindo;
    const pedido = ++ultima;
    const r = await api_requisicao("POST", "/faturamentos/entrada/xml", {
        xml: c.xml, filial: c.filial, transacao: c.transacao, servico: c.servico || undefined, pedidos: c.pedidos, pedido_item: c.pedido_item || undefined,
    });
    if (pedido !== ultima || conferindo !== c) return false;
    if (!r.ok) {
        if (r.status === 409) Swal.fire({ icon: "warning", title: "Nota já lançada", text: r.mensagem, confirmButtonText: "Entendi" });
        else avisarErroApi(r, "Não foi possível importar a NFS-e");
        return false;
    }
    c.r = r.dados;
    return true;
}
async function atualizar() { if (await conferir()) desenhar(); }

/* ------------------------------------------------------------------ janela de conferência */

function abrirJanela() {
    $("#modal-importar-nfse").remove();
    $("body").append(`
        <div class="modal fade" id="modal-importar-nfse" tabindex="-1" role="dialog" aria-labelledby="titulo_importar_nfse" aria-hidden="true" data-backdrop="static">
            <div class="modal-dialog modal-lg modal-dialog-scrollable" role="document"><div class="modal-content">
                <div class="modal-header">
                    <div><h5 class="modal-title" id="titulo_importar_nfse">Conferir o XML da NFS-e</h5><div class="grid-subtitulo" id="nfse_subtitulo"></div></div>
                    <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
                </div>
                <div class="modal-body" id="nfse_corpo"></div>
                <div class="modal-footer">
                    <span class="mr-auto small" id="nfse_pendencias" aria-live="polite"></span>
                    <button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
                    <button type="button" class="btn btn-primary" id="nfse_preencher"><i class="fas fa-check mr-1" aria-hidden="true"></i>Preencher a nota</button>
                </div>
            </div></div>
        </div>`);
    const $m = $("#modal-importar-nfse");
    $m.on("click", "[data-nfse-acao]", function () { ACOES[this.dataset.nfseAcao](); });
    $m.on("change", "#nfse_confirmar", function () { conferindo.confirmado = this.checked; rodape(); });
    $m.on("change", "#nfse_pedido_item", function () {
        const s = conferindo.r.pedido_servicos[Number(this.value)];
        conferindo.pedido_item = s ? { codigo: s.pedido, item: s.item } : null;
        atualizar();
    });
    $m.on("click", "#nfse_preencher", preencher);
    // Janela escondida para cadastrar o fornecedor volta depois; fechada de vez, a conferência acaba
    $m.on("hidden.bs.modal", (e) => { if (e.target === $m[0] && !(conferindo && conferindo.cadastrando)) { conferindo = null; $m.remove(); } });
    desenhar();
    $m.modal("show");
}

const alerta = (tipo, html) => `<div class="alert alert-${tipo} py-2 px-3 mb-2 small">${html}</div>`;
const linha = (rotulo, valor, classe = "") => `<tr class="${classe}"><td>${rotulo}</td><td class="text-right grid-numero">${valor}</td></tr>`;

/** Do valor do serviço ao valor a pagar, como na nota do prestador. */
function quadroValores(n) {
    const { valores: v, impostos: i } = n;
    const menos = (rotulo, valor) => (num(valor) ? linha(rotulo, `− ${reais(valor)}`) : "");
    const contribuicoes = num(i.pis) + num(i.cofins) + num(i.csll);
    const informativos = [
        !i.iss.retido && num(i.iss.valor) ? `ISS de ${perc(i.iss.aliquota)} (${reais(i.iss.valor)}), pago pelo prestador` : "",
        i.ibscbs && (num(i.ibscbs.ibs) || num(i.ibscbs.cbs)) ? `IBS ${reais(i.ibscbs.ibs)} e CBS ${reais(i.ibscbs.cbs)}` : "",
    ].filter(Boolean);
    return `<table class="table table-sm mb-1"><tbody>
            ${linha("Valor do serviço", reais(v.servicos))}${menos("Desconto", v.desconto)}
            ${i.iss.retido ? menos(`ISS retido (${perc(i.iss.aliquota)})`, i.iss.valor) : ""}${menos("INSS retido", i.inss)}${menos("IRRF retido", i.irrf)}
            ${contribuicoes ? menos(`PIS/COFINS/CSLL retidos`, contribuicoes) : ""}
            ${linha("Valor a pagar", reais(v.bruto - v.retencoes), "font-weight-bold")}
        </tbody></table>
        ${informativos.length ? `<div class="grid-subtitulo mb-3">Não descontados: ${informativos.join("; ")}.</div>` : '<div class="mb-3"></div>'}`;
}

function quadroServico(r) {
    const trocar = '<button type="button" class="btn btn-sm btn-link p-0 ml-1" data-nfse-acao="servico">Trocar</button>';
    if (r.servicos.some((s) => s.pedido)) {
        return r.servicos.map((s) => `<div class="small"><i class="fas fa-check-circle text-success mr-1" aria-hidden="true"></i><b>${escapar(textoServico({ codigo: s.servico, descricao: s.descricao }))}</b>
            <span class="grid-subtitulo">pedido ${escapar(s.pedido.codigo)}: ${num(s.quantidade).toLocaleString("pt-BR")} × ${reais(s.valor_unitario)}</span></div>`).join("");
    }
    if (!r.servico) {
        return `<div class="small text-danger mb-1">Escolha o serviço do cadastro para lançar esta nota.</div>
            <button type="button" class="btn btn-sm btn-outline-primary" data-nfse-acao="servico"><i class="fas fa-search mr-1" aria-hidden="true"></i>Escolher serviço</button>`;
    }
    return `<div class="small"><i class="fas fa-check-circle text-success mr-1" aria-hidden="true"></i><b>${escapar(textoServico(r.servico))}</b>
        ${ORIGENS[r.servico.origem] ? `<span class="grid-subtitulo">${ORIGENS[r.servico.origem]}</span>` : ""}${trocar}</div>`;
}

function quadroPedido(r) {
    if (!r.aceita_pedido || !r.fornecedor) return "";
    const escolha = r.escolher_pedido_item ? `<label class="small mb-0 mt-2" for="nfse_pedido_item">Qual serviço do pedido esta nota atende?</label>
        <select class="form-control form-control-sm" id="nfse_pedido_item"><option value="">Nenhum, lançar sem ligar</option>
            ${r.pedido_servicos.map((s, i) => `<option value="${i}">Pedido ${escapar(s.pedido)}: ${escapar(s.descricao)} (${num(s.disponivel).toLocaleString("pt-BR")} × ${reais(s.unitario)})</option>`).join("")}</select>` : "";
    return `<h6 class="mb-1 mt-3">Pedido de compra</h6>
        <div class="d-flex flex-wrap align-items-center" style="gap:.5rem"><button type="button" class="btn btn-sm btn-outline-primary" data-nfse-acao="pedidos"><i class="fas fa-file-import mr-1" aria-hidden="true"></i>Pedido de compra</button>
            <span class="small text-muted">${r.pedidos.length ? `${r.servicos.some((s) => s.pedido) ? "Ligada" : "Escolhido"}: ${r.pedidos.join(", ")}.` : "Escolha o pedido que esta nota atende (opcional)."}</span>
            ${r.pedidos.length ? '<button type="button" class="btn btn-sm btn-link p-0" data-nfse-acao="sem-pedidos">Não ligar a pedido</button>' : ""}</div>${escolha}`;
}

function desenhar() {
    const { r, confirmado } = conferindo;
    const n = r.nota;
    $("#nfse_subtitulo").text([`NFS-e nº ${n.numero}`, `emitida em ${dataBr(n.emissao)}`, n.competencia && n.competencia.slice(0, 7) !== n.emissao.slice(0, 7) ? `competência ${dataBr(n.competencia.slice(0, 7))}` : ""].filter(Boolean).join(" · "));
    const fornecedor = r.fornecedor
        ? `<div class="mb-2"><small class="text-muted d-block">Fornecedor</small><b>${escapar(r.fornecedor.codigo)} - ${escapar(r.fornecedor.nome)}</b> <span class="grid-subtitulo">${escapar(n.documento)}</span></div>`
        : alerta("warning", `<b>Fornecedor não cadastrado:</b> ${escapar(n.emitente)} (${escapar(n.documento)}).
            <button type="button" class="btn btn-sm btn-primary ml-2" data-nfse-acao="fornecedor"><i class="fas fa-plus mr-1" aria-hidden="true"></i>Cadastrar com os dados do XML</button>`);
    const confirmacoes = r.confirmacoes.map((c) => alerta("warning", `${escapar(c.mensagem)}
        <div class="custom-control custom-checkbox mt-1"><input type="checkbox" class="custom-control-input" id="nfse_confirmar" ${confirmado ? "checked" : ""}>
        <label class="custom-control-label" for="nfse_confirmar">Conferi e quero lançar a nota nesta empresa</label></div>`)).join("");
    const avisos = r.avisos.length ? alerta("info", `<ul class="pl-3 mb-0">${r.avisos.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul>`) : "";
    const codigos = [n.item_lista ? `Item da lista ${escapar(n.item_lista)}` : "", n.nbs ? `NBS ${escapar(n.nbs)}` : ""].filter(Boolean).join(" · ");
    const rolagem = $("#nfse_corpo").scrollTop();
    $("#nfse_corpo").html(`${fornecedor}${confirmacoes}${avisos}
        <h6 class="mb-1 mt-3">Serviço na nota do prestador</h6>
        <div class="small">${escapar(n.descricao || "Sem descrição no XML")}</div>${codigos ? `<div class="grid-subtitulo">${codigos}</div>` : ""}
        <h6 class="mb-1 mt-3">Serviço no Maestria ERP</h6>${quadroServico(r)}${quadroPedido(r)}
        <h6 class="mb-1 mt-3">Valores</h6>${quadroValores(n)}`).scrollTop(rolagem);
    rodape();
}

function rodape() {
    const { r, confirmado } = conferindo;
    const faltas = [!r.fornecedor ? "cadastre o fornecedor" : "", r.confirmacoes.length && !confirmado ? "confirme o tomador" : "", r.falta === "servico" ? "escolha o serviço" : ""].filter(Boolean);
    $("#nfse_pendencias").toggleClass("text-danger", faltas.length > 0).toggleClass("text-success", !faltas.length).text(faltas.length ? `Falta: ${faltas.join(", ")}.` : "Tudo resolvido.");
    $("#nfse_preencher").prop("disabled", faltas.length > 0);
}

const ACOES = {
    servico: () => buscarServico({ titulo: "Serviço no Maestria ERP", aoSelecionar: (s) => { conferindo.servico = num(s.codigo); atualizar(); } }),
    "sem-pedidos": () => { conferindo.pedidos = []; conferindo.pedido_item = null; atualizar(); },
    pedidos: () => abrirBusca({
        ...configBuscaPedidoFornecedor({ params: { filial: conferindo.filial, fornecedor: conferindo.r.fornecedor.codigo, transacao: conferindo.transacao } }),
        multiplo: {
            rotulo: "Ligar à nota", resumo: (m) => (m.length ? `${m.length} ${m.length === 1 ? "pedido marcado" : "pedidos marcados"}` : "Marque um ou mais pedidos"),
            aoConfirmar: (marcados) => { conferindo.pedidos = marcados.map((p) => num(p.codigo)); conferindo.pedido_item = null; atualizar(); return true; },
        },
    }),
    fornecedor: () => opcoes.cadastrarFornecedor(conferindo.r.fornecedor_xml, "#modal-importar-nfse", {
        antes: () => { conferindo.cadastrando = true; },
        depois: async () => {
            if (!conferindo) return;
            await conferir();
            conferindo.cadastrando = false;
            desenhar();
            $("#modal-importar-nfse").modal("show");
        },
    }),
};

/* ------------------------------------------------------------------ preencher a nota */

async function preencher() {
    const { r, xml, filial, transacao, confirmado } = conferindo;
    const temItens = listaServicos().length + (window.produtosSelecionados || []).length > 0;
    if (temItens) {
        const s = await Swal.fire({
            icon: "question", title: "Substituir os itens da nota?", text: "A nota já tem itens. Eles saem para entrar o serviço do XML.",
            showCancelButton: true, confirmButtonText: "Substituir", cancelButtonText: "Voltar",
        });
        if (!s.isConfirmed) return;
    }
    opcoes.removerNfe();
    if (nota) remover();
    limparServicos();
    window.produtosSelecionados = [];
    nota = { xml, filial: String(filial), transacao: String(transacao), fornecedor: String(r.fornecedor.codigo), confirmado, dados: r.nota };
    conferindo = null;
    $("#modal-importar-nfse").modal("hide");

    await opcoes.definirFornecedor(r.fornecedor.codigo);
    if (!nota) return;
    opcoes.escolherSerie("99");
    incluirServicos(r.servicos.map((s) => ({ ...s, do_xml: s.tributos ? JSON.stringify(s.tributos) : "" })));
    definirRetencoes(r.retencoes);
    if (r.servicos.some((s) => s.pedido)) opcoes.ligarPedido(r.pedido_cabecalho, { filial: nota.filial, fornecedor: nota.fornecedor, rateio: r.pedido_rateio });
    documento();
    desenharFaixa();
    opcoes.aoMudar();
    if ($("#forma_pagamento_id").val()) opcoes.SetParcelas();
    toastr.success(`NFS-e nº ${r.nota.numero} importada. Confira os dados e salve.`);
}

/** Número e emissão são os do XML: ficam só para leitura. A chave da NFS-e tem 50 números e não vai no campo da NF-e. */
export function documento() {
    if (nota) {
        $("#numero_nf").val(nota.dados.numero);
        $("#data_emissao").val(nota.dados.emissao);
        $("#chave_nfe").val("");
    }
    $("#numero_nf, #chave_nfe, #data_emissao").prop("readonly", !!nota);
}

export const problemaDaNfse = () => {
    if (!nota) return "";
    if ((window.produtosSelecionados || []).length) return "A NFS-e só tem serviços: retire os produtos ou remova o XML.";
    const { liquido } = totaisServicos();
    return Math.abs(liquido - nota.dados.valores.bruto) < 0.01 ? "" : `Os serviços da nota somam ${reais(liquido)}, e a NFS-e é de ${reais(nota.dados.valores.bruto)}`;
};

/** Faixa no quadro Serviços: qual XML está na nota e se os serviços ainda somam o valor dele. */
export function desenharFaixa() {
    $("#nfse_na_nota").remove();
    if (!nota) return;
    const problema = problemaDaNfse();
    $("#campo_bloco_servicos .card-body").first().prepend(`<div id="nfse_na_nota" class="alert alert-light border small m-2 d-flex flex-wrap justify-content-between align-items-center" style="gap:.25rem 1rem">
        <span><i class="fas fa-file-code mr-1" aria-hidden="true"></i><b>XML da NFS-e nº ${escapar(nota.dados.numero)}</b> · ${escapar(nota.dados.emitente)} · ${reais(nota.dados.valores.bruto)}.${problema ? `<br><span class="text-danger">${escapar(problema)}.</span>` : ""}</span>
        <button type="button" class="btn btn-sm btn-outline-danger" id="btn-remover-nfse">Remover XML</button></div>`);
}

/** Tira a NFS-e da nota: os serviços ficam, com os impostos da regra fiscal. */
export function remover() {
    if (!nota) return;
    nota = null;
    soltarXmlDosServicos();
    documento();
    desenharFaixa();
    opcoes.aoMudar();
    if ($("#forma_pagamento_id").val()) opcoes.SetParcelas();
}

export function conferirContextoNfse() {
    if (!nota) return;
    const mudou = String($("#filial_id").val() || "") !== nota.filial || String($("#fornecedor_id").val() || "") !== nota.fornecedor
        || ($("#transacao").val() && String($("#transacao").val()) !== nota.transacao);
    if (!mudou) return;
    remover();
    toastr.warning("O XML da NFS-e saiu da nota porque a empresa, o fornecedor ou a transação mudou. Importe de novo para usá-lo.");
}

export const nfseParaSalvar = () => (nota ? { importacao_nfse: { xml: nota.xml, confirmar_destinatario: nota.confirmado || undefined }, numero_nf: nota.dados.numero } : {});

export function iniciarNfse(o) {
    opcoes = o;
    $(document).off("click.nfse").on("click.nfse", "#btn-remover-nfse", async () => {
        const s = await Swal.fire({
            icon: "question", title: "Remover o XML da nota?", text: "Os serviços continuam na nota, e os impostos passam a ser os da regra fiscal.", showCancelButton: true, confirmButtonText: "Remover XML", cancelButtonText: "Voltar",
        });
        if (s.isConfirmed) remover();
    });
    // Depois do tratamento da série (que limpa o número): volta o documento do XML
    $(document).off("change.nfse_nota").on("change.nfse_nota", "#serie", () => { if (nota) documento(); });
}
