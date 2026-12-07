import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import { configBuscaContaMovimento, textoContaMovimento } from "../../helpers/buscas/conta_movimento.js";
import {
    configBuscaPlanoFinanceiro, textoPlanoFinanceiro, configBuscaCentroCusto, textoCentroCusto,
    configBuscaProjeto, textoProjeto, configBuscaAtividade, textoAtividade,
} from "../../helpers/buscas/financeiro.js";
import { escapar, moeda, dataBr } from "../../helpers/acoes_registro.js";

/*
 * Novo lançamento em conta ("Movimento de Contas > Novo Lançamento" do desktop, FINANCEIRO/CADMOVCONTAS.pas).
 * Escolhe a conta (com os saldos e como fica depois), crédito ou débito, valor, data (outra data só com a 120.11),
 * competência, plano financeiro (preenche o histórico em branco, como o desktop), centro de custo, projeto/atividade
 * (com o módulo de projetos), histórico e se já entra conciliado (120.06; mês anterior só com a 120.12). A API confere
 * tudo de novo e grava numa transação (POST /lancamento_conta).
 */

const API = "/lancamento_conta";
const urlBase = () => window.base_url || "";
const estado = { conta: null, tipo: "", opcoes: null, feitos: [], alterado: false, planoNome: "" };

const lerValor = (v) => {
    const s = String(v ?? "").trim().replace(/^R\$\s*/, "");
    if (!s) return 0;
    const n = Number(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s);
    return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
};
const valorBr = (n) => (Number(n) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const hojeLocal = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const hoje = () => (estado.opcoes && estado.opcoes.hoje) || hojeLocal();
const pode = (p) => !!(estado.opcoes && estado.opcoes.permissoes && estado.opcoes.permissoes[p]);
const mesAnterior = (data) => String(data).slice(0, 7) < hoje().slice(0, 7);
const urlConciliacao = (id) => `${urlBase()}/financial/conciliations?lancamento=${encodeURIComponent(id)}`;

// ---------------------------------------------------------------- conta e saldos

function mostrarConta() {
    const c = estado.conta;
    $("#conta").val(c ? c.codigo : "");
    $("#conta_texto").val(c ? textoContaMovimento(c) : "").removeClass("is-invalid");
    $("#conta_saldos").prop("hidden", !c);
    if (c) {
        $("#saldo_sistema").text(moeda(c.saldo_sistema)).toggleClass("negativo", c.saldo_sistema < 0);
        $("#saldo_conciliado").text(moeda(c.saldo_conciliado)).toggleClass("negativo", c.saldo_conciliado < 0);
    }
    atualizarSaldoDepois();
}

/** Saldo do sistema depois do lançamento, com o valor e o tipo escolhidos. */
function atualizarSaldoDepois() {
    const c = estado.conta;
    if (!c) return;
    const v = lerValor($("#valor").val());
    const sinal = { C: 1, D: -1 }[estado.tipo] || 0;
    const depois = Number.isFinite(v) && v > 0 ? c.saldo_sistema + sinal * v : c.saldo_sistema;
    $("#saldo_depois").text(moeda(depois)).toggleClass("negativo", depois < 0);
}

// ---------------------------------------------------------------- campos de busca

/** Põe o código no campo oculto e o texto no visível (vazio limpa). */
function definir(id, codigo, texto) {
    $(`#${id}`).val(codigo || "");
    $(`#${id}_texto`).val(codigo ? texto : "").removeClass("is-invalid");
}

const BUSCAS = {
    conta: () => ({
        ...configBuscaContaMovimento({ titulo: "Conta movimento", endpoint: `${API}/contas`, params: {} }),
        aoSelecionar: (r) => { estado.conta = r; estado.alterado = true; mostrarConta(); },
        aoLimpar: () => { estado.conta = null; mostrarConta(); },
    }),
    plano: () => ({
        ...configBuscaPlanoFinanceiro({ titulo: "Plano financeiro (operacional)" }),
        params: { ativo: "S", tipo: "O" },
        aoSelecionar: (r) => { definir("plano", r.codigo, textoPlanoFinanceiro(r)); preencherHistorico(r.nome); estado.alterado = true; },
        aoLimpar: () => definir("plano", ""),
    }),
    centro: () => ({
        ...configBuscaCentroCusto({ titulo: "Centro de custo" }),
        aoSelecionar: (r) => definir("centro", r.codigo, textoCentroCusto(r)),
        aoLimpar: () => definir("centro", ""),
    }),
    projeto: () => ({
        ...configBuscaProjeto({ titulo: "Projeto" }),
        // Trocar o projeto limpa a atividade (que é do projeto anterior)
        aoSelecionar: (r) => { definir("projeto", r.id_projeto, textoProjeto(r)); definir("atividade", ""); },
        aoLimpar: () => { definir("projeto", ""); definir("atividade", ""); },
    }),
    atividade: () => {
        const projeto = $("#projeto").val();
        if (!projeto) {
            Swal.fire({ icon: "info", title: "Escolha o projeto", text: "A atividade é escolhida dentro do projeto." });
            return null;
        }
        return {
            ...configBuscaAtividade(projeto),
            aoSelecionar: (r) => definir("atividade", r.id_atividade, textoAtividade(r)),
            aoLimpar: () => definir("atividade", ""),
        };
    },
};

function abrir(id) {
    const config = BUSCAS[id] && BUSCAS[id]();
    if (config) abrirBusca({ ...config, temValor: () => !!$(`#${id}`).val() });
}

/** Como o edtPlanoExit do desktop: histórico em branco (ou ainda com o nome do plano anterior) recebe o nome do plano. */
function preencherHistorico(nome) {
    const atual = String($("#historico").val() || "").trim();
    if (!atual || atual === estado.planoNome) $("#historico").val(String(nome || "").slice(0, 250));
    estado.planoNome = String(nome || "").slice(0, 250);
}

function escolherHistorico() {
    abrirBusca({
        titulo: "Históricos padrão",
        endpoint: `${API}/historicos`,
        placeholder: "Descrição ou código",
        ordem: { campo: "descricao", ordem: "asc" },
        item: (r) => ({ codigo: r.codigo, titulo: r.descricao, subtitulo: `Cód. ${r.codigo}` }),
        aoSelecionar: (r) => { $("#historico").val(String(r.descricao || "").slice(0, 250)).trigger("input"); },
    });
}

// ---------------------------------------------------------------- tipo, data, competência e conciliado

function definirTipo(tipo) {
    estado.tipo = tipo || "";
    $("#tipo").removeClass("is-invalid").find("[data-tipo]").each(function () {
        const ativo = $(this).data("tipo") === estado.tipo;
        $(this).toggleClass("active", ativo).attr("aria-checked", ativo ? "true" : "false");
    });
    atualizarSaldoDepois();
}

/** A competência acompanha a data (DateEdit1Exit do desktop). */
function competenciaDaData() {
    const d = $("#data").val();
    if (d) $("#competencia").val(d.slice(0, 7));
}

/** Conciliar: só com a 120.06; sem a 120.12 avisa quando a data é de mês anterior. */
function ajustarConciliar() {
    const podeConciliar = pode("conciliar");
    $("#conciliar").prop("disabled", !podeConciliar);
    if (!podeConciliar) {
        $("#conciliar").prop("checked", false);
        $("#ajuda_conciliar").html('<i class="fas fa-lock mr-1"></i>Conciliar pede a permissão 120.06.');
        return;
    }
    const bloqueado = !pode("meses_anteriores") && mesAnterior($("#data").val());
    $("#ajuda_conciliar").html(bloqueado
        ? '<span class="text-danger"><i class="fas fa-exclamation-triangle mr-1"></i>Data de mês anterior: conciliar pede a permissão 120.12.</span>'
        : "Nasce conciliado na data do lançamento e o saldo conciliado da conta muda junto.");
}

// ---------------------------------------------------------------- validação e gravação

function coletar() {
    const comp = String($("#competencia").val() || "");
    return {
        conta: $("#conta").val(),
        tipo: estado.tipo,
        valor: lerValor($("#valor").val()),
        data: $("#data").val(),
        competencia: /^\d{4}-\d{2}$/.test(comp) ? `${comp.slice(5, 7)}/${comp.slice(0, 4)}` : "",
        plano: $("#plano").val(),
        centro: $("#centro").val() || 0,
        projeto: $("#projeto").val() || 0,
        atividade: $("#atividade").val() || 0,
        historico: String($("#historico").val() || "").trim(),
        conciliar: $("#conciliar").is(":checked"),
    };
}

/** Lista os pendentes numa mensagem só (na ordem do desktop), marca os campos e foca o primeiro. */
function validar(d) {
    const pendentes = [];
    const marcar = (seletor, texto) => { pendentes.push({ seletor, texto }); $(seletor).addClass("is-invalid"); };
    $("#form-lancamento .is-invalid").removeClass("is-invalid");
    if (!d.conta) marcar("#conta_texto", "Conta movimento");
    if (!d.tipo) marcar("#tipo", "Crédito (entrada) ou débito (saída)");
    if (!(d.valor > 0)) marcar("#valor", "Valor maior que zero");
    if (!d.data) marcar("#data", "Data do lançamento");
    if (!d.competencia) marcar("#competencia", "Competência");
    if (!d.plano) marcar("#plano_texto", "Plano financeiro");
    if (d.conciliar && !pode("meses_anteriores") && mesAnterior(d.data)) marcar("#data", "Conciliado em mês anterior ao atual pede a permissão 120.12");
    if (!pendentes.length) return true;
    Swal.fire({
        icon: "warning",
        title: "Confira os campos",
        html: `<ul style="text-align:left;margin:0">${pendentes.map((x) => `<li>${escapar(x.texto)}</li>`).join("")}</ul>`,
    }).then(() => {
        const $campo = $(pendentes[0].seletor);
        ($campo.is("input, textarea") ? $campo : $campo.find("button").first()).trigger("focus");
    });
    return false;
}

async function confirmar(d) {
    const c = estado.conta;
    const depois = c.saldo_sistema + (d.tipo === "C" ? d.valor : -d.valor);
    const r = await Swal.fire({
        icon: "question",
        title: "Gravar o lançamento?",
        html: `
            <p class="mb-2"><strong class="${d.tipo === "C" ? "text-success" : "text-danger"}">${d.tipo === "C" ? "Crédito (entrada)" : "Débito (saída)"} de ${moeda(d.valor)}</strong>
                em ${escapar(dataBr(d.data))}${d.conciliar ? ", já conciliado" : ""}</p>
            <p class="mb-2 small">Conta <strong>${escapar(textoContaMovimento(c))}</strong> · competência ${escapar(d.competencia)}</p>
            ${depois < 0 ? `<div class="alert alert-warning small py-2 mb-0"><i class="fas fa-exclamation-triangle mr-1"></i>O saldo do sistema da conta fica negativo (${moeda(depois)}).</div>` : ""}`,
        showCancelButton: true,
        confirmButtonText: "Gravar",
        cancelButtonText: "Voltar",
        confirmButtonColor: "#375265",
    });
    return r.isConfirmed;
}

async function gravar() {
    const d = coletar();
    if (!validar(d) || !(await confirmar(d))) return;
    const $btn = $("#btn_gravar").prop("disabled", true);
    try {
        const r = await api_requisicao("POST", API, d);
        if (!r.ok) {
            await avisarErroApi(r, "Não foi possível gravar o lançamento");
            return;
        }
        const feito = r.dados;
        estado.feitos.unshift(feito);
        desenharFeitos();
        toastr.success(`${feito.tipo === "C" ? "Crédito" : "Débito"} de ${moeda(feito.valor)} na conta ${feito.conta.nome}.`, "Lançamento gerado");
        // Continua na mesma conta, já com os saldos novos (o desktop limpava tudo)
        estado.conta = feito.conta;
        limpar({ manterConta: true });
    } finally {
        $btn.prop("disabled", false);
    }
}

function desenharFeitos() {
    const verConciliacao = $("#form-lancamento").data("ver-conciliacao") === 1;
    $("#card_feitos").prop("hidden", !estado.feitos.length);
    $("#lista_feitos").html(estado.feitos.map((l) => `
        <tr>
            <td>
                <div class="grid-titulo">${escapar(l.conta.codigo)} - ${escapar(l.conta.nome)}</div>
                <div class="grid-subtitulo">Lançamento ${escapar(l.id)} · ${escapar(l.plano.codigo)} - ${escapar(l.plano.nome)}${l.conciliado ? " · conciliado" : ""}</div>
            </td>
            <td>${escapar(l.historico)}</td>
            <td class="text-right grid-numero ${l.tipo === "C" ? "text-success" : "text-danger"}">${l.tipo === "C" ? "" : "−"}${moeda(l.valor)}</td>
            <td class="grid-numero">${escapar(dataBr(l.data))}<div class="grid-subtitulo">Comp. ${escapar(l.competencia)}</div></td>
            <td class="text-right">${verConciliacao ? `<a class="btn btn-sm btn-outline-secondary" href="${escapar(urlConciliacao(l.id))}"><i class="fas fa-university mr-1"></i>Na conciliação</a>` : ""}</td>
        </tr>`).join(""));
}

function limpar({ manterConta = false } = {}) {
    if (!manterConta) estado.conta = null;
    mostrarConta();
    definirTipo("");
    $("#valor, #historico").val("");
    $("#data").val(hoje());
    competenciaDaData();
    ["plano", "centro", "projeto", "atividade"].forEach((id) => definir(id, ""));
    estado.planoNome = "";
    $("#conciliar").prop("checked", false);
    ajustarConciliar();
    $("#form-lancamento .is-invalid").removeClass("is-invalid");
    estado.alterado = false;
}

// ---------------------------------------------------------------- início

async function iniciar() {
    try {
        estado.opcoes = await api_get(`${API}/opcoes`);
    } catch (e) {
        estado.opcoes = null;
    }
    const alterarData = pode("alterar_data");
    $("#data").prop("readonly", !alterarData);
    $("#ajuda_data").prop("hidden", alterarData);
    $("[data-projetos]").prop("hidden", !(estado.opcoes && estado.opcoes.projetos));
    limpar();

    $("#form-lancamento")
        .on("click", "[data-abrir-busca]", function () { abrir($(this).data("abrir-busca")); })
        .on("click", "[data-tipo]", function () { definirTipo($(this).data("tipo")); estado.alterado = true; })
        .on("input change", "input, textarea", function () { $(this).removeClass("is-invalid"); estado.alterado = true; });
    $("#data").on("change", () => { competenciaDaData(); ajustarConciliar(); });
    $("#btn_historico").on("click", escolherHistorico);
    $("#valor")
        .on("input", atualizarSaldoDepois)
        .on("blur", function () {
            const v = lerValor($(this).val());
            if (Number.isFinite(v) && v > 0) $(this).val(valorBr(v));
        });
    $("#btn_gravar").on("click", gravar);
    $("#btn_limpar").on("click", () => limpar());
    window.addEventListener("beforeunload", (e) => {
        if (!estado.alterado || !$("#valor").val()) return;
        e.preventDefault();
        e.returnValue = "";
    });
}

$(iniciar);
