import { escapar } from "../../helpers/acoes_registro.js";

/*
 * Contábil e Escrita > Livro fiscal > Termos de abertura/encerramento (RelTermo.pas do desktop; permissão 067.01).
 * GET /contabil_livro_fiscal/termo monta o termo (HTML) com o modelo escolhido, o padrão da empresa, o texto do desktop ou
 * o texto padrão; a prévia mostra esse HTML e "Gerar PDF" abre accounting/fiscal_book_term/pdf em outra aba.
 */

const CHAVE = "contabil_livro_fiscal_termo";
const ORIGENS = {
    web: "Texto do modelo de documento escolhido.",
    desktop: "Texto configurado no SAX desktop (Configurar termo). Para mudar, crie um modelo de documento do tipo \"Termo de abertura/encerramento do livro fiscal\".",
    padrao: "Texto padrão do Maestria ERP. Para mudar, crie um modelo de documento do tipo \"Termo de abertura/encerramento do livro fiscal\".",
};
let opcoes = { empresas: [], hoje: "" };
let espera = null;
let pedido = 0;

function ler() {
    return {
        filial: $("#termo_filial").val() || "",
        livro: $("#termo_livro").val() || "",
        tipo: $("#termo_tipo").val() || "",
        numero: String($("#termo_numero").val() || "").trim(),
        folhas: String($("#termo_folhas").val() || "").trim(),
        data: $("#termo_data").val() || "",
        modelo: String($("#termo_modelo").val() || "").trim(),
        documento: $("#termo_documento").val() || "",
    };
}

/** Campos pendentes: [mensagem, id do campo]. */
function pendencias(v) {
    const lista = [];
    if (!v.filial) lista.push(["Escolha a empresa.", "termo_filial"]);
    if (!/^\d{1,6}$/.test(v.numero) || Number(v.numero) < 1) lista.push(["Informe o número do livro (de 1 a 999999).", "termo_numero"]);
    if (!/^\d{1,5}$/.test(v.folhas) || Number(v.folhas) < 1) lista.push(["Informe a quantidade de folhas (de 1 a 99999).", "termo_folhas"]);
    if (v.modelo.length > 20) lista.push(["O modelo do livro pode ter até 20 caracteres.", "termo_modelo"]);
    return lista;
}

function parametros(v) {
    const p = { filial: v.filial, livro: v.livro, tipo: v.tipo, numero: v.numero, folhas: v.folhas };
    if (v.data) p.data = v.data;
    if (v.modelo) p.modelo = v.modelo;
    if (v.documento) p.documento = v.documento;
    return new URLSearchParams(p);
}

function alerta(texto) {
    $("#alerta_termo").toggleClass("d-none", !texto).html(texto || "");
}

function salvar() {
    sessionStorage.setItem(CHAVE, JSON.stringify(ler()));
}

async function previa() {
    salvar();
    const v = ler();
    const faltando = pendencias(v);
    if (faltando.length) {
        alerta(`<strong>Para ver a prévia:</strong> ${faltando.map(([m]) => escapar(m)).join(" ")}`);
        $("#previa_termo").attr("srcdoc", "");
        return;
    }
    const meu = ++pedido;
    const resposta = await fetch(`${api_url}/contabil_livro_fiscal/termo?${parametros(v)}`, { headers }).catch(() => null);
    const corpo = resposta ? await resposta.json().catch(() => null) : null;
    if (meu !== pedido) return;
    if (!resposta || !resposta.ok || !corpo) {
        const erros = corpo && Array.isArray(corpo.erros) ? corpo.erros : [];
        const texto = erros.length ? erros.join(" ") : (corpo && corpo.message) || "Não foi possível montar o termo agora. Tente novamente.";
        alerta(resposta && resposta.status === 403 ? texto : escapar(texto));
        $("#previa_termo").attr("srcdoc", "");
        return;
    }
    alerta("");
    $("#previa_termo").attr("srcdoc", corpo.html);
    $("#termo_origem").text(ORIGENS[corpo.origem] || "");
}

function previaComEspera() {
    clearTimeout(espera);
    espera = setTimeout(previa, 500);
}

/** Modelos do termo liberados na empresa; o padrão da empresa vem marcado. */
async function carregarModelos(manter = "") {
    const filial = $("#termo_filial").val();
    let lista = [];
    if (filial) {
        const resposta = await fetch(`${api_url}/contabil_livro_fiscal/termo/modelos?filial=${encodeURIComponent(filial)}`, { headers }).catch(() => null);
        const corpo = resposta ? await resposta.json().catch(() => null) : null;
        lista = resposta && resposta.ok && corpo ? corpo.data : [];
    }
    const padrao = lista.find((m) => m.padrao);
    $("#termo_documento").html(lista.length
        ? lista.map((m) => `<option value="${escapar(m.codigo)}">${escapar(m.descricao)}${m.padrao ? " (padrão)" : ""}</option>`).join("")
        : '<option value="">Texto padrão (nenhum modelo cadastrado)</option>');
    if (manter && $(`#termo_documento option[value="${manter}"]`).length) $("#termo_documento").val(manter);
    else if (padrao) $("#termo_documento").val(String(padrao.codigo));
}

async function gerar() {
    const v = ler();
    const faltando = pendencias(v);
    if (faltando.length) {
        await Swal.fire({ icon: "warning", title: "Revise os dados do termo", html: `<ul class="text-left mb-0">${faltando.map(([m]) => `<li>${escapar(m)}</li>`).join("")}</ul>` });
        $(`#${faltando[0][1]}`).trigger("focus");
        return;
    }
    window.open(`${window.base_url}/accounting/fiscal_book_term/pdf?${parametros(v)}`, "_blank");
}

$(async function () {
    const resposta = await fetch(`${api_url}/contabil_livro_fiscal/opcoes`, { headers }).catch(() => null);
    const corpo = resposta ? await resposta.json().catch(() => null) : null;
    if (!resposta || !resposta.ok || !corpo) {
        const texto = (corpo && corpo.message) || "Não foi possível carregar as empresas. Recarregue a página.";
        alerta(resposta && resposta.status === 403 ? texto : escapar(texto));
        return;
    }
    opcoes = corpo;
    $("#termo_filial").html(`<option value="">Selecione</option>${(opcoes.empresas || []).map((e) => `<option value="${escapar(e.valor)}">${escapar(e.texto)}</option>`).join("")}`);
    $("#termo_filial").val(opcoes.filial_inicial ? String(opcoes.filial_inicial) : "");
    $("#termo_data").val(opcoes.hoje || "");

    let salvo = null;
    try {
        salvo = JSON.parse(sessionStorage.getItem(CHAVE) || "null");
    } catch (e) {
        salvo = null;
    }
    if (salvo) {
        if (salvo.filial && $(`#termo_filial option[value="${salvo.filial}"]`).length) $("#termo_filial").val(salvo.filial);
        if (["E", "S"].includes(salvo.livro)) $("#termo_livro").val(salvo.livro);
        if (["A", "E"].includes(salvo.tipo)) $("#termo_tipo").val(salvo.tipo);
        $("#termo_numero").val(salvo.numero || "");
        $("#termo_folhas").val(salvo.folhas || "");
        $("#termo_modelo").val(salvo.modelo || "");
    }
    await carregarModelos(salvo ? salvo.documento : "");

    $("#termo_filial").on("change", async () => {
        await carregarModelos();
        previa();
    });
    $("#termo_livro, #termo_tipo, #termo_data, #termo_documento").on("change", previa);
    $("#termo_numero, #termo_folhas, #termo_modelo").on("input", previaComEspera);
    $("#btn_gerar").on("click", gerar);
    $("#btn_voltar").on("click", (e) => {
        if (document.referrer && new URL(document.referrer).origin === location.origin) {
            e.preventDefault();
            history.back();
        }
    });
    previa();
});
