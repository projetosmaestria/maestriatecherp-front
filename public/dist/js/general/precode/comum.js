import { escapar } from "../../helpers/acoes_registro.js";

/*
 * Peças comuns às telas da Integração Precode: a escolha da empresa (só as com a integração ativa) e o aviso quando
 * nenhuma está disponível ou a empresa não tem URL/token configurados.
 */

/** Preenche o select de empresas e mostra/esconde o aviso. Devolve a empresa escolhida (ou null). */
export function montarEmpresas(dados, { select = "#empresa", aviso = "#aviso" } = {}) {
    const empresas = dados.empresas || [];
    const atual = dados.empresa ? dados.empresa.codigo : (empresas[0] ? empresas[0].codigo : 0);
    $(select).html(empresas.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome || "")}</option>`).join("")).val(String(atual || ""));
    const empresa = empresas.find((e) => e.codigo === Number(atual)) || null;
    const textos = [];
    if (dados.aviso) textos.push(dados.aviso);
    else if (empresa && !empresa.configurada) textos.push(`A empresa ${empresa.codigo} está com a Integração Precode ativa, mas sem a URL ou o token da API (parâmetros da empresa).`);
    $(aviso).toggleClass("d-none", !textos.length).text(textos.join(" "));
    return empresa;
}

/** Linha de tabela vazia com mensagem. */
export const linhaVazia = (colunas, texto) => `<tr><td colspan="${colunas}" class="text-center text-muted py-4">${escapar(texto)}</td></tr>`;
