import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import { buscarCliente } from "../../helpers/buscas/cliente.js";
import { buscarFornecedor } from "../../helpers/buscas/fornecedor.js";

/*
 * Financeiro > Utilitários > Emissão de recibo (Recibo.pas do desktop): recibo avulso. Quem paga e quem recebe são
 * preenchidos a partir da empresa, de um cliente, de um fornecedor ou de um colaborador (API /recibo_avulso/pessoa) ou
 * digitados; o valor e a data por extenso são montados na hora. O PDF é gerado pelo front (financial/receipt_issue/pdf).
 */

const CAMPOS = ["nome", "documento", "rg_ie", "endereco", "bairro", "cep", "cidade", "uf"];
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function numeroDigitado(texto) {
    const limpo = String(texto ?? "").trim().replace(/[^\d,.-]/g, "");
    if (!limpo) return 0;
    return parseFloat(limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo) || 0;
}
const valorTexto = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function hoje() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
const dataPorExtenso = (iso) => (/^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${Number(iso.slice(8, 10))} de ${MESES[Number(iso.slice(5, 7)) - 1]} de ${iso.slice(0, 4)}` : "");

let empresas = [];
let alterado = false;

function preencherPessoa(p, dados) {
    CAMPOS.forEach((c) => $(`#${p}_${c}`).val(dados ? dados[c] || "" : "").removeClass("is-invalid"));
}
const lerPessoa = (p) => Object.fromEntries(CAMPOS.map((c) => [c, String($(`#${p}_${c}`).val() || "").trim()]));

async function carregarPessoa(p, origem, codigo) {
    const r = await api_requisicao("GET", `/recibo_avulso/pessoa?origem=${origem}&codigo=${encodeURIComponent(codigo)}`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível buscar os dados");
    preencherPessoa(p, r.dados);
    alterado = true;
    if (r.dados.cobranca) toastr["info"]("Usado o endereço de cobrança do cliente.");
}

function escolher(p, origem) {
    const aoSelecionar = (r) => carregarPessoa(p, origem, r.codigo);
    if (origem === "empresa") {
        const e = $("#empresa").val();
        if (!e) return toastr["info"]("Escolha a empresa no quadro Recibo.");
        return carregarPessoa(p, "empresa", e);
    }
    if (origem === "cliente") return buscarCliente({ titulo: "Cliente", params: {}, aoSelecionar });
    if (origem === "fornecedor") return buscarFornecedor({ titulo: "Fornecedor", params: {}, aoSelecionar });
    return abrirBusca({
        titulo: "Colaborador", endpoint: "/colaborador/", params: {}, placeholder: "Nome ou código", ordem: { campo: "nome", ordem: "asc" },
        item: (r) => ({ codigo: r.codigo, titulo: r.nome, subtitulo: r.apelido || "", detalhes: [{ icone: "fa-envelope", texto: r.email }] }),
        aoSelecionar,
    });
}

let temporizador = null;
function atualizarExtenso() {
    clearTimeout(temporizador);
    temporizador = setTimeout(async () => {
        const valor = numeroDigitado($("#valor").val());
        if (!(valor > 0)) return $("#extenso").val("");
        const r = await api_requisicao("GET", `/recibo_avulso/extenso?valor=${valor}`);
        if (r.ok) $("#extenso").val(r.dados.extenso);
    }, 300);
}

function validar() {
    const pendentes = [];
    $(".is-invalid").removeClass("is-invalid");
    const pendente = (sel, texto) => { pendentes.push({ sel, texto }); $(sel).addClass("is-invalid"); };
    if (!(numeroDigitado($("#valor").val()) > 0)) pendente("#valor", "Valor (maior que zero)");
    if (!$("#data").val()) pendente("#data", "Data do recibo");
    if (!$("#referente").val().trim()) pendente("#referente", "Referente a");
    if (!$("#pagador_nome").val().trim()) pendente("#pagador_nome", "Nome de quem paga");
    if (!$("#recebedor_nome").val().trim()) pendente("#recebedor_nome", "Nome de quem recebe");
    if (!pendentes.length) return true;
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>` })
        .then(() => $(pendentes[0].sel).trigger("focus"));
    return false;
}

function gerar() {
    if (!validar()) return;
    const dados = {
        empresa: parseInt($("#empresa").val(), 10) || 0, valor: numeroDigitado($("#valor").val()), extenso: $("#extenso").val().trim(),
        referente: $("#referente").val().trim(), data: $("#data").val().split("-").reverse().join("/"), data_extenso: $("#data_extenso").val().trim(),
        pagador: lerPessoa("pagador"), recebedor: lerPessoa("recebedor"), logo: $("#logo").val(), vias: Number($("#vias").val()), configurado: $("#configurado").is(":checked"),
    };
    $("#dados_pdf").val(JSON.stringify(dados));
    $("#form-pdf").trigger("submit");
    alterado = false;
}

/** A logomarca é do modelo padrão: o recibo configurado traz o próprio texto. */
const mostrarLogo = () => $("#grupo_logo").toggleClass("d-none", $("#configurado").is(":checked"));

/** Empresa com o recibo configurado: a opção aparece marcada; sem ele, vale o modelo padrão. */
async function conferirModelo() {
    const empresa = $("#empresa").val();
    const r = empresa ? await api_requisicao("GET", `/recibo_avulso/modelo?empresa=${encodeURIComponent(empresa)}`) : null;
    if ($("#empresa").val() !== empresa) return; // trocou de empresa enquanto consultava
    const configurado = !!(r && r.ok && r.dados.configurado);
    $("#grupo_configurado").toggleClass("d-none", !configurado);
    $("#configurado").prop("checked", configurado);
    mostrarLogo();
}

async function iniciar() {
    const r = await api_requisicao("GET", "/empresa/?situacao=A&limit=100&offset=0");
    empresas = r.ok && Array.isArray(r.dados && r.dados.data) ? r.dados.data : [];
    $("#empresa").html(`<option value="">Selecione</option>${empresas.map((e) => `<option value="${escapar(e.codigo)}">${escapar(`${e.codigo} - ${e.nome_fantasia || e.razao_social}`)}</option>`).join("")}`);
    if (empresas.length) {
        $("#empresa").val(empresas[0].codigo);
        await Promise.all([carregarPessoa("recebedor", "empresa", empresas[0].codigo), conferirModelo()]);
    }
    $("#data").val(hoje());
    $("#data_extenso").val(dataPorExtenso(hoje()));
    alterado = false;
}

$(function () {
    $(".btn-preencher").on("click", function () { escolher($(this).data("pessoa"), $(this).data("origem")); });
    $("#empresa").on("change", function () { if ($(this).val() && !$("#recebedor_nome").val().trim()) carregarPessoa("recebedor", "empresa", $(this).val()); });
    $("#empresa").on("change", conferirModelo);
    $("#configurado").on("change", mostrarLogo);
    $("#valor").on("input", atualizarExtenso);
    $("#valor").on("blur", function () { if ($(this).val().trim()) $(this).val(valorTexto(numeroDigitado($(this).val()))); });
    $("#data").on("change", function () { $("#data_extenso").val(dataPorExtenso($(this).val())); });
    $("#btnInverter").on("click", () => {
        const pagador = lerPessoa("pagador");
        preencherPessoa("pagador", lerPessoa("recebedor"));
        preencherPessoa("recebedor", pagador);
    });
    $("#btnLimpar").on("click", () => {
        $("#valor, #extenso, #referente").val("");
        preencherPessoa("pagador", null);
        alterado = false;
        $("#valor").trigger("focus");
    });
    $("#btnGerar").on("click", gerar);
    $("#form-recibo").on("input change", () => (alterado = true));
    $(window).on("beforeunload", (e) => { if (!alterado) return undefined; e.preventDefault(); return ""; });
    iniciar();
});
