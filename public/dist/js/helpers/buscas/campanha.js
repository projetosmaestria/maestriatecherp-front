import { abrirBusca } from "../modal_busca.js";

/*
 * Busca de campanha do CRM única do Maestria ERP (CRM e BI > Cadastros > Campanhas, API /crm_campanha): toda tela que
 * escolhe uma campanha usa este módulo, para o modal ser igual em todo lugar.
 *
 *   buscarCampanha({ titulo, aoSelecionar, aoLimpar, temValor, params })   abre o modal (só as ativas por padrão)
 *   configBuscaCampanha({ titulo, params })   só a configuração, para telas com "campo de busca" próprio
 *   itemCampanha(r)    cartão do resultado (descrição, período e vigência)
 *   textoCampanha(r)   "código - descrição", o texto gravado no campo da tela
 * params: filtros do /crm_campanha/ ({ situacao: "S" } por padrão; { situacao: "" } inclui as inativas).
 */

const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
const VIGENCIAS = { vigente: { texto: "Em andamento", cor: "success" }, futuro: { texto: "Ainda não começou", cor: "info" }, encerrado: { texto: "Encerrada", cor: "secondary" } };

export const textoCampanha = (r) => (r && r.codigo ? `${r.codigo} - ${r.descricao || ""}` : "");

export function itemCampanha(r) {
    const periodo = [dataBr(r.data_inicial), dataBr(r.data_final)].filter(Boolean).join(" a ");
    return {
        codigo: r.codigo,
        titulo: r.descricao || `Campanha ${r.codigo}`,
        subtitulo: "",
        detalhes: [
            { icone: "fa-calendar-alt", texto: periodo },
        ],
        selo: r.ativo === "N" ? { texto: "Inativa", cor: "secondary" } : VIGENCIAS[r.vigencia] || null,
    };
}

/** Configuração do modal de busca de campanha (mais recentes primeiro; ordem alfabética durante a busca). */
export function configBuscaCampanha({ titulo = "Selecionar campanha", params = { situacao: "S" } } = {}) {
    return {
        titulo,
        endpoint: "/crm_campanha/",
        params,
        placeholder: "Descrição ou código",
        ordem: { campo: "data_inicial", ordem: "desc" },
        ordemBusca: { campo: "descricao", ordem: "asc" },
        item: itemCampanha,
    };
}

/** Abre o modal de busca de campanha. */
export function buscarCampanha({ titulo, params, aoSelecionar, aoLimpar, temValor } = {}) {
    return abrirBusca({ ...configBuscaCampanha({ titulo, params }), aoSelecionar, aoLimpar, temValor });
}
