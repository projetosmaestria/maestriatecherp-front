import { criarListagem } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { carregarResumo, desenharResumo, ligarPrevia } from "./utils/detalhe.js";
import { ligarAcoesLead, atribuir, definirOpcoes } from "./utils/acoes.js";
import { rota, codigoFase, nomeOpcao, codigoOpcao } from "./utils/comum.js";

/*
 * CRM e BI > Leads (191 - CRM Lista de Leads do desktop): listagem no padrão das telas, com filtros na barra (busca,
 * probabilidade, convertidos, evento, mídia, estratégia, fase, situação, vendedor/operador/captador com "todos" ou
 * "qualquer um", período, vencidos, possíveis duplicados e sem tarefas), filtro avançado, colunas escolhidas pelo
 * usuário, seleção múltipla (remover e atribuir vendedor ou operador/captador em lote), prévia com as fases, Mais ações
 * e exportação. Decisões: ../api/docs/crm/01_leads_levantamento.md.
 */

const CHAVE_FILTROS = "crm_leads_filtros";
const CHAVE_AVANCADO = "crm_leads_filtro_avancado";
const SELECTS = ["probabilidade", "convertido", "evento", "midia", "estrategia", "fase", "situacao", "vendedor", "operador", "captador", "responsaveis_modo", "data_campo", "vencidos", "duplicado", "sem_tarefas"];
const PADRAO = { responsaveis_modo: "todos", data_campo: "cadastro" };
const PESSOAS = ["vendedor", "operador", "captador"];
let filtroAvancado = null;
let opcoes = { estrategias: [], eventos: [], situacoes: [] };

// Filtros rápidos da barra (sem o avançado)
function lerFiltrosRapidos() {
    const f = { texto: $("#filtro_texto").val().trim() };
    SELECTS.forEach((c) => { f[c] = $("#filtro_" + c).val() || ""; });
    f.data_de = $("#filtro_data_de").val();
    f.data_ate = $("#filtro_data_ate").val();
    if (!f.data_de && !f.data_ate) delete f.data_campo;
    if (!PESSOAS.some((p) => f[p])) delete f.responsaveis_modo;
    return f;
}

function lerFiltros() {
    const filtros = Object.fromEntries(Object.entries(lerFiltrosRapidos()).filter(([, v]) => v !== ""));
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

function guardarFiltros() {
    try {
        const f = lerFiltrosRapidos();
        f.data_campo = $("#filtro_data_campo").val();
        f.responsaveis_modo = $("#filtro_responsaveis_modo").val();
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(f));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerAvancadoSalvo() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_AVANCADO) || "null"); } catch (e) { return null; }
}

/** Fases do filtro: as da estratégia escolhida (em ordem) ou todas as fases (sem repetir o nome). */
function preencherFases(valor = "") {
    const e = opcoes.estrategias.find((x) => String(codigoOpcao(x)) === String($("#filtro_estrategia").val()));
    const lista = e
        ? (e.fases || []).map((f) => ({ valor: codigoFase(f), texto: f.descricao }))
        : opcoes.estrategias.flatMap((x) => (x.fases || []).map((f) => ({ valor: codigoFase(f), texto: `${f.descricao} (${nomeOpcao(x)})` })));
    const $f = $("#filtro_fase").empty().append(new Option("Todas", ""));
    lista.forEach((f) => $f.append(new Option(f.texto, f.valor)));
    $f.val(lista.some((f) => String(f.valor) === String(valor)) ? String(valor) : "");
}

/** Mídias do filtro: as dos eventos (cada evento tem uma mídia). */
function midiasDosEventos(eventos) {
    const mapa = new Map();
    eventos.forEach((e) => {
        const codigo = e.midia_id ?? (e.midia && typeof e.midia === "object" ? e.midia.codigo ?? e.midia.id : e.midia);
        const nome = e.midia_nome ?? (e.midia && typeof e.midia === "object" ? e.midia.descricao ?? e.midia.nome : "");
        if (Number(codigo) && !mapa.has(Number(codigo))) mapa.set(Number(codigo), String(nome || `Mídia ${codigo}`).trim());
    });
    return [...mapa.entries()].map(([codigo, nome]) => ({ codigo, nome })).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

function restaurarFiltros() {
    let salvos = null;
    try { salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { /* armazenamento indisponível */ }
    const f = { ...PADRAO, ...(salvos || {}) };
    $("#filtro_texto").val(f.texto || "");
    SELECTS.filter((c) => c !== "fase").forEach((c) => $("#filtro_" + c).val(f[c] !== undefined ? String(f[c]) : ""));
    if (!$("#filtro_data_campo").val()) $("#filtro_data_campo").val("cadastro");
    if (!$("#filtro_responsaveis_modo").val()) $("#filtro_responsaveis_modo").val("todos");
    preencherFases(f.fase || "");
    $("#filtro_data_de").val(f.data_de || "");
    $("#filtro_data_ate").val(f.data_ate || "");
}

const textoSelecionado = (c) => ($("#filtro_" + c).val() ? $(`#filtro_${c} option:selected`).text() : "");

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    ["evento", "midia", "estrategia", "fase", "situacao", "probabilidade"].forEach((c) => { if (f[c]) partes.push(textoSelecionado(c)); });
    const pessoas = PESSOAS.filter((p) => f[p]).map((p) => `${p} ${textoSelecionado(p)}`);
    if (pessoas.length) partes.push(pessoas.join(f.responsaveis_modo === "qualquer" ? " ou " : " e "));
    if (f.data_de || f.data_ate) {
        const br = (d) => d.split("-").reverse().join("/");
        partes.push(`${textoSelecionado("data_campo").toLowerCase()} ${f.data_de ? `de ${br(f.data_de)} ` : ""}${f.data_ate ? `até ${br(f.data_ate)}` : ""}`.trim());
    }
    if (f.convertido) partes.push(f.convertido === "S" ? "convertidos" : "não convertidos");
    if (f.vencidos) partes.push(f.vencidos === "S" ? "vencidos" : "em dia");
    if (f.duplicado) partes.push(f.duplicado === "S" ? "possíveis duplicados" : "sem duplicidade");
    if (f.sem_tarefas) partes.push("sem tarefas abertas");
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} lead${total === 1 ? "" : "s"}${partes.length ? ` · ${partes.join(" · ")}` : ""}`);
}

/** Colaboradores dos filtros: os da API do lead ou, sem eles, o cadastro de colaboradores ativos. */
async function carregarColaboradores(listas) {
    if (listas && Array.isArray(listas.colaboradores)) return listas.colaboradores.map((c) => ({ valor: codigoOpcao(c), texto: c.texto ?? c.nome }));
    const r = await api_get("/colaborador/", { ativo: "S", limit: 1000, offset: 0, ordem: JSON.stringify([{ campo: "nome", ordem: "asc" }]) }).catch(() => null);
    return (r && Array.isArray(r.data) ? r.data : []).map((c) => ({ valor: c.codigo, texto: String(c.nome || c.apelido || c.codigo).trim() }));
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload();
    };

    // Filtro avançado: condições com qualquer campo do lead (inclusive fora da grid), salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: "crm_leads",
        catalogo: "/crm_lead/filtros",
        nomeSingular: "lead",
        nomePlural: "leads",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/crm_lead/", { ...lerFiltros(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [listas, , colunasGrid] = await Promise.all([
        api_get("/crm_lead/opcoes", {}).catch(() => null),
        filtroAvancado.restaurar(lerAvancadoSalvo()),
        carregarColunasGrid("crm_leads"),
    ]);
    if (listas) {
        opcoes = { estrategias: [], eventos: [], situacoes: [], ...listas };
        definirOpcoes(opcoes);
        opcoes.estrategias.forEach((e) => $("#filtro_estrategia").append(new Option(nomeOpcao(e), codigoOpcao(e))));
        opcoes.eventos.forEach((e) => $("#filtro_evento").append(new Option(nomeOpcao(e), codigoOpcao(e))));
        midiasDosEventos(opcoes.eventos).forEach((m) => $("#filtro_midia").append(new Option(m.nome, m.codigo)));
        opcoes.situacoes.forEach((s) => $("#filtro_situacao").append(new Option(nomeOpcao(s), codigoOpcao(s))));
    } else {
        toastr["warning"]("Não foi possível carregar as listas dos filtros. Recarregue a página.");
    }
    const colaboradores = await carregarColaboradores(listas);
    PESSOAS.forEach((p) => colaboradores.forEach((c) => $("#filtro_" + p).append(new Option(c.texto, c.valor))));
    restaurarFiltros();

    // Botões que agem sobre os selecionados mostram a quantidade
    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray().map(String) : []);
    const atualizarBotoes = () => {
        const qtd = selecionados().length;
        $("#btnAbrirRemover").prop("disabled", qtd === 0).find("span").text(qtd ? `Remover (${qtd})` : "Remover selecionados");
        $("#btnAtribuirVendedor").prop("disabled", qtd === 0).find("span").text(qtd ? `Atribuir vendedor (${qtd})` : "Atribuir vendedor");
        $("#btnAtribuirOperador").prop("disabled", qtd === 0).find("span").text(qtd ? `Atribuir operador/captador (${qtd})` : "Atribuir operador/captador");
    };

    // Grid com as colunas escolhidas pelo usuário; recriada quando ele muda as colunas
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarBotoes);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "crm_leads", estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_estrategia").on("change", () => preencherFases($("#filtro_fase").val()));
    $("#filtro_probabilidade, #filtro_convertido, #filtro_evento, #filtro_midia, #filtro_estrategia, #filtro_fase, #filtro_situacao, #filtro_vendedor, #filtro_operador, #filtro_captador, #filtro_vencidos, #filtro_duplicado, #filtro_sem_tarefas, #filtro_data_de, #filtro_data_ate").on("change", recarregar);
    $("#filtro_data_campo").on("change", () => {
        if ($("#filtro_data_de").val() || $("#filtro_data_ate").val()) recarregar();
        else guardarFiltros();
    });
    $("#filtro_responsaveis_modo").on("change", () => {
        if (PESSOAS.filter((p) => $("#filtro_" + p).val()).length > 1) recarregar();
        else guardarFiltros();
    });

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto, #filtro_data_de, #filtro_data_ate").val("");
        SELECTS.forEach((c) => $("#filtro_" + c).val(PADRAO[c] || ""));
        preencherFases("");
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Prévia: o clique na linha abre o painel lateral; duplo clique ou Enter abre o lead
    const painel = criarPainelDetalhe({ chave: "crm_leads", carregar: carregarResumo, desenhar: desenharResumo });
    ligarPrevia(painel);
    ligarAcoesLead({
        // Depois de mudar a fase, incluir nota, atribuir, agendar retorno ou converter: atualiza a grid e a prévia aberta
        aoAtualizar: (codigo) => {
            if (tabela) tabela.ajax.reload(null, false);
            if (painel.aberto() && (codigo === null || painel.atual() === String(codigo))) painel.abrir(painel.atual());
        },
    });
    ligarPreviaGrid({
        painel, container: "#datatable-list-leads", grid: "#datatable-leads-lista", tabela: () => tabela,
        abrir: (codigo) => { location.href = rota(`/view/${codigo}`); },
    });

    $("#datatable-list-leads").on("change", "#datatable-leads-lista input[type=checkbox]", () => setTimeout(atualizarBotoes));

    // Atribuições em lote (191.13): tudo ou nada na API
    const depoisDeAtribuir = () => {
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
        if (painel.aberto()) painel.abrir(painel.atual());
    };
    $("#btnAtribuirVendedor").on("click", () => { const ids = selecionados(); if (ids.length) atribuir({ ids, tipo: "vendedor", depois: depoisDeAtribuir }); });
    $("#btnAtribuirOperador").on("click", () => { const ids = selecionados(); if (ids.length) atribuir({ ids, tipo: "operador_captador", depois: depoisDeAtribuir }); });

    $("#btnRemover").on("click", async () => {
        const ids = selecionados().join(",");
        if (!ids) return;

        // A API devolve o motivo (403 com o caminho da permissão, 409 com os vínculos); com algum em uso, nenhum sai
        let resultado = await api_requisicao("DELETE", "/crm_lead/" + ids);
        // Com tarefas ligadas, a API pede a confirmação com a quantidade: elas saem junto
        if (resultado.status === 409 && resultado.dados && resultado.dados.codigo === "confirmar_tarefas") {
            const confirma = await Swal.fire({
                icon: "warning", title: "Excluir também as tarefas?", text: resultado.mensagem,
                showCancelButton: true, confirmButtonText: "Excluir tudo", cancelButtonText: "Cancelar", confirmButtonColor: "#d33",
            });
            if (!confirma.isConfirmed) return;
            resultado = await api_requisicao("DELETE", `/crm_lead/${ids}?tarefas=1`);
        }
        if (!resultado.ok) {
            avisarErroApi(resultado, "Não foi possível remover");
            return;
        }
        toastr["success"](resultado.mensagem || "Lead(s) removido(s).", "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        if (painel.aberto() && ids.split(",").includes(painel.atual())) painel.fechar();
        tabela.ajax.reload(null, false);
    });

    // Exporta todos os leads com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [0, "desc"];
        const filtros = lerFiltros();
        // Planilha e CSV saem com as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório
        const extras = { colunas: colunasGrid.atuais.join(",") };
        ["evento", "midia", "estrategia", "fase", "situacao", ...PESSOAS].forEach((c) => { if (filtros[c]) extras[c + "_texto"] = textoSelecionado(c); });
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "codigo", direcao });
        abrirExportacao({ url: `${rota("/exportar/" + formato)}?${params}`, formato, tabela, titulo: "Leads" });
    });

    // Relatório de leads (Relatório de Leads do desktop): filtros e ordem atuais + tipo, itens a exibir e agrupamento
    $("#btnRelatorioLeads").on("click", async (e) => {
        e.preventDefault();
        let salvo = {};
        try { salvo = JSON.parse(localStorage.getItem("crm_relatorio_leads") || "{}"); } catch (er) { /* sem armazenamento */ }
        const marcado = (c) => (salvo[c] ? "checked" : "");
        const grupos = { "": "Sem agrupar", situacao: "Situação", evento: "Evento", estrategia: "Estratégia", captador: "Captador", operador: "Operador", vendedor: "Vendedor" };
        const blocos = { notas: "Notas", historico: "Histórico de situação", tarefas: "Tarefas", compromissos: "Compromissos", indicacoes: "Indicações" };
        const simples = salvo.tipo === "simples";
        const escolha = await Swal.fire({
            title: "Relatório de leads",
            html: `<div class="text-left">
                <p class="text-muted small mb-2">Sai com os filtros e a ordem atuais da listagem (até 3.000 leads).</p>
                <label class="d-block mb-1 font-weight-bold">Tipo</label>
                <div class="custom-control custom-radio custom-control-inline"><input type="radio" name="rel_tipo" class="custom-control-input" id="rel_tipo_d" value="detalhado" ${simples ? "" : "checked"}><label class="custom-control-label" for="rel_tipo_d">Detalhado</label></div>
                <div class="custom-control custom-radio custom-control-inline mb-2"><input type="radio" name="rel_tipo" class="custom-control-input" id="rel_tipo_s" value="simples" ${simples ? "checked" : ""}><label class="custom-control-label" for="rel_tipo_s">Simples (só a lista)</label></div>
                <div id="rel_blocos" class="mb-3" ${simples ? 'style="display:none"' : ""}>
                    <label class="d-block mb-1 font-weight-bold">Exibir</label>
                    ${Object.entries(blocos).map(([c, t]) => `<div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="rel_${c}" ${marcado(c)}><label class="custom-control-label" for="rel_${c}">${t}</label></div>`).join("")}
                </div>
                <label class="d-block mb-1 font-weight-bold" for="rel_agrupar">Agrupar por</label>
                <select id="rel_agrupar" class="form-control">${Object.entries(grupos).map(([v, t]) => `<option value="${v}" ${(salvo.agrupar || "") === v ? "selected" : ""}>${t}</option>`).join("")}</select>
            </div>`,
            showCancelButton: true,
            confirmButtonText: "Gerar PDF",
            cancelButtonText: "Cancelar",
            focusConfirm: false,
            didOpen: () => $("input[name=rel_tipo]").on("change", () => $("#rel_blocos").toggle($("#rel_tipo_d").is(":checked"))),
            preConfirm: () => ({
                tipo: $("#rel_tipo_s").is(":checked") ? "simples" : "detalhado",
                ...Object.fromEntries(Object.keys(blocos).map((c) => [c, $("#rel_" + c).is(":checked")])),
                agrupar: $("#rel_agrupar").val() || "",
            }),
        });
        if (!escolha.isConfirmed) return;
        try { localStorage.setItem("crm_relatorio_leads", JSON.stringify(escolha.value)); } catch (er) { /* sem armazenamento */ }

        const [coluna, direcao] = tabela.order()[0] || [0, "desc"];
        const filtros = lerFiltros();
        const extras = {};
        ["evento", "midia", "estrategia", "fase", "situacao", ...PESSOAS].forEach((c) => { if (filtros[c]) extras[c + "_texto"] = textoSelecionado(c); });
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const o = escolha.value;
        const params = new URLSearchParams({
            ...filtros, ...extras, ordem: ordenacao[coluna] || "codigo", direcao, tipo: o.tipo, agrupar: o.agrupar,
            ...Object.fromEntries(Object.keys(blocos).map((c) => [c, o[c] ? "1" : "0"])),
        });

        Swal.fire({ title: "Gerando o relatório…", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
        try {
            const resposta = await fetch(`${rota("/relatorio")}?${params}`, { credentials: "same-origin" });
            const tipo = resposta.headers.get("Content-Type") || "";
            if (!resposta.ok || !tipo.includes("pdf")) {
                const texto = await resposta.text();
                // Sem a permissão o servidor volta para a listagem (HTML): mostra o aviso padrão
                if (resposta.ok || resposta.redirected) { location.reload(); return; }
                Swal.fire({ icon: "warning", title: "Não foi possível gerar o relatório", text: texto.slice(0, 500) });
                return;
            }
            const arquivo = URL.createObjectURL(await resposta.blob());
            const link = Object.assign(document.createElement("a"), { href: arquivo, download: "relatorio-leads.pdf" });
            document.body.appendChild(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(arquivo), 60000);
            Swal.close();
        } catch (erro) {
            Swal.fire({ icon: "error", title: "Não foi possível gerar o relatório", text: "Verifique a conexão e tente novamente." });
        }
    });

    $("#filtro_texto").trigger("focus");
});
