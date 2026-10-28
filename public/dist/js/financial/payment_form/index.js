import { criarListagem, ORDENACAO } from "./utils/listagem.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";

const CHAVE_FILTROS = "formas_pagamento_filtros";
const PADRAO = { texto: "", ativo: "S", parcelamento: "", site: "" };

function lerFiltros() {
    return {
        texto: $("#filtro_texto").val().trim(),
        ativo: $("#filtro_ativo").val(),
        parcelamento: $("#filtro_parcelamento").val(),
        site: $("#filtro_site").val(),
    };
}

function aplicarFiltros(f) {
    $("#filtro_texto").val(f.texto || "");
    $("#filtro_ativo").val(f.ativo ?? "S");
    $("#filtro_parcelamento").val(f.parcelamento || "");
    $("#filtro_site").val(f.site || "");
}

function guardarFiltros() {
    try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltros())); } catch (e) { /* armazenamento indisponível */ }
}

function restaurarFiltros() {
    try {
        const salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
        if (salvos) aplicarFiltros(salvos);
    } catch (e) { /* armazenamento indisponível */ }
}

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.ativo === "S") partes.push("ativas");
    if (f.ativo === "N") partes.push("inativas");
    if (f.parcelamento) partes.push(f.parcelamento === "V" ? "à vista" : "parceladas");
    if (f.site) partes.push(f.site === "S" ? "disponíveis no site" : "fora do site");
    if (f.texto) partes.push(`"${f.texto}"`);

    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "forma de pagamento" : "formas de pagamento";
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
}

/** Formas em uso (409 da API): nenhuma das selecionadas foi removida. */
function avisarBloqueados(bloqueados, mensagem, selecionados) {
    const lista = (itens) => `<ul class="text-left small mb-2">${itens.map((i) => `<li>${escapar(i)}</li>`).join("")}</ul>`;
    const html = (bloqueados.length
            ? `<p class="text-left mb-1"><b>${selecionados > 1 ? "Nenhuma das selecionadas foi removida. Estão em uso:" : "Está em uso:"}</b></p>${lista(bloqueados)}`
            : `<p>${escapar(mensagem)}</p>`)
        + `<p class="text-left small mb-0">Forma de pagamento com movimento ou vínculo não pode ser removida: desmarque-a e remova as demais, ou abra o cadastro e desmarque "Forma de pagamento ativa".</p>`;
    return Swal.fire({
        icon: "warning",
        title: "Forma de pagamento em uso",
        html,
        confirmButtonColor: "#758da6",
        confirmButtonText: "Entendi",
    });
}

$(function () {
    restaurarFiltros();

    const tabela = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros });

    const recarregar = () => {
        guardarFiltros();
        tabela.ajax.reload();
    };

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_ativo, #filtro_parcelamento, #filtro_site").on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        aplicarFiltros(PADRAO);
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Clique na linha abre a forma de pagamento; caixa de seleção e botões mantêm o próprio comportamento
    $("#datatable-formas-lista tbody").on("click", "tr", function (e) {
        if ($(e.target).closest("td:first-child, a, button, input, .dtr-control").length) return;
        const dados = tabela.row(this).data();
        if (dados) location.href = (window.base_url || "") + "/financial/payment_form/view/" + dados[0];
    });

    const atualizarBotaoRemover = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(
            `<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionadas"}`
        );
    };
    tabela.on("select deselect draw", atualizarBotaoRemover);
    $("#datatable-formas-lista").on("change", "input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray().join(",");
        if (!ids) return;

        // Se alguma selecionada estiver em uso, a API não remove nenhuma e responde 409 com onde é usada
        const resultado = await api_requisicao("DELETE", "/forma_pagamento/" + ids);
        if (!resultado.ok) {
            if (resultado.status === 409) {
                return avisarBloqueados((resultado.dados && resultado.dados.bloqueados) || [], resultado.mensagem, ids.split(",").length);
            }
            return avisarErroApi(resultado, "Não foi possível remover");
        }

        toastr["success"](resultado.mensagem || "Forma(s) de pagamento removida(s).", "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    // Exporta todas as formas com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [2, "asc"];
        const params = new URLSearchParams({ ...lerFiltros(), ordem: ORDENACAO[coluna] || "descricao", direcao });
        const url = `${window.base_url || ""}/financial/payment_form/exportar/${formato}?${params}`;

        if (formato === "pdf") {
            window.open(url, "_blank");
        } else {
            toastr["info"]("Gerando o arquivo. O download começa em instantes.");
            location.href = url;
        }
    });

    $("#filtro_texto").trigger("focus");
});
