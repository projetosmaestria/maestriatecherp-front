import { api_get } from "../helpers/api/get.js";
import { iniciarHistorico } from "../helpers/historico.js";

/*
 * Peças das telas de Parâmetros com uma empresa por vez (Grupos de produtos por empresa e Ativar ou atualizar empresa).
 */

/**
 * Enche o select com as empresas ativas liberadas ao usuário e escolhe a da URL (?filial=, vinda do Log de usuário), a
 * inicial da tela ou, quando só há uma, ela.
 */
export async function carregarEmpresas(seletor, inicial = "") {
    const r = await api_get("/empresa/", { situacao: "A" }).catch(() => null);
    const empresas = r && Array.isArray(r.data) ? r.data : [];
    if (!empresas.length) toastr["error"]("Não foi possível carregar as empresas. Atualize a página e tente novamente.");
    empresas.sort((a, b) => a.codigo - b.codigo).forEach((e) => {
        $(seletor).append(new Option(`${e.codigo} - ${e.nome_fantasia || e.razao_social}${e.cnpj ? ` (${e.cnpj})` : ""}`, e.codigo));
    });
    const unica = empresas.length === 1 ? String(empresas[0].codigo) : "";
    const escolhida = [new URLSearchParams(location.search).get("filial"), String(inicial)].find((codigo) => empresas.some((e) => String(e.codigo) === codigo));
    $(seletor).val(escolhida || unica);
    return $(seletor).val() || "";
}

/** Recomeça a seção "Histórico de alterações" ao trocar de empresa. */
export function recomecarHistorico(tabela, registroId) {
    const $secao = $("#secao_historico");
    if (!$secao.length) return; // sem a permissão do Log de usuário
    $secao.off("show.bs.collapse");
    $secao.find(".historico-mais").off("click");
    $secao.find(".historico-lista").empty();
    $secao.find(".historico-status").text("Carregando...").removeClass("d-none");
    $secao.closest(".card").find(".historico-total").text("");
    iniciarHistorico({ tabela, registroId });
    if ($secao.hasClass("show")) $secao.trigger("show.bs.collapse");
}
