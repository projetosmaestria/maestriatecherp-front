import { consultarApi } from "../../../helpers/api/consulta.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { escapar, base } from "../../../helpers/acoes_registro.js";
import { iniciarAplicacao, coletarAplicacao, prioridadeAtual, problemasAplicacao, mostrarDimensao } from "./aplicacao.js";
import { copiaSemItensOcultos } from "../../../helpers/itens_ocultos.js";
import { menuAcoes, ligarAcoes } from "../utils/acoes.js";
import { seloPrioridade, seloSituacao, textoComissao } from "../utils/listagem.js";
import { textoUso } from "../utils/previa.js";

/*
 * Regra de comissão marketplace (Nova, Alterar e Ver), como o TFrmCadastroRegraComissaoMarketplace do desktop:
 * descrição, tipo (produto ou frete), ativa, % comissão, validade, coparticipação no desconto, frete, opções e a
 * aplicação (form/aplicacao.js). Nova com ?copiar= parte de outra regra.
 */

let alterado = false;
let registro = null;
const tela = () => $(".tela").first();
const num = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const lerNumero = (v) => {
    const t = String(v ?? "").trim();
    if (!t) return 0;
    const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
    return Number.isFinite(n) ? n : NaN;
};
const OPCOES_SN = ["ativo", "considerar_cancelamento", "considerar_base_frete", "permitir_aplicacao_conjunta"];
const TEXTO_PRIORIDADE = {
    1: "Prioridade 1: específica por produto. É conferida antes das condicionais e das gerais.",
    2: "Prioridade 2: condicional por produto. Vale quando nenhuma regra específica se aplica.",
    3: "Prioridade 3: geral. Vale quando nenhuma regra específica ou condicional se aplica.",
    4: "Com produtos \"não aplicável\" a regra fica fora do cálculo da comissão.",
};
const AJUDA_FRETE = {
    E: "O frete fica por conta da empresa: a regra não gera comissão sobre o frete.",
    C: "O frete fica por conta do canal de venda: a comissão é o % da regra sobre o valor do frete.",
    R: "O frete é rateado: a comissão é o % de rateio da empresa sobre o valor do frete.",
};

function atualizarPrioridade() {
    if (!$("#dimensoes .dimensao-rcm").length) return;
    const p = prioridadeAtual();
    $("#ajuda_prioridade").html(`${seloPrioridade(p)} ${escapar(TEXTO_PRIORIDADE[p])}`);
}

/** Mostra o que vale para o tipo de regra e o frete escolhidos (o cálculo do desktop). */
function atualizarDependentes() {
    const frete = $("#tipo_regra").val() === "FRETE";
    const conta = $("#frete_por_conta").val();
    $("#card_frete").toggle(frete);
    $("#grupo_rateio").toggle(frete && conta === "R");
    $("#grupo_coparticipacao").toggle(!frete);
    const usaComissao = !frete || conta === "C";
    $("#grupo_comissao").toggle(usaComissao);
    $("#ajuda_frete").text(frete ? AJUDA_FRETE[conta] || "" : "");
    $("#ajuda_comissao").text(frete ? "" : "A comissão é o % sobre o valor líquido de cada produto do pedido. A coparticipação no desconto gera outra comissão, sobre o desconto do produto.");
}

function preencher(d, { copia = false } = {}) {
    $("#descricao").val(copia ? `${d.descricao || ""} (cópia)`.slice(0, 100) : d.descricao || "");
    $("#tipo_regra").val(d.tipo_regra === "FRETE" ? "FRETE" : "PRODUTO");
    OPCOES_SN.forEach((c) => $(`#${c}`).prop("checked", !!d[c]));
    $("#perc_comissao").val(d.perc_comissao ? num(d.perc_comissao) : "");
    $("#data_inicio").val(d.data_inicio || "");
    $("#data_fim").val(d.data_fim || "");
    $("#coparticipacao_desconto").val(d.coparticipacao_desconto ? num(d.coparticipacao_desconto) : "");
    $("#frete_por_conta").val(d.frete_por_conta || "C");
    $("#perc_rateio_frete").val(d.perc_rateio_frete ? num(d.perc_rateio_frete) : "");
    if (copia) return;
    $("#titulo_codigo").text(`nº ${d.id}`);
    $("#selos_regra").html(`${seloSituacao(d)} <span class="badge badge-light border">${escapar(d.tipo_regra_nome)} · ${escapar(textoComissao(d))}</span>`);
    $("#texto_uso").html(textoUso(d));
}

function coletar() {
    const d = {
        descricao: $("#descricao").val().trim(), tipo_regra: $("#tipo_regra").val(), perc_comissao: $("#perc_comissao").val(), data_inicio: $("#data_inicio").val(),
        data_fim: $("#data_fim").val(), coparticipacao_desconto: $("#coparticipacao_desconto").val(), frete_por_conta: $("#frete_por_conta").val(),
        perc_rateio_frete: $("#perc_rateio_frete").val(), aplicacao: coletarAplicacao(),
    };
    OPCOES_SN.forEach((c) => { d[c] = $(`#${c}`).is(":checked"); });
    if (!$("#grupo_comissao").is(":visible")) d.perc_comissao = d.perc_comissao || "0";
    return d;
}

function validar(d) {
    $(".is-invalid").removeClass("is-invalid");
    const p = [];
    if (!d.descricao) p.push(["#descricao", "Informe a descrição."]);
    const frete = d.tipo_regra === "FRETE";
    const perc = lerNumero(d.perc_comissao);
    if ((!frete || d.frete_por_conta === "C") && (!Number.isFinite(perc) || !(perc > 0) || perc > 100)) p.push(["#perc_comissao", "Informe o % de comissão (até 100%)."]);
    const rateio = lerNumero(d.perc_rateio_frete);
    if (frete && d.frete_por_conta === "R" && (!Number.isFinite(rateio) || !(rateio > 0) || rateio > 100)) p.push(["#perc_rateio_frete", "Informe o % de rateio do frete da empresa (até 100%)."]);
    const copar = lerNumero(d.coparticipacao_desconto);
    if (!frete && (!Number.isFinite(copar) || copar < 0 || copar > 100)) p.push(["#coparticipacao_desconto", "A coparticipação no desconto vai de 0 a 100%."]);
    if (!d.data_inicio) p.push(["#data_inicio", "Informe a data de validade inicial."]);
    if (!d.data_fim) p.push(["#data_fim", "Informe a data de validade final."]);
    if (d.data_inicio && d.data_fim && d.data_fim < d.data_inicio) p.push(["#data_fim", "A data de validade final deve ser igual ou posterior à inicial."]);
    problemasAplicacao().forEach((x) => p.push([`#dim_${x.dim}`, x.texto]));
    if (!p.length) return true;
    p.forEach(([c]) => $(c).first().addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise a regra", html: `<ul class="text-left mb-0">${p.map(([, t]) => `<li>${escapar(t)}</li>`).join("")}</ul>` }).then(() => {
        const [alvo] = p[0];
        if (alvo.startsWith("#dim_")) mostrarDimensao(alvo.slice(5)); else $(alvo).first().trigger("focus");
    });
    return false;
}

async function salvar(modo) {
    const d = coletar();
    if (!validar(d)) return;
    const $b = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');
    const r = modo === "edit" ? await api_requisicao("PUT", `/regra_comissao_marketplace/${tela().data("id")}`, d) : await api_requisicao("POST", "/regra_comissao_marketplace", d);
    $b.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (!r.ok) return avisarErroApi(r, "Não foi possível gravar a regra");
    alterado = false;
    toastr["success"](r.dados.message, "Sucesso");
    setTimeout(() => (location.href = `${base()}/general/marketplace_commission_rules/view/${r.dados.id}`), 700);
}

/** "Copiar de outra regra": escolhe a regra e reabre a nova a partir dela. */
function copiarDeOutra() {
    abrirBusca({
        titulo: "Copiar de outra regra", endpoint: "/regra_comissao_marketplace", placeholder: "Descrição ou código",
        item: (r) => ({ codigo: r.id, titulo: r.descricao, subtitulo: `${r.tipo_regra_nome} · ${textoComissao(r)} · produtos: ${r.aplicacao.produtos.texto} · vendedores: ${r.aplicacao.vendedores.texto}` }),
        aoSelecionar: async (r) => {
            if (alterado) {
                const ok = await Swal.fire({ icon: "question", title: "Copiar de outra regra", text: "O que você já preencheu será substituído. Continuar?", showCancelButton: true, confirmButtonText: "Copiar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f" });
                if (!ok.isConfirmed) return;
            }
            alterado = false;
            location.href = `${base()}/general/marketplace_commission_rules/create?copiar=${r.id}`;
        },
    });
}

export function iniciarFormulario(modo) {
    $(async function () {
        const resp = await consultarApi("/regra_comissao_marketplace/opcoes");
        if (!resp.ok) {
            await avisarErroApi(resp, "Não foi possível abrir a regra");
            location.href = `${base()}/general/marketplace_commission_rules`;
            return;
        }
        const opcoes = resp.dados;
        let dados = null;
        if (modo !== "create") {
            const r = await consultarApi(`/regra_comissao_marketplace/${tela().data("id")}`);
            if (!r.ok) {
                await avisarErroApi(r, "Regra não disponível");
                location.href = `${base()}/general/marketplace_commission_rules`;
                return;
            }
            registro = r.dados;
            dados = registro;
            preencher(registro);
            iniciarHistorico({ tabela: "regra_comis_marketplace", registroId: registro.id });
        } else {
            const copiar = Number(tela().data("copiar")) || 0;
            const origem = copiar ? await consultarApi(`/regra_comissao_marketplace/${copiar}`) : null;
            if (origem && origem.ok) {
                dados = origem.dados;
                preencher(dados, { copia: true });
                toastr["info"](`Copiado da regra ${dados.id}. Revise a descrição, a validade e as listas.${copiaSemItensOcultos({ empresas: dados.aplicacao.empresas.ocultas })}`);
            } else {
                $("#ativo").prop("checked", true);
                $("#frete_por_conta").val(opcoes.padroes.frete_por_conta);
            }
        }
        await iniciarAplicacao({ opcoes, aplicacao: dados ? dados.aplicacao : { produtos: { tipo: "G" } }, modo, aoAlterar: () => { alterado = true; atualizarPrioridade(); } });
        atualizarDependentes();
        atualizarPrioridade();
        if (window.iniciarSegmentos) window.iniciarSegmentos(document.querySelector("#form-cadastro"));

        if (modo === "view") {
            $("#menu_regra").html(menuAcoes(registro));
            ligarAcoes({ registro: async () => registro, aoConcluir: () => { location.href = `${base()}/general/marketplace_commission_rules`; } });
            return;
        }
        $("#tipo_regra, #frete_por_conta").on("change", atualizarDependentes);
        $("#form-cadastro").on("blur", "#perc_comissao, #perc_rateio_frete, #coparticipacao_desconto", function () {
            const v = lerNumero($(this).val());
            if (String($(this).val()).trim() && Number.isFinite(v)) $(this).val(num(v));
        });
        $("#btn_copiar_regra").on("click", copiarDeOutra);
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("input change", "input, select, textarea", () => { alterado = true; });
        window.addEventListener("beforeunload", (e) => { if (!alterado) return; e.preventDefault(); e.returnValue = ""; });
        alterado = modo === "create" && Number(tela().data("copiar")) > 0;
        $("#descricao").trigger("focus");
    });
}
