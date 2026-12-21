import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { avisoPermissao, linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";

/*
 * Grid da listagem de Contas movimento. O utils/datatable.js continua sendo o modal de busca usado por outras
 * telas e não deve ser alterado por esta tela.
 */

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const TIPOS_CONTA = {
    B: "Bancária",
    C: "Caixa",
    F: "Financeiro",
    T: "Transição"
};

const semBanco = (c) => !String(c.banco || "").trim() || String(c.banco).trim() === "000-0";
const ehOpenFinance = (c) => c.open_finance === true || c.open_finance === 1 || c.open_finance === "1" || c.open_finance === "S";

function moeda(valor) {
    const n = Number(valor) || 0;
    const texto = n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
    return `<span class="grid-numero${n < 0 ? " text-danger font-weight-bold" : ""}">${texto}</span>`;
}

function colunaConta(c) {
    const tipo = TIPOS_CONTA[c.tipo_conta] || c.tipo_conta || "";
    const titular = String(c.titular || "").trim();
    const sub = [tipo, titular ? `Titular: ${escapar(titular)}` : ""].filter(Boolean).join(" · ");
    return `<div class="grid-titulo">${escapar(String(c.nome || "").trim() || "(sem descrição)")}</div>${sub ? `<div class="grid-subtitulo">${sub}</div>` : ""}`;
}

function colunaBancarios(c) {
    if (semBanco(c) && !String(c.agencia || "").trim() && !String(c.conta || "").trim()) return '<span class="grid-subtitulo">—</span>';
    const banco = semBanco(c) ? "" : `<div class="grid-numero">${escapar(c.banco)}${c.col_banco_nome ? ` <span class="grid-subtitulo">${escapar(c.col_banco_nome)}</span>` : ""}</div>`;
    const partes = [];
    if (String(c.agencia || "").trim()) partes.push(`Ag. ${escapar(String(c.agencia).trim())}`);
    if (String(c.conta || "").trim()) partes.push(`C/C ${escapar(String(c.conta).trim())}`);
    return `${banco}${partes.length ? `<div class="grid-subtitulo grid-numero">${partes.join(" · ")}</div>` : ""}`;
}

function colunaSituacao(c) {
    const situacao = c.ativa === "N" ? '<span class="badge badge-secondary">Inativa</span>' : '<span class="badge badge-success">Ativa</span>';
    const of = ehOpenFinance(c) ? ' <span class="badge badge-info" title="Habilitada no Open Finance"><i class="fas fa-university mr-1"></i>Open Finance</span>' : "";
    return situacao + of;
}

// filiaisOpenFinance: Set de códigos de empresa com o Open Finance liberado (o botão só aparece nas contas delas)
function colunaAcoes(c, filiaisOpenFinance) {
    const base = window.base_url || "";
    let botaoOpenFinance = "";
    if (filiaisOpenFinance && filiaisOpenFinance.has(String(c.filial))) {
        // Usa a permissão Alterar (122.03): sem ela o clique mostra o aviso (a API confere de novo)
        const aviso = avisoPermissao("alterar");
        const habilitada = ehOpenFinance(c);
        botaoOpenFinance = `
            <button type="button" class="btn btn-sm ${habilitada ? "btn-info" : "btn-light border"} btn-open-finance"
                data-codigo="${escapar(c.codigo)}" data-tipo="${escapar(c.tipo_conta || "")}" data-open-finance="${habilitada ? "1" : "0"}"
                ${aviso ? `data-sem-permissao="${escapar(aviso)}"` : ""}
                title="${habilitada ? "Open Finance habilitado" : "Conectar ao Open Finance"}">
                <i class="fas fa-university"></i>
            </button>`;
        // Só o acesso restrito (a API confere de novo): revoga a conexão que falhou no banco e gera um link novo
        if (habilitada && document.querySelector(".content.tela[data-restrito='1']")) {
            botaoOpenFinance += `
            <button type="button" class="btn btn-sm btn-outline-warning btn-open-finance-refazer"
                data-codigo="${escapar(c.codigo)}" data-nome="${escapar(String(c.nome || "").trim())}"
                title="Acesso restrito: refazer a conexão do Open Finance (revoga e gera um novo link de autorização)">
                <i class="fas fa-redo"></i>
            </button>`;
        }
    }
    // Sem a permissão Alterar (122.03) o clique em Editar mostra o aviso em vez de abrir a tela
    return `
        <div class="btn-group">
            <a href="${base}/financial/movement_accounts/view/${c.codigo}" class="btn btn-sm btn-light border">Ver</a>
            <a ${linkPermitido(`${base}/financial/movement_accounts/edit/${c.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>
            ${botaoOpenFinance}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    conta: colunaConta,
    bancarios: colunaBancarios,
    situacao: colunaSituacao,
    tipo_conta: (c) => escapar(TIPOS_CONTA[c.tipo_conta] || c.tipo_conta || ""),
};
// Colunas principais (1 a 3) são as últimas a ir para o "+"; as demais seguem a ordem escolhida (prioridadeColuna)
const PRIORIDADE = { conta: 1 };
const DIREITA = new Set(["moeda", "quantidade", "saldo"]);

function desenharCelula(col, c) {
    if (col.coluna === "codigo") return `<span class="grid-numero">${escapar(c.codigo)}</span>`;
    if (col.tipo === "saldo") return moeda(c[col.dado]);
    if (DESENHOS[col.tipo]) return DESENHOS[col.tipo](c);
    return formatarValor(col, c[col.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-contas_movimento" class="table grid-padrao w-100">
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
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/contas_movimento, na ordem).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
function criarListagem({ getFiltros, aoCarregar, colunas, filiaisOpenFinance }) {
    $("#datatable-list-movement_accounts").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    const inicial = colunas.findIndex((c) => c.coluna === "conta") + 1 || 1;

    // Caixa de seleção sempre visível (padrão de telas); sem a permissão Excluir o botão Remover mostra o aviso
    const tabela = $("#datatable-contas_movimento").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[inicial, "asc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : c.tipo === "data" ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "asc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "nome", ordem: ordem.dir }]),
                // A API mostra só as contas liberadas ao usuário em Colaboradores (supervisor: todas), como o desktop
                colunas: [...new Set([...colunas.map((c) => c.coluna), "banco_nome"])].join(","),
            };
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "") params[k] = v; });

            api_get("/contas_movimento/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    const ofs = filiaisOpenFinance ? filiaisOpenFinance() : null;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((c) => [c.codigo, ...colunas.map((col) => desenharCelula(col, c)), colunaAcoes(c, ofs)]),
                    });
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar as contas movimento. Tente novamente.");
                });
        },
    });
    // Resumo pelo desenho da grid: o DataTables descarta respostas antigas quando os filtros mudam rápido
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    return { tabela, ordenacao };
}

export { criarListagem, escapar, TIPOS_CONTA };
