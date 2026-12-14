import { botaoMaisAcoes, escapar, dataBr } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";
import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { seloProbabilidade, seloCor, seloSituacao, nomeCliente, resumoTexto, atrasada, rota } from "./comum.js";

function colunaAcoes(o) {
    // Sem a permissão Alterar (190.03) o clique mostra o aviso em vez de abrir a edição
    const editar = `<a ${linkPermitido(rota(`/edit/${o.codigo}`), "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${rota(`/view/${o.codigo}`)}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
            ${botaoMaisAcoes(itensMenu(o))}
        </div>`;
}

const vazio = '<span class="grid-subtitulo">—</span>';

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    codigo: (o) => `<span class="grid-numero">${escapar(o.codigo)}</span>`,
    oportunidade: (o) => {
        const cliente = nomeCliente(o);
        const local = [o.cliente_cidade, o.cliente_uf].filter(Boolean).join(" - ");
        return `<div class="grid-titulo">${escapar(resumoTexto(o.descricao, 90)) || "—"}</div><div class="grid-subtitulo">${escapar(cliente)}${local ? ` · ${escapar(local)}` : ""}</div>`;
    },
    fase: (o) => `${seloCor(o.fase_nome, o.fase_cor)}${o.estrategia_nome ? `<div class="grid-subtitulo">${escapar(o.estrategia_nome)}</div>` : ""}`,
    status: (o) => seloCor(o.status_nome, o.status_cor),
    probabilidade: (o) => seloProbabilidade(o.probabilidade),
    situacao: (o) => seloSituacao(o),
};
// Colunas principais (1 a 3) são as últimas a ir para o "+"; as demais seguem a ordem escolhida (prioridadeColuna)
const PRIORIDADE = { oportunidade: 1, fase: 4, total: 5, situacao: 6, codigo: 7 };
const DIREITA = new Set(["moeda", "quantidade"]);

function desenharCelula(c, o) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](o);
    // Previsão de término vencida numa oportunidade aberta aparece em destaque
    if (c.coluna === "data_termino") {
        const d = dataBr(o.data_termino);
        return d ? `<span class="${atrasada(o) ? "text-danger font-weight-bold" : ""}" ${atrasada(o) ? 'title="Previsão de término vencida"' : ""}>${d}</span>` : vazio;
    }
    return formatarValor(c, o[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-oportunidades-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/crm_oportunidades, na ordem).
 * aoCarregar(total, totais): totais dos filtrados (produtos, serviços e total). Devolve { tabela, ordenacao }.
 */
function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-oportunidades").html(htmlTabela(colunas));
    const selecionavel = $(".tela").data("pode-excluir") !== 0;
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    // Mais recentes primeiro (pelo código), como o desktop
    const inicial = colunas.findIndex((c) => c.coluna === "codigo");

    const tabela = $("#datatable-oportunidades-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: inicial >= 0 ? [[inicial + 1, "desc"]] : [],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, visible: selecionavel, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["codigo", "data", "probabilidade", "situacao", "status"].includes(c.tipo) ? "text-nowrap" : c.tipo === "oportunidade" ? "grid-quebra" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : null;
            const params = {
                offset: data.start,
                limit: data.length,
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };
            if (ordem && ordenacao[ordem.column]) params.ordem = JSON.stringify([{ campo: ordenacao[ordem.column], ordem: ordem.dir }]);

            api_get("/crm_oportunidade/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((o) => [o.codigo, ...colunas.map((c) => desenharCelula(c, o)), colunaAcoes(o)]),
                    });
                    if (aoCarregar) aoCarregar(total, (response && response.totais) || null);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar as oportunidades. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

export { criarListagem };
