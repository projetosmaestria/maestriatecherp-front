import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";

/*
 * Cadastro de variável de DRE (criar, editar e visualizar). A variável calculada pelo sistema (como o CMV) não
 * troca o identificador nem a origem; a API confere de novo (422 com a lista dos problemas).
 */

let alterado = false;
let salvando = false;
let calculaveis = ["cmv", "faturamento", "frete"];
// Catálogo da API (GET /dre_variavel/calculaveis): { identificador, nome, como_calcula, usada_por }
let catalogo = [];
let travada = false;

const urlBase = () => window.base_url || "";
const voltar = () => (location.href = urlBase() + "/financial/dre_variables");
const dataBr = (iso) => (/^\d{4}-\d{2}-\d{2}/.test(iso || "") ? String(iso).slice(0, 10).split("-").reverse().join("/") : "—");
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

async function carregarCatalogo() {
    const r = await api_requisicao("GET", "/dre_variavel/calculaveis").catch(() => null);
    const lista = r && r.ok ? (Array.isArray(r.dados) ? r.dados : Array.isArray(r.data) ? r.data : null) : null;
    if (lista) {
        catalogo = lista;
        calculaveis = lista.map((c) => c.identificador);
    } else {
        catalogo = calculaveis.map((identificador) => ({ identificador, nome: identificador, como_calcula: "", usada_por: null }));
    }
    montarLista();
}

/** Lista das calculadas: a que já tem variável (de outro registro) fica indisponível, com o nome de quem usa. */
function montarLista() {
    const atual = $("#identificador").val().trim().toLowerCase();
    const codigo = String($("#id").val() || "");
    const $s = $("#identificador_calculado").empty().append('<option value="">Escolha a variável...</option>');
    catalogo.forEach((c) => {
        const outra = c.usada_por && String(c.usada_por.codigo) !== codigo;
        const texto = outra ? `${c.nome} (${c.identificador}) — já cadastrada: ${c.usada_por.nome}` : `${c.nome} (${c.identificador})`;
        $("<option>").val(c.identificador).text(texto).prop("disabled", !!outra).appendTo($s);
    });
    $s.val(calculaveis.includes(atual) ? atual : "");
}

function explicarOrigem() {
    const calculada = $("#origem").val() === "C";
    // Calculada pelo sistema: o identificador vira a lista do que o sistema sabe calcular
    const lista = calculada && !travada;
    $("#identificador_calculado").toggleClass("d-none", !lista);
    $("#grupo_identificador").toggleClass("d-none", lista);
    $("#ajuda_identificador").toggleClass("d-none", lista);
    if (lista) $("#identificador_calculado").val(calculaveis.includes($("#identificador").val().trim().toLowerCase()) ? $("#identificador").val().trim().toLowerCase() : "");
    const escolhida = catalogo.find((c) => c.identificador === $("#identificador").val().trim().toLowerCase());
    $("#ajuda_origem").text(calculada
        ? (escolhida && escolhida.como_calcula
            ? `Calculada: ${escolhida.como_calcula}`
            : `Calculada: o DRE Gerencial calcula o valor sozinho. Escolha no identificador uma das variáveis que o sistema calcula (${catalogo.map((c) => c.nome).join(", ") || calculaveis.join(", ")}).`)
        : "Digitada: o valor é informado no DRE Gerencial, por mês e empresa, e fica gravado para o DRE e a exportação repetirem o número.");
}

function escolherCalculada() {
    const id = $("#identificador_calculado").val();
    $("#identificador").val(id || "");
    const c = catalogo.find((x) => x.identificador === id);
    // Só preenche o que está vazio (o usuário pode dar outro nome)
    if (c && !$("#nome").val().trim()) $("#nome").val(c.nome);
    explicarOrigem();
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const faltando = [];
    const identificador = $("#identificador").val().trim().toLowerCase();
    if (!$("#nome").val().trim()) {
        $("#nome").addClass("is-invalid");
        faltando.push("Nome da variável");
    }
    if (!identificador) {
        $("#identificador").addClass("is-invalid");
        faltando.push("Identificador");
    } else if (!/^[a-z][a-z0-9_]{0,49}$/.test(identificador)) {
        $("#identificador").addClass("is-invalid");
        faltando.push("Identificador: comece com letra e use só letras sem acento, números e sublinhado");
    }
    if ($("#origem").val() === "C" && !calculaveis.includes(identificador)) {
        $(travada ? "#origem" : "#identificador_calculado").addClass("is-invalid");
        faltando.push("Identificador: escolha uma das variáveis calculadas pelo sistema");
    }
    // Calculada: o campo visível é a lista
    if ($("#origem").val() === "C" && !travada && $("#identificador").hasClass("is-invalid")) {
        $("#identificador").removeClass("is-invalid");
        $("#identificador_calculado").addClass("is-invalid");
    }
    if (!faltando.length) return true;
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${faltando.map((f) => `<li>${escapar(f)}</li>`).join("")}</ul>` })
        .then(() => $(".is-invalid:visible").first().trigger("focus"));
    return false;
}

async function salvar(modo) {
    if (salvando || !validar()) return;
    salvando = true;
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    // Textos como o usuário digitou; o identificador é um código (minúsculas)
    const dados = {
        nome: $("#nome").val().trim(),
        identificador: $("#identificador").val().trim().toLowerCase(),
        origem: $("#origem").val(),
        descricao: $("#descricao").val().trim(),
        ativo: $("#ativo").is(":checked") ? "S" : "N",
    };
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/dre_variavel/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/dre_variavel/", dados);
    if (!resultado.ok) {
        salvando = false;
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar a variável");
        return;
    }
    alterado = false;
    toastr["success"](modo === "edit" ? "Variável atualizada." : "Variável cadastrada.", "Sucesso");
    setTimeout(voltar, 600);
}

async function carregar(modo) {
    const v = await api_get_id("/dre_variavel/", $("#id").val());
    if (!v || typeof v !== "object" || !v.nome) {
        Swal.fire({ icon: "error", title: "Variável não encontrada" }).then(voltar);
        return;
    }
    if (Array.isArray(v.calculaveis)) calculaveis = v.calculaveis;
    $("#nome").val(v.nome || "");
    $("#identificador").val(v.identificador || "");
    $("#origem").val(v.origem === "C" ? "C" : "D");
    $("#descricao").val(v.descricao || "");
    $("#ativo").prop("checked", v.ativo !== "N");
    $("#data_cadastro").text(dataBr(v.data_cadastro));
    $("#uso_modelos").html(v.modelos ? `${v.modelos} · <span class="grid-subtitulo">${escapar(v.nomes_modelos)}</span>` : '<span class="grid-subtitulo">Nenhum</span>');
    $("#uso_valores").text(v.valores_digitados ? `${Number(v.valores_digitados).toLocaleString("pt-BR")} valor(es)` : "Nenhum");
    if (v.calculada_pelo_sistema) {
        // Calculada pelo sistema: o identificador e a origem ficam travados (o DRE depende deles)
        travada = true;
        $("#identificador, #origem").prop("disabled", true);
        $("#alerta_identificador").removeClass("d-none").html(`<i class="fas fa-lock mr-1"></i>Calculada pelo sistema: o identificador e a origem não podem ser trocados. ${escapar(v.como_calcula)}`);
    }
    montarLista();
    explicarOrigem();
    if (modo === "view") $("#form-dre-variavel :input").not(".btn, a").prop("disabled", true);
}

export function iniciarFormulario(modo) {
    $(function () {
        $("#origem").on("change", explicarOrigem);
        $("#identificador_calculado").on("change", escolherCalculada);
        explicarOrigem();
        const catalogoPronto = carregarCatalogo().then(explicarOrigem);
        if (modo !== "create") {
            catalogoPronto.then(() => carregar(modo));
            iniciarHistorico({ tabela: "dre_variavel", registroId: $("#id").val() });
        }
        if (modo === "view") return;

        $("#form-dre-variavel").on("input change", () => (alterado = true));
        $("#identificador").on("blur", function () { $(this).val($(this).val().trim().toLowerCase()); });
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-dre-variavel").on("keydown", "input", (e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            salvar(modo);
        });
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        if (modo === "create") $("#nome").trigger("focus");
    });
}
