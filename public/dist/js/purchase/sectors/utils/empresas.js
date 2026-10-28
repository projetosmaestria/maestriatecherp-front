import { api_get } from "../../../helpers/api/get.js";
import { escapar } from "./listagem.js";

/**
 * Preenche um <select> com as empresas (todas, inclusive as inativas, que ainda podem ter setores), em ordem de código.
 * Devolve a lista carregada.
 */
async function carregarEmpresas(seletor, { vazio = "Todas", selecionada = "" } = {}) {
    const resposta = await api_get("/empresa/", { limit: 200, offset: 0 }).catch(() => null);
    const lista = resposta && Array.isArray(resposta.data) ? resposta.data.slice() : [];
    lista.sort((a, b) => Number(a.codigo) - Number(b.codigo));
    $(seletor).html(`<option value="">${escapar(vazio)}</option>` + lista
        .map((e) => `<option value="${e.codigo}">${escapar(`${e.codigo} - ${String(e.nome_fantasia || e.razao_social || "").trim()}`)}</option>`).join(""));
    $(seletor).val(lista.some((e) => String(e.codigo) === String(selecionada)) ? String(selecionada) : "");
    return lista;
}

export { carregarEmpresas };
