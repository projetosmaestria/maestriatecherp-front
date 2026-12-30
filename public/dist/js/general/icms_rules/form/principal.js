import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { escapar, base } from "../../../helpers/acoes_registro.js";
import { iniciarAplicacao, coletarAplicacao, prioridadeAtual, transacaoEspecifica, problemasAplicacao, transacoesDeOutraEmpresa } from "./aplicacao.js";
import { copiaSemOcultas } from "../../../helpers/transacoes_ocultas.js";
import { menuAcoes, ligarAcoes } from "../utils/acoes.js";
import { seloPrioridade } from "../utils/listagem.js";
import { iniciarRegraImposto, avisarPendente } from "../../../helpers/regra_imposto.js";

/*
 * Regra de ICMS (Nova, Alterar e Ver), como o TCad_RegraICMS do desktop: empresa, tipo de transação e inversão,
 * emitente e destinatário com as UFs, origens, cidades, transações, produtos e CNAEs (form/aplicacao.js), ICMS
 * (CST ou CSOSN pelo regime do emitente), ICMS/ST e presumido, DIFAL e dados adicionais. O tratamento liga só os
 * campos que usa (cmbTrataTribChange); ao trocá-lo, os valores são zerados e recebem os padrões do desktop.
 * Nova com ?copiar= parte de outra regra.
 */

let alterado = false;
let registro = null;
let tela = null;
let seguranca = null; // data de início, aprovação e, onde há, simulação (helpers/regra_imposto.js)
const $tela = () => $(".tela").first();
const leitura = () => $tela().data("modo") === "view";
const marcarAlterado = () => { alterado = true; atualizarPrioridade(); };
const num = (v, casas = 2) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
const lerNumero = (v) => {
    const t = String(v ?? "").trim();
    if (!t) return 0;
    const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
    return Number.isFinite(n) ? n : NaN;
};
const opcoes = (pares, atual) => pares.map(([v, t]) => `<option value="${escapar(v)}"${String(v) === String(atual) ? " selected" : ""}>${escapar(t)}</option>`).join("");
const marcado = (id) => ($(`#${id}`).is(":checked") ? "S" : "N");
const usaCsosn = () => ["S", "SE"].includes($("#regime_emitente").val());
const TEXTO_PRIORIDADE = {
    1: "Prioridade 1: específica por produtos. O cálculo confere antes das condicionais e das gerais.",
    2: "Prioridade 2: condicional por produtos. Vale quando nenhuma regra específica se aplica ao produto.",
    3: "Prioridade 3: geral. Vale quando nenhuma regra específica ou condicional se aplica ao produto.",
};
// Campos zerados ao trocar o tratamento (ZeraTodos do desktop)
const ZERADOS = ["aliquota", "incidencia", "recolhido", "diferimento", "aliquota_st", "incidencia_st", "mva", "aliquota_presumido", "incidencia_presumido"];

function atualizarPrioridade() {
    if (!tela) return;
    const p = prioridadeAtual();
    const trans = transacaoEspecifica() ? " Com transação específica, ela é conferida antes das regras sem transação." : "";
    $("#ajuda_prioridade").html(`${seloPrioridade(p)} ${escapar(TEXTO_PRIORIDADE[p] + trans)}`);
}

/* ---------- selects e grades ---------- */

const gradeUfs = () => $("#ufs_destino").html(tela.ufs.map((uf) => `<div class="custom-control custom-checkbox">
    <input type="checkbox" class="custom-control-input uf-destino" id="uf_${uf}" value="${uf}" ${leitura() ? "disabled" : ""}>
    <label class="custom-control-label" for="uf_${uf}">${uf}</label></div>`).join(""));

function preencherSelects(empresas) {
    $("#empresa").html(opcoes([["0", "Todas as empresas"], ...empresas.map((e) => [e.valor, e.texto])], "0"));
    $("#tipo_transacao").html(opcoes(Object.entries(tela.transacoes), "*"));
    $("#uf_emitente").html(opcoes([["*", "(Indiferente)"], ...tela.ufs.map((u) => [u, u])], "*"));
    $("#regime_emitente").html(opcoes(Object.entries(tela.regimes_emitente), "N"));
    $("#regime_destinatario").html(opcoes(Object.entries(tela.regimes_destinatario), "*"));
    ["atividade_emitente", "atividade_destinatario"].forEach((id) => $(`#${id}`).html(opcoes(Object.entries(tela.atividades), "*")));
    ["suframa_emitente", "suframa_destinatario", "consumidor_final", "contribuinte"].forEach((id) => $(`#${id}`).html(opcoes(Object.entries(tela.sim_nao), "*")));
    ["creditar", "creditar_st"].forEach((id) => $(`#${id}`).html(opcoes([["S", "Sim"], ["N", "Não"]], "S")));
    $("#aplicacao_mva").html(opcoes(Object.entries(tela.aplicacoes_mva), "A"));
    $("#calculo_st").html(opcoes(Object.entries(tela.calculos_st), "M"));
    $("#base_st").html(opcoes(Object.entries(tela.bases_st), "UNICA"));
    $("#base_difal").html(opcoes(Object.entries(tela.bases_difal), "UNICA"));
    gradeUfs();
    $("#origens").html(tela.origens.map(([c, t]) => `<div class="custom-control custom-checkbox">
        <input type="checkbox" class="custom-control-input origem" id="origem_${c}" value="${c}" ${leitura() ? "disabled" : ""}>
        <label class="custom-control-label small" for="origem_${c}">${c} - ${escapar(t)}</label></div>`).join(""));
    $(".menu-marcas").html(tela.marcas.map(([m, t]) => `<a href="#" class="dropdown-item small marca" data-marca="${escapar(m)}" onclick="return false">${escapar(t)}</a>`).join(""));
}

/** CST (regime normal) ou CSOSN (Simples); mantém o atual quando vale para o regime. */
function preencherTratamentos(atual) {
    const lista = usaCsosn() ? tela.csosns : tela.csts;
    const valor = lista.some((x) => x.codigo === atual) ? atual : lista[0].codigo;
    $("#tratamento").html(lista.map((x) => `<option value="${x.codigo}"${x.codigo === valor ? " selected" : ""}>${escapar(`${x.codigo} - ${x.rotulo}`)}</option>`).join(""));
    // Tratamento gravado que não é do regime (há regras reais assim): aparece para a pessoa corrigir
    if (atual && valor !== atual) $("#tratamento").prepend(`<option value="${escapar(atual)}" selected>${escapar(atual)} - não é ${usaCsosn() ? "CSOSN" : "CST"}: escolha outro</option>`);
    $("#rotulo_tratamento").text(usaCsosn() ? "CSOSN (Simples Nacional)" : "CST (regime normal)");
}

const tratamentoAtual = () => [...tela.csts, ...tela.csosns].find((x) => x.codigo === $("#tratamento").val() && (usaCsosn() ? tela.csosns : tela.csts).includes(x)) || null;

/** Liga/desliga os campos pelo tratamento, a MVA, o ICMS mensal, a UF do emitente, a inversão e as UFs/origens. */
function atualizarDependentes() {
    const ro = leitura();
    const trat = tratamentoAtual();
    const usa = (campo) => !!trat && trat.campos.includes(campo);
    const presumido = usa("st") && $("#aplicacao_mva").val() === "A" && !!trat && tela.com_presumido.includes(trat.codigo);
    const liga = { presumido, mensal: usa("mensal") && usaCsosn() };
    $("[data-campo]").each(function () {
        const campo = $(this).data("campo");
        const ligado = campo in liga ? liga[campo] : usa(campo);
        $(this).toggleClass("campo-desligado", !ligado).find("input, textarea, select").prop("disabled", ro || !ligado);
    });
    $("[data-grupo-st]").prop("disabled", ro || !usa("st")).closest(".form-group").toggleClass("campo-desligado", !usa("st"));
    $("#ajuda_presumido").text(usa("st") && !presumido ? "Com a M.V.A. aplicada como a própria base, não há ICMS presumido." : "");
    if (!liga.mensal) $("#mensal").prop("checked", false);
    if ($("#mensal").is(":checked")) $("#aliquota").val("").prop("disabled", true);
    const exterior = $("#uf_emitente").val() === "EX";
    $("#parte_importacao").toggleClass("campo-desligado", !exterior).find("input").prop("disabled", ro || !exterior);
    if (!exterior) $("#parte_importacao input").prop("checked", false);
    $("#total_nf_base").prop("disabled", ro || !exterior || !$("#calculo_importacao").is(":checked"));
    if (!$("#calculo_importacao").is(":checked")) $("#total_nf_base").prop("checked", false);
    $("#campos_difal").toggleClass("campo-desligado", !$("#calcular_difal").is(":checked"));
    const invertida = $("#inverter").is(":checked");
    $("#titulo_emitente").text(invertida ? "Destinatário (operação invertida)" : "Emitente");
    $("#titulo_destinatario").text(invertida ? "Emitente (operação invertida)" : "Destinatário");
    if (invertida) $("#consumidor_final").val("*");
    $("#consumidor_final").prop("disabled", ro || invertida);
    const todasUfs = $("#todas_ufs").is(":checked");
    if (todasUfs) $(".uf-destino").prop("checked", false);
    $(".uf-destino").prop("disabled", ro || todasUfs);
    const todasOrigens = $("#todas_origens").is(":checked");
    if (todasOrigens) $(".origem").prop("checked", false);
    $(".origem").prop("disabled", ro || todasOrigens);
    // Os botões segmentados acompanham as gravações do valor: regravar sincroniza o "desligado"
    $("#form-cadastro select[data-segmentos]").each(function () { $(this).val($(this).val()); });
}

/** Troca de tratamento pela pessoa: zera e põe os padrões do desktop (ZeraTodos + padrão de cada CST/CSOSN). */
function aplicarPadroes() {
    ZERADOS.forEach((id) => $(`#${id}`).val(""));
    $("#aplicacao_mva").val("A");
    $("#justificativa, #justificativa_st").val("");
    const trat = tratamentoAtual();
    Object.entries((trat && trat.padrao) || {}).forEach(([k, v]) => $(`#${k}`).val(num(v)));
    atualizarDependentes();
}

/* ---------- regra ---------- */

const valorNum = (v, casas = 2) => (Number(v) ? num(v, casas) : "");

function preencher(d, { copia = false } = {}) {
    $("#descricao").val(copia ? `${d.descricao || ""} (cópia)`.slice(0, 100) : d.descricao || "");
    $("#empresa").val(String(d.empresa || 0));
    if ($("#empresa").val() === null) $("#empresa").append(`<option value="${d.empresa}">${d.empresa} - (empresa inativa)</option>`).val(String(d.empresa));
    $("#tipo_transacao").val(d.tipo_transacao);
    $("#inverter").prop("checked", d.inverter === "S");
    const e = d.emitente;
    $("#uf_emitente").val(e.uf || "*");
    $("#regime_emitente").val(e.regime || "N");
    $("#suframa_emitente").val(e.suframa);
    $("#atividade_emitente").val(e.atividade);
    const de = d.destinatario;
    $("#contribuinte").val(de.contribuinte || "*");
    $("#consumidor_final").val(de.consumidor_final || "*");
    $("#regime_destinatario").val(de.regime || "*");
    $("#suframa_destinatario").val(de.suframa || "*");
    $("#atividade_destinatario").val(de.atividade || "*");
    $("#todas_ufs").prop("checked", !(de.ufs || []).length);
    (de.ufs || []).forEach((uf) => $(`#uf_${uf}`).prop("checked", true));
    $("#todas_origens").prop("checked", !(d.origens || []).length);
    (d.origens || []).forEach((o) => $(`#origem_${o}`).prop("checked", true));
    const i = d.icms;
    preencherTratamentos(i.tratamento);
    [["aliquota", i.aliquota], ["incidencia", i.incidencia], ["recolhido", i.recolhido], ["diferimento", i.diferimento]].forEach(([id, v]) => $(`#${id}`).val(valorNum(v)));
    $("#monofasico").val(valorNum(i.monofasico, 4));
    $("#indice_ecf").val(i.indice_ecf);
    $("#creditar").val(i.creditar);
    [["mensal", i.mensal], ["desoneracao", i.desoneracao], ["subtrai_desconto", i.subtrai_desconto], ["frete_base", i.frete_base], ["pis_base", i.pis_base],
        ["cofins_base", i.cofins_base], ["ii_base", i.ii_base], ["calculo_importacao", i.calculo_importacao], ["total_nf_base", i.total_nf_base]]
        .forEach(([id, v]) => $(`#${id}`).prop("checked", v === "S"));
    $("#justificativa").val(i.justificativa);
    const st = d.st;
    [["aliquota_st", st.aliquota], ["incidencia_st", st.incidencia], ["mva", st.mva]].forEach(([id, v]) => $(`#${id}`).val(valorNum(v)));
    $("#aplicacao_mva").val(st.aplicacao_mva);
    $("#calculo_st").val(st.calculo);
    $("#base_st").val(st.base);
    if ($("#base_st").val() === null) $("#base_st").append(`<option value="${escapar(st.base)}">${escapar(st.base)}</option>`).val(st.base);
    $("#creditar_st").val(st.creditar);
    $("#soma_ipi_st").prop("checked", st.soma_ipi === "S");
    $("#soma_fcp_st").prop("checked", st.soma_fcp === "S");
    $("#justificativa_st").val(st.justificativa);
    $("#aliquota_presumido").val(valorNum(d.presumido.aliquota));
    $("#incidencia_presumido").val(valorNum(d.presumido.incidencia));
    $("#soma_ipi_presumido").prop("checked", d.presumido.soma_ipi === "S");
    $("#credito_presumido_codigo").val(d.credito_presumido?.codigo || "");
    $("#credito_presumido_percentual").val(valorNum(d.credito_presumido?.percentual));
    $("#calcular_difal").prop("checked", d.difal.calcular === "S");
    $("#aliquota_difal").val(valorNum(d.difal.aliquota));
    $("#incidencia_difal").val(num(d.difal.incidencia));
    $("#base_difal").val(d.difal.base);
    $("#dados_adicionais").val(d.dados_adicionais);
    if (copia) return;
    $("#titulo_codigo").text(`nº ${d.codigo}`);
    const tx = d.textos.icms;
    $("#selos_regra").html(`<span class="badge badge-light border">${usaCsosn() ? "CSOSN" : "CST"} ${escapar(i.tratamento)}</span> <span class="badge badge-light border">${escapar(tx.texto)}</span>${tx.st ? ` <span class="badge badge-light border">${escapar(tx.st)}</span>` : ""}`);
    $("#aviso_sem_uf").toggleClass("d-none", !d.sem_uf);
}

/** Valores da regra nova (o desktop abre com o regime normal e o CST 00). */
function preencherNova() {
    $("#todas_ufs, #todas_origens, #subtrai_desconto, #frete_base").prop("checked", true);
    $("#incidencia_difal").val(num(100));
    preencherTratamentos("00");
    aplicarPadroes();
}

function coletar() {
    const ufs = $("#todas_ufs").is(":checked") ? [] : $(".uf-destino:checked").toArray().map((el) => el.value);
    return {
        descricao: $("#descricao").val().trim(), empresa: Number($("#empresa").val()) || 0, tipo_transacao: $("#tipo_transacao").val(), inverter: marcado("inverter"),
        emitente: { uf: $("#uf_emitente").val(), regime: $("#regime_emitente").val(), suframa: $("#suframa_emitente").val(), atividade: $("#atividade_emitente").val() },
        destinatario: {
            ufs, contribuinte: $("#contribuinte").val(), consumidor_final: $("#consumidor_final").val(), regime: $("#regime_destinatario").val(),
            suframa: $("#suframa_destinatario").val(), atividade: $("#atividade_destinatario").val(),
        },
        origens: $("#todas_origens").is(":checked") ? [] : $(".origem:checked").toArray().map((el) => Number(el.value)),
        ...coletarAplicacao(),
        icms: {
            tratamento: $("#tratamento").val(), aliquota: $("#aliquota").val(), incidencia: $("#incidencia").val(), recolhido: $("#recolhido").val(),
            diferimento: $("#diferimento").val(), monofasico: $("#monofasico").val(), indice_ecf: $("#indice_ecf").val().trim(), creditar: $("#creditar").val(),
            mensal: marcado("mensal"), desoneracao: marcado("desoneracao"), subtrai_desconto: marcado("subtrai_desconto"), frete_base: marcado("frete_base"),
            pis_base: marcado("pis_base"), cofins_base: marcado("cofins_base"), ii_base: marcado("ii_base"), calculo_importacao: marcado("calculo_importacao"),
            total_nf_base: marcado("total_nf_base"), justificativa: $("#justificativa").val().trim(),
        },
        st: {
            aliquota: $("#aliquota_st").val(), incidencia: $("#incidencia_st").val(), mva: $("#mva").val(), aplicacao_mva: $("#aplicacao_mva").val(),
            calculo: $("#calculo_st").val(), base: $("#base_st").val(), creditar: $("#creditar_st").val(), soma_ipi: marcado("soma_ipi_st"),
            soma_fcp: marcado("soma_fcp_st"), justificativa: $("#justificativa_st").val().trim(),
        },
        presumido: { aliquota: $("#aliquota_presumido").val(), incidencia: $("#incidencia_presumido").val(), soma_ipi: marcado("soma_ipi_presumido") },
        // Banco sem as colunas: não envia, e a API mantém o que houver
        credito_presumido: tela.credito_presumido ? { codigo: $("#credito_presumido_codigo").val().trim().toUpperCase(), percentual: $("#credito_presumido_percentual").val() } : undefined,
        difal: { calcular: marcado("calcular_difal"), aliquota: $("#aliquota_difal").val(), incidencia: $("#incidencia_difal").val(), base: $("#base_difal").val() },
        dados_adicionais: $("#dados_adicionais").val().trim(),
    };
}

function validar(d) {
    $(".is-invalid").removeClass("is-invalid");
    const p = [];
    if (!d.descricao) p.push(["#descricao", "Informe a descrição."]);
    if (!$("#todas_ufs").is(":checked") && !d.destinatario.ufs.length) p.push(["#todas_ufs", 'Marque ao menos uma UF do destinatário ou "Todas as UFs".']);
    if (!$("#todas_origens").is(":checked") && !d.origens.length) p.push(["#todas_origens", 'Marque ao menos uma origem ou "Todas as origens".']);
    const trat = tratamentoAtual();
    if (!trat) p.push(["#tratamento", `Escolha um ${usaCsosn() ? "CSOSN" : "CST"} da lista.`]);
    const faixa = (id, rotulo, max = 999.99) => {
        const n = lerNumero($(`#${id}`).val());
        if (!Number.isFinite(n) || n < 0 || n > max) p.push([`#${id}`, `${rotulo}: de 0 a ${max.toLocaleString("pt-BR")}.`]);
        return n;
    };
    faixa("aliquota", "Alíquota do ICMS");
    const incid = faixa("incidencia", "Incidência do ICMS");
    faixa("recolhido", "ICMS recolhido");
    faixa("diferimento", "Diferimento", 100);
    faixa("monofasico", "ICMS monofásico", 999.9999);
    faixa("aliquota_st", "Alíquota do ICMS/ST");
    const incidSt = faixa("incidencia_st", "Incidência do ICMS/ST");
    const mva = faixa("mva", "M.V.A.");
    faixa("aliquota_presumido", "Alíquota do presumido");
    faixa("incidencia_presumido", "Incidência do presumido");
    const percentualCredito = faixa("credito_presumido_percentual", "Percentual do crédito presumido", 100);
    const codigoCredito = $("#credito_presumido_codigo").val().trim();
    if (codigoCredito && !/^([a-z0-9]{8}|[a-z0-9]{10})$/i.test(codigoCredito)) p.push(["#credito_presumido_codigo", "Crédito presumido: o código do benefício deve ter 8 ou 10 letras e números, sem espaço."]);
    if (codigoCredito && percentualCredito === 0) p.push(["#credito_presumido_percentual", "Crédito presumido: informe o percentual (maior que zero)."]);
    if (!codigoCredito && percentualCredito > 0) p.push(["#credito_presumido_codigo", "Crédito presumido: informe o código do benefício."]);
    faixa("aliquota_difal", "Alíquota do DIFAL");
    faixa("incidencia_difal", "Incidência do DIFAL");
    // Conferência do desktop: só nos tratamentos que tributam
    if (trat && !tela.sem_conferencia.includes(trat.codigo)) {
        if (trat.campos.includes("incidencia") && !(incid > 0)) p.push(["#incidencia", "Informe a incidência do ICMS (maior que zero)."]);
        if (trat.campos.includes("st") && !(incidSt > 0)) p.push(["#incidencia_st", "Informe a incidência do ICMS/ST (maior que zero)."]);
        if (trat.campos.includes("st") && $("#aplicacao_mva").val() === "B" && !(mva > 0)) p.push(["#mva", "Com a M.V.A. aplicada como a própria base, informe a M.V.A."]);
    }
    problemasAplicacao().forEach((x) => p.push([x.alvo, x.texto]));
    if (!p.length) return true;
    p.forEach(([c]) => $(c).first().addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise a regra", html: `<ul class="text-left mb-0">${p.map(([, t]) => `<li>${escapar(t)}</li>`).join("")}</ul>` }).then(() => {
        const el = $(p[0][0]).first();
        if (el.length) { el[0].scrollIntoView({ behavior: "smooth", block: "center" }); el.trigger("focus"); }
    });
    return false;
}

async function salvar(modo) {
    const d = coletar();
    if (!validar(d) || !seguranca.podeSalvar()) return;
    Object.assign(d, seguranca.extras());
    const $b = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');
    const r = modo === "edit" ? await api_requisicao("PUT", `/regra_icms/${$tela().data("id")}`, d) : await api_requisicao("POST", "/regra_icms/", d);
    $b.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (!r.ok) {
        if (r.status === 409 && r.dados && r.dados.conflito) {
            const ok = await Swal.fire({
                icon: "warning", title: "Já existe uma regra equivalente", text: r.mensagem || (r.dados && r.dados.message),
                showCancelButton: true, confirmButtonText: "Ver a outra regra", cancelButtonText: "Voltar e ajustar", confirmButtonColor: "#375265",
            });
            if (ok.isConfirmed) window.open(`${base()}/general/icms_rules/view/${r.dados.conflito}`, "_blank");
            return;
        }
        return avisarErroApi(r, "Não foi possível gravar a regra");
    }
    alterado = false;
    if (await seguranca.concluir(r)) return;
    toastr["success"](r.dados.message, "Sucesso");
    setTimeout(() => (location.href = `${base()}/general/icms_rules/view/${r.dados.codigo}`), 700);
}

/** "Copiar de outra regra" (o "Copiar" do desktop): traz todos os dados, inclusive as listas e as UFs. */
function copiarDeOutra() {
    abrirBusca({
        titulo: "Copiar de outra regra", endpoint: "/regra_icms/", placeholder: "Descrição, código ou CST",
        item: (r) => ({ codigo: r.codigo, titulo: r.descricao || "(sem descrição)", subtitulo: `${r.operacao} · ${r.icms.tratamento} ${r.icms.texto}${r.texto_st ? ` · ${r.texto_st}` : ""} · ${r.destino.texto}` }),
        aoSelecionar: async (r) => {
            if (alterado) {
                const ok = await Swal.fire({ icon: "question", title: "Copiar de outra regra", text: "O que você já preencheu será substituído. Continuar?", showCancelButton: true, confirmButtonText: "Copiar", cancelButtonText: "Voltar", confirmButtonColor: "#375265" });
                if (!ok.isConfirmed) return;
            }
            alterado = false;
            location.href = `${base()}/general/icms_rules/create?copiar=${r.codigo}`;
        },
    });
}

function avisarTransacoes() {
    const outras = transacoesDeOutraEmpresa($("#empresa").val());
    if (outras.length) toastr["warning"](`As transações ${outras.map((x) => `${x.codigo} (empresa ${x.filial})`).join(", ")} não são da empresa escolhida. Remova-as ou escolha "Todas as empresas".`);
}

/** Insere a marca escolhida no texto, na posição do cursor (o duplo clique na lista do desktop). */
function inserirMarca(alvo, marca) {
    const el = document.getElementById(alvo);
    if (!el || el.disabled) return;
    const ini = el.selectionStart ?? el.value.length;
    el.value = el.value.slice(0, ini) + marca + el.value.slice(el.selectionEnd ?? ini);
    el.focus();
    el.selectionStart = el.selectionEnd = ini + marca.length;
    marcarAlterado();
}

export function iniciarFormulario(modo) {
    $(async function () {
        const meta = await api_get("/regra_icms/filtros").catch(() => null);
        if (!meta || !meta.tela) {
            await Swal.fire({ icon: "error", title: "Não foi possível abrir a regra", text: "Verifique a conexão e tente de novo." });
            location.href = `${base()}/general/icms_rules`;
            return;
        }
        tela = meta.tela;
        preencherSelects(meta.empresas || []);
        let dados = null;
        if (modo !== "create") {
            const r = await api_requisicao("GET", `/regra_icms/${$tela().data("id")}`);
            if (!r.ok || !r.dados) {
                await avisarErroApi(r.status ? r : { status: 404, mensagem: "Regra de ICMS não encontrada." }, "Regra não disponível");
                location.href = `${base()}/general/icms_rules`;
                return;
            }
            registro = r.dados;
            dados = registro;
            preencher(registro);
            iniciarHistorico({ tabela: "regras_icms", registroId: registro.historico_id });
        } else {
            const copiar = Number($tela().data("copiar")) || 0;
            const origem = copiar ? await api_requisicao("GET", `/regra_icms/${copiar}`) : null;
            if (origem && origem.ok) {
                dados = origem.dados;
                preencher(dados, { copia: true });
                toastr["info"](`Copiado da regra ${dados.codigo}. Ajuste as condições: duas regras não podem ser equivalentes.${copiaSemOcultas(Number(dados.transacoes.ocultas) || 0)}`);
            } else {
                preencherNova();
            }
        }
        await iniciarAplicacao({ tela, dados, modo, aoAlterar: marcarAlterado, empresa: () => Number($("#empresa").val()) || 0 });
        atualizarDependentes();
        atualizarPrioridade();
        if (!tela.credito_presumido) {
            $("#card_credito_presumido").find("input").prop("disabled", true);
            $("#ajuda_credito_presumido").text("Este banco ainda não guarda o crédito presumido na regra. Atualize o SAX desktop para usar.");
        }

        if (modo !== "create") avisarPendente({ imposto: "ICMS", regra: $tela().data("id"), antesDe: "#form-cadastro" });
        if (modo === "view") {
            $("#menu_regra").html(menuAcoes(registro));
            ligarAcoes({ registro: () => registro, aoConcluir: () => { location.href = `${base()}/general/icms_rules`; } });
            return;
        }
        $("#regime_emitente").on("change", () => { preencherTratamentos($("#tratamento").val()); aplicarPadroes(); });
        $("#tratamento").on("change", aplicarPadroes);
        $("#aplicacao_mva, #mensal, #uf_emitente, #calculo_importacao, #calcular_difal, #inverter, #todas_ufs, #todas_origens").on("change", atualizarDependentes);
        $("#empresa").on("change", avisarTransacoes);
        $("#form-cadastro").on("blur", ".numero", function () {
            const v = lerNumero($(this).val());
            const casas = this.id === "monofasico" ? 4 : 2;
            if (String($(this).val()).trim() && Number.isFinite(v)) $(this).val(num(v, casas));
        });
        $("#form-cadastro").on("click", ".marca", function () { inserirMarca($(this).closest(".menu-marcas").data("alvo"), $(this).data("marca")); });
        $("#btn_copiar_regra").on("click", copiarDeOutra);
        seguranca = await iniciarRegraImposto({
            imposto: "ICMS", codigo: modo === "edit" ? $tela().data("id") : null, tela: "general/icms_rules", coletar, validar, salvar: () => salvar(modo),
        });
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("input change", "input, select, textarea", marcarAlterado);
        window.addEventListener("beforeunload", (e) => { if (!alterado) return; e.preventDefault(); e.returnValue = ""; });
        alterado = modo === "create" && Number($tela().data("copiar")) > 0;
        $("#descricao").trigger("focus");
    });
}
