import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar } from "../../../helpers/modal_busca.js";
import { buscarCliente, textoCliente } from "../../../helpers/buscas/cliente.js";
import { buscarNota } from "../../../helpers/buscas/nota.js";

/*
 * Cliente na nota de entrada (computador e celular; api/docs/nota_entrada/05_cliente_e_lote.md). A transação diz se a nota
 * é de fornecedor ou de cliente (devolução de venda e retornos): o mesmo campo (#fornecedor_id) passa a buscar cliente, e
 * aparece a "Nota de origem", que traz os itens com o saldo a devolver, o preço, o desconto e os lotes da venda.
 * O item trazido fica com produto.origem = { nota, item, saldo, fator_qtde, unidade, travado }. A API confere tudo de novo.
 */

const num = (v) => Number(v) || 0;
const qtd = (v) => num(v).toLocaleString("pt-BR", { maximumFractionDigits: 6 });
const transacao = () => $("#transacao option:selected");
const dado = (nome) => String(transacao().data(nome) || "").toUpperCase();
const itens = () => window.produtosSelecionados || [];

let opcoes = {};
let parceiro = "F"; // o da última transação escolhida: a lista vazia, enquanto recarrega, não troca o campo
let origem = null; // { codigo, texto, cliente, filial, transacao }
let pedidoOrigem = 0;

export const ehCliente = () => parceiro === "C";
export const rotuloParceiro = () => (ehCliente() ? "cliente" : "fornecedor");
export const notaDeOrigem = () => (ehCliente() && origem ? origem.codigo : 0);
const devolucao = () => ehCliente() && dado("tipo") === "D";
const usaOrigem = () => ehCliente() && !!transacao().val() && (devolucao() || dado("referenciar") === "S");
export const exigeOrigem = () => usaOrigem() && dado("referenciar") === "S" && dado("digitar_chave_nf") !== "S";

/** Parcelas só com financeiro na transação; a devolução de cliente não tem parcelas (o valor vai para o crédito). */
export const geraParcelas = () => !!transacao().val() && transacao().data("gera_financeiro") !== "N" && !devolucao();

/** Aviso no lugar das parcelas. */
export function avisoSemParcelas() {
    if (!ehCliente()) return "Esta transação não gera financeiro: a nota é gravada sem parcelas a pagar.";
    return {
        CREDITO: "O valor da nota vira crédito do cliente ao salvar.",
        DEBITO: "O valor da nota vira débito do cliente ao salvar.",
        CONTA_RECEBER: "Ao salvar, a nota gera uma conta a receber do cliente no valor total.",
        CONTA_PAGAR: "Ao salvar, a nota gera uma conta a pagar para o fornecedor vinculado ao cliente.",
    }[dado("gera_credito")] || "Esta transação não gera financeiro nem crédito: a nota é gravada sem parcelas.";
}

const ligados = () => itens().filter((p) => p.origem);

/** Linha do item na grade: a nota de origem e a quantidade que passa do saldo. */
export function linhaOrigem(p) {
    if (!p.origem) return "";
    const base = (x) => x.quantidade * (num(x.fator_qtde) || 1);
    const total = ligados().filter((x) => x.origem.item === p.origem.item).reduce((s, x) => s + base(x), 0) / (num(p.origem.fator_qtde) || 1);
    return `<div class="grid-subtitulo"><span class="badge badge-light border mr-1">${escapar(p.origem.texto)}</span>Saldo a devolver: ${qtd(p.origem.saldo)} ${escapar(p.origem.unidade)}</div>`
        + (total - p.origem.saldo > 1e-6 ? '<div class="text-danger small">Passa do saldo que ainda pode ser devolvido</div>' : "");
}

function desenharOrigem() {
    $("#campo_nota_origem").toggleClass("d-none", !usaOrigem());
    $("#rotulo_nota_origem").toggleClass("obrigatorio", exigeOrigem());
    $("#nota_origem").text(origem ? origem.texto : "");
    $("#nota_origem_p").text("");
    $("#nota_origem_ajuda").text(devolucao()
        ? "A nota de venda que está sendo devolvida: traz os itens, o preço, os impostos e os lotes."
        : "A nota de saída que está voltando: traz os itens, o preço, os impostos e os lotes.");
}

/** Desliga a nota de origem; os itens dela saem, porque só valem para aquela nota. */
function soltarOrigem(motivo = "") {
    if (!origem) return;
    origem = null;
    pedidoOrigem += 1;
    window.produtosSelecionados = itens().filter((p) => !p.origem);
    desenharOrigem();
    opcoes.aoMudar();
    if (motivo) toastr.warning(motivo);
}

/** Transação, empresa ou parceiro mudou: troca o campo Cliente/Fornecedor e confere a nota de origem. */
export function conferirParceiro() {
    if (transacao().val()) {
        const novo = dado("cli_for") === "C" ? "C" : "F";
        if (novo !== parceiro) {
            parceiro = novo;
            $("#fornecedor_id, #chave_pix").val("");
            $("#fornecedor, #fornecedor_p").text("");
            opcoes.aoTrocarEstado(null);
        }
        if (origem && (String(origem.transacao) !== String(transacao().val()) || String(origem.filial) !== String($("#filial_id").val() || ""))) {
            soltarOrigem("Os itens da nota de origem saíram porque a empresa ou a transação mudou.");
        }
    }
    const nome = ehCliente() ? "Cliente" : "Fornecedor";
    const $campo = $("#fornecedor").closest(".form-group");
    const $rotulo = $campo.find("label").first();
    $rotulo.contents().filter(function () { return this.nodeType === 3; }).first().replaceWith(`${nome} `);
    $("#fornecedor").attr("data-placeholder", `Buscar ${nome.toLowerCase()}`);
    $("#fornecedor_btn").attr("title", `Buscar ${nome.toLowerCase()}`);
    $("#novoClie, #btn-importar-xml").toggleClass("d-none", ehCliente());
    $("#chave_pix").closest(".form-group").toggleClass("d-none", ehCliente());
    $("#ajuda_data_emissao").text(`A data da nota do ${nome.toLowerCase()}.`);
    desenharOrigem();
}

/** Escolhe o cliente (texto e UF, para o CFOP). */
function definirCliente(r) {
    if (origem && String(origem.cliente) !== String(r.codigo)) soltarOrigem("Os itens da nota de origem saíram porque o cliente mudou.");
    $("#fornecedor_id").val(r.codigo);
    $("#fornecedor").text(textoCliente(r));
    $("#fornecedor_p").text("");
    opcoes.aoTrocarEstado(r.estado || null);
}

export function escolherCliente() {
    buscarCliente({ titulo: "Cliente da nota", aoSelecionar: definirCliente });
}

async function trazer(codigo, texto) {
    const atual = ++pedidoOrigem;
    const params = { transacao: transacao().val(), filial: $("#filial_id").val(), cliente: $("#fornecedor_id").val() || "", serie: $("#serie").val() || "" };
    const r = await api_requisicao("GET", `/faturamentos/entrada/devolucao/${codigo}?${new URLSearchParams(params)}`);
    if (atual !== pedidoOrigem) return;
    if (!r.ok) { avisarErroApi(r, "Não foi possível usar esta nota"); return; }
    const { nota, itens: daNota, travar_valor: travado } = r.dados;
    const trazidos = daNota.filter((i) => !i.motivo);
    const fora = daNota.filter((i) => i.motivo);
    if (!trazidos.length) {
        Swal.fire({ icon: "warning", title: "Nenhum item para devolver", html: `<ul class="text-left mb-0">${fora.map((i) => `<li>${escapar(`${i.produto} - ${i.descricao}`)}<br><small class="text-muted">${escapar(i.motivo)}</small></li>`).join("")}</ul>` });
        return;
    }
    if (itens().length) {
        const c = await Swal.fire({ icon: "question", title: "Trocar os itens da nota?", text: "Os itens que já estão na nota saem e entram os da nota de origem.", showCancelButton: true, confirmButtonText: "Trocar os itens", cancelButtonText: "Voltar" });
        if (!c.isConfirmed) return;
    }
    if (!$("#fornecedor_id").val()) {
        const c = await api_requisicao("GET", `/cliente/${nota.cliente}`);
        definirCliente({ codigo: nota.cliente, nome: nota.cliente_nome, estado: c.ok && c.dados ? c.dados.estado : null });
    }
    origem = { codigo: nota.codigo, texto: `${nota.serie}-${nota.numero}`, cliente: $("#fornecedor_id").val(), filial: nota.filial, transacao: transacao().val() };
    window.produtosSelecionados = trazidos.map((i) => ({
        uniqueKey: `${Date.now()}_${Math.random()}`, id: String(i.produto), codigo: String(i.produto), descricao: i.descricao,
        unidades: i.unidades, unidade_id: i.unidade_id, unidade: i.unidade, fator_qtde: i.fator_qtde, quantidade: i.saldo, preco: i.valor_unitario,
        descontoTipo: "valor", descontoValor: i.desconto, cfop: opcoes.cfop(), contr_lote_serie: i.contr_lote_serie, lotes: i.contr_lote_serie ? i.lotes : [],
        origem: { nota: nota.codigo, item: i.item, saldo: i.saldo, fator_qtde: i.fator_qtde, unidade: i.unidade, texto: `${nota.serie}-${nota.numero}`, travado },
    }));
    desenharOrigem();
    opcoes.aoMudar();
    if (fora.length) {
        Swal.fire({ icon: "info", title: "Confira o que não veio", confirmButtonText: "Entendi", html: `<ul class="text-left mb-0">${fora.map((i) => `<li>${escapar(`${i.produto} - ${i.descricao}`)}<br><small class="text-muted">${escapar(i.motivo)}</small></li>`).join("")}</ul>` });
    } else toastr.success(`${trazidos.length} ${trazidos.length === 1 ? "item trazido" : "itens trazidos"} da nota ${texto || origem.texto}.`);
}

function escolherOrigem() {
    if (!$("#filial_id").val() || !transacao().val()) { toastr.error("Selecione a empresa e a transação"); return; }
    const cliente = $("#fornecedor_id").val();
    buscarNota({
        titulo: "Nota de origem",
        params: { filial: $("#filial_id").val(), ...(cliente ? { cliente } : {}) },
        aoSelecionar: (r) => trazer(r.codigo),
        aoLimpar: () => soltarOrigem(),
        temValor: !!origem,
    });
}

/** O que a nota de cliente acrescenta no corpo da gravação. */
export const clienteParaSalvar = () => (ehCliente() ? { cli_for: "C", nota_devolvida: notaDeOrigem() || undefined } : { cli_for: "F" });

/** Liga o cartão da nota de origem. opcoes: cfop() do item novo, aoMudar() redesenha os itens, aoTrocarEstado(uf). */
export function iniciarCliente(config) {
    opcoes = config;
    parceiro = "F";
    origem = null;
    $("#nota_origem_btn, #nota_origem").off("click.origem").on("click.origem", escolherOrigem);
}
