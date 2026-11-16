import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";
import { seloAvaliacao } from "../../../helpers/selo_avaliacao.js";

const ATIVIDADES = {
    D: "Distribuidora",
    I: "Indústria",
    R: "Revendedora",
    P: "Prestadora de serviços",
    O: "O.N.G.",
    M: "Órgão púb. municipal",
    E: "Órgão púb. estadual",
    F: "Órgão púb. federal",
    U: "Outro",
};

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function telefoneValido(telefone) {
    const d = String(telefone ?? "").replace(/\D/g, "");
    return d.length >= 10 && !/^0+$/.test(d.slice(2)) ? telefone : "";
}

function colunaFornecedor(f) {
    const fantasia = String(f.nome_fantasia ?? "").trim();
    const razao = String(f.razao_social ?? "").trim();
    const titulo = /[\p{L}\p{N}]/u.test(fantasia) ? fantasia : razao;
    const sub = titulo !== razao && razao ? `<div class="grid-subtitulo">${escapar(razao)}</div>` : "";
    // Avaliação de fornecedores ligada: a classe ao lado do nome (sem avaliação, nada)
    const classe = f.avaliacao ? seloAvaliacao(f.avaliacao, { iqf: false, semAvaliacao: false }) : "";
    return `<div class="grid-titulo">${escapar(titulo)}${classe ? ` ${classe}` : ""}</div>${sub}`;
}

function colunaAcoes(f) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (002.03) o clique mostra o aviso em vez de abrir a edição; ▾ = "Mais ações" (utils/acoes.js)
    return `
        <div class="btn-group">
            <a href="${base}/general/providers/view/${f.codigo}" class="btn btn-sm btn-light border">Ver</a>
            <a ${linkPermitido(`${base}/general/providers/edit/${f.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>
            ${botaoMaisAcoes(itensMenu(f))}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    fornecedor: (f) => colunaFornecedor(f),
    cidade: (f) => escapar([f.cidade, f.estado].map((x) => String(x ?? "").trim()).filter(Boolean).join(" - ")),
    telefone: (f, c) => escapar(telefoneValido(f[c.dado])),
    atividade: (f) => escapar(ATIVIDADES[f.ativ_empr] || ""),
    avaliacao: (f, c) => seloAvaliacao({ ...(f.avaliacao || {}), classe: f[c.dado] || (f.avaliacao || {}).classe || "SEM" }, { iqf: false }),
    situacao: (f) => (f.ativo === "S" ? '<span class="badge badge-success">Ativo</span>' : '<span class="badge badge-secondary">Inativo</span>'),
};
// Colunas principais (1 a 3) são as últimas a ir para o "+"; as demais seguem a ordem escolhida (prioridadeColuna)
const PRIORIDADE = { fornecedor: 1, codigo: 4, cnpj: 5, cidade: 6, ativo: 7, telefone: 8, ativ_empr: 9 };
const DIREITA = new Set(["moeda", "quantidade"]);

function desenharCelula(c, f) {
    if (c.coluna === "codigo") return escapar(f.codigo);
    if (c.coluna === "cnpj") return `<span class="grid-numero">${escapar(f.cnpj)}</span>`;
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](f, c);
    return formatarValor(c, f[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-fornecedor" class="table grid-padrao">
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

/**
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/fornecedores, na ordem).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-providers").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    const inicial = colunas.findIndex((c) => c.coluna === "codigo") + 1 || colunas.findIndex((c) => c.ordem) + 1 || 1;

    const tabela = $("#datatable-fornecedor").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[inicial, "desc"]],
        language: { ...IDIOMA_DATATABLE, emptyTable: "Nenhum fornecedor encontrado", zeroRecords: "Nenhum fornecedor encontrado" },
        // Exportação fica no menu "Exportar" do cabeçalho (gerada no servidor com todos os registros filtrados)
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right" : c.tipo === "data" || c.coluna === "codigo" ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "desc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "codigo", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };

            api_get("/fornecedor/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((f) => [f.codigo, ...colunas.map((c) => desenharCelula(c, f)), colunaAcoes(f)]),
                    });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os fornecedores. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

export { criarListagem, ATIVIDADES };
