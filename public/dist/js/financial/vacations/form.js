import { api_get } from "../../helpers/api/get.js";
import { api_requisicao } from "../../helpers/api/requisicao.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import { escapar, dataBr, base } from "../../helpers/acoes_registro.js";
import { avisarRecusa, excluir } from "./utils/acoes.js";

/*
 * Lançar e alterar férias (TFRM_CadastroFerias do desktop). Os cálculos da tela repetem os da API
 * (services/financeiro/ferias/regras.js) só para mostrar na hora: fim do período aquisitivo (início + 12 meses − 1 dia),
 * data limite (início + 23 meses), dias de gozo e de abono (contando o primeiro e o último dia), dias que restam no
 * período e a situação. A API confere tudo de novo ao gravar.
 */

const DIAS_FERIAS = 30;
const SITUACOES = { A: "Aberto", P: "Parcial", T: "Total" };
const DIAS_SEMANA = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
const INICIO_PROIBIDO = new Set([4, 5, 6, 0]);

const $form = $("#form-ferias");
const codigo = Number($form.data("codigo")) || 0;
const estado = { periodos: [], colaborador: null };

// ---------- datas ('AAAA-MM-DD', contas em UTC) ----------
const utc = (t) => { const [a, m, d] = t.split("-").map(Number); return new Date(Date.UTC(a, m - 1, d)); };
const texto = (d) => d.toISOString().slice(0, 10);
function somarMeses(t, meses) {
    if (!t) return "";
    const [a, m, d] = t.split("-").map(Number);
    const alvo = new Date(Date.UTC(a, m - 1 + meses, 1));
    const ultimo = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate();
    alvo.setUTCDate(Math.min(d, ultimo));
    return texto(alvo);
}
const somarDias = (t, n) => (t ? texto(new Date(utc(t).getTime() + n * 86400000)) : "");
const diasEntre = (i, f) => (i && f && f >= i ? Math.round((utc(f) - utc(i)) / 86400000) + 1 : 0);
const fimAquisitivo = (i) => (i ? somarDias(somarMeses(i, 12), -1) : "");
const dataLimite = (i) => (i ? somarMeses(i, 23) : "");
const situacao = (usados) => (usados >= DIAS_FERIAS ? "T" : usados > 0 ? "P" : "A");
const dias = (n) => `${n} dia${n === 1 ? "" : "s"}`;
const periodoTexto = (i, f) => (i ? `${dataBr(i)} a ${dataBr(f)}` : "");
const val = (id) => $(`#${id}`).val() || "";

// ---------- colaborador ----------
function itemColaborador(r) {
    return {
        codigo: r.codigo,
        titulo: r.nome || `Colaborador ${r.codigo}`,
        subtitulo: [r.funcao, r.departamento].filter(Boolean).join(" · "),
        detalhes: [
            { icone: "fa-briefcase", texto: r.contratacao ? `Contratado em ${dataBr(r.contratacao)}` : "" },
            { icone: "fa-umbrella-beach", texto: r.ultimo_periodo ? `Último período ${periodoTexto(r.ultimo_periodo.inicial, r.ultimo_periodo.final)} (${dias(r.ultimo_periodo.dias_usados)} usados)` : "Nenhum período lançado" },
        ],
        selo: r.ativo === "N" ? { texto: "Inativo", cor: "secondary" } : null,
    };
}

function mostrarColaborador(r, { sugerir }) {
    estado.colaborador = r;
    estado.periodos = r.periodos || [];
    $("#colaborador").val(r.codigo);
    $("#colaborador_texto").val(`${r.codigo} - ${r.nome}`).removeClass("is-invalid");
    const itens = [
        ["Função", r.funcao], ["Departamento", r.departamento], ["Contratação", dataBr(r.contratacao)],
        ["Último período", r.ultimo_periodo ? `${periodoTexto(r.ultimo_periodo.inicial, r.ultimo_periodo.final)} · ${dias(r.ultimo_periodo.dias_usados)} usados` : "Nenhum lançado"],
    ].filter(([, v]) => v);
    $("#dados_colaborador").removeClass("d-none").find("dl").html(itens.map(([k, v]) => `<dt>${k}</dt><dd class="mb-0">${escapar(v)}</dd>`).join(""));
    if (sugerir && r.sugestao && r.sugestao.inicial && !val("aquisicao_inicial")) {
        $("#aquisicao_inicial").val(r.sugestao.inicial);
        $("#aquisicao_final").val(r.sugestao.final).data("auto", true);
    }
    desenharPeriodos();
    recalcular();
}

function buscarColaborador() {
    abrirBusca({
        titulo: "Selecionar colaborador",
        endpoint: "/ferias/colaboradores",
        placeholder: "Nome, apelido, função ou código",
        item: itemColaborador,
        aoSelecionar: (r) => mostrarColaborador(r, { sugerir: !codigo }),
    });
}

async function carregarColaborador(cod, { sugerir }) {
    const r = await api_get("/ferias/colaboradores", { codigo: cod, ativo: "todos", limit: 1 }).catch(() => null);
    const c = r && r.data && r.data[0];
    if (c) mostrarColaborador(c, { sugerir });
}

function desenharPeriodos() {
    const $t = $("#lista_periodos");
    if (!estado.periodos.length) {
        $t.html('<tr><td colspan="3" class="text-muted small p-3">Nenhum período lançado para este colaborador.</td></tr>');
        return;
    }
    const cores = { T: "success", P: "warning", A: "secondary" };
    $t.html(estado.periodos.map((p) => `
        <tr class="${p.codigo === codigo ? "atual" : ""}">
            <td>
                <div class="text-nowrap">${escapar(periodoTexto(p.aquisicao_inicial, p.aquisicao_final))}${p.dias_atraso > 0 ? ' <span class="badge badge-danger">Vencido</span>' : ""}</div>
                <div class="text-nowrap text-muted small">${p.ferias_inicial ? `Gozo ${escapar(periodoTexto(p.ferias_inicial, p.ferias_final))}` : "Sem gozo lançado"}</div>
            </td>
            <td class="text-right">${p.dias_ferias + p.dias_abono || ""}</td>
            <td><span class="badge badge-${cores[p.situacao] || "secondary"}">${escapar(p.situacao_texto || SITUACOES[p.situacao] || "Aberto")}</span>${p.codigo === codigo ? ' <small class="text-muted">(este)</small>' : ""}</td>
        </tr>`).join(""));
}

// ---------- cálculos da tela ----------
function marcar(id, mensagem) {
    const $c = $(`#${id}`);
    $c.toggleClass("is-invalid", !!mensagem).siblings(".invalid-feedback").remove();
    if (mensagem) $c.after(`<div class="invalid-feedback">${escapar(mensagem)}</div>`);
}

function recalcular() {
    const inicio = val("aquisicao_inicial");
    if (inicio && (!val("aquisicao_final") || $("#aquisicao_final").data("auto"))) $("#aquisicao_final").val(fimAquisitivo(inicio)).data("auto", true);
    $("#data_limite").val(dataLimite(inicio));

    const fi = val("ferias_inicial");
    const ff = val("ferias_final");
    const ai = val("abono_inicial");
    const af = val("abono_final");
    const dGozo = diasEntre(fi, ff);
    const dAbono = diasEntre(ai, af);
    $("#dias_ferias").text(fi && ff ? (ff < fi ? "fim antes do início" : dias(dGozo)) : "—");
    $("#dias_abono").text(ai && af ? (af < ai ? "fim antes do início" : dias(dAbono)) : "—");
    marcar("ferias_inicial", fi && INICIO_PROIBIDO.has(utc(fi).getUTCDay()) ? `Não pode começar numa ${DIAS_SEMANA[utc(fi).getUTCDay()]} (de quinta a domingo).` : "");
    marcar("ferias_final", fi && ff && ff < fi ? "O fim é antes do início." : dGozo > DIAS_FERIAS ? `${dGozo} dias: o máximo é ${DIAS_FERIAS}.` : "");
    marcar("abono_final", ai && af && af < ai ? "O fim é antes do início." : "");

    const outros = estado.periodos.filter((p) => p.aquisicao_inicial === inicio && p.codigo !== codigo).reduce((t, p) => t + p.dias_ferias + p.dias_abono, 0);
    const este = dGozo + dAbono;
    const usados = outros + este;
    $("#resumo_outros").text(dias(outros));
    $("#resumo_este").text(dias(este)).toggleClass("text-danger", usados > DIAS_FERIAS);
    $("#resumo_restam").text(usados > DIAS_FERIAS ? `${usados - DIAS_FERIAS} a mais` : dias(DIAS_FERIAS - usados)).toggleClass("text-danger", usados > DIAS_FERIAS);
    $("#resumo_situacao").text(SITUACOES[situacao(usados)]);

    // Próximo período: só quando este fica completo e o seguinte ainda não existe
    const proximo = inicio ? somarMeses(inicio, 12) : "";
    const jaExiste = estado.periodos.some((p) => p.aquisicao_inicial === proximo);
    const mostrar = !!inicio && usados >= DIAS_FERIAS && !jaExiste;
    $("#grupo_proximo").toggleClass("d-none", !mostrar);
    if (mostrar) $("#texto_proximo").text(periodoTexto(proximo, fimAquisitivo(proximo)));
    else $("#proximo_periodo").prop("checked", false);
}

// ---------- gravação ----------
function corpo() {
    return {
        colaborador: val("colaborador"), aquisicao_inicial: val("aquisicao_inicial"), aquisicao_final: val("aquisicao_final"),
        ferias_inicial: val("ferias_inicial"), ferias_final: val("ferias_final"), abono_inicial: val("abono_inicial"), abono_final: val("abono_final"),
        proximo_periodo: $("#proximo_periodo").is(":checked") && !$("#grupo_proximo").hasClass("d-none") ? "S" : "N",
    };
}

async function salvar(outro) {
    const dados = corpo();
    if (!dados.colaborador) { $("#colaborador_texto").addClass("is-invalid"); toastr.warning("Escolha o colaborador."); return; }
    if (!dados.aquisicao_inicial) { marcar("aquisicao_inicial", "Informe o início do período aquisitivo."); $("#aquisicao_inicial").trigger("focus"); return; }
    const r = await api_requisicao(codigo ? "PUT" : "POST", codigo ? `/ferias/${codigo}` : "/ferias/", dados);
    if (!r.ok) { avisarRecusa(r, "As férias não foram gravadas"); return; }
    try { sessionStorage.setItem("ferias_aviso", r.dados.message); } catch (e) { /* sem armazenamento */ }
    location.href = outro ? `${base()}/financial/vacations/create` : `${base()}/financial/vacations`;
}

async function carregarLancamento() {
    const r = await api_requisicao("GET", `/ferias/${codigo}`);
    if (!r.ok) { avisarRecusa(r, "Não foi possível abrir o lançamento"); return; }
    const f = r.dados;
    ["aquisicao_inicial", "aquisicao_final", "ferias_inicial", "ferias_final", "abono_inicial", "abono_final"].forEach((c) => $(`#${c}`).val(f[c] || ""));
    $("#aquisicao_final").data("auto", f.aquisicao_final === fimAquisitivo(f.aquisicao_inicial));
    $("#btnAviso").toggleClass("d-none", !f.ferias_inicial);
    await carregarColaborador(f.colaborador, { sugerir: false });
    if (!estado.colaborador) {
        mostrarColaborador({ codigo: f.colaborador, nome: f.colaborador_nome, funcao: f.funcao, departamento: f.departamento, contratacao: f.contratacao, periodos: f.periodos }, { sugerir: false });
    }
}

$(async function () {
    try {
        const aviso = sessionStorage.getItem("ferias_aviso");
        if (aviso) { sessionStorage.removeItem("ferias_aviso"); toastr.success(aviso); }
    } catch (e) { /* sem armazenamento */ }

    $("#btnBuscarColaborador, #colaborador_texto").on("click", buscarColaborador);
    $(document).on("keydown", (e) => { if (e.key === "F2") { e.preventDefault(); buscarColaborador(); } });
    $("#aquisicao_final").on("input change", function () { $(this).data("auto", false); });
    $("#aquisicao_inicial").on("change", () => { $("#aquisicao_final").data("auto", true); marcar("aquisicao_inicial", ""); });
    $form.on("change input", "input[type=date]", recalcular);
    $("#btnSalvar").on("click", () => salvar(false));
    $("#btnSalvarNovo").on("click", () => salvar(true));
    $("#btnExcluir").on("click", async function (e) {
        e.preventDefault();
        if ($(this).is("[data-sem-permissao]")) return;
        if (await excluir([codigo], `o lançamento ${codigo}`)) location.href = `${base()}/financial/vacations`;
    });

    if (codigo) await carregarLancamento();
    else if (Number($form.data("colaborador"))) await carregarColaborador(Number($form.data("colaborador")), { sugerir: true });
    recalcular();
    if (!codigo && !estado.colaborador) buscarColaborador();
});
