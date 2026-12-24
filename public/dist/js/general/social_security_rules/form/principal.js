import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { escapar, base } from "../../../helpers/acoes_registro.js";
import { iniciarAplicacao, coletarAplicacao, prioridadeAtual, prioridadeServico, problemasAplicacao } from "./aplicacao.js";
import { menuAcoes, ligarAcoes } from "../utils/acoes.js";
import { seloPrioridade, seloVigencia } from "../utils/listagem.js";
import { iniciarRegraImposto, avisarPendente } from "../../../helpers/regra_imposto.js";

/*
 * Regra de contribuição previdenciária (Nova, Alterar e Ver), como o TCad_RegraContribPrev do desktop: descrição,
 * alíquota e vigência; tipo de transação; emitente (origem, regime, tipo de empresa); destinatário (destino, pessoa,
 * consumidor final, tipo de empresa); produtos, serviços e CNAEs (form/aplicacao.js). Nova com ?copiar= parte de outra
 * regra (o "Copiar" do desktop).
 */

let alterado = false;
let registro = null;
let tela = null;
let seguranca = null; // simulação, data de início e aprovação (helpers/regra_imposto.js)
const $tela = () => $(".tela").first();
const opcoes = (pares, atual) => pares.map(([v, t]) => `<option value="${escapar(v)}"${String(v) === String(atual) ? " selected" : ""}>${escapar(t)}</option>`).join("");
const num = (v, casas = 2) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
const lerNumero = (v) => {
    const t = String(v ?? "").trim();
    if (!t) return 0;
    const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
    return Number.isFinite(n) ? n : NaN;
};
const TEXTO_PRIORIDADE = {
    1: "Prioridade 1 nos produtos: específica. O cálculo fica com ela antes das condicionais e das gerais.",
    2: "Prioridade 2 nos produtos: condicional. Vale quando nenhuma regra específica se aplica ao produto.",
    3: "Prioridade 3 nos produtos: geral. Vale quando nenhuma específica ou condicional se aplica ao produto.",
    4: "Esta regra não vale para produtos.",
};
const TEXTO_SERVICO = { 1: " Nos serviços: específica (prioridade 1).", 2: " Nos serviços: geral (prioridade 2).", 3: " Não vale para serviços." };

function atualizarPrioridade() {
    if (!tela) return;
    const p = prioridadeAtual();
    $("#ajuda_prioridade").html(`${seloPrioridade(p)} ${escapar(TEXTO_PRIORIDADE[p] + TEXTO_SERVICO[prioridadeServico()])}`);
}
const marcarAlterado = () => { alterado = true; atualizarPrioridade(); };

/** Pessoa física é consumidor final (cmbPessoaDestChange do desktop). */
function atualizarPessoa() {
    const fisica = $("#pessoa").val() === "F";
    if (fisica) $("#consumidor_final").val("S");
    $("#consumidor_final").prop("disabled", $tela().data("modo") === "view" || fisica);
}

function preencherSelects() {
    $("#tipo_transacao").html(opcoes(Object.entries(tela.transacoes), "*"));
    ["origem", "destino"].forEach((id) => $(`#${id}`).html(opcoes(Object.entries(tela.paises), "*")));
    $("#regime").html(opcoes(Object.entries(tela.regimes), "*"));
    $("#pessoa").html(opcoes(Object.entries(tela.pessoas), "*"));
    $("#consumidor_final").html(opcoes(Object.entries(tela.sim_nao), "*"));
    ["atividade_emitente", "atividade_destinatario"].forEach((id) => $(`#${id}`).html(opcoes(Object.entries(tela.atividades), "*")));
}

function preencher(d, { copia = false } = {}) {
    $("#descricao").val(copia ? `${d.descricao || ""} (cópia)`.slice(0, tela.tamanho_descricao) : d.descricao || "");
    $("#aliquota").val(Number(d.aliquota) ? num(d.aliquota) : "");
    $("#inicio").val(d.vigencia.inicio || "");
    $("#termino").val(d.vigencia.termino || "");
    $("#tipo_transacao").val(d.tipo_transacao || "*");
    $("#origem").val(d.emitente.origem || "*");
    $("#regime").val(d.emitente.regime || "*");
    $("#atividade_emitente").val(d.emitente.atividade || "*");
    $("#destino").val(d.destinatario.destino || "*");
    $("#pessoa").val(d.destinatario.pessoa || "*");
    $("#consumidor_final").val(d.destinatario.consumidor_final || "*");
    $("#atividade_destinatario").val(d.destinatario.atividade || "*");
    $("#aviso_cnae").toggleClass("d-none", d.atividades.tipo !== "N");
    if (copia) return;
    $("#titulo_codigo").text(`nº ${d.codigo}`);
    $("#selos_regra").html(`<span class="badge badge-light border">${escapar(d.textos.aliquota.texto)}</span> ${seloVigencia(d.textos.vigencia)}`);
}

function coletar() {
    return {
        descricao: $("#descricao").val().trim(), aliquota: $("#aliquota").val(),
        vigencia: { inicio: $("#inicio").val(), termino: $("#termino").val() },
        tipo_transacao: $("#tipo_transacao").val(),
        emitente: { origem: $("#origem").val(), regime: $("#regime").val(), atividade: $("#atividade_emitente").val() },
        destinatario: { destino: $("#destino").val(), pessoa: $("#pessoa").val(), consumidor_final: $("#consumidor_final").val(), atividade: $("#atividade_destinatario").val() },
        ...coletarAplicacao(),
    };
}

function validar(d) {
    $(".is-invalid").removeClass("is-invalid");
    const p = [];
    if (!d.descricao) p.push(["#descricao", "Informe a descrição."]);
    const aliquota = lerNumero(d.aliquota);
    if (!Number.isFinite(aliquota) || aliquota <= 0 || aliquota > 100) p.push(["#aliquota", "Informe a alíquota: maior que zero e até 100%."]);
    if (!d.vigencia.inicio) p.push(["#inicio", "Informe o início da vigência."]);
    if (d.vigencia.inicio && d.vigencia.termino && d.vigencia.termino < d.vigencia.inicio) p.push(["#termino", "O término não pode ser antes do início."]);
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
    const r = modo === "edit" ? await api_requisicao("PUT", `/regra_contribprev/${$tela().data("id")}`, d) : await api_requisicao("POST", "/regra_contribprev/", d);
    $b.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (!r.ok) {
        if (r.status === 409 && r.dados && r.dados.conflito) {
            const ok = await Swal.fire({
                icon: "warning", title: "Já existe uma regra equivalente", text: r.mensagem || (r.dados && r.dados.message),
                showCancelButton: true, confirmButtonText: "Ver a outra regra", cancelButtonText: "Voltar e ajustar", confirmButtonColor: "#375265",
            });
            if (ok.isConfirmed) window.open(`${base()}/general/social_security_rules/view/${r.dados.conflito}`, "_blank");
            return;
        }
        return avisarErroApi(r, "Não foi possível gravar a regra");
    }
    alterado = false;
    if (await seguranca.concluir(r)) return;
    toastr["success"](r.dados.message, "Sucesso");
    setTimeout(() => (location.href = `${base()}/general/social_security_rules/view/${r.dados.codigo}`), 700);
}

/** "Copiar de outra regra" (o "Copiar" do desktop): traz todos os dados, inclusive as listas. */
function copiarDeOutra() {
    abrirBusca({
        titulo: "Copiar de outra regra", endpoint: "/regra_contribprev/", placeholder: "Descrição, código ou alíquota",
        item: (r) => ({ codigo: r.codigo, titulo: r.descricao || "(sem descrição)", subtitulo: `${r.aliquota.texto} · ${r.vigencia.texto} · ${r.condicoes}` }),
        aoSelecionar: async (r) => {
            if (alterado) {
                const ok = await Swal.fire({ icon: "question", title: "Copiar de outra regra", text: "O que você já preencheu será substituído. Continuar?", showCancelButton: true, confirmButtonText: "Copiar", cancelButtonText: "Voltar", confirmButtonColor: "#375265" });
                if (!ok.isConfirmed) return;
            }
            alterado = false;
            location.href = `${base()}/general/social_security_rules/create?copiar=${r.codigo}`;
        },
    });
}

export function iniciarFormulario(modo) {
    $(async function () {
        const meta = await api_get("/regra_contribprev/filtros").catch(() => null);
        if (!meta || !meta.tela) {
            await Swal.fire({ icon: "error", title: "Não foi possível abrir a regra", text: "Verifique a conexão e tente de novo." });
            location.href = `${base()}/general/social_security_rules`;
            return;
        }
        tela = meta.tela;
        preencherSelects();
        let dados = null;
        if (modo !== "create") {
            const r = await api_requisicao("GET", `/regra_contribprev/${$tela().data("id")}`);
            if (!r.ok || !r.dados) {
                await avisarErroApi(r.status ? r : { status: 404, mensagem: "Regra de contribuição previdenciária não encontrada." }, "Regra não disponível");
                location.href = `${base()}/general/social_security_rules`;
                return;
            }
            registro = r.dados;
            dados = registro;
            preencher(registro);
            iniciarHistorico({ tabela: "regras_contribprev", registroId: registro.historico_id });
        } else {
            const copiar = Number($tela().data("copiar")) || 0;
            const origem = copiar ? await api_requisicao("GET", `/regra_contribprev/${copiar}`) : null;
            if (origem && origem.ok) {
                dados = origem.dados;
                preencher(dados, { copia: true });
                toastr["info"](`Copiado da regra ${dados.codigo}. Ajuste as condições ou a vigência: duas regras não podem valer para o mesmo item no mesmo período.`);
            }
        }
        await iniciarAplicacao({ tela, dados, modo, aoAlterar: marcarAlterado });
        atualizarPessoa();
        atualizarPrioridade();

        if (modo !== "create") avisarPendente({ imposto: "CONTRIB_PREV", regra: $tela().data("id"), antesDe: "#form-cadastro" });
        if (modo === "view") {
            $("#menu_regra").html(menuAcoes(registro));
            ligarAcoes({ registro: () => registro, aoConcluir: () => { location.href = `${base()}/general/social_security_rules`; } });
            return;
        }
        $("#pessoa").on("change", atualizarPessoa);
        $("#aliquota").on("blur", function () {
            const v = lerNumero($(this).val());
            if (String($(this).val()).trim() && Number.isFinite(v)) $(this).val(num(v));
        });
        $("#btn_copiar_regra").on("click", copiarDeOutra);
        seguranca = await iniciarRegraImposto({
            imposto: "CONTRIB_PREV", codigo: modo === "edit" ? $tela().data("id") : null, tela: "general/social_security_rules", coletar, validar, salvar: () => salvar(modo),
        });
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("input change", "input, select, textarea", marcarAlterado);
        window.addEventListener("beforeunload", (e) => { if (!alterado) return; e.preventDefault(); e.returnValue = ""; });
        alterado = modo === "create" && Number($tela().data("copiar")) > 0;
        $("#descricao").trigger("focus");
    });
}
