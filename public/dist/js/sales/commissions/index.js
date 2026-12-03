import { criarListagem, linhas, marcavel, moeda } from "./utils/listagem.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { api_get } from "../../helpers/api/get.js";
import { avisarErroApi } from "../../helpers/api/requisicao.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { buscarColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import { escapar } from "../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { carregarResumo, desenharResumo } from "./utils/detalhe.js";
import { ligarAcoesComissao, abrirFaturamento, lembrada } from "./utils/acoes.js";
import { executarAcao } from "./utils/lote.js";
import { simularEGerar } from "../commission_generator/utils/simulacao.js";

/*
 * Vendas > Comissões > Gerenciador de comissões (sales/commissions): listagem server-side de GET /comissao_gerenciador
 * com filtros na tela, filtro avançado, colunas escolhidas, totais dos filtrados (calculados na API), totais dos
 * selecionados, prévia, "Mais ações", ações em lote (liberar, bloquear, ajustar, gerar pagamento) e exportação.
 * Permissões: ver app/Controllers/Sales/Commissions.php (a API confere de novo).
 */

const CHAVE_FILTROS = "comissoes_filtros";
const CHAVE_AVANCADO = "comissoes_filtro_avancado";
const $tela = () => $(".tela");
const restritos = () => String($tela().data("restritos")) === "1";
const baseEfetiva = () => String($tela().data("base-efetiva")) === "1";
const outrosVendedores = () => String($tela().data("outros-vendedores")) === "1";
let filtroAvancado = null;
let empresas = [];

const p2 = (n) => String(n).padStart(2, "0");
function padroes() {
    const hoje = String($tela().data("hoje") || "");
    // Desktop: cadastro do dia 1º até hoje. Sem dados restritos (072.04) o período de cadastro não vale (a API limita ao
    // vencimento do mês corrente), então começa sem datas.
    const comDatas = restritos() && /^\d{4}-\d{2}-\d{2}$/.test(hoje);
    return {
        texto: "", vendedor: "", vendedor_texto: "", filial: "", liberado: "", pago: "", tipo_data: "cadastro",
        data_inicial: comDatas ? `${hoje.slice(0, 8)}01` : "", data_final: comDatas ? hoje : "", faturamento: "", parcela: "",
        base: baseEfetiva() ? "efetiva" : "venda",
    };
}

// Sem 072.02, o vendedor fica travado no próprio usuário (a API devolve 403 se pedir outro)
function vendedorTravado() {
    if (outrosVendedores()) return null;
    const codigo = String($tela().data("usuario") || "");
    return { vendedor: codigo, vendedor_texto: `${codigo} - ${$tela().data("usuario-nome") || ""}` };
}

function lerFiltrosRapidos() {
    const f = {
        texto: $("#filtro_texto").val().trim(),
        vendedor: $("#filtro_vendedor").val() || "",
        filial: $("#filtro_filial").val() || "",
        liberado: $("#filtro_liberado").val() || "",
        pago: $("#filtro_pago").val() || "",
        tipo_data: $("#filtro_tipo_data").val() || "cadastro",
        data_inicial: $("#filtro_data_inicial").val() || "",
        data_final: $("#filtro_data_final").val() || "",
        faturamento: String($("#filtro_faturamento").val() || "").replace(/\D/g, ""),
        parcela: String($("#filtro_parcela").val() || "").replace(/\D/g, ""),
        base: $("#filtro_base").val() || "venda",
    };
    if (!restritos()) f.faturamento = "";
    return f;
}

/** Parâmetros da API (sem os vazios). */
function lerFiltros() {
    const f = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) f.avancado = JSON.stringify(avancado);
    return Object.fromEntries(Object.entries(f).filter(([, v]) => v !== ""));
}

function aplicarFiltros(f) {
    const p = { ...padroes(), ...(f || {}), ...(vendedorTravado() || {}) };
    $("#filtro_texto").val(p.texto);
    $("#filtro_vendedor").val(p.vendedor);
    $("#filtro_vendedor_texto").val(p.vendedor ? p.vendedor_texto : "");
    ["filial", "liberado", "pago", "tipo_data", "base"].forEach((campo) => {
        $(`#filtro_${campo}`).val(p[campo]);
        if ($(`#filtro_${campo}`).val() === null) $(`#filtro_${campo}`).val(padroes()[campo]);
    });
    ["data_inicial", "data_final", "faturamento", "parcela"].forEach((campo) => $(`#filtro_${campo}`).val(p[campo]));
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({ ...lerFiltrosRapidos(), vendedor_texto: $("#filtro_vendedor_texto").val() }));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}
const lerSessao = (chave) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } };

async function carregarEmpresas() {
    // As empresas liberadas ao usuário vêm do catálogo do filtro avançado (a API só oferece as liberadas)
    const r = await api_get("/comissao_gerenciador/filtros", {}).catch(() => null);
    const campo = r && Array.isArray(r.campos) ? r.campos.find((c) => c.campo === "empresa") : null;
    empresas = campo && Array.isArray(campo.opcoes) ? campo.opcoes : [];
    $("#filtro_filial").append(empresas.map((e) => `<option value="${escapar(e.valor)}">${escapar(e.texto)}</option>`).join(""));
}

const textoOpcao = (campo) => $(`#filtro_${campo} option:selected`).text();
const dataBr = (d) => (d ? d.split("-").reverse().join("/") : "");

function descreverFiltros(resposta) {
    const f = lerFiltrosRapidos();
    const partes = [];
    if (f.vendedor) partes.push($("#filtro_vendedor_texto").val().replace(/^\d+ - /, ""));
    if (f.filial) partes.push(textoOpcao("filial"));
    if (f.liberado) partes.push(f.liberado === "S" ? "liberadas" : "bloqueadas");
    if (f.pago) partes.push(f.pago === "S" ? "pagas" : "sem pagamento");
    if (f.data_inicial || f.data_final) partes.push(`${textoOpcao("tipo_data").toLowerCase()} ${f.data_inicial ? dataBr(f.data_inicial) : "…"} a ${f.data_final ? dataBr(f.data_final) : "…"}`);
    if (!restritos()) partes.push("vencimento no mês corrente");
    if (f.faturamento) partes.push(`faturamento ${f.faturamento}`);
    if (f.parcela) partes.push(`parcela ${f.parcela}`);
    if (f.texto) partes.push(`"${f.texto}"`);
    if (filtroAvancado && filtroAvancado.definicao()) partes.push("filtro avançado");
    const total = resposta ? Number(resposta.total) || 0 : 0;
    const qtd = `${total.toLocaleString("pt-BR")} ${total === 1 ? "comissão" : "comissões"}`;
    $("#resumo_filtros").text(partes.length ? `${qtd} · ${partes.join(" · ")}` : qtd);
}

const indicador = (icone, rotulo, valor, detalhe = "") => `
    <div class="indicador">
        <div class="indicador-rotulo"><i class="fas ${icone}" aria-hidden="true"></i>${rotulo}</div>
        <div class="indicador-valor">${valor}</div>
        <div class="indicador-detalhe">${detalhe || "&nbsp;"}</div>
    </div>`;
const cadeado = '<span class="text-muted" title="Exige a permissão Visualizar dados restritos (072.04)"><i class="fas fa-lock"></i></span>';
const reais = (v) => (v === null || v === undefined ? cadeado : `R$ ${moeda(v)}`);

function desenharTotais(resposta) {
    if (!resposta || !resposta.totais) return $("#totais_filtrados").html("");
    const t = resposta.totais;
    const aPagar = t.comissao === null ? null : Math.round((t.comissao - t.paga) * 100) / 100;
    $("#totais_filtrados").html([
        indicador("fa-list-ol", "Comissões filtradas", Number(t.quantidade || 0).toLocaleString("pt-BR"), resposta.vendedor_travado ? "só as suas" : ""),
        indicador("fa-calculator", `Base (${resposta.base_exibida === "efetiva" ? "efetiva" : "venda/parcela"})`, reais(t.base), "das comissões com valor"),
        indicador("fa-hand-holding-usd", "Comissão", reais(t.comissao), t.percentual === null ? "" : `${Number(t.percentual).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}% da base`),
        indicador("fa-check-double", "Paga (pagamento gerado)", reais(t.paga), aPagar === null ? "" : `a pagar R$ ${moeda(aPagar)}`),
    ].join(""));
    const avisos = [...(resposta.avisos || [])];
    if (resposta.aviso_faixa) avisos.unshift(resposta.aviso_faixa);
    $("#aviso_comissoes").toggleClass("d-none", !avisos.length).html(avisos.map(escapar).join("<br>"));
    return undefined;
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    // Trocar os filtros desmarca tudo: a seleção vale para as comissões que o usuário está vendo
    const recarregar = () => {
        guardarFiltros();
        if (!tabela) return;
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload();
    };

    filtroAvancado = criarFiltroAvancado({
        tela: "vendas_comissoes",
        catalogo: "/comissao_gerenciador/filtros",
        nomeSingular: "comissão",
        nomePlural: "comissões",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/comissao_gerenciador", { ...lerFiltros(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });

    const [, , colunasGrid] = await Promise.all([carregarEmpresas(), filtroAvancado.restaurar(lerSessao(CHAVE_AVANCADO)), carregarColunasGrid("vendas_comissoes")]);
    aplicarFiltros(lerSessao(CHAVE_FILTROS));

    // Selecionadas: só as ainda sem pagamento contam (as pagas ficam com a caixa desabilitada)
    const selecionadas = () => (tabela ? tabela.column(0).checkboxes.selected().toArray().map(String).filter((c) => marcavel(linhas.get(c))) : []);
    const atualizarSelecao = () => {
        const ids = selecionadas();
        const lista = ids.map((c) => linhas.get(c));
        const pagaveis = lista.filter((r) => r.selecionavel).length;
        $(".rotulo-selecionadas").text(ids.length ? `Selecionadas (${ids.length})` : "Selecionadas");
        $(".rotulo-pagamento").text(pagaveis ? `Gerar pagamento (${pagaveis})` : "Gerar pagamento");
        $("#btnGerarPagamento").prop("disabled", !pagaveis);
        if (!ids.length) return $("#resumo_selecionadas").html("Marque na primeira coluna as comissões sem pagamento para liberar, bloquear, ajustar ou gerar o pagamento.");
        const soma = (campo) => lista.reduce((s, r) => s + (Number(r[campo]) || 0), 0);
        const base = soma("base");
        const comissao = restritos() ? soma("comissao") : null;
        const faturamentos = soma("total_produtos") + soma("total_servicos");
        const pct = comissao !== null && Math.round(base * 100) !== 0 ? `${(comissao * 100 / base).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%` : "";
        $("#resumo_selecionadas").html(`<strong>${ids.length.toLocaleString("pt-BR")} ${ids.length === 1 ? "selecionada" : "selecionadas"}</strong>`
            + ` · base <strong>R$ ${moeda(base)}</strong>`
            + (comissao !== null ? ` · comissão <strong>R$ ${moeda(comissao)}</strong>${pct ? ` (${pct})` : ""}` : "")
            + ` · total dos faturamentos <strong>R$ ${moeda(faturamentos)}</strong>`
            + (pagaveis < ids.length ? ` · ${pagaveis} liberada${pagaveis === 1 ? "" : "s"} para pagar` : ""));
        return undefined;
    };

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({
            getFiltros: lerFiltros,
            colunas: colunasEscolhidas(colunasGrid),
            aoCarregar: (resposta, erro) => {
                if (erro) {
                    descreverFiltros(null);
                    desenharTotais(null);
                    avisarErroApi(erro, "Não foi possível carregar as comissões");
                    return;
                }
                descreverFiltros(resposta);
                desenharTotais(resposta);
                setTimeout(atualizarSelecao);
            },
        }));
        tabela.on("select deselect draw", () => setTimeout(atualizarSelecao));
    };
    montarGrid();
    atualizarSelecao();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "vendas_comissoes", estado: colunasGrid, aoAplicar: montarGrid }));
    $("#grid-lista").on("change", "#datatable-comissoes input[type=checkbox]", () => setTimeout(atualizarSelecao));

    // Filtros: texto e números com espera; listas e datas na hora
    let temporizador = null;
    $("#filtro_texto, #filtro_faturamento, #filtro_parcela").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 400);
    });
    $("#filtro_filial, #filtro_liberado, #filtro_pago, #filtro_base, #filtro_data_inicial, #filtro_data_final").on("change", recarregar);
    $("#filtro_tipo_data").on("change", () => { if ($("#filtro_data_inicial").val() || $("#filtro_data_final").val()) recarregar(); else guardarFiltros(); });

    $("#btnFiltroVendedor").on("click", () => {
        buscarColaborador({
            titulo: "Vendedor ou indicação",
            params: {},
            aoSelecionar: (r) => { $("#filtro_vendedor").val(r.codigo); $("#filtro_vendedor_texto").val(textoColaborador(r)); recarregar(); },
            aoLimpar: () => { $("#filtro_vendedor").val(""); $("#filtro_vendedor_texto").val(""); recarregar(); },
            temValor: () => !!$("#filtro_vendedor").val(),
        });
    });
    $("#filtro_vendedor_texto").on("click", () => $("#btnFiltroVendedor").trigger("click"));

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarFiltros(null);
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Prévia: clique na linha abre o painel; duplo clique, Enter ou "Abrir faturamento" abre o faturamento
    const painel = criarPainelDetalhe({ chave: "comissoes", carregar: carregarResumo, desenhar: desenharResumo });
    const previa = ligarPreviaGrid({
        painel, container: "#grid-lista", grid: "#datatable-comissoes", tabela: () => tabela,
        abrir: (codigo) => abrirFaturamento(lembrada(codigo)),
    });
    $("#grid-lista").on("click", ".btn-ver-comissao", function (e) {
        e.preventDefault();
        previa.mostrar(String($(this).data("codigo")));
    });

    // Ações (lote, linha e prévia): depois de gravar, recarrega a grid e a prévia aberta
    const contexto = {
        linhas,
        get empresas() { return empresas; },
        aoConcluir: () => {
            tabela.ajax.reload(null, false);
            if (painel.aberto()) painel.abrir(painel.atual());
        },
    };
    ligarAcoesComissao({ executar: (acao, ids) => executarAcao(acao, ids, contexto) });
    $(document).on("click", "[data-lote]", function (e) {
        e.preventDefault();
        const acao = $(this).data("lote");
        if (acao === "limpar-selecao") {
            tabela.column(0).checkboxes.deselectAll();
            return setTimeout(atualizarSelecao);
        }
        if (acao === "recalcular") {
            // As notas das comissões marcadas pelo motor do Gerador de comissões (344.01): simula, mostra a diferença e grava
            const ids = selecionadas();
            if (!ids.length) return Swal.fire({ icon: "info", title: "Recalcular", text: "Marque na primeira coluna as comissões sem pagamento a recalcular." });
            const vendedor = $("#filtro_vendedor").val() || "";
            return simularEGerar({
                selecao: { comissoes: ids },
                vendedor,
                vendedorNome: $("#filtro_vendedor_texto").val().replace(/^\d+ - /, ""),
                titulo: "Recalcular comissões: confira antes de gravar",
                aoConcluir: () => { tabela.column(0).checkboxes.deselectAll(); contexto.aoConcluir(); },
            });
        }
        return executarAcao(acao, selecionadas(), contexto);
    });
    $("#btnGerarPagamento").on("click", () => executarAcao("pagar", selecionadas(), contexto));

    // Exporta todos os registros com os filtros e a ordem atuais da grid (PDF e planilha passam antes pelas opções)
    $(".btn-exportar").on("click", async function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const opcoes = await opcoesExportacao(formato);
        if (!opcoes) return;
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const filtros = lerFiltros();
        const nomes = {};
        if (filtros.vendedor) nomes.vendedor_nome = $("#filtro_vendedor_texto").val();
        if (filtros.filial) nomes.filial_nome = textoOpcao("filial");
        if (filtros.avancado) nomes.avancado_texto = filtroAvancado.descricao();
        // Planilha e CSV saem com as colunas e a ordem da grid do usuário; o PDF é o relatório agrupado por vendedor
        nomes.colunas = colunasGrid.atuais.join(",");
        const params = new URLSearchParams({ ...filtros, ...nomes, ...opcoes, ordem: ordenacao[coluna] || "data_cadastro", direcao });
        const url = `${window.base_url || ""}/sales/commissions/exportar/${formato}?${params}`;
        abrirExportacao({ url, formato, tabela, titulo: "Comissões" });
    });

    $("#filtro_texto").trigger("focus");
});

/*
 * Opções do relatório em PDF e da planilha (como o Relatório de comissões do SAX desktop): produtos e serviços de cada
 * comissão (072.06 com os dados restritos; na planilha, a aba "Itens") e, com eles, a regra de comissão de hoje em cada
 * item ("Exibir regra" do desktop, calculada pela API), uma página por vendedor e a coluna da parcela
 * (só PDF), clientes de atacado ou de varejo e "Contas a receber do vendedor" (títulos dos clientes com o CPF do
 * vendedor, com a situação e os períodos do desktop; 072.04 + 102.01: sem elas a opção aparece e avisa). O CSV sai
 * direto. Devolve os parâmetros ou null (cancelado).
 */
async function opcoesExportacao(formato) {
    if (formato === "csv") return {};
    const itens = String($(".tela").data("itens-relatorio")) === "1";
    const pdf = formato === "pdf";
    const avisoReceber = avisoPermissao("contas_receber");
    const periodo = (campo, rotulo) => `<div class="form-row">
        <div class="col-6 form-group mb-2"><label for="ex_${campo}_inicio" class="small mb-0">${rotulo} de</label><input type="date" class="form-control" id="ex_${campo}_inicio"></div>
        <div class="col-6 form-group mb-2"><label for="ex_${campo}_fim" class="small mb-0">até</label><input type="date" class="form-control" id="ex_${campo}_fim"></div>
    </div>`;
    const caixa = (id, texto, marcado, ajuda = "") => `<div class="custom-control custom-checkbox mb-2">
        <input type="checkbox" class="custom-control-input" id="${id}" ${marcado ? "checked" : ""}>
        <label class="custom-control-label" for="${id}">${texto}</label>${ajuda ? `<div class="ajuda mt-0">${ajuda}</div>` : ""}</div>`;
    const r = await Swal.fire({
        title: pdf ? "Relatório de comissões" : "Planilha das comissões",
        html: `<div class="text-left">
            ${itens ? caixa("ex_itens", pdf ? "Listar os produtos e serviços de cada comissão" : "Incluir a aba \"Itens\" (produtos e serviços de cada comissão)", pdf) : ""}
            ${itens ? `<div id="ex_regra_bloco" class="ml-4">${caixa("ex_regra", "Exibir a regra de comissão de hoje em cada item", false, "A regra e o % que o cálculo aplica hoje (como o Gerador de comissões), ao lado do que está gravado. Deixa o relatório mais lento.")}</div>` : ""}
            ${pdf ? caixa("ex_pagina", "Uma página por vendedor", false) : ""}
            ${pdf ? caixa("ex_parcela", "Mostrar o nº da parcela", true) : ""}
            <label for="ex_atacado" class="mt-1">Clientes</label>
            <select id="ex_atacado" class="form-control">
                <option value="">Atacado e varejo</option><option value="A">Só atacado</option><option value="V">Só varejo</option>
            </select>
            <p class="ajuda">Vale junto com os filtros da tela. Atacado ou varejo é o que está no cadastro do cliente.</p>
            ${caixa("ex_receber", "Contas a receber do vendedor", false, "Títulos a receber dos clientes com o mesmo CPF do vendedor, depois das comissões de cada um.")}
            <div id="ex_receber_opcoes" class="d-none">
                <label for="ex_receber_situacao">Situação dos títulos</label>
                <select id="ex_receber_situacao" class="form-control mb-2">
                    <option value="pendentes">Pendentes</option><option value="recebidos">Recebidos</option><option value="perdidos">Perdidos</option>
                    <option value="caucao">Caução</option><option value="cartorio">Cartório</option><option value="todos">Todos</option>
                </select>
                ${periodo("lancamento", "Lançamento")}${periodo("vencimento", "Vencimento")}${periodo("recebimento", "Recebimento")}
            </div>
        </div>`,
        didOpen: () => {
            // A regra vale só com os itens listados
            const regraConformeItens = () => {
                const com = $("#ex_itens").is(":checked");
                $("#ex_regra").prop("disabled", !com);
                if (!com) $("#ex_regra").prop("checked", false);
            };
            $("#ex_itens").on("change", regraConformeItens);
            regraConformeItens();
            $("#ex_receber").on("change", function () {
                $("#ex_receber_opcoes").toggleClass("d-none", !this.checked);
                // Sem a 072.04 ou a 102.01 a opção continua visível: marcar mostra o aviso com o caminho da liberação
                if (this.checked && avisoReceber) Swal.showValidationMessage(`<div class="text-left small"><b>Acesso Negado.</b> ${avisoReceber}</div>`);
                else Swal.resetValidationMessage();
            });
        },
        showCancelButton: true, confirmButtonText: pdf ? "Gerar o relatório" : "Gerar a planilha", cancelButtonText: "Cancelar",
        confirmButtonColor: "#375265", focusConfirm: true,
        preConfirm: () => {
            const o = {};
            if (itens && $("#ex_itens").is(":checked")) o.com_itens = "1";
            if (itens && $("#ex_itens").is(":checked") && $("#ex_regra").is(":checked")) o.exibir_regra = "1";
            if (pdf && $("#ex_pagina").is(":checked")) o.pagina_vendedor = "1";
            if (pdf) o.mostrar_parcela = $("#ex_parcela").is(":checked") ? "1" : "0";
            const av = $("#ex_atacado").val();
            if (av) o.atacado_varejo = av;
            if ($("#ex_receber").is(":checked")) {
                if (avisoReceber) {
                    Swal.showValidationMessage(`<div class="text-left small"><b>Acesso Negado.</b> ${avisoReceber}</div>`);
                    return false;
                }
                o.contas_receber = "1";
                o.receber_situacao = $("#ex_receber_situacao").val();
                for (const campo of ["lancamento", "vencimento", "recebimento"]) {
                    const ini = $(`#ex_${campo}_inicio`).val();
                    const fim = $(`#ex_${campo}_fim`).val();
                    if (ini && fim && ini > fim) {
                        Swal.showValidationMessage(`Contas a receber: a data inicial do ${campo} é depois da final.`);
                        $(`#ex_${campo}_inicio`).trigger("focus");
                        return false;
                    }
                    if (ini) o[`receber_${campo}_inicio`] = ini;
                    if (fim) o[`receber_${campo}_fim`] = fim;
                }
            }
            return o;
        },
    });
    return r.isConfirmed ? r.value : null;
}
