import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { montarHierarquia, aplicarFiltros, criarLista, preencherLista, preencherArvore, escapar } from "./utils/listagem.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";

const TELA = "planos_financeiros";
const CHAVE_ESTADO = "plano_financeiro_filtros";
const CHAVE_AVANCADO = "plano_financeiro_filtro_avancado";
const TIPOS = { T: "titulares", O: "operacionais" };
const TIPOS_CONTA = { A: "Ativo", P: "Passivo", R: "Resultado" };
const SITUACOES = { S: "ativos", N: "inativos" };
const ORDEM = JSON.stringify([{ campo: "cod_contabil", ordem: "asc" }]);

let hierarquia = null;
let tabela = null;
let colunasGrid = null;
let filtroAvancado = null;
let avancados = null; // IDs que atendem ao filtro avançado (null = sem filtro avançado)
let modo = "lista";
let abertos = new Set(); // planos abertos na árvore (escolha do usuário)

function lerFiltros() {
    return {
        texto: $("#filtro_texto").val().trim(),
        tipo: $("#filtro_tipo").val(),
        tipo_conta: $("#filtro_tipo_conta").val(),
        ativo: $("#filtro_ativo").val(),
    };
}

function guardarEstado() {
    try {
        sessionStorage.setItem(CHAVE_ESTADO, JSON.stringify({ ...lerFiltros(), modo, abertos: [...abertos] }));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function restaurarEstado() {
    try {
        const salvo = JSON.parse(sessionStorage.getItem(CHAVE_ESTADO) || "null");
        if (!salvo) return;
        $("#filtro_texto").val(salvo.texto || "");
        $("#filtro_tipo").val(salvo.tipo || "");
        $("#filtro_tipo_conta").val(salvo.tipo_conta || "");
        if (salvo.ativo !== undefined) $("#filtro_ativo").val(salvo.ativo);
        modo = salvo.modo === "arvore" ? "arvore" : "lista";
        abertos = new Set(Array.isArray(salvo.abertos) ? salvo.abertos : []);
    } catch (e) { /* armazenamento indisponível */ }
}

function lerAvancadoSalvo() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_AVANCADO) || "null"); } catch (e) { return null; }
}

function descrever(total, f) {
    const partes = [`${total.toLocaleString("pt-BR")} ${total === 1 ? "plano" : "planos"}${f.tipo ? ` ${TIPOS[f.tipo]}` : ""}${f.ativo ? ` ${SITUACOES[f.ativo]}` : ""}`];
    if (f.tipo_conta) partes.push(`Tipo de conta: ${TIPOS_CONTA[f.tipo_conta]}`);
    if (f.texto) partes.push(`"${f.texto}"`);
    if (avancados) partes.push("filtro avançado");
    $("#resumo_filtros").text(partes.join(" · "));
}

// Com busca por texto, a árvore abre os superiores de cada resultado; sem busca, vale o que o usuário abriu
function abertosParaExibir(filtrados, f) {
    if (!f.texto && !avancados) return abertos;
    const abrir = new Set(abertos);
    for (const cod of filtrados.resultados) {
        let pai = hierarquia.porCodigo.get(cod).pai;
        while (pai) {
            abrir.add(pai);
            pai = hierarquia.porCodigo.get(pai).pai;
        }
    }
    return abrir;
}

function atualizarBotaoRemover() {
    if (!tabela || !tabela.column(0).checkboxes) return;
    const qtd = tabela.column(0).checkboxes.selected().count();
    $("#btnAbrirRemover").prop("disabled", qtd === 0).html(`<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionados"}`);
}

function exibir() {
    if (!hierarquia) return;
    const f = lerFiltros();
    const filtrados = aplicarFiltros(hierarquia, f, avancados);
    descrever(filtrados.resultados.size, f);
    $("#plano_vazio").toggleClass("d-none", filtrados.resultados.size > 0);

    const emArvore = modo === "arvore";
    $("#chave_arvore").prop("checked", emArvore);
    $(".plano-chave-rotulo[data-modo=lista]").toggleClass("ativo", !emArvore);
    $(".plano-chave-rotulo[data-modo=arvore]").toggleClass("ativo", emArvore);
    $(".plano-arvore-acoes").toggleClass("d-none", !emArvore);
    $("#plano_lista").toggleClass("d-none", emArvore || !filtrados.resultados.size);
    $("#plano_arvore").toggleClass("d-none", !emArvore || !filtrados.resultados.size);

    if (emArvore) {
        preencherArvore("#plano_arvore", hierarquia, filtrados, abertosParaExibir(filtrados, f), f.texto);
    }
    // A lista é preenchida também no modo árvore (a seleção e a exportação usam a mesma base)
    preencherLista(tabela, hierarquia, filtrados, f.texto, colunasEscolhidas(colunasGrid));
    atualizarBotaoRemover();
    guardarEstado();
}

function alternarNo($no) {
    if (!$no.children("ul").length) return;
    const cod = String($no.data("cod"));
    const abrir = !$no.hasClass("aberto");
    $no.toggleClass("aberto", abrir).attr("aria-expanded", abrir);
    if (abrir) abertos.add(cod); else abertos.delete(cod);
    guardarEstado();
}

// Todos os planos (a hierarquia precisa dos superiores), com as colunas escolhidas na lista
async function carregar() {
    $("#resumo_filtros").text("Carregando o plano financeiro...");
    const resposta = await api_get("/plano_financeiro/", {
        limit: -1,
        ordem: ORDEM,
        colunas: colunasGrid.atuais.join(","),
    }).catch(() => null);

    const planos = resposta && Array.isArray(resposta.data) ? resposta.data : null;
    if (!planos) {
        $("#resumo_filtros").text("");
        toastr["error"]("Não foi possível carregar o plano financeiro. Tente novamente.");
        return;
    }
    hierarquia = montarHierarquia(planos);
    exibir();
}

// Filtro avançado: a API devolve os planos que atendem; a hierarquia continua com todos para situá-los
async function aplicarAvancado() {
    const definicao = filtroAvancado && filtroAvancado.definicao();
    if (!definicao) {
        avancados = null;
        exibir();
        return;
    }
    const resposta = await api_get("/plano_financeiro/", { limit: -1, ordem: ORDEM, avancado: JSON.stringify(definicao) }).catch(() => null);
    if (!resposta || !Array.isArray(resposta.data)) {
        toastr["error"]("Não foi possível aplicar o filtro avançado. Revise as condições e tente novamente.");
        return;
    }
    avancados = new Set(resposta.data.map((p) => String(p.codigo)));
    exibir();
}

// Rápidos (código, descrição, tipo, tipo de conta, situação) aplicados à contagem do filtro avançado, como na tela
function paramsRapidos() {
    const f = lerFiltros();
    const params = {};
    ["tipo", "tipo_conta", "ativo"].forEach((k) => { if (f[k]) params[k] = f[k]; });
    if (f.texto) params.texto = f.texto;
    return params;
}

/** Planos em uso ou com planos abaixo (409 da API): nenhum dos selecionados foi removido. */
function avisarBloqueados(bloqueados, mensagem, selecionados) {
    const lista = (itens) => `<ul class="text-left small mb-2">${itens.map((i) => `<li>${escapar(i)}</li>`).join("")}</ul>`;
    const html = (bloqueados.length
            ? `<p class="text-left mb-1"><b>${selecionados > 1 ? "Nenhum dos selecionados foi removido. Não podem ser removidos:" : "Não pode ser removido:"}</b></p>${lista(bloqueados)}`
            : `<p>${escapar(mensagem)}</p>`)
        + `<p class="text-left small mb-0">Plano com lançamentos, usado em outro cadastro ou modelo de DRE, ou com planos abaixo, não pode ser removido: desmarque-o e remova os demais, ou abra o cadastro e desmarque "Plano ativo".</p>`;
    return Swal.fire({ icon: "warning", title: "Plano financeiro em uso", html, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
}

$(async function () {
    restaurarEstado();

    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/plano_financeiro/filtros",
        nomeSingular: "plano",
        nomePlural: "planos",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/plano_financeiro/", { ...paramsRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: aplicarAvancado,
    });
    [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid(TELA)]);

    const montarLista = () => {
        if (tabela) tabela.destroy();
        tabela = criarLista("#plano_lista", colunasEscolhidas(colunasGrid));
        tabela.on("select deselect draw", atualizarBotaoRemover);
    };
    montarLista();
    // Colunas novas podem vir de subconsultas (lançamentos, superior...): recarrega os planos com elas
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: () => { montarLista(); carregar(); } }));

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(exibir, 300);
    });
    $("#filtro_tipo, #filtro_tipo_conta, #filtro_ativo").on("change", exibir);

    $("#btnLimparFiltros").on("click", () => {
        $("#filtro_texto").val("");
        $("#filtro_tipo, #filtro_tipo_conta").val("");
        $("#filtro_ativo").val("S");
        filtroAvancado.limpar();
        avancados = null;
        exibir();
        $("#filtro_texto").trigger("focus");
    });

    // Chave Lista / Árvore (o rótulo de cada lado também alterna)
    $("#chave_arvore").on("change", function () {
        modo = this.checked ? "arvore" : "lista";
        exibir();
    });
    $(".plano-chave-rotulo").on("click", function () {
        modo = $(this).data("modo");
        exibir();
    });

    // Árvore: clicar na linha (ou na seta) abre e fecha os filhos; botões mantêm o próprio comportamento
    $("#plano_arvore").on("click", ".plano-no-linha", function (e) {
        if ($(e.target).closest("a").length) return;
        alternarNo($(this).closest(".plano-no"));
    });

    $("#btnExpandirTudo").on("click", () => {
        abertos = new Set([...hierarquia.filhos.keys()]);
        exibir();
    });
    $("#btnRecolherTudo").on("click", () => {
        abertos = new Set();
        // Com busca, exibir() reabriria os superiores dos resultados: aqui fecha só o que está na tela
        $("#plano_arvore .plano-no").removeClass("aberto").attr("aria-expanded", false);
        guardarEstado();
    });

    // Lista: clique na linha abre o plano; caixa de seleção e botões mantêm o próprio comportamento
    $("#plano_lista").on("click", "tbody tr", function (e) {
        if ($(e.target).closest("td.dt-checkboxes-cell, a, button, input, .dtr-control").length) return;
        const ver = $(this).find('a[href*="/financial_plan/view/"]').attr("href");
        if (ver) location.href = ver;
    });
    $("#plano_lista").on("change", "input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray();
        if (!ids.length) return;
        // Tudo ou nada: se algum selecionado estiver em uso ou tiver planos abaixo, a API não remove nenhum (409)
        const resultado = await api_requisicao("DELETE", "/plano_financeiro/" + ids.join(","));
        if (!resultado.ok) {
            if (resultado.status === 409) return avisarBloqueados((resultado.dados && resultado.dados.bloqueados) || [], resultado.mensagem, ids.length);
            return avisarErroApi(resultado, "Não foi possível remover");
        }
        toastr["success"](resultado.mensagem || "Plano(s) financeiro(s) removido(s).", "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        carregar().then(aplicarAvancado);
    });

    // Exporta todos os planos dos filtros atuais, na ordem pai -> filho; planilha e CSV com as colunas da lista
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const params = { ...lerFiltros(), colunas: colunasGrid.atuais.join(",") };
        const definicao = filtroAvancado.definicao();
        if (definicao) {
            params.avancado = JSON.stringify(definicao);
            params.avancado_texto = filtroAvancado.descricao();
        }
        const url = `${window.base_url || ""}/financial/financial_plan/exportar/${formato}?${new URLSearchParams(params)}`;
        abrirExportacao({ url, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    await carregar();
    if (filtroAvancado.definicao()) aplicarAvancado();
    $("#filtro_texto").trigger("focus");
});
