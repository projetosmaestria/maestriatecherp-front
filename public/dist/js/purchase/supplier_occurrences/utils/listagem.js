import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { escapar, botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { itensMenu } from "./acoes.js";

/*
 * Grid de Compras > Ocorrências de fornecedor, com as colunas escolhidas pelo usuário (catálogo de
 * GET /grid_preferencia/fornecedor_ocorrencia). Tipos próprios da tela: fornecedor, tipo_ocorrencia (selo colorido,
 * com a gravidade da não conformidade) e situacao (aberta, prazo vencido, encerrada). Clique na linha abre a prévia
 * (utils/detalhe.js) e o botão ao lado de "Ver", o menu "Mais ações" (utils/acoes.js).
 */

export const TIPOS = {
    RECLAMACAO: { texto: "Reclamação", classe: "reclamacao" },
    NAO_CONFORMIDADE: { texto: "Não conformidade", classe: "nao-conformidade" },
    FRAUDE: { texto: "Fraude", classe: "fraude" },
    ELOGIO: { texto: "Elogio", classe: "elogio" },
    AUDITORIA: { texto: "Auditoria", classe: "auditoria" },
};

const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
export const nomeFornecedor = (r) => textoValido(r.fornecedor_nome) || textoValido(r.fornecedor_razao) || `Fornecedor ${r.fornecedor}`;
const base = () => window.base_url || "";
export const urlOcorrencia = (id, modo = "view") => `${base()}/purchase/supplier_occurrences/${modo}/${encodeURIComponent(id)}`;

/** Selo do tipo (com a gravidade da não conformidade e o aviso de eliminatória). */
export function seloTipo(r) {
    const t = TIPOS[r.tipo] || { texto: r.tipo, classe: "auditoria" };
    const gravidade = r.tipo === "NAO_CONFORMIDADE" && r.gravidade_rotulo ? ` ${String(r.gravidade_rotulo).toLowerCase()}` : "";
    const titulo = r.eliminatoria ? "Eliminatória: o fornecedor vai para a classe D" : "";
    return `<span class="fo-tipo fo-tipo-${t.classe}"${titulo ? ` title="${escapar(titulo)}"` : ""}>${escapar(t.texto + gravidade)}${r.eliminatoria ? ' <i class="fas fa-ban" aria-hidden="true"></i>' : ""}</span>`;
}

/** Selo da situação: aberta, aberta com prazo vencido ou encerrada. */
export function seloSituacao(r) {
    if (r.situacao === "E") return '<span class="badge badge-secondary">Encerrada</span>';
    if (r.atrasada) return '<span class="badge badge-danger" title="O prazo do plano de ação já passou">Prazo vencido</span>';
    return '<span class="badge badge-warning">Aberta</span>';
}

function colunaAcoes(r) {
    return `
        <div class="btn-group">
            <a href="${urlOcorrencia(r.id)}" class="btn btn-sm btn-light border" title="Ver a ocorrência">Ver</a>
            ${r.situacao === "A" ? `<a ${linkPermitido(urlOcorrencia(r.id, "edit"), "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>` : ""}
            ${botaoMaisAcoes(itensMenu(r))}
        </div>`;
}

const DESENHOS = {
    fornecedor: (r) => {
        const razao = textoValido(r.fornecedor_razao);
        const sub = [razao && razao !== nomeFornecedor(r) ? escapar(razao) : "", r.fornecedor_cidade_uf ? escapar(r.fornecedor_cidade_uf) : ""].filter(Boolean).join(" · ");
        return `<div class="grid-titulo">${escapar(nomeFornecedor(r))}</div><div class="grid-subtitulo">Ocorrência <span class="grid-numero">${escapar(r.id)}</span>${sub ? ` · ${sub}` : ""}</div>`;
    },
    tipo_ocorrencia: (r) => seloTipo(r),
    situacao: (r) => seloSituacao(r),
};
const PRIORIDADE = { fornecedor: 1, tipo: 2, situacao: 3 };
const DIREITA = new Set(["numero", "quantidade", "moeda"]);

function desenharCelula(c, r) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r, c);
    if (c.coluna === "pedido") return r.pedido ? `<span class="grid-numero">${escapar(r.pedido)}</span>` : '<span class="grid-subtitulo">—</span>';
    if (c.coluna === "descricao" || c.coluna === "plano_acao") return `<span class="fo-texto" title="${escapar(r[c.coluna === "descricao" ? "descricao" : "plano_acao"])}">${escapar(r[c.dado])}</span>`;
    return formatarValor(c, r[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-ocorrencias-lista" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    ${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

/** Cria a grid. Devolve { tabela, ordenacao } (índice da coluna -> campo da API). aoCarregar({ total, avaliacao_ativa }). */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-ocorrencias").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;

    const tabela = $("#datatable-ocorrencias-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        // Sem ordem escolhida a API ordena pela data mais recente
        order: [],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : (c.tipo === "data" || c.tipo === "situacao") ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : null;
            const params = { offset: data.start, limit: data.length, colunas: colunas.map((c) => c.coluna).join(","), ...getFiltros() };
            if (ordem && ordenacao[ordem.column]) params.ordem = JSON.stringify([{ campo: ordenacao[ordem.column], ordem: ordem.dir }]);

            api_get("/fornecedor_ocorrencia", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => [r.id, ...colunas.map((c) => desenharCelula(c, r)), colunaAcoes(r)]),
                    });
                    if (aoCarregar) aoCarregar({ total, avaliacao_ativa: !!(response && response.avaliacao_ativa) });
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar as ocorrências de fornecedor. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}
