import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { avisoPermissao } from "../../../helpers/permissao.js";

/*
 * Grid do Gerenciador de faturamentos (Financeiro). A versão antiga (utils/datatable.js) continua
 * disponível para quem a usa como modal de busca.
 */

// Situação da NF-e (cad_nf.SITUACAO_NFE) -> texto e cor do selo
const SITUACOES_NFE = {
    N: { texto: "Não transmitida", cor: "light border" },
    T: { texto: "Aguardando Receita", cor: "info" },
    R: { texto: "Rejeitada", cor: "secondary" },
    P: { texto: "Pendente", cor: "warning" },
    A: { texto: "Autorizada", cor: "success" },
    D: { texto: "Denegada", cor: "dark" },
    C: { texto: "Cancelada", cor: "danger" },
};

// Índice da coluna na tabela (0 = seleção) -> campo de ordenação da API
const ORDENACAO = { 1: "numero_nf", 2: "dt_saida_entrada", 4: "cli_for_nome", 5: "total_nf", 6: "situacao_nfe" };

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

/** Nome em destaque, linha secundária e documento do cliente/fornecedor da nota. */
function pessoa(f) {
    let titulo = "";
    let subtitulo = "";
    if (f.cli_for === "F" && f.fornecedor) {
        const fantasia = textoValido(f.fornecedor.nome_fantasia);
        const razao = textoValido(f.fornecedor.razao_social);
        titulo = fantasia || razao;
        subtitulo = fantasia && razao && fantasia !== razao ? razao : "";
    } else if (f.cli_for === "C" && f.cliente) {
        const apelido = textoValido(f.cliente.apelido);
        const nome = textoValido(f.cliente.nome);
        titulo = apelido || nome;
        subtitulo = apelido && nome && apelido !== nome ? nome : "";
    }
    titulo = textoValido(f.cli_for_nome) || titulo || (f.codigo_cli_for ? `${f.cli_for === "F" ? "Fornecedor" : "Cliente"} ${f.codigo_cli_for}` : "—");
    return { titulo, subtitulo, papel: f.cli_for === "F" ? "Fornecedor" : f.cli_for === "C" ? "Cliente" : "" };
}

function seloTipo(f) {
    const t = f.transacao_info || {};
    const tipo = t.ent_sai === "E" ? '<span class="badge badge-primary">Entrada</span>' : t.ent_sai === "S" ? '<span class="badge badge-danger">Saída</span>' : "";
    return `${tipo}<div class="grid-subtitulo">${escapar(t.nome || "")}</div>`;
}

function seloSituacao(codigo) {
    const s = SITUACOES_NFE[codigo] || { texto: codigo || "—", cor: "light border" };
    return `<span class="badge badge-${s.cor}">${escapar(s.texto)}</span>`;
}

function colunaAcoes(f) {
    const base = window.base_url || "";
    // Sem a permissão 033.20 o botão continua visível e o clique mostra o aviso (data-aviso-transmitir da .tela)
    const aviso = avisoPermissao("transmitir");
    const abrir = aviso ? `data-sem-permissao="${escapar(aviso)}"` : `data-toggle="modal" data-target="#modal-transmitir"`;
    const transmitir = f.situacao_nfe === "N"
        ? `<button type="button" class="btn btn-sm btn-light border btn-transmitir-lista" data-id="${f.codigo}" ${abrir} title="Transmitir NF-e"><i class="fas fa-paper-plane"></i></button>`
        : "";
    return `
        <div class="btn-group">
            <a href="${base}/financial/billings/view/${f.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${transmitir}
        </div>`;
}

function htmlTabela() {
    return `
        <table id="datatable-faturamentos-lista" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    <th>Nota</th>
                    <th>Data</th>
                    <th>Tipo</th>
                    <th>Cliente / fornecedor</th>
                    <th class="text-right">Total</th>
                    <th>NF-e</th>
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

function criarListagem({ getFiltros, aoCarregar }) {
    $("#datatable-list-faturamentos").html(htmlTabela());

    const tabela = $("#datatable-faturamentos-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[2, "desc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            { targets: 1, responsivePriority: 1, className: "text-nowrap" },
            { targets: 2, responsivePriority: 4, className: "text-nowrap" },
            { targets: 3, responsivePriority: 6, orderable: false },
            { targets: 4, responsivePriority: 2 },
            { targets: 5, responsivePriority: 3, className: "text-right" },
            { targets: 6, responsivePriority: 5 },
            { targets: 7, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (dt, callback) => {
            const ordem = dt.order && dt.order[0] ? dt.order[0] : { column: 2, dir: "desc" };
            const filtros = getFiltros();
            const params = { offset: dt.start, limit: dt.length, ordem: JSON.stringify([{ campo: ORDENACAO[ordem.column] || "codigo", ordem: ordem.dir }]) };
            Object.entries(filtros).forEach(([k, v]) => { if (v !== "") params[k] = v; });

            api_get("/faturamentos/", params)
                .then((resposta) => {
                    const lista = resposta && Array.isArray(resposta.data) ? resposta.data : [];
                    const total = resposta && resposta.total ? parseInt(resposta.total, 10) : 0;
                    callback({
                        draw: dt.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((f) => {
                            const p = pessoa(f);
                            const linha = [
                                f.codigo,
                                `<div class="grid-titulo grid-numero">Nº ${escapar(f.numero_nf)}</div><div class="grid-subtitulo">Série ${escapar(f.serie && f.serie.nome ? f.serie.nome : f.serie || "")} · Empresa ${escapar(f.filial)}</div>`,
                                `<span class="grid-numero">${data(f.dt_saida_entrada)}</span>`,
                                seloTipo(f),
                                `<div class="grid-titulo">${escapar(p.titulo)}</div>${p.subtitulo ? `<div class="grid-subtitulo">${escapar(p.subtitulo)}</div>` : ""}`,
                                `<span class="grid-numero font-weight-bold">${moeda(f.total_nf)}</span>`,
                                seloSituacao(f.situacao_nfe),
                                colunaAcoes(f),
                            ];
                            linha.codigo = f.codigo;
                            return linha;
                        }),
                    });
                })
                .catch(() => {
                    callback({ draw: dt.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os faturamentos. Tente novamente.");
                });
        },
        createdRow: (row, linha) => $(row).attr("data-codigo", linha.codigo),
    });
    // Resumo pelo desenho da grid: o DataTables descarta respostas antigas quando os filtros mudam rápido
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    return tabela;
}

export { criarListagem, ORDENACAO, SITUACOES_NFE };
