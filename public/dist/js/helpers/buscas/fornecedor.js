import { abrirBusca } from "../modal_busca.js";
import { documento } from "./cliente.js";

/*
 * Busca de fornecedor única do Maestria ERP (mesmo molde de helpers/buscas/cliente.js): toda tela que escolhe um
 * fornecedor (ou transportadora, proprietário, intermediador, que também são fornecedores) usa este módulo, para o
 * modal ser igual em todo lugar e uma mudança aqui valer em todas as telas.
 *
 *   buscarFornecedor({ titulo, aoSelecionar, aoLimpar, temValor, params, extras })   abre o modal (ativos por padrão)
 *   configBuscaFornecedor({ titulo, params, extras })   só a configuração, para telas com "campo de busca" próprio
 *                                       (ex.: abrirBusca({ ...configBuscaFornecedor({ titulo }), ...campo(...) }))
 *   itemFornecedor(r, extras)  cartão do resultado (fantasia em destaque, razão social abaixo, CNPJ/CPF, cidade/UF e
 *                              telefone); `extras(r)` acrescenta detalhes da tela ([{ icone, texto }], ex.: chave PIX)
 *   nomeFornecedor(r)       nome fantasia ou, sem ele, a razão social
 *   textoFornecedor(r)      "código - nome", o texto gravado no campo da tela
 * params: filtros do /fornecedor/ ({ ativo: "S" } por padrão; {} inclui os inativos).
 */

const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
// Telefone com DDD e número que não seja só zeros (o cadastro antigo tem "(00) 0000-0000")
const telefone = (t) => { const d = String(t ?? "").replace(/\D/g, ""); return d.length >= 10 && !/^0+$/.test(d.slice(2)) ? String(t).trim() : ""; };

export const nomeFornecedor = (r) => textoValido(r && (r.nome_fantasia ?? r.fantasia)) || textoValido(r && (r.razao_social ?? r.nome))
    || (r && r.codigo ? `Fornecedor ${r.codigo}` : "");
export const textoFornecedor = (r) => `${r.codigo} - ${nomeFornecedor(r)}`;

export function itemFornecedor(r, extras = null) {
    const fantasia = textoValido(r.nome_fantasia);
    const razao = textoValido(r.razao_social);
    return {
        codigo: r.codigo,
        titulo: fantasia || razao || `Fornecedor ${r.codigo}`,
        subtitulo: fantasia && razao && fantasia.toUpperCase() !== razao.toUpperCase() ? razao : "",
        detalhes: [
            { icone: "fa-id-card", texto: documento(r.cnpj) },
            { icone: "fa-map-marker-alt", texto: [textoValido(r.cidade), textoValido(r.estado)].filter(Boolean).join(" - ") },
            { icone: "fa-phone-alt", texto: telefone(r.telefone) },
            ...(extras ? extras(r) || [] : []),
        ],
        selo: r.ativo === "N" ? { texto: "Inativo", cor: "secondary" } : null,
    };
}

/** Configuração do modal de busca de fornecedor (sem o que fazer ao escolher). */
export function configBuscaFornecedor({ titulo = "Selecionar fornecedor", params = { ativo: "S" }, extras = null } = {}) {
    return {
        titulo,
        endpoint: "/fornecedor/",
        params,
        placeholder: "Nome, CNPJ/CPF, cidade ou código",
        // Mais recentes sem busca; ordem alfabética enquanto busca
        ordem: { campo: "codigo", ordem: "desc" },
        ordemBusca: { campo: "nome_exibicao", ordem: "asc" },
        item: (r) => itemFornecedor(r, extras),
    };
}

/** Abre o modal de busca de fornecedor. */
export function buscarFornecedor({ titulo, params, extras, aoSelecionar, aoLimpar, temValor } = {}) {
    return abrirBusca({ ...configBuscaFornecedor({ titulo, params, extras }), aoSelecionar, aoLimpar, temValor });
}
