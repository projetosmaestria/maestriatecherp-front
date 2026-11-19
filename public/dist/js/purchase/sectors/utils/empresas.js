import { api_get } from "../../../helpers/api/get.js";
import { escapar } from "./listagem.js";

/**
 * Preenche um <select> com as empresas liberadas ao usuário (Liberação de filial; todas para supervisor), com o nome
 * pelo parâmetro "Nome das empresas nas listas" (EXIBIR_NOME_FILIAL), em ordem de código. Inativas aparecem marcadas,
 * porque ainda podem ter setores. Devolve a lista carregada.
 */
async function carregarEmpresas(seletor, { vazio = "Todas", selecionada = "" } = {}) {
    const resposta = await api_get("/setor/empresas").catch(() => null);
    const lista = resposta && Array.isArray(resposta.data) ? resposta.data.slice() : [];
    // Empresa do setor que não está mais liberada: continua na lista (só para mostrar) ao abrir um registro antigo
    if (selecionada && !lista.some((e) => String(e.codigo) === String(selecionada))) lista.push({ codigo: selecionada, nome: `Empresa ${selecionada}` });
    lista.sort((a, b) => Number(a.codigo) - Number(b.codigo));
    $(seletor).html(`<option value="">${escapar(vazio)}</option>` + lista
        .map((e) => `<option value="${escapar(e.codigo)}">${escapar(`${e.codigo} - ${String(e.nome || "").trim()}${e.ativo === "N" ? " (inativa)" : ""}`)}</option>`).join(""));
    $(seletor).val(lista.some((e) => String(e.codigo) === String(selecionada)) ? String(selecionada) : "");
    return lista;
}

export { carregarEmpresas };
