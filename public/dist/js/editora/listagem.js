import { api_get } from "../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../helpers/datatable_idioma.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas, formatarValor, prioridadeColuna } from "../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../helpers/filtro_avancado.js";
import { abrirExportacao } from "../helpers/exportacao.js";
import { ligarPreviaGrid } from "../helpers/painel_detalhe.js";
import { escapar, base, dataBr, botaoMaisAcoes } from "../helpers/acoes_registro.js";

/*
 * Listagem comum da Editora (view editora/lista): busca, filtros da tela, período, filtro avançado, colunas, menu de
 * ações, prévia e exportação.
 *
 *   const lista = await iniciarListagem({
 *     tela: "editora_contratos",      // colunas da grid e filtros salvos
 *     rota: "/editora/contratos",     // API: GET <rota> e GET <rota>/filtros
 *     pagina: "contracts",            // editora/<pagina>/exportar
 *     nomes: { um: "contrato", varios: "contratos", titulo: "Contratos" },
 *     filtros: ["situacao", ...],     // campos #filtro_<campo> da tela (os de busca usam também #filtro_<campo>_texto)
 *     neutros: ["data_tipo"],         // filtros que só valem junto de outro: não aparecem no resumo
 *     preencher: (opcoes) => {},      // enche os selects com as listas do filtro avançado
 *     desenhos: { tipo: (registro, coluna) => html }, direita: [tipos], prioridades: { coluna: 1 },
 *     menu: (registro) => html,       // itens do "Mais ações"
 *     previa: { painel, abrir },      // abrir(codigo): botão Ver, duplo clique e Enter
 *     aoCarregar: (resposta) => {},   // opcional: totais
 *   });
 *   lista.recarregar(), lista.registro(codigo), lista.params() (filtros da API), lista.descricao() (filtros em texto)
 */

const ler = (chave) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } };
const guardar = (chave, valor) => { try { sessionStorage.setItem(chave, JSON.stringify(valor)); } catch (e) { /* armazenamento indisponível */ } };
const $campo = (nome) => $(`#filtro_${nome}`);
const FIXOS = ["texto", "data_inicio", "data_fim"];

/** Opções de um select a partir de [{ valor, texto }], mantendo a primeira ("Todos"). */
export function preencherSelect(seletor, opcoes) {
    $(seletor).find("option:not(:first)").remove();
    (opcoes || []).forEach((o) => $(seletor).append(new Option(o.texto, o.valor)));
}

function descreverPeriodo({ data_inicio: de, data_fim: ate }) {
    const rotulo = $("#filtro_data_tipo").length ? $("#filtro_data_tipo option:selected").text().toLowerCase() : $("label[for=filtro_data_inicio]").text().replace(/ de$/, "").toLowerCase();
    if (de && ate) return `${rotulo} de ${dataBr(de)} a ${dataBr(ate)}`;
    if (de) return `${rotulo} desde ${dataBr(de)}`;
    return ate ? `${rotulo} até ${dataBr(ate)}` : "";
}

function textoDoFiltro(nome) {
    const $c = $campo(nome);
    if ($c.is("select")) return $c.find("option:selected").text().trim();
    const rotulo = $(`label[for=filtro_${nome}], label[for=filtro_${nome}_texto]`).first().text().trim().toLowerCase();
    return `${rotulo} ${$campo(`${nome}_texto`).val() || $c.val()}`;
}

export async function iniciarListagem({ tela, rota, pagina, nomes, filtros, neutros = [], preencher, desenhos, direita = [], prioridades = {}, menu, previa, aoCarregar = () => {} }) {
    const chaveFiltros = `${tela}_filtros`;
    const chaveAvancado = `${tela}_filtro_avancado`;
    const aDireita = new Set(["numero", "moeda", ...direita]);
    const registros = new Map();
    let tabela = null;
    let ordenacao = {};
    let colunasGrid = null;

    const rapidos = () => Object.fromEntries([...FIXOS, ...filtros].map((nome) => [nome, String($campo(nome).val() ?? "").trim()]).filter(([, valor]) => valor !== ""));
    const aplicar = ({ valores = {}, textos = {} }) => [...FIXOS, ...filtros].forEach((nome) => {
        const $c = $campo(nome).val(valores[nome] || "");
        if ($c.is("select") && !$c.val()) $c.prop("selectedIndex", 0); // sem valor salvo ou opção que deixou de existir
        $campo(`${nome}_texto`).val(valores[nome] ? textos[nome] || valores[nome] : "");
        $(`#btnLimpar_${nome}`).toggleClass("d-none", !valores[nome]);
        $c.trigger("change.segmentos");
    });
    const recarregar = ({ manterPagina = false } = {}) => {
        const textos = Object.fromEntries(filtros.filter((nome) => $campo(`${nome}_texto`).length).map((nome) => [nome, $campo(`${nome}_texto`).val()]));
        guardar(chaveFiltros, { valores: rapidos(), textos });
        guardar(chaveAvancado, filtroAvancado.estado());
        if (tabela) tabela.ajax.reload(null, !manterPagina);
    };

    const filtroAvancado = criarFiltroAvancado({
        tela,
        catalogo: `${rota}/filtros`,
        nomeSingular: nomes.um,
        nomePlural: nomes.varios,
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get(rota, { ...rapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: () => recarregar(),
    });

    const params = () => {
        const definicao = filtroAvancado.definicao();
        return { ...rapidos(), ...(definicao ? { avancado: JSON.stringify(definicao) } : {}) };
    };
    const descricao = () => {
        const valores = rapidos();
        const escolhas = filtros.filter((nome) => valores[nome] && !neutros.includes(nome)).map(textoDoFiltro);
        const avancado = filtroAvancado.definicao() ? `filtro avançado: ${filtroAvancado.descricao()}` : "";
        return [...escolhas, descreverPeriodo(valores), valores.texto ? `"${valores.texto}"` : "", avancado].filter(Boolean).join(" · ");
    };
    const descrever = (total) => $("#resumo_filtros").text([`${total.toLocaleString("pt-BR")} ${total === 1 ? nomes.um : nomes.varios}`, descricao()].filter(Boolean).join(" · "));

    const celula = (coluna, registro) => (desenhos[coluna.tipo] ? desenhos[coluna.tipo](registro, coluna) : formatarValor(coluna, registro[coluna.dado]));
    const botoes = (r) => `<div class="btn-group"><button type="button" class="btn btn-sm btn-light border" data-ver="${escapar(r.codigo)}">Ver</button>${botaoMaisAcoes(menu(r))}</div>`;

    function montarGrid() {
        if (tabela) tabela.destroy();
        const colunas = colunasEscolhidas(colunasGrid);
        ordenacao = Object.fromEntries(colunas.map((c, i) => [i, c.ordem]).filter(([, ordem]) => ordem));
        const colunaCodigo = colunas.findIndex((c) => c.coluna === "codigo");
        $("#grid-lista").html(`
            <table id="datatable-editora" class="table grid-padrao">
                <thead><tr>${colunas.map((c) => `<th${aDireita.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th><span class="sr-only">Ações</span></th></tr></thead>
                <tbody></tbody>
            </table>`);
        tabela = $("#datatable-editora").DataTable({
            responsive: true,
            autoWidth: false,
            processing: true,
            serverSide: true,
            searching: false,
            pageLength: 25,
            lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
            order: colunaCodigo < 0 ? [] : [[colunaCodigo, "desc"]], // os mais recentes primeiro
            language: { ...IDIOMA_DATATABLE, emptyTable: "Nenhum registro com os filtros escolhidos.", zeroRecords: "Nenhum registro com os filtros escolhidos." },
            sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
            columnDefs: [
                ...colunas.map((c, i) => ({
                    targets: i,
                    orderable: !!c.ordem,
                    responsivePriority: prioridadeColuna(prioridades, c, i),
                    className: aDireita.has(c.tipo) ? "text-right text-nowrap" : c.tipo === "data" ? "text-nowrap" : c.fixa ? "grid-quebra" : "",
                })),
                { targets: colunas.length, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
            ],
            ajax: (pedido, callback) => {
                const [ordem] = pedido.order || [];
                const consulta = { offset: pedido.start, limit: pedido.length, colunas: colunas.map((c) => c.coluna).join(","), ...params() };
                if (ordem && ordenacao[ordem.column]) consulta.ordem = JSON.stringify([{ campo: ordenacao[ordem.column], ordem: ordem.dir }]);
                api_get(rota, consulta)
                    .then((r) => {
                        if (!r || !Array.isArray(r.data)) throw new Error(String(r));
                        const total = Number(r.total) || 0;
                        r.data.forEach((o) => registros.set(String(o.codigo), o));
                        // O código vai depois das colunas: é a chave da prévia
                        callback({ draw: pedido.draw, recordsTotal: total, recordsFiltered: total, data: r.data.map((o) => [...colunas.map((c) => celula(c, o)), botoes(o), o.codigo]) });
                        descrever(total);
                        aoCarregar(r);
                    })
                    .catch((erro) => {
                        console.error(`${nomes.titulo}:`, erro);
                        callback({ draw: pedido.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                        toastr["error"]("Não foi possível carregar a lista. Tente novamente.");
                    });
            },
        });
        window.table = tabela; // a separação de produtos recarrega a grid por esta variável
    }

    const [catalogo] = await Promise.all([
        api_get(`${rota}/filtros`, {}).catch(() => null),
        carregarColunasGrid(tela).then((c) => { colunasGrid = c; }),
        filtroAvancado.restaurar(ler(chaveAvancado)),
    ]);
    const listas = ((catalogo && catalogo.campos) || []).filter((c) => c.opcoes).map((c) => [c.campo, c.opcoes]);
    preencher(Object.fromEntries(listas));
    aplicar(ler(chaveFiltros) || {});
    montarGrid();
    ligarPreviaGrid({ ...previa, container: "#grid-lista", grid: "#datatable-editora", tabela: () => tabela, chaveLinha: (linha) => linha[linha.length - 1] });

    $("#grid-lista").on("click", "[data-ver]", function () { previa.abrir(this.dataset.ver); });
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela, estado: colunasGrid, aoAplicar: montarGrid }));
    let temporizador = null;
    const comEspera = () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 350); };
    $("#filtro_texto").on("input", comEspera);
    $(["data_inicio", "data_fim", ...filtros].map((nome) => `#filtro_${nome}`).join(", ")).on("change", () => recarregar());
    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicar({});
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    /** Abre a exportação da lista com os filtros, as colunas e a ordem da grid; `extras` vai junto na URL. */
    const exportar = (formato, extras = {}) => {
        const [coluna, direcao] = tabela.order()[0] || [];
        const consulta = new URLSearchParams({ ...params(), colunas: colunasGrid.atuais.join(","), filtros_texto: descricao(), ...extras });
        if (ordenacao[coluna]) { consulta.set("ordem", ordenacao[coluna]); consulta.set("direcao", direcao); }
        abrirExportacao({ url: `${base()}/editora/${pagina}/exportar/${formato}?${consulta}`, formato, tabela, titulo: nomes.titulo });
    };
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        exportar(this.dataset.formato);
    });

    return { recarregar, exportar, params, descricao, registro: (codigo) => registros.get(String(codigo)) || null };
}
