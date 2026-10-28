import { showSpinner, hideSpinner } from "../form.js";

/*
 * Requisição à API que devolve o status e a mensagem da própria API, para a tela exibir o motivo
 * (403 com o caminho da permissão, 409 com os vínculos que impedem a exclusão, 422 com os campos a corrigir).
 * Os helpers post/put/delete devolvem só "HTTP error: <status>" e continuam valendo para as telas antigas.
 */
async function api_requisicao(metodo, endpoint, corpo = null) {
    showSpinner();
    try {
        const resposta = await fetch(api_url + endpoint, {
            method: metodo,
            headers: headers,
            body: corpo === null ? undefined : JSON.stringify(corpo),
        });
        const dados = await resposta.json().catch(() => null);
        const mensagem = (dados && (dados.message || dados.erro)) || "";
        return { ok: resposta.ok, status: resposta.status, dados, mensagem: typeof mensagem === "string" ? mensagem : "" };
    } catch (erro) {
        console.error(erro);
        return { ok: false, status: 0, dados: null, mensagem: "" };
    } finally {
        hideSpinner();
    }
}

/** Exibe o erro devolvido por api_requisicao no padrão das telas (Swal). */
function avisarErroApi(resultado, titulo) {
    if (resultado.status === 403) {
        return Swal.fire({
            icon: "error",
            title: "Acesso Negado",
            html: resultado.mensagem || "Você não tem permissão para esta ação.",
            confirmButtonColor: "#758da6",
            confirmButtonText: "Entendi",
        });
    }
    if (resultado.status === 409 || resultado.status === 422 || resultado.status === 404) {
        return Swal.fire({ icon: "warning", title: titulo, text: resultado.mensagem || "Revise os dados e tente novamente." });
    }
    return Swal.fire({ icon: "error", title: titulo, text: "Os dados continuam na tela. Verifique a conexão e tente novamente." });
}

export { api_requisicao, avisarErroApi };
