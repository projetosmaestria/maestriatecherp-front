import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { consultarApi } from "../../helpers/api/consulta.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas, formatarValor, prioridadeColuna } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { escapar, dataBr, base, itensMenu, botaoMaisAcoes } from "../../helpers/acoes_registro.js";
import { criarCadastro } from "./modelos/cadastro.js";

/*
 * Configuração de Email (/gestao_vendas/modelos), como o TFRM_ConsultaConfiguracaoModelosEmail do desktop: a lista dos
 * modelos com filtros, colunas e exportação, a prévia do texto e o menu Mais ações. O cadastro fica em modelos/cadastro.js.
 */

const API = "/gestao_vendas/modelos";
const TELA = "gestao_vendas_modelos";
const CHAVE_FILTROS = "gestao_vendas_modelos_filtros";
const CHAVE_AVANCADO = "gestao_vendas_modelos_filtro_avancado";
const MAXIMO_PDF = 2000;
const DIREITA = new Set(["numero"]);
const PRIORIDADE = { descricao: 1, empresa: 4, destinatario: 5 };

const ler = (chave) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } };
const guardar = (chave, valor) => { try { sessionStorage.setItem(chave, JSON.stringify(valor)); } catch (e) { /* sem armazenamento */ } };
const semVazios = (valores) => Object.fromEntries(Object.entries(valores).filter(([, v]) => v !== "" && v !== null && v !== undefined));
const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");

$(async () => {
    const op = await consultarApi(`${API}/opcoes`);
    if (!op.ok) { avisarErroApi(op, "Configuração de Email"); return; }
    const tela = op.dados; // empresas, tags, destinatarios, formatos, pode
    let tabela = null;
    let ordenacao = {};

    // ---------------------------------------------------------------- filtros

    $("#filtro_empresa").append(tela.empresas.map((e) => `<option value="${e.codigo}">${escapar(e.texto)}</option>`).join(""));
    const rapidos = () => ({ texto: $("#filtro_texto").val().trim(), destinatario: $("#filtro_destinatario").val() || "", empresa: $("#filtro_empresa").val() || "" });
    const aplicar = (f) => {
        $("#filtro_texto").val(f.texto || "");
        $("#filtro_destinatario").val(f.destinatario || "").trigger("change.segmentos");
        $("#filtro_empresa").val(f.empresa || "");
        if ($("#filtro_empresa").val() === null) $("#filtro_empresa").val(""); // empresa que deixou de estar liberada
    };
    const recarregar = () => {
        guardar(CHAVE_FILTROS, rapidos());
        guardar(CHAVE_AVANCADO, filtroAvancado.estado());
        if (!tabela) return;
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload();
    };
    const filtroAvancado = criarFiltroAvancado({
        tela: TELA, catalogo: `${API}/filtros`, nomeSingular: "modelo", nomePlural: "modelos",
        painel: "#painel_filtro_avancado", botao: "#btnFiltroAvancado", menuSalvos: "#menu_filtros_salvos", etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => consultarApi(API, { ...rapidos(), avancado: JSON.stringify(definicao), somente_total: 1 }).then((r) => (r.ok ? Number(r.dados.total) : null)),
        aoAplicar: recarregar,
    });
    const lerFiltros = () => {
        const definicao = filtroAvancado.definicao();
        return semVazios({ ...rapidos(), avancado: definicao ? JSON.stringify(definicao) : "" });
    };
    const descricaoDosFiltros = () => {
        const f = rapidos();
        return [
            f.texto ? `"${f.texto}"` : "", f.destinatario ? tela.destinatarios[f.destinatario] : "", f.empresa ? `Empresa ${$("#filtro_empresa option:selected").text()}` : "",
            filtroAvancado.definicao() ? `Filtro avançado: ${filtroAvancado.descricao()}` : "",
        ].filter(Boolean);
    };

    // ---------------------------------------------------------------- ações do modelo

    // Só modelos de clientes entram no Enviar Email Personalizado
    const menu = (m) => itensMenu([
        ["Modelo", [["alterar", "fa-pen", "Alterar"], ["duplicar", "fa-copy", "Duplicar"],
            ["enviar", "fa-paper-plane", "Enviar e-mail com este modelo", m.destinatario === "C" ? {} : { indisponivel: "O Enviar Email Personalizado é só para clientes. Este modelo é de fornecedores." }]]],
        ["Excluir", [["excluir", "fa-trash-alt", "Excluir"]]],
    ], { atributo: "acao-modelo", codigo: m.id });

    const avisado = (acao) => {
        const aviso = avisoPermissao(acao);
        if (aviso) Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#758da6", confirmButtonText: "Entendi" });
        return Boolean(aviso);
    };

    async function excluir(ids) {
        const varios = ids.length > 1;
        const ok = await Swal.fire({
            icon: "warning", title: varios ? `Excluir ${ids.length} modelos` : "Excluir modelo",
            html: varios ? `Excluir os modelos de e-mail <b>${ids.join(", ")}</b>? A exclusão não pode ser desfeita.` : `Excluir o modelo de e-mail <b>${ids[0]}</b>? A exclusão não pode ser desfeita.`,
            showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
        });
        if (!ok.isConfirmed) return;
        const r = await api_requisicao("DELETE", `${API}/${ids.join(",")}`);
        if (!r.ok) { avisarErroApi(r, "Não foi possível excluir"); return; }
        toastr["success"](r.dados.message);
        if (previa.aberto() && ids.map(String).includes(String(previa.atual()))) previa.fechar();
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    }

    const cadastro = criarCadastro({
        api: API, tela,
        aoGravar: (m) => {
            tabela.ajax.reload(null, false);
            if (previa.aberto()) previa.abrir(m.id);
        },
    });
    const ACOES = {
        alterar: (id) => cadastro.abrir(id),
        duplicar: (id) => cadastro.duplicar(id),
        enviar: (id) => { location.href = `${base()}/general/sales_management/email?modelo=${id}`; },
        excluir: (id) => excluir([id]),
    };
    const abrirCadastro = (id) => { if (!avisado("alterar")) cadastro.abrir(Number(id)); };

    // ---------------------------------------------------------------- prévia

    const previa = criarPainelDetalhe({
        chave: TELA,
        carregar: async (id) => { const r = await consultarApi(`${API}/${id}`); if (!r.ok) throw { status: r.status, mensagem: r.mensagem }; return r.dados; },
        desenhar: (d) => ({
            titulo: escapar(d.descricao),
            subtitulo: `Modelo ${d.id} · ${escapar(tela.destinatarios[d.destinatario])} · ${escapar(tela.formatos[d.formato])}`,
            corpo: [
                bloco("Modelo", [linha("Empresa", `${d.empresa} - ${escapar(d.empresa_nome)}`), linha("Cadastro", escapar(dataBr(d.data_cadastro)))].join("")),
                bloco("Texto", `<div class="texto-modelo">${escapar(d.configuracao)}</div>${d.tags_sem_valor.length
                    ? `<div class="small text-muted mt-1">Tags que ficam como estão no envio: ${d.tags_sem_valor.map(escapar).join(", ")}.</div>` : ""}`),
            ].join(""),
            rodape: `
                <button type="button" class="btn btn-primary btn-abrir-modelo" data-codigo="${d.id}"><i class="fas fa-pen mr-1"></i>Alterar</button>
                <div class="btn-group dropup">
                    <button type="button" class="btn btn-light border dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i>Mais ações</button>
                    <div class="dropdown-menu dropdown-menu-right menu-acoes-registro">${menu(d)}</div>
                </div>`,
        }),
    });

    // ---------------------------------------------------------------- grid

    const DESENHOS = {
        empresa: (m) => `${m.empresa} - ${escapar(m.empresa_nome)}`,
        destinatario: (m) => escapar(tela.destinatarios[m.destinatario]),
        formato: (m) => escapar(tela.formatos[m.formato]),
        tags: (m) => (m.tags_sem_valor.length ? escapar(m.tags_sem_valor.join(", ")) : '<span class="grid-subtitulo">—</span>'),
    };
    const desenhar = (m, c) => {
        if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](m, c);
        if (c.coluna === "descricao") return `<span class="grid-titulo text-break">${escapar(m.descricao)}</span>`;
        if (c.coluna === "codigo") return `<span class="grid-numero">${m.id}</span>`;
        return formatarValor(c, m[c.dado]);
    };
    const selecionados = () => tabela.column(0).checkboxes.selected().toArray().map(Number);
    const atualizarBotaoRemover = () => {
        const total = selecionados().length;
        $("#btnRemover").prop("disabled", !total).html(`<i class="fas fa-trash-alt mr-1"></i> Remover${total ? ` (${total})` : ""}`);
    };

    function montarGrid() {
        if (tabela) tabela.destroy();
        const colunas = colunasEscolhidas(colunasGrid);
        ordenacao = Object.fromEntries(colunas.map((c, i) => [i + 1, c.ordem]).filter(([, ordem]) => ordem));
        $("#grid-lista").html(`<table id="datatable-modelos" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th class="text-right">Ações</th></tr></thead><tbody></tbody></table>`);
        let pedido = 0;
        tabela = $("#datatable-modelos").DataTable({
            responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, pageLength: 25,
            lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
            order: [], // pela descrição
            language: { ...IDIOMA_DATATABLE, emptyTable: "Nenhum modelo com os filtros escolhidos." },
            sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
            columnDefs: [
                { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
                ...colunas.map((c, i) => ({
                    targets: i + 1, orderable: !!c.ordem, responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                    className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : c.coluna === "descricao" ? "grid-quebra" : "",
                })),
                { targets: colunas.length + 1, orderable: false, className: "text-right text-nowrap", responsivePriority: 2 },
            ],
            select: { style: "multi", selector: "td:first-child" },
            ajax: (data, callback) => {
                const meu = ++pedido;
                const [ordem] = data.order || [];
                const params = { ...lerFiltros(), offset: data.start, limit: data.length, colunas: colunas.map((c) => c.coluna).join(",") };
                if (ordem && ordenacao[ordem.column]) params.ordem = JSON.stringify([{ campo: ordenacao[ordem.column], ordem: ordem.dir }]);
                consultarApi(API, params).then((r) => {
                    if (meu !== pedido) return;
                    if (!r.ok) {
                        callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                        $("#resumo_filtros").text("");
                        avisarErroApi(r, "Modelos de e-mail");
                        return;
                    }
                    const { total, data: modelos } = r.dados;
                    $("#resumo_filtros").text([`${total.toLocaleString("pt-BR")} modelo${total === 1 ? "" : "s"}`, ...descricaoDosFiltros()].join(" · "));
                    callback({
                        draw: data.draw, recordsTotal: total, recordsFiltered: total,
                        data: modelos.map((m) => [m.id, ...colunas.map((c) => desenhar(m, c)), `<div class="btn-group">
                            <button type="button" class="btn btn-sm btn-light border btn-ver" data-codigo="${m.id}" title="Ver a prévia"><i class="fas fa-eye mr-1"></i>Ver</button>${botaoMaisAcoes(menu(m))}</div>`]),
                    });
                });
            },
        });
        tabela.on("select deselect draw", atualizarBotaoRemover);
    }

    aplicar(ler(CHAVE_FILTROS) || {});
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(ler(CHAVE_AVANCADO)), carregarColunasGrid(TELA)]);
    montarGrid();
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-modelos", tabela: () => tabela, abrir: abrirCadastro });

    // ---------------------------------------------------------------- eventos

    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 350); });
    $("#filtro_destinatario, #filtro_empresa").on("change", recarregar);
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));
    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicar({});
        recarregar();
        $("#filtro_texto").trigger("focus");
    });
    $("#grid-lista").on("change", "input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));
    $("#grid-lista").on("click", ".btn-ver", function () { previa.abrir(this.dataset.codigo); });
    $("#btnNovo").on("click", function () { if (!$(this).is("[data-sem-permissao]")) cadastro.abrir(); });
    $("#btnRemover").on("click", () => { if (!avisado("excluir") && selecionados().length) excluir(selecionados()); });
    $(document).on("click", ".btn-abrir-modelo", function () { abrirCadastro(this.dataset.codigo); });
    $(document).on("click", "[data-acao-modelo]", function (e) {
        e.preventDefault();
        ACOES[this.dataset.acaoModelo](Number(this.dataset.codigo));
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const total = tabela.page.info().recordsDisplay;
        if (formato === "pdf" && total > MAXIMO_PDF) {
            Swal.fire({ icon: "info", title: "Relatório grande para PDF", text: `São ${total.toLocaleString("pt-BR")} modelos. O PDF aceita até ${MAXIMO_PDF.toLocaleString("pt-BR")}: refine a busca ou exporte em XLSX ou CSV.`, confirmButtonColor: "#758da6" });
            return;
        }
        const [coluna, direcao] = tabela.order()[0] || [];
        const params = new URLSearchParams({ ...lerFiltros(), colunas: colunasGrid.atuais.join(","), filtros_texto: descricaoDosFiltros().join(" · ") || "Todos os modelos" });
        if (ordenacao[coluna]) { params.set("ordem", ordenacao[coluna]); params.set("direcao", direcao); }
        abrirExportacao({ url: `${base()}/general/sales_management/modelos/exportar/${formato}?${params}`, formato, tabela, titulo: "Modelos de e-mail" });
    });

    // Aberta do Log de usuário: ?abrir=<código> mostra a prévia do modelo
    const abrir = new URLSearchParams(location.search).get("abrir") || "";
    if (/^\d+$/.test(abrir)) previa.abrir(abrir);
});
