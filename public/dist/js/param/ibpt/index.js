import { api_get } from "../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas, formatarValor, prioridadeColuna } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { escapar, base } from "../../helpers/acoes_registro.js";
import { carregarSituacao, abrirImportacoes } from "./utils/situacao.js";
import { abrirImportacao } from "./utils/importar.js";

/*
 * Parâmetros > Tabela IBPT (SAX desktop: _Shared/uImportacaoPlanilhaIBPT.pas): consulta dos percentuais por NCM, NBS e
 * serviço, situação da vigência e importação do arquivo.
 */

const TELA = "ibpt";
const CHAVE_FILTROS = "ibpt_filtros";
const CHAVE_AVANCADO = "ibpt_filtro_avancado";
const TIPOS = { 0: "NCM", 1: "NBS", 2: "Serviço" };
const MASCARAS = { 0: [/^(\d{4})(\d{2})(\d{2})$/, "$1.$2.$3"], 1: [/^(\d)(\d{4})(\d{2})(\d{2})$/, "$1.$2.$3.$4"], 2: [/^(\d{2})(\d{2})$/, "$1.$2"] };
const MAXIMO_PDF = 2000;

const ler = (chave) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } };
const guardar = (chave, valor) => { try { sessionStorage.setItem(chave, JSON.stringify(valor)); } catch (e) { /* armazenamento indisponível */ } };
const codigo = (r) => (MASCARAS[r.tipo] ? String(r.codigo).replace(...MASCARAS[r.tipo]) : String(r.codigo));

const DESENHOS = {
    codigo: (r) => `<div class="grid-titulo grid-numero">${escapar(codigo(r))}</div>${Number(r.ex) ? `<div class="grid-subtitulo">EX ${escapar(r.ex)}</div>` : ""}`,
    tipo_item: (r) => escapar(TIPOS[r.tipo] || ""),
    aliquota: (r, c) => `<span class="grid-numero">${(Number(r[c.dado]) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%</span>`,
};
// A descrição quebra em qualquer ponto: sem isso ela some da grid no celular
const desenhar = (r, c) => {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r, c);
    const valor = formatarValor(c, r[c.dado]);
    return c.coluna === "descricao" ? `<span class="text-break">${valor}</span>` : valor;
};
const DIREITA = new Set(["aliquota", "numero"]);
const PRIORIDADE = { codigo: 1, descricao: 2, nacional: 3 };

$(async () => {
    let tabela = null;
    let ordenacao = {};
    const rapidos = () => ({ texto: $("#filtro_texto").val().trim(), tipo: $("#filtro_tipo").val() || "" });
    const semVazios = (valores) => Object.fromEntries(Object.entries(valores).filter(([, v]) => v !== ""));
    const aplicar = (f) => {
        $("#filtro_texto").val(f.texto || "");
        $("#filtro_tipo").val(f.tipo || "").trigger("change.segmentos");
    };
    const recarregar = () => {
        guardar(CHAVE_FILTROS, rapidos());
        guardar(CHAVE_AVANCADO, filtroAvancado.estado());
        if (tabela) tabela.ajax.reload();
    };

    const filtroAvancado = criarFiltroAvancado({
        tela: TELA, catalogo: "/ibpt/filtros", nomeSingular: "item", nomePlural: "itens",
        painel: "#painel_filtro_avancado", botao: "#btnFiltroAvancado", menuSalvos: "#menu_filtros_salvos", etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/ibpt/", { ...semVazios(rapidos()), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const lerFiltros = () => {
        const definicao = filtroAvancado.definicao();
        return semVazios({ ...rapidos(), avancado: definicao ? JSON.stringify(definicao) : "" });
    };
    const descricaoDosFiltros = () => {
        const f = rapidos();
        return [f.tipo ? TIPOS[f.tipo] : "", f.texto ? `"${f.texto}"` : "", filtroAvancado.definicao() ? `Filtro avançado: ${filtroAvancado.descricao()}` : ""].filter(Boolean);
    };

    aplicar(ler(CHAVE_FILTROS) || {});
    carregarSituacao();
    iniciarHistorico({ tabela: "ibpt", registroId: 1 });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(ler(CHAVE_AVANCADO)), carregarColunasGrid(TELA)]);

    function montarGrid() {
        if (tabela) tabela.destroy();
        const colunas = colunasEscolhidas(colunasGrid);
        ordenacao = Object.fromEntries(colunas.map((c, i) => [i + 1, c.ordem]).filter(([, ordem]) => ordem));
        $("#grid-ibpt").html(`
            <table id="datatable-ibpt" class="table grid-padrao">
                <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}</tr></thead>
                <tbody></tbody>
            </table>`);
        tabela = $("#datatable-ibpt").DataTable({
            responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false,
            pageLength: 25,
            lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
            order: [], // NCM, NBS e serviços, pelo código
            language: { ...IDIOMA_DATATABLE, emptyTable: "Nenhum item com os filtros escolhidos." },
            sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
            columnDefs: [
                { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 4 },
                ...colunas.map((c, i) => ({
                    targets: i + 1, orderable: !!c.ordem, responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                    className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : c.tipo === "codigo" ? "text-nowrap" : c.coluna === "descricao" ? "grid-quebra" : "",
                })),
            ],
            select: { style: "multi", selector: "td:first-child" },
            ajax: (pedido, callback) => {
                const [ordem] = pedido.order || [];
                const params = { offset: pedido.start, limit: pedido.length, colunas: colunas.map((c) => c.coluna).join(","), ...lerFiltros() };
                if (ordem && ordenacao[ordem.column]) params.ordem = JSON.stringify([{ campo: ordenacao[ordem.column], ordem: ordem.dir }]);
                api_get("/ibpt/", params)
                    .then((r) => {
                        if (!r || !Array.isArray(r.data)) throw new Error(String(r));
                        const total = Number(r.total) || 0;
                        callback({
                            draw: pedido.draw, recordsTotal: total, recordsFiltered: total,
                            data: r.data.map((o) => [o.id, ...colunas.map((c) => desenhar(o, c))]),
                        });
                    })
                    .catch((erro) => {
                        console.error("Tabela IBPT:", erro);
                        callback({ draw: pedido.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                        toastr["error"]("Não foi possível carregar a tabela. Tente novamente.");
                    });
            },
        });
        tabela.on("draw", () => {
            const total = tabela.page.info().recordsDisplay;
            $("#resumo_filtros").text([`${total.toLocaleString("pt-BR")} ${total === 1 ? "item" : "itens"}`, ...descricaoDosFiltros()].join(" · "));
        });
    }
    montarGrid();

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_tipo").on("change", recarregar);
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));
    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicar({});
        recarregar();
        $("#filtro_texto").trigger("focus");
    });
    $("#btnImportacoes").on("click", abrirImportacoes);
    $("#btnImportar").on("click", () => abrirImportacao({
        aoImportar: () => {
            tabela.column(0).checkboxes.deselectAll(); // os itens foram trocados
            tabela.ajax.reload();
            carregarSituacao();
        },
    }));

    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const total = tabela.page.info().recordsDisplay;
        if (formato === "pdf" && total > MAXIMO_PDF) {
            Swal.fire({ icon: "info", title: "Relatório grande para PDF", text: `São ${total.toLocaleString("pt-BR")} itens. O PDF aceita até ${MAXIMO_PDF.toLocaleString("pt-BR")}: refine a busca ou exporte em XLSX ou CSV.`, confirmButtonColor: "#758da6" });
            return;
        }
        const [coluna, direcao] = tabela.order()[0] || [];
        const params = new URLSearchParams({ ...lerFiltros(), colunas: colunasGrid.atuais.join(","), filtros_texto: descricaoDosFiltros().join(" · ") || "Todos os itens" });
        if (ordenacao[coluna]) { params.set("ordem", ordenacao[coluna]); params.set("direcao", direcao); }
        abrirExportacao({ url: `${base()}/param/ibpt/exportar/${formato}?${params}`, formato, tabela, titulo: "Tabela IBPT" });
    });
});
