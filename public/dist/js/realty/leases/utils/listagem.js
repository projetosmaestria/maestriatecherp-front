import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar, dataBr, moeda } from "../../../helpers/acoes_registro.js";
import { documento } from "../../../helpers/buscas/cliente.js";
import { itensMenu } from "./acoes.js";

/*
 * Grid da listagem de contratos de locação, com as colunas escolhidas pelo usuário (catálogo de
 * GET /grid_preferencia/locacoes). Clique na linha abre a prévia (index.js); duplo clique ou Enter abre o contrato.
 */

export const SITUACOES = {
    A: '<span class="badge badge-success">Ativo</span>',
    I: '<span class="badge badge-secondary">Inativo</span>',
    C: '<span class="badge badge-danger">Cancelado</span>',
};
const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
const dataValida = (d) => (d && String(d).slice(0, 4) > "1900" ? d : "");

/** Dias até o fim da vigência (negativo = vencida). */
export function diasParaVencer(fim) {
    if (!dataValida(fim)) return null;
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    return Math.round((new Date(`${String(fim).slice(0, 10)}T00:00:00`) - hoje) / 86400000);
}

/** Período com o selo de vencido / a vencer (só para contratos ativos). */
export function vigencia(r) {
    const periodo = [dataBr(r.vigencia_inicial), dataBr(r.vigencia_final)].filter(Boolean).join(" a ") || "—";
    const dias = r.situacao === "A" ? diasParaVencer(r.vigencia_final) : null;
    let selo = "";
    if (dias !== null && dias < 0) selo = '<span class="badge badge-danger">Vencida</span>';
    else if (dias === 0) selo = '<span class="badge badge-warning">Vence hoje</span>';
    else if (dias !== null && dias <= 90) selo = `<span class="badge badge-warning">Vence em ${dias} dia${dias === 1 ? "" : "s"}</span>`;
    return `<div class="text-nowrap">${periodo}</div>${selo ? `<div>${selo}</div>` : ""}`;
}

export const nomeLocatario = (r) => textoValido(r.locatario_nome) || textoValido(r.locatario_fantasia) || `Cliente ${r.locatario}`;

export function aprovacao(r) {
    return dataValida(r.data_aprovacao)
        ? `<span class="text-nowrap">${dataBr(r.data_aprovacao)}</span>`
        : '<span class="badge badge-warning">Pendente</span>';
}

function colunaAcoes(r) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (449.03) o clique mostra o aviso em vez de abrir a edição
    const editar = `<a ${linkPermitido(`${base}/realty/leases/edit/${r.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${base}/realty/leases/view/${r.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${botaoMaisAcoes(itensMenu(r))}
            ${editar}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo ou pela chave do catálogo); as demais usam formatarValor()
const DESENHOS = {
    contrato: (r) => `<div class="grid-titulo grid-numero">${escapar(r.codigo)}</div>`,
    locatario: (r) => {
        const fantasia = textoValido(r.locatario_fantasia);
        const sub = [fantasia && fantasia !== nomeLocatario(r) ? fantasia : "", r.locatario_documento ? documento(r.locatario_documento) : ""].filter(Boolean).join(" · ");
        return `<div class="grid-titulo">${escapar(nomeLocatario(r))}</div>${sub ? `<div class="grid-subtitulo">${escapar(sub)}</div>` : ""}`;
    },
    imoveis: (r) => (r.imoveis_texto ? `<div>${escapar(r.imoveis_texto)}</div>` : '<span class="grid-subtitulo">Sem imóvel</span>'),
    empresa: (r) => `<div>${escapar(r.empresa_nome || `Empresa ${r.filial}`)}</div><div class="grid-subtitulo">Empresa ${escapar(r.filial)}</div>`,
    vigencia,
    valor_total: (r) => `<span class="grid-numero">${moeda(r.valor_total)}</span>`,
    aprovacao,
    situacao_locacao: (r) => `${SITUACOES[r.situacao] || ""}${r.situacao === "C" && dataValida(r.data_cancelamento) ? `<div class="grid-subtitulo">${dataBr(r.data_cancelamento)}</div>` : ""}`,
    proxima_parcela: (r) => (dataValida(r.proxima_parcela_vencimento)
        ? `<div class="grid-numero text-nowrap">${moeda(r.proxima_parcela_valor)}</div><div class="grid-subtitulo">${dataBr(r.proxima_parcela_vencimento)}</div>`
        : '<span class="grid-subtitulo">—</span>'),
};
// Sinônimos por chave da coluna (caso o catálogo use outro tipo para as colunas próprias)
const POR_CHAVE = { contrato: "contrato", locatario: "locatario", imoveis: "imoveis", empresa: "empresa", vigencia: "vigencia",
    valor_total: "valor_total", aprovacao: "aprovacao", data_aprovacao: "aprovacao", situacao: "situacao_locacao", proxima_parcela: "proxima_parcela" };
// Colunas principais (1 a 3) são as últimas a ir para o "+"
const PRIORIDADE = { contrato: 1, locatario: 2, situacao: 3 };
const DIREITA = new Set(["moeda", "quantidade", "contagem", "numero", "valor_total", "proxima_parcela"]);

const desenhoDe = (c) => DESENHOS[c.tipo] || DESENHOS[POR_CHAVE[c.coluna]] || null;
const alinhaDireita = (c) => DIREITA.has(c.tipo) || DIREITA.has(POR_CHAVE[c.coluna]);

function desenharCelula(c, r) {
    const desenho = desenhoDe(c);
    if (desenho) return desenho(r, c);
    return formatarValor(c, r[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-locacoes-lista" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    ${colunas.map((c) => `<th${alinhaDireita(c) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

/**
 * Cria a grid com as colunas escolhidas. Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo da API.
 * aoLinha(registro) recebe cada contrato carregado (para o menu "Mais ações" e a prévia).
 * ordemInicial: { coluna, direcao } da ordem ao abrir (padrão: contrato, do mais recente; Contratos de locação vencidos
 * usa a vigência, do fim mais antigo).
 */
export function criarListagem({ getFiltros, aoCarregar, colunas, aoLinha, ordemInicial = { coluna: "contrato", direcao: "desc" } }) {
    $("#datatable-list-leases").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    const indiceInicial = colunas.findIndex((c) => c.coluna === ordemInicial.coluna);
    const colunaInicial = (indiceInicial >= 0 ? indiceInicial : Math.max(colunas.findIndex((c) => c.coluna === "contrato"), 0)) + 1;
    const direcaoInicial = indiceInicial >= 0 ? ordemInicial.direcao : "desc";

    const tabela = $("#datatable-locacoes-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        // Mais recentes primeiro, como a consulta do desktop (ou a ordem pedida pela tela)
        order: [[colunaInicial, direcaoInicial]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem || !!c.sql,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: alinhaDireita(c) ? "text-right text-nowrap" : ["contrato", "data", "sn", "situacao_locacao", "aprovacao"].includes(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: colunaInicial, dir: direcaoInicial };
            const coluna = colunas[ordem.column - 1];
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || (coluna && coluna.coluna) || "codigo", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };

            api_get("/locacao/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    if (aoLinha) lista.forEach(aoLinha);
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => [r.codigo, ...colunas.map((c) => desenharCelula(c, r)), colunaAcoes(r)]),
                    });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os contratos de locação. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}
