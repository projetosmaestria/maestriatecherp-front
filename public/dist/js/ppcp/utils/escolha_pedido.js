import { api_requisicao } from "../../helpers/api/requisicao.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { escapar, plural } from "./etapas.js";

/*
 * Escolha do pedido de venda no Gerador de OPs e no Importador de estruturas (app/Views/ppcp/includes/escolha_pedido.php).
 * GET /pedido com tela=ppcp: a API aceita com a 424.02, mesmo sem as permissões de consulta de pedidos.
 *
 *   criarEscolhaPedido({ chave, aoEscolher }) -> { atualizar() }
 *     chave: nome dos filtros no sessionStorage; aoEscolher(pedido): clique ou Enter na linha
 */
const CORES = { AI: "badge-primary", AP: "badge-warning", FI: "badge-success", FP: "badge-info", BM: "badge-secondary" };

/** Quantos itens do pedido já têm ordem: { gerados, itens, completo }. */
export function andamentoOrdens(p) {
    const itens = parseInt(p.total_itens || p.qtd_itens || p.total_produtos_qtd || p.total_produtos, 10) || 0;
    const gerados = parseInt(p.total_op_geradas, 10) || 0;
    return { itens, gerados, completo: itens > 0 && gerados >= itens };
}

export function rotuloPedido(p) {
    const cliente = p.cliente ? p.cliente.nome : "";
    return `Pedido ${escapar(p.codigo)}${p.id_interna ? ` (${escapar(p.id_interna)})` : ""}${cliente ? ` · ${escapar(cliente)}` : ""}`;
}

export function criarEscolhaPedido({ chave, aoEscolher }) {
    const guardado = `saxweb_${chave}_pedidos`;
    const situacoes = $("#pedido_situacao option").map((_, o) => o.value).get().filter(Boolean);
    const nomeSituacao = (s) => $(`#pedido_situacao option[value="${s}"]`).text() || s;
    try {
        const f = JSON.parse(sessionStorage.getItem(guardado) || "{}");
        $("#pedido_texto").val(f.texto || "");
        $("#pedido_situacao").val(situacoes.includes(f.situacao) ? f.situacao : "");
    } catch { /* filtro guardado ilegível: começa do padrão */ }
    const filtros = () => ({ texto: String($("#pedido_texto").val()).trim(), situacao: $("#pedido_situacao").val() });

    const celulas = {
        pedido: (p) => `<div class="grid-titulo grid-numero">${escapar(p.codigo)}</div>${p.id_interna ? `<div class="grid-subtitulo">${escapar(p.id_interna)}</div>` : ""}`,
        cliente: (p) => `<div class="grid-titulo">${escapar(p.cliente ? p.cliente.nome : "Sem cliente")}</div>${p.vendedor && p.vendedor.nome ? `<div class="grid-subtitulo">Vendedor: ${escapar(p.vendedor.nome)}</div>` : ""}`,
        data: (p) => (/^\d{4}-\d{2}-\d{2}/.test(String(p.data_cadastro || "")) ? String(p.data_cadastro).slice(0, 10).split("-").reverse().join("/") : ""),
        ordens: (p) => {
            const a = andamentoOrdens(p);
            const [cor, texto] = !a.gerados ? ["badge-light border", "Nenhuma"] : a.completo ? ["badge-success", "Todas"] : ["badge-warning", "Parte"];
            return `<span class="badge ${cor}">${texto}</span> <span class="grid-numero small text-muted">${a.gerados} de ${a.itens}</span>`;
        },
    };

    const tabela = $("#grid_pedidos").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, ordering: false,
        pageLength: 25, lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        ajax: async (data, callback) => {
            const f = filtros();
            const params = new URLSearchParams({ offset: data.start, limit: data.length, texto: f.texto, tipo: "1", tela: "ppcp", situacao: f.situacao || situacoes.join(",") });
            const r = await api_requisicao("GET", `/pedido/?${params}`, null, { silencioso: true });
            const total = r.ok ? Number(r.dados.total ?? (r.dados.data || []).length) || 0 : 0;
            $("#pedido_resumo").html(r.ok
                ? `<strong>${plural(total, "pedido", "pedidos")}</strong>${f.situacao ? ` · ${escapar(nomeSituacao(f.situacao))}` : ""}${f.texto ? ` · "${escapar(f.texto)}"` : ""}`
                : '<span class="text-danger">Não foi possível carregar os pedidos.</span> <button type="button" class="btn btn-link btn-sm" id="btnRepetirPedidos">Tentar de novo</button>');
            callback({ draw: data.draw, recordsTotal: total, recordsFiltered: total, data: r.ok ? r.dados.data || [] : [] });
        },
        columns: [
            { data: null, render: (p) => celulas.pedido(p), responsivePriority: 1 },
            { data: null, render: (p) => celulas.cliente(p), responsivePriority: 2 },
            { data: null, render: (p) => escapar(p.marcas || ""), responsivePriority: 7 },
            { data: null, render: (p) => celulas.data(p), className: "text-nowrap", responsivePriority: 6 },
            { data: null, render: (p) => `<span class="badge ${CORES[p.situacao] || "badge-secondary"}">${escapar(nomeSituacao(p.situacao))}</span>`, responsivePriority: 5 },
            { data: null, render: (p) => celulas.ordens(p), className: "text-nowrap", responsivePriority: 4 },
            { data: null, defaultContent: '<button type="button" class="btn btn-sm btn-light border btn-escolher-pedido">Escolher</button>', className: "text-right", responsivePriority: 3 },
        ],
        createdRow: (linha) => { linha.tabIndex = 0; },
    });

    const recarregar = () => {
        sessionStorage.setItem(guardado, JSON.stringify(filtros()));
        tabela.ajax.reload();
    };
    let espera;
    $("#pedido_texto").on("input", () => { clearTimeout(espera); espera = setTimeout(recarregar, 350); });
    $("#pedido_situacao").on("change", recarregar);
    $("#btnLimparPedidos").on("click", () => { $("#pedido_texto").val(""); $("#pedido_situacao").val(""); recarregar(); });
    $("#pedido_resumo").on("click", "#btnRepetirPedidos", () => tabela.ajax.reload());

    const escolher = (linha) => {
        const pedido = tabela.row(linha).data();
        if (pedido) aoEscolher(pedido);
    };
    $("#grid_pedidos tbody")
        .on("click", "tr", function (e) {
            // No celular a primeira célula abre os detalhes da linha (DataTables Responsive)
            if ($(e.target).closest("td").is(".dtr-control") && $("#grid_pedidos").hasClass("collapsed")) return;
            escolher($(this).hasClass("child") ? $(this).prev() : this);
        })
        .on("keydown", "tr", function (e) { if (e.key === "Enter" && e.target === this) escolher(this); });

    return { atualizar: () => tabela.ajax.reload(null, false) };
}
