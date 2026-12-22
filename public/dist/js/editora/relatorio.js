import { api_requisicao, avisarErroApi } from "../helpers/api/requisicao.js";
import { criarFiltros } from "../helpers/mala_direta/filtros.js";
import { abrirExportacao } from "../helpers/exportacao.js";
import { escapar, moeda, qtd, dataBr, base } from "../helpers/acoes_registro.js";

/*
 * Relatórios da Editora: filtros (helpers/mala_direta/filtros.js), Pesquisar, o resultado na tela e a exportação.
 *
 *   iniciarRelatorio({
 *     rota: "/editora/relatorio_contratos",   // GET <rota> e GET <rota>/opcoes
 *     pagina: "contract_reports", titulo: "Relatórios de contrato",
 *     preparar: (opcoes) => {}, campos: (opcoes) => [...],
 *     validar: (filtros) => "",               // motivo de não pesquisar
 *     resumo: (dados) => texto, desenhar: (dados) => html, total: (dados) => linhas,
 *     corte: false,                           // a tela mostra uma amostra: não avisa que cortou
 *   })
 *
 * Colunas das tabelas: [título, campo, tipo], com os tipos texto, inteiro, data, valor e quantidade.
 */

const LINHAS_NA_TELA = 200;
const FORMATOS = {
    data: dataBr,
    valor: (v) => moeda(v),
    quantidade: (v) => qtd(v),
    inteiro: (v) => (v === "" || v === null || v === undefined ? "" : String(v)),
};
const A_DIREITA = ["valor", "quantidade", "inteiro"];

export const formatar = (valor, tipo) => escapar(FORMATOS[tipo] ? FORMATOS[tipo](valor) : valor ?? "");

/** Tabela do resultado; além de LINHAS_NA_TELA linhas, avisa que o arquivo traz todas. */
export function tabelaDe(colunas, registros, { vazio = "Nenhum registro.", complemento = null } = {}) {
    if (!registros.length) return `<p class="text-muted mb-0">${vazio}</p>`;
    const classe = (tipo) => (A_DIREITA.includes(tipo) ? "text-right text-nowrap" : tipo === "data" ? "text-nowrap" : "");
    const linha = (r) => `<tr>${colunas.map(([, campo, tipo]) => `<td class="${classe(tipo)}">${formatar(r[campo], tipo)}</td>`).join("")}</tr>${complemento ? complemento(r, colunas.length) : ""}`;
    const sobra = registros.length - LINHAS_NA_TELA;
    return `<div class="table-responsive"><table class="table table-sm grid-padrao mb-1">
        <thead><tr>${colunas.map(([titulo, , tipo]) => `<th class="${classe(tipo)}">${titulo}</th>`).join("")}</tr></thead>
        <tbody>${registros.slice(0, LINHAS_NA_TELA).map(linha).join("")}</tbody></table></div>
        ${sobra > 0 ? `<p class="ajuda">Mais ${sobra.toLocaleString("pt-BR")} linhas: exporte para ver todas.</p>` : ""}`;
}

/** Quadros com os totais: [[título, valor já formatado], ...]. */
export const quadros = (itens) => `<div class="kpis mb-3">${itens.map(([titulo, valor]) => `<div class="kpi"><div class="kpi-titulo">${titulo}</div><div class="kpi-valor">${valor}</div></div>`).join("")}</div>`;

export async function iniciarRelatorio({ rota, pagina, titulo, preparar, campos, validar = () => "", resumo, desenhar, total, corte = true }) {
    const inicial = await api_requisicao("GET", `${rota}/opcoes`);
    if (!inicial.ok) return avisarErroApi(inicial, "Não foi possível abrir a tela");
    const opcoes = inicial.dados;
    preparar(opcoes);
    const filtros = criarFiltros({ chave: `editora_${pagina}_filtros`, campos: campos(opcoes) });
    filtros.restaurar();
    let linhas = null; // quantidade do último resultado; null = ainda não pesquisou
    let pedido = 0;

    if (opcoes.so_proprios === "S") {
        $("#relatorio_resumo").before('<div class="alert alert-info py-2">Você vê só os contratos em que é o vendedor. Para ver os de outros, peça a permissão 019.26 a um supervisor.</div>');
    }

    /** Filtros da tela, ou null (com o aviso) quando falta algo. */
    function conferir() {
        const valores = filtros.ler();
        const motivo = validar(valores);
        if (motivo) toastr["warning"](motivo);
        return motivo ? null : valores;
    }

    async function pesquisar() {
        const valores = conferir();
        if (!valores) return;
        const meu = ++pedido;
        const r = await api_requisicao("GET", `${rota}?${new URLSearchParams(valores)}`);
        if (meu !== pedido) return; // já há uma pesquisa mais nova
        if (!r.ok) return avisarErroApi(r, "Não foi possível pesquisar");
        filtros.guardar();
        linhas = total(r.dados);
        $("#relatorio_resumo").text(resumo(r.dados));
        const aviso = corte && r.dados.cortado ? `<div class="alert alert-warning py-2">O resultado passa de ${r.dados.limite.toLocaleString("pt-BR")} linhas e foi cortado. Reduza o período para ver tudo.</div>` : "";
        $("#relatorio_resultado").html(aviso + desenhar(r.dados));
    }

    // Montada com o painel fechado, a lista de escolha múltipla fica sem largura e não mostra a dica
    const ajustarMultiplos = () => $("#painel_mais_filtros select[multiple]").trigger("change.select2");
    ajustarMultiplos();

    $("#btnPesquisar").on("click", pesquisar);
    $("#filtros").on("keydown", "input", (e) => { if (e.key === "Enter") pesquisar(); });
    $("#btnLimparFiltros").on("click", () => {
        filtros.limpar();
        pedido++;
        linhas = null;
        $("#relatorio_resumo").text("Clique em Pesquisar para ver o resultado.");
        $("#relatorio_resultado").empty();
    });
    $("#btnMaisFiltros").on("click", function () {
        const aberto = !$("#painel_mais_filtros").toggleClass("d-none").hasClass("d-none");
        $(this).attr("aria-expanded", aberto);
        if (aberto) ajustarMultiplos();
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const valores = conferir();
        if (!valores) return;
        const { formato } = this.dataset;
        const url = `${base()}/editora/${pagina}/exportar/${formato}?${new URLSearchParams({ ...valores, filtros_texto: filtros.descrever().join(" · ") })}`;
        abrirExportacao({ url, formato, total: linhas || 0, titulo });
    });
}
