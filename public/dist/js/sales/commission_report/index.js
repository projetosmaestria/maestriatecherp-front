import { criarListagem } from "./utils/listagem.js";
import { consultarApi } from "../../helpers/api/consulta.js";
import { avisarErroApi } from "../../helpers/api/requisicao.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { buscarColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import { escapar } from "../../helpers/acoes_registro.js";

/*
 * Relatórios gerenciais > Comissões (TForm_RelComis do desktop): empresa, vendedor, os períodos (cadastro, vencimento,
 * pagamento da comissão, pagamento do título e liberação), liberadas, pagas e clientes de atacado/varejo; as opções de
 * ordem, base, nome do cliente, pedido e parcela; a grid com os totais, o relatório em PDF e a planilha.
 */

const CHAVE_FILTROS = "relatorio_comissoes_filtros";
const OPCOES_PDF = "relatorio_comissoes_pdf";
const PERIODOS = ["cadastro", "vencimento", "pagamento", "titulo", "liberacao"];
const lerSalvo = (chave) => { try { return JSON.parse(sessionStorage.getItem(chave) || localStorage.getItem(chave) || "null") || {}; } catch (e) { return {}; } };
const opcoesHtml = (mapa, primeiro) => (primeiro !== undefined ? `<option value="">${escapar(primeiro)}</option>` : "") + Object.entries(mapa).map(([v, t]) => `<option value="${escapar(v)}">${escapar(t)}</option>`).join("");
const p2 = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const mesAtual = () => { const h = new Date(); return { de: iso(new Date(h.getFullYear(), h.getMonth(), 1)), ate: iso(new Date(h.getFullYear(), h.getMonth() + 1, 0)) }; };
const n2 = (v) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

$(async function () {
    const opcoes = await consultarApi("/relatorio_comissoes/opcoes");
    if (!opcoes.ok) { avisarErroApi(opcoes, "Relatório de comissões"); return; }
    const o = opcoes.dados;

    $("#filtro_empresa").html(`<option value="">Todas</option>${o.empresas.map((e) => `<option value="${e.codigo}">${escapar(e.texto)}</option>`).join("")}`);
    $("#opcao_ordem").html(opcoesHtml(o.ordens));
    $("#opcao_base").html(opcoesHtml(o.pode.base_efetiva ? o.bases : { venda: o.bases.venda }));
    $("#opcao_cliente").html(opcoesHtml(o.nomes_cliente));
    $("#rel_limite").text(`O PDF traz até ${o.limites.relatorio.toLocaleString("pt-BR")} comissões (${o.limites.relatorio_itens.toLocaleString("pt-BR")} com os produtos e serviços); para mais, use a planilha.`);
    if (!o.pode.itens) {
        $("#rel_itens").prop("disabled", true).closest(".custom-control").attr("title", "Exige a permissão Exibir produtos e serviços (072.06)");
        $("#planilha_itens").remove();
    }
    // Sem a 072.02: só as comissões do próprio usuário (a API confere de novo)
    if (!o.pode.outros) {
        $("#btnBuscarVendedor, #btnLimparVendedor").prop("disabled", true).attr("title", "Só as suas comissões: ver as de outros vendedores exige a permissão Alterar vendedor (072.02)");
        $("#filtro_vendedor_texto").attr("placeholder", "Só as suas comissões");
    }

    // ------------------------------------------------------------ filtros
    function lerFiltros() {
        const f = {
            empresa: $("#filtro_empresa").val(), vendedor: $("#filtro_vendedor").val(), liberado: $("#filtro_liberado").val(), pago: $("#filtro_pago").val(),
            atacado_varejo: $("#filtro_atacado_varejo").val(), texto: $("#filtro_texto").val().trim(),
            ordem: $("#opcao_ordem").val(), base: $("#opcao_base").val(), cliente: $("#opcao_cliente").val(),
            pedido: $("#opcao_pedido").is(":checked") ? "S" : "N", parcela: $("#opcao_parcela").is(":checked") ? "S" : "N",
        };
        for (const p of PERIODOS) { f[`${p}_de`] = $(`#filtro_${p}_de`).val(); f[`${p}_ate`] = $(`#filtro_${p}_ate`).val(); }
        return f;
    }
    function aplicar(s) {
        const mes = mesAtual();
        $("#filtro_empresa").val(s.empresa || "");
        $("#filtro_vendedor").val(s.vendedor || "");
        $("#filtro_vendedor_texto").val(s.vendedor_texto || "");
        $("#filtro_liberado").val(s.liberado || "");
        $("#filtro_pago").val(s.pago || "");
        $("#filtro_atacado_varejo").val(s.atacado_varejo || "");
        $("#filtro_texto").val(s.texto || "");
        $("#opcao_ordem").val(s.ordem || "nome");
        $("#opcao_base").val(o.pode.base_efetiva && s.base === "efetiva" ? "efetiva" : "venda");
        $("#opcao_cliente").val(s.cliente || "nome");
        // Pedido marcado por padrão quando a comissão é calculada sobre o pedido
        $("#opcao_pedido").prop("checked", s.pedido ? s.pedido === "S" : o.parametros.sobre_pedido);
        $("#opcao_parcela").prop("checked", s.parcela !== "N");
        for (const p of PERIODOS) {
            $(`#filtro_${p}_de`).val(s[`${p}_de`] ?? (p === "cadastro" ? mes.de : ""));
            $(`#filtro_${p}_ate`).val(s[`${p}_ate`] ?? (p === "cadastro" ? mes.ate : ""));
        }
        if (PERIODOS.slice(1).some((p) => s[`${p}_de`] || s[`${p}_ate`]) || s.atacado_varejo) $("#mais_filtros").addClass("show");
    }
    const guardar = () => { try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({ ...lerFiltros(), vendedor_texto: $("#filtro_vendedor_texto").val() })); } catch (e) { /* armazenamento indisponível */ } };
    function validar() {
        const f = lerFiltros();
        if (!PERIODOS.some((p) => f[`${p}_de`] || f[`${p}_ate`])) return "Informe ao menos um período.";
        const invertido = PERIODOS.find((p) => f[`${p}_de`] && f[`${p}_ate`] && f[`${p}_de`] > f[`${p}_ate`]);
        return invertido ? "Há um período invertido: a data inicial é depois da final." : "";
    }

    function mostrarTotais(dados, erro) {
        if (!dados) { $("#totais").html(erro ? `<span class="text-danger">${escapar(erro.replace(/<[^>]+>/g, " "))}</span>` : ""); return; }
        const t = dados.totais;
        $("#totais").html(`<span>Comissões: <b>${t.quantidade.toLocaleString("pt-BR")}</b></span><span>Base: <b>R$ ${n2(t.base)}</b></span>
            <span>Comissão: <b>R$ ${n2(t.comissao)}</b> (${n2(t.percentual)}%)</span><span>Paga: <b>R$ ${n2(t.paga)}</b></span>`);
    }

    aplicar(lerSalvo(CHAVE_FILTROS));
    const tabela = criarListagem({ getFiltros: lerFiltros, aoCarregar: mostrarTotais });
    const recarregar = () => {
        const erro = validar();
        if (erro) { toastr["warning"](erro); return; }
        guardar();
        tabela.ajax.reload();
    };
    let temporizador = null;
    $(document).on("change", ".filtro-recarrega", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 300); });
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 400); });

    const definirVendedor = (codigo, texto) => { $("#filtro_vendedor").val(codigo); $("#filtro_vendedor_texto").val(texto); recarregar(); };
    $("#btnBuscarVendedor").on("click", () => buscarColaborador({
        titulo: "Selecionar o vendedor/indicação", params: { ativo: "" },
        aoSelecionar: (c) => definirVendedor(c.codigo, textoColaborador(c)), aoLimpar: () => definirVendedor("", ""), temValor: () => !!$("#filtro_vendedor").val(),
    }));
    $("#btnLimparVendedor").on("click", () => definirVendedor("", ""));
    $("#btnLimparFiltros").on("click", () => { aplicar({}); recarregar(); });

    // ------------------------------------------------------------ relatório e planilha
    const url = (caminho, extra = {}) => {
        const params = Object.fromEntries(Object.entries({ ...lerFiltros(), ...extra }).filter(([, v]) => v !== "" && v !== undefined && v !== null));
        return `${window.base_url || ""}/sales/commission_report/exportar/${caminho}?${new URLSearchParams(params)}`;
    };
    $(".btn-planilha").on("click", function (e) {
        e.preventDefault();
        const erro = validar();
        if (erro) { toastr["warning"](erro); return; }
        const formato = $(this).data("formato");
        abrirExportacao({ url: url(`planilha/${formato}`, { itens: $(this).data("itens") === "S" ? "S" : "" }), formato, tabela, titulo: "Comissões" });
    });
    $("#btnRelatorio").on("click", () => {
        const erro = validar();
        if (erro) { toastr["warning"](erro); return; }
        const s = lerSalvo(OPCOES_PDF);
        $("#rel_itens").prop("checked", o.pode.itens && s.itens === "S");
        $("#rel_pagina_vendedor").prop("checked", s.pagina_vendedor === "S");
        $("#modal_relatorio").modal("show");
    });
    $("#btn_gerar_relatorio").on("click", () => {
        const extra = { itens: $("#rel_itens").is(":checked") ? "S" : "", pagina_vendedor: $("#rel_pagina_vendedor").is(":checked") ? "S" : "" };
        try { localStorage.setItem(OPCOES_PDF, JSON.stringify(extra)); } catch (e) { /* armazenamento indisponível */ }
        $("#modal_relatorio").modal("hide");
        abrirExportacao({ url: url("relatorio/pdf", extra), formato: "pdf", tabela, titulo: "Relatório de comissões" });
    });
});
