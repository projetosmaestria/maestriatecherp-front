import { criarListagem } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { criarPainelDetalhe } from "../../helpers/painel_detalhe.js";
import { carregarResumo, desenharResumo } from "./utils/detalhe.js";
import { ligarAcoesCliente } from "./utils/acoes.js";

const CHAVE_FILTROS = "clientes_filtros";
const CHAVE_AVANCADO = "clientes_filtro_avancado";
let filtroAvancado = null;
const SELECTS = ["#filtro_tipo", "#filtro_estado", "#filtro_vendedor_id", "#filtro_rede_grupo_id"];

// Filtros rápidos da barra (sem o avançado)
function lerFiltrosRapidos() {
    return {
        texto: $("#filtro_texto").val().trim(),
        tipo: $("#filtro_tipo").val(),
        estado: $("#filtro_estado").val(),
        vendedor_id: $("#filtro_vendedor_id").val() || "",
        rede_grupo_id: $("#filtro_rede_grupo_id").val() || "",
        ativo: $("#filtro_ativo").val(),
    };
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
        $("#filtro_tipo").val(salvos.tipo || "");
        $("#filtro_estado").val(salvos.estado || "");
        if (!$("#filtro_vendedor_id").prop("disabled")) $("#filtro_vendedor_id").val(salvos.vendedor_id || "");
        $("#filtro_rede_grupo_id").val(salvos.rede_grupo_id || "");
        $("#filtro_ativo").val(salvos.ativo ?? "S");
        // Opção que não existe mais na lista volta para "Todos"
        SELECTS.forEach((s) => { if ($(s).val() === null) $(s).val(""); });
    } catch (e) { /* armazenamento indisponível */ }
}

function textoSelecionado(seletor) {
    return $(seletor).val() ? $(`${seletor} option:selected`).text() : "";
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.ativo === "S") partes.push("ativos");
    if (f.ativo === "N") partes.push("inativos");
    if (f.tipo) partes.push(f.tipo === "F" ? "pessoas físicas" : "pessoas jurídicas");
    if (f.estado) partes.push(f.estado);
    if (f.vendedor_id) partes.push(`vendedor ${textoSelecionado("#filtro_vendedor_id")}`);
    if ($("#filtro_vendedor_id").prop("disabled")) partes.push("minha carteira");
    if (f.rede_grupo_id) partes.push(`rede ${textoSelecionado("#filtro_rede_grupo_id")}`);
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "cliente" : "clientes";
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
}

async function carregarListasDosFiltros() {
    const [vendedores, redes] = await Promise.all([
        $("#filtro_vendedor_id").prop("disabled") ? null : api_get("/colaborador/", { ativo: "S", limit: -1, ordem: JSON.stringify([{ campo: "nome", ordem: "asc" }]) }).catch(() => null),
        api_get("/rede_grupo/", { limit: -1, ordem: JSON.stringify([{ campo: "nome", ordem: "asc" }]) }).catch(() => null),
    ]);
    (vendedores && Array.isArray(vendedores.data) ? vendedores.data : [])
        .forEach((v) => $("#filtro_vendedor_id").append(new Option(v.apelido || v.nome, v.codigo)));
    (redes && Array.isArray(redes.data) ? redes.data : [])
        .forEach((r) => $("#filtro_rede_grupo_id").append(new Option(r.nome, r.codigo)));
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload();
    };

    // Filtro avançado: condições com qualquer campo do cliente (inclusive fora da grid), salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: "clientes",
        catalogo: "/cliente/filtros",
        nomeSingular: "cliente",
        nomePlural: "clientes",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/cliente/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, , colunasGrid] = await Promise.all([carregarListasDosFiltros(), filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid("clientes")]);
    restaurarFiltros();

    const atualizarBotaoRemover = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(
            `<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionados"}`
        );
    };

    // Grid com as colunas escolhidas pelo usuário; recriada quando ele muda as colunas
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarBotaoRemover);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "clientes", estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $([...SELECTS, "#filtro_ativo"].join(", ")).on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto").val("");
        $(SELECTS.join(", ")).val("");
        $("#filtro_ativo").val("S");
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Prévia do cliente: o clique na linha abre o painel lateral; duplo clique ou Enter abre o cadastro
    const abrirCadastro = (codigo) => { location.href = (window.base_url || "") + "/general/clients/view/" + codigo; };
    const destacar = (codigo) => {
        $("#datatable-clientes-lista tbody tr").removeClass("linha-ativa");
        if (codigo === null) return;
        tabela.rows({ page: "current" }).every(function () {
            if (String(this.data()[0]) === String(codigo)) $(this.node()).addClass("linha-ativa");
        });
    };
    const painel = criarPainelDetalhe({ chave: "clientes", carregar: carregarResumo, desenhar: desenharResumo, aoFechar: () => destacar(null) });
    const mostrar = (codigo) => { destacar(codigo); painel.abrir(codigo); };
    // Menu "Mais ações" (linha e prévia); depois de liberar crédito a prévia é atualizada
    ligarAcoesCliente({ aoAlterar: (codigo) => { if (String(painel.atual()) === String(codigo)) painel.abrir(codigo); } });
    const linhaDoEvento = (e, el) => ($(e.target).closest("td.dt-checkboxes-cell, a, button, input, .dtr-control").length ? null : tabela.row(el).data());

    $("#datatable-list-clients").on("click", "#datatable-clientes-lista tbody tr", function (e) {
        const dados = linhaDoEvento(e, this);
        if (!dados) return;
        mostrar(dados[0]);
        // Foco no painel: as setas passam a percorrer os registros (o campo de busca fica com o foco ao abrir a tela)
        painel.elemento[0].focus({ preventScroll: true });
    });
    $("#datatable-list-clients").on("dblclick", "#datatable-clientes-lista tbody tr", function (e) {
        const dados = linhaDoEvento(e, this);
        if (dados) abrirCadastro(dados[0]);
    });
    // A cada desenho da grid (página, filtro, colunas) a linha da prévia volta a ficar em destaque
    $("#datatable-list-clients").on("draw.dt", "#datatable-clientes-lista", () => destacar(painel.atual()));

    // Teclado com a prévia aberta: ↑/↓ percorre os registros (troca de página nas pontas), Enter abre, Esc fecha
    let irPara = null;
    $(document).on("keydown", (e) => {
        if (!painel.aberto() || $(e.target).closest(".modal, .swal2-container, .select2-container").length) return;
        if (e.key === "Escape") return painel.fechar();
        if ($(e.target).closest("input, textarea, select").length) return;
        if (e.key === "Enter") return abrirCadastro(painel.atual());
        if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
        e.preventDefault();
        const codigos = tabela.rows({ page: "current" }).data().toArray().map((d) => String(d[0]));
        const i = codigos.indexOf(String(painel.atual()));
        const proximo = e.key === "ArrowDown" ? i + 1 : i - 1;
        if (proximo >= 0 && proximo < codigos.length) return mostrar(codigos[proximo]);
        const info = tabela.page.info();
        if (e.key === "ArrowDown" && info.page < info.pages - 1) { irPara = "primeiro"; tabela.page("next").draw("page"); }
        if (e.key === "ArrowUp" && info.page > 0) { irPara = "ultimo"; tabela.page("previous").draw("page"); }
    });
    $("#datatable-list-clients").on("draw.dt", "#datatable-clientes-lista", () => {
        if (!irPara) return;
        const codigos = tabela.rows({ page: "current" }).data().toArray().map((d) => String(d[0]));
        if (codigos.length) mostrar(irPara === "primeiro" ? codigos[0] : codigos[codigos.length - 1]);
        irPara = null;
    });
    // Ao voltar para a tela, a prévia reabre no último cliente visto
    if (painel.salvo()) mostrar(painel.salvo());

    $("#datatable-list-clients").on("change", "#datatable-clientes-lista input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray();
        if (!ids.length) return;

        const resultado = await api_requisicao("DELETE", "/cliente/" + ids.join(","));
        if (!resultado.ok) {
            avisarErroApi(resultado, "Não foi possível remover");
            return;
        }
        toastr["success"](ids.length === 1 ? "Cliente removido." : "Clientes removidos.", "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    // Relatório personalizado (Imprimir do desktop): leva a busca e os filtros atuais da grid para a tela do relatório
    $("#btn_relatorio_personalizado").on("click", function () {
        const filtros = lerFiltros();
        const partes = [];
        if (filtros.texto) partes.push(`busca "${filtros.texto}"`);
        if (filtros.ativo) partes.push(filtros.ativo === "S" ? "ativos" : "inativos");
        if (filtros.tipo) partes.push(filtros.tipo === "F" ? "pessoas físicas" : "pessoas jurídicas");
        if (filtros.estado) partes.push(filtros.estado);
        if (filtros.vendedor_id) partes.push(`vendedor ${textoSelecionado("#filtro_vendedor_id")}`);
        if (filtros.rede_grupo_id) partes.push(`rede ${textoSelecionado("#filtro_rede_grupo_id")}`);
        if (filtros.avancado) partes.push(filtroAvancado.descricao());
        try {
            // "ativo" da grid vira o filtro Ativo do relatório; os demais seguem como filtros da listagem
            const { ativo, ...daListagem } = filtros;
            const enviados = Object.fromEntries(Object.entries(daListagem).filter(([, v]) => v));
            if (Object.keys(enviados).length) sessionStorage.setItem("clientes_relatorio_listagem", JSON.stringify({ filtros: enviados, descricao: partes.join(" · ") }));
            else sessionStorage.removeItem("clientes_relatorio_listagem");
            const salvos = JSON.parse(sessionStorage.getItem("clientes_relatorio_filtros") || "{}");
            salvos.ativo = ativo || "";
            sessionStorage.setItem("clientes_relatorio_filtros", JSON.stringify(salvos));
        } catch (e) { /* armazenamento indisponível */ }
    });

    // Exporta todos os clientes com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const filtros = lerFiltros();
        // Planilha e CSV saem com as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({
            ...filtros,
            ...extras,
            vendedor: textoSelecionado("#filtro_vendedor_id"),
            rede: textoSelecionado("#filtro_rede_grupo_id"),
            ordem: ordenacao[coluna] || "codigo",
            direcao,
        });
        const url = `${window.base_url || ""}/general/clients/exportar/${formato}?${params}`;

        if (formato === "pdf") {
            window.open(url, "_blank");
        } else {
            toastr["info"]("Gerando o arquivo. O download começa em instantes.");
            location.href = url;
        }
    });

    $("#filtro_texto").trigger("focus");
});
