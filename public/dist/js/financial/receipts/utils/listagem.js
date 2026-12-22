import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { itensMenu, lembrar, definirCobrancaRegistrada, definirUsaIndice } from "./acoes.js";
import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";

/*
 * Listagem de Contas a receber: grade (DataTables, colunas escolhidas pelo usuário) e cards com o essencial para cobrar.
 * Situação e nome do cliente vêm da API (GET /contas_receber: situacao, nome_exibido = EXIBIR_NOME_CLI_FOR).
 */

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");

function data(d) {
    const texto = String(d || "").slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(texto) && texto > "1900-01-01" ? texto.split("-").reverse().join("/") : "";
}

function moeda(valor) {
    return (parseFloat(valor) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

// Nome em destaque conforme o parâmetro do sistema EXIBIR_NOME_CLI_FOR (vem na resposta): R = razão social, F = fantasia
let nomeExibido = "R";

function cliente(t) {
    const c = t.cliente && typeof t.cliente === "object" ? t.cliente : {};
    const razao = textoValido(c.nome) || textoValido(t.cliente_nome);
    const fantasia = textoValido(c.apelido);
    const [principal, outro] = nomeExibido === "F" ? [fantasia, razao] : [razao, fantasia];
    return { titulo: principal || outro || (c.codigo ? `Cliente ${c.codigo}` : "—"), subtitulo: principal && outro && principal !== outro ? outro : "" };
}

const SITUACOES = {
    recebido: { texto: "Recebido", cor: "success", classe: "recebido" },
    agrupado: { texto: "Agrupado", cor: "secondary", classe: "" },
    perdido: { texto: "Perdido", cor: "dark", classe: "vencido" },
    cartorio: { texto: "Em cartório", cor: "danger", classe: "vencido" },
    caucao: { texto: "Em caução", cor: "info", classe: "" },
    descontado: { texto: "Descontado", cor: "primary", classe: "" },
    vencido: { texto: "Vencido", cor: "danger", classe: "vencido" },
    vence_hoje: { texto: "Vence hoje", cor: "warning", classe: "vence-hoje" },
    aberto: { texto: "A vencer", cor: "light border", classe: "" },
};
const situacao = (t) => SITUACOES[t.situacao] || SITUACOES.aberto;

function documentoParcela(t) {
    const empresa = t.filial && typeof t.filial === "object" ? t.filial.codigo : t.filial;
    return [t.documento ? `doc. ${t.documento}` : "", t.parcela ? `parcela ${t.parcela}` : "", empresa ? `empresa ${empresa}` : ""].filter(Boolean).join(" · ");
}

// ---------- Grade ----------

function colunaAcoes(t) {
    const base = window.base_url || "";
    return `
        <div class="btn-group">
            <a href="${base}/financial/receipts/view/${t.codigo}" class="btn btn-sm btn-light border">Ver</a>
            <a ${linkPermitido(`${base}/financial/receipts/edit/${t.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>
            ${botaoMaisAcoes(itensMenu(t))}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    cliente: (t) => {
        const c = cliente(t);
        return `<div class="grid-titulo">${escapar(c.titulo)}</div><div class="grid-subtitulo">${escapar(documentoParcela(t))}</div>`;
    },
    // Data em vermelho quando vencido e em laranja quando vence hoje (o selo fica na coluna Situação)
    vencimento: (t) => `<span class="grid-numero${t.situacao === "vencido" ? " text-danger font-weight-bold" : t.situacao === "vence_hoje" ? " text-warning font-weight-bold" : ""}">${data(t.vencimento)}</span>`,
    valor: (t) => `<span class="grid-numero font-weight-bold">${moeda(t.valor)}</span>${Number(t.acrescimo) ? `<div class="grid-subtitulo">+ ${moeda(t.acrescimo)}</div>` : ""}`,
    situacao: (t) => {
        const s = situacao(t);
        const recebido = t.situacao === "recebido" ? `<div class="grid-subtitulo">${moeda(t.valor_pago)}${data(t.data_pagamento) ? " em " + data(t.data_pagamento) : ""}</div>` : "";
        return `<span class="badge badge-${s.cor}">${s.texto}</span>${recebido}`;
    },
    faturamento: (t) => (t.cad_nf ? `<a href="${window.base_url || ""}/financial/billings/view/${t.cad_nf}">NF ${escapar(t.numero_nf || t.cad_nf)}</a>` : '<span class="grid-subtitulo">manual</span>'),
};
// Colunas principais (1 a 3) são as últimas a ir para o "+"; as demais seguem a ordem escolhida
const PRIORIDADE = { cliente: 1, valor: 2, vencimento: 3, situacao: 4, codigo: 6, faturamento: 8 };
const DIREITA = new Set(["moeda", "quantidade", "valor"]);

function desenharCelula(c, t) {
    if (c.coluna === "codigo") return `<span class="grid-numero">${escapar(t.codigo)}</span>`;
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](t);
    return formatarValor(c, t[c.dado] !== undefined ? t[c.dado] : t[`col_${c.coluna}`]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-recebimentos-lista" class="table grid-padrao">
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

function params(getFiltros, extras) {
    const f = getFiltros();
    const p = { ...extras };
    Object.entries(f).forEach(([k, v]) => { if (v !== "" && v !== undefined && v !== null) p[k] = v; });
    if (p.agrupamento === "todos") delete p.agrupamento;
    if (!f.data_inicial && !f.data_final) delete p.tipo_data;
    return p;
}

/** Aviso da API sobre o resultado (ex.: usuário sem empresa liberada, por isso nenhum título aparece). */
function mostrarAviso(resposta) {
    const aviso = resposta && resposta.aviso ? String(resposta.aviso) : "";
    $("#aviso_listagem").toggleClass("d-none", !aviso).text(aviso);
}

/**
 * Grade com as colunas escolhidas (metadados de GET /grid_preferencia/contas_receber, na ordem).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 * aoResponder(resposta): a cada resposta da listagem (barra de totais: helpers/totais_grade.js).
 */
function criarGrade({ getFiltros, aoCarregar, aoResponder, colunas }) {
    $("#datatable-list-recebimentos").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    const inicial = colunas.findIndex((c) => c.coluna === "vencimento") + 1 || 1;

    const tabela = $("#datatable-recebimentos-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        deferLoading: 0,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[inicial, "asc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 5 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["data", "vencimento"].includes(c.tipo) || c.coluna === "codigo" ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (dt, callback) => {
            const ordem = dt.order && dt.order[0] ? dt.order[0] : { column: inicial, dir: "asc" };
            const p = params(getFiltros, {
                offset: dt.start, limit: dt.length, colunas: colunas.map((c) => c.coluna).join(","),
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "vencimento", ordem: ordem.dir }]),
            });

            api_get("/contas_receber/", p)
                .then((resposta) => {
                    const lista = resposta && Array.isArray(resposta.data) ? resposta.data : [];
                    const total = resposta && resposta.total ? parseInt(resposta.total, 10) : 0;
                    mostrarAviso(resposta);
                    if (resposta && resposta.nome_exibido) nomeExibido = resposta.nome_exibido;
                    definirCobrancaRegistrada(resposta && resposta.cobranca_registrada);
                    definirUsaIndice(resposta && resposta.usa_indice);
                    lista.forEach(lembrar);
                    if (aoResponder) aoResponder(resposta);
                    callback({
                        draw: dt.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((t) => [t.codigo, ...colunas.map((c) => desenharCelula(c, t)), colunaAcoes(t)]),
                    });
                })
                .catch((erro) => {
                    callback({ draw: dt.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    const msg = erro && erro.message && /403/.test(erro.message) ? "Você não tem permissão para consultar o contas a receber." : "Não foi possível carregar os títulos. Tente novamente.";
                    toastr["error"](msg);
                });
        },
    });
    // Resumo pelo desenho da grid: o DataTables descarta respostas antigas quando os filtros mudam rápido
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    return { tabela, ordenacao };
}

// ---------- Cards ----------

function card(t) {
    const c = cliente(t);
    const s = situacao(t);
    const base = window.base_url || "";
    const recebido = t.situacao === "recebido";
    return `
        <article class="recebimento-card ${s.classe}" data-codigo="${t.codigo}">
            <div class="rc-topo">
                <div class="grid-subtitulo">Título <strong class="grid-numero">${escapar(t.codigo)}</strong> · ${escapar(documentoParcela(t))}</div>
                <span class="badge badge-${s.cor}">${s.texto}</span>
            </div>
            <div>
                <div class="grid-titulo">${escapar(c.titulo)}</div>
                ${c.subtitulo ? `<div class="grid-subtitulo">${escapar(c.subtitulo)}</div>` : ""}
            </div>
            <div class="rc-valores">
                <div><div class="grid-subtitulo">Vencimento</div><div class="rc-vencimento">${data(t.vencimento) || "—"}</div></div>
                <div class="text-right"><div class="grid-subtitulo">${recebido ? `Recebido em ${data(t.data_pagamento)}` : "Valor"}</div><div class="rc-valor">${moeda(recebido ? t.valor_pago : t.valor)}</div></div>
            </div>
            <div class="rc-acoes">
                <a href="${base}/financial/receipts/view/${t.codigo}" class="btn btn-sm btn-light border"><i class="fas fa-external-link-alt mr-1"></i>Abrir</a>
                <div class="btn-group">
                    <button type="button" class="btn btn-sm btn-light border dropdown-toggle" data-toggle="dropdown" data-boundary="window" aria-expanded="false">Mais ações</button>
                    <div class="dropdown-menu dropdown-menu-right menu-acoes-registro">${itensMenu(t)}</div>
                </div>
            </div>
        </article>`;
}

/** Cards em sequência, ordenados pelo vencimento, com "Carregar mais". */
function criarCards({ getFiltros, aoCarregar, aoResponder }) {
    const POR_PAGINA = 24;
    let carregados = 0;
    let total = 0;
    let versao = 0;

    async function carregar(reiniciar) {
        const minha = ++versao;
        if (reiniciar) {
            carregados = 0;
            $("#lista_cards").html('<div class="text-muted py-4"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando...</div>');
        }
        $("#cards_mais").prop("disabled", true);
        const p = params(getFiltros, { offset: carregados, limit: POR_PAGINA, ordem: JSON.stringify([{ campo: "vencimento", ordem: "asc" }]) });
        const resposta = await api_get("/contas_receber/", p).catch(() => null);
        if (minha !== versao) return;
        if (resposta && resposta.nome_exibido) nomeExibido = resposta.nome_exibido;
        definirCobrancaRegistrada(resposta && resposta.cobranca_registrada);
        definirUsaIndice(resposta && resposta.usa_indice);
        $("#cards_mais").prop("disabled", false);
        if (!resposta || !Array.isArray(resposta.data)) {
            if (reiniciar) $("#lista_cards").html("");
            toastr["error"]("Não foi possível carregar os títulos. Tente novamente.");
            return;
        }
        total = parseInt(resposta.total, 10) || 0;
        mostrarAviso(resposta);
        resposta.data.forEach(lembrar);
        if (aoResponder) aoResponder(resposta);
        const html = resposta.data.map(card).join("");
        if (reiniciar) $("#lista_cards").html(html); else $("#lista_cards").append(html);
        carregados += resposta.data.length;
        $("#cards_vazio").toggleClass("d-none", total > 0);
        $("#cards_mais").toggleClass("d-none", carregados >= total).text(`Carregar mais (${(total - carregados).toLocaleString("pt-BR")} restantes)`);
        if (aoCarregar) aoCarregar(total, resposta.data);
    }

    return { carregar };
}

export { criarGrade, criarCards, moeda, params as paramsFiltros };
