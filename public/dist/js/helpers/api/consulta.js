/*
 * GET na API sem o aviso de "carregando" da tela toda (grids com processamento próprio, prévias e buscas), devolvendo
 * o status e a mensagem da API: { ok, status, dados, mensagem }. Parâmetros vazios não vão na URL.
 */
export async function consultarApi(endpoint, params = {}) {
    const busca = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => { if (v !== "" && v !== undefined && v !== null) busca.append(k, v); });
    try {
        const resposta = await fetch(`${api_url}${endpoint}${busca.toString() ? `?${busca}` : ""}`, { method: "GET", headers });
        const dados = await resposta.json().catch(() => null);
        return { ok: resposta.ok, status: resposta.status, dados, mensagem: (dados && dados.message) || "" };
    } catch (e) {
        return { ok: false, status: 0, dados: null, mensagem: "" };
    }
}
