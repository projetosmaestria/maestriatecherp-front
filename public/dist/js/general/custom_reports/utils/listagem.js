import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { escapar, botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { API, itensMenu, caminho } from "./acoes.js";

/* Grid de Meus relatórios: colunas escolhidas pelo usuário (GET /grid_preferencia/relatorios_personalizados). */

export const registros = new Map(); // relatórios já carregados, para o menu "Mais ações", a prévia e as ações em lote

export const selos = (r) => (r.compartilhado === "S" ? ' <span class="badge badge-info" title="Todos que acessam Meus relatórios podem abrir">Para todos</span>' : "")
    + (r.ativo === "N" ? ' <span class="badge badge-secondary">Inativo</span>' : "");
const cadeado = (r) => (r.bloqueado ? ` <a href="#" data-sem-permissao="${escapar(r.bloqueado)}" title="Falta permissão para abrir" aria-label="Falta permissão para abrir"><i class="fas fa-lock text-muted"></i></a>` : "");

// Desenho das colunas próprias da tela (tipos do catálogo da API); as demais usam formatarValor()
const DESENHOS = {
    relatorio: (r) => `<div class="grid-titulo">${escapar(r.nome)}${cadeado(r)}</div>${r.descricao ? `<div class="grid-subtitulo">${escapar(r.descricao)}</div>` : ""}`,
    fonte: (r) => escapar(r.fonte_nome),
    codigo: (r) => `<span class="grid-numero">${r.id}</span>`,
    situacao: (r) => (r.ativo === "N" ? '<span class="badge badge-secondary">Inativo</span>' : '<span class="badge badge-success">Ativo</span>'),
    contagem: (r, c) => `<span class="grid-numero">${(Number(r[c.dado]) || 0).toLocaleString("pt-BR")}</span>`,
};
const PRIORIDADE = { nome: 1, fonte: 4, dono: 5, compartilhado: 6, ativo: 7 };
const DIREITA = new Set(["moeda", "quantidade", "contagem"]);
const SEM_QUEBRA = new Set(["situacao", "data"]);

const desenharCelula = (c, r) => (DESENHOS[c.tipo] ? DESENHOS[c.tipo](r, c) : formatarValor(c, r[c.dado]));

const colunaAcoes = (r) => `
    <div class="btn-group">
        <a href="${caminho("view", r.id)}" class="btn btn-sm btn-light border">Abrir</a>
        ${botaoMaisAcoes(itensMenu(r))}
    </div>`;

/** Cria a grid com as colunas escolhidas. Devolve { tabela, ordenacao } (índice da coluna -> campo de ordenação da API). */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-relatorios").html(`
        <table id="datatable-relatorios-lista" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
            <tbody></tbody>
        </table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const doNome = colunas.findIndex((c) => c.coluna === "nome");
    const inicial = [Math.max(doNome, 0) + 1, "asc"];

    const tabela = $("#datatable-relatorios-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [inicial],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : SEM_QUEBRA.has(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: colunas.length + 1, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial[0], dir: inicial[1] };
            api_get(API, {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "nome", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            })
                .then((response) => {
                    if (typeof response === "string") throw new Error(response);
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    lista.forEach((r) => registros.set(String(r.id), r));
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => [r.id, ...colunas.map((c) => desenharCelula(c, r)), colunaAcoes(r)]),
                    });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os relatórios. Tente novamente.");
                });
        },
    });
    tabela.one("draw", () => {
        const fontes = document.fonts ? document.fonts.ready : Promise.resolve();
        fontes.then(() => requestAnimationFrame(() => tabela.columns.adjust().responsive.recalc()));
    });
    return { tabela, ordenacao };
}
