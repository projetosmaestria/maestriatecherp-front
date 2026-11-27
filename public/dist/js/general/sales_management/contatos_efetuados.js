import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { consultarApi } from "../../helpers/api/consulta.js";
import { avisarErroApi } from "../../helpers/api/requisicao.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { buscarCliente, textoCliente } from "../../helpers/buscas/cliente.js";
import { buscarColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import { escapar, dataBr } from "../../helpers/acoes_registro.js";

/*
 * Gestão de Vendas > Relatório Contatos Efetuados (TFRM_RelatorioContatosEfetuados do desktop), só leitura.
 * Filtros do desktop: empresa (só as liberadas; vale para as vendas), período (abre no mês atual e, ao mudar a data
 * inicial, a final vai para o fim do mês), vendedor (o usuário; outros só com a 482.09), cliente, canal e agrupar por
 * data, vendedor ou cliente. A grid traz o cabeçalho de cada grupo com as vendas e notas (por data ou vendedor), como o
 * GroupHeader do relatório; o PDF (o Imprimir do desktop), a planilha e o CSV saem com os mesmos filtros.
 * API: /gestao_vendas/contatos_efetuados (opcoes, lista e relatorio).
 */

const API = "/gestao_vendas/contatos_efetuados";
const CHAVE_FILTROS = "contatos_efetuados_filtros";
const lerSalvo = () => { try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null") || {}; } catch (e) { return {}; } };
const opcoesHtml = (mapa, vazio) => (vazio ? `<option value="">${escapar(vazio)}</option>` : "") + Object.entries(mapa).map(([v, t]) => `<option value="${escapar(v)}">${escapar(t)}</option>`).join("");
const p2 = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const fimDoMes = (valor) => { const [a, m] = valor.split("-").map(Number); return iso(new Date(a, m, 0)); };
const diasEntre = (de, ate) => Math.round((new Date(`${ate}T00:00:00`) - new Date(`${de}T00:00:00`)) / 86400000);
const inteiro = (n) => Number(n || 0).toLocaleString("pt-BR");

$(async function () {
    const resposta = await consultarApi(`${API}/opcoes`);
    if (!resposta.ok) { avisarErroApi(resposta, "Relatório Contatos Efetuados"); return; }
    const o = resposta.dados;
    const casas = o.parametros.casas_decimais;
    const valor = (v) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
    const podeOutros = o.pode.outros_vendedores;
    const usuario = { codigo: o.usuario.codigo, texto: `${o.usuario.codigo} - ${o.usuario.nome}` };

    $("#filtro_empresa").html(`<option value="">Todas</option>${o.empresas.map((e) => `<option value="${e.codigo}">${escapar(e.texto)}</option>`).join("")}`);
    $("#filtro_canal").html(opcoesHtml(o.canais, "Todos"));
    $("#filtro_agrupar").html(opcoesHtml(o.agrupamentos));
    if (!podeOutros) {
        $("#btnFiltroVendedor").prop("disabled", true).attr("title", "Para ver os contatos de outros vendedores é preciso a permissão 482.09");
    }
    const notas = [];
    if (o.parametros.divisor > 1) notas.push(`Vendas divididas por ${inteiro(o.parametros.divisor)}.`);
    if (o.parametros.descontar_devolucoes) notas.push("As devoluções são descontadas.");
    if (o.parametros.com_transacoes) notas.push("Só contam as transações dos Parâmetros de Ranque de Vendas.");
    if (notas.length) $("#ajuda_vendas").append(` ${escapar(notas.join(" "))}`);

    const aplicar = (s) => {
        $("#filtro_empresa").val(s.empresa || "");
        $("#filtro_de").val(s.de || o.periodo.de);
        $("#filtro_ate").val(s.ate || o.periodo.ate);
        // Como o desktop: o vendedor começa no usuário logado
        const vendedor = podeOutros && s.vendedor !== undefined ? { codigo: s.vendedor, texto: s.vendedor_texto } : usuario;
        $("#filtro_vendedor").val(vendedor.codigo || "");
        $("#filtro_vendedor_texto").val(vendedor.codigo ? vendedor.texto : "");
        $("#filtro_cliente").val(s.cliente || "");
        $("#filtro_cliente_texto").val(s.cliente ? s.cliente_texto : "");
        $("#filtro_canal").val(s.canal || "");
        $("#filtro_agrupar").val(s.agrupar || "nenhum");
    };
    aplicar(lerSalvo());

    const lerFiltros = () => ({
        empresa: $("#filtro_empresa").val(), de: $("#filtro_de").val(), ate: $("#filtro_ate").val(), vendedor: $("#filtro_vendedor").val(),
        cliente: $("#filtro_cliente").val(), canal: $("#filtro_canal").val(), agrupar: $("#filtro_agrupar").val(),
    });
    /** O que a API recusaria, avisado antes de consultar. */
    function problema(f) {
        if (!f.de || !f.ate) return "Informe a data inicial e a final.";
        if (f.de > f.ate) return "A data inicial é depois da data final.";
        if (diasEntre(f.de, f.ate) >= o.maximo_dias) return `Escolha um período de até ${o.maximo_dias} dias.`;
        return "";
    }

    let tabela = null;
    let ultimoPedido = 0;
    const grupos = new Map();
    const recarregar = () => {
        const f = lerFiltros();
        const p = problema(f);
        if (p) { toastr["warning"](p); return; }
        try {
            sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({ ...f, vendedor_texto: $("#filtro_vendedor_texto").val(), cliente_texto: $("#filtro_cliente_texto").val() }));
        } catch (e) { /* armazenamento indisponível */ }
        tabela.ajax.reload();
    };
    const resumo = (r) => $("#resumo_filtros").html(r
        ? `${inteiro(r.totais.contatos)} contato(s) · vendas no período <b>${valor(r.totais.vendas)}</b> · ${inteiro(r.totais.notas)} nota(s)`
        : "");
    const seloCanal = (l) => `<span class="selo-canal ${escapar(l.canal)}">${escapar(l.canal_nome)}</span>`;
    const linhaGrid = (l) => [
        l.id,
        `<span class="text-nowrap">${escapar(dataBr(l.data))}</span><div class="grid-subtitulo">${escapar(l.hora)}</div>`,
        `<div class="grid-titulo">${escapar(l.cliente_nome)}</div><div class="grid-subtitulo">Cliente ${l.cliente}${l.clientes > 1 ? ` · lançado para mais ${l.clientes - 1} cliente(s)` : ""}</div>`,
        escapar(l.vendedor_nome),
        seloCanal(l),
        l.efetivado ? '<i class="fas fa-check text-success" title="Efetivado"></i><span class="sr-only">Sim</span>' : '<span class="text-muted">Não</span>',
        escapar(l.mensagem),
    ];

    $("#grid-lista").html(`
        <table id="datatable-contatos" class="table grid-padrao">
            <thead><tr><th>ID</th><th>Data/hora</th><th>Cliente</th><th>Vendedor</th><th>Canal</th><th>Efetivado</th><th>Mensagem</th></tr></thead>
            <tbody></tbody>
        </table>`);
    tabela = $("#datatable-contatos").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, ordering: false, pageLength: 50,
        lengthMenu: [[25, 50, 100, 300], [25, 50, 100, 300]], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, visible: false },
            { targets: 1, responsivePriority: 1 }, { targets: 2, responsivePriority: 2 }, { targets: 4, responsivePriority: 3 },
            { targets: 6, responsivePriority: 4, className: "col-mensagem" }, { targets: 3, responsivePriority: 5 }, { targets: 5, responsivePriority: 6, className: "text-center" },
        ],
        // Cabeçalho de cada grupo (o GroupHeader do desktop), com as vendas e notas por data ou vendedor
        drawCallback() {
            const api = this.api();
            const visiveis = api.columns(":visible").count();
            let anterior = null;
            api.rows({ page: "current" }).every(function () {
                const chave = String(this.data()[7] ?? "");
                if (!chave || chave === anterior) return;
                anterior = chave;
                const g = grupos.get(chave);
                if (!g) return;
                const valores = [`${inteiro(g.contatos)} contato(s)`];
                if (g.vendas !== null) valores.push(`vendas ${valor(g.vendas)}`, `${inteiro(g.notas)} nota(s)`);
                $(this.node()).before(`<tr class="linha-grupo"><td colspan="${visiveis}">${escapar(g.rotulo)}<span class="grupo-valores">${valores.join(" · ")}</span></td></tr>`);
            });
        },
        ajax: (data, callback) => {
            const f = lerFiltros();
            if (problema(f)) { callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] }); return; }
            const pedido = ++ultimoPedido;
            consultarApi(API, { ...f, offset: data.start, limit: data.length }).then((r) => {
                if (pedido !== ultimoPedido) return;
                if (!r.ok) {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"](r.mensagem || "Não foi possível carregar os contatos.");
                    resumo(null);
                    return;
                }
                grupos.clear();
                Object.values(r.dados.grupos || {}).forEach((g) => grupos.set(String(g.chave), g));
                // A chave do grupo vai numa posição a mais (fora das colunas) para o cabeçalho do grupo
                callback({ draw: data.draw, recordsTotal: r.dados.total, recordsFiltered: r.dados.total, data: r.dados.data.map((l) => [...linhaGrid(l), l.grupo]) });
                resumo(r.dados);
            });
        },
    });

    $("#filtros").on("change", ".filtro-recarrega", function () {
        if (this.id === "filtro_de" && this.value) $("#filtro_ate").val(fimDoMes(this.value));
        recarregar();
    });
    $("#btnFiltroVendedor").on("click", () => buscarColaborador({
        titulo: "Contatos do vendedor",
        aoSelecionar: (r) => { $("#filtro_vendedor").val(r.codigo); $("#filtro_vendedor_texto").val(textoColaborador(r)); recarregar(); },
        temValor: () => Boolean($("#filtro_vendedor").val()),
        aoLimpar: () => { $("#filtro_vendedor, #filtro_vendedor_texto").val(""); recarregar(); },
    }));
    $("#btnFiltroCliente").on("click", () => buscarCliente({
        titulo: "Contatos do cliente",
        params: {},
        aoSelecionar: (r) => { $("#filtro_cliente").val(r.codigo); $("#filtro_cliente_texto").val(textoCliente(r)); recarregar(); },
        temValor: () => Boolean($("#filtro_cliente").val()),
        aoLimpar: () => { $("#filtro_cliente, #filtro_cliente_texto").val(""); recarregar(); },
    }));
    $("#btnLimparFiltros").on("click", () => { aplicar({}); recarregar(); });

    const exportar = (formato) => {
        const f = lerFiltros();
        const p = problema(f);
        if (p) { toastr["warning"](p); return; }
        abrirExportacao({ url: `${window.base_url || ""}/general/sales_management/contatos_efetuados/exportar/${formato}?${new URLSearchParams(f)}`, formato, tabela, titulo: "Relatório Contatos Efetuados" });
    };
    $(".btn-exportar").on("click", function (e) { e.preventDefault(); exportar($(this).data("formato")); });
    $("#btnRelatorio").on("click", () => exportar("pdf"));
});
