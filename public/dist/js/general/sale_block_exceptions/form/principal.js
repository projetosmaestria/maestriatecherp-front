import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { escapar, base } from "../../../helpers/acoes_registro.js";
import { iniciarAplicacao, coletarAplicacao, prioridadeAtual, problemasAplicacao, mostrarDimensao } from "./aplicacao.js";
import { menuAcoes, ligarAcoes } from "../utils/acoes.js";
import { seloPrioridade, textoEtapas } from "../utils/listagem.js";

/*
 * Exceção de bloqueio de vendas (Nova, Alterar e Ver), como o TCad_RegraLiberaVenda do desktop: descrição e situação,
 * as etapas em que libera o bloqueio, a validade e a faixa de valores e a aplicação (form/aplicacao.js). Nova com
 * ?copiar= parte de outra exceção (o "Copiar..." do desktop).
 */

let alterado = false;
let registro = null;
let meta = null;
const tela = () => $(".tela").first();
const leitura = () => tela().data("modo") === "view";
const marcarAlterado = () => { alterado = true; atualizarPrioridade(); };
const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const lerNumero = (v) => {
    const t = String(v ?? "").trim();
    if (!t) return 0;
    const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
    return Number.isFinite(n) ? n : NaN;
};
const TEXTO_PRIORIDADE = {
    1: "Prioridade 1: específica por produto ou serviço.",
    2: "Prioridade 2: condicional por produto.",
    3: "Prioridade 3: geral.",
};

function atualizarPrioridade() {
    if (!$("#dimensoes .dimensao-regra").length) return;
    const p = prioridadeAtual();
    $("#ajuda_prioridade").html(`${seloPrioridade(p)} ${escapar(TEXTO_PRIORIDADE[p])} A exceção libera a venda que se encaixa em todas as listas; a prioridade é só a cor da listagem, como no desktop.`);
}

/* ---------- etapas e condições ---------- */

function montarEtapas(etapas = {}) {
    $("#etapas").html(meta.etapas.map((e) => `<div class="custom-control custom-switch">
        <input type="checkbox" class="custom-control-input etapa" id="etapa_${e.chave}" data-etapa="${e.chave}" ${etapas[e.chave] === "S" ? "checked" : ""} ${leitura() ? "disabled" : ""}>
        <label class="custom-control-label" for="etapa_${e.chave}">${escapar(e.rotulo)}</label></div>`).join(""));
}
const coletarEtapas = () => Object.fromEntries($(".etapa").toArray().map((el) => [$(el).data("etapa"), el.checked ? "S" : "N"]));

function mostrarCondicoes() {
    $("#campos_data").toggle($("#cond_data").is(":checked"));
    $("#campos_valor").toggle($("#cond_valor").is(":checked"));
}

function preencherCondicoes(c = {}) {
    $("#cond_data").prop("checked", c.data === "S");
    $("#data_inicial").val(c.data_inicial || "");
    $("#data_final").val(c.data_final || "");
    $("#cond_valor").prop("checked", c.valor === "S");
    $("#valor_inicial").val(Number(c.valor_inicial) ? moeda(c.valor_inicial) : "");
    $("#valor_final").val(Number(c.valor_final) ? moeda(c.valor_final) : "");
    mostrarCondicoes();
}

const coletarCondicoes = () => ({
    data: $("#cond_data").is(":checked") ? "S" : "N", data_inicial: $("#data_inicial").val(), data_final: $("#data_final").val(),
    valor: $("#cond_valor").is(":checked") ? "S" : "N", valor_inicial: $("#valor_inicial").val(), valor_final: $("#valor_final").val(),
});

/* ---------- exceção ---------- */

function preencher(d, { copia = false } = {}) {
    $("#descricao").val(copia ? `${d.descricao || ""} (cópia)`.slice(0, 100) : d.descricao || "");
    $("#ativo").val(d.ativo === "N" ? "N" : "S");
    preencherCondicoes(d.condicoes);
    if (copia) return;
    $("#titulo_codigo").text(`nº ${d.codigo}`);
    const etapas = { todas: d.texto_etapas.length === meta.etapas.length, itens: d.texto_etapas };
    $("#selos_excecao").html(`<span class="badge ${d.ativo === "N" ? "badge-warning" : "badge-light border"}">${d.ativo === "N" ? "Inativa" : "Ativa"}</span>
        <span class="badge badge-light border">${escapar(etapas.todas ? "Todas as etapas" : `${d.texto_etapas.length} etapa(s)`)}</span>`);
    $("#selos_excecao .badge:last").attr("title", textoEtapas(etapas));
}

function coletar() {
    return {
        descricao: $("#descricao").val().trim(), ativo: $("#ativo").val(), etapas: coletarEtapas(), condicoes: coletarCondicoes(), aplicacao: coletarAplicacao(),
    };
}

function validar(d) {
    $(".is-invalid").removeClass("is-invalid");
    const p = [];
    if (!d.descricao) p.push(["#descricao", "Informe a descrição."]);
    if (!Object.values(d.etapas).includes("S")) p.push(["#etapas .etapa", "Marque ao menos uma etapa da venda em que a exceção libera o bloqueio."]);
    const c = d.condicoes;
    if (c.data === "S") {
        if (!c.data_inicial && !c.data_final) p.push(["#data_inicial", "Validade: informe a data inicial e/ou a final."]);
        else if (c.data_inicial && c.data_final && c.data_final < c.data_inicial) p.push(["#data_final", "Validade: a data final deve ser igual ou posterior à inicial."]);
    }
    if (c.valor === "S") {
        const vi = lerNumero(c.valor_inicial);
        const vf = lerNumero(c.valor_final);
        if (!Number.isFinite(vi) || !Number.isFinite(vf) || vi < 0 || vf < 0) p.push(["#valor_inicial", "Faixa de valores: informe valores válidos."]);
        else if (!(vi > 0) && !(vf > 0)) p.push(["#valor_inicial", "Faixa de valores: informe o valor inicial e/ou o final."]);
        else if (vi > 0 && vf > 0 && vf < vi) p.push(["#valor_final", "Faixa de valores: o valor final deve ser maior ou igual ao inicial."]);
    }
    problemasAplicacao().forEach((x) => p.push([`#dim_${x.dim}`, x.texto]));
    if (!p.length) return true;
    p.forEach(([alvo]) => $(alvo).first().addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise a exceção", html: `<ul class="text-left mb-0">${p.map(([, t]) => `<li>${escapar(t)}</li>`).join("")}</ul>` }).then(() => {
        const [alvo] = p[0];
        if (alvo.startsWith("#dim_")) mostrarDimensao(alvo.slice(5));
        else { const el = $(alvo).first(); if (el.length) { el[0].scrollIntoView({ behavior: "smooth", block: "center" }); el.trigger("focus"); } }
    });
    return false;
}

async function salvar(modo) {
    const d = coletar();
    if (!validar(d)) return;
    const $b = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');
    const r = modo === "edit" ? await api_requisicao("PUT", `/excecao_bloqueio/${tela().data("id")}`, d) : await api_requisicao("POST", "/excecao_bloqueio/", d);
    $b.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (!r.ok) {
        // Equivalente a outra exceção ativa: mostra qual e oferece abri-la em outra aba
        if (r.status === 409 && r.dados && r.dados.conflito) {
            const ok = await Swal.fire({
                icon: "warning", title: "Já existe uma exceção equivalente", text: r.mensagem || r.dados.message,
                showCancelButton: true, confirmButtonText: "Ver a outra exceção", cancelButtonText: "Voltar e ajustar", confirmButtonColor: "#375265",
            });
            if (ok.isConfirmed) window.open(`${base()}/general/sale_block_exceptions/view/${r.dados.conflito}`, "_blank");
            return;
        }
        return avisarErroApi(r, "Não foi possível gravar a exceção");
    }
    alterado = false;
    toastr["success"](r.dados.message, "Sucesso");
    setTimeout(() => (location.href = `${base()}/general/sale_block_exceptions/view/${r.dados.codigo}`), 700);
}

/** "Copiar de outra exceção" (o "Copiar..." do desktop): escolhe a exceção e reabre a nova a partir dela. */
function copiarDeOutra() {
    abrirBusca({
        titulo: "Copiar de outra exceção", endpoint: "/excecao_bloqueio/", params: () => ({ situacao: "" }), placeholder: "Descrição ou código",
        item: (r) => ({ codigo: r.codigo, titulo: r.descricao || "(sem descrição)", subtitulo: `${textoEtapas(r.etapas)} · clientes: ${r.clientes.texto}${r.ativo === "N" ? " · inativa" : ""}` }),
        aoSelecionar: async (r) => {
            if (alterado) {
                const ok = await Swal.fire({ icon: "question", title: "Copiar de outra exceção", text: "O que você já preencheu será substituído. Continuar?", showCancelButton: true, confirmButtonText: "Copiar", cancelButtonText: "Voltar", confirmButtonColor: "#375265" });
                if (!ok.isConfirmed) return;
            }
            alterado = false;
            location.href = `${base()}/general/sale_block_exceptions/create?copiar=${r.codigo}`;
        },
    });
}

export function iniciarFormulario(modo) {
    $(async function () {
        meta = await api_get("/excecao_bloqueio/filtros").catch(() => null);
        if (!meta || !meta.dimensoes) {
            await Swal.fire({ icon: "error", title: "Não foi possível abrir a exceção", text: "Verifique a conexão e tente de novo." });
            location.href = `${base()}/general/sale_block_exceptions`;
            return;
        }
        let dados = null;
        if (modo !== "create") {
            const r = await api_requisicao("GET", `/excecao_bloqueio/${tela().data("id")}`);
            if (!r.ok || !r.dados) {
                await avisarErroApi(r.status ? r : { status: 404, mensagem: "Exceção de bloqueio não encontrada." }, "Exceção não disponível");
                location.href = `${base()}/general/sale_block_exceptions`;
                return;
            }
            registro = r.dados;
            dados = registro;
            preencher(registro);
            iniciarHistorico({ tabela: "regras_liberacao", registroId: registro.historico_id });
        } else {
            const copiar = Number(tela().data("copiar")) || 0;
            const origem = copiar ? await api_requisicao("GET", `/excecao_bloqueio/${copiar}`) : null;
            if (origem && origem.ok) {
                dados = origem.dados;
                preencher(dados, { copia: true });
                toastr["info"](`Copiado da exceção ${dados.codigo}. Ajuste as listas, as condições ou as etapas: duas exceções ativas não podem ser equivalentes.`);
            } else {
                preencherCondicoes({});
            }
        }
        // Nova sem cópia: todas as etapas marcadas (o mais comum nos clientes)
        montarEtapas(dados ? dados.etapas : Object.fromEntries(meta.etapas.map((e) => [e.chave, "S"])));
        await iniciarAplicacao({ meta, aplicacao: dados ? dados.aplicacao : {}, modo, aoAlterar: marcarAlterado });
        atualizarPrioridade();
        if (window.iniciarSegmentos) window.iniciarSegmentos(document.querySelector("#form-cadastro"));

        if (modo === "view") {
            $("#menu_excecao").html(menuAcoes(registro));
            ligarAcoes({ registro: () => registro, aoConcluir: (e) => { location.href = e && e.excluido ? `${base()}/general/sale_block_exceptions` : location.href; } });
            return;
        }
        $("#cond_data, #cond_valor").on("change", mostrarCondicoes);
        $("#btn_todas_etapas").on("click", () => { $(".etapa").prop("checked", true); marcarAlterado(); });
        $("#valor_inicial, #valor_final").on("blur", function () {
            const v = lerNumero($(this).val());
            if (String($(this).val()).trim() && Number.isFinite(v)) $(this).val(moeda(v));
        });
        $("#btn_copiar").on("click", copiarDeOutra);
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("input change", "input, select, textarea", marcarAlterado);
        window.addEventListener("beforeunload", (e) => { if (!alterado) return; e.preventDefault(); e.returnValue = ""; });
        alterado = modo === "create" && Number(tela().data("copiar")) > 0;
        $("#descricao").trigger("focus");
    });
}
