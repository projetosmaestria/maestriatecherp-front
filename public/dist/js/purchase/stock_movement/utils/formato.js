/*
 * Formatação e acesso à API da tela Movimentação de estoque.
 */

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Casas decimais da quantidade: parâmetro DECIMAL_PROD_QTDE da empresa (casas_quantidade nas respostas da API)
let casasQuantidade = 3;
function definirCasas(casas) {
    const n = parseInt(casas, 10);
    if (Number.isFinite(n) && n >= 0 && n <= 7) casasQuantidade = n;
}

/** Quantidade no formato brasileiro, com até as casas do parâmetro da empresa (só as necessárias). */
function quantidade(valor, casas = casasQuantidade) {
    return (Number(valor) || 0).toLocaleString("pt-BR", { maximumFractionDigits: casas });
}

function moeda(valor) {
    return (Number(valor) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function inteiro(valor) {
    return (Number(valor) || 0).toLocaleString("pt-BR");
}

function data(d) {
    const texto = String(d || "").slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(texto) && texto > "1900-01-01" ? texto.split("-").reverse().join("/") : "";
}

/** GET na API devolvendo o status e a mensagem (403 traz o caminho da permissão). */
async function obter(endpoint, params = {}) {
    const busca = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
        if (v !== "" && v !== null && v !== undefined) busca.append(k, v);
    });
    try {
        const resposta = await fetch(api_url + endpoint + "?" + busca.toString(), { method: "get", headers: headers });
        const dados = await resposta.json().catch(() => null);
        return { ok: resposta.ok, status: resposta.status, dados, mensagem: (dados && dados.message) || "" };
    } catch (erro) {
        console.error(erro);
        return { ok: false, status: 0, dados: null, mensagem: "" };
    }
}

function acessoNegado(mensagem) {
    return Swal.fire({
        icon: "error",
        title: "Acesso Negado",
        html: mensagem || "Você não tem permissão para esta consulta.",
        confirmButtonColor: "#06afa8",
        confirmButtonText: "Entendi",
    });
}

export { definirCasas, escapar, quantidade, moeda, inteiro, data, obter, acessoNegado };
