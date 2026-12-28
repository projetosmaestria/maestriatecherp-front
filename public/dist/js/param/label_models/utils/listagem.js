import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { menuModelo, lembrar } from "./acoes.js";

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const mm = (v) => Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 });

export const ORIGENS = { PEDIDO: "Pedido", FATURAMENTO: "Faturamento", CAIXA: "Caixa da separação", ENDERECO: "Endereço do estoque", CLIENTE: "Cliente (mala direta)", PRODUTO: "Produto (mala direta)", GRADE: "Grade (mala direta)", SERIE_LOTE: "Série/lote (mala direta)", VEICULO: "Veículo (mala direta)",
    ORDEM_SERVICO: "Ordem de serviço", RECEBIMENTO: "Recebimento", ENTRADA: "Entrada da operação", APONTAMENTO: "Apontamento da operação", ORDEM_PRODUCAO: "Ordem / lote de produção" };
export const UNIDADES = { DOCUMENTO: "Uma por documento", VOLUME: "Uma por volume", ITEM: "Uma por item", QUANTIDADE: "Uma por unidade" };
const COR_ORIGEM = { PEDIDO: "primary", FATURAMENTO: "success", CAIXA: "info", ENDERECO: "warning", CLIENTE: "secondary", PRODUTO: "dark", GRADE: "dark", SERIE_LOTE: "dark", VEICULO: "secondary",
    ORDEM_SERVICO: "primary", RECEBIMENTO: "success", ENTRADA: "info", APONTAMENTO: "info", ORDEM_PRODUCAO: "info" };

export function selos(m) {
    return [
        m.sistema === "S" ? '<span class="badge badge-light border" title="Modelo pronto do sistema: para mudar o layout, use Copiar">Sistema</span>' : "",
        m.padrao === "S" ? '<span class="badge badge-primary" title="Modelo já selecionado na geração">Padrão</span>' : "",
        m.ativo === "N" ? '<span class="badge badge-secondary">Inativo</span>' : "",
    ].filter(Boolean).join(" ");
}

function colunaAcoes(m) {
    const base = window.base_url || "";
    const editar = m.sistema === "S"
        ? ""
        : `<a ${linkPermitido(`${base}/param/label_models/edit/${m.id}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${base}/param/label_models/view/${m.id}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
            ${botaoMaisAcoes(menuModelo(m))}
        </div>`;
}

// Colunas próprias da tela (tipos do catálogo GET /grid_preferencia/modelos_etiqueta)
const DESENHOS = {
    modelo: (m) => `<div class="grid-titulo">${escapar(m.nome)} ${selos(m)}</div>${m.descricao ? `<div class="grid-subtitulo">${escapar(m.descricao)}</div>` : ""}`,
    origem: (m) => `<span class="badge badge-${COR_ORIGEM[m.origem] || "secondary"}">${escapar(ORIGENS[m.origem] || m.origem)}</span>`,
    unidade: (m) => escapar(UNIDADES[m.unidade] || m.unidade),
    midia: (m) => `<div>${escapar(m.gabarito_nome)}</div><div class="grid-subtitulo grid-numero">${m.midia ? `${mm(m.midia.etiqueta.largura)} × ${mm(m.midia.etiqueta.altura)} mm${m.midia.colunas * m.midia.linhas > 1 ? ` · ${m.midia.colunas} × ${m.midia.linhas}` : ""}` : ""}</div>`,
    empresa: (m) => (m.filial ? `<span class="grid-numero">${escapar(m.filial)}</span> ${escapar(m.filial_nome || "")}` : '<span class="grid-subtitulo">Todas</span>'),
    situacao: (m) => (m.ativo === "N" ? '<span class="badge badge-secondary">Inativo</span>' : '<span class="badge badge-success">Ativo</span>'),
    codigo: (m) => `<span class="grid-numero">${escapar(m.id)}</span>`,
    contagem: (m, c) => (Number(m[c.dado]) ? `<span class="grid-numero">${Number(m[c.dado]).toLocaleString("pt-BR")}</span>` : '<span class="grid-subtitulo">Nenhuma</span>'),
};
const PRIORIDADE = { nome: 1, origem: 3 };
const DIREITA = new Set(["moeda", "quantidade", "contagem"]);

function htmlTabela(colunas) {
    return `
        <table id="datatable-modelos-lista" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
            <tbody></tbody>
        </table>`;
}

/** Grid com as colunas escolhidas; devolve { tabela, ordenacao } (índice da coluna -> campo de ordenação da API). */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-label_models").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const colunaInicial = Math.max(colunas.findIndex((c) => c.coluna === "nome"), 0) + 1;

    const tabela = $("#datatable-modelos-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[colunaInicial, "asc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 4 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["codigo", "data", "origem", "situacao"].includes(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: colunas.length + 1, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: colunaInicial, dir: "asc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "nome", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };
            api_get("/etiquetas/modelos", params)
                .then((r) => {
                    const lista = r && Array.isArray(r.data) ? r.data : [];
                    const total = r && r.total ? parseInt(r.total, 10) : 0;
                    lista.forEach(lembrar);
                    callback({
                        draw: data.draw, recordsTotal: total, recordsFiltered: total,
                        data: lista.map((m) => [m.id, ...colunas.map((c) => (DESENHOS[c.tipo] ? DESENHOS[c.tipo](m, c) : formatarValor(c, m[c.dado]))), colunaAcoes(m)]),
                    });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os modelos de etiqueta. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}
