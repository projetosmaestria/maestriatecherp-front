import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { colunasEscolhidas, formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { escapar, seloEtapa, textoPrazo } from "./entregas.js";

/*
 * Lista do Controle de pedidos (DataTables serverSide, GET /controle_pedidos) com as colunas escolhidas pelo usuário
 * (GET /grid_preferencia/vendas_controle_pedidos) e caixa de seleção na primeira coluna.
 */

const SITUACOES = {
    AI: ["Aprovado", "success"], AP: ["Aprovado parcial", "success"], FP: ["Faturado parcial", "info"],
    FI: ["Faturado", "primary"], BM: ["Baixado", "secondary"], CA: ["Cancelado", "secondary"],
};
const base = () => window.base_url || "";
const moeda = (v) => (parseFloat(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) && String(d) > "1900" ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");

function corStatus(bgr) {
    const n = parseInt(bgr, 10);
    if (!n && n !== 0) return "";
    const hex = (v) => v.toString(16).padStart(2, "0");
    return `#${hex(n & 0xff)}${hex((n >> 8) & 0xff)}${hex((n >> 16) & 0xff)}`;
}

function colunaStatus(r) {
    if (!r.status_nome) return '<span class="grid-subtitulo">—</span>';
    const c = corStatus(r.status_cor);
    return `${c ? `<i class="fas fa-circle mr-1" style="color:${c}" aria-hidden="true"></i>` : ""}${escapar(r.status_nome)}`;
}

function colunaTelefone(r) {
    const fone = [r.cliente_celular, r.cliente_telefone].find((f) => {
        const digitos = String(f || "").replace(/\D/g, "");
        return digitos.length >= 8 && /[1-9]/.test(digitos);
    });
    return fone ? `<span class="text-nowrap">${escapar(fone)}</span>` : '<span class="grid-subtitulo">—</span>';
}

const DESENHOS = {
    numero_venda: (r) => {
        const origem = String(r.tipo) === "3" ? ' <span class="badge badge-light border">OS</span>' : "";
        const destaque = r.destacar === "S" ? ' <i class="fas fa-star text-warning" title="Destacado" aria-label="Destacado"></i>' : "";
        return `<div class="grid-titulo grid-numero">${escapar(r.codigo)}${destaque}${origem}</div><div class="grid-subtitulo text-nowrap">${dataBr(r.data_pedido || r.data_cadastro)}</div>`;
    },
    cliente: (r) => {
        const nome = textoValido(r.cliente_nome) || `Cliente ${r.cliente_codigo}`;
        const apelido = textoValido(r.cliente_apelido);
        const local = [r.cliente_cidade, r.cliente_uf].filter(Boolean).join("/");
        const sub = [apelido && !nome.toLowerCase().includes(apelido.toLowerCase()) ? apelido : "", local].filter(Boolean).join(" · ");
        return `<div class="grid-titulo">${escapar(nome)}</div>${sub ? `<div class="grid-subtitulo">${escapar(sub)}</div>` : ""}`;
    },
    total: (r) => `<div class="grid-numero">${moeda(r.total_geral)}</div>`,
    situacao: (r, chaves) => {
        const [nome, cor] = SITUACOES[r.situacao] || [r.situacao_nome || r.situacao, "secondary"];
        const html = `<span class="badge badge-${cor}">${escapar(nome)}</span>`;
        return !chaves.includes("status") && r.status_nome ? `${html}<div class="grid-subtitulo mt-1">${colunaStatus(r)}</div>` : html;
    },
    status: (r) => colunaStatus(r),
    telefone: (r) => colunaTelefone(r),
    etapa: (r) => {
        const sub = r.etapa === "entregue" && r.data_entrega_rastreio ? `em ${dataBr(r.data_entrega_rastreio)}`
            : r.etapa === "transito" && r.data_coleta ? `coletado em ${dataBr(r.data_coleta)}` : "";
        return `${seloEtapa(r.etapa)}${sub ? `<div class="grid-subtitulo">${sub}</div>` : ""}`;
    },
    notas: (r) => (r.notas
        ? `<span class="grid-numero">${escapar(r.notas)}</span>${r.ultima_emissao ? `<div class="grid-subtitulo">emitida ${dataBr(r.ultima_emissao)}</div>` : ""}`
        : '<span class="grid-subtitulo">—</span>'),
    prazo: (r) => {
        if (!r.previsao) return '<span class="grid-subtitulo">—</span>';
        const p = textoPrazo(r);
        return `<span class="text-nowrap">${dataBr(r.previsao)}</span>${p.texto && r.etapa !== "entregue" ? `<div class="grid-subtitulo cp-prazo ${p.classe}">${p.texto}</div>` : ""}`;
    },
};
const PRIORIDADE = { cliente: 1, numero: 4, etapa: 5, total_geral: 6, prazo: 7, notas: 8, situacao: 9, vendedor: 10 };
const DIREITA = new Set(["moeda", "quantidade", "numero", "total"]);

function desenharCelula(coluna, r, chaves) {
    if (DESENHOS[coluna.tipo]) return DESENHOS[coluna.tipo](r, chaves);
    if (coluna.coluna === "vendedor") return `<span class="text-nowrap">${escapar(textoValido(r.vendedor_nome))}</span>`;
    return formatarValor(coluna, r[coluna.dado]);
}

/**
 * montarLista({ container, colunasGrid, parametros: () => params, menu: (r) => HTML, registros: Map, aoDesenhar: (total, valor) => {} })
 * Devolve { tabela, ordenacao } (ordenacao: índice da coluna → campo da API).
 */
export function montarLista({ container, colunasGrid, parametros, menu, registros, aoDesenhar }) {
    const colunas = colunasEscolhidas(colunasGrid);
    const chaves = colunas.map((c) => c.coluna);
    const ordenacao = {};
    colunas.forEach((col, i) => { if (col.ordem) ordenacao[i + 1] = col.ordem; });
    let valorTotal = 0;
    $(container).html(`
        <table id="datatable-controle" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
            <tbody></tbody>
        </table>`);

    const tabela = $("#datatable-controle").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[1, "desc"]],
        language: { ...IDIOMA_DATATABLE, emptyTable: "Nenhum pedido encontrado", zeroRecords: "Nenhum pedido encontrado" },
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((col, i) => ({
                targets: i + 1,
                orderable: !!col.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, col, i),
                className: DIREITA.has(col.tipo) ? "text-right text-nowrap" : col.tipo === "data" ? "text-nowrap" : "",
            })),
            { targets: colunas.length + 1, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        createdRow: (linha, dados) => {
            const r = registros.get(String(dados.codigo));
            if (r && r.destacar === "S") $(linha).addClass("linha-destacada");
        },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: 1, dir: "desc" };
            api_get("/controle_pedidos/", {
                ...parametros(),
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "codigo", ordem: ordem.dir }]),
                colunas: chaves.join(","),
            })
                .then((resposta) => {
                    const lista = resposta && Array.isArray(resposta.data) ? resposta.data : [];
                    const total = resposta && resposta.total ? parseInt(resposta.total, 10) : 0;
                    valorTotal = resposta ? parseFloat(resposta.valor_total) || 0 : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => registros.set(String(r.codigo), r) && Object.assign(
                            [r.codigo, ...colunas.map((col) => desenharCelula(col, r, chaves)),
                                `<div class="btn-group"><a href="${base()}/sales/details_view/${encodeURIComponent(r.codigo)}" class="btn btn-sm btn-light border">Ver</a>${botaoMaisAcoes(menu(r))}</div>`],
                            { codigo: r.codigo },
                        )),
                    });
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os pedidos. Tente novamente.");
                });
        },
    });
    tabela.on("draw", () => { if (aoDesenhar) aoDesenhar(tabela.page.info().recordsDisplay, valorTotal); });
    return { tabela, ordenacao };
}
