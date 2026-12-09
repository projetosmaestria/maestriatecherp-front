import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { escapar, base } from "../../helpers/acoes_registro.js";
import { menuAcoes, ligarAcoes } from "./utils/acoes.js";
import { seloSituacao } from "./utils/listagem.js";
import { moeda, dataBr } from "./utils/detalhe.js";

/*
 * Tela do lote (Ver): dados da entrega, resumo, pedidos (clique abre os itens com a quantidade separada, como a grade
 * de detalhes do desktop), a confirmação dos pedidos (TFrmConfirmarPedidosLotePedido) e a impressão (TRel_LotePedVenda),
 * com as ações que a situação do lote permite.
 */

let lote = null;
const $tela = () => $(".tela").first();
const num = (v, casas = 2) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
const AJUDA = {
    ABERTO: "Lote aberto: dá para mudar os pedidos e confirmá-los. Quando todos estão confirmados, o lote passa a \"Confirmado\".",
    CONFIRMADO: "Pedidos confirmados: a separação dos produtos é feita no SAX desktop. Para mudar os pedidos, estorne a confirmação.",
    EM_SEPARACAO: "Em separação no SAX desktop. Ao reabrir ou estornar a confirmação, a quantidade separada dos produtos dos pedidos volta a zero.",
    SEPARADO: "Produtos separados. Feche o lote depois da entrega.",
    FECHADO: "Lote fechado: não pode ser alterado nem excluído. Para mudar, reabra o lote.",
};

function desenharDados(d) {
    const item = (rotulo, valor, classe = "col-12 col-md-6") => (valor ? `<dt class="${classe}">${rotulo}</dt><dd class="${classe}">${valor}</dd>` : "");
    const f = d.filtros;
    const filtros = [(f.documentos === "O" ? "Orçamentos em aberto" : "Pedidos"), f.vendedor && `vendedor ${f.vendedor}`, f.setor && `setor ${f.setor}`, f.texto].filter(Boolean).join(" · ");
    $("#dados_lote").html([
        `<dt class="col-12">Descrição</dt><dd class="col-12">${escapar(d.descricao)}</dd>`,
        item("Cadastro", dataBr(d.cadastro)), item("Fechamento", dataBr(d.fechamento)),
        item("Entregador", escapar(d.texto_entregador)), item("Veículo", escapar(d.texto_veiculo)), item("Motorista", escapar(d.texto_motorista)),
        item("Responsável", escapar(d.texto_responsavel)), item("Formado com", escapar(filtros)),
        item("Regiões dos pedidos", escapar(d.texto_regioes)), item("Sub-regiões dos pedidos", escapar(d.texto_subregioes)),
    ].join(""));
    $("#numeros_lote").html(`
        <div><span class="small text-muted">Pedidos</span><b>${d.qtd_pedidos}</b></div>
        <div><span class="small text-muted">Confirmados</span><b>${d.confirmados}</b></div>
        <div><span class="small text-muted">Total</span><b>${moeda(d.total)}</b></div>
        <div><span class="small text-muted">Peso líquido</span><b>${num(d.peso)} kg</b></div>`);
    $("#ajuda_situacao").text(AJUDA[d.situacao] || "");
}

function desenharPedidos(d) {
    if (!d.pedidos.length) { $("#lista_pedidos").html('<tr><td colspan="11" class="text-muted small">Nenhum pedido no lote.</td></tr>'); return; }
    $("#lista_pedidos").html(d.pedidos.map((p) => {
        const c = p.confirmacao;
        const conf = c.confirmado ? `<span class="text-success"><i class="fas fa-check-circle mr-1"></i>${escapar(dataBr(c.data))}</span><div class="small text-muted">${escapar(c.descricao)}${c.usuario ? ` · ${escapar(c.usuario)}` : ""}</div>` : '<span class="text-muted small">Não confirmado</span>';
        const itens = p.itens.length ? `<table class="table table-sm mb-0"><thead><tr><th>Item</th><th>Código</th><th>Descrição</th><th>Un.</th><th class="text-right">Quantidade</th><th class="text-right">Separada</th></tr></thead><tbody>${p.itens.map((i) => `<tr>
                <td class="small">${i.tipo === "P" ? "Produto" : "Serviço"}</td><td class="grid-numero">${escapar(i.codigo)}</td><td>${escapar(i.descricao)}</td><td>${escapar(i.unidade)}</td>
                <td class="text-right grid-numero">${num(i.quantidade, 2)}</td><td class="text-right grid-numero">${i.tipo === "P" ? num(i.separada, 2) : "—"}</td></tr>`).join("")}</tbody></table>`
            : '<span class="text-muted small">Sem itens.</span>';
        return `<tr class="linha-pedido" data-pedido="${p.codigo}" title="Ver os itens">
                <td class="grid-numero">${escapar(p.codigo)}</td><td class="text-nowrap">${dataBr(p.data)}</td><td>${escapar(p.cliente)}</td><td>${escapar(p.uf)}</td>
                <td class="small">${escapar(p.texto_regiao || "")}</td><td class="small">${escapar(p.texto_subregiao || "")}</td><td class="small">${escapar(p.texto_situacao)}</td><td class="small">${escapar(p.nota)}</td><td class="text-right grid-numero">${num(p.peso)}</td>
                <td class="text-right grid-numero">${num(p.total)}</td><td>${conf}</td></tr>
            <tr class="itens-pedido d-none" data-itens="${p.codigo}"><td colspan="11">${itens}</td></tr>`;
    }).join(""));
}

/* ---------- confirmação dos pedidos ---------- */

const marcadosConf = () => $(".conf-pedido:checked").toArray().map((el) => Number(el.value));
function atualizarBotoesConf() {
    const marcados = marcadosConf();
    const porCodigo = new Map(lote.pedidos.map((p) => [p.codigo, p]));
    $("#btn_confirmar_selecionados").prop("disabled", !marcados.some((c) => !porCodigo.get(c).confirmacao.confirmado));
    $("#btn_estornar_pedidos").prop("disabled", !marcados.some((c) => porCodigo.get(c).confirmacao.confirmado));
    $("#resumo_confirmacao").text(`${lote.confirmados} de ${lote.qtd_pedidos} confirmados · ${marcados.length} marcado(s)`);
}

function abrirConfirmacao() {
    if (!lote.acoes.includes("confirmar")) { toastr["info"]("Só é possível confirmar os pedidos de um lote aberto."); return; }
    $("#lista_confirmacao").html(lote.pedidos.map((p) => `<tr>
        <td><div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input conf-pedido" id="conf_${p.codigo}" value="${p.codigo}"><label class="custom-control-label" for="conf_${p.codigo}"><span class="sr-only">Pedido ${p.codigo}</span></label></div></td>
        <td class="grid-numero">${escapar(p.codigo)}</td><td>${escapar(p.cliente)}</td><td>${dataBr(p.data)}</td><td class="small">${escapar(p.texto_situacao)}</td>
        <td>${p.confirmacao.confirmado ? `<span class="text-success">Confirmado</span> <span class="small text-muted">${escapar(dataBr(p.confirmacao.data))} · ${escapar(p.confirmacao.descricao)}</span>` : '<span class="text-muted">Não confirmado</span>'}</td>
    </tr>`).join("") || '<tr><td colspan="6" class="text-muted small">Nenhum pedido no lote.</td></tr>');
    $("#conf_todos").prop("checked", false);
    atualizarBotoesConf();
    $("#modal_confirmacao").modal("show");
}

async function gravarConfirmacao(confirmar) {
    const porCodigo = new Map(lote.pedidos.map((p) => [p.codigo, p]));
    const alvo = marcadosConf().filter((c) => porCodigo.get(c).confirmacao.confirmado !== confirmar);
    if (!alvo.length) return;
    let descricao = "";
    if (confirmar) {
        const r = await Swal.fire({
            title: "Confirmar pedidos", input: "text", inputLabel: `Descrição da confirmação dos ${alvo.length} pedido(s)`, inputAttributes: { maxlength: 255 },
            showCancelButton: true, confirmButtonText: "Confirmar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
            inputValidator: (v) => (!String(v || "").trim() ? "A descrição é obrigatória." : undefined),
        });
        if (!r.isConfirmed) return;
        descricao = r.value.trim();
    } else {
        const ok = await Swal.fire({ icon: "question", title: "Estornar a confirmação", text: `Estornar a confirmação dos ${alvo.length} pedido(s) marcados?`, showCancelButton: true, confirmButtonText: "Estornar", cancelButtonText: "Voltar", confirmButtonColor: "#d33" });
        if (!ok.isConfirmed) return;
    }
    const resposta = await api_requisicao("PUT", `/lote_pedido/${lote.codigo}/confirmacao`, { pedidos: alvo.map((pedido) => ({ pedido, confirmado: confirmar, descricao })) });
    if (!resposta.ok) return avisarErroApi(resposta, "Não foi possível gravar a confirmação");
    toastr["success"](resposta.dados.message, "Sucesso");
    await carregar();
    if (lote.acoes.includes("confirmar")) abrirConfirmacao(); else $("#modal_confirmacao").modal("hide");
}

/* ---------- impressão ---------- */

function abrirImpressao() {
    $("#modal_imprimir").modal("show");
    $("#imp_por").trigger("change");
}

function gerarImpressao() {
    const params = new URLSearchParams({
        por: $("#imp_por").val(), quantidade: $("#imp_quantidade").val(), valores: $("#imp_valores").is(":checked") ? "S" : "N", itens: $("#imp_itens").is(":checked") ? "S" : "N",
    });
    window.open(`${base()}/general/order_lots/imprimir/${lote.codigo}?${params}`, "_blank");
    $("#modal_imprimir").modal("hide");
}

/* ---------- tela ---------- */

async function carregar() {
    const r = await api_requisicao("GET", `/lote_pedido/${$tela().data("id")}`);
    if (!r.ok || !r.dados) {
        await avisarErroApi(r.status ? r : { status: 404, mensagem: "Lote não encontrado." }, "Lote não disponível");
        location.href = `${base()}/general/order_lots`;
        return false;
    }
    lote = r.dados;
    $("#titulo_codigo").text(`nº ${lote.codigo}`);
    $("#selos_lote").html(seloSituacao(lote));
    desenharDados(lote);
    desenharPedidos(lote);
    $("#menu_lote").html(menuAcoes(lote));
    $("#btn_alterar").toggleClass("d-none", !lote.acoes.includes("alterar"));
    $("#btn_confirmar_pedidos").toggleClass("d-none", !lote.acoes.includes("confirmar") || !lote.qtd_pedidos);
    return true;
}

$(async function () {
    if (!await carregar()) return;
    iniciarHistorico({ tabela: "lotes_ped", registroId: lote.historico_id });
    ligarAcoes({
        registro: () => lote, imprimir: abrirImpressao, confirmar: abrirConfirmacao,
        aoConcluir: ({ excluido } = {}) => (excluido ? (location.href = `${base()}/general/order_lots`) : carregar()),
    });
    $("#lista_pedidos").on("click", ".linha-pedido", function () { $(`[data-itens="${$(this).data("pedido")}"]`).toggleClass("d-none"); });
    $("#btn_confirmar_pedidos").on("click", abrirConfirmacao);
    $("#lista_confirmacao").on("change", ".conf-pedido", atualizarBotoesConf);
    $("#conf_todos").on("change", function () { $(".conf-pedido").prop("checked", $(this).is(":checked")); atualizarBotoesConf(); });
    $("#btn_confirmar_selecionados").on("click", () => gravarConfirmacao(true));
    $("#btn_estornar_pedidos").on("click", () => gravarConfirmacao(false));
    $("#imp_por").on("change", function () {
        const por = $(this).val();
        $("#grupo_imp_quantidade").toggle(por === "produto");
        $("#grupo_imp_itens").toggle(por === "pedido");
    });
    $("#btn_gerar_impressao").on("click", gerarImpressao);
    // Ações pedidas pela listagem (?acao=confirmar|imprimir)
    const acao = new URLSearchParams(location.search).get("acao");
    if (acao === "confirmar") abrirConfirmacao();
    if (acao === "imprimir") abrirImpressao();
});
