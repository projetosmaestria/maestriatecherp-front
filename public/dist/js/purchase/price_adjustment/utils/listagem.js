import { prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { avisoPermissao } from "../../../helpers/permissao.js";

/*
 * Grid da prévia de Compras > Custos e preços > Reajuste de preços (POST /preco/reajuste/previa, paginada no servidor):
 * caixa de seleção na primeira coluna, colunas escolhidas pelo usuário (tela "reajuste_precos") e cada valor com o
 * antes → depois. Sem a permissão de custos (009.11) as colunas de custo mostram o cadeado (nunca somem).
 */

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const moeda = (v, casas = 4) => (v === null || v === undefined ? "" : Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: casas }));
const pct = (v, casas = 2) => `${Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: casas })}%`;
const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) ? String(d).slice(0, 10).split("-").reverse().join("/") : "");

// coluna → campo de "alterados" que a destaca
const CAMPO = { custo: "custo", ult_custo: "ult_custo", preco: "preco", lbv: "lbv", lbc: "lbc", comp: "margem", promocao: "promocao", validade: "validade", desc_perc: "desconto", preco_minimo: "preco" };

function cadeado() {
    const aviso = avisoPermissao("custos");
    return `<span class="rp-cadeado" data-sem-permissao="${escapar(aviso)}" title="Sem a permissão de ver custos"><i class="fas fa-lock"></i></span>`;
}

function antesDepois(l, dado, formatar) {
    const a = l.antes[dado];
    const d = l.depois[dado];
    if (a === null && d === null) return cadeado();
    const mudou = (l.alterados || []).includes(CAMPO[dado]) && String(formatar(a)) !== String(formatar(d));
    if (!mudou) return `<span class="grid-numero">${formatar(a) || "—"}</span>`;
    return `<span class="rp-de">${formatar(a) || "—"}</span><span class="grid-numero rp-para">${formatar(d) || "—"}</span>`;
}

const DESENHOS = {
    produto: (l) => `<div class="grid-titulo">${escapar(l.descricao)}${l.avisos && l.avisos.length ? ` <i class="fas fa-exclamation-triangle text-warning" title="${escapar(l.avisos.join(" "))}"></i>` : ""}</div>
        <div class="grid-subtitulo">${escapar([l.referencia, l.marca, l.indexado === "S" ? "indexado" : ""].filter(Boolean).join(" · "))}</div>`,
    reajuste_moeda: (l, c) => antesDepois(l, c.dado, (v) => moeda(v)),
    reajuste_percentual: (l, c) => antesDepois(l, c.dado, (v) => (v === null || v === undefined ? "" : pct(v, 3))),
    reajuste_data: (l, c) => antesDepois(l, c.dado, (v) => dataBr(v)),
    reajuste_desconto: (l) => {
        if (!l.antes.tem_desconto && !l.depois.tem_desconto) return '<span class="grid-subtitulo">—</span>';
        return antesDepois(l, "desc_perc", (v) => pct(v)) + `<div class="grid-subtitulo">${moeda(l.depois.desc_valor)}</div>`;
    },
    variacao: (l) => {
        const v = Number(l.variacao || 0);
        if (!v) return '<span class="grid-subtitulo">—</span>';
        return `<span class="grid-numero ${v > 0 ? "rp-sobe" : "rp-desce"}">${v > 0 ? "+" : ""}${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%</span>`;
    },
};
// prioridadeColuna só aceita 1 a 3: com o preço em 3 ele (atual → novo) fica à vista no celular. No celular código e
// unidade são os primeiros a ir para o "+", para sobrar espaço ao nome do produto
const PRIORIDADE = { produto: 1, preco: 3 };
const POR_ULTIMO_NO_CELULAR = ["codigo", "unidade"];
const prioridade = (c, i) => (POR_ULTIMO_NO_CELULAR.includes(c.coluna) && window.matchMedia("(max-width: 576px)").matches
    ? 100 + i : prioridadeColuna(PRIORIDADE, c, i));

function desenharCelula(col, l) {
    if (col.coluna === "codigo") return `<span class="grid-numero">${escapar(l.codigo)}</span>`;
    if (col.coluna === "unidade") return `${escapar(l.unidade || "—")}${l.fator && l.fator !== 1 ? `<div class="grid-subtitulo">× ${Number(l.fator).toLocaleString("pt-BR")}</div>` : ""}`;
    if (DESENHOS[col.tipo]) return DESENHOS[col.tipo](l, col);
    return escapar(l[col.dado] ?? "") || '<span class="grid-subtitulo">—</span>';
}

/**
 * Cria a grid. corpo(): { tabela, filtros, ajustes, opcoes, localizar, somente_alteradas }.
 * Devolve { tabela, linhas } (linhas: chave → linha da prévia).
 */
function criarListagem({ corpo, aoCarregar, colunas }) {
    $("#grid-reajuste").html(`
        <table id="datatable-reajuste" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th>${escapar(c.rotulo)}</th>`).join("")}</tr></thead>
            <tbody></tbody>
        </table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const linhas = new Map();
    let ultimoPedido = 0;
    const tabela = $("#datatable-reajuste").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 2 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridade(c, i),
                className: String(c.tipo).startsWith("reajuste_") || c.tipo === "variacao" ? "text-right text-nowrap" : "",
            })),
        ],
        select: { style: "multi", selector: "td:first-child" },
        createdRow: (row, data) => {
            const l = linhas.get(String(data[0]));
            if (l && l.alterados && l.alterados.length) $(row).addClass("rp-linha-alterada");
        },
        ajax: async (data, callback) => {
            const pedido = ++ultimoPedido;
            const ordem = data.order && data.order[0] && ordenacao[data.order[0].column] ? [{ campo: ordenacao[data.order[0].column], ordem: data.order[0].dir }] : [];
            let r = null;
            try {
                const resposta = await fetch(`${api_url}/preco/reajuste/previa`, {
                    method: "POST", headers, body: JSON.stringify({ ...corpo(), offset: data.start, limit: data.length, ordem }),
                });
                r = await resposta.json().catch(() => null);
                if (!resposta.ok) throw new Error((r && r.message) || `HTTP ${resposta.status}`);
            } catch (erro) {
                if (pedido !== ultimoPedido) return;
                callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                Swal.fire({ icon: "warning", title: "Não foi possível montar a prévia", html: String(erro.message || ""), confirmButtonColor: "#3d5170" });
                return;
            }
            if (pedido !== ultimoPedido) return;
            const lista = Array.isArray(r.data) ? r.data : [];
            lista.forEach((l) => linhas.set(String(l.chave), l));
            callback({
                draw: data.draw, recordsTotal: r.total || 0, recordsFiltered: r.total || 0,
                data: lista.map((l) => [l.chave, ...colunas.map((col) => desenharCelula(col, l))]),
            });
            if (aoCarregar) aoCarregar(r);
        },
    });
    return { tabela, linhas };
}

export { criarListagem, escapar, moeda, pct, dataBr };
