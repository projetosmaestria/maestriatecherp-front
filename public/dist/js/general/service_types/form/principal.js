import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { iniciarHistorico } from "../../../helpers/historico.js";

/*
 * Cadastro de tipo de serviço (criar, editar e visualizar), como o SAX desktop (_Shared/CadTipoServico.pas):
 * código na Lista de Serviços da LC 116/03 e descrição. A busca na lista da LC preenche o código e sugere a
 * descrição. A API confere de novo o formato, a existência na lista e o código repetido (422 com os problemas).
 */

let alterado = false;

const urlBase = () => window.base_url || "";
const voltar = () => (location.href = urlBase() + "/general/service_types");
const FORMATO_LC = /^\d{1,2}[.,]\d{2}$/;

/** "1401" ou "14,01" -> "14.01"; "0101" -> "1.01"; o resto fica como foi digitado. */
function normalizarCodigo(valor) {
    const texto = String(valor || "").trim().replace(",", ".");
    const m = /^(\d{1,2})\.?(\d{2})$/.exec(texto);
    return m ? `${Number(m[1])}.${m[2]}` : texto;
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const problemas = [];
    const codigo = normalizarCodigo($("#cod_lista").val());
    if (!FORMATO_LC.test(codigo) || Number(codigo.replace(".", "")) < 101) {
        $("#cod_lista").addClass("is-invalid");
        problemas.push("Código na LC 116/03 (1.01 a 99.99)");
    }
    if (!$("#descricao").val().trim()) {
        $("#descricao").addClass("is-invalid");
        problemas.push("Descrição");
    }
    if (!problemas.length) return true;
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${problemas.map((p) => `<li>${p}</li>`).join("")}</ul>` })
        .then(() => $(".is-invalid").first().trigger("focus"));
    return false;
}

async function salvar(modo) {
    $("#cod_lista").val(normalizarCodigo($("#cod_lista").val()));
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = { cod_lista: $("#cod_lista").val(), descricao: $("#descricao").val().trim() };
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os problemas, 409 sem a tabela); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/tipo_servico/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/tipo_servico/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar o tipo de serviço");
        return;
    }

    alterado = false;
    toastr["success"](modo === "edit" ? "Tipo de serviço atualizado." : "Tipo de serviço cadastrado.", "Sucesso");
    setTimeout(voltar, 600);
}

/** Busca na lista da LC 116: preenche o código e, com a descrição vazia, sugere a do item. */
function abrirListaLc() {
    abrirBusca({
        titulo: "Lista de serviços da LC 116/03",
        endpoint: "/tipo_servico/lista_servicos",
        placeholder: "Código (ex.: 14.01) ou palavras da descrição",
        item: (r) => ({
            codigo: r.cod_lista,
            titulo: r.descricao,
            subtitulo: "",
            detalhes: [],
            selo: r.tipo && String(r.tipo) !== String($("#id").val() || "") ? { texto: `Já no tipo ${r.tipo}`, cor: "warning" } : null,
        }),
        aoSelecionar: (r) => {
            $("#cod_lista").val(r.cod_lista).removeClass("is-invalid");
            $("#item_lc").text(r.descricao);
            if (!$("#descricao").val().trim()) $("#descricao").val(String(r.descricao).slice(0, 100));
            alterado = true;
            $("#descricao").trigger("focus");
        },
    });
}

async function carregar() {
    const t = await api_get_id("/tipo_servico/", $("#id").val());
    if (!t || typeof t !== "object" || !t.cod_lista) {
        Swal.fire({ icon: "error", title: "Tipo de serviço não encontrado" }).then(voltar);
        return;
    }
    $("#cod_lista").val(t.cod_lista);
    $("#descricao").val(t.descricao);
    $("#item_lc").text(t.item_lc || "Código fora da lista da LC 116/03");
    $("#servicos").text(t.servicos ? `${Number(t.servicos).toLocaleString("pt-BR")} serviço(s)` : "Nenhum");
}

export function iniciarFormulario(modo) {
    $(function () {
        if (modo !== "create") {
            carregar();
            iniciarHistorico({ tabela: "tipos_serv", registroId: $("#id").val() });
        }
        if (modo === "view") return;

        $("#form-tipo-servico").on("input change", () => (alterado = true));
        $("#cod_lista").on("blur", function () { this.value = normalizarCodigo(this.value); });
        $("#btn_lista_lc").on("click", abrirListaLc);
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-tipo-servico").on("keydown", "input", (e) => {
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
        if (modo === "create") $("#cod_lista").trigger("focus");
    });
}
