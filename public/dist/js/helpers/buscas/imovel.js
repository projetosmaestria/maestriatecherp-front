import { abrirBusca } from "../modal_busca.js";

/*
 * Busca de imóvel única do Maestria ERP (mesmo molde de helpers/buscas/fornecedor.js): toda tela que escolhe um imóvel
 * (box) da Imobiliária usa este módulo, para o modal ser igual em todo lugar e uma mudança aqui valer em todas.
 *
 *   buscarImovel({ titulo, aoSelecionar, aoLimpar, temValor, params })   abre o modal (ativos por padrão)
 *   configBuscaImovel({ titulo, params })   só a configuração, para telas com "campo de busca" próprio
 *   itemImovel(r)      cartão do resultado (identificação em destaque, empresa, proprietário principal, tipo de
 *                      administração e locação atual)
 *   textoImovel(r)     "código - identificação", o texto gravado no campo da tela
 * params: filtros do /imovel/ ({ ativo: "S" } por padrão; { filial } para uma empresa; { tipo_admin: "A" } só os
 * administrados). `multiplo` ({ rotulo, resumo, aoConfirmar }, ver modal_busca.js) marca vários imóveis e confirma juntos,
 * no lugar de aoSelecionar. Os params podem ser uma função, lida a cada busca (ex.: a empresa escolhida no formulário).
 */

const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
const TIPOS = { P: "Própria", A: "Administrada" };

export const textoImovel = (r) => `${r.codigo} - ${textoValido(r.identificacao) || `Imóvel ${r.codigo}`}`;

export function itemImovel(r) {
    const proprietario = textoValido(r.proprietario_nome);
    const mais = Number(r.qtd_proprietarios) > 1 ? ` (+${Number(r.qtd_proprietarios) - 1})` : "";
    return {
        codigo: r.codigo,
        titulo: textoValido(r.identificacao) || `Imóvel ${r.codigo}`,
        subtitulo: textoValido(r.empresa_nome) ? `Empresa ${r.filial} - ${r.empresa_nome}` : "",
        detalhes: [
            { icone: "fa-user-tie", texto: proprietario ? `${proprietario}${mais}` : "Sem proprietário" },
            { icone: "fa-key", texto: TIPOS[r.tipo_admin] || "Sem tipo de administração" },
            { icone: "fa-store", texto: textoValido(r.locatario_nome) ? `Locado: ${r.locatario_nome}` : "Disponível" },
        ],
        selo: r.ativo === "N" ? { texto: "Inativo", cor: "secondary" } : r.tipo_admin === "P" ? { texto: "Própria", cor: "info" } : null,
    };
}

/** Configuração do modal de busca de imóvel (sem o que fazer ao escolher). */
export function configBuscaImovel({ titulo = "Selecionar imóvel", params = { ativo: "S" } } = {}) {
    return {
        titulo,
        endpoint: "/imovel/",
        params,
        placeholder: "Identificação, código, proprietário ou locatário",
        // Listas por identificação (como a consulta de imóveis do desktop), com e sem busca
        ordem: { campo: "identificacao", ordem: "asc" },
        item: itemImovel,
    };
}

/** Abre o modal de busca de imóvel. */
export function buscarImovel({ titulo, params, aoSelecionar, aoLimpar, temValor, multiplo } = {}) {
    return abrirBusca({ ...configBuscaImovel({ titulo, params }), aoSelecionar, aoLimpar, temValor, multiplo });
}
