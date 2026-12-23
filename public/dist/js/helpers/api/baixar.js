import { avisarErroApi } from "./requisicao.js";

/*
 * Baixa um arquivo que a API devolve pronto (GET com o token do usuário). O nome vem do Content-Disposition; sem ele,
 * vale nomePadrao. Erro da API aparece com a mensagem dela. Devolve true quando o arquivo foi entregue ao navegador.
 */
export async function baixarDaApi(url, nomePadrao) {
    const falha = "Não foi possível baixar o arquivo";
    let resposta;
    try {
        resposta = await fetch(`${api_url}${url}`, { headers });
    } catch (e) {
        avisarErroApi({ ok: false, status: 0, dados: null, mensagem: "" }, falha);
        return false;
    }
    if (!resposta.ok) {
        const dados = await resposta.json().catch(() => null);
        avisarErroApi({ ok: false, status: resposta.status, dados, mensagem: (dados && dados.message) || "" }, falha);
        return false;
    }
    const disposicao = resposta.headers.get("Content-Disposition") || "";
    const nome = (disposicao.match(/filename="?([^";]+)"?/) || [])[1] || nomePadrao;
    const endereco = URL.createObjectURL(await resposta.blob());
    const a = document.createElement("a");
    a.href = endereco;
    a.download = nome;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(endereco), 2000);
    toastr["success"](`Arquivo ${nome} baixado.`);
    return true;
}
