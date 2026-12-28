import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas, formatarValor, prioridadeColuna } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { escapar, base, dataBr, janela, listaPaginada } from "../../helpers/acoes_registro.js";

/*
 * Parâmetros > Assistentes conectados: os assistentes de IA (Claude, ChatGPT) que consultam o Maestria ERP, o que cada um
 * consultou e o cancelamento. A API devolve só os do usuário ou, com a 1073.03, os de todos.
 */

const TELA = "assistentes";
const CHAVE_FILTROS = "assistentes_filtros";
const CHAVE_AVANCADO = "assistentes_filtro_avancado";
const SITUACOES = { ATIVA: ["Ativa", "success"], VENCIDA: ["Vencida", "warning"], CANCELADA: ["Cancelada", "secondary"] };
const RESULTADOS = { SUCESSO: "success", RECUSADA: "warning", ERRO: "danger" };
const MAXIMO_PDF = 2000;

const ler = (chave) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } };
const guardar = (chave, valor) => { try { sessionStorage.setItem(chave, JSON.stringify(valor)); } catch (e) { /* armazenamento indisponível */ } };
const vazio = '<span class="grid-subtitulo">—</span>';

const DESENHOS = {
    colaborador: (r) => `<div class="grid-titulo">${escapar(r.colaborador)}</div>`,
    assistente: (r) => escapar(r.assistente_nome),
    situacao: (r) => `<span class="badge badge-${(SITUACOES[r.situacao] || [])[1] || "secondary"}">${escapar(r.situacao_nome)}</span>`,
    motivo: (r) => (r.motivo_nome ? escapar(r.motivo_nome) : vazio),
    data_hora: (r, c) => (r[c.dado] ? `<span class="text-nowrap">${dataBr(r[c.dado])}</span>` : vazio),
};
const desenhar = (r, c) => (DESENHOS[c.tipo] ? DESENHOS[c.tipo](r, c) : formatarValor(c, r[c.dado]));
const PRIORIDADE = { colaborador: 1, situacao: 2, assistente: 3 };

function abrirConsultas(r) {
    listaPaginada({
        titulo: `Consultas do ${escapar(r.assistente_nome)}`, subtitulo: `${escapar(r.colaborador)} · últimos 180 dias. O conteúdo das respostas não fica guardado.`,
        url: `/assistentes/${r.id}/consultas`, vazio: "Nenhuma consulta feita nos últimos 180 dias.",
        cabecalho: [["Data"], ["Consulta"], ["Resultado"], ["Registros", true]],
        desenhar: (c) => `<tr>
            <td class="text-nowrap">${dataBr(c.data_hora)}</td>
            <td class="grid-quebra"><div>${escapar(c.ferramenta)}</div><div class="grid-subtitulo text-break">${escapar(c.filtros)}</div></td>
            <td><span class="badge badge-${RESULTADOS[c.resultado] || "secondary"}">${escapar(c.resultado_nome)}</span></td>
            <td class="text-right grid-numero">${c.registros ?? "—"}</td>
        </tr>`,
    });
}

async function comoConectar() {
    const r = await api_requisicao("GET", "/assistentes/filtros");
    if (!r.ok) return void avisarErroApi(r, "Não foi possível abrir");
    const { endereco } = r.dados;
    if (!endereco) return void Swal.fire({ icon: "info", title: "Ainda não disponível", text: "Os assistentes de IA não estão disponíveis neste servidor. Fale com o suporte.", confirmButtonColor: "#06afa8" });
    const $m = janela("Como conectar um assistente", "Claude ou ChatGPT", "modal-lg");
    $m.find(".modal-body").html(`
        <ol class="pl-3 mb-3">
            <li class="mb-2">No Claude ou no ChatGPT, abra as configurações e procure os <strong>conectores</strong> (ou aplicativos).</li>
            <li class="mb-2">Adicione um conector personalizado com o endereço abaixo.
                <div class="input-group mt-1"><input type="text" class="form-control" id="endereco_mcp" readonly aria-label="Endereço do Maestria ERP para o assistente">
                <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="copiar_mcp"><i class="far fa-copy mr-1"></i>Copiar</button></div></div></li>
            <li class="mb-2">O assistente abre a tela de autorização do Maestria ERP: entre com o seu usuário, confira os dados e escolha <strong>Autorizar</strong>.</li>
        </ol>
        <div class="alert alert-light border mb-0">É preciso ter a permissão "Conectar assistente" (1073.01) e a empresa com "Permitir assistentes de IA" ligado em Empresas &gt; Parâmetros da empresa &gt; Regras das telas &gt; Assistentes de IA.
            O resultado das consultas é enviado ao provedor do assistente e segue as regras da sua conta nele.</div>`);
    $m.find("#endereco_mcp").val(endereco);
    $m.find("#copiar_mcp").on("click", async () => {
        try { await navigator.clipboard.writeText(endereco); toastr["success"]("Endereço copiado."); } catch (e) { $m.find("#endereco_mcp").trigger("focus").trigger("select"); }
    });
}

$(async () => {
    let tabela = null;
    let ordenacao = {};
    let linhas = new Map();
    const rapidos = () => ({ texto: $("#filtro_texto").val().trim(), situacao: $("#filtro_situacao").val() || "" });
    const semVazios = (valores) => Object.fromEntries(Object.entries(valores).filter(([, v]) => v !== ""));
    const aplicar = (f) => {
        $("#filtro_texto").val(f.texto || "");
        $("#filtro_situacao").val(f.situacao ?? "ATIVA").trigger("change.segmentos");
    };
    const recarregar = () => {
        guardar(CHAVE_FILTROS, rapidos());
        guardar(CHAVE_AVANCADO, filtroAvancado.estado());
        if (tabela) tabela.ajax.reload();
    };

    const filtroAvancado = criarFiltroAvancado({
        tela: TELA, catalogo: "/assistentes/filtros", nomeSingular: "conexão", nomePlural: "conexões",
        painel: "#painel_filtro_avancado", botao: "#btnFiltroAvancado", menuSalvos: "#menu_filtros_salvos", etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/assistentes/", { ...semVazios(rapidos()), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const lerFiltros = () => {
        const definicao = filtroAvancado.definicao();
        return semVazios({ ...rapidos(), avancado: definicao ? JSON.stringify(definicao) : "" });
    };
    const descricaoDosFiltros = () => {
        const f = rapidos();
        return [f.situacao ? `Situação: ${SITUACOES[f.situacao][0]}` : "", f.texto ? `"${f.texto}"` : "", filtroAvancado.definicao() ? `Filtro avançado: ${filtroAvancado.descricao()}` : ""].filter(Boolean);
    };

    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray().map(Number) : []);
    const mostrarSelecao = () => {
        const n = selecionados().length;
        $("#btnCancelar").prop("disabled", !n).find("span").text(n > 1 ? `Cancelar conexões (${n})` : "Cancelar conexão");
    };

    async function cancelar(ids) {
        const uma = ids.length === 1;
        const { isConfirmed } = await Swal.fire({
            icon: "warning", title: uma ? "Cancelar a conexão?" : `Cancelar ${ids.length} conexões?`,
            text: `${uma ? "O assistente para" : "Os assistentes param"} de consultar o Maestria ERP na hora. Para voltar, é preciso conectar e autorizar de novo.`,
            showCancelButton: true, confirmButtonText: uma ? "Cancelar conexão" : "Cancelar conexões", cancelButtonText: "Voltar", confirmButtonColor: "#c0392b",
        });
        if (!isConfirmed) return;
        const r = await api_requisicao("POST", "/assistentes/cancelar", { ids });
        if (!r.ok) return void avisarErroApi(r, "Não foi possível cancelar");
        toastr[r.dados.canceladas.length ? "success" : "info"](r.mensagem);
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    }

    aplicar(ler(CHAVE_FILTROS) || {});
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(ler(CHAVE_AVANCADO)), carregarColunasGrid(TELA)]);

    function montarGrid() {
        if (tabela) tabela.destroy();
        const colunas = colunasEscolhidas(colunasGrid);
        ordenacao = Object.fromEntries(colunas.map((c, i) => [i + 1, c.ordem]).filter(([, ordem]) => ordem));
        $("#grid-assistentes").html(`
            <table id="datatable-assistentes" class="table grid-padrao">
                <thead><tr><th></th>${colunas.map((c) => `<th>${escapar(c.rotulo)}</th>`).join("")}<th class="text-right">Ações</th></tr></thead>
                <tbody></tbody>
            </table>`);
        const acoes = (r) => `<div class="text-nowrap text-right">
            <button type="button" class="btn btn-sm btn-light border btn-consultas" data-id="${r.id}"><i class="fas fa-list mr-1"></i>Consultas</button>
            ${r.situacao === "ATIVA" ? `<button type="button" class="btn btn-sm btn-light border text-danger btn-cancelar" data-id="${r.id}" title="Cancelar conexão" aria-label="Cancelar conexão"><i class="fas fa-unlink"></i></button>` : ""}</div>`;
        tabela = $("#datatable-assistentes").DataTable({
            responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false,
            pageLength: 25,
            lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
            order: [], // as ativas primeiro, das mais novas para as mais antigas
            language: { ...IDIOMA_DATATABLE, emptyTable: "Nenhum assistente com os filtros escolhidos." },
            sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
            columnDefs: [
                { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 4 },
                ...colunas.map((c, i) => ({ targets: i + 1, orderable: !!c.ordem, responsivePriority: prioridadeColuna(PRIORIDADE, c, i), className: c.tipo === "colaborador" ? "grid-quebra" : "" })),
                { targets: colunas.length + 1, orderable: false, responsivePriority: 5 },
            ],
            select: { style: "multi", selector: "td:first-child" },
            ajax: (pedido, callback) => {
                const [ordem] = pedido.order || [];
                const params = { offset: pedido.start, limit: pedido.length, colunas: colunas.map((c) => c.coluna).join(","), ...lerFiltros() };
                if (ordem && ordenacao[ordem.column]) params.ordem = JSON.stringify([{ campo: ordenacao[ordem.column], ordem: ordem.dir }]);
                api_requisicao("GET", `/assistentes/?${new URLSearchParams(params)}`, null, { silencioso: true }).then((r) => {
                    const dados = r.ok && Array.isArray(r.dados.data) ? r.dados : { total: 0, data: [] };
                    linhas = new Map(dados.data.map((o) => [Number(o.id), o]));
                    callback({ draw: pedido.draw, recordsTotal: Number(dados.total), recordsFiltered: Number(dados.total), data: dados.data.map((o) => [o.id, ...colunas.map((c) => desenhar(o, c)), acoes(o)]) });
                    if (!r.ok) toastr["error"](r.status === 409 ? r.mensagem : "Não foi possível carregar os assistentes. Tente novamente.");
                });
            },
        });
        tabela.on("draw", () => {
            const total = tabela.page.info().recordsDisplay;
            $("#resumo_filtros").text([`${total.toLocaleString("pt-BR")} ${total === 1 ? "conexão" : "conexões"}`, ...descricaoDosFiltros()].join(" · "));
            mostrarSelecao();
        });
    }
    montarGrid();

    $("#grid-assistentes")
        .on("change click", "input[type=checkbox]", () => setTimeout(mostrarSelecao))
        .on("click", ".btn-consultas", function () { abrirConsultas(linhas.get(Number(this.dataset.id))); })
        .on("click", ".btn-cancelar", function () { cancelar([Number(this.dataset.id)]); })
        .on("click", "tbody tr", function (e) {
            if ($(e.target).closest("td:first-child, button, a, .child").length) return;
            const linha = tabela.row(this).data();
            if (linha) abrirConsultas(linhas.get(Number(linha[0])));
        });
    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_situacao").on("change", recarregar);
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));
    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicar({});
        recarregar();
        $("#filtro_texto").trigger("focus");
    });
    $("#btnCancelar").on("click", () => cancelar(selecionados()));
    $("#btnComoConectar").on("click", comoConectar);

    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const total = tabela.page.info().recordsDisplay;
        if (formato === "pdf" && total > MAXIMO_PDF) {
            Swal.fire({ icon: "info", title: "Relatório grande para PDF", text: `São ${total.toLocaleString("pt-BR")} conexões. O PDF aceita até ${MAXIMO_PDF.toLocaleString("pt-BR")}: refine a busca ou exporte em XLSX ou CSV.`, confirmButtonColor: "#06afa8" });
            return;
        }
        const [coluna, direcao] = tabela.order()[0] || [];
        const params = new URLSearchParams({ ...lerFiltros(), colunas: colunasGrid.atuais.join(","), filtros_texto: descricaoDosFiltros().join(" · ") || "Todas as conexões" });
        if (ordenacao[coluna]) { params.set("ordem", ordenacao[coluna]); params.set("direcao", direcao); }
        abrirExportacao({ url: `${base()}/param/assistentes/exportar/${formato}?${params}`, formato, tabela, titulo: "Assistentes conectados" });
    });
});
