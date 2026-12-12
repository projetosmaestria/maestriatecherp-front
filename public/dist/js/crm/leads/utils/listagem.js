import { botaoMaisAcoes, escapar, dataBr } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";
import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import {
    seloProbabilidade, seloCor, seloConvertido, seloVencido, seloDuplicado, seloRetorno, textoValido, telefoneValido, rota, vencido, convertido,
} from "./comum.js";

function colunaAcoes(l) {
    // Sem a permissão Alterar (191.03) o clique mostra o aviso em vez de abrir a edição
    const editar = `<a ${linkPermitido(rota(`/edit/${l.codigo}`), "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${rota(`/view/${l.codigo}`)}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
            ${botaoMaisAcoes(itensMenu(l))}
        </div>`;
}

const vazio = '<span class="grid-subtitulo">—</span>';

// Desenho das colunas próprias da tela (pela chave da coluna ou pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    codigo: (l) => `<span class="grid-numero">${escapar(l.codigo)}</span>`,
    lead: (l) => {
        const contato = [textoValido(l.email), telefoneValido(l.telefone)].filter(Boolean).map(escapar).join(" · ");
        const selos = [seloConvertido(l), seloVencido(l), seloDuplicado(l)].filter(Boolean).join(" ");
        return `<div class="grid-titulo">${escapar(textoValido(l.nome) || `Lead ${l.codigo}`)} ${selos}</div>${contato ? `<div class="grid-subtitulo">${contato}</div>` : ""}`;
    },
    fase: (l) => `${seloCor(l.fase, l.fase_cor)}${l.estrategia ? `<div class="grid-subtitulo">${escapar(l.estrategia)}</div>` : ""}`,
    situacao_lead: (l) => seloCor(l.situacao, l.situacao_cor),
    probabilidade: (l) => seloProbabilidade(l.probabilidade),
    convertido: (l) => (convertido(l) ? seloConvertido(l) : '<span class="grid-subtitulo">Não</span>'),
    vencimento: (l) => {
        const d = dataBr(l.vencimento);
        if (!d || String(l.vencimento).slice(0, 4) <= "1900") return vazio;
        return vencido(l) && !convertido(l) ? `<span class="text-danger font-weight-bold" title="Lead vencido">${d}</span>` : d;
    },
    retorno: (l) => seloRetorno(l.proximo_retorno, l.retorno_concluido) || vazio,
    origem: (l) => `${escapar(l.evento || "") || "—"}${l.midia ? `<div class="grid-subtitulo">${escapar(l.midia)}</div>` : ""}`,
};
// Chave da coluna → desenho (quando o catálogo usa um tipo genérico para elas)
const POR_CHAVE = { codigo: "codigo", lead: "lead", nome: "lead", fase: "fase", situacao: "situacao_lead", probabilidade: "probabilidade", convertido: "convertido", vencimento: "vencimento", proximo_retorno: "retorno", retorno: "retorno", evento: "origem" };
// Colunas principais (1 a 3) são as últimas a ir para o "+"; as demais seguem a ordem escolhida (prioridadeColuna)
const PRIORIDADE = { lead: 1, nome: 1, fase: 4, situacao: 5, vencimento: 6, codigo: 7 };
const DIREITA = new Set(["moeda", "quantidade"]);

const desenho = (c) => DESENHOS[c.tipo] || DESENHOS[POR_CHAVE[c.coluna]] || null;

function desenharCelula(c, l) {
    const d = desenho(c);
    if (d) return d(l);
    const valor = l[`col_${c.coluna}`] !== undefined ? l[`col_${c.coluna}`] : l[c.dado];
    return formatarValor(c, valor);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-leads-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/crm_leads, na ordem).
 * aoCarregar(total): resumo dos filtros. Devolve { tabela, ordenacao }.
 */
function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-leads").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    // Mais recentes primeiro (pelo código), como o desktop
    const inicial = colunas.findIndex((c) => c.coluna === "codigo");

    const tabela = $("#datatable-leads-lista").DataTable({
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
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => {
                const tipo = (desenho(c) && (POR_CHAVE[c.coluna] || c.tipo)) || c.tipo;
                return {
                    targets: i + 1,
                    orderable: !!c.ordem,
                    responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                    className: DIREITA.has(c.tipo) ? "text-right text-nowrap"
                        : ["codigo", "data", "probabilidade", "situacao_lead", "convertido", "vencimento", "retorno"].includes(tipo) ? "text-nowrap"
                            : tipo === "lead" ? "grid-quebra" : "",
                };
            }),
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

            api_get("/crm_lead/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((l) => [l.codigo, ...colunas.map((c) => desenharCelula(c, l)), colunaAcoes(l)]),
                    });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os leads. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

export { criarListagem };
