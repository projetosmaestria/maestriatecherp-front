import { CADASTROS, DESENHOS, escapar } from "./definicoes.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../helpers/permissao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas, formatarValor, prioridadeColuna } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { botaoMaisAcoes, itensMenu, rodapePrevia } from "../../helpers/acoes_registro.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";

/*
 * Listagem de Pedagogia > Cursos (cursos, pacotes e sub-pacotes; app/Views/pedagogia/cadastros/index.php): busca,
 * filtros rápidos, filtro avançado, colunas escolhidas pelo usuário, seleção múltipla para remover, exportação e,
 * em Cursos, a prévia do registro no painel lateral. O cadastro vem de data-cadastro da .tela e o que muda entre eles
 * está em ./definicoes.js.
 */

const chave = $("#tela_cadastro").data("cadastro");
const def = CADASTROS[chave];
const rota = `${window.base_url || ""}/pedagogia/cadastros/${chave}`;
const CHAVE_FILTROS = `${def.tela}_filtros`;
const CHAVE_AVANCADO = `${def.tela}_filtro_avancado`;
const DIREITA = new Set(["moeda", "quantidade", "numero", "horas"]);
const registros = new Map(); // código -> linha da API (menu Mais ações)
// Onde a linha abre (Pautas: a tela da chamada da aula) e onde edita
const rotaVer = (codigo) => (def.rotaVer ? def.rotaVer(codigo) : `${rota}/view/${encodeURIComponent(codigo)}`);
const rotaEditar = (codigo) => (def.rotaEditar ? def.rotaEditar(codigo) : `${rota}/edit/${encodeURIComponent(codigo)}`);
let filtroAvancado = null;

function lerFiltrosRapidos() {
    const filtros = { texto: $("#filtro_texto").val().trim() };
    $(".filtro-rapido").each(function () { filtros[$(this).data("campo")] = $(this).val() ?? ""; });
    return filtros;
}

function lerFiltros() {
    const filtros = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerAvancadoSalvo() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_AVANCADO) || "null"); } catch (e) { return null; }
}

function restaurarFiltros() {
    try {
        const salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
        if (!salvos) return;
        $("#filtro_texto").val(salvos.texto || "");
        $(".filtro-rapido").each(function () {
            $(this).val(salvos[$(this).data("campo")] ?? String($(this).data("padrao")));
            // Opção que não existe mais volta ao padrão
            if ($(this).val() === null) $(this).val(String($(this).data("padrao")));
        });
    } catch (e) { /* armazenamento indisponível */ }
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    $(".filtro-rapido").each(function () {
        if (!$(this).val()) return;
        // Campo de data (Pautas: período das aulas) mostra a data; select, o texto da opção
        const valor = this.tagName === "INPUT" ? String($(this).val()).split("-").reverse().join("/") : $(this).find("option:selected").text();
        partes.push(`${$(`label[for=${this.id}], #rotulo_${this.id}`).first().text()}: ${valor}`); // #rotulo_: select segmentado (helpers/segmentos.js)
    });
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    const qtd = `${total.toLocaleString("pt-BR")} ${total === 1 ? def.singular : def.plural}`;
    $("#resumo_filtros").text(partes.length ? `${qtd} · ${partes.join(" · ")}` : qtd);
}

const menuDe = (r) => (def.maisAcoes ? itensMenu(def.maisAcoes(r), { atributo: "acao-cadastro", codigo: r.codigo }) : "");

function colunaAcoes(r) {
    if (def.colunaAcoes) return def.colunaAcoes(r, def.maisAcoes ? botaoMaisAcoes(menuDe(r)) : "");
    // Sem a permissão Alterar o clique mostra o aviso em vez de abrir a tela
    return `
        <div class="btn-group">
            <a href="${rota}/view/${r.codigo}" class="btn btn-sm btn-light border">Ver</a>
            <a ${linkPermitido(`${rota}/edit/${r.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>
            ${def.maisAcoes ? botaoMaisAcoes(menuDe(r)) : ""}
        </div>`;
}

function desenharCelula(c, r) {
    if (c.coluna === "codigo") return `<span class="grid-numero">${escapar(r.codigo)}</span>`;
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](c, r, def);
    return formatarValor(c, r[c.dado]);
}

/** Grid com as colunas escolhidas (GET /grid_preferencia/<tela>, na ordem); devolve { tabela, ordenacao }. */
function criarListagem(colunas) {
    $("#grid-lista").html(`
        <table id="datatable-cadastro-pedagogia" class="table grid-padrao">
            <thead><tr>
                <th></th>
                ${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}
                <th></th>
            </tr></thead>
            <tbody></tbody>
        </table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const inicial = colunas.findIndex((c) => c.tipo === "titulo") + 1 || 1;
    // Ordem ao abrir: a da definição (ex.: turmas mais recentes primeiro), quando a coluna está na grid
    const posInicial = def.ordemInicial ? colunas.findIndex((c) => c.coluna === def.ordemInicial.coluna) + 1 : 0;
    const ordemAbertura = posInicial ? [posInicial, def.ordemInicial.direcao] : [inicial, "asc"];

    const tabela = $("#datatable-cadastro-pedagogia").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [ordemAbertura],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(def.prioridade, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : c.tipo === "data" ? "text-nowrap" : "",
            })),
            { targets: colunas.length + 1, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: ordemAbertura[0], dir: ordemAbertura[1] };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...lerFiltros(),
            };
            api_get(`${def.api}/`, params)
                .then((resposta) => {
                    const lista = resposta && Array.isArray(resposta.data) ? resposta.data : [];
                    lista.forEach((r) => registros.set(String(r.codigo), r));
                    const total = resposta && resposta.total ? parseInt(resposta.total, 10) : 0;
                    callback({
                        draw: data.draw, recordsTotal: total, recordsFiltered: total,
                        data: lista.map((r) => [r.codigo, ...colunas.map((c) => desenharCelula(c, r)), colunaAcoes(r)]),
                    });
                    descreverFiltros(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os registros. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

$(async function () {
    restaurarFiltros();
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload();
    };
    // Depois de uma ação (menu, prévia, janela): a grid volta na mesma página
    const recarregarGrid = () => tabela && tabela.ajax.reload(null, false);

    // Filtro avançado: qualquer campo do cadastro (inclusive fora da grid), salvo por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: def.tela,
        catalogo: `${def.api}/filtros`,
        nomeSingular: def.singular,
        nomePlural: def.plural,
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get(`${def.api}/`, { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid(def.tela)]);

    // Texto do botão: "Remover (3)" (Transferências: "Desfazer (3)", data-rotulo/-vazio/-icone do botão)
    const $remover = $("#btnAbrirRemover");
    const rotuloRemover = $remover.data("rotulo") || "Remover";
    const atualizarBotaoRemover = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $remover.prop("disabled", qtd === 0).html(`<i class="fas ${$remover.data("icone") || "fa-trash-alt"} mr-1"></i> ${rotuloRemover}${qtd ? ` (${qtd})` : ` ${$remover.data("vazio") || "selecionados"}`}`);
        $("#btnTermoSelecionadas .qtd-selecionadas").text(qtd ? ` (${qtd})` : "");
    };
    if ($remover.data("rotulo")) {
        $("#modalDelete .modal-title").text(`Confirme para ${String(rotuloRemover).toLowerCase()}`);
        $("#btnRemover").text(rotuloRemover);
    }

    // Grid com as colunas do usuário; recriada quando ele muda as colunas
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem(colunasEscolhidas(colunasGrid)));
        tabela.on("select deselect draw", atualizarBotaoRemover);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: def.tela, estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $(".filtro-rapido").on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto").val("");
        $(".filtro-rapido").each(function () { $(this).val(String($(this).data("padrao"))); });
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    let painel = null;
    if (def.previa) {
        // Cursos: o clique na linha abre a prévia; duplo clique, Enter ou "Abrir cadastro" abre o registro
        painel = criarPainelDetalhe({
            chave: def.tela,
            carregar: def.previa.carregar,
            desenhar: (d) => ({
                ...def.previa.desenhar(d),
                rodape: def.rodapePrevia ? def.rodapePrevia(d, menuDe(d))
                    : rodapePrevia({ abrir: rotaVer(d.codigo), editar: linkPermitido(rotaEditar(d.codigo), "alterar"), menu: menuDe(d) }),
            }),
        });
        ligarPreviaGrid({
            painel, container: "#grid-lista", grid: "#datatable-cadastro-pedagogia", tabela: () => tabela,
            // Reposições: o registro abre numa janela da própria listagem (def.abrir)
            abrir: (codigo) => (def.abrir ? def.abrir(codigo, registros.get(String(codigo)), recarregarGrid) : (location.href = rotaVer(codigo))),
        });
    } else {
        // Clique na linha abre o registro; caixa de seleção e botões mantêm o próprio comportamento
        $("#grid-lista").on("click", "#datatable-cadastro-pedagogia tbody tr", function (e) {
            if ($(e.target).closest("td.dt-checkboxes-cell, a, button, input, .dtr-control").length) return;
            const dados = tabela.row(this).data();
            if (dados) location.href = rotaVer(dados[0]);
        });
    }
    $("#grid-lista").on("change", "#datatable-cadastro-pedagogia input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    // Menu Mais ações da linha e da prévia (sem a permissão do item, o clique mostra o aviso: itensMenu)
    $(document).on("click", "[data-acao-cadastro]", function (e) {
        e.preventDefault();
        const r = registros.get(String($(this).data("codigo")));
        if (r && def.acao) def.acao($(this).data("acao-cadastro"), r, { recarregar: recarregarGrid });
    });

    // Detalhe da remoção na confirmação (Avaliações: quantas notas saem junto)
    $("#modalDelete").on("show.bs.modal", () => {
        const texto = def.textoRemocao ? def.textoRemocao(tabela.column(0).checkboxes.selected().toArray().map((id) => registros.get(String(id))).filter(Boolean)) : "";
        $("#remover_detalhe").text(texto).toggleClass("d-none", !texto);
    });

    // Remoção dos selecionados: tudo ou nada (a API responde 409 com os que estão em uso)
    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray();
        if (!ids.length) return;
        const resultado = await api_requisicao("DELETE", `${def.api}/${ids.join(",")}`);
        if (!resultado.ok) {
            avisarErroApi(resultado, `Não foi possível ${String(rotuloRemover).toLowerCase()}`);
            return;
        }
        toastr["success"](resultado.mensagem || "Registro(s) removido(s).", "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    // Exporta todos os registros com os filtros e a ordem atuais (planilha/CSV com as colunas da grid)
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [0, "asc"];
        const filtros = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "", direcao });
        abrirExportacao({ url: `${rota}/exportar/${formato}?${params}`, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    // Botões próprios da tela (Pautas: relatórios do cabeçalho com os filtros atuais; Reposições: Nova reposição)
    if (def.aoIniciar) def.aoIniciar({ lerFiltros, tabela: () => tabela, painel, recarregar: recarregarGrid });

    $("#filtro_texto").trigger("focus");
});
