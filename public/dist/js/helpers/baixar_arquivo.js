/*
 * Baixa um arquivo gerado pelo servidor e mostra a mensagem dele quando não há arquivo (ex.: "Este pagamento não tem
 * cheques"), sem sair da tela.
 *
 *   const feito = await baixarArquivo(url, { corpo, titulo })   GET, ou POST com o corpo em JSON
 *   feito = { nome, cabecalhos } ou null (o aviso já apareceu)
 */
export async function baixarArquivo(url, { corpo = null, titulo = "Arquivo não gerado" } = {}) {
    if (typeof showSpinner === "function") showSpinner();
    try {
        const resposta = await fetch(url, {
            method: corpo ? "POST" : "GET", credentials: "same-origin",
            headers: { "X-Requested-With": "XMLHttpRequest", ...(corpo ? { "Content-Type": "application/json" } : {}) },
            ...(corpo ? { body: JSON.stringify(corpo) } : {}),
        });
        const disposicao = resposta.headers.get("Content-Disposition") || "";
        if (resposta.ok && /attachment/.test(disposicao)) {
            const nome = (/filename="([^"]+)"/.exec(disposicao) || [])[1] || "arquivo";
            const endereco = URL.createObjectURL(await resposta.blob());
            const a = Object.assign(document.createElement("a"), { href: endereco, download: nome });
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(endereco), 10000);
            return { nome, cabecalhos: resposta.headers };
        }
        const texto = resposta.headers.get("Content-Type")?.includes("text/plain") ? await resposta.text() : "";
        Swal.fire({ icon: resposta.status === 403 ? "error" : "warning", title: resposta.status === 403 ? "Acesso Negado" : titulo, text: texto || "Não foi possível gerar o arquivo agora. Tente novamente.", confirmButtonColor: "#758da6", confirmButtonText: "Entendi" });
    } catch (erro) {
        Swal.fire({ icon: "error", title: titulo, text: "Não foi possível falar com o servidor. Tente novamente.", confirmButtonColor: "#758da6" });
    } finally {
        if (typeof hideSpinner === "function") hideSpinner();
    }
    return null;
}
