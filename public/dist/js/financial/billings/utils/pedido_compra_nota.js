import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { abrirBusca, escapar } from "../../../helpers/modal_busca.js";
import { configBuscaPedidoFornecedor } from "../../../helpers/buscas/orcamento_compra.js";
import { aceitaServicos, servicosDePedido, incluirServicos, soltarPedidos } from "./servicos_nota.js";
import { sugerirRateio, soltarRateioSugerido } from "./acoes_lote_nota.js";

/*
 * Pedido de compra na nota de entrada (computador e celular; api/docs/nota_entrada/02_pedido_de_compra.md): escolhe um
 * ou mais pedidos do fornecedor, traz o que falta receber (ou o conferido, quando a transação confere a separação) e
 * liga cada item da nota ao item do pedido em produto.pedido = { codigo, item, unidade, fator_qtde, unitario, disponivel }.
 * Os serviços do pedido vão para o quadro Serviços (servicos_nota.js), quando a transação aceita serviço.
 * A API confere tudo de novo e dá baixa no pedido ao salvar.
 */

const num = (v) => Number(v) || 0;
const qtd = (v) => num(v).toLocaleString("pt-BR", { maximumFractionDigits: 6 });
const reais = (v) => `R$ ${num(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 6 })}`;
const transacao = () => $("#transacao option:selected");
const ligados = () => (window.produtosSelecionados || []).filter((p) => p.pedido);

export const aceitaPedido = () => !!transacao().val() && transacao().data("integracao") !== "S" && transacao().data("cli_for") !== "C" && (transacao().data("produtos") === "S" || aceitaServicos());
export const exigePedido = () => aceitaPedido() && transacao().data("integracao") === "O" && transacao().data("tipo") === "C";
export const temPedido = () => ligados().length + servicosDePedido().length > 0;

/** Preço do item da nota na unidade do pedido. */
const precoNoPedido = (p) => (p.preco * (num(p.pedido.fator_qtde) || 1)) / (num(p.fator_qtde) || 1);
const quantidadeNoPedido = (p) => (p.quantidade * (num(p.fator_qtde) || 1)) / (num(p.pedido.fator_qtde) || 1);

/** Linha do item na grade: de qual pedido veio, o preço diferente e a quantidade que passa do disponível. */
export function linhaPedido(p) {
    if (!p.pedido) return "";
    const k = p.pedido;
    const total = ligados().filter((x) => x.pedido.codigo === k.codigo && x.pedido.item === k.item).reduce((s, x) => s + quantidadeNoPedido(x), 0);
    const diferente = Math.abs(precoNoPedido(p) - k.unitario) * quantidadeNoPedido(p) >= 0.01 - 1e-6;
    const acima = total - k.disponivel > 1e-6;
    return `<div class="grid-subtitulo"><span class="badge badge-light border mr-1">Pedido ${escapar(k.codigo)}</span>`
        + (diferente ? `<span class="badge badge-warning text-wrap text-left"><i class="fas fa-exclamation-triangle mr-1" aria-hidden="true"></i>Preço do pedido: ${reais(k.unitario)} por ${escapar(k.unidade)}</span>` : "")
        + `</div>${acima ? `<div class="text-danger small">Passa do disponível no pedido: ${qtd(k.disponivel)} ${escapar(k.unidade)}</div>` : ""}`;
}

/** Fornecedor ou empresa trocados, ou transação sem pedido: os itens ficam na nota, sem a ligação. */
let contexto = null;
export function conferirContexto(aoMudar) {
    $("#btn-pedido-compra").toggleClass("d-none", !aceitaPedido());
    $("#btn-pedido-servicos").toggleClass("d-none", !aceitaPedido() || transacao().data("produtos") === "S");
    if (!contexto || !temPedido()) return;
    // Transações recarregando depois da troca de empresa: confere quando a lista voltar
    const mudou = String($("#fornecedor_id").val() || "") !== contexto.fornecedor || String($("#filial_id").val() || "") !== contexto.filial;
    if (!mudou && (!transacao().val() || aceitaPedido())) return;
    ligados().forEach((p) => { delete p.pedido; });
    soltarPedidos();
    soltarRateioSugerido();
    contexto = null;
    vencimentos = [];
    aoMudar();
    toastr.warning("Os itens continuam na nota, mas foram desligados do pedido de compra porque a empresa, o fornecedor ou a transação mudou.");
}

/* Vencimentos combinados no pedido: valem no lugar dos da forma de pagamento enquanto a quantidade de parcelas for a mesma. */
let vencimentos = [];
let formaDoPedido = "";
function aplicarVencimentos() {
    const $datas = $("#tb_parcelas .parcelas_vencimento");
    if (!vencimentos.length || $datas.length !== vencimentos.length || String($("#forma_pagamento_id").val()) !== formaDoPedido) return;
    $datas.each((i, el) => { if (el.value !== vencimentos[i]) $(el).val(vencimentos[i]).trigger("change"); });
}

function preencherCabecalho(c, SetParcelas) {
    const campo = (id, valor) => {
        if (!valor) return;
        $(`#${id}_id`).val(valor.codigo);
        $(`#${id}`).text(`${valor.codigo} / ${valor.nome}`);
        $(`#${id}_p`).text("");
    };
    campo("setor", c.setor);
    campo("centro_custo", c.centro_custo);
    campo("plano_financeiro", c.plano_financeiro);
    campo("projeto", c.projeto);
    if (c.projeto) campo("atividade", c.atividade);
    if (c.frete && $(`#frete option[value="${c.frete}"]`).length) $("#frete").val(c.frete).trigger("change");
    const obs = String($("#observacoes").val() || "");
    if (c.observacoes && !obs.includes(c.observacoes)) $("#observacoes").val(obs ? `${obs}\n${c.observacoes}` : c.observacoes);
    if (c.forma_pagamento && !$("#forma_pagamento_id").val()) {
        $("#forma_pagamento_id").val(c.forma_pagamento.codigo);
        $("#forma_pagamento").text(c.forma_pagamento.nome);
        const hoje = new Date().toLocaleDateString("sv-SE");
        const datas = (c.vencimentos || []).map((v) => v.vencimento);
        vencimentos = datas.every((d) => d >= hoje) ? datas : [];
        formaDoPedido = String(c.forma_pagamento.codigo);
        SetParcelas();
    }
}

async function trazer(pedidos, { cfop, aoMudar, SetParcelas }) {
    const params = { ...contextoAtual(), pedidos: pedidos.map((p) => p.codigo).join(",") };
    const r = await api_requisicao("GET", `/faturamentos/entrada/pedidos/itens?${new URLSearchParams(params)}`);
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível trazer os pedidos");
        return false;
    }
    const naNota = new Set(ligados().map((p) => `${p.pedido.codigo}:${p.pedido.item}`));
    const semRepetir = window.empresaVerRepetido === "S" ? new Set(window.produtosSelecionados.map((p) => String(p.id))) : null;
    const fora = [];
    let trazidos = 0;
    r.dados.itens.forEach((i) => {
        if (naNota.has(`${i.pedido}:${i.item}`)) return;
        let motivo = i.motivo;
        if (!motivo && semRepetir && semRepetir.has(String(i.produto))) motivo = "A empresa não permite produto repetido na nota: lance em outra nota.";
        if (motivo) { fora.push({ ...i, motivo }); return; }
        if (semRepetir) semRepetir.add(String(i.produto));
        window.produtosSelecionados.push({
            uniqueKey: `${Date.now()}_${Math.random()}`, id: String(i.produto), codigo: String(i.produto), descricao: i.descricao,
            unidades: i.unidades, unidade_id: i.unidade_id, unidade: i.unidade, fator_qtde: i.fator_qtde, quantidade: i.disponivel, preco: i.unitario,
            descontoTipo: "valor", descontoValor: i.desconto, cfop: cfop(), contr_lote_serie: i.contr_lote_serie, lotes: i.lotes, complemento: i.complemento || undefined,
            pedido: { codigo: i.pedido, item: i.item, unidade: i.unidade, fator_qtde: i.fator_qtde, unitario: i.unitario, disponivel: i.disponivel },
        });
        trazidos += 1;
    });
    const servicosNaNota = new Set(servicosDePedido().map((s) => `${s.pedido.codigo}:${s.pedido.item}`));
    const servicos = [];
    (aceitaServicos() ? r.dados.servicos || [] : []).forEach((s) => {
        if (servicosNaNota.has(`${s.pedido}:${s.item}`)) return;
        if (s.motivo) { fora.push({ ...s, produto: s.servico }); return; }
        servicos.push({
            servico: s.servico, descricao: s.descricao, quantidade: s.disponivel, valor_unitario: s.unitario, desconto: s.desconto,
            pedido: { codigo: s.pedido, item: s.item, unitario: s.unitario, disponivel: s.disponivel },
        });
    });
    if (servicos.length) incluirServicos(servicos);
    trazidos += servicos.length;
    if (trazidos) {
        contexto = { fornecedor: String(params.fornecedor), filial: String(params.filial) };
        preencherCabecalho(r.dados.cabecalho, SetParcelas);
        aoMudar();
        sugerirRateio(r.dados.rateio);
        toastr.success(`${trazidos} ${trazidos === 1 ? "item trazido" : "itens trazidos"} do pedido de compra.`);
    }
    if (fora.length || r.dados.avisos.length || !trazidos) {
        const lista = fora.map((i) => `<li>Pedido ${i.pedido}: ${escapar([i.produto, i.descricao].filter(Boolean).join(" - "))}<br><small class="text-muted">${escapar(i.motivo)}</small></li>`).join("");
        const avisos = r.dados.avisos.map((a) => `<p class="text-left small mb-2">${escapar(a)}</p>`).join("");
        setTimeout(() => Swal.fire({
            icon: trazidos ? "info" : "warning", title: trazidos ? "Confira o que não veio" : "Nenhum item veio do pedido", confirmButtonText: "Entendi",
            html: `${avisos}${lista ? `<ul class="text-left mb-0">${lista}</ul>` : ""}${!trazidos && !lista ? "Os itens destes pedidos já estão na nota." : ""}`,
        }), 350);
    }
    return true;
}

/** Itens que já vieram ligados aos pedidos pela importação do XML (os vencimentos são os do XML ou da forma). */
export function ligarPedidoDoXml(cabecalho, { filial, fornecedor, rateio }, SetParcelas) {
    contexto = { filial, fornecedor };
    if (cabecalho) preencherCabecalho({ ...cabecalho, frete: "", vencimentos: [] }, SetParcelas);
    sugerirRateio(rateio);
}

const contextoAtual = () => ({ filial: $("#filial_id").val(), fornecedor: $("#fornecedor_id").val(), transacao: $("#transacao").val() });

/** Liga o botão "Pedido de compra". opcoes: cfop() do item novo, aoMudar() redesenha os itens, SetParcelas. */
export function iniciarPedidoCompra(opcoes) {
    $("#btn-pedido-compra, #btn-pedido-servicos").off("click").on("click", () => {
        if (!$("#fornecedor_id").val()) { toastr.error("Selecione o fornecedor para ver os pedidos de compra dele"); return; }
        abrirBusca({
            ...configBuscaPedidoFornecedor({ params: contextoAtual() }),
            multiplo: {
                rotulo: "Trazer para a nota",
                resumo: (m) => (m.length ? `${m.length} ${m.length === 1 ? "pedido marcado" : "pedidos marcados"} · ${reais(m.reduce((s, p) => s + num(p.valor_a_receber), 0))}` : "Marque um ou mais pedidos"),
                aoConfirmar: (marcados) => trazer(marcados, opcoes),
            },
        });
    });
    const parcelas = document.getElementById("tb_parcelas");
    if (parcelas) new MutationObserver(aplicarVencimentos).observe(parcelas, { childList: true });
    // Vencimento mudado à mão deixa de seguir o pedido
    $(document).on("input", "#tb_parcelas .parcelas_vencimento", () => { vencimentos = []; });
}

/** Transação que pergunta se atualiza a situação do pedido: "S", "N", undefined (não pergunta) ou null (voltar). */
export async function perguntarSituacao() {
    if (!temPedido() || transacao().data("situacao_pedido") !== "P") return undefined;
    const r = await Swal.fire({
        icon: "question", title: "Atualizar a situação do pedido?",
        text: "O pedido de compra passa a faturado parcial ou finalizado, conforme o que falta receber. As quantidades recebidas são baixadas nos dois casos.",
        showDenyButton: true, showCancelButton: true, confirmButtonText: "Atualizar", denyButtonText: "Não atualizar", cancelButtonText: "Voltar", denyButtonColor: "#06afa8",
    });
    if (!r.isConfirmed && !r.isDenied) return null;
    return r.isConfirmed ? "S" : "N";
}
