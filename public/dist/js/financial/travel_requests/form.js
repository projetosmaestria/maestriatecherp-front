import { api_get } from "../../helpers/api/get.js";
import { api_requisicao } from "../../helpers/api/requisicao.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import { escapar, moeda, dataBr, base } from "../../helpers/acoes_registro.js";
import { configBuscaColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import { configBuscaVeiculo, textoVeiculo } from "../../helpers/buscas/veiculo.js";
import { configBuscaPlanoFinanceiro, textoPlanoFinanceiro, configBuscaCentroCusto, textoCentroCusto } from "../../helpers/buscas/financeiro.js";
import { menuAcoes, ligarAcoes, avisarRecusa, excluir } from "./utils/acoes.js";
import { seloStatus } from "./utils/listagem.js";

/*
 * Cadastro e consulta da solicitação de viagem (CadSolicitacaoViagem do desktop). O total das despesas é calculado
 * na hora (a API recalcula ao gravar). Permissões finas, conferidas de novo pela API:
 *   201.02 escolher outro solicitante; 201.03 escolher o veículo; 201.01 mudar o valor unitário da despesa.
 * Só a solicitação "Aguardando" é alterada; as demais (e a rota /view) abrem para consulta.
 */

const $form = $("#form-viagem");
const codigo = Number($form.data("codigo")) || 0;
const estado = { despesas: [], pode: {}, usuario: null, solicitacao: null, somenteLeitura: String($form.data("somente-leitura")) === "1" };

const val = (id) => String($(`#${id}`).val() || "").trim();
const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const numero = (v) => Number(String(v ?? "").replace(/\./g, "").replace(",", ".")) || 0;
const valorCampo = (v) => r2(v).toFixed(2).replace(".", ",");

// ---------- campos de busca (solicitante, veículo, plano e centro) ----------
function preencher(id, cod, texto) {
    $(`#${id}`).val(cod || "");
    $(`#${id}_texto`).val(cod ? texto : "").removeClass("is-invalid");
}

const BUSCAS = {
    colaborador: () => ({ ...configBuscaColaborador({ titulo: "Solicitante da viagem" }), texto: textoColaborador }),
    veiculo: () => ({ ...configBuscaVeiculo({ titulo: "Veículo da viagem" }), texto: (v) => `${v.codigo} - ${textoVeiculo(v)}` }),
    plano: () => ({ ...configBuscaPlanoFinanceiro({ titulo: "Plano financeiro do adiantamento" }), texto: textoPlanoFinanceiro }),
    centro: () => ({ ...configBuscaCentroCusto({ titulo: "Centro de custo do adiantamento" }), texto: textoCentroCusto }),
};

function buscar(id) {
    if (estado.somenteLeitura) return;
    if (id === "colaborador" && !estado.pode.outros) return;
    if (id === "veiculo" && !estado.pode.veiculo) return;
    const cfg = BUSCAS[id]();
    abrirBusca({
        ...cfg,
        aoSelecionar: (r) => preencher(id, r.codigo, cfg.texto(r)),
        aoLimpar: id === "colaborador" ? undefined : () => preencher(id, "", ""),
        temValor: () => !!$(`#${id}`).val(),
    });
}

// ---------- despesas ----------
function opcoesDespesa(selecionada, descricao) {
    const lista = [...estado.despesas];
    if (selecionada && !lista.some((d) => d.codigo === selecionada)) lista.push({ codigo: selecionada, descricao: `${descricao || `Despesa ${selecionada}`} (inativa)`, valor: 0 });
    return '<option value="">Selecione</option>' + lista.map((d) => `<option value="${d.codigo}" data-valor="${d.valor}"${d.codigo === selecionada ? " selected" : ""}>${escapar(d.descricao)}</option>`).join("");
}

function linhaDespesa(i = {}) {
    const leitura = estado.somenteLeitura;
    const valorTravado = leitura || !estado.pode.aprovar;
    return `
        <tr>
            <td><select class="form-control form-control-sm" data-campo="despesa" aria-label="Despesa"${leitura ? " disabled" : ""}>${opcoesDespesa(i.despesa || 0, i.descricao)}</select></td>
            <td class="col-qtd"><input type="number" min="1" max="9999" step="1" class="form-control form-control-sm text-right" data-campo="quantidade" aria-label="Quantidade" value="${i.quantidade || 1}"${leitura ? " disabled" : ""}></td>
            <td class="col-valor"><input type="text" inputmode="decimal" class="form-control form-control-sm text-right" data-campo="valor_unitario" aria-label="Valor unitário"
                value="${valorCampo(i.valor_unitario || 0)}"${valorTravado ? " readonly tabindex=\"-1\"" : ""}></td>
            <td class="col-total text-right" data-campo="total">${moeda(i.valor_total || 0)}</td>
            <td class="text-right">${leitura ? "" : '<button type="button" class="btn btn-sm btn-link text-danger" data-remover title="Remover a despesa" aria-label="Remover a despesa"><i class="fas fa-times"></i></button>'}</td>
        </tr>`;
}

function itens() {
    return $("#lista_despesas tr").toArray().map((tr) => {
        const $tr = $(tr);
        return {
            despesa: Number($tr.find("[data-campo=despesa]").val()) || 0,
            quantidade: Math.trunc(Number($tr.find("[data-campo=quantidade]").val()) || 0),
            valor_unitario: numero($tr.find("[data-campo=valor_unitario]").val()),
        };
    });
}

function recalcular() {
    let total = 0;
    const vistas = new Set();
    $("#lista_despesas tr").each(function () {
        const $tr = $(this);
        const despesa = Number($tr.find("[data-campo=despesa]").val()) || 0;
        const qtd = Math.trunc(Number($tr.find("[data-campo=quantidade]").val()) || 0);
        const valor = numero($tr.find("[data-campo=valor_unitario]").val());
        const linha = r2(qtd * valor);
        total += linha;
        $tr.find("[data-campo=total]").text(moeda(linha));
        $tr.find("[data-campo=despesa]").toggleClass("is-invalid", !!despesa && vistas.has(despesa));
        if (despesa) vistas.add(despesa);
    });
    $("#total_despesas").text(moeda(total));
    if (!$("#lista_despesas tr").length) $("#lista_despesas").html('<tr class="vazia"><td colspan="5" class="text-muted small p-3">Nenhuma despesa. Use "Adicionar despesa".</td></tr>');

    const s = val("data_saida");
    const r = val("data_retorno");
    let dias = "";
    if (s && r) {
        const n = Math.round((Date.parse(`${r}T00:00:00Z`) - Date.parse(`${s}T00:00:00Z`)) / 86400000) + 1;
        dias = n > 0 ? `${n} dia${n > 1 ? "s" : ""} de viagem.` : "O retorno é antes da saída.";
    }
    $("#texto_dias").text(dias).toggleClass("text-danger", dias.startsWith("O retorno"));
}

function adicionarDespesa(i) {
    $("#lista_despesas tr.vazia").remove();
    $("#lista_despesas").append(linhaDespesa(i));
    recalcular();
}

// ---------- veículo ----------
function atualizarVeiculo() {
    const pede = $("#solicita_veiculo").is(":checked");
    $("#grupo_veiculo").toggleClass("d-none", !pede);
    const pode = estado.pode.veiculo && !estado.somenteLeitura;
    $("#btnBuscarVeiculo").prop("disabled", !pode);
    $("#veiculo_texto").attr("placeholder", pode ? "Clique para escolher" : "Definido por quem aprova");
    if (!pede) preencher("veiculo", "", "");
}

// ---------- situação ----------
function desenharSituacao(s) {
    const itensSit = s ? [
        ["Situação", seloStatus(s)],
        ["Solicitada em", `${dataBr(s.cadastro)}${s.cadastrado_por_nome ? ` por ${escapar(s.cadastrado_por_nome)}` : ""}`],
        s.alteracao ? [s.status === "AGUARDANDO" ? "Alterada em" : s.status === "APROVADA" ? "Aprovada em" : "Rejeitada em", `${dataBr(s.alteracao)}${s.alterado_por_nome ? ` por ${escapar(s.alterado_por_nome)}` : ""}`] : null,
        s.status === "REJEITADA" ? ["Motivo", `<span class="viagem-motivo">${escapar(s.motivo_rejeicao) || "—"}</span>`] : null,
        s.status === "APROVADA" && s.tipo_pagamento ? ["Tipo de pagamento", escapar(s.tipo_pagamento_nome || s.tipo_pagamento)] : null,
        s.status === "APROVADA" && s.conta ? ["Conta", escapar(`${s.conta} - ${s.conta_nome || ""}`)] : null,
        s.pagamento ? ["Contas a pagar", `<a href="${base()}/financial/payments/view/${s.pagamento}" target="_blank" rel="noopener">${s.pagamento}</a>${s.pagamento_dados ? ` · ${moeda(s.pagamento_dados.valor)}${s.pagamento_dados.data_pagamento ? ` · pago em ${dataBr(s.pagamento_dados.data_pagamento)}` : ""}` : ""}`] : null,
    ].filter(Boolean) : [["Situação", '<span class="badge badge-light border">Nova</span>'], ["Depois de gravar", "Aguarda a aprovação de quem tem a permissão 201.01."]];
    $("#dados_situacao").html(itensSit.map(([k, v]) => `<dt>${k}</dt><dd class="mb-0">${v}</dd>`).join(""));
}

function modoConsulta(motivo) {
    estado.somenteLeitura = true;
    $form.find("input, select, textarea").prop("disabled", true);
    $("#btnSalvar, #btnAdicionarDespesa").addClass("d-none");
    $("#btnBuscarColaborador, #btnBuscarPlano, #btnBuscarCentro, #btnBuscarVeiculo").prop("disabled", true);
    $("#ajuda_valor").addClass("d-none");
    $("#aviso_consulta").removeClass("d-none").text(motivo);
}

// ---------- carga ----------
async function carregarOpcoes() {
    const r = await api_get("/solicitacao_viagem/opcoes").catch(() => null);
    if (!r) { toastr.error("Não foi possível carregar as empresas e as despesas de viagem. Recarregue a página."); return; }
    estado.despesas = r.despesas || [];
    estado.pode = r.pode || {};
    estado.usuario = r.usuario || null;
    $("#empresa").append((r.empresas || []).map((e) => `<option value="${e.codigo}">${escapar(`${e.codigo} - ${e.nome}`)}</option>`).join(""));
    if ((r.empresas || []).length === 1) $("#empresa").val(String(r.empresas[0].codigo));
    $("#btnBuscarColaborador").prop("disabled", !estado.pode.outros);
    $("#colaborador_texto").toggleClass("bg-white", !!estado.pode.outros);
    $("#ajuda_colaborador").text(estado.pode.outros ? "Você ou outro colaborador (201.02 - Solicita para outros)." : "Você. Para pedir por outro colaborador é preciso a permissão 201.02 (Solicita para outros).");
    $("#ajuda_valor").text(estado.pode.aprovar
        ? "O valor unitário vem do cadastro da despesa de viagem e pode ser mudado (201.01 - Aprova)."
        : "O valor unitário vem do cadastro da despesa de viagem. Só quem aprova (201.01) pode mudar.");
    if (!estado.pode.veiculo) $("#ajuda_veiculo").text("Sem a permissão 201.03 (Específica Veículo), quem aprova define o veículo.");
}

async function carregarSolicitacao() {
    const r = await api_requisicao("GET", `/solicitacao_viagem/${codigo}`);
    if (!r.ok) { avisarRecusa(r, "Não foi possível abrir a solicitação"); return false; }
    const s = r.dados;
    estado.solicitacao = s;
    if (!$(`#empresa option[value="${s.empresa}"]`).length) $("#empresa").append(`<option value="${s.empresa}">${escapar(`${s.empresa} - ${s.empresa_nome}`)}</option>`);
    $("#empresa").val(String(s.empresa));
    preencher("colaborador", s.colaborador, `${s.colaborador} - ${s.colaborador_nome}`);
    ["destino", "data_saida", "hora_saida", "data_retorno", "hora_retorno", "observacao"].forEach((c) => $(`#${c}`).val(s[c] || ""));
    $("#solicita_adiantamento").prop("checked", s.solicita_adiantamento === "S");
    $("#solicita_veiculo").prop("checked", s.solicita_veiculo === "S");
    if (s.veiculo) preencher("veiculo", s.veiculo, `${s.veiculo} - ${s.veiculo_descricao}`);
    if (s.plano) preencher("plano", s.plano, `${s.plano} - ${s.plano_nome}`);
    if (s.centro) preencher("centro", s.centro, `${s.centro} - ${s.centro_nome}`);
    desenharSituacao(s);

    if (s.status !== "AGUARDANDO") estado.somenteLeitura = true;
    else if (!estado.pode.solicitar) estado.somenteLeitura = true;
    $("#lista_despesas").empty();
    (s.itens || []).forEach((i) => adicionarDespesa(i));

    $("#menu_mais_acoes").html(menuAcoes(s));
    $("#grupo_mais_acoes").removeClass("d-none");
    $("#btnExcluir").toggleClass("d-none", s.status === "APROVADA" || !estado.pode.solicitar);
    if (estado.somenteLeitura) {
        modoConsulta(s.status !== "AGUARDANDO"
            ? `Solicitação ${s.status_texto.toLowerCase()}: aberta só para consulta. Só a que aguarda aprovação pode ser alterada.`
            : estado.pode.solicitar ? "Aberta só para consulta. Use Alterar para mudar a solicitação." : "Aberta só para consulta. Para alterar é preciso a permissão 201.04 (Solicita Viagem).");
    }
    return true;
}

// ---------- gravação ----------
function corpo() {
    return {
        empresa: val("empresa"), colaborador: val("colaborador"), destino: val("destino"),
        data_saida: val("data_saida"), hora_saida: val("hora_saida"), data_retorno: val("data_retorno"), hora_retorno: val("hora_retorno"),
        solicita_adiantamento: $("#solicita_adiantamento").is(":checked") ? "S" : "N",
        solicita_veiculo: $("#solicita_veiculo").is(":checked") ? "S" : "N",
        veiculo: val("veiculo"), plano: val("plano"), centro: val("centro"), observacao: $("#observacao").val() || "",
        itens: itens().filter((i) => i.despesa || i.valor_unitario),
    };
}

function conferir(d) {
    const faltas = [];
    const marcar = (id, falta, texto) => { $(`#${id}`).toggleClass("is-invalid", falta); if (falta) faltas.push(texto); };
    marcar("empresa", !d.empresa, "a empresa");
    marcar("colaborador_texto", !d.colaborador, "o solicitante");
    marcar("destino", !d.destino, "o destino");
    marcar("data_saida", !d.data_saida, "a data de saída");
    marcar("data_retorno", !d.data_retorno, "a data de retorno");
    if (!d.itens.length) faltas.push("ao menos uma despesa");
    $("#lista_despesas [data-campo=despesa]").each(function () { $(this).toggleClass("is-invalid", !$(this).val() || $(this).hasClass("is-invalid")); });
    return faltas;
}

async function salvar() {
    const dados = corpo();
    const faltas = conferir(dados);
    if (faltas.length) { toastr.warning(`Informe ${faltas.join(", ")}.`); return; }
    const $b = $("#btnSalvar").prop("disabled", true);
    const r = await api_requisicao(codigo ? "PUT" : "POST", codigo ? `/solicitacao_viagem/${codigo}` : "/solicitacao_viagem/", dados);
    $b.prop("disabled", false);
    if (!r.ok) { avisarRecusa(r, "A solicitação não foi gravada"); return; }
    try { sessionStorage.setItem("viagem_aviso", r.dados.message); } catch (e) { /* sem armazenamento */ }
    location.href = `${base()}/financial/travel_requests`;
}

$(async function () {
    $("#btnBuscarColaborador, #colaborador_texto").on("click", () => buscar("colaborador"));
    $("#btnBuscarVeiculo, #veiculo_texto").on("click", () => buscar("veiculo"));
    $("#btnBuscarPlano, #plano_texto").on("click", () => buscar("plano"));
    $("#btnBuscarCentro, #centro_texto").on("click", () => buscar("centro"));
    $("#solicita_veiculo").on("change", atualizarVeiculo);
    $("#btnAdicionarDespesa").on("click", () => {
        adicionarDespesa();
        $("#lista_despesas tr:last [data-campo=despesa]").trigger("focus");
    });
    $("#lista_despesas")
        .on("change", "[data-campo=despesa]", function () {
            const $tr = $(this).closest("tr");
            const padrao = Number($(this).find("option:selected").data("valor")) || 0;
            const $valor = $tr.find("[data-campo=valor_unitario]");
            if (!estado.pode.aprovar || !numero($valor.val())) $valor.val(valorCampo(padrao));
            $(this).removeClass("is-invalid");
            recalcular();
        })
        .on("input change", "[data-campo=quantidade], [data-campo=valor_unitario]", recalcular)
        .on("blur", "[data-campo=valor_unitario]", function () { $(this).val(valorCampo(numero($(this).val()))); })
        .on("click", "[data-remover]", function () { $(this).closest("tr").remove(); recalcular(); });
    $form.on("change input", "#data_saida, #data_retorno", recalcular);
    $form.on("input change", "input:not([data-campo]), select:not([data-campo])", function () { $(this).removeClass("is-invalid"); });
    $("#btnSalvar").on("click", salvar);
    $("#btnExcluir").on("click", async () => {
        if (await excluir([codigo], `a solicitação ${codigo}`)) location.href = `${base()}/financial/travel_requests`;
    });
    ligarAcoes({
        registro: () => estado.solicitacao,
        aoConcluir: ({ excluido }) => { location.href = excluido ? `${base()}/financial/travel_requests` : location.href; },
    });

    await carregarOpcoes();
    if (codigo) {
        if (!(await carregarSolicitacao())) { modoConsulta("Não foi possível abrir a solicitação."); return; }
        if (estado.somenteLeitura) { recalcular(); atualizarVeiculo(); $("#veiculo_texto").attr("placeholder", ""); return; }
    } else {
        if (estado.somenteLeitura) { modoConsulta("Sem permissão para cadastrar."); return; }
        if (estado.usuario) preencher("colaborador", estado.usuario.codigo, `${estado.usuario.codigo} - ${estado.usuario.nome}`);
        desenharSituacao(null);
        adicionarDespesa();
    }
    atualizarVeiculo();
    recalcular();
    $(codigo ? "#destino" : $("#empresa").val() ? "#destino" : "#empresa").trigger("focus");
});

