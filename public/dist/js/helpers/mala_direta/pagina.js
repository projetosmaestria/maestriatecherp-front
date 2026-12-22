import { api_requisicao, avisarErroApi } from "../api/requisicao.js";
import { abrirExportacao } from "../exportacao.js";
import { abrirEtiquetasMala } from "../etiquetas_mala.js";
import { criarFiltros } from "./filtros.js";
import { criarGrid } from "./grid.js";
import { escapar, contar, inteiroEntre, decimalOu, MAX_DADOS, COR_CONFIRMAR } from "./comum.js";

/*
 * Comportamento comum das telas de mala direta: opções, filtros, lista, preencher/remover marcados, exportação e
 * impressão pelo motor de etiquetas. Cada tela (param/mailing_*) descreve o que é dela:
 *
 *   iniciarMalaDireta({
 *     rota        parte da API: GET /mala_direta/<rota> (lista), /opcoes e, se houver, /linha
 *     pagina      controller da exportação (param/<pagina>/exportar/<formato>)
 *     titulo      título da tela
 *     nomes       { um, varios, artigo ("o" | "a"), modelo }: "veículo", "veículos", "o", "veículos (mala direta)"
 *     campos      (opcoes) => filtros da tela (./filtros.js)
 *     preparar    (opcoes) => preenche selects e liga as buscas antes de os filtros serem criados
 *     validar     (filtros) => mensagem do que falta para pesquisar, ou ""
 *     colunas     colunas da grid (./grid.js); as de `editar` também entram em "Preencher marcados"
 *     rotulo      (linha) => nome da linha
 *     inativo     (linha) => motivo da linha apagada
 *     vazio, semResultado   textos da lista vazia antes e depois da pesquisa
 *     etiquetas   { origem, titulo, ajuda, registros(marcadas, lista), corpoExtra(lista), aposGerar(modelo, grid), nomes, limite }
 *                 (nomes: quando o registro impresso não é a linha, ex.: o pedido; limite: registros por vez)
 *     aoListar    (resposta) => acerto da tela com a resposta da lista
 *   }) → { opcoes, filtros, grid, acrescentar(linha), listaAtual() }, ou null quando a tela não pôde ser aberta
 */

const ROTULO_EDITAVEL = { copias: "Cópias", volumes: "Volumes", quantidade: "Quantidade", dados: "Dados adicionais" };

/** Janela "Preencher marcados": os campos em branco ficam como estão em cada linha. */
async function perguntarPreenchimento(editaveis, maxCopias) {
    const campo = (nome) => {
        const inteiro = nome === "copias" || nome === "volumes";
        const atributos = inteiro ? `type="number" min="1" max="${maxCopias}"` : `type="text" maxlength="${nome === "dados" ? MAX_DADOS : 12}" ${nome === "quantidade" ? 'inputmode="decimal"' : ""}`;
        return `<div class="form-group ${nome === "dados" ? "col-12" : "col-6"}"><label for="pm_${nome}">${ROTULO_EDITAVEL[nome]}</label><input id="pm_${nome}" class="form-control" ${atributos}></div>`;
    };
    const ler = (nome) => {
        const v = String($(`#pm_${nome}`).val() ?? "").trim();
        if (v === "") return null;
        if (nome === "dados") return v.slice(0, MAX_DADOS);
        return nome === "quantidade" ? decimalOu(v, undefined) : inteiroEntre(v, 1, maxCopias, undefined);
    };
    const r = await Swal.fire({
        title: "Preencher nos marcados",
        html: `<p class="small text-muted">Os campos em branco ficam como estão em cada linha.</p><div class="form-row text-left">${editaveis.map(campo).join("")}</div>`,
        focusConfirm: false, showCancelButton: true, confirmButtonText: "Preencher", cancelButtonText: "Cancelar", confirmButtonColor: COR_CONFIRMAR,
        preConfirm: () => {
            const valores = Object.fromEntries(editaveis.map((nome) => [nome, ler(nome)]));
            const invalido = editaveis.find((nome) => valores[nome] === undefined);
            return invalido ? Swal.showValidationMessage(`${ROTULO_EDITAVEL[invalido]}: valor inválido.`) : valores;
        },
    });
    return r.isConfirmed ? r.value : null;
}

export async function iniciarMalaDireta(tela) {
    const { nomes } = tela;
    const feminino = nomes.artigo === "a";
    const contarMarcados = (n) => `${contar(n, nomes.um, nomes.varios)} marcad${feminino ? "a" : "o"}${n === 1 ? "" : "s"}`;

    const r = await api_requisicao("GET", `/mala_direta/${tela.rota}/opcoes`);
    if (!r.ok) {
        avisarErroApi(r, `Não foi possível abrir a ${tela.titulo.toLowerCase()}`);
        return null;
    }
    const opcoes = r.dados;
    // Filtros e resposta da lista que está na grid (a impressão e a exportação usam os mesmos)
    let listaAtual = null;

    if (tela.preparar) tela.preparar(opcoes);
    const grid = criarGrid({ colunas: tela.colunas, vazio: tela.vazio, rotulo: tela.rotulo, inativo: tela.inativo, maxCopias: opcoes.max_copias, aoMudar: atualizarResumo });
    const filtros = criarFiltros({ chave: `mala_direta_${tela.rota}_filtros`, campos: tela.campos(opcoes) });
    filtros.restaurar();

    function atualizarResumo() {
        const c = grid.contagem();
        if (c.total || listaAtual) {
            const resumo = listaAtual && listaAtual.resposta.resumo;
            $("#mala_resumo").html(`<b>${contar(c.total, nomes.um, nomes.varios)}</b> na lista · <b>${escapar(contarMarcados(c.marcados))}</b>${resumo ? ` · ${escapar(resumo)}` : ""}`);
        }
        $("#btnImprimirEtiquetas, #btnPreencherMarcados, #btnRemoverMarcados").prop("disabled", !c.marcados);
    }

    /** false (com o aviso) quando falta algo para pesquisar ou exportar. */
    function podePesquisar(valores) {
        const falta = tela.validar ? tela.validar(valores) : "";
        if (falta) toastr["warning"](falta);
        return !falta;
    }

    async function pesquisar() {
        const valores = filtros.ler();
        if (!podePesquisar(valores)) return;
        filtros.guardar();
        const $b = $("#btnPesquisar").prop("disabled", true);
        const l = await api_requisicao("GET", `/mala_direta/${tela.rota}?${new URLSearchParams(valores)}`);
        $b.prop("disabled", false);
        if (!l.ok) return avisarErroApi(l, `Não foi possível listar ${feminino ? "as" : "os"} ${nomes.varios}`);
        listaAtual = { filtros: valores, descricao: filtros.descrever(), resposta: l.dados };
        grid.trocar(l.dados.data);
        if (tela.aoListar) tela.aoListar(l.dados);
        atualizarResumo();
        (l.dados.avisos || []).forEach((a) => toastr["warning"](a));
        if (!l.dados.data.length && !(l.dados.avisos || []).length) toastr["info"](tela.semResultado);
    }

    async function preencherMarcados() {
        const valores = await perguntarPreenchimento(tela.colunas.filter((c) => c.editar).map((c) => c.editar), opcoes.max_copias);
        if (valores) grid.preencherMarcados(valores);
    }

    async function removerMarcados() {
        const { marcados } = grid.contagem();
        const resposta = await Swal.fire({
            icon: "question", title: "Remover da lista?", text: `${contarMarcados(marcados)} ${marcados === 1 ? "sai" : "saem"} da lista (nada é apagado do sistema).`,
            showCancelButton: true, confirmButtonText: "Remover", cancelButtonText: "Cancelar", confirmButtonColor: COR_CONFIRMAR,
        });
        if (!resposta.isConfirmed) return;
        grid.removerMarcados();
        atualizarResumo();
    }

    function imprimir() {
        const { etiquetas } = tela;
        abrirEtiquetasMala({
            origem: etiquetas.origem,
            titulo: etiquetas.titulo,
            nomes: etiquetas.nomes || nomes,
            registros: etiquetas.registros(grid.marcadas(), listaAtual),
            corpoExtra: etiquetas.corpoExtra ? etiquetas.corpoExtra(listaAtual) : {},
            descricao: contarMarcados(grid.contagem().marcados),
            ajudaLinhas: etiquetas.ajuda,
            limite: etiquetas.limite,
            aoGerar: (modelo) => etiquetas.aposGerar && etiquetas.aposGerar(modelo, grid),
        });
    }

    function exportar(formato) {
        const { filtros: valores, descricao } = listaAtual && listaAtual.filtros ? listaAtual : { filtros: filtros.ler(), descricao: filtros.descrever() };
        if (!podePesquisar(valores)) return;
        const params = new URLSearchParams({ ...valores, filtros_texto: descricao.join(" · ") });
        abrirExportacao({ url: `${base_url}/param/${tela.pagina}/exportar/${formato}?${params}`, formato, total: grid.contagem().total, titulo: tela.titulo });
    }

    $("#btnMaisFiltros").on("click", function () {
        const aberto = !$("#painel_mais_filtros").toggleClass("d-none").hasClass("d-none");
        $(this).attr("aria-expanded", aberto);
    });
    $("#btnPesquisar").on("click", pesquisar);
    $("#filtros-mala, #painel_mais_filtros").on("keydown", "input", (e) => { if (e.key === "Enter") { e.preventDefault(); pesquisar(); } });
    $("#btnLimparFiltros").on("click", filtros.limpar);
    $("#btnPreencherMarcados").on("click", preencherMarcados);
    $("#btnRemoverMarcados").on("click", removerMarcados);
    $("#btnImprimirEtiquetas").on("click", imprimir);
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        exportar($(this).data("formato"));
    });

    return {
        opcoes, filtros, grid, pesquisar,
        listaAtual: () => listaAtual,
        /** Acrescenta uma linha avulsa vinda de /linha. */
        acrescentar(linha) {
            if (!listaAtual) listaAtual = { filtros: null, descricao: [], resposta: {} };
            grid.acrescentar(linha);
            atualizarResumo();
        },
    };
}
