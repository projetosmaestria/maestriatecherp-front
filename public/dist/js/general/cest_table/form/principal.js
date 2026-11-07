import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { iniciarHistorico } from "../../../helpers/historico.js";

/*
 * Cadastro de item da tabela CEST (criar, editar e visualizar), como o SAX desktop (_Shared/u_cadastroTabelaCEST.pas):
 * cada item é um par CEST + NCM, com a descrição. A busca nas classificações fiscais preenche a NCM. A API confere
 * de novo o formato, o par repetido e a troca de CEST usado em produtos (422 com os problemas).
 */

let alterado = false;

const urlBase = () => window.base_url || "";
const voltar = () => (location.href = urlBase() + "/general/cest_table");
const digitos = (valor) => String(valor || "").replace(/\D/g, "");
/** "0100100" -> "01.001.00" enquanto digita. */
function mascaraCest(valor) {
    const d = digitos(valor).slice(0, 7);
    return [d.slice(0, 2), d.slice(2, 5), d.slice(5)].filter(Boolean).join(".");
}
const quantidade = (n, um, varios) => `${Number(n).toLocaleString("pt-BR")} ${Number(n) === 1 ? um : varios}`;

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const problemas = [];
    if (digitos($("#cest").val()).length !== 7) {
        $("#cest").addClass("is-invalid");
        problemas.push("CEST (7 dígitos)");
    }
    const ncm = digitos($("#ncm").val());
    if ($("#ncm").val().trim() && (ncm.length < 2 || ncm.length > 8)) {
        $("#ncm").addClass("is-invalid");
        problemas.push("NCM (de 2 a 8 dígitos, ou em branco)");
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
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = { cest: digitos($("#cest").val()), ncm: digitos($("#ncm").val()), descricao: $("#descricao").val().trim() };
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os problemas, 409 sem a tabela); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/tabela_cest/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/tabela_cest/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar o item da tabela CEST");
        return;
    }

    alterado = false;
    toastr["success"](modo === "edit" ? "Item da tabela CEST atualizado." : "Item da tabela CEST cadastrado.", "Sucesso");
    setTimeout(voltar, 600);
}

/** Busca nas classificações fiscais: preenche a NCM (8 dígitos) e, com a descrição vazia, sugere a da classificação. */
function abrirBuscaNcm() {
    abrirBusca({
        titulo: "Classificação fiscal (NCM)",
        endpoint: "/tabela_cest/classificacoes",
        placeholder: "NCM (com ou sem pontos) ou palavras da descrição",
        item: (c) => ({ codigo: c.ncm, titulo: c.descricao, subtitulo: "", detalhes: [] }),
        aoSelecionar: (c) => {
            $("#ncm").val(c.ncm_digitos).removeClass("is-invalid");
            $("#classificacao").text(`${c.ncm} - ${c.descricao}`);
            if (!$("#descricao").val().trim()) $("#descricao").val(String(c.descricao).slice(0, 512));
            alterado = true;
        },
    });
}

async function carregar(modo) {
    const item = await api_get_id("/tabela_cest/", $("#id").val());
    if (!item || typeof item !== "object" || !item.cest) {
        Swal.fire({ icon: "error", title: "Item da tabela CEST não encontrado" }).then(voltar);
        return;
    }
    $("#cest").val(item.cest_formatado);
    $("#ncm").val(item.ncm);
    $("#descricao").val(item.descricao);
    $("#classificacao").text(item.classificacao || (item.ncm && item.ncm.length < 8 ? "NCM parcial: vale para as NCM que começam com ela" : "—"));
    $("#produtos").text(item.produtos ? quantidade(item.produtos, "produto", "produtos") : "Nenhum");
    $("#outras_ncm").text(item.outras_ncm || "Nenhuma");
    if (item.repetidos) {
        $("#aviso_repetido").removeClass("d-none").html(`<i class="fas fa-clone mr-1"></i> Há ${quantidade(item.repetidos, "outra linha", "outras linhas")} com este mesmo CEST e NCM (carga repetida). Você pode excluir as linhas repetidas.`);
    }
    // CEST usado em produtos, sem outra linha dele, não pode ser trocado: os produtos guardam o CEST
    if (modo === "edit" && item.produtos && !item.mesmo_cest) {
        $("#cest").prop("readonly", true);
        $("#ajuda_cest").text("Em uso nos produtos e única linha deste CEST: para trocá-lo, altere antes nesses produtos.");
    }
}

export function iniciarFormulario(modo) {
    $(async function () {
        if (modo !== "create") {
            await carregar(modo);
            iniciarHistorico({ tabela: "cad_cest", registroId: $("#id").val() });
        }
        if (modo === "view") return;

        $("#form-tabela-cest").on("input change", () => (alterado = true));
        $("#cest").on("input", function () { this.value = mascaraCest(this.value); });
        $("#ncm").on("input", function () { $("#classificacao").text("—"); });
        $("#btn_ncm").on("click", abrirBuscaNcm);
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-tabela-cest").on("keydown", "input", (e) => {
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
        if (modo === "create") $("#cest").trigger("focus");
    });
}
