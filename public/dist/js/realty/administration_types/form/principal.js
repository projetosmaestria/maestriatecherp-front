import { api_get } from "../../../helpers/api/get.js";
import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";

/*
 * Cadastro de tipo de administração (criar, editar e visualizar), como u_cadastroTipoAdmin.pas do desktop:
 *   - empresa (só as liberadas ao usuário; o cadastro novo já vem com a empresa do login) e tipo obrigatórios;
 *     o tipo não muda depois de gravado e cada empresa tem um de cada;
 *   - "Contabilizar o recebimento" só com "Gerar contas a receber"; o repasse só no tipo Administrada e as duas
 *     contabilizações do repasse só com o repasse marcado (o que fica desligado é desmarcado e gravado como N).
 * A API confere tudo de novo (422 com a lista dos problemas).
 */

const TIPOS = { P: "Própria", A: "Administrada" };
const OPCOES = ["aluguel_gerar_receber", "aluguel_contabilizar_recebimento", "repasse_gerar", "repasse_contabilizar_pagamento", "taxa_contabilizar_repasse"];

let alterado = false;
let empresas = [];
let codigoAtual = null;

const urlBase = () => window.base_url || "";
const dataBr = (iso) => (iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10).split("-").reverse().join("/") : "—");
const marcado = (id) => $("#" + id).is(":checked");

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/** Liga/desliga as opções que dependem de outra; a desligada fica desmarcada, como o desktop grava. */
function aplicarDependencias() {
    const ligar = (id, ativo) => {
        $("#" + id).prop("disabled", !ativo);
        if (!ativo) $("#" + id).prop("checked", false);
    };
    const administrada = $("#tipo").val() === "A";
    ligar("aluguel_contabilizar_recebimento", marcado("aluguel_gerar_receber"));
    ligar("repasse_gerar", administrada);
    ligar("repasse_contabilizar_pagamento", administrada && marcado("repasse_gerar"));
    ligar("taxa_contabilizar_repasse", administrada && marcado("repasse_gerar"));
    $("#aviso_propria").toggleClass("d-none", administrada);
}

/** Tipo que a empresa escolhida já tem (outro registro), ou null. */
function tipoRepetido() {
    const empresa = empresas.find((e) => String(e.filial) === String($("#filial").val()));
    const tipo = $("#tipo").val();
    const codigo = empresa && empresa.tipos ? empresa.tipos[tipo] : null;
    return codigo && String(codigo) !== String(codigoAtual) ? { codigo, tipo, empresa } : null;
}

function avisarRepetido() {
    const r = tipoRepetido();
    const $alerta = $("#alerta_tipo_repetido");
    if (!r) {
        $alerta.addClass("d-none").empty();
        return;
    }
    $alerta.removeClass("d-none").html(
        `A empresa ${escapar(r.empresa.filial)} - ${escapar(r.empresa.nome)} já tem o tipo ${TIPOS[r.tipo]} ` +
        `(<a href="${urlBase()}/realty/administration_types/view/${encodeURIComponent(r.codigo)}">código ${escapar(r.codigo)}</a>).`
    );
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const pendentes = [];
    if (!$("#filial").val()) {
        pendentes.push({ campo: "#filial", texto: "Empresa" });
    }
    if (!TIPOS[$("#tipo").val()]) {
        pendentes.push({ campo: "#tipo", texto: "Tipo" });
    }
    const repetido = tipoRepetido();
    if (repetido) {
        pendentes.push({ campo: "#filial", texto: `A empresa escolhida já tem o tipo ${TIPOS[repetido.tipo]}` });
    }
    if (!pendentes.length) return true;

    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].campo).trigger("focus"));
    return false;
}

async function salvar(modo) {
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = { filial: Number($("#filial").val()), tipo: $("#tipo").val() };
    OPCOES.forEach((c) => (dados[c] = marcado(c) ? "S" : "N"));
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/tipo_administracao/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/tipo_administracao/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar o tipo de administração");
        return;
    }

    alterado = false;
    toastr["success"](modo === "edit" ? "Tipo de administração atualizado." : "Tipo de administração cadastrado.", "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/realty/administration_types"), 600);
}

/** Empresas liberadas ao usuário, com os tipos que cada uma já tem; devolve a empresa sugerida para o cadastro novo. */
async function carregarEmpresas() {
    const resposta = await api_get("/tipo_administracao/empresas").catch(() => null);
    empresas = resposta && Array.isArray(resposta.empresas) ? resposta.empresas : [];
    const $select = $("#filial").empty().append(new Option(empresas.length ? "Escolha a empresa" : "Nenhuma empresa liberada para você", ""));
    empresas.forEach((e) => $select.append(new Option(`${e.filial} - ${e.nome}`, e.filial)));
    return resposta && resposta.padrao ? resposta.padrao : null;
}

async function carregar() {
    const t = await api_get_id("/tipo_administracao/", $("#id").val());
    if (!t || typeof t !== "object" || !t.tipo) {
        Swal.fire({ icon: "error", title: "Tipo de administração não encontrado" }).then(() => (location.href = urlBase() + "/realty/administration_types"));
        return false;
    }
    codigoAtual = t.codigo;
    // Empresa do registro fora da lista (inativada depois): continua visível para não perder o valor
    if (!$(`#filial option[value="${Number(t.filial)}"]`).length) {
        $("#filial").append(new Option(`${t.filial}${t.empresa_nome ? " - " + t.empresa_nome : ""}`, t.filial));
    }
    $("#filial").val(String(t.filial));
    $("#tipo").val(t.tipo);
    OPCOES.forEach((c) => $("#" + c).prop("checked", t[c] === "S"));
    $("#data_cadastro").text(dataBr(t.data_cadastro));
    $("#data_alteracao").text(dataBr(t.data_alteracao));
    const qtd = Number(t.qtd_imoveis) || 0;
    $("#qtd_imoveis").text(qtd ? `${qtd.toLocaleString("pt-BR")} imóvel(is)` : "Nenhum imóvel");
    return true;
}

export function iniciarFormulario(modo) {
    $(async function () {
        const padrao = await carregarEmpresas();
        if (modo === "create") {
            if (padrao) $("#filial").val(String(padrao));
        } else {
            iniciarHistorico({ tabela: "box_tipoadmin", registroId: $("#id").val() });
            if (!(await carregar())) return;
        }
        if (modo === "view") {
            $("#aviso_propria").toggleClass("d-none", $("#tipo").val() === "A");
            return;
        }

        aplicarDependencias();
        avisarRepetido();
        $("#tipo, #aluguel_gerar_receber, #repasse_gerar").on("change", aplicarDependencias);
        $("#tipo, #filial").on("change", avisarRepetido);

        $("#form-tipo-administracao").on("input change", () => (alterado = true));
        $("#btn_salvar").on("click", () => salvar(modo));
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        $("#filial").trigger("focus");
    });
}
