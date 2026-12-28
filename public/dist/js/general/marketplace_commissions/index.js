import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia } from "./utils/previa.js";
import { criarFormulario } from "./utils/manual.js";
import { criarRecalculo } from "./utils/recalculo.js";
import { consultarApi } from "../../helpers/api/consulta.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarFiltroAvancado } from "../../helpers/filtro_lista.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { buscarColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import { escapar, moeda } from "../../helpers/acoes_registro.js";

/*
 * Vendas > Gerenciador de Comissão Marketplace (TFrmGestaoComissaoMarketplace do desktop, permissão 696): os filtros do
 * desktop (empresa, pedido ou código interno, vendedor/marketplace, tipo, integração e os cinco períodos) mais a origem;
 * grid com colunas e prévia com os itens calculados; lançamento manual; recálculo com simulação; exportação (o
 * Imprimir do desktop não fazia nada).
 */

const CHAVE_FILTROS = "gestao_comissao_marketplace_filtros";
const lerSalvo = () => { try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null") || {}; } catch (e) { return {}; } };
const opcoesHtml = (mapa, primeiro) => `<option value="">${escapar(primeiro)}</option>${Object.entries(mapa).map(([v, t]) => `<option value="${escapar(v)}">${escapar(t)}</option>`).join("")}`;
const p2 = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
// Como o desktop: cadastro da comissão do início do mês até hoje
const periodoPadrao = () => { const h = new Date(); return { cadastro_de: iso(new Date(h.getFullYear(), h.getMonth(), 1)), cadastro_ate: iso(h) }; };

$(async function () {
    const [resposta, colunasGrid] = await Promise.all([consultarApi("/gestao_comissao_marketplace/opcoes"), carregarColunasGrid("gestao_comissao_marketplace")]);
    if (!resposta.ok) { avisarErroApi(resposta, "Gerenciador de Comissão Marketplace"); return; }
    const o = resposta.dados;
    $("#filtro_empresa").html(`<option value="">Todas</option><option value="sem">Sem empresa</option>${o.empresas.map((e) => `<option value="${e.codigo}">${escapar(e.texto)}</option>`).join("")}`);
    $("#filtro_tipo").html(opcoesHtml(o.tipos, "Todos"));
    $("#filtro_api").html(opcoesHtml(o.apis, "Todas"));
    $("#filtro_origem").html(opcoesHtml(o.origens, "Todas"));
    $("#periodos_extras").html(Object.entries(o.periodos).filter(([k]) => k !== "cadastro").map(([k, t]) => `
        <div class="form-group"><label for="filtro_${k}_de">${escapar(t)} de</label><input type="date" id="filtro_${k}_de" class="form-control filtro-recarrega" data-periodo="${k}_de"></div>
        <div class="form-group"><label for="filtro_${k}_ate">até</label><input type="date" id="filtro_${k}_ate" class="form-control filtro-recarrega" data-periodo="${k}_ate"></div>`).join(""));

    const aplicar = (s) => {
        const padrao = s.cadastro_de === undefined && s.cadastro_ate === undefined ? periodoPadrao() : {};
        $("#filtro_empresa").val(s.empresa || "");
        $("#filtro_pedido").val(s.pedido || "");
        $("#filtro_vendedor").val(s.vendedor || "");
        $("#filtro_vendedor_texto").val(s.vendedor ? s.vendedor_texto || s.vendedor : "");
        ["tipo", "api", "origem"].forEach((k) => $(`#filtro_${k}`).val(s[k] || ""));
        $("[data-periodo]").each(function () { const k = $(this).data("periodo"); $(this).val(s[k] ?? padrao[k] ?? ""); });
        const extras = $("#periodos_extras [data-periodo]").toArray().filter((el) => el.value).length;
        $("#btnMaisFiltros").html(`<i class="fas fa-sliders-h mr-1"></i> Mais datas${extras ? ` (${extras})` : ""}`);
    };
    aplicar(lerSalvo());
    const lerFiltros = () => {
        const f = { empresa: $("#filtro_empresa").val(), pedido: $("#filtro_pedido").val().trim(), vendedor: $("#filtro_vendedor").val(), tipo: $("#filtro_tipo").val(), api: $("#filtro_api").val(), origem: $("#filtro_origem").val() };
        $("[data-periodo]").each(function () { f[$(this).data("periodo")] = $(this).val(); });
        return f;
    };

    let tabela = null;
    const avancado = await ligarFiltroAvancado({ tela: "gestao_comissao_marketplace", recurso: "/gestao_comissao_marketplace", singular: "lançamento", plural: "lançamentos", filtros: lerFiltros, aoAplicar: () => recarregar() });
    const filtrosDaGrid = () => ({ ...lerFiltros(), ...avancado.parametros() });
    let ordenacao = {};
    const recarregar = () => {
        avancado.guardar();
        try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({ ...lerFiltros(), vendedor_texto: $("#filtro_vendedor_texto").val() })); } catch (e) { /* armazenamento indisponível */ }
        const extras = $("#periodos_extras [data-periodo]").toArray().filter((el) => el.value).length;
        $("#btnMaisFiltros").html(`<i class="fas fa-sliders-h mr-1"></i> Mais datas${extras ? ` (${extras})` : ""}`);
        if (tabela) tabela.ajax.reload();
    };
    const aoCarregar = (r) => $("#resumo_filtros").html(r ? `${r.total.toLocaleString("pt-BR")} lançamento${r.total === 1 ? "" : "s"} · base ${moeda(r.totais.base)} · comissão <b>${moeda(r.totais.comissao)}</b>` : "");
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: filtrosDaGrid, aoCarregar, colunas: colunasEscolhidas(colunasGrid) }));
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "gestao_comissao_marketplace", estado: colunasGrid, aoAplicar: montarGrid }));

    const previa = criarPrevia();
    let selecionado = null;
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-gcm", tabela: () => tabela, abrir: (id) => { selecionado = registros.get(String(id)) || null; previa.abrir(id); } });
    $("#grid-lista").on("click", "#datatable-gcm tbody tr", function () { const d = tabela.row(this).data(); if (d) selecionado = registros.get(String(d[0])) || null; });

    const atualizar = (id) => { tabela.ajax.reload(null, false); if (id) previa.abrir(id); };
    const formulario = criarFormulario({ opcoes: o, aoGravar: atualizar });
    const recalculo = criarRecalculo({ opcoes: o, aoAplicar: () => { previa.fechar(); tabela.ajax.reload(null, false); } });

    async function excluir(id) {
        const l = registros.get(String(id)) || { id };
        const ok = await Swal.fire({
            icon: "warning", title: "Excluir o lançamento manual",
            html: `Excluir o lançamento <b>${escapar(l.id)}</b>${l.pedido ? ` do pedido ${escapar(l.pedido)}` : ""}${l.comissao !== undefined ? ` (${escapar(l.tipo_nome)} ${moeda(l.comissao)})` : ""}?`,
            showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
        });
        if (!ok.isConfirmed) return;
        const r = await api_requisicao("DELETE", `/gestao_comissao_marketplace/${id}`);
        if (!r.ok) { avisarErroApi(r, "Excluir o lançamento"); return; }
        toastr["success"](r.dados.message);
        previa.fechar();
        tabela.ajax.reload(null, false);
    }
    $(document).on("click", "[data-acao-gcm]", async function (e) {
        e.preventDefault();
        if ($(this).is("[data-sem-permissao]")) return;
        const id = String($(this).data("id"));
        if ($(this).data("acao-gcm") === "excluir") { excluir(id); return; }
        const r = await consultarApi(`/gestao_comissao_marketplace/${id}`);
        if (!r.ok) { avisarErroApi(r, "Carregar o lançamento"); return; }
        formulario.abrir({ l: r.dados });
    });
    $("#btnNovo").on("click", function () { if ($(this).is("[data-sem-permissao]")) return; formulario.abrir({ base: selecionado }); });
    $("#btnRecalcular").on("click", function () {
        if ($(this).is("[data-sem-permissao]")) return;
        const f = lerFiltros();
        recalculo.abrir({ de: f.pedido_de || f.cadastro_de, ate: f.pedido_ate || f.cadastro_ate, empresa: f.empresa });
    });

    $(document).on("change", ".filtro-recarrega", function () {
        const k = $(this).data("periodo");
        if (k) {
            const base = k.replace(/_(de|ate)$/, "");
            const de = $(`#filtro_${base}_de`).val();
            const ate = $(`#filtro_${base}_ate`).val();
            if (de && ate && de > ate) { toastr["warning"]("A data inicial é depois da data final."); return; }
        }
        recarregar();
    });
    let temporizador = null;
    $("#filtro_pedido").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 450); });
    $("#btnBuscarVendedor").on("click", () => buscarColaborador({
        titulo: "Vendedor/marketplace", params: { ativo: "" },
        aoSelecionar: (c) => { $("#filtro_vendedor").val(c.codigo); $("#filtro_vendedor_texto").val(textoColaborador(c)); recarregar(); },
    }));
    $("#btnTodosVendedores").on("click", () => { if (!$("#filtro_vendedor").val()) return; $("#filtro_vendedor, #filtro_vendedor_texto").val(""); recarregar(); });
    $("#btnLimparFiltros").on("click", () => { avancado.limpar(); aplicar({}); recarregar(); });

    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [0, "asc"];
        const params = new URLSearchParams({ ...lerFiltros(), ...avancado.parametros({ comTexto: true }), ordem: ordenacao[coluna] || "", direcao, vendedor_texto: $("#filtro_vendedor_texto").val() });
        abrirExportacao({ url: `${window.base_url || ""}/general/marketplace_commissions/exportar/${formato}?${params}`, formato, tabela, titulo: "Comissões marketplace" });
    });
    $(document).on("show.bs.collapse hide.bs.collapse", "#mais_filtros", (e) => $("#btnMaisFiltros").attr("aria-expanded", e.type === "show"));
});
