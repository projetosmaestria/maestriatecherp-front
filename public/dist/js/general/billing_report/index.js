import { criarListagem } from "./utils/listagem.js";
import { consultarApi } from "../../helpers/api/consulta.js";
import { avisarErroApi } from "../../helpers/api/requisicao.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import { buscarCliente, textoCliente } from "../../helpers/buscas/cliente.js";
import { buscarFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";
import { buscarColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import { configBuscaGrupoProduto, textoGrupo } from "../../helpers/buscas/grupo.js";
import {
    configBuscaPlanoFinanceiro, textoPlanoFinanceiro, configBuscaCentroCusto, textoCentroCusto, configBuscaProjeto, textoProjeto, configBuscaAtividade, textoAtividade,
} from "../../helpers/buscas/financeiro.js";
import { escapar, moeda } from "../../helpers/acoes_registro.js";

/*
 * Relatórios gerenciais > Relatório Gerenciador de Faturamento (TRel_NotasFiscais do desktop): os filtros do desktop
 * (empresa, período por emissão ou saída/entrada, entrada/saída, tipo, situação, cliente/fornecedor, vendedor, número,
 * transações e séries, plano financeiro, centro de custo, projeto/atividade, vendas compartilhadas, divergência de
 * parcelas, situação dos itens, grupo/subgrupo/marca); grid com os totais; o relatório em PDF (o Imprimir, com
 * agrupamento e os detalhes de cada nota) e as seis planilhas do desktop.
 */

const CHAVE_FILTROS = "relatorio_faturamentos_filtros";
const lerSalvo = () => { try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null") || {}; } catch (e) { return {}; } };
const opcoesHtml = (mapa, primeiro) => (primeiro !== undefined ? `<option value="">${escapar(primeiro)}</option>` : "") + Object.entries(mapa).map(([v, t]) => `<option value="${escapar(v)}">${escapar(t)}</option>`).join("");
const p2 = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const periodoPadrao = () => { const h = new Date(); return { de: iso(new Date(h.getFullYear(), h.getMonth(), 1)), ate: iso(h) }; };
const BUSCAS = ["plano", "centro_custo", "projeto", "atividade", "grupo"];

$(async function () {
    const opcoes = await consultarApi("/relatorio_faturamentos/opcoes");
    if (!opcoes.ok) { avisarErroApi(opcoes, "Relatório gerenciador de faturamento"); return; }
    const o = opcoes.dados;

    // ------------------------------------------------------------ listas
    $("#filtro_empresa").html(`<option value="">Todas</option>${o.empresas.map((e) => `<option value="${e.codigo}">${escapar(e.texto)}</option>`).join("")}`);
    $("#filtro_data").html(opcoesHtml(o.datas));
    $("#filtro_ent_sai").html(opcoesHtml(o.ent_sai, "Entradas e saídas"));
    $("#filtro_tipo").html(opcoesHtml(o.tipos, "Todos"));
    $("#filtro_situacao").html(opcoesHtml(o.situacoes, "Todas"));
    $("#filtro_ordem").html(opcoesHtml(o.ordens));
    $("#filtro_nome_clifor").html(opcoesHtml(o.nomes_clifor));
    $("#filtro_nome_vendedor").html(opcoesHtml(o.nomes_vendedor));
    $("#filtro_marca").html(`<option value="">Marca: todas</option>${o.marcas.map((m) => `<option value="${m.codigo}">${escapar(`${m.codigo} - ${m.nome}`)}</option>`).join("")}`);
    $("#grupo_status").html(Object.entries(o.status_produto).map(([k, t]) => `<div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input filtro-status" id="status_${k}" value="${k}"><label class="custom-control-label" for="status_${k}">${escapar(t)}</label></div>`).join(""));
    $("#rel_agrupar").html(opcoesHtml(o.agrupamentos, "Não agrupar"));
    $("#rel_detalhes").html(Object.entries(o.detalhes).map(([k, t]) => `<div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input rel-detalhe" id="det_${k}" value="${k}"><label class="custom-control-label" for="det_${k}">${escapar(t)}</label></div>`).join(""));
    $("#rel_codigo_produto").html(opcoesHtml(o.codigos_produto));
    $("#rel_contato").html(opcoesHtml(o.contatos));
    $("#rel_limite").text(`O PDF traz até ${o.limites.relatorio.toLocaleString("pt-BR")} notas (${o.limites.relatorio_detalhes.toLocaleString("pt-BR")} com produtos, serviços, parcelas ou vendedores).`);
    $("#menu_planilhas").append(Object.entries(o.planilhas).map(([k, t]) => `<div class="planilha-item"><span>${escapar(t)}</span><span>
        <button type="button" class="btn btn-outline-success btn-planilha" data-tipo="${k}" data-formato="xlsx" title="${escapar(t)} em Excel (XLSX)">XLSX</button>
        <button type="button" class="btn btn-outline-secondary btn-planilha" data-tipo="${k}" data-formato="csv" title="${escapar(t)} em CSV">CSV</button></span></div>`).join(""));

    // Transações e séries (Select2): as séries ficam limitadas às das transações escolhidas, como no desktop
    const empresaTexto = (filial) => String(filial).padStart(2, "0");
    const $transacoes = $("#filtro_transacoes");
    const $series = $("#filtro_series");
    const select2 = ($s, placeholder) => $s.select2({ theme: "bootstrap4", width: "100%", language: "pt-BR", placeholder, allowClear: true, closeOnSelect: false });
    const montarTransacoes = () => {
        const empresa = Number($("#filtro_empresa").val()) || 0;
        const entSai = $("#filtro_ent_sai").val();
        const tipo = $("#filtro_tipo").val();
        const marcadas = new Set($transacoes.val() || []);
        const lista = o.transacoes.filter((x) => (!empresa || x.filial === empresa) && (!entSai || x.ent_sai === entSai) && (!tipo || x.tipo === tipo));
        $transacoes.html(lista.map((x) => { const v = `${x.filial}/${x.codigo}`; return `<option value="${v}"${marcadas.has(v) ? " selected" : ""}>${escapar(`${empresaTexto(x.filial)}/${String(x.codigo).padStart(3, "0")} - ${x.nome}`)}</option>`; }).join(""));
        $transacoes.trigger("change.select2");
    };
    const montarSeries = () => {
        const empresa = Number($("#filtro_empresa").val()) || 0;
        const escolhidas = ($transacoes.val() || []).map((v) => o.transacoes.find((x) => `${x.filial}/${x.codigo}` === v)).filter(Boolean);
        const permitidas = escolhidas.length ? new Set(escolhidas.flatMap((x) => x.series)) : null;
        const marcadas = new Set($series.val() || []);
        const lista = o.series.filter((s) => (!empresa || s.filial === empresa) && (!permitidas || permitidas.has(s.codigo)));
        $series.html(lista.map((s) => `<option value="${s.codigo}"${marcadas.has(String(s.codigo)) ? " selected" : ""}>${escapar(`${empresaTexto(s.filial)}/${String(s.codigo).padStart(3, "0")} - ${s.nome}`)}</option>`).join(""));
        $series.trigger("change.select2");
    };
    select2($transacoes, "Todas");
    select2($series, "Todas");

    // ------------------------------------------------------------ filtros
    const definirBusca = (id, codigo, texto) => { $(`#filtro_${id}`).val(codigo || ""); $(`#filtro_${id}_texto`).val(codigo ? texto || codigo : ""); };
    const nomePadrao = o.nome_clifor_padrao || "R";

    const aplicar = (s) => {
        const padrao = periodoPadrao();
        $("#filtro_empresa").val(s.empresa || "");
        $("#filtro_data").val(s.data || "emissao");
        $("#filtro_de").val(s.de ?? padrao.de);
        $("#filtro_ate").val(s.ate ?? padrao.ate);
        $("#filtro_ent_sai").val(s.ent_sai || "");
        $("#filtro_tipo").val(s.tipo || "");
        // Desktop: abre nas autorizadas
        $("#filtro_situacao").val(s.situacao ?? "A");
        $("#filtro_cli_for").val(s.cli_for === "F" ? "F" : "C");
        definirBusca("clifor", s.clifor, s.clifor_texto);
        definirBusca("vendedor", s.vendedor, s.vendedor_texto);
        $("#filtro_ordem").val(s.ordem || "saida");
        $("#filtro_nome_clifor").val(s.nome_clifor || nomePadrao);
        $("#filtro_nome_vendedor").val(s.nome_vendedor || "nome");
        $("#filtro_numero_de").val(s.numero_de || "");
        $("#filtro_numero_ate").val(s.numero_ate || "");
        BUSCAS.forEach((b) => definirBusca(b, s[b], s[`${b}_texto`]));
        $("#filtro_sem_compartilhadas").prop("checked", s.sem_compartilhadas === "S");
        $("#filtro_divergencia").prop("checked", s.divergencia === "S");
        $("#filtro_filtrar_status").prop("checked", s.filtrar_status === "S");
        const status = new Set(String(s.status_produtos ?? "A,C,G,P,D").split(","));
        $(".filtro-status").each(function () { this.checked = status.has(this.value); });
        $("#grupo_status").toggleClass("d-none", s.filtrar_status !== "S");
        $("#filtro_marca").val(s.marca || "");
        montarTransacoes();
        $transacoes.val(String(s.transacoes || "").split(",").filter(Boolean)).trigger("change.select2");
        montarSeries();
        $series.val(String(s.series || "").split(",").filter(Boolean)).trigger("change.select2");
        carregarSubgrupos(s.subgrupo || "");
    };

    async function carregarSubgrupos(valor = "") {
        const grupo = $("#filtro_grupo").val();
        const $sub = $("#filtro_subgrupo");
        $sub.html('<option value="">Subgrupo: todos</option>').prop("disabled", !grupo);
        if (!grupo) return;
        const r = await consultarApi("/relatorio_faturamentos/subgrupos", { grupo });
        if (r.ok) $sub.append(r.dados.map((x) => `<option value="${x.codigo}">${escapar(`${x.codigo} - ${x.nome}`)}</option>`).join(""));
        $sub.val(valor);
    }

    const marcado = (id) => ($(`#${id}`).is(":checked") ? "S" : "");
    const lerFiltros = () => ({
        empresa: $("#filtro_empresa").val(), data: $("#filtro_data").val(), de: $("#filtro_de").val(), ate: $("#filtro_ate").val(),
        ent_sai: $("#filtro_ent_sai").val(), tipo: $("#filtro_tipo").val(), situacao: $("#filtro_situacao").val(),
        cli_for: $("#filtro_cli_for").val(), clifor: $("#filtro_clifor").val(), vendedor: $("#filtro_vendedor").val(),
        ordem: $("#filtro_ordem").val(), nome_clifor: $("#filtro_nome_clifor").val(), nome_vendedor: $("#filtro_nome_vendedor").val(),
        numero_de: $("#filtro_numero_de").val(), numero_ate: $("#filtro_numero_ate").val(),
        transacoes: ($transacoes.val() || []).join(","), series: ($series.val() || []).join(","),
        plano: $("#filtro_plano").val(), centro_custo: $("#filtro_centro_custo").val(), projeto: $("#filtro_projeto").val(), atividade: $("#filtro_atividade").val(),
        sem_compartilhadas: marcado("filtro_sem_compartilhadas"), divergencia: marcado("filtro_divergencia"), filtrar_status: marcado("filtro_filtrar_status"),
        status_produtos: $(".filtro-status:checked").map(function () { return this.value; }).get().join(","),
        grupo: $("#filtro_grupo").val(), subgrupo: $("#filtro_subgrupo").val(), marca: $("#filtro_marca").val(),
    });
    const textos = () => Object.fromEntries(["clifor", "vendedor", ...BUSCAS].map((b) => [`${b}_texto`, $(`#filtro_${b}_texto`).val()]));

    const contarMaisFiltros = (f) => {
        const n = ["numero_de", "numero_ate", "transacoes", "series", "plano", "centro_custo", "projeto", "grupo", "marca", "sem_compartilhadas", "divergencia", "filtrar_status"].filter((k) => f[k]).length;
        $("#qtd_mais_filtros").text(n).toggleClass("d-none", !n);
    };

    let tabela = null;
    const recarregar = () => {
        const f = lerFiltros();
        if (!f.de || !f.ate) { toastr["warning"]("Informe o período (data inicial e final)."); return; }
        if (f.de > f.ate) { toastr["warning"]("A data inicial é depois da data final."); return; }
        try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({ ...f, ...textos() })); } catch (e) { /* armazenamento indisponível */ }
        contarMaisFiltros(f);
        if (tabela) tabela.ajax.reload();
    };

    const aoCarregar = (r, erro) => {
        if (!r) { $("#resumo_filtros").text(""); $("#totais").html(""); if (erro) toastr["error"](erro); return; }
        const t = r.totais;
        $("#resumo_filtros").html(`${t.quantidade.toLocaleString("pt-BR")} nota(s) · total <b>${moeda(t.total)}</b>`);
        const item = (rotulo, v) => `<span>${rotulo}: <b>${moeda(v)}</b></span>`;
        $("#totais").html([item("Produtos", t.produtos), item("Serviços", t.servicos), item("Descontos", t.desc_prod + t.desc_serv), item("Frete", t.frete),
            item("Outros", t.outros), item("Entradas", t.entradas), item("Saídas", t.saidas), ...($("#filtro_tipo").val() === "C" ? [item("ICMS", t.icms)] : [])].join(""));
        tabela.columns.adjust().responsive.recalc();
    };

    aplicar(lerSalvo());
    contarMaisFiltros(lerFiltros());
    tabela = criarListagem({ getFiltros: lerFiltros, aoCarregar });

    // ------------------------------------------------------------ eventos
    let temporizador = null;
    const recarregarDepois = () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 350); };
    $(".filtro-recarrega").on("change", recarregarDepois);
    $("#filtro_empresa, #filtro_ent_sai, #filtro_tipo").on("change", () => { montarTransacoes(); montarSeries(); });
    $transacoes.on("change", () => { montarSeries(); recarregarDepois(); });
    $series.on("change", recarregarDepois);
    $("#filtro_filtrar_status").on("change", function () { $("#grupo_status").toggleClass("d-none", !this.checked); });
    $(document).on("change", ".filtro-status", () => { if ($("#filtro_filtrar_status").is(":checked")) recarregarDepois(); });
    $("#filtro_cli_for").on("change", () => { if (!$("#filtro_clifor").val()) return; definirBusca("clifor", "", ""); recarregar(); });

    $("#btnVendasBi").on("click", () => {
        const empresa = Number($("#filtro_empresa").val()) || 0;
        const bi = o.transacoes.filter((x) => x.vendas_bi && (!empresa || x.filial === empresa)).map((x) => `${x.filial}/${x.codigo}`);
        if (!bi.length) { toastr["info"]("Nenhuma transação de vendas BI nas empresas escolhidas."); return; }
        $("#filtro_ent_sai, #filtro_tipo").val("");
        montarTransacoes();
        $transacoes.val(bi).trigger("change");
    });

    $("#btnBuscarCliFor").on("click", () => {
        const fornecedor = $("#filtro_cli_for").val() === "F";
        const config = {
            titulo: fornecedor ? "Selecionar o fornecedor" : "Selecionar o cliente", params: { ativo: "" },
            aoSelecionar: (c) => { definirBusca("clifor", c.codigo, fornecedor ? textoFornecedor(c) : textoCliente(c)); recarregar(); },
            aoLimpar: () => { definirBusca("clifor", "", ""); recarregar(); }, temValor: () => !!$("#filtro_clifor").val(),
        };
        if (fornecedor) buscarFornecedor(config); else buscarCliente(config);
    });
    $("#btnBuscarVendedor").on("click", () => buscarColaborador({
        titulo: "Selecionar o vendedor/comprador", params: { ativo: "" },
        aoSelecionar: (c) => { definirBusca("vendedor", c.codigo, textoColaborador(c)); recarregar(); },
        aoLimpar: () => { definirBusca("vendedor", "", ""); recarregar(); }, temValor: () => !!$("#filtro_vendedor").val(),
    }));

    const configs = {
        plano: () => ({ ...configBuscaPlanoFinanceiro(), aoSelecionar: (x) => { definirBusca("plano", x.codigo, textoPlanoFinanceiro(x)); recarregar(); } }),
        centro_custo: () => ({ ...configBuscaCentroCusto(), aoSelecionar: (x) => { definirBusca("centro_custo", x.codigo, textoCentroCusto(x)); recarregar(); } }),
        projeto: () => ({ ...configBuscaProjeto(), aoSelecionar: (x) => { definirBusca("projeto", x.id_projeto, textoProjeto(x)); definirBusca("atividade", "", ""); recarregar(); } }),
        atividade: () => {
            const projeto = $("#filtro_projeto").val();
            if (!projeto) { toastr["info"]("Escolha primeiro o projeto."); return null; }
            return { ...configBuscaAtividade(projeto), aoSelecionar: (x) => { definirBusca("atividade", x.id_atividade, textoAtividade(x)); recarregar(); } };
        },
        grupo: () => ({ ...configBuscaGrupoProduto(), aoSelecionar: async (x) => { definirBusca("grupo", x.codigo, textoGrupo(x)); await carregarSubgrupos(); recarregar(); } }),
    };
    $(".btn-busca").on("click", function () {
        const id = $(this).data("busca");
        const config = configs[id]();
        if (!config) return;
        abrirBusca({
            ...config, temValor: () => !!$(`#filtro_${id}`).val(),
            aoLimpar: async () => {
                definirBusca(id, "", "");
                if (id === "projeto") definirBusca("atividade", "", "");
                if (id === "grupo") await carregarSubgrupos();
                recarregar();
            },
        });
    });
    $("#btnLimparFiltros").on("click", () => { aplicar({}); recarregar(); });

    // ------------------------------------------------------------ relatório e planilhas
    const url = (caminho, extra = {}) => {
        const params = Object.fromEntries(Object.entries({ ...lerFiltros(), ...extra }).filter(([, v]) => v !== "" && v !== undefined && v !== null));
        return `${window.base_url || ""}/general/billing_report/exportar/${caminho}?${new URLSearchParams(params)}`;
    };
    const periodoValido = () => {
        const f = lerFiltros();
        if (!f.de || !f.ate || f.de > f.ate) { toastr["warning"]("Confira o período antes de exportar."); return false; }
        return true;
    };
    $(document).on("click", ".btn-planilha", function (e) {
        e.preventDefault();
        if (!periodoValido()) return;
        const tipo = $(this).data("tipo");
        const formato = $(this).data("formato");
        abrirExportacao({ url: url(`${tipo}/${formato}`), formato, tabela, titulo: o.planilhas[tipo] });
    });

    const OPCOES_PDF = "relatorio_faturamentos_pdf";
    const lerOpcoesPdf = () => { try { return JSON.parse(localStorage.getItem(OPCOES_PDF) || "null") || {}; } catch (e) { return {}; } };
    const atualizarCodigoProduto = () => $("#grupo_codigo_produto").toggleClass("d-none", !$("#det_produtos").is(":checked"));
    $(document).on("change", "#det_produtos", atualizarCodigoProduto);
    $("#btnRelatorio").on("click", () => {
        if (!periodoValido()) return;
        const s = lerOpcoesPdf();
        $("#rel_agrupar").val(s.agrupar || "");
        const detalhes = new Set(String(s.detalhes ?? "impostos").split(","));
        $(".rel-detalhe").each(function () { this.checked = detalhes.has(this.value); });
        $("#rel_codigo_produto").val(s.codigo_produto || "codigo");
        $("#rel_contato").val(s.contato || "documento");
        $("#rel_custos").prop("checked", s.custos === "S");
        atualizarCodigoProduto();
        $("#modalRelatorio").modal("show");
    });
    $("#btnGerarRelatorio").on("click", () => {
        const extra = {
            agrupar: $("#rel_agrupar").val(), detalhes: $(".rel-detalhe:checked").map(function () { return this.value; }).get().join(","),
            codigo_produto: $("#rel_codigo_produto").val(), contato: $("#rel_contato").val(), custos: $("#rel_custos").is(":checked") ? "S" : "",
        };
        try { localStorage.setItem(OPCOES_PDF, JSON.stringify(extra)); } catch (e) { /* armazenamento indisponível */ }
        $("#modalRelatorio").modal("hide");
        abrirExportacao({ url: url("relatorio/pdf", extra), formato: "pdf", tabela, titulo: "Relatório de faturamentos" });
    });
});
