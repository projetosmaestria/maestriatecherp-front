import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";

/*
 * Cadastro de ambiente (criar, editar e visualizar). Descrição obrigatória e setor do estoque opcional;
 * a API confere de novo a descrição repetida e o setor (422 com a lista dos problemas).
 */

let alterado = false;

const urlBase = () => window.base_url || "";
const textoSetor = (codigo, nome) => (Number(codigo) > 0 ? `${codigo} - ${nome || ""}` : "");

function definirSetor(codigo, nome) {
    $("#setor_estoque_id").val(Number(codigo) > 0 ? codigo : 0);
    $("#setor-texto").text(textoSetor(codigo, nome));
}

function escolherSetor() {
    abrirBusca({
        titulo: "Setor do estoque",
        endpoint: "/setor/",
        params: { ativo: "S" },
        placeholder: "Nome ou código do setor",
        ordem: { campo: "nome", ordem: "asc" },
        item: (s) => ({
            titulo: s.nome,
            subtitulo: `cód. ${s.codigo}`,
            detalhes: [{ icone: "fa-building", texto: s.filial && typeof s.filial === "object" ? (s.filial.nome_fantasia || s.filial.nome_reduz) : "" }],
        }),
        aoSelecionar: (s) => {
            definirSetor(s.codigo, s.nome);
            alterado = true;
        },
        aoLimpar: () => {
            definirSetor(0, "");
            alterado = true;
        },
        temValor: () => Number($("#setor_estoque_id").val()) > 0,
    });
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    if ($("#descricao").val().trim()) return true;

    $("#descricao").addClass("is-invalid");
    Swal.fire({ icon: "warning", title: "Revise os campos", html: '<ul class="text-left mb-0"><li>Descrição</li></ul>' })
        .then(() => $("#descricao").trigger("focus"));
    return false;
}

async function salvar(modo) {
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = { descricao: $("#descricao").val().trim(), setor_estoque_id: Number($("#setor_estoque_id").val()) || 0 };
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/ambiente/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/ambiente/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar o ambiente");
        return;
    }

    alterado = false;
    toastr["success"](modo === "edit" ? "Ambiente atualizado." : "Ambiente cadastrado.", "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/general/environments"), 600);
}

async function carregar() {
    const a = await api_get_id("/ambiente/", $("#id").val());
    if (!a || typeof a !== "object" || !a.descricao) {
        Swal.fire({ icon: "error", title: "Ambiente não encontrado" }).then(() => (location.href = urlBase() + "/general/environments"));
        return;
    }
    $("#descricao").val(a.descricao);
    definirSetor(a.setor_estoque_id, a.setor_nome);
}

export function iniciarFormulario(modo) {
    $(function () {
        if (modo !== "create") {
            carregar();
            iniciarHistorico({ tabela: "ambientes", registroId: $("#id").val() });
        }
        if (modo === "view") return;

        $("#form-ambiente").on("input change", () => (alterado = true));
        $("#setor-buscar").on("click", escolherSetor);
        $("#setor-texto").on("click", escolherSetor).on("keydown", (e) => {
            if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                escolherSetor();
            }
        });
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-ambiente").on("keydown", "input", (e) => {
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
        if (modo === "create") $("#descricao").trigger("focus");
    });
}
