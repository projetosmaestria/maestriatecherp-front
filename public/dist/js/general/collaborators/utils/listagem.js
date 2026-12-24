import { botaoMaisAcoes, escapar } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";
import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";

/*
 * Grid da listagem de colaboradores (GET /colaborador com as colunas escolhidas pelo usuário). Não confundir com
 * utils/datatable.js, que outras telas usam como modal de busca de colaboradores.
 */

export const TIPOS = { V: "Vendedor", F: "Funcionário", I: "Indicação", T: "Técnico", P: "Professor" };
const digitos = (t) => String(t || "").replace(/\D/g, "");
export const telefoneValido = (t) => { const d = digitos(t); return d.length >= 10 && !/^0+$/.test(d.slice(2)) ? String(t).trim() : ""; };
const vazio = '<span class="grid-subtitulo">—</span>';
const sim = (v) => String(v || "").trim().toUpperCase() === "S";

function colunaAcoes(c) {
    const base = window.base_url || "";
    const editar = `<a ${linkPermitido(`${base}/general/collaborators/edit/${c.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${base}/general/collaborators/view/${c.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
            ${botaoMaisAcoes(itensMenu(c))}
        </div>`;
}

export function seloSituacao(c) {
    if (!sim(c.ativo)) return '<span class="badge badge-secondary">Inativo</span>';
    if (sim(c.bloqueado)) return '<span class="badge badge-purple" style="background:#6f42c1;color:#fff">Bloqueado</span>';
    return '<span class="badge badge-success">Ativo</span>';
}

export function seloAcesso(c) {
    // Usuário de integração da API (Parâmetros > Parâmetros da API): não faz login; o dado vem com a coluna "Usuário de integração"
    if (sim(c.integracao || c.col_integracao)) return '<span class="badge badge-info" title="Usado por um token de integração da API; não faz login">Integração</span>';
    if (!sim(c.acesso)) return '<span class="grid-subtitulo">Sem acesso</span>';
    // Contador da empresa (Mais ações > Acesso do contador)
    if (sim(c.contador) || (c.acesso_info && c.acesso_info.contador)) return '<span class="badge badge-info" title="Entra só pela conta MaestriaTech, nas telas fiscais e contábeis">Contador</span>';
    return sim(c.supervisor) ? '<span class="badge badge-warning">Supervisor</span>' : '<span class="badge badge-light border">Usuário</span>';
}

const DESENHOS = {
    colaborador: (c) => `<div class="grid-titulo">${escapar(c.nome) || "—"}</div><div class="grid-subtitulo">${escapar(c.apelido)}</div>`,
    tipo_colab: (c) => escapar(TIPOS[c.tipo] || c.tipo || "—"),
    telefone: (c, col) => { const t = telefoneValido(c[col.dado]); return t ? `<span class="grid-numero">${escapar(t)}</span>` : vazio; },
    cidade: (c) => (c.cidade ? `${escapar(c.cidade)}${c.estado ? ` <span class="grid-subtitulo">${escapar(c.estado)}</span>` : ""}` : vazio),
    acesso: (c) => seloAcesso(c),
    situacao: (c) => seloSituacao(c),
};
const PRIORIDADE = { colaborador: 1, ativo: 4, acesso: 5, telefone: 6, tipo: 7 };

function desenharCelula(col, c) {
    if (DESENHOS[col.tipo]) return DESENHOS[col.tipo](c, col);
    if (col.coluna === "cpf") return c.cpf ? `<span class="grid-numero">${escapar(c.cpf)}</span>` : vazio;
    return formatarValor(col, c[col.dado]);
}

const DIREITA = new Set(["moeda", "quantidade"]);

export function criarListagem({ getFiltros, aoCarregar, colunas, aoReceber }) {
    $("#datatable-list-collaborators").html(`
        <table id="datatable-colaboradores-lista" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
            <tbody></tbody>
        </table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const indiceNome = colunas.findIndex((c) => c.coluna === "colaborador") + 1;

    const tabela = $("#datatable-colaboradores-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[indiceNome || 1, "asc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right" : ["data", "telefone"].includes(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: colunas.length + 1, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: indiceNome, dir: "asc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "nome", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };
            api_get("/colaborador/", params)
                .then((r) => {
                    const lista = r && Array.isArray(r.data) ? r.data : [];
                    const total = r && r.total ? parseInt(r.total, 10) : 0;
                    if (aoReceber) aoReceber(lista);
                    callback({
                        draw: data.draw, recordsTotal: total, recordsFiltered: total,
                        data: lista.map((c) => [c.codigo, ...colunas.map((col) => desenharCelula(col, c)), colunaAcoes(c)]),
                    });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os colaboradores. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}
