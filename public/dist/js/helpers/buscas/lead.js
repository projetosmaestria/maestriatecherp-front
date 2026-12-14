import { abrirBusca } from "../modal_busca.js";

/*
 * Busca de lead do CRM única do Maestria ERP (molde de helpers/buscas/cliente.js): toda tela que escolhe um lead usa este
 * módulo. Começou no "Indicado por" do cadastro de leads. Lista leve de GET /crm_lead/busca (mesma visibilidade da
 * listagem: sem a 191.11 só os leads do usuário; sem a 191.12 sem os vencidos).
 *
 *   buscarLead({ titulo, params, aoSelecionar, aoLimpar, temValor })   abre o modal
 *   configBuscaLead({ titulo, params })   só a configuração, para telas que já têm um "campo de busca" próprio
 *   itemLead(r)    cartão do resultado (nome em destaque, e-mail e telefone, evento e o selo de convertido)
 *   nomeLead(r) / textoLead(r)   nome e o texto "código - nome" gravado no campo da tela
 */

const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
const convertido = (r) => r && (r.convertido === true || r.convertido === "S" || r.convertido === "True");

export const nomeLead = (r) => textoValido(r && r.nome) || (r && r.codigo ? `Lead ${r.codigo}` : "");
export const textoLead = (r) => `${r.codigo} - ${nomeLead(r)}`;

export function itemLead(r) {
    return {
        codigo: r.codigo,
        titulo: nomeLead(r),
        subtitulo: textoValido(r.evento) ? `Evento: ${textoValido(r.evento)}` : "",
        detalhes: [
            { icone: "fa-envelope", texto: textoValido(r.email) },
            { icone: "fa-phone-alt", texto: textoValido(r.telefone) },
            { icone: "fa-hashtag", texto: `nº ${r.codigo}` },
        ],
        selo: convertido(r) ? { texto: "Convertido", cor: "success" } : null,
    };
}

export function configBuscaLead({ titulo = "Selecionar lead", params = {} } = {}) {
    return {
        titulo,
        endpoint: "/crm_lead/busca",
        params,
        placeholder: "Nome, código, telefone ou e-mail",
        // Lista grande: mais recentes sem busca; ordem alfabética enquanto busca
        ordem: { campo: "codigo", ordem: "desc" },
        ordemBusca: { campo: "nome", ordem: "asc" },
        item: itemLead,
    };
}

export function buscarLead({ titulo, params, aoSelecionar, aoLimpar, temValor } = {}) {
    return abrirBusca({ ...configBuscaLead({ titulo, params }), aoSelecionar, aoLimpar, temValor });
}
