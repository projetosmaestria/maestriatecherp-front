import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";
import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";

/*
 * Grid da listagem de Parâmetros > Empresas (GET /empresa/lista), com as colunas escolhidas pelo usuário.
 * (utils/datatable.js continua sendo o modal de busca de empresas usado por outras telas — não mexa nele.)
 */

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const vazio = '<span class="grid-subtitulo">—</span>';
const telefoneValido = (t) => { const d = String(t || "").replace(/\D/g, ""); return d.length >= 10 && !/^0+$/.test(d.slice(2)) ? String(t).trim() : ""; };

function colunaAcoes(e) {
    const base = window.base_url || "";
    const editar = `<a ${linkPermitido(`${base}/param/companies/edit/${e.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${base}/param/companies/view/${e.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
            ${botaoMaisAcoes(itensMenu(e))}
        </div>`;
}

const DESENHOS = {
    empresa: (e) => {
        const nome = e.nome_fantasia || e.razao_social;
        const selos = e.empresa_login ? ' <span class="badge badge-info" title="Empresa do CNPJ usado no login">Login</span>' : "";
        const sub = [e.razao_social && e.razao_social !== nome ? e.razao_social : "", `Cód. ${e.codigo}`].filter(Boolean).map(escapar).join(" · ");
        return `<div class="grid-titulo">${escapar(nome)}${selos}</div><div class="grid-subtitulo">${sub}</div>`;
    },
    cnpj: (e) => (e.cnpj ? `<div class="grid-numero">${escapar(e.cnpj)}</div>${e.inscricao ? `<div class="grid-subtitulo">IE ${escapar(e.inscricao)}</div>` : ""}` : vazio),
    cidade: (e) => (e.cidade ? `${escapar(e.cidade)}${e.estado ? ` - ${escapar(e.estado)}` : ""}${telefoneValido(e.telefone) ? `<div class="grid-subtitulo">${escapar(telefoneValido(e.telefone))}</div>` : ""}` : vazio),
    situacao: (e) => (e.situacao === "I" ? '<span class="badge badge-secondary">Inativa</span>' : '<span class="badge badge-success">Ativa</span>'),
};
const PRIORIDADE = { empresa: 1, situacao: 4, cnpj: 5, cidade: 6 };
const DIREITA = new Set(["moeda", "quantidade"]);

function desenharCelula(c, e) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](e);
    if (c.coluna === "telefone") return escapar(telefoneValido(e.telefone)) || vazio;
    return formatarValor(c, e[c.dado]);
}

function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-companies").html(`
        <table id="datatable-empresas-lista" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
            <tbody></tbody>
        </table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });

    const tabela = $("#datatable-empresas-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[1, "asc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right" : ["cnpj", "data"].includes(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: colunas.length + 1, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: 1, dir: "asc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "nome", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };
            api_get("/empresa/lista", params)
                .then((r) => {
                    const lista = r && Array.isArray(r.data) ? r.data : [];
                    const total = r && r.total ? parseInt(r.total, 10) : 0;
                    callback({ draw: data.draw, recordsTotal: total, recordsFiltered: total, data: lista.map((e) => [e.codigo, ...colunas.map((c) => desenharCelula(c, e)), colunaAcoes(e)]) });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar as empresas. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

export { criarListagem };
