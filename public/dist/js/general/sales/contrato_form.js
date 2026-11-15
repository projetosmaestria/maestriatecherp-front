import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { api_get } from "../../helpers/api/get.js";
import { buscarCliente, textoCliente } from "../../helpers/buscas/cliente.js";

/*
 * Contrato no formulário único de vendas (sales/budget?tipo=4, cards em app/Views/sales/contrato_cards.php):
 *   - cliente financeiro e responsável financeiro pela busca de clientes compartilhada;
 *   - "Gerar parcelas": POST /pedidos_venda/contratos/parcelas (vigência, periodicidade, dia de vencimento, dia limite e o
 *     valor do contrato = total geral) e preenche a tabela de parcelas do card Pagamento, no mesmo formato que a gravação lê;
 *   - window.camposContrato(): os campos do contrato que sales_new.js acrescenta ao corpo da gravação (POST/PUT /pedidos_venda).
 */

const SEMANA = ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"];
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const numeroBr = (t) => { const s = String(t ?? "").trim(); return Number(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s) || 0; };
const moedaBr = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
let tipos = [];

function opcoesTipo(selecionado) {
    return tipos.map((t) => `<option value="${escapar(t.codigo)}" ${String(t.codigo) === String(selecionado) ? "selected" : ""}>${escapar(t.nome || t.descricao || t.codigo)}</option>`).join("");
}

function desenharParcelas(parcelas, tipo) {
    const hoje = new Date(new Date().toISOString().slice(0, 10) + "T12:00:00Z");
    $("#tb_parcelas").html(parcelas.map((p, i) => {
        const venc = new Date(`${p.vencimento}T12:00:00Z`);
        const prazo = Math.round((venc - hoje) / 86400000) + 1;
        return `<tr>
            <td><input type="hidden" id="parcela_tp_receb_${p.parcela}" value="${escapar(tipo)}"><input type="hidden" class="parcelas_seq" value="${p.parcela}">${p.parcela}</td>
            <td><input id="valor_parcela_${i}" class="form-control form-control-sm decimalMoeda parcelas_valor" inputmode="decimal" value="${moedaBr(p.valor)}"></td>
            <td><input id="parcela_vencimento_${i}" type="date" class="form-control form-control-sm parcelas_vencimento" value="${p.vencimento}"></td>
            <td><span id="parcela_semana_${i}">${SEMANA[venc.getUTCDay()]}</span></td>
            <td><span id="parcela_span_${i}">${prazo}</span></td>
            <td><select id="parcela_tipo_recebimento_${i}" class="form-control form-control-sm parcelas_tipo_recebimento">${opcoesTipo(tipo)}</select></td>
        </tr>`;
    }).join(""));
}

async function gerarParcelas() {
    const $aviso = $("#contrato_parcelas_aviso").text("");
    const tipo = $("#contrato_tipo_receb").val();
    const corpo = {
        inicio: $("#contrato_inicio").val(), fim: $("#contrato_fim").val(), periodicidade: $("#contrato_periodicidade").val(),
        dia: $("#contrato_dia").val(), dia2: $("#contrato_dia2").val(), dia_limite: $("#contrato_dia_limite").val(),
        valor: numeroBr($("#total_geral").val()), tipo_receb: tipo, filial: $("#filial_id").val(),
    };
    if (!tipo) { $aviso.text("Escolha o tipo de recebimento antes de gerar as parcelas."); $("#contrato_tipo_receb").trigger("focus"); return; }
    const r = await api_requisicao("POST", "/pedidos_venda/contratos/parcelas", corpo);
    if (!r.ok) {
        const erros = r.dados && Array.isArray(r.dados.erros) ? r.dados.erros : null;
        if (erros) { $aviso.html(erros.map(escapar).join("<br>")); return; }
        return avisarErroApi(r, "Não foi possível gerar as parcelas");
    }
    desenharParcelas(r.dados.parcelas, tipo);
    toastr["success"](`${r.dados.parcelas.length} parcela(s) gerada(s)${r.dados.proporcional ? " (com a parcela proporcional)" : ""}.`);
}

function escolher(campo) {
    const ids = { cliente_financeiro: ["#contrato_cliente_financeiro", "#contrato_cliente_financeiro_texto", "Cliente financeiro do contrato"], responsavel: ["#contrato_responsavel", "#contrato_responsavel_texto", "Responsável financeiro"] }[campo];
    buscarCliente({
        titulo: ids[2],
        aoSelecionar: (c) => { $(ids[0]).val(c.codigo); $(ids[1]).val(textoCliente(c)); },
        aoLimpar: () => { $(ids[0]).val(""); $(ids[1]).val(""); },
        temValor: () => !!$(ids[0]).val(),
    });
}

/**
 * Campos obrigatórios do contrato para a validação única do Salvar (SalvarValidaCampos de pages/sales_new.js, que junta
 * com cliente, vendedor, empresa e setor numa só mensagem e foca o primeiro pendente). Devolve [{ mensagem, elemento }].
 */
window.pendenciasContrato = () => {
    const pendencias = [];
    const exigir = (seletor, mensagem) => {
        const $c = $(seletor);
        if (String($c.val() ?? "").trim() === "") {
            $c.addClass("is-invalid");
            pendencias.push({ mensagem, elemento: $c });
        }
    };
    exigir("#contrato_inicio", "Início da vigência");
    exigir("#contrato_fim", "Fim da vigência");
    exigir("#contrato_periodicidade", "Periodicidade");
    exigir("#contrato_dia", "Dia de vencimento");
    if ($("#contrato_periodicidade").val() === "Q") exigir("#contrato_dia2", "2º dia de vencimento (quinzenal)");
    exigir("#contrato_tipo_receb", "Tipo de recebimento");
    return pendencias;
};

window.camposContrato = () => ({
    inicio_vigencia: $("#contrato_inicio").val(), fim_vigencia: $("#contrato_fim").val(), periodicidade: $("#contrato_periodicidade").val(),
    dia_vencimento: $("#contrato_dia").val(), dia_limite: $("#contrato_dia_limite").val() || 0, desconto_vencimento: numeroBr($("#contrato_desconto").val()),
    data_fechamento: $("#contrato_fechamento").val(), cliente_financeiro_id: $("#contrato_cliente_financeiro").val() || 0,
    responsavel_financeiro_id: $("#contrato_responsavel").val() || 0,
    ...Object.fromEntries(["represent_legal", "cpf_repres", "rg_repres", "testemunha_1", "cpf_test_1", "rg_test_1", "testemunha_2", "cpf_test_2", "rg_test_2"]
        .map((c) => [c, $(`#contrato_${c}`).val() || ""])),
});

$(async function () {
    if (!$("#secao_contrato_vigencia").length) return;
    const r = await api_get("/tipo_recebimento/", { limit: 200, offset: 0 }).catch(() => null);
    tipos = r && Array.isArray(r.data) ? r.data : [];
    const atual = $("#tb_parcelas .parcelas_tipo_recebimento").first().val() || $("#contrato_tipo_receb").val() || "";
    $("#contrato_tipo_receb").html(`<option value="">Escolha</option>${opcoesTipo(atual)}`);
    // As parcelas já gravadas passam a oferecer todos os tipos
    $("#tb_parcelas .parcelas_tipo_recebimento").each(function () { const v = $(this).val(); $(this).html(opcoesTipo(v)); });
    $("#contrato_periodicidade").on("change", function () {
        $("#grupo_contrato_dia2").toggleClass("d-none", this.value !== "Q");
        // Como o desktop: o segundo dia sugerido é o dia de vencimento + 15
        const dia = parseInt($("#contrato_dia").val(), 10);
        if (this.value === "Q" && !$("#contrato_dia2").val() && dia) $("#contrato_dia2").val(Math.min(dia + 15, 30));
    });
    $("#contrato_inicio, #contrato_fim, #contrato_periodicidade, #contrato_dia, #contrato_dia2, #contrato_tipo_receb").on("change input", function () {
        if (String($(this).val() ?? "").trim() !== "") $(this).removeClass("is-invalid");
    });
    $("#btnGerarParcelasContrato").on("click", gerarParcelas);
    $(document).on("click", "[data-busca-contrato]", function () { escolher($(this).data("busca-contrato")); });
    $("#contrato_tipo_receb").on("change", function () { $("#tb_parcelas .parcelas_tipo_recebimento").val(this.value); });
});
