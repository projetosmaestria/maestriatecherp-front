import { api_get } from "../../helpers/api/get.js";
import { montarHierarquia, aplicarFiltros, criarLista, preencherLista, preencherArvore } from "./utils/listagem.js";

const CHAVE_ESTADO = "plano_financeiro_filtros";
const TIPOS = { T: "titulares", O: "operacionais" };
const TIPOS_CONTA = { A: "Ativo", P: "Passivo", R: "Resultado" };
const SITUACOES = { S: "ativos", N: "inativos" };

let hierarquia = null;
let tabela = null;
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

function descrever(total, f) {
    const partes = [`${total.toLocaleString("pt-BR")} ${total === 1 ? "plano" : "planos"}${f.tipo ? ` ${TIPOS[f.tipo]}` : ""}${f.ativo ? ` ${SITUACOES[f.ativo]}` : ""}`];
    if (f.tipo_conta) partes.push(`Tipo de conta: ${TIPOS_CONTA[f.tipo_conta]}`);
    if (f.texto) partes.push(`"${f.texto}"`);
    $("#resumo_filtros").text(partes.join(" · "));
}

// Com busca por texto, a árvore abre os superiores de cada resultado; sem busca, vale o que o usuário abriu
function abertosParaExibir(filtrados, f) {
    if (!f.texto) return abertos;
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

function exibir() {
    if (!hierarquia) return;
    const f = lerFiltros();
    const filtrados = aplicarFiltros(hierarquia, f);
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
    } else {
        preencherLista(tabela, hierarquia, filtrados, f.texto);
    }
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

async function carregar() {
    $("#resumo_filtros").text("Carregando o plano financeiro...");
    const resposta = await api_get("/plano_financeiro/", {
        limit: -1,
        ordem: JSON.stringify([{ campo: "cod_contabil", ordem: "asc" }]),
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

$(function () {
    restaurarEstado();
    tabela = criarLista("#plano_lista");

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

    // Lista: clique na linha abre o plano
    $("#plano_lista").on("click", "tbody tr", function (e) {
        if ($(e.target).closest("a, button, .dtr-control").length) return;
        const ver = $(this).find('a[href*="/financial_plan/view/"]').attr("href");
        if (ver) location.href = ver;
    });

    // Exporta todos os planos dos filtros atuais, na ordem pai -> filho
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const url = `${window.base_url || ""}/financial/financial_plan/exportar/${formato}?${new URLSearchParams(lerFiltros())}`;
        if (formato === "pdf") {
            window.open(url, "_blank");
        } else {
            toastr["info"]("Gerando o arquivo. O download começa em instantes.");
            location.href = url;
        }
    });

    carregar();
    $("#filtro_texto").trigger("focus");
});
