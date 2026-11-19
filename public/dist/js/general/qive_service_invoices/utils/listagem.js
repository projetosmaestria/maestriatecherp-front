import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { escapar } from "../../../helpers/acoes_registro.js";
import { consultarApi } from "../../qive_invoices/utils/listagem.js";

/*
 * Grid das Notas Fiscais de Serviço Qive (GET /nfse_qive), com as colunas escolhidas pelo usuário
 * (GET /grid_preferencia/nfse_qive). A API guarda a consulta da Qive por alguns minutos: as páginas, a busca e a
 * ordem não chamam a Qive de novo. A 1ª coluna (escondida) é o id da nota na Qive, que abre a prévia.
 */

export { consultarApi };

/** Selo da nota cancelada (só o ABRASF informa) ou do XML que a tela não conseguiu ler. */
export const seloNota = (r) => {
    if (r.cancelada) return ' <span class="selo-nfse selo-cancelada">Cancelada</span>';
    if (r.layout === "desconhecido") return ' <span class="selo-nfse" title="O XML desta nota não está no padrão nacional nem no ABRASF: baixe o XML para ver">XML não lido</span>';
    return "";
};

const vazio = '<span class="grid-subtitulo">—</span>';
const parte = (nome, doc) => `<div>${escapar(nome) || vazio}</div>${doc ? `<div class="grid-subtitulo">${escapar(doc)}</div>` : ""}`;
const VALORES = {
    numero: (r) => `<span class="grid-numero">${escapar(r.numero) || "—"}</span>${seloNota(r)}`,
    prestador: (r) => `<div class="grid-titulo">${escapar(r.prestador) || "—"}</div><div class="grid-subtitulo">${escapar(r.prestador_doc)}</div>`,
    tomador: (r) => parte(r.tomador, r.tomador_doc),
    intermediario: (r) => parte(r.intermediario, r.intermediario_doc),
    discriminacao: (r) => (r.discriminacao ? `<div class="grid-servico small" title="${escapar(r.discriminacao)}">${escapar(r.discriminacao)}</div>` : vazio),
    iss_retido: (r) => (r.iss_retido ? '<span class="badge badge-light border">Sim</span>' : "Não"),
    id: (r) => `<span class="small id-qive">${escapar(r.id)}</span>`,
    chave_nfse: (r) => (r.chave_nfse ? `<span class="small id-qive">${escapar(r.chave_nfse)}</span>` : vazio),
};
const PRIORIDADE = { prestador: 1, valor: 2, numero: 3, emissao: 4, tomador: 5, discriminacao: 6 };
const DIREITA = new Set(["numero", "moeda"]);

const desenharCelula = (c, r) => (VALORES[c.coluna] ? VALORES[c.coluna](r) : formatarValor(c, r[c.dado]));

/**
 * Cria a grid. getFiltros() devolve os filtros da consulta e da lista; atualizar() diz (uma vez) se a Qive deve ser
 * consultada de novo. aoCarregar(resposta) e aoFalhar(resultado) atualizam o resumo e os avisos da tela.
 */
export function criarListagem({ getFiltros, atualizar, aoCarregar, aoFalhar, colunas }) {
    $("#grid-lista").html(`
        <table id="datatable-nfse-qive" class="table grid-padrao">
            <thead><tr><th>Id</th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}</tr></thead>
            <tbody></tbody>
        </table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    let ultimoPedido = 0;
    const tabela = $("#datatable-nfse-qive").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, pageLength: 50,
        lengthMenu: [[25, 50, 100, 300], [25, 50, 100, 300]], order: [], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, visible: false, orderable: false },
            ...colunas.map((c, i) => ({
                targets: i + 1, orderable: !!c.ordem, responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : c.tipo === "data" ? "text-nowrap" : "",
            })),
        ],
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0];
            const params = { ...getFiltros(), offset: data.start, limit: data.length };
            if (ordem && ordenacao[ordem.column]) params.ordem = JSON.stringify([{ campo: ordenacao[ordem.column], ordem: ordem.dir }]);
            if (atualizar()) params.atualizar = 1;
            const pedido = ++ultimoPedido;
            consultarApi("/nfse_qive/", params).then((r) => {
                if (pedido !== ultimoPedido) return;
                if (!r.ok) {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    aoFalhar(r);
                    return;
                }
                const itens = Array.isArray(r.dados.data) ? r.dados.data : [];
                callback({ draw: data.draw, recordsTotal: r.dados.total, recordsFiltered: r.dados.total, data: itens.map((n) => [n.id, ...colunas.map((c) => desenharCelula(c, n))]) });
                aoCarregar(r.dados);
            });
        },
    });
    return { tabela, ordenacao };
}
