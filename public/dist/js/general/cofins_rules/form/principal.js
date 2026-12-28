import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { escapar, base } from "../../../helpers/acoes_registro.js";
import { iniciarAplicacao, coletarAplicacao, prioridadeAtual, transacaoEspecifica, comServicos, problemasAplicacao } from "./aplicacao.js";
import { copiaSemItensOcultos } from "../../../helpers/itens_ocultos.js";
import { menuAcoes, ligarAcoes } from "../utils/acoes.js";
import { seloPrioridade } from "../utils/listagem.js";
import { iniciarRegraImposto, avisarPendente } from "../../../helpers/regra_imposto.js";

/*
 * Regra de Cofins, PIS/Pasep e CSLL (Nova, Alterar e Ver), como o TCad_RegraCofins do desktop: transação, emitente,
 * destinatário com as UFs, produtos, serviços, CFOP e transações (form/aplicacao.js), PIS/Pasep e Cofins (alíquota,
 * CST, o que entra na base, justificativa), CSLL, frete na base e retenção. Nova com ?copiar= parte de outra regra.
 */

let alterado = false;
let registro = null;
let tela = null;
let seguranca = null; // simulação, data de início e aprovação (helpers/regra_imposto.js)
const $tela = () => $(".tela").first();
const leitura = () => $tela().data("modo") === "view";
const marcarAlterado = () => { alterado = true; atualizarPrioridade(); atualizarDependentes(); };
const num = (v, casas = 2) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
const lerNumero = (v) => {
    const t = String(v ?? "").trim();
    if (!t) return 0;
    const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
    return Number.isFinite(n) ? n : NaN;
};
const opcoes = (pares, atual) => pares.map(([v, t]) => `<option value="${escapar(v)}"${String(v) === String(atual) ? " selected" : ""}>${escapar(t)}</option>`).join("");
const sn = (sel) => ($(sel).is(":checked") ? "S" : "N");
const marcar = (sel, v) => $(sel).prop("checked", v === "S");
const TEXTO_PRIORIDADE = {
    1: "Prioridade 1: específica por produtos. O cálculo confere antes das condicionais e das gerais.",
    2: "Prioridade 2: condicional por produtos. Vale quando nenhuma regra específica se aplica ao produto.",
    3: "Prioridade 3: geral. Vale quando nenhuma regra específica ou condicional se aplica ao produto.",
    4: "Só para serviços: a regra não vale para produtos.",
};

function atualizarPrioridade() {
    if (!tela) return;
    const p = prioridadeAtual();
    const trans = transacaoEspecifica() ? " Com transação específica, ela é conferida antes das regras sem transação." : "";
    $("#ajuda_prioridade").html(`${seloPrioridade(p)} ${escapar(TEXTO_PRIORIDADE[p] + trans)}`);
}

/* ---------- selects e dependências ---------- */

function preencherSelects() {
    $("#tipo_trans").html(opcoes(Object.entries(tela.transacoes), "*"));
    ["origem", "destino"].forEach((id) => $(`#${id}`).html(opcoes(Object.entries(tela.locais), "*")));
    ["regime_emit", "regime_dest"].forEach((id) => $(`#${id}`).html(opcoes(Object.entries(tela.regimes), "*")));
    ["ativ_emit", "ativ_dest"].forEach((id) => $(`#${id}`).html(opcoes(Object.entries(tela.atividades), "*")));
    ["sufr_dest", "consum_final"].forEach((id) => $(`#${id}`).html(opcoes(Object.entries(tela.sim_nao), "*")));
    $("#pessoa").html(opcoes(Object.entries(tela.pessoas), "*"));
    ["pis_cst", "cofins_cst"].forEach((id) => $(`#${id}`).html(opcoes(tela.csts.map(([c, t]) => [c, `${c} - ${t}`]), "99")));
    $("#ufs_destino").html(tela.ufs.map((uf) => `<div class="custom-control custom-checkbox">
        <input type="checkbox" class="custom-control-input uf-destino" id="uf_${uf}" value="${uf}" ${leitura() ? "disabled" : ""}>
        <label class="custom-control-label" for="uf_${uf}">${uf}</label></div>`).join(""));
    // Banco antigo: sem a tabela das UFs ou sem algumas opções (o desktop desse banco também não as tem)
    if (!tela.tem_uf) $("#parte_ufs").addClass("d-none");
    (tela.ausentes || []).forEach((coluna) => $(`[data-coluna="${coluna}"]`).addClass("d-none"));
}

/** Liga/desliga os campos que dependem de outros (cmbPessoaDestChange, cmbServTipoAplicChange e as UFs do desktop). */
function atualizarDependentes() {
    if (!tela) return;
    const ro = leitura();
    const fisica = $("#pessoa").val() === "F";
    if (fisica) $("#consum_final").val("S");
    $("#consum_final").prop("disabled", ro || fisica);
    const todas = $("#todas_ufs").is(":checked");
    $(".uf-destino").prop("disabled", ro || todas);
    if (todas) $(".uf-destino").prop("checked", false);
    const servicos = comServicos();
    if (!servicos) $("#valor_minimo_retencao").val("");
    $("#valor_minimo_retencao").prop("disabled", ro || !servicos || !$("#reter").is(":checked"));
    $("#ajuda_retencao").text(servicos ? "Retém quando o total dos serviços chega a este valor (em branco: sempre)." : "O valor mínimo de retenção só vale para regras de serviços.");
}

/* ---------- regra ---------- */

function preencherContribuicao(p, c) {
    $(`#${p}_aliquota`).val(Number(c.aliquota) ? num(c.aliquota) : "");
    $(`#${p}_cst`).val(c.cst);
    if ($(`#${p}_cst`).val() === null) $(`#${p}_cst`).append(`<option value="${escapar(c.cst)}">${escapar(c.cst)} - (CST fora da lista)</option>`).val(c.cst);
    ["icms_na_base", "ipi_na_base", "ii_na_base", "outras_na_base", "subtrair_st", "somar_total"].forEach((k) => marcar(`#${p}_${k}`, c[k]));
    $(`#${p}_justificativa`).val(c.justificativa || "");
}

function preencher(d, { copia = false } = {}) {
    $("#descricao").val(copia ? `${d.descricao || ""} (cópia)`.slice(0, 100) : d.descricao || "");
    $("#tipo_trans").val(d.tipo_trans);
    $("#origem").val(d.emitente.origem);
    $("#regime_emit").val(d.emitente.regime);
    $("#ativ_emit").val(d.emitente.atividade);
    const dest = d.destinatario;
    $("#destino").val(dest.destino);
    $("#pessoa").val(dest.pessoa);
    $("#consum_final").val(dest.consumidor_final);
    $("#sufr_dest").val(dest.suframa);
    $("#ativ_dest").val(dest.atividade);
    $("#regime_dest").val(dest.regime);
    const ufs = dest.ufs || [];
    $("#todas_ufs").prop("checked", !ufs.length);
    ufs.forEach((uf) => $(`#uf_${uf}`).prop("checked", true));
    preencherContribuicao("pis", d.pis);
    preencherContribuicao("cofins", d.cofins);
    $("#csll_aliquota").val(Number(d.csll.aliquota) ? num(d.csll.aliquota) : "");
    $("#csll_justificativa").val(d.csll.justificativa || "");
    marcar("#totaliza_csll", d.totaliza_csll);
    marcar("#frete_base", d.frete_base);
    marcar("#reter", d.reter);
    $("#valor_minimo_retencao").val(Number(d.valor_minimo_retencao) ? num(d.valor_minimo_retencao) : "");
    if (copia) return;
    $("#titulo_codigo").text(`nº ${d.codigo}`);
    $("#selos_regra").html(`<span class="badge badge-light border">PIS ${escapar(d.textos.pis.texto)}</span> <span class="badge badge-light border">Cofins ${escapar(d.textos.cofins.texto)}</span>`);
    if (d.sem_uf) toastr["warning"]("Esta regra não tinha UF gravada e por isso não entrava no cálculo. Ao salvar, ela passa a valer para as UFs marcadas aqui.");
}

const coletarContribuicao = (p) => ({
    aliquota: $(`#${p}_aliquota`).val(), cst: $(`#${p}_cst`).val(), icms_na_base: sn(`#${p}_icms_na_base`), ipi_na_base: sn(`#${p}_ipi_na_base`),
    ii_na_base: sn(`#${p}_ii_na_base`), outras_na_base: sn(`#${p}_outras_na_base`), subtrair_st: sn(`#${p}_subtrair_st`), somar_total: sn(`#${p}_somar_total`),
    justificativa: $(`#${p}_justificativa`).val().trim(),
});

function coletar() {
    const ufs = $("#todas_ufs").is(":checked") ? [] : $(".uf-destino:checked").toArray().map((el) => el.value);
    return {
        descricao: $("#descricao").val().trim(), tipo_trans: $("#tipo_trans").val(),
        emitente: { origem: $("#origem").val(), regime: $("#regime_emit").val(), atividade: $("#ativ_emit").val() },
        destinatario: {
            destino: $("#destino").val(), pessoa: $("#pessoa").val(), consumidor_final: $("#consum_final").val(), suframa: $("#sufr_dest").val(),
            atividade: $("#ativ_dest").val(), regime: $("#regime_dest").val(), ufs,
        },
        ...coletarAplicacao(),
        pis: coletarContribuicao("pis"), cofins: coletarContribuicao("cofins"),
        csll: { aliquota: $("#csll_aliquota").val(), justificativa: $("#csll_justificativa").val().trim() },
        totaliza_csll: sn("#totaliza_csll"), frete_base: sn("#frete_base"), reter: sn("#reter"), valor_minimo_retencao: $("#valor_minimo_retencao").val(),
    };
}

function validar(d) {
    $(".is-invalid").removeClass("is-invalid");
    const p = [];
    if (!d.descricao) p.push(["#descricao", "Informe a descrição."]);
    if (tela.tem_uf && !$("#todas_ufs").is(":checked") && !d.destinatario.ufs.length) p.push(["#todas_ufs", 'Marque ao menos uma UF do destinatário ou "Todas as UFs".']);
    for (const [id, rotulo] of [["pis_aliquota", "do PIS/Pasep"], ["cofins_aliquota", "da Cofins"], ["csll_aliquota", "da CSLL"]]) {
        const v = lerNumero($(`#${id}`).val());
        if (!Number.isFinite(v) || v < 0 || v > 100) p.push([`#${id}`, `A alíquota ${rotulo} vai de 0 a 100%.`]);
    }
    const retencao = lerNumero(d.valor_minimo_retencao);
    if (!Number.isFinite(retencao) || retencao < 0) p.push(["#valor_minimo_retencao", "Informe um valor mínimo de retenção válido."]);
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
    const r = modo === "edit" ? await api_requisicao("PUT", `/regra_cofins/${$tela().data("id")}`, d) : await api_requisicao("POST", "/regra_cofins/", d);
    $b.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (!r.ok) {
        // Equivalente a outra regra: mostra qual e oferece abri-la em outra aba
        if (r.status === 409 && r.dados && r.dados.conflito) {
            const ok = await Swal.fire({
                icon: "warning", title: "Já existe uma regra equivalente", text: r.mensagem || (r.dados && r.dados.message),
                showCancelButton: true, confirmButtonText: "Ver a outra regra", cancelButtonText: "Voltar e ajustar", confirmButtonColor: "#1e1d3f",
            });
            if (ok.isConfirmed) window.open(`${base()}/general/cofins_rules/view/${r.dados.conflito}`, "_blank");
            return;
        }
        return avisarErroApi(r, "Não foi possível gravar a regra");
    }
    alterado = false;
    if (await seguranca.concluir(r)) return;
    toastr["success"](r.dados.message, "Sucesso");
    setTimeout(() => (location.href = `${base()}/general/cofins_rules/view/${r.dados.codigo}`), 700);
}

/** "Copiar de outra regra" (o "Copiar..." do desktop, que aqui traz também as listas, as UFs e as opções de base). */
function copiarDeOutra() {
    abrirBusca({
        titulo: "Copiar de outra regra", endpoint: "/regra_cofins/", placeholder: "Descrição, código ou CST",
        item: (r) => ({ codigo: r.codigo, titulo: r.descricao || "(sem descrição)", subtitulo: `${r.texto_operacao} · PIS ${r.pis.texto} · Cofins ${r.cofins.texto} · produtos: ${r.produtos.texto}` }),
        aoSelecionar: async (r) => {
            if (alterado) {
                const ok = await Swal.fire({ icon: "question", title: "Copiar de outra regra", text: "O que você já preencheu será substituído. Continuar?", showCancelButton: true, confirmButtonText: "Copiar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f" });
                if (!ok.isConfirmed) return;
            }
            alterado = false;
            location.href = `${base()}/general/cofins_rules/create?copiar=${r.codigo}`;
        },
    });
}

export function iniciarFormulario(modo) {
    $(async function () {
        const meta = await api_get("/regra_cofins/filtros").catch(() => null);
        if (!meta || !meta.tela) {
            await Swal.fire({ icon: "error", title: "Não foi possível abrir a regra", text: "Verifique a conexão e tente de novo." });
            location.href = `${base()}/general/cofins_rules`;
            return;
        }
        tela = meta.tela;
        preencherSelects();
        let dados = null;
        if (modo !== "create") {
            const r = await api_requisicao("GET", `/regra_cofins/${$tela().data("id")}`);
            if (!r.ok || !r.dados) {
                await avisarErroApi(r.status ? r : { status: 404, mensagem: "Regra de Cofins, PIS/Pasep e CSLL não encontrada." }, "Regra não disponível");
                location.href = `${base()}/general/cofins_rules`;
                return;
            }
            registro = r.dados;
            dados = registro;
            preencher(registro);
            iniciarHistorico({ tabela: "regras_cofins", registroId: registro.historico_id });
        } else {
            const copiar = Number($tela().data("copiar")) || 0;
            const origem = copiar ? await api_requisicao("GET", `/regra_cofins/${copiar}`) : null;
            if (origem && origem.ok) {
                dados = origem.dados;
                preencher(dados, { copia: true });
                toastr["info"](`Copiado da regra ${dados.codigo}. Ajuste as condições: duas regras não podem ser equivalentes.${copiaSemItensOcultos({ transacoes: dados.transacoes.ocultas })}`);
            } else {
                $("#todas_ufs").prop("checked", true);
            }
        }
        await iniciarAplicacao({ tela, dados, modo, aoAlterar: marcarAlterado });
        atualizarDependentes();
        atualizarPrioridade();

        if (modo !== "create") avisarPendente({ imposto: "PIS_COFINS", regra: $tela().data("id"), antesDe: "#form-cadastro" });
        if (modo === "view") {
            $("#menu_regra").html(menuAcoes(registro));
            ligarAcoes({ registro: () => registro, aoConcluir: () => { location.href = `${base()}/general/cofins_rules`; } });
            return;
        }
        $("#pessoa, #todas_ufs, #reter").on("change", atualizarDependentes);
        $("#pis_aliquota, #cofins_aliquota, #csll_aliquota, #valor_minimo_retencao").on("blur", function () {
            const v = lerNumero($(this).val());
            if (String($(this).val()).trim() && Number.isFinite(v)) $(this).val(num(v));
        });
        $("#btn_copiar_regra").on("click", copiarDeOutra);
        seguranca = await iniciarRegraImposto({
            imposto: "PIS_COFINS", codigo: modo === "edit" ? $tela().data("id") : null, tela: "general/cofins_rules", coletar, validar, salvar: () => salvar(modo),
        });
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("input change", "input, select, textarea", () => { alterado = true; });
        window.addEventListener("beforeunload", (e) => { if (!alterado) return; e.preventDefault(); e.returnValue = ""; });
        alterado = modo === "create" && Number($tela().data("copiar")) > 0;
        $("#descricao").trigger("focus");
    });
}
