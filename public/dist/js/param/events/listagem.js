import { api_get } from "../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas, formatarValor, prioridadeColuna } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { escapar, base } from "../../helpers/acoes_registro.js";

/*
 * Listagem comum de Parâmetros > Eventos de impressão de usuário e Eventos de custos e preços (view param/events/lista):
 * período (abre com os eventos de hoje, como o desktop), busca, filtros da tela, filtro avançado, colunas e exportação.
 *
 *   iniciarEventos({
 *     tela: "eventos_custos",       // rota da API, colunas da grid e filtros salvos
 *     pagina: "cost_events",        // param/<pagina>
 *     filtros: ["origem", ...],     // selects #filtro_<campo> da tela
 *     preencher: (opcoes, resposta) => {},      // enche os selects (GET /<tela>/filtros)
 *     desenhos: { tipo: (registro, coluna) => html }, direita: [tipos], prioridades: { coluna: 1 },
 *     previa: { painel, abrir },    // opcional
 *   })
 */

const hoje = () => new Date().toLocaleDateString("sv-SE");
const dataBr = (iso) => String(iso).split("-").reverse().join("/");
const ehData = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v || "");
const ler = (chave) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } };
const guardar = (chave, valor) => { try { sessionStorage.setItem(chave, JSON.stringify(valor)); } catch (e) { /* armazenamento indisponível */ } };

/** "22/12/2026 08:42:10" a partir de "2026-12-22 08:42:10". */
export function dataHora(valor) {
    const [data, hora = ""] = String(valor || "").split(" ");
    return ehData(data) ? `${dataBr(data)} ${hora}`.trim() : "";
}

/** Opções de um select a partir de [{ valor, texto }], mantendo a primeira ("Todos"). */
export function preencherSelect(seletor, opcoes) {
    $(seletor).find("option:not(:first)").remove();
    (opcoes || []).forEach((o) => $(seletor).append(new Option(o.texto, o.valor)));
}

function lerFiltrosDaTela(campos) {
    const valores = { texto: $("#filtro_texto").val().trim(), data_inicio: $("#filtro_data_inicio").val(), data_fim: $("#filtro_data_fim").val() };
    campos.forEach((campo) => { valores[campo] = $(`#filtro_${campo}`).val() || ""; });
    return valores;
}

function aplicarFiltrosNaTela(campos, valores) {
    $("#filtro_texto").val(valores.texto || "");
    $("#filtro_data_inicio").val(valores.data_inicio || "");
    $("#filtro_data_fim").val(valores.data_fim || "");
    campos.forEach((campo) => {
        const $campo = $(`#filtro_${campo}`).val(valores[campo] || "");
        if ($campo.val() === null) $campo.val(""); // opção que deixou de existir
    });
}

const padrao = () => ({ data_inicio: hoje(), data_fim: hoje() });

function descreverPeriodo({ data_inicio: de, data_fim: ate }) {
    if (de && de === ate) return de === hoje() ? "de hoje" : `de ${dataBr(de)}`;
    if (de && ate) return `de ${dataBr(de)} a ${dataBr(ate)}`;
    if (de) return `desde ${dataBr(de)}`;
    return ate ? `até ${dataBr(ate)}` : "de todas as datas";
}

export async function iniciarEventos({ tela, pagina, filtros, preencher, desenhos, direita = [], prioridades = {}, previa = null }) {
    const chaveFiltros = `${tela}_filtros`;
    const chaveAvancado = `${tela}_filtro_avancado`;
    const aDireita = new Set(["numero", ...direita]);
    let tabela = null;
    let ordenacao = {};
    let colunasGrid = null;

    const rapidos = () => lerFiltrosDaTela(filtros);
    const semVazios = (valores) => Object.fromEntries(Object.entries(valores).filter(([, v]) => v !== ""));
    const recarregar = () => {
        guardar(chaveFiltros, rapidos());
        guardar(chaveAvancado, filtroAvancado.estado());
        if (tabela) tabela.ajax.reload();
    };

    const filtroAvancado = criarFiltroAvancado({
        tela,
        catalogo: `/${tela}/filtros`,
        nomeSingular: "evento",
        nomePlural: "eventos",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get(`/${tela}/`, { ...semVazios(rapidos()), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        // Filtro que já escolhe datas: o período da tela sai para não cortar o resultado
        aoAplicar: (definicao) => {
            if (JSON.stringify(definicao || {}).includes('"campo":"data"')) $("#filtro_data_inicio, #filtro_data_fim").val("");
            recarregar();
        },
    });

    const lerFiltros = () => {
        const definicao = filtroAvancado.definicao();
        return semVazios({ ...rapidos(), avancado: definicao ? JSON.stringify(definicao) : "" });
    };

    /** Filtros em texto: resumo da tela e cabeçalho dos arquivos. */
    const descricaoDosFiltros = () => {
        const valores = rapidos();
        const escolhas = filtros.filter((campo) => valores[campo]).map((campo) => $(`#filtro_${campo} option:selected`).text());
        const avancado = filtroAvancado.definicao() ? `Filtro avançado: ${filtroAvancado.descricao()}` : "";
        return [descreverPeriodo(valores), ...escolhas, valores.texto ? `"${valores.texto}"` : "", avancado].filter(Boolean);
    };

    const descrever = (total) => {
        const [periodo, ...outros] = descricaoDosFiltros();
        $("#resumo_filtros").text([`${total.toLocaleString("pt-BR")} ${total === 1 ? "evento" : "eventos"} ${periodo}`, ...outros].join(" · "));
    };

    const celula = (coluna, registro) => (desenhos[coluna.tipo] ? desenhos[coluna.tipo](registro, coluna) : formatarValor(coluna, registro[coluna.dado]));

    function montarGrid() {
        if (tabela) tabela.destroy();
        const colunas = colunasEscolhidas(colunasGrid);
        ordenacao = Object.fromEntries(colunas.map((c, i) => [i, c.ordem]).filter(([, ordem]) => ordem));
        $("#grid-lista").html(`
            <table id="datatable-eventos" class="table grid-padrao">
                <thead><tr>${colunas.map((c) => `<th${aDireita.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}</tr></thead>
                <tbody></tbody>
            </table>`);
        const colunaData = colunas.findIndex((c) => c.coluna === "data");
        tabela = $("#datatable-eventos").DataTable({
            responsive: true,
            autoWidth: false,
            processing: true,
            serverSide: true,
            searching: false,
            pageLength: 25,
            lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
            order: colunaData < 0 ? [] : [[colunaData, "desc"]], // os mais recentes primeiro
            language: { ...IDIOMA_DATATABLE, emptyTable: "Nenhum evento com os filtros escolhidos. Aumente o período para ver mais." },
            sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
            columnDefs: colunas.map((c, i) => ({
                targets: i,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(prioridades, c, i),
                className: aDireita.has(c.tipo) ? "text-right text-nowrap" : c.tipo.startsWith("data") ? "text-nowrap" : c.fixa ? "grid-quebra" : "",
            })),
            ajax: (pedido, callback) => {
                const [ordem] = pedido.order || [];
                const params = { offset: pedido.start, limit: pedido.length, colunas: colunas.map((c) => c.coluna).join(","), ...lerFiltros() };
                if (ordem && ordenacao[ordem.column]) params.ordem = JSON.stringify([{ campo: ordenacao[ordem.column], ordem: ordem.dir }]);
                api_get(`/${tela}/`, params)
                    .then((r) => {
                        if (!r || !Array.isArray(r.data)) throw new Error(String(r));
                        const total = Number(r.total) || 0;
                        // O código vai depois das colunas: é a chave da prévia
                        callback({ draw: pedido.draw, recordsTotal: total, recordsFiltered: total, data: r.data.map((o) => [...colunas.map((c) => celula(c, o)), o.codigo]) });
                        descrever(total);
                    })
                    .catch((erro) => {
                        console.error("Eventos:", erro);
                        callback({ draw: pedido.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                        toastr["error"]("Não foi possível carregar os eventos. Tente novamente.");
                    });
            },
        });
    }

    const [opcoes] = await Promise.all([
        api_get(`/${tela}/filtros`, {}).catch(() => null),
        carregarColunasGrid(tela).then((c) => { colunasGrid = c; }),
        filtroAvancado.restaurar(ler(chaveAvancado)),
    ]);
    preencher((opcoes && opcoes.opcoes) || {}, opcoes || {});
    aplicarFiltrosNaTela(filtros, ler(chaveFiltros) || padrao());
    montarGrid();
    if (previa) ligarPreviaGrid({ ...previa, container: "#grid-lista", grid: "#datatable-eventos", tabela: () => tabela, chaveLinha: (linha) => linha[linha.length - 1] });

    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela, estado: colunasGrid, aoAplicar: montarGrid }));
    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $(["data_inicio", "data_fim", ...filtros].map((campo) => `#filtro_${campo}`).join(", ")).on("change", recarregar);
    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarFiltrosNaTela(filtros, padrao());
        recarregar();
    });

    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [];
        const texto = descricaoDosFiltros().join(" · ");
        const params = new URLSearchParams({ ...lerFiltros(), colunas: colunasGrid.atuais.join(","), filtros_texto: `Eventos ${texto}` });
        if (ordenacao[coluna]) { params.set("ordem", ordenacao[coluna]); params.set("direcao", direcao); }
        abrirExportacao({ url: `${base()}/param/${pagina}/exportar/${formato}?${params}`, formato, tabela, titulo: document.querySelector(".tela-cabecalho h1").textContent.trim() });
    });
}
