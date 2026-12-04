import { abrirBusca } from "../modal_busca.js";

/*
 * Busca de colaborador compartilhada do Maestria ERP (comprador, solicitante, vendedor...): modal igual em todas as telas
 * que a usam. Começou em Solicitações de compra; as telas antigas que montam a própria busca em "/colaborador/"
 * devem passar a usar este módulo quando forem revistas.
 *
 *   buscarColaborador({ titulo, params, aoSelecionar, aoLimpar, temValor })   abre o modal (ativos por padrão)
 *   configBuscaColaborador({ titulo, params })   só a configuração
 *   itemColaborador(r) / textoColaborador(r)     cartão e o texto "código - nome" gravado no campo
 */

const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
export const nomeColaborador = (r) => textoValido(r && r.nome) || textoValido(r && r.apelido) || (r && r.codigo ? `Colaborador ${r.codigo}` : "");
export const textoColaborador = (r) => `${r.codigo} - ${nomeColaborador(r)}`;

export function itemColaborador(r) {
    const nome = nomeColaborador(r);
    const apelido = textoValido(r.apelido);
    return {
        codigo: r.codigo,
        titulo: nome,
        subtitulo: apelido && apelido.toUpperCase() !== nome.toUpperCase() ? apelido : "",
        detalhes: [{ icone: "fa-envelope", texto: textoValido(r.email) }, { icone: "fa-phone-alt", texto: textoValido(r.celular) || textoValido(r.telefone) }],
        selo: r.ativo === "N" ? { texto: "Inativo", cor: "secondary" } : null,
    };
}

export function configBuscaColaborador({ titulo = "Selecionar colaborador", params = { ativo: "S" } } = {}) {
    return {
        titulo,
        endpoint: "/colaborador/",
        params,
        placeholder: "Nome, apelido ou código",
        ordem: { campo: "nome", ordem: "asc" },
        item: itemColaborador,
    };
}

export function buscarColaborador({ titulo, params, aoSelecionar, aoLimpar, temValor } = {}) {
    return abrirBusca({ ...configBuscaColaborador({ titulo, params }), aoSelecionar, aoLimpar, temValor });
}
