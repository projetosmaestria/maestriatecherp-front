import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../helpers/permissao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas, formatarValor, prioridadeColuna } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";

/*
 * Listagem dos cadastros do módulo Editora (Tipos de periódico, Periodicidades e Periódicos), no padrão das telas:
 * busca e filtros rápidos com debounce (guardados no sessionStorage), filtro avançado com filtros salvos, colunas
 * escolhidas pelo usuário, seleção múltipla com "Excluir selecionados" (tudo ou nada; a API responde 409 com o que
 * usa cada registro), exportação XLSX/CSV/PDF de todos os registros filtrados e, quando a tela tem, a prévia do
 * registro no painel lateral (clique abre a prévia; duplo clique, Enter ou "Abrir" abre o registro).
 *
 * iniciarListagemEditora({
 *   tela: "editora_periodicos",            // grid_preferencia e filtros salvos
 *   rota: "periodicals",                   // general/<rota>
 *   endpoint: "/editora/periodico",        // API
 *   singular, plural, feminino,            // textos ("periódico", "periódicos", false)
 *   filtrosRapidos: () => ({ situacao }),  // filtros da barra além do texto (opcional)
 *   restaurarRapidos: (salvos) => {},      // devolve os filtros da barra salvos (opcional)
 *   limparRapidos: () => {},               // volta os filtros da barra ao padrão (opcional)
 *   desenhos: { tipo: (r) => html },       // tipos próprios da tela nas colunas
 *   prioridade: { nome: 1 },               // colunas que somem por último no celular
 *   ordemPadrao: "nome",
 *   criarPrevia: () => painel,             // opcional: painel de prévia (criarPainelDetalhe)
 *   avisoExcluir: "texto",                 // explicação no Swal de exclusão
 * })
 */

export function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const DIREITA = new Set(["moeda", "quantidade", "numero"]);

/** Registros da página atual da grid (para a prévia e a mensagem de exclusão). */
export const registros = new Map();

export function iniciarListagemEditora(cfg) {
    const base = () => window.base_url || "";
    const CHAVE_FILTROS = `${cfg.tela}_filtros`;
    const CHAVE_AVANCADO = `${cfg.tela}_filtro_avancado`;
    const idGrid = `datatable-${cfg.rota}-lista`;
    let filtroAvancado = null;

    const lerFiltrosRapidos = () => ({ texto: $("#filtro_texto").val().trim(), ...(cfg.filtrosRapidos ? cfg.filtrosRapidos() : {}) });
    const lerFiltros = () => {
        const f = lerFiltrosRapidos();
        const avancado = filtroAvancado && filtroAvancado.definicao();
        if (avancado) f.avancado = JSON.stringify(avancado);
        return f;
    };
    const lerSalvo = (chave) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } };
    const guardarFiltros = () => {
        try {
            sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
            sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
        } catch (e) { /* armazenamento indisponível */ }
    };
    const mostrarResumo = (total) => {
        const f = lerFiltros();
        const partes = [];
        if (f.texto) partes.push(`"${f.texto}"`);
        if (f.avancado) partes.push("filtro avançado");
        const nome = total === 1 ? cfg.singular : cfg.plural;
        $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${nome}${partes.length ? ` · ${partes.join(" · ")}` : ""}`);
    };

    function colunaAcoes(r) {
        const editar = `<a ${linkPermitido(`${base()}/general/${cfg.rota}/edit/${r.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
        return `<div class="btn-group"><a href="${base()}/general/${cfg.rota}/view/${r.codigo}" class="btn btn-sm btn-light border">Ver</a>${editar}</div>`;
    }

    function desenharCelula(c, r) {
        if (cfg.desenhos && cfg.desenhos[c.tipo]) return cfg.desenhos[c.tipo](r, c);
        if (c.tipo === "situacao") {
            return r[c.dado] === "N" ? '<span class="badge badge-secondary">Inativo</span>' : '<span class="badge badge-success">Ativo</span>';
        }
        if (c.coluna === "codigo") return `<span class="grid-numero">${escapar(r.codigo)}</span>`;
        return formatarValor(c, r[c.dado]);
    }

    function criarGrid(colunas) {
        $("#grid-lista").html(`
            <table id="${idGrid}" class="table grid-padrao">
                <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
                <tbody></tbody>
            </table>`);
        const ordenacao = {};
        colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
        const inicial = colunas.findIndex((c) => c.ordem === cfg.ordemPadrao) + 1 || 1;
        const tabela = $(`#${idGrid}`).DataTable({
            responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false,
            pageLength: 25, lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
            order: [[inicial, "asc"]],
            language: IDIOMA_DATATABLE,
            sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
            columnDefs: [
                { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
                ...colunas.map((c, i) => ({
                    targets: i + 1, orderable: !!c.ordem, responsivePriority: prioridadeColuna(cfg.prioridade || {}, c, i),
                    className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : c.tipo === "data" ? "text-nowrap" : "",
                })),
                { targets: colunas.length + 1, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
            ],
            select: { style: "multi", selector: "td:first-child" },
            ajax: (data, callback) => {
                const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "asc" };
                api_get(`${cfg.endpoint}/`, {
                    offset: data.start, limit: data.length,
                    ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || cfg.ordemPadrao, ordem: ordem.dir }]),
                    colunas: colunas.map((c) => c.coluna).join(","),
                    ...lerFiltros(),
                }).then((resposta) => {
                    const lista = resposta && Array.isArray(resposta.data) ? resposta.data : [];
                    const total = resposta && resposta.total ? parseInt(resposta.total, 10) : 0;
                    registros.clear();
                    lista.forEach((r) => registros.set(String(r.codigo), r));
                    callback({
                        draw: data.draw, recordsTotal: total, recordsFiltered: total,
                        data: lista.map((r) => [r.codigo, ...colunas.map((c) => desenharCelula(c, r)), colunaAcoes(r)]),
                    });
                    mostrarResumo(total);
                }).catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"](`Não foi possível carregar ${cfg.feminino ? "as" : "os"} ${cfg.plural}. Tente novamente.`);
                });
            },
        });
        return { tabela, ordenacao };
    }

    async function excluir(ids) {
        const r = registros.get(String(ids[0])) || {};
        const descricao = ids.length === 1
            ? `${cfg.feminino ? "a" : "o"} ${cfg.singular} ${ids[0]}${r.nome ? ` - "${r.nome}"` : ""}`
            : `${cfg.feminino ? "as" : "os"} ${ids.length} ${cfg.plural} selecionad${cfg.feminino ? "a" : "o"}s`;
        const ok = await Swal.fire({
            icon: "warning", title: `Excluir ${cfg.plural}`,
            html: `Excluir definitivamente ${escapar(descricao)}?<p class="small text-muted mt-2 mb-0">${escapar(cfg.avisoExcluir || "")}</p>`,
            showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
        });
        if (!ok.isConfirmed) return false;
        const resultado = await api_requisicao("DELETE", `${cfg.endpoint}/${ids.join(",")}`);
        if (!resultado.ok) {
            // Em uso (409) com vários registros: lista cada um com o que o usa, para o usuário desmarcar esses
            const erros = resultado.status === 409 && resultado.dados && Array.isArray(resultado.dados.erros) ? resultado.dados.erros : [];
            if (erros.length > 1) {
                await Swal.fire({
                    icon: "warning", title: "Não foi possível excluir",
                    html: `${escapar(resultado.mensagem || "")}<ul class="text-left small mt-2 mb-0">${erros.map((e) => `<li>${escapar(e)}</li>`).join("")}</ul>
                        <p class="small text-muted mt-2 mb-0">Desmarque ${cfg.feminino ? "as" : "os"} que estão em uso e exclua ${cfg.feminino ? "as" : "os"} demais.</p>`,
                });
                return false;
            }
            avisarErroApi(resultado, "Não foi possível excluir");
            return false;
        }
        toastr["success"](resultado.dados.message, "Sucesso");
        return true;
    }

    $(async function () {
        const salvos = lerSalvo(CHAVE_FILTROS) || {};
        $("#filtro_texto").val(salvos.texto || "");
        if (cfg.restaurarRapidos) cfg.restaurarRapidos(salvos);

        let tabela = null;
        let ordenacao = {};
        const recarregar = () => { guardarFiltros(); if (tabela) tabela.ajax.reload(); };

        filtroAvancado = criarFiltroAvancado({
            tela: cfg.tela, catalogo: `${cfg.endpoint}/filtros`, nomeSingular: cfg.singular, nomePlural: cfg.plural,
            painel: "#painel_filtro_avancado", botao: "#btnFiltroAvancado", menuSalvos: "#menu_filtros_salvos", etiquetas: "#etiquetas_filtro_avancado",
            contar: (definicao) => api_get(`${cfg.endpoint}/`, { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
                .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
            aoAplicar: recarregar,
        });
        const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid(cfg.tela)]);

        const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray() : []);
        const $excluir = $("#btnExcluirSelecionados");
        const atualizarSelecionados = () => {
            const n = selecionados().length;
            if (!$excluir.is("[data-sem-permissao]")) $excluir.prop("disabled", n === 0);
            $excluir.find("span").text(n ? `Excluir (${n})` : "Excluir selecionados");
        };
        const montarGrid = () => {
            if (tabela) tabela.destroy();
            ({ tabela, ordenacao } = criarGrid(colunasEscolhidas(colunasGrid)));
            tabela.on("select deselect draw", atualizarSelecionados);
        };
        montarGrid();
        $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: cfg.tela, estado: colunasGrid, aoAplicar: montarGrid }));
        $("#grid-lista").on("change", `#${idGrid} input[type=checkbox]`, () => setTimeout(atualizarSelecionados));

        const abrir = (codigo) => { location.href = `${base()}/general/${cfg.rota}/view/${codigo}`; };
        let previa = null;
        if (cfg.criarPrevia) {
            previa = cfg.criarPrevia();
            ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: `#${idGrid}`, tabela: () => tabela, abrir });
        } else {
            // Sem prévia: o clique na linha abre o registro (a caixa de seleção e os botões mantêm o próprio comportamento)
            $("#grid-lista").on("click", `#${idGrid} tbody tr`, function (e) {
                if ($(e.target).closest("td.dt-checkboxes-cell, a, button, input, .dtr-control").length) return;
                const dados = tabela.row(this).data();
                if (dados) abrir(dados[0]);
            });
        }

        let temporizador = null;
        $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 350); });
        $("#filtros").on("change", "select", recarregar);
        $("#btnLimparFiltros").on("click", () => {
            filtroAvancado.limpar();
            $("#filtro_texto").val("");
            if (cfg.limparRapidos) cfg.limparRapidos();
            recarregar();
            $("#filtro_texto").trigger("focus");
        });
        $excluir.on("click", async () => {
            const ids = selecionados();
            if (!ids.length) return;
            if (await excluir(ids)) {
                if (previa) previa.fechar();
                tabela.column(0).checkboxes.deselectAll();
                tabela.ajax.reload(null, false);
            }
        });
        $(".btn-exportar").on("click", function (e) {
            e.preventDefault();
            const formato = $(this).data("formato");
            const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
            const f = lerFiltros();
            const extras = { colunas: colunasGrid.atuais.join(",") };
            if (f.avancado) extras.avancado_texto = filtroAvancado.descricao();
            const params = new URLSearchParams({ ...f, ...extras, ordem: ordenacao[coluna] || cfg.ordemPadrao, direcao });
            abrirExportacao({ url: `${base()}/general/${cfg.rota}/exportar/${formato}?${params}`, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
        });
        $("#filtro_texto").trigger("focus");
    });
}
