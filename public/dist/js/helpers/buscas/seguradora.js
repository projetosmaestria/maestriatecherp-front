import { abrirBusca } from "../modal_busca.js";

/*
 * Busca de seguradora compartilhada do Maestria ERP (Venda e Faturamento > Seguradoras, GET /seguradora), no molde de
 * helpers/buscas/cliente.js. Começou no cadastro de MDF-e.
 *
 *   buscarSeguradora({ titulo, aoSelecionar, aoLimpar, temValor })   abre o modal
 *   configBuscaSeguradora({ titulo })   só a configuração
 *   itemSeguradora(s) / textoSeguradora(s)   cartão e o texto "código - nome"
 */

const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
export const textoSeguradora = (s) => `${s.codigo} - ${textoValido(s.nome)}`;

export function itemSeguradora(s) {
    return {
        codigo: s.codigo,
        titulo: textoValido(s.nome) || `Seguradora ${s.codigo}`,
        subtitulo: textoValido(s.cnpj) ? `CNPJ ${s.cnpj}` : "",
        detalhes: [
            { icone: "fa-user", texto: textoValido(s.nome_responsavel) },
            { icone: "fa-file-contract", texto: textoValido(s.numero_apolice) ? `apólice ${s.numero_apolice}` : "" },
            { icone: "fa-stamp", texto: textoValido(s.numero_averbacao) ? `averbação ${s.numero_averbacao}` : "" },
        ],
    };
}

export function configBuscaSeguradora({ titulo = "Selecionar seguradora" } = {}) {
    return {
        titulo,
        endpoint: "/seguradora",
        params: {},
        placeholder: "Nome, CNPJ, responsável ou código",
        ordem: { campo: "nome", ordem: "asc" },
        item: itemSeguradora,
    };
}

export function buscarSeguradora({ titulo, aoSelecionar, aoLimpar, temValor } = {}) {
    return abrirBusca({ ...configBuscaSeguradora({ titulo }), aoSelecionar, aoLimpar, temValor });
}
