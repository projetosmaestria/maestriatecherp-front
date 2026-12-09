import { criarListagem } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { escapar } from "../../helpers/acoes_registro.js";
import { carregarResumo, desenharResumo } from "../../financial/projects/utils/detalhe.js";
import { ligarAcoesProjeto } from "../../financial/projects/utils/acoes.js";

/*
 * Projetos > Consultas > Resumo dos projetos (portfólio) (TFRM_ConsultaResumoProjeto do desktop, calculado na hora pela API).
 * Etapa 6 da gestão de projetos: filtro de saúde (saude=, também na contagem e na exportação) e as colunas de saúde,
 * avanço físico e financeiro, próximo marco, horas do mês, tarefas vencidas e desvio da linha de base.
 * Filtros na tela (busca, cadastro do projeto em segmentos, empresa só entre as liberadas, status, responsável,
 * meus projetos e situação), filtro avançado e filtros salvos (tela "resumo_projetos"), colunas escolhidas pelo usuário,
 * linha de totais, prévia do projeto no clique (a mesma da listagem de Projetos, com o Mais ações) e exportação
 * XLSX/CSV/PDF no servidor com todos os projetos filtrados.
 */

const CHAVE_FILTROS = "resumo_projetos_filtros";
const CHAVE_AVANCADO = "resumo_projetos_filtro_avancado";
const PADRAO = { texto: "", ativo: "S", empresa: "", status: "", responsavel: "", meus: "", saude: "", cadastro: "todos", cadastro_inicial: "", cadastro_final: "" };
const BLOCOS = { pagar: "contas a pagar", receber: "contas a receber", vendas: "orçamentos e pedidos", ops: "ordens de produção", atividades: "atividades" };
let filtroAvancado = null;

const p2 = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const dataBr = (v) => (v ? v.split("-").reverse().join("/") : "…");

/** Datas de cadastro do período escolhido (vazio = todos). */
function datasCadastro(periodo) {
    const h = new Date();
    if (periodo === "mes") return [iso(new Date(h.getFullYear(), h.getMonth(), 1)), iso(new Date(h.getFullYear(), h.getMonth() + 1, 0))];
    if (periodo === "mes_anterior") return [iso(new Date(h.getFullYear(), h.getMonth() - 1, 1)), iso(new Date(h.getFullYear(), h.getMonth(), 0))];
    if (periodo === "ano") return [`${h.getFullYear()}-01-01`, `${h.getFullYear()}-12-31`];
    if (periodo === "personalizado") return [$("#filtro_cadastro_inicial").val() || "", $("#filtro_cadastro_final").val() || ""];
    return ["", ""];
}

// Filtros rápidos da barra (sem o avançado), como ficam gravados
function lerFiltrosRapidos() {
    return {
        texto: $("#filtro_texto").val().trim(),
        ativo: $("#filtro_ativo").val() || "S",
        empresa: $("#filtro_empresa").val() || "",
        status: $("#filtro_status").val() || "",
        responsavel: $("#filtro_responsavel").val() || "",
        meus: $("#filtro_meus").val() || "",
        saude: $("#filtro_saude").val() || "",
        cadastro: $("#filtro_cadastro").val() || "todos",
        cadastro_inicial: $("#filtro_cadastro_inicial").val() || "",
        cadastro_final: $("#filtro_cadastro_final").val() || "",
    };
}

/** Parâmetros da API (GET /projeto/resumo_projetos). */
function lerFiltros() {
    const f = lerFiltrosRapidos();
    const [ini, fim] = datasCadastro(f.cadastro);
    const params = { texto: f.texto, ativo: f.ativo, empresa: f.empresa, status: f.status, responsavel: f.responsavel, meus: f.meus, saude: f.saude, cadastro_inicial: ini, cadastro_final: fim };
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) params.avancado = JSON.stringify(avancado);
    return params;
}

function aplicarFiltros(f) {
    $("#filtro_texto").val(f.texto || "");
    $("#filtro_cadastro_inicial").val(f.cadastro_inicial || "");
    $("#filtro_cadastro_final").val(f.cadastro_final || "");
    for (const [campo, padrao] of [["ativo", "S"], ["empresa", ""], ["status", ""], ["responsavel", ""], ["meus", ""], ["saude", ""], ["cadastro", "todos"]]) {
        const $s = $(`#filtro_${campo}`);
        $s.val(f[campo] ?? padrao);
        // Opção que não existe mais na lista volta ao padrão
        if ($s.val() === null) $s.val(padrao);
    }
    mostrarDatas();
}

function mostrarDatas() {
    $(".filtro-data-cadastro").toggleClass("d-none", $("#filtro_cadastro").val() !== "personalizado");
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

const lerSessao = (chave) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } };

/** Texto dos filtros aplicados (resumo da tela e cabeçalho do relatório). */
function descreverFiltros() {
    const f = lerFiltrosRapidos();
    const partes = [{ S: "ativos", N: "inativos" }[f.ativo] || "ativos e inativos"];
    if (f.cadastro !== "todos") {
        const [ini, fim] = datasCadastro(f.cadastro);
        partes.push(`cadastrados de ${dataBr(ini)} a ${dataBr(fim)}`);
    }
    if (f.empresa) partes.push(`empresa ${$("#filtro_empresa option:selected").text()}`);
    if (f.status) partes.push(`status ${$("#filtro_status option:selected").text()}`);
    if (f.responsavel === "eu") partes.push("você é o responsável");
    if (f.meus) partes.push("meus projetos (responsável ou interessado)");
    if (f.saude) partes.push(`saúde ${$("#filtro_saude option:selected").text()}`);
    if (f.texto) partes.push(`"${f.texto}"`);
    return partes;
}

function mostrarResumo(total) {
    const partes = descreverFiltros();
    if (filtroAvancado && filtroAvancado.definicao()) partes.push("filtro avançado");
    $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${total === 1 ? "projeto" : "projetos"} · ${partes.join(" · ")}`);
}

/** Blocos sem a permissão da tela de origem: as colunas não aparecem e a tela diz por quê, com o caminho. */
function mostrarBloqueios(bloqueios, soOsSeus) {
    const itens = Object.entries(bloqueios || {}).map(([bloco, b]) =>
        `<li>${escapar(BLOCOS[bloco] || bloco)}: <a href="#" data-sem-permissao="${escapar(b.mensagem || "")}"><i class="fas fa-lock mr-1"></i>ver o caminho da permissão</a></li>`);
    const notas = [];
    if (soOsSeus && soOsSeus.receber) notas.push("Contas a receber: só os títulos em que você é o vendedor (sem a permissão 102.14).");
    if (soOsSeus && soOsSeus.vendas) notas.push("Orçamentos e pedidos: só os seus (sem as permissões 017.13 e 019.09).");
    const html = (itens.length ? `<b>Sem permissão para ver algumas colunas</b> (os números desses blocos não aparecem para você):<ul class="mb-0">${itens.join("")}</ul>` : "")
        + (notas.length ? `<div${itens.length ? ' class="mt-1"' : ""}>${notas.map(escapar).join("<br>")}</div>` : "");
    $("#aviso_bloqueios").toggleClass("d-none", !html).html(html);
}

async function carregarListas(salvos) {
    // Empresas liberadas para o usuário (a API já devolve só elas) e status de projeto (catálogo do filtro avançado)
    const [empresas, catalogo] = await Promise.all([
        api_get("/empresa/", { situacao: "A" }).catch(() => null),
        api_get("/projeto/resumo_projetos/filtros", {}).catch(() => null),
    ]);
    const listaEmpresas = Array.isArray(empresas) ? empresas : (empresas && empresas.data) || [];
    $("#filtro_empresa").append(listaEmpresas.map((e) => `<option value="${escapar(e.codigo)}">${escapar(`${e.codigo} - ${e.nome_fantasia || e.nome_reduz || e.razao_social || ""}`)}</option>`).join(""));
    const status = catalogo && Array.isArray(catalogo.campos) ? catalogo.campos.find((c) => c.campo === "status") : null;
    if (status && Array.isArray(status.opcoes)) {
        $("#filtro_status").append(status.opcoes.map((o) => `<option value="${escapar(o.valor)}">${escapar(o.texto)}</option>`).join(""));
    }
    if (salvos) aplicarFiltros({ ...PADRAO, ...salvos });
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    let ultimoErro = null;
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload();
    };

    // Filtro avançado: condições com qualquer campo do resumo (inclusive fora da grid), salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: "resumo_projetos",
        catalogo: "/projeto/resumo_projetos/filtros",
        nomeSingular: "projeto",
        nomePlural: "projetos",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => {
            const { avancado, ...rapidos } = lerFiltros();
            const params = Object.fromEntries(Object.entries(rapidos).filter(([, v]) => v !== ""));
            return api_get("/projeto/resumo_projetos", { ...params, avancado: JSON.stringify(definicao), somente_total: 1 })
                .then((r) => (r && r.total !== undefined ? Number(r.total) : null));
        },
        aoAplicar: recarregar,
    });
    const [, , colunasGrid] = await Promise.all([carregarListas(lerSessao(CHAVE_FILTROS)), filtroAvancado.restaurar(lerSessao(CHAVE_AVANCADO)), carregarColunasGrid("resumo_projetos")]);

    // Resposta da grid: resumo, avisos de permissão e erro da API (filtro avançado inválido, empresa não liberada)
    const aoCarregar = (r) => {
        if (!r.ok) {
            mostrarResumo(0);
            const chave = `${r.status}:${r.mensagem}`;
            if (chave !== ultimoErro) { ultimoErro = chave; avisarErroApi(r, "Resumo dos projetos"); }
            return;
        }
        ultimoErro = null;
        mostrarResumo(Number(r.dados.total) || 0);
        mostrarBloqueios(r.dados.bloqueios, r.dados.so_os_seus);
    };

    // Grid com as colunas escolhidas pelo usuário; recriada quando ele muda as colunas
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar, colunas: colunasEscolhidas(colunasGrid) }));
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "resumo_projetos", estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_cadastro").on("change", () => {
        mostrarDatas();
        if ($("#filtro_cadastro").val() === "personalizado") {
            // Sugere o mês atual ao escolher "Entre datas" sem datas
            if (!$("#filtro_cadastro_inicial").val() && !$("#filtro_cadastro_final").val()) {
                const [ini, fim] = datasCadastro("mes");
                $("#filtro_cadastro_inicial").val(ini);
                $("#filtro_cadastro_final").val(fim);
            }
        }
        recarregar();
    });
    $("#filtro_ativo, #filtro_empresa, #filtro_status, #filtro_responsavel, #filtro_meus, #filtro_saude, #filtro_cadastro_inicial, #filtro_cadastro_final").on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarFiltros(PADRAO);
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Prévia do projeto: o clique na linha abre o painel lateral; duplo clique ou Enter abre o cadastro
    ligarAcoesProjeto();
    const painel = criarPainelDetalhe({ chave: "resumo_projetos", carregar: carregarResumo, desenhar: desenharResumo });
    ligarPreviaGrid({
        painel, container: "#grid-lista", grid: "#datatable-resumo-projetos", tabela: () => tabela,
        abrir: (codigo) => { location.href = `${window.base_url || ""}/project/projects/view/${codigo}`; },
    });

    // Exporta todos os projetos com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const filtros = lerFiltros();
        // Planilha e CSV saem com as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório
        const extras = { colunas: colunasGrid.atuais.join(","), descricao_filtros: descreverFiltros().join(" · ") };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const limpos = Object.fromEntries(Object.entries(filtros).filter(([, v]) => v !== ""));
        const params = new URLSearchParams({ ...limpos, ...extras, ordem: ordenacao[coluna] || "codigo", direcao });
        const url = `${window.base_url || ""}/project/projects_summary/exportar/${formato}?${params}`;
        abrirExportacao({ url, formato, tabela, titulo: "Resumo dos projetos" });
    });

    $("#filtro_texto").trigger("focus");
});
