import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar, dataBr } from "../../../helpers/acoes_registro.js";
import { menuAcoes } from "./acoes.js";

/* Grid de Pagamentos de CBS, com as colunas escolhidas pelo usuário (GET /grid_preferencia/pagamento_cbs). */

export const registros = new Map();

// Verde: conferido; amarelo: falta algo no Maestria ERP; vermelho: não achou ou não bate
const COR_SITUACAO = {
    CONCILIADO: "badge-success", CLIENTE_CONFERIDO: "badge-success",
    TITULO_EM_ABERTO: "badge-warning", SEM_TITULO: "badge-warning", NAO_ABATIDO: "badge-warning", CLIENTE_RECEBER_ABERTO: "badge-warning",
    SEM_DARF_NO_SAX: "badge-danger", A_CONFERIR: "badge-danger", VALOR_DIFERENTE: "badge-danger",
};
const ROTULO_ORIGEM = { PAGO_PELA_EMPRESA: "Pago pela empresa", RECOLHIDO_POR_CLIENTE: "Recolhido por cliente", RECOLHIDO_PELA_EMPRESA: "Recolhido pela empresa" };
const ICONE_ORIGEM = { PAGO_PELA_EMPRESA: "fa-building", RECOLHIDO_POR_CLIENTE: "fa-user-check", RECOLHIDO_PELA_EMPRESA: "fa-shopping-cart" };

export const seloSituacao = (r) => `<span class="badge ${COR_SITUACAO[r.situacao] || "badge-light border"}">${escapar(r.situacao_rotulo || r.situacao || "")}</span>`;
export const rotuloOrigem = (r) => r.origem_rotulo || ROTULO_ORIGEM[r.origem] || "";
export const seloOrigem = (r) => (r.origem ? `<span class="badge badge-light border"><i class="fas ${ICONE_ORIGEM[r.origem] || "fa-tag"} mr-1"></i>${escapar(rotuloOrigem(r))}</span>` : "");
export const listaPeriodos = (r) => (Array.isArray(r.periodos) ? r.periodos.join(", ") : String(r.periodos || ""));
export const chaveFormatada = (c) => String(c || "").replace(/(\d{4})(?=\d)/g, "$1 ");
export const numeroDarf = (n) => String(n || "").replace(/^(\d{2})(\d{2})(\d{5})(\d{7})(\d)$/, "$1.$2.$3.$4-$5");
export const nomeDe = (r) => r.nome || (r.origem === "PAGO_PELA_EMPRESA" ? r.empresa_nome || "A empresa" : "Sem nome");

/** Catálogo local, usado só quando GET /grid_preferencia/pagamento_cbs falha (banco sem o script, por exemplo). */
export const COLUNAS_PADRAO = [
    { coluna: "arrecadacao", rotulo: "Arrecadação", tipo: "data", padrao: true, dado: "data_arrecadacao", ordem: "arrecadacao" },
    { coluna: "numero_darf", rotulo: "Número do DARF", tipo: "numero_darf", padrao: true, dado: "numero_darf", ordem: "numero_darf" },
    { coluna: "origem", rotulo: "Origem", tipo: "origem", padrao: true, dado: "origem_rotulo", ordem: "origem" },
    { coluna: "nome", rotulo: "Nome", tipo: "nome", padrao: true, fixa: true, dado: "nome", ordem: "nome" },
    { coluna: "periodos", rotulo: "Períodos", tipo: "periodos", padrao: true, dado: "periodos", ordem: "periodos" },
    { coluna: "total", rotulo: "Total", tipo: "moeda", padrao: true, dado: "total", ordem: "total" },
    { coluna: "titulo", rotulo: "Título", tipo: "titulo", padrao: true, dado: "pagar_id", ordem: "titulo" },
    { coluna: "situacao", rotulo: "Situação", tipo: "situacao", padrao: true, fixa: true, dado: "situacao", ordem: "situacao" },
];

const VAZIO = '<span class="grid-subtitulo">—</span>';
const tituloCelula = (r) => {
    if (r.pagar_id) {
        const estado = r.titulo_pago ? `<span class="text-success">Baixado${r.titulo_pago_em ? ` em ${dataBr(r.titulo_pago_em)}` : ""}</span>` : '<span class="text-warning">Em aberto</span>';
        return `<div class="grid-numero">${escapar(r.pagar_id)}</div><div class="grid-subtitulo">${estado}</div>`;
    }
    return `<span class="grid-subtitulo">${r.origem === "RECOLHIDO_POR_CLIENTE" ? "Não se aplica" : "Sem título"}</span>`;
};
// Desenho pela chave da coluna (vale qualquer que seja o tipo no catálogo da API)
const DESENHOS = {
    numero_darf: (r) => (r.numero_darf ? `<div class="grid-numero">${escapar(numeroDarf(r.numero_darf))}</div>${r.darf_id ? `<div class="grid-subtitulo">DARF do Maestria ERP nº ${escapar(r.darf_id)}</div>` : ""}` : VAZIO),
    origem: (r) => seloOrigem(r) || VAZIO,
    nome: (r) => `<div class="grid-titulo">${escapar(nomeDe(r))}</div><div class="grid-subtitulo grid-numero">${escapar(r.ni || "")}${r.notas ? ` · ${escapar(r.notas)} nota${Number(r.notas) === 1 ? "" : "s"}` : ""}</div>`,
    periodos: (r) => (listaPeriodos(r) ? `<span class="grid-numero">${escapar(listaPeriodos(r))}</span>` : VAZIO),
    titulo: tituloCelula,
    situacao: (r) => seloSituacao(r),
    ligacao: (r) => (r.ligacao_rotulo ? escapar(r.ligacao_rotulo) : VAZIO),
    empresa: (r) => (r.empresa_nome ? escapar(r.empresa_nome) : '<span class="grid-subtitulo">Raiz do CNPJ</span>'),
};
const DIREITA = new Set(["moeda", "numero"]);
const PRIORIDADE = { nome: 1, total: 4, situacao: 5, titulo: 6, arrecadacao: 7, numero_darf: 8 };

const desenharCelula = (c, r) => (DESENHOS[c.coluna] ? DESENHOS[c.coluna](r, c) : formatarValor(c, c.dado ? r[c.dado] : r[`col_${c.coluna}`]));
const colunaAcoes = (r) => `<div class="btn-group"><button type="button" class="btn btn-sm btn-light border btn-ver-previa" data-codigo="${r.id}">Ver</button>${botaoMaisAcoes(menuAcoes(r))}</div>`;

/** Cria a grid. Devolve { tabela, ordenacao }. */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(`
        <table id="datatable-pagamentos" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
            <tbody></tbody>
        </table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { ordenacao[i + 1] = c.ordem || (c.dado ? "" : c.coluna); });
    const inicial = colunas.findIndex((c) => c.coluna === "arrecadacao") + 1 || 1;
    const tabela = $("#datatable-pagamentos").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]], order: [[inicial, "desc"]], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1, orderable: !!ordenacao[i + 1], responsivePriority: prioridadeColuna(PRIORIDADE, c, i), className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : "",
            })),
            { targets: colunas.length + 1, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "desc" };
            const params = {
                offset: data.start, limit: data.length, colunas: colunas.map((c) => c.coluna).join(","),
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "arrecadacao", ordem: ordem.dir }]),
            };
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "" && v !== undefined) params[k] = v; });
            api_get("/pagamento_cbs", params)
                .then((resposta) => {
                    if (typeof resposta === "string") throw new Error(resposta);
                    const itens = resposta && Array.isArray(resposta.data) ? resposta.data : [];
                    const total = Number(resposta.total) || 0;
                    registros.clear();
                    itens.forEach((r) => registros.set(String(r.id), r));
                    callback({ draw: data.draw, recordsTotal: total, recordsFiltered: total, data: itens.map((r) => [r.id, ...colunas.map((c) => desenharCelula(c, r)), colunaAcoes(r)]) });
                    aoCarregar(total, resposta.totais || null);
                })
                .catch((erro) => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    const status = (String((erro && erro.message) || "").match(/HTTP error: (\d+)/) || [])[1];
                    toastr["error"](status === "403" ? "Você não tem permissão para consultar os pagamentos de CBS (1063.01)."
                        : status === "422" ? "O filtro avançado tem uma condição inválida. Revise o filtro."
                            : status === "409" ? "O banco desta empresa ainda não recebeu a atualização dos pagamentos de CBS. Fale com o suporte da MaestriaTech."
                                : "Não foi possível carregar os pagamentos. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}
