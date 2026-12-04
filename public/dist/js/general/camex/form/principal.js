import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";

/*
 * Cadastro de item da tabela Camex (criar, editar e visualizar). A API valida o NCM (8 dígitos e cadastrado em
 * Classificações fiscais), EX, alíquota e a repetição de NCM + EX + descrição (422 com a lista dos problemas).
 */

let alterado = false;

const urlBase = () => window.base_url || "";
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const digitos = (t) => String(t || "").replace(/\D/g, "");
const ultimoTrecho = (t) => String(t || "").split(";").map((s) => s.replace(/^[-–\s]+/, "").trim()).filter(Boolean).pop() || "";
const AJUDA_NCM = "Os 8 dígitos do NCM, que precisa estar cadastrado em Classificações fiscais.";

// 30049069 -> 3004.90.69 enquanto digita
function formatarNcm(valor) {
    const d = digitos(valor).slice(0, 8);
    if (d.length <= 4) return d;
    if (d.length <= 6) return `${d.slice(0, 4)}.${d.slice(4)}`;
    return `${d.slice(0, 4)}.${d.slice(4, 6)}.${d.slice(6)}`;
}

const formatarAliquota = (v) => (v === null || v === undefined || v === ""
    ? ""
    : Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false }));

function mostrarDescricaoNcm(texto) {
    $("#ncm_descricao").text(texto ? `NCM: ${texto}` : AJUDA_NCM);
}

function preencher(c) {
    $("#ncm").val(c.ncm || "");
    $("#ex").val(Number(c.ex) || 0);
    $("#aliquota").val(formatarAliquota(c.aliquota));
    $("#descricao").val(c.descricao || "");
    mostrarDescricaoNcm(c.ncm_descricao);
    $("#selo_origem").html(c.tipo === "M"
        ? '<span class="badge badge-info" title="Incluído pela tela">Manual</span>'
        : '<span class="badge badge-light border" title="Carregado pela atualização da tabela no SAX desktop">Script do Maestria ERP</span>');
    const produtos = Number(c.produtos) || 0;
    const importados = Number(c.importados) || 0;
    $("#uso_camex").text(produtos
        ? `${produtos.toLocaleString("pt-BR")} produto(s), ${importados.toLocaleString("pt-BR")} importado(s)`
        : "Nenhum produto com este NCM");
}

// Validação local: lista todos os pendentes numa única mensagem e foca o primeiro
function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const pendentes = [];
    const ncm = digitos($("#ncm").val());
    if (ncm.length !== 8) pendentes.push(["#ncm", ncm ? "NCM com os 8 dígitos" : "NCM"]);
    const ex = $("#ex").val().trim();
    if (ex !== "" && !/^\d{1,3}$/.test(ex)) pendentes.push(["#ex", "EX (número inteiro de 0 a 999)"]);
    const aliq = $("#aliquota").val().trim().replace(",", ".");
    if (aliq !== "" && (!/^\d{1,3}(\.\d{1,2})?$/.test(aliq) || Number(aliq) > 100)) pendentes.push(["#aliquota", "Alíquota (percentual de 0 a 100)"]);
    if (!$("#descricao").val().trim()) pendentes.push(["#descricao", "Descrição"]);
    if (!pendentes.length) return true;

    pendentes.forEach(([campo]) => $(campo).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${pendentes.map(([, t]) => `<li>${t}</li>`).join("")}</ul>` })
        .then(() => $(pendentes[0][0]).trigger("focus"));
    return false;
}

async function salvar(modo) {
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = {
        ncm: digitos($("#ncm").val()),
        ex: $("#ex").val().trim(),
        aliquota: $("#aliquota").val().trim().replace(",", "."),
        descricao: $("#descricao").val().trim(),
    };
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/camex/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/camex/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        const erros = resultado.status === 422 && resultado.dados && Array.isArray(resultado.dados.erros) ? resultado.dados.erros : null;
        if (erros) {
            Swal.fire({ icon: "warning", title: "Não foi possível salvar o item", html: `<ul class="text-left mb-0">${erros.map((e) => `<li>${escapar(e)}</li>`).join("")}</ul>` });
            return;
        }
        avisarErroApi(resultado, "Não foi possível salvar o item");
        return;
    }

    alterado = false;
    toastr["success"](modo === "edit" ? "Item atualizado." : "Item incluído na tabela Camex.", "Sucesso");
    const codigo = (resultado.dados && resultado.dados.codigo) || $("#id").val();
    setTimeout(() => (location.href = codigo ? `${urlBase()}/general/camex/view/${codigo}` : `${urlBase()}/general/camex`), 600);
}

async function carregar() {
    const c = await api_get_id("/camex/", $("#id").val());
    if (!c || typeof c !== "object" || !c.ncm) {
        Swal.fire({ icon: "error", title: "Item não encontrado" }).then(() => (location.href = urlBase() + "/general/camex"));
        return;
    }
    preencher(c);
}

function buscarNcm() {
    abrirBusca({
        titulo: "Classificação fiscal (NCM)",
        endpoint: "/class_fiscal/",
        placeholder: "NCM (ex.: 3004.90) ou descrição",
        ordem: { campo: "ncm", ordem: "asc" },
        item: (c) => ({
            codigo: c.codigo,
            titulo: `${c.ncm}${c.ex && c.ex !== "00" ? ` ex ${c.ex}` : ""}`,
            subtitulo: ultimoTrecho(c.descricao),
        }),
        aoSelecionar: (c) => {
            $("#ncm").val(c.ncm).removeClass("is-invalid");
            mostrarDescricaoNcm(ultimoTrecho(c.descricao));
            alterado = true;
            $("#ex").trigger("focus");
        },
    });
}

export function iniciarFormulario(modo) {
    $(function () {
        if (modo !== "create") {
            carregar();
            iniciarHistorico({ tabela: "camex", registroId: $("#id").val() });
        }
        if (modo === "view") return;

        $("#ncm").on("input", function () {
            const pos = this.value.length;
            this.value = formatarNcm(this.value);
            if (pos !== this.value.length) this.setSelectionRange(this.value.length, this.value.length);
            if (digitos(this.value).length < 8) mostrarDescricaoNcm("");
        });
        $("#btn_buscar_ncm").on("click", buscarNcm);
        $("#form-camex").on("input change", () => (alterado = true));
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-camex").on("keydown", "input", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                salvar(modo);
            }
        });
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        if (modo === "create") $("#ncm").trigger("focus");
    });
}
