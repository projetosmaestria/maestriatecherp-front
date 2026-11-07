import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { iniciarHistorico } from "../../../helpers/historico.js";

/*
 * Cadastro de documento GNRe (criar, editar e visualizar), como o SAX desktop
 * (_Shared/forms_consulta/uFrmCadastroDocumentoGNRe.pas): UF, receita, código, descrição, tipo do documento e o
 * campo extra GNRe (opcional, da mesma UF). A API confere de novo e recusa o mesmo código na mesma UF e receita
 * (422 com a lista dos problemas).
 */

let alterado = false;

const CAMPOS = { uf: "UF", receita: "Receita", codigo_gnre: "Código do documento", tipo_documento: "Tipo do documento", descricao: "Descrição" };
const MAIUSCULOS = ["receita", "codigo_gnre", "descricao"];
const urlBase = () => window.base_url || "";
const voltar = () => (location.href = urlBase() + "/general/gnre_documents");
const quantidade = (n) => (Number(n) ? Number(n).toLocaleString("pt-BR") : "Nenhum");

function escolherCampoExtra(codigo, texto) {
    $("#campo_extra_id").val(codigo || "");
    $("#campo_extra_texto").val(texto || "").attr("title", texto || "");
}

function abrirBuscaCampoExtra() {
    const uf = $("#uf").val();
    abrirBusca({
        titulo: `Campo extra GNRe de ${uf}`,
        endpoint: "/documento_gnre/campos_extras",
        params: { uf },
        placeholder: "Descrição, código ou receita",
        item: (c) => ({ codigo: c.codigo_gnre, titulo: c.descricao, subtitulo: `Receita ${c.receita}`, detalhes: [] }),
        aoSelecionar: (c) => {
            escolherCampoExtra(c.codigo, `${c.receita}/${c.codigo_gnre} - ${c.descricao}`);
            alterado = true;
        },
    });
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const faltando = Object.keys(CAMPOS).filter((c) => !String($("#" + c).val() || "").trim());
    if (!faltando.length) return true;
    faltando.forEach((c) => $("#" + c).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${faltando.map((c) => `<li>${CAMPOS[c]}</li>`).join("")}</ul>` })
        .then(() => $(".is-invalid").first().trigger("focus"));
    return false;
}

async function salvar(modo) {
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = Object.fromEntries(Object.keys(CAMPOS).map((c) => {
        const valor = String($("#" + c).val() || "").trim();
        return [c, MAIUSCULOS.includes(c) ? valor.toUpperCase() : valor];
    }));
    dados.campo_extra_id = $("#campo_extra_id").val();
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos, 409 sem a tabela); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/documento_gnre/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/documento_gnre/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar o documento GNRe");
        return;
    }

    alterado = false;
    toastr["success"](modo === "edit" ? "Documento GNRe atualizado." : "Documento GNRe cadastrado.", "Sucesso");
    setTimeout(voltar, 600);
}

async function carregar() {
    const d = await api_get_id("/documento_gnre/", $("#id").val());
    if (!d || typeof d !== "object" || !d.uf) {
        Swal.fire({ icon: "error", title: "Documento GNRe não encontrado" }).then(voltar);
        return;
    }
    Object.keys(CAMPOS).forEach((campo) => $("#" + campo).val(d[campo] || ""));
    $("#uf").data("anterior", d.uf);
    escolherCampoExtra(d.campo_extra_id, d.campo_extra);
    $("#guias").text(quantidade(d.guias));
    $("#parametros").text(quantidade(d.parametros));
}

export function iniciarFormulario(modo) {
    $(async function () {
        if (modo !== "create") {
            await carregar();
            iniciarHistorico({ tabela: "documentos_gnre", registroId: $("#id").val() });
        }
        if (modo === "view") return;

        $("#form-documento-gnre").on("input change", () => (alterado = true));
        $("#btn_campo_extra, #campo_extra_texto").on("click", abrirBuscaCampoExtra);
        $("#btn_limpar_campo_extra").on("click", () => { escolherCampoExtra("", ""); alterado = true; });
        // O campo extra é da UF: trocar a UF tira o campo extra escolhido
        $("#uf").on("change", function () {
            if ($("#campo_extra_id").val() && $(this).data("anterior") !== this.value) {
                escolherCampoExtra("", "");
                toastr["info"]("O campo extra era de outra UF e foi retirado. Escolha um campo extra da nova UF, se houver.");
            }
            $(this).data("anterior", this.value);
        });
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-documento-gnre").on("keydown", "input", (e) => {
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
        if (modo === "create") {
            $("#uf").data("anterior", $("#uf").val());
            $("#uf").trigger("focus");
        }
    });
}
