import { criarListagem, escapar } from "./utils/listagem.js";
import { ROTULOS, montarAlteracoes, limparCampos, iniciarCampos } from "./utils/campos.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { linkPermitido } from "../../helpers/permissao.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";

/*
 * Produtos > Alteração dinâmica de produtos (TForm_AlteraGrupoProd do desktop): 1) escolher os produtos (filtros,
 * filtro avançado da tela Produtos e grid com seleção); 2) marcar o que alterar; 3) ver a prévia de → para
 * (POST /produto_alteracao/previa); 4) confirmar (POST /produto_alteracao, tudo ou nada). O menu "Gerar pendências"
 * reenvia os produtos ao MaestriaTech Marketplace ou à Precode (POST /produto_alteracao/pendencias).
 */

const CHAVE_FILTROS = "produtos_alteracao_filtros";
const CHAVE_AVANCADO = "produtos_alteracao_filtro_avancado";
const LIMITE = 1000;
const SELECTS = ["#filtro_grupo", "#filtro_subgrupo", "#filtro_marca", "#filtro_grade"];
const MANUAIS = {
    plug4_produto: { rotulo: "Produto e anúncio", integracao: "plug4market", icone: "fa-store" },
    plug4_foto: { rotulo: "Fotos", integracao: "plug4market", icone: "fa-images" },
    plug4_estoque: { rotulo: "Estoque (e kits)", integracao: "plug4market", icone: "fa-boxes" },
    precode_estoque: { rotulo: "Estoque", integracao: "precode", icone: "fa-boxes" },
};

let filtroAvancado = null;
let tabela = null;
let totalFiltrado = 0;
let previa = null;
let corpoPrevia = null;
let gridPrevia = null;
let opcoes = null;
let subgrupos = [];

/* ---------------------------------------------------------------- filtros */

function lerFiltrosRapidos() {
    return {
        texto: $("#filtro_texto").val().trim(),
        grupo: $("#filtro_grupo").val() || "",
        subgrupo: $("#filtro_subgrupo").val() || "",
        marca: $("#filtro_marca").val() ?? "",
        grade: $("#filtro_grade").val() || "",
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

const lerAvancadoSalvo = () => { try { return JSON.parse(sessionStorage.getItem(CHAVE_AVANCADO) || "null"); } catch (e) { return null; } };

function restaurarFiltros() {
    try {
        const s = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
        if (!s) return;
        $("#filtro_texto").val(s.texto || "");
        $("#filtro_grupo").val(s.grupo || "");
        desenharSubgrupos();
        $("#filtro_subgrupo").val(s.subgrupo || "");
        $("#filtro_marca").val(s.marca ?? "");
        $("#filtro_grade").val(s.grade || "");
        $("#filtro_ativo").val(s.ativo ?? "S");
        SELECTS.forEach((sel) => { if ($(sel).val() === null) $(sel).val(""); $(sel).trigger("change.select2"); });
    } catch (e) { /* armazenamento indisponível */ }
}

const textoSelecionado = (s) => ($(s).val() !== "" && $(s).val() !== null ? $(`${s} option:selected`).text() : "");

function descreverFiltros() {
    const f = lerFiltros();
    const partes = [];
    if (f.ativo === "S") partes.push("ativos");
    if (f.ativo === "N") partes.push("inativos");
    ["#filtro_grupo", "#filtro_subgrupo", "#filtro_marca"].forEach((s) => { const t = textoSelecionado(s); if (t) partes.push(t); });
    if (f.grade) partes.push(f.grade === "S" ? "com grade" : f.grade === "N" ? "sem grade" : `grade ${textoSelecionado("#filtro_grade")}`);
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push(filtroAvancado.descricao());
    return partes;
}

function mostrarResumoFiltros(total) {
    totalFiltrado = total;
    const qtd = total.toLocaleString("pt-BR");
    const partes = descreverFiltros();
    $("#resumo_filtros").text(`${qtd} ${total === 1 ? "produto" : "produtos"}${partes.length ? " · " + partes.join(" · ") : ""}`);
    $("#qtd_filtrados").text(`(${qtd})`).toggleClass("text-danger", total > LIMITE).attr("title", total > LIMITE ? `Acima do limite de ${LIMITE} por vez` : "");
}

function desenharSubgrupos() {
    const grupo = $("#filtro_grupo").val();
    const lista = subgrupos.filter((s) => !grupo || s.valor.split(":")[0] === grupo);
    $("#filtro_subgrupo").html('<option value="">Todos</option>' + lista.map((s) => `<option value="${escapar(s.valor)}">${escapar(grupo ? s.texto.split(" › ").pop() : s.texto)}</option>`).join(""));
}

async function carregarListasDosFiltros() {
    // As mesmas listas do filtro avançado da tela Produtos
    const catalogo = await api_get("/produto/cadastro/filtros").catch(() => null);
    const campo = (nome) => ((catalogo && catalogo.campos) || []).find((c) => c.campo === nome) || {};
    (campo("grupo").opcoes || []).forEach((g) => $("#filtro_grupo").append(new Option(g.texto, g.valor)));
    subgrupos = campo("subgrupo").opcoes || [];
    desenharSubgrupos();
    (campo("marca").opcoes || []).forEach((m) => $("#filtro_marca").append(new Option(m.texto, m.valor)));
    (opcoes.grades || []).forEach((g) => $("#filtro_grade").append(new Option(`${g.descricao} (${g.codigo})`, g.codigo)));
    if ($.fn.select2) SELECTS.forEach((s) => $(s).select2({ theme: "bootstrap4", width: "100%", language: "pt-BR" }));
}

/* ---------------------------------------------------------------- seleção */

const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray() : []);
const alcance = () => $("input[name=alcance]:checked").val();

function atualizarSelecao() {
    const qtd = selecionados().length;
    $("#qtd_selecionados").text(qtd ? `(${qtd.toLocaleString("pt-BR")})` : "(nenhum)").toggleClass("text-danger", qtd > LIMITE);
    invalidarPrevia();
}

/** Seleção atual e as pendências dela. */
function montarSelecao(pendentes) {
    if (alcance() === "filtrados") {
        if (!totalFiltrado) pendentes.unshift({ foco: "#filtro_texto", texto: "Nenhum produto com os filtros atuais" });
        else if (totalFiltrado > LIMITE) pendentes.unshift({ foco: "#filtro_texto", texto: `Os filtros trazem ${totalFiltrado.toLocaleString("pt-BR")} produtos; o limite é ${LIMITE.toLocaleString("pt-BR")} por vez. Refine os filtros` });
        return { filtros: lerFiltros() };
    }
    const codigos = selecionados();
    if (!codigos.length) pendentes.unshift({ foco: "#grid-produtos-alteracao", texto: "Marque os produtos na grid (caixa da primeira coluna) ou escolha \"Todos os produtos filtrados\"" });
    else if (codigos.length > LIMITE) pendentes.unshift({ foco: "#grid-produtos-alteracao", texto: `Você marcou ${codigos.length} produtos; o limite é ${LIMITE.toLocaleString("pt-BR")} por vez` });
    return { codigos };
}

function avisarPendencias(pendentes) {
    Swal.fire({
        icon: "warning", title: "Falta pouco",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
        confirmButtonColor: "#3d5170",
    }).then(() => {
        const $foco = $(pendentes[0].foco).first();
        if ($foco.length) { $foco[0].scrollIntoView({ block: "center" }); $foco.trigger("focus"); }
    });
}

/* ---------------------------------------------------------------- prévia */

function invalidarPrevia() {
    if (!previa) return;
    previa = null;
    corpoPrevia = null;
    $("#btnEfetuar").prop("disabled", true).attr("title", "Veja a prévia antes de efetuar");
    $("#previa_resumo").prepend('<div class="alert alert-warning w-100 mb-2 py-2"><i class="fas fa-exclamation-triangle mr-1"></i> A seleção ou os valores mudaram: clique em <strong>Ver prévia</strong> de novo.</div>');
}

const numero = (rotulo, valor, classe = "") => `<div class="ad-numero ${classe}"><strong>${Number(valor).toLocaleString("pt-BR")}</strong>${rotulo}</div>`;
const rotulo = (campo) => (previa && previa.rotulos && previa.rotulos[campo]) || ROTULOS[campo] || campo;

function desenharPrevia(r) {
    const novos = Object.entries(r.novos || {}).map(([campo, texto]) => `${escapar(rotulo(campo))}: <strong>${escapar(texto)}</strong>`).join(" · ");
    $("#previa_resumo").html(`
        ${numero("produtos na seleção", r.total)}
        ${numero("serão alterados", r.alterar, "border-primary")}
        ${numero("já estão com os valores novos", r.ignorados)}
        ${r.bloqueados ? numero("bloqueados", r.bloqueados, "border-danger") : ""}
        <div class="w-100 small text-muted">Alteração: ${novos}</div>`);
    const bloq = r.itens.filter((i) => i.bloqueado);
    $("#previa_bloqueados").html(bloq.length ? `
        <div class="alert alert-danger">
            <strong><i class="fas fa-lock mr-1"></i> ${bloq.length} produto(s) não podem receber esta alteração.</strong>
            <div class="small">Desmarque-os na grid ou ajuste a alteração. Enquanto estiverem na seleção, nada é gravado (é tudo ou nada).</div>
            <ul class="ad-lista small">${bloq.slice(0, 200).map((i) => `<li>${escapar(i.codigo)} - ${escapar(i.descricao)} <span class="ad-detalhe">· ${escapar(i.bloqueios.join("; "))}</span></li>`).join("")}</ul>
        </div>` : "");
    desenharGridPrevia();
    $("#previa_vazia").addClass("d-none");
    $("#previa").removeClass("d-none");
}

function desenharGridPrevia() {
    if (!previa) return;
    const campos = [...new Set(previa.itens.flatMap((i) => i.mudancas.map((m) => m.campo)))];
    const soAlterar = $("#previa_so_alterar").is(":checked");
    const itens = previa.itens.filter((i) => !soAlterar || (!i.ignorado && !i.bloqueado));
    if (gridPrevia) { gridPrevia.destroy(); gridPrevia = null; }
    $("#grid-previa").html(`
        <table id="datatable-previa" class="table grid-padrao">
            <thead><tr><th>Cód.</th><th>Produto</th>${campos.map((c) => `<th>${escapar(rotulo(c))}</th>`).join("")}<th>Resultado</th></tr></thead>
            <tbody></tbody>
        </table>`);
    const linhas = itens.map((i) => {
        const mud = Object.fromEntries(i.mudancas.map((m) => [m.campo, m]));
        const resultado = i.bloqueado ? `<span class="badge badge-danger" title="${escapar(i.bloqueios.join("; "))}">Bloqueado</span>`
            : i.ignorado ? '<span class="badge badge-light border">Já está com os valores novos</span>' : '<span class="badge badge-primary">Será alterado</span>';
        return [
            `<span class="grid-numero">${escapar(i.codigo)}</span>`,
            `<div class="grid-titulo">${escapar(i.descricao)}</div><div class="grid-subtitulo">${escapar([i.referencia, i.grupo].filter(Boolean).join(" · "))}</div>`,
            ...campos.map((c) => (mud[c]
                ? `<span class="ad-de">${escapar(mud[c].de)}</span><br><i class="fas fa-arrow-right fa-xs text-muted mr-1"></i><span class="ad-para">${escapar(mud[c].para)}</span>`
                : '<span class="grid-subtitulo">sem mudança</span>')),
            resultado,
        ];
    });
    gridPrevia = $("#datatable-previa").DataTable({
        data: linhas, responsive: true, autoWidth: false, searching: false, ordering: false, pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [{ targets: 1, responsivePriority: 1 }, { targets: -1, responsivePriority: 2 }],
    });
}

function montarCorpo() {
    const { alteracoes, pendentes } = montarAlteracoes();
    const selecao = montarSelecao(pendentes);
    return { corpo: { selecao, alteracoes }, pendentes };
}

async function verPrevia() {
    const { corpo, pendentes } = montarCorpo();
    if (pendentes.length) return avisarPendencias(pendentes);
    const $botao = $("#btnPrevia").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Montando...');
    const resultado = await api_requisicao("POST", "/produto_alteracao/previa", { ...corpo, offset: 0, limit: -1 });
    $botao.prop("disabled", false).html('<i class="fas fa-eye mr-1"></i> Ver prévia');
    if (!resultado.ok) return avisarErroApi(resultado, "Não foi possível montar a prévia");
    previa = resultado.dados;
    corpoPrevia = corpo;
    desenharPrevia(previa);
    const pode = previa.alterar > 0 && !previa.bloqueados;
    $("#btnEfetuar").prop("disabled", !pode).attr("title", previa.bloqueados ? "Há produtos bloqueados na seleção" : previa.alterar ? "" : "Nenhum produto precisa ser alterado");
    $("#previa")[0].scrollIntoView({ behavior: "smooth", block: "start" });
}

/* ---------------------------------------------------------------- efetivar */

function irParaLog() {
    try {
        const hoje = new Date();
        const dia = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}-${String(hoje.getDate()).padStart(2, "0")}`;
        sessionStorage.setItem("log_usuario_filtros", JSON.stringify({ texto: "", data_inicio: dia, data_fim: "", usuario_id: "", tabela: "cad_prod", acao: "A" }));
    } catch (e) { /* armazenamento indisponível */ }
}

const textoPendencias = (lista) => (lista || []).map((p) => `${escapar(p.api)} ${escapar(p.objeto.toLowerCase().replace(/_/g, " "))}: ${Number(p.quantidade).toLocaleString("pt-BR")}`).join("<br>");

function recomecarSelecao() {
    previa = null;
    corpoPrevia = null;
    tabela.column(0).checkboxes.deselectAll();
    tabela.ajax.reload(null, false);
    $("#previa").addClass("d-none");
    $("#previa_vazia").removeClass("d-none");
    $("#btnEfetuar").prop("disabled", true).attr("title", "Veja a prévia antes de efetuar");
    atualizarSelecao();
}

async function efetuar() {
    if (!previa || !corpoPrevia) return;
    const novos = Object.entries(previa.novos || {}).map(([campo, texto]) => `<li>${escapar(rotulo(campo))} → <strong>${escapar(texto)}</strong></li>`).join("");
    const estrutura = corpoPrevia.alteracoes.estrutura ? '<p class="small mb-2">O custo médio dos produtos é recalculado pela nova composição, com os preços das tabelas que dependem dele.</p>' : "";
    const confirmacao = await Swal.fire({
        icon: "question", title: "Efetuar a alteração?",
        html: `<p class="mb-2">Serão alterados <strong>${previa.alterar.toLocaleString("pt-BR")} produto(s)</strong>${previa.ignorados ? ` (${previa.ignorados} já estão com os valores novos e serão ignorados)` : ""}:</p>
            <ul class="text-left">${novos}</ul>${estrutura}
            <p class="small text-muted mb-0">É tudo ou nada: se algum produto não puder ser alterado, nenhum é gravado. As integrações (e-commerce e marketplaces) recebem as pendências dos produtos alterados.</p>`,
        showCancelButton: true, confirmButtonText: "Efetuar", cancelButtonText: "Revisar", confirmButtonColor: "#3d5170", focusCancel: true,
    });
    if (!confirmacao.isConfirmed) return;
    const $botao = $("#btnEfetuar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');
    const resultado = await api_requisicao("POST", "/produto_alteracao", corpoPrevia);
    $botao.html('<i class="fas fa-check mr-1"></i> Efetuar alteração');
    if (!resultado.ok) { $botao.prop("disabled", false); return avisarErroApi(resultado, "Não foi possível efetuar a alteração"); }
    const r = resultado.dados || {};
    const base = window.base_url || "";
    const custo = r.custo && r.custo.produtos ? `<p class="small mb-2">Custo médio recalculado em <strong>${r.custo.produtos}</strong> produto(s)${r.custo.compostos ? ` e em ${r.custo.compostos} que os usam na estrutura` : ""}.</p>` : "";
    const pend = r.pendencias && r.pendencias.length ? `<p class="small mb-2"><strong>Pendências de integração geradas</strong><br>${textoPendencias(r.pendencias)}</p>` : "";
    Swal.fire({
        icon: "success", title: "Alteração efetuada",
        html: `<p class="mb-2">${escapar(r.message || "")}</p>${custo}${pend}
            <p class="small mb-0">O que mudou em cada produto fica no histórico do cadastro e em
            <a ${linkPermitido(`${base}/param/user_log`, "log")} id="link_log_usuario">Parâmetros &gt; Log de usuário</a>.</p>`,
        confirmButtonColor: "#3d5170",
        didOpen: () => $("#link_log_usuario").on("click", irParaLog),
    });
    recomecarSelecao();
}

/* ---------------------------------------------------------------- pendências manuais */

function montarMenuPendencias() {
    const grupos = [["plug4market", "MaestriaTech Marketplace", opcoes.plug4market.empresas], ["precode", "Precode", opcoes.precode.empresas]].filter(([, , e]) => e.length);
    if (!grupos.length) return;
    $("#menu_pendencias").html(grupos.map(([chave, nome]) => `<h6 class="dropdown-header">${nome}</h6>${Object.entries(MANUAIS).filter(([, m]) => m.integracao === chave)
        .map(([tipo, m]) => `<a class="dropdown-item btn-pendencia" href="#" data-tipo="${tipo}"><i class="fas ${m.icone} mr-2 text-muted"></i>${m.rotulo}</a>`).join("")}`).join(""));
    $("#grupo_pendencias").removeClass("d-none");
}

async function gerarPendencias(tipo) {
    const m = MANUAIS[tipo];
    const pendentes = [];
    const selecao = montarSelecao(pendentes);
    if (pendentes.length) return avisarPendencias(pendentes);
    const empresas = m.integracao === "precode" ? opcoes.precode.empresas : opcoes.plug4market.empresas;
    const nome = m.integracao === "precode" ? "Precode" : "MaestriaTech Marketplace";
    const qtd = selecao.codigos ? selecao.codigos.length : totalFiltrado;
    const r = await Swal.fire({
        icon: "question", title: `Gerar pendências: ${nome} · ${m.rotulo.toLowerCase()}`,
        html: `<p class="mb-2">Os <strong>${qtd.toLocaleString("pt-BR")} produto(s)</strong> escolhidos serão enviados de novo para a integração, na filial:</p>
            <select id="pendencia_filial" class="form-control">${empresas.map((e) => `<option value="${e.filial}">${escapar(`${e.filial} - ${e.nome}`)}</option>`).join("")}</select>
            <p class="small text-muted mt-2 mb-0">Só entram os produtos marcados para a integração nessa filial.</p>`,
        showCancelButton: true, confirmButtonText: "Gerar", cancelButtonText: "Cancelar", confirmButtonColor: "#3d5170",
        preConfirm: () => $("#pendencia_filial").val(),
    });
    if (!r.isConfirmed) return;
    const resultado = await api_requisicao("POST", "/produto_alteracao/pendencias", { selecao, tipo, empresa: r.value });
    if (!resultado.ok) return avisarErroApi(resultado, "Não foi possível gerar as pendências");
    const d = resultado.dados || {};
    Swal.fire({ icon: d.linhas ? "success" : "info", title: d.linhas ? "Pendências geradas" : "Nenhuma pendência", html: `<p class="mb-2">${escapar(d.message)}</p>${d.linhas ? `<p class="small mb-0">${textoPendencias(d.resumo)}</p>` : ""}`, confirmButtonColor: "#3d5170" });
}

/* ---------------------------------------------------------------- tela */

$(async function () {
    const recarregar = () => { guardarFiltros(); invalidarPrevia(); if (tabela) tabela.ajax.reload(); };
    const resposta = await api_get("/produto_alteracao/opcoes").catch(() => null);
    if (!resposta || !resposta.campos) {
        avisarErroApi(resposta && resposta.message ? { status: 403, mensagem: resposta.message } : { status: 500 }, "Não foi possível abrir a alteração dinâmica");
        return;
    }
    opcoes = resposta;
    iniciarCampos(opcoes, { aoAlterar: invalidarPrevia });
    montarMenuPendencias();

    // Mesmo filtro avançado (e os mesmos filtros salvos) da tela Produtos
    filtroAvancado = criarFiltroAvancado({
        tela: "produtos", catalogo: "/produto/cadastro/filtros", nomeSingular: "produto", nomePlural: "produtos",
        painel: "#painel_filtro_avancado", botao: "#btnFiltroAvancado", menuSalvos: "#menu_filtros_salvos", etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/produto_alteracao", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, , colunasGrid] = await Promise.all([carregarListasDosFiltros(), filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid("produtos_alteracao")]);
    restaurarFiltros();

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela } = criarListagem({ getFiltros: lerFiltros, aoCarregar: mostrarResumoFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect", atualizarSelecao);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "produtos_alteracao", estado: colunasGrid, aoAplicar: montarGrid }));

    $("#grid-produtos-alteracao").on("click", "#datatable-produtos-alteracao tbody tr", function (e) {
        if ($(e.target).closest("td.dt-checkboxes-cell, a, button, input, .dtr-control").length) return;
        const linha = tabela.row(this);
        if (!linha.data()) return;
        if (linha.selected()) linha.deselect(); else linha.select();
    });
    $("#grid-produtos-alteracao").on("change", "#datatable-produtos-alteracao input[type=checkbox]", () => setTimeout(atualizarSelecao));

    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 350); });
    $("#filtro_grupo").on("change", () => { desenharSubgrupos(); $("#filtro_subgrupo").trigger("change.select2"); recarregar(); });
    $("#filtro_subgrupo, #filtro_marca, #filtro_grade, #filtro_ativo").on("change", recarregar);
    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto").val("");
        $(SELECTS.join(", ")).val("");
        desenharSubgrupos();
        SELECTS.forEach((s) => $(s).trigger("change.select2"));
        $("#filtro_ativo").val("S");
        tabela.column(0).checkboxes.deselectAll();
        recarregar();
        $("#filtro_texto").trigger("focus");
    });
    $("input[name=alcance]").on("change", invalidarPrevia);

    $("#btnPrevia").on("click", verPrevia);
    $("#previa_so_alterar").on("change", desenharGridPrevia);
    $("#btnEfetuar").on("click", efetuar);
    $("#btnRecomecar").on("click", () => {
        limparCampos();
        $("#alcance_selecionados").prop("checked", true);
        recomecarSelecao();
        window.scrollTo({ top: 0, behavior: "smooth" });
    });
    $("#menu_pendencias").on("click", ".btn-pendencia", function (e) { e.preventDefault(); gerarPendencias($(this).data("tipo")); });

    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        if (!previa || !corpoPrevia) {
            Swal.fire({ icon: "info", title: "Monte a prévia primeiro", text: "A exportação traz a prévia da alteração (produto a produto, de → para). Escolha os produtos e o que alterar e clique em \"Ver prévia\".", confirmButtonColor: "#3d5170" });
            return;
        }
        const formato = $(this).data("formato");
        const params = new URLSearchParams({
            selecao: JSON.stringify(corpoPrevia.selecao),
            alteracoes: JSON.stringify(corpoPrevia.alteracoes),
            descricao: corpoPrevia.selecao.filtros ? `todos os filtrados (${descreverFiltros().join(" · ") || "sem filtros"})` : `${corpoPrevia.selecao.codigos.length} produto(s) marcado(s)`,
        });
        abrirExportacao({ url: `${window.base_url || ""}/general/products_bulk/exportar/${formato}?${params}`, formato, total: previa.total, titulo: "Prévia da alteração dinâmica de produtos" });
    });

    window.addEventListener("beforeunload", (e) => { if (previa && previa.alterar) { e.preventDefault(); e.returnValue = ""; } });
    atualizarSelecao();
    $("#filtro_texto").trigger("focus");
});
