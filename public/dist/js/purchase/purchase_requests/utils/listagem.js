import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";

/*
 * Grid da listagem de Compras > Solicitações de compra (API /solicitacoes_compra), com as colunas escolhidas pelo usuário.
 * Produtos e serviços juntos: a coluna 0 (caixas de seleção, prévia, data-codigo) leva a chave tipada "P-123" / "S-12" /
 * "N-12" (produto sem cadastro, com o selo "Sem cadastro").
 *
 * Situação: a CALCULADA pela API (situacao_calculada: W aguardando, C em compra, A atendida, R rejeitada), a partir do
 * orçamento/pedido ligado (pela cotação ou vínculo direto) e das notas de entrada; a gravada no banco do desktop vem em
 * situacao_gravada. Linha secundária: "pedido 8919 · entrega 17/06/2025", "nota 4-45085 · 30/06/2025" ou "pedido X cancelado".
 */

export const SITUACOES = {
    W: ["Aguardando", "warning"],
    C: ["Em compra", "primary"],
    A: ["Atendida", "success"],
    R: ["Rejeitada", "danger"],
};

/** Situação que vale na tela: a calculada (a gravada só quando a API ainda não mandou a calculada). */
export const situacaoDe = (o) => o.situacao_calculada || o.situacao;
/** Endereço do orçamento (027) ou do pedido (028) de compra. */
export const urlCompra = (c) => `${base()}/purchase/${c.tipo === "P" ? "purchase_orders" : "purchase_quotes"}/view/${encodeURIComponent(c.numero)}`;

const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) && String(d) > "1900" ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
const qtd = (v) => (parseFloat(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 5 });
const base = () => window.base_url || "";
/** Endereço da solicitação (produto ou serviço). */
export const urlDe = (o, acao = "view") => `${base()}/purchase/purchase_requests/${({ S: "servico/", N: "sem_cadastro/" })[o.tipo] || ""}${acao}/${encodeURIComponent(o.codigo)}`;

/** Selo da situação calculada com a linha secundária (pedido e entrega, nota, motivo da rejeição ou o aviso do pedido desfeito). */
export function seloSituacao(o) {
    const sc = situacaoDe(o);
    const [nome, cor] = SITUACOES[sc] || [o.situacao_nome || sc, "secondary"];
    let html = `<span class="badge badge-${cor}">${escapar(nome)}</span>`;
    if (sc === "R" && o.motivo_rejeicao) html += `<div class="grid-subtitulo mt-1 grid-quebra">${escapar(o.motivo_rejeicao)}</div>`;
    else if (sc === "W" && o.aviso_compra) html += `<div class="grid-subtitulo mt-1 text-danger"><i class="fas fa-exclamation-circle mr-1"></i>${escapar(o.aviso_compra)}</div>`;
    else if (sc === "W" && o.em_cotacao) html += '<div class="grid-subtitulo mt-1">em cotação</div>';
    else if ((sc === "C" || sc === "A") && o.linha_situacao) html += `<div class="grid-subtitulo mt-1 grid-quebra">${escapar(o.linha_situacao)}</div>`;
    return html;
}

/** Orçamento/pedido ligado (link para a tela dele) com a situação dele. */
function colunaCompra(o) {
    const c = o.compra;
    if (!c) return '<span class="grid-subtitulo">—</span>';
    const rotulo = c.tipo === "P" ? "Pedido" : "Orçamento";
    const numero = c.existe
        ? `<a ${linkPermitido(urlCompra(c), c.tipo === "P" ? "abrir-pedido" : "abrir-orcamento")} class="grid-numero" title="Abrir o ${rotulo.toLowerCase()} ${escapar(c.numero)}">${escapar(c.numero)}</a>`
        : `<span class="grid-numero">${escapar(c.numero)}</span>`;
    const origem = c.origem === "vinculo" ? ' · <span title="Vinculada direto, sem cotação">vínculo</span>' : "";
    return `${numero}<div class="grid-subtitulo">${escapar(rotulo)} · ${escapar(String(c.situacao_nome || "").toLowerCase())}${origem}</div>${c.fornecedor_nome ? `<div class="grid-subtitulo grid-quebra">${escapar(c.fornecedor_nome)}</div>` : ""}`;
}

function colunaPrevisao(o) {
    const c = o.compra;
    if (!c || situacaoDe(o) !== "C" || !c.previsao_entrega) return '<span class="grid-subtitulo">—</span>';
    return `<span class="text-nowrap">${dataBr(c.previsao_entrega)}</span>${c.previsao_vencida ? '<div class="grid-subtitulo text-danger"><i class="fas fa-exclamation-circle mr-1"></i>vencida</div>' : ""}`;
}

function colunaRecebido(o) {
    const c = o.compra;
    if (!c || c.quantidade_pedida === null || c.quantidade_pedida === undefined) return '<span class="grid-subtitulo">—</span>';
    return `<span class="grid-numero text-nowrap">${qtd(c.quantidade_recebida)} de ${qtd(c.quantidade_pedida)}</span>${c.unidade ? ` <span class="grid-subtitulo">${escapar(c.unidade)}</span>` : ""}`;
}

/** Selo da urgência (data esperada anterior ao prazo normal de compra), com a justificativa ao passar o mouse. */
export const seloUrgente = (o) => (o.urgente ? `<span class="badge badge-danger" title="${escapar(o.justificativa_urgencia ? `Justificativa: ${o.justificativa_urgencia}` : "Sem justificativa")}">Urgente</span>` : "");

const colunaNumero = (o) => `<div class="grid-titulo grid-numero">${escapar(o.numero || o.codigo)}</div><div class="grid-subtitulo text-nowrap">${dataBr(o.data)}</div>${seloUrgente(o)}`;

const colunaTipo = (o) => (o.tipo === "S" ? `<span class="badge badge-info">Serviço</span>${o.nao_cadastrado ? '<div class="grid-subtitulo">sem cadastro</div>' : ""}`
    : `<span class="badge badge-light border">Produto</span>${o.tipo === "N" ? '<div class="grid-subtitulo">sem cadastro</div>' : ""}`);

/** Produto sem cadastro: a descrição pedida, o selo e a especificação (o comprador cadastra ou associa na cotação). */
function colunaSemCadastro(o) {
    const esp = String(o.especificacao || "").trim();
    const resumo = esp.length > 140 ? `${esp.slice(0, 140)}…` : esp;
    const grupo = o.grupo_sem_cadastro ? (/^\d+$/.test(String(o.grupo_sem_cadastro)) ? `grupo ${o.grupo_sem_cadastro}` : String(o.grupo_sem_cadastro)) : "";
    const linha = [escapar(grupo), escapar(resumo)].filter(Boolean).join(" · ");
    return `<div class="grid-titulo">${escapar(o.descricao || "Produto sem cadastro")} <span class="badge badge-warning" title="O produto ainda não está no cadastro: o comprador cota e cadastra ou associa">Sem cadastro</span></div>
        <div class="grid-subtitulo grid-quebra" title="${escapar(esp)}">${linha || "produto ainda não cadastrado"}</div>`;
}

function colunaServico(o) {
    const titulo = escapar(o.descricao || (o.servico ? `Serviço ${o.servico}` : "Serviço"));
    const selo = o.nao_cadastrado ? ' <span class="badge badge-warning" title="O serviço ainda não está no cadastro: associe ao cadastro ou leve para a cotação como item sem cadastro">Sem cadastro</span>' : "";
    const escopo = String(o.escopo || "").trim();
    const resumo = escopo.length > 140 ? `${escopo.slice(0, 140)}…` : escopo;
    const codigo = o.servico ? `<span class="grid-numero">${escapar(o.servico)}</span>${resumo ? " · " : ""}` : "";
    return `<div class="grid-titulo">${titulo}${selo}</div><div class="grid-subtitulo grid-quebra" title="${escapar(escopo)}">${codigo}${escapar(resumo)}</div>`;
}

function colunaProduto(o) {
    if (o.tipo === "S") return colunaServico(o);
    if (o.tipo === "N") return colunaSemCadastro(o);
    const codigos = [`<span class="grid-numero">${escapar(o.produto)}</span>`];
    if (o.referencia) codigos.push(`ref. <span class="grid-numero">${escapar(o.referencia)}</span>`);
    else if (o.num_fabricante) codigos.push(`fab. <span class="grid-numero">${escapar(o.num_fabricante)}</span>`);
    return `<div class="grid-titulo">${escapar(o.descricao || `Produto ${o.produto}`)}</div><div class="grid-subtitulo">${codigos.join(" · ")}${o.produto_ativo === "N" ? ' · <span class="text-danger">inativo</span>' : ""}</div>`;
}

const colunaQuantidade = (o) => `<span class="grid-numero text-nowrap">${qtd(o.quantidade)}</span> <span class="grid-subtitulo">${escapar(o.unidade || "")}</span>`;

function colunaDataEsperada(o) {
    if (!o.data_expec_receb) return '<span class="grid-subtitulo">—</span>';
    const prazo = o.urgente ? `<div class="grid-subtitulo text-nowrap">prazo normal ${dataBr(o.data_prevista)}</div>` : "";
    return `<span class="text-nowrap${o.urgente ? " text-danger font-weight-bold" : ""}">${dataBr(o.data_expec_receb)}</span>${prazo}${o.data_vencida ? '<div class="grid-subtitulo text-danger"><i class="fas fa-exclamation-circle mr-1"></i>vencida</div>' : ""}`;
}

function colunaCotacao(o) {
    if (!o.cotacao) return '<span class="grid-subtitulo">—</span>';
    const nomes = { EA: "em aberto", AP: "aprovada", RE: "cancelada" };
    return `<a href="${base()}/purchase/quotations/view/${encodeURIComponent(o.cotacao)}" class="grid-numero" title="Abrir a cotação ${escapar(o.cotacao)}">${escapar(o.cotacao)}</a>${o.cotacao_situacao ? `<div class="grid-subtitulo">${nomes[o.cotacao_situacao] || ""}</div>` : ""}`;
}

const colunaGeracao = (o) => (o.geracao === "A" ? '<span class="badge badge-info">Automática</span>' : '<span class="grid-subtitulo">Manual</span>');

function colunaAcoes(o) {
    const editar = o.situacao === "W" && situacaoDe(o) === "W" && !o.em_cotacao
        ? `<a ${linkPermitido(urlDe(o, "edit"), "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`
        : "";
    return `
        <div class="btn-group">
            <a href="${urlDe(o)}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
            ${botaoMaisAcoes(itensMenu(o))}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    numero_solicitacao: colunaNumero,
    tipo_item: colunaTipo,
    produto_solicitado: colunaProduto,
    quantidade_unidade: colunaQuantidade,
    cotacao_ligada: colunaCotacao,
    situacao_solicitacao: seloSituacao,
    geracao: colunaGeracao,
    compra_ligada: colunaCompra,
    previsao_entrega: colunaPrevisao,
    recebido: colunaRecebido,
};
const PRIORIDADE = { numero: 4, tipo_item: 11, produto: 1, situacao: 5, quantidade: 6, solicitante: 8, data_expec_receb: 9, cotacao: 10, compra_numero: 7, previsao_entrega: 12 };
const DIREITA = new Set(["moeda", "quantidade", "quantidade_unidade", "recebido"]);

function desenharCelula(c, o) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](o);
    if (c.coluna === "data_expec_receb") return colunaDataEsperada(o);
    if (c.coluna === "solicitante") return escapar(o.solicitante_nome || "");
    if (c.coluna === "empresa") return escapar(o.empresa || (o.filial ? `Empresa ${o.filial}` : ""));
    if (c.coluna === "escopo" || c.coluna === "local_execucao") return `<span class="grid-quebra small">${escapar(o[c.dado] || "")}</span>`;
    if (c.coluna === "urgente") return seloUrgente(o) || '<span class="grid-subtitulo">Não</span>';
    if (c.coluna === "justificativa_urgencia") return `<span class="grid-quebra small">${escapar(o.justificativa_urgencia || "")}</span>`;
    if (c.coluna === "observacao") return `<span class="grid-quebra small">${escapar(o.observacao || "")}</span>`;
    return formatarValor(c, o[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-solicitacoes-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas (GET /grid_preferencia/solicitacoes_compra, na ordem).
 * Devolve { tabela, ordenacao, linhas } — ordenacao: índice da coluna -> campo de ordenação da API;
 * linhas(): os registros da página atual (para as ações em lote conferirem situação e empresa).
 */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-solicitacoes").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    let pagina = [];

    const tabela = $("#datatable-solicitacoes-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[1, "desc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["texto", "produto_solicitado", "situacao_solicitacao", "compra_ligada"].includes(c.tipo) ? "grid-quebra" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        createdRow: (linha, dados) => $(linha).attr("data-codigo", dados.codigo),
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: 1, dir: "desc" };
            const filtros = getFiltros();
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "codigo", ordem: ordem.dir }]),
                situacao: filtros.situacao || "todas",
                colunas: colunas.map((c) => c.coluna).join(","),
            };
            ["texto", "tipo", "filial", "solicitante", "em_cotacao", "urgente", "data_inicio", "data_fim", "avancado"].forEach((k) => { if (filtros[k]) params[k] = filtros[k]; });

            api_get("/solicitacoes_compra/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    pagina = lista;
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((o) => {
                            const chave = o.chave || `${["S", "N"].includes(o.tipo) ? o.tipo : "P"}-${o.codigo}`;
                            const linha = { codigo: chave, 0: chave };
                            colunas.forEach((c, i) => { linha[i + 1] = desenharCelula(c, o); });
                            linha[ultima] = colunaAcoes(o);
                            return linha;
                        }),
                    });
                })
                .catch((erro) => {
                    console.error("Listagem de solicitações:", erro);
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar as solicitações de compra. Tente novamente.");
                });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    return { tabela, ordenacao, linhas: () => pagina };
}

// Desenhos usados também pela visão por grupo (utils/grupos.js)
export { colunaNumero, colunaProduto, colunaQuantidade, colunaDataEsperada, colunaAcoes };
