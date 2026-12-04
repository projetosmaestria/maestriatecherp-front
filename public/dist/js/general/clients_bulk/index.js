import { criarListagem, escapar } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { avisoPermissao, linkPermitido } from "../../helpers/permissao.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";

/*
 * Clientes > Alterações dinâmicas: 1) escolher os clientes (filtros, filtro avançado de clientes e grid com seleção);
 * 2) marcar o que alterar (vendedor, tabela de preço padrão, rede/grupo e situação); 3) ver a prévia de → para
 * (POST /cliente/alteracao_dinamica/previa); 4) confirmar (POST /cliente/alteracao_dinamica, tudo ou nada).
 */

const CHAVE_FILTROS = "clientes_alteracao_filtros";
const CHAVE_AVANCADO = "clientes_alteracao_filtro_avancado";
const LIMITE = 500;
const SELECTS = ["#filtro_vendedor_id", "#filtro_rede_grupo_id", "#filtro_estado"];
// Filtro "Compras" (pelas notas, regra única da API): modos que pedem dias ou data
const COMPRAS_DIAS = { sem: 180, compraram: 30 };
const COMPRAS_DATA = ["apos", "nao_apos"];
const NOMES_COMPRAS = { nunca: "nunca compraram", sem: "sem comprar há", compraram: "compraram nos últimos", apos: "compraram a partir de", nao_apos: "não compraram a partir de" };
const CAMPOS = {
    vendedor: { rotulo: "Vendedor", valor: "#novo_vendedor", texto: "#novo_vendedor_texto", remover: "#remover_vendedor", aviso: "vendedor" },
    tabela: { rotulo: "Tabela de preço padrão", valor: "#nova_tabela", texto: "#nova_tabela_texto" },
    rede: { rotulo: "Rede/grupo", valor: "#nova_rede", texto: "#nova_rede_texto", remover: "#remover_rede", aviso: "rede" },
    ativo: { rotulo: "Situação", valor: "#novo_ativo" },
};

let filtroAvancado = null;
let tabela = null;
let totalFiltrado = 0;
// Prévia em vigor: o corpo enviado, a resposta e os clientes da mesma rede aceitos
let previa = null;
let corpoPrevia = null;
let incluir = [];
let gridPrevia = null;
// Clientes vindos de outra tela (Reativação de clientes): { codigos: 'a,b' } ou { reativacao: {...} }, com o texto
let origem = null;

/* ---------------------------------------------------------------- filtros */

function lerFiltrosRapidos() {
    const compras = $("#filtro_compras").val() || "";
    const filtros = {
        texto: $("#filtro_texto").val().trim(),
        vendedor_id: $("#filtro_vendedor_id").val() || "",
        rede_grupo_id: $("#filtro_rede_grupo_id").val() || "",
        estado: $("#filtro_estado").val(),
        ativo: $("#filtro_ativo").val(),
        compras,
        compras_dias: COMPRAS_DIAS[compras] ? ($("#filtro_compras_dias").val() || String(COMPRAS_DIAS[compras])) : "",
        compras_data: COMPRAS_DATA.includes(compras) ? ($("#filtro_compras_data").val() || "") : "",
    };
    if (origem && origem.codigos) filtros.codigos = origem.codigos;
    if (origem && origem.reativacao) filtros.reativacao = JSON.stringify(origem.reativacao);
    return filtros;
}

// Dias ou data conforme o modo do filtro "Compras"
function mostrarCamposCompras() {
    const modo = $("#filtro_compras").val() || "";
    $("#grupo_compras_dias").toggleClass("d-none", !COMPRAS_DIAS[modo]);
    $("#grupo_compras_data").toggleClass("d-none", !COMPRAS_DATA.includes(modo));
}

// Compras com data ainda sem a data: não filtra até o usuário informar
const comprasIncompleto = () => COMPRAS_DATA.includes($("#filtro_compras").val()) && !$("#filtro_compras_data").val();

function desenharOrigem() {
    if (!origem) return $("#origem_filtro").empty().addClass("d-none");
    $("#origem_filtro").removeClass("d-none").html(`<span class="fa-etiqueta"><i class="fas fa-user-clock mr-1"></i>${escapar(origem.texto || "Clientes de outra tela")}
        <button type="button" class="close" id="btnRemoverOrigem" aria-label="Remover" title="Voltar a escolher entre todos os clientes">&times;</button></span>`);
}

function lerFiltros() {
    const filtros = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

function guardarFiltros() {
    try {
        const filtros = lerFiltrosRapidos();
        delete filtros.codigos;
        delete filtros.reativacao;
        if (origem) {
            if (origem.codigos) filtros.codigos = origem.codigos;
            if (origem.reativacao) filtros.reativacao = origem.reativacao;
            filtros.origem_texto = origem.texto || "";
        }
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(filtros));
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
        if (!$("#filtro_vendedor_id").prop("disabled")) $("#filtro_vendedor_id").val(salvos.vendedor_id ?? "");
        $("#filtro_rede_grupo_id").val(salvos.rede_grupo_id ?? "");
        $("#filtro_estado").val(salvos.estado || "");
        $("#filtro_ativo").val(salvos.ativo ?? "S");
        // Sem a 477.01 o filtro de compras não vale (a API recusaria)
        if (!$("#filtro_compras").attr("data-aviso-compras")) {
            $("#filtro_compras").val(salvos.compras || "");
            if (salvos.compras_dias) $("#filtro_compras_dias").val(salvos.compras_dias);
            if (salvos.compras_data) $("#filtro_compras_data").val(salvos.compras_data);
        }
        if ($("#filtro_compras").val() === null) $("#filtro_compras").val("");
        SELECTS.forEach((s) => { if ($(s).val() === null) $(s).val(""); });
        // Vindos da Reativação de clientes (selecionados ou filtrados)
        origem = salvos.codigos || salvos.reativacao
            ? { codigos: salvos.codigos ? String(salvos.codigos) : "", reativacao: salvos.reativacao || null, texto: salvos.origem_texto || "" }
            : null;
        if (origem && !origem.codigos) delete origem.codigos;
    } catch (e) { /* armazenamento indisponível */ }
}

const textoSelecionado = (s) => ($(s).val() !== "" && $(s).val() !== null ? $(`${s} option:selected`).text() : "");

function descreverFiltros() {
    const f = lerFiltros();
    const partes = [];
    if (f.ativo === "S") partes.push("ativos");
    if (f.ativo === "N") partes.push("inativos");
    if (f.vendedor_id !== "") partes.push(f.vendedor_id === "0" ? "sem vendedor" : `vendedor ${textoSelecionado("#filtro_vendedor_id")}`);
    if ($("#filtro_vendedor_id").prop("disabled")) partes.push("minha carteira");
    if (f.rede_grupo_id !== "") partes.push(f.rede_grupo_id === "0" ? "sem rede/grupo" : `rede ${textoSelecionado("#filtro_rede_grupo_id")}`);
    if (f.estado) partes.push(f.estado);
    if (f.compras) {
        const dataBr = (d) => (d ? d.split("-").reverse().join("/") : "…");
        const valor = COMPRAS_DIAS[f.compras] ? ` ${f.compras_dias} dias` : COMPRAS_DATA.includes(f.compras) ? ` ${dataBr(f.compras_data)}` : "";
        partes.push(`${NOMES_COMPRAS[f.compras]}${valor}`);
    }
    if (origem) partes.push(origem.texto || "clientes de outra tela");
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push(filtroAvancado.descricao());
    return partes;
}

function mostrarResumoFiltros(total) {
    totalFiltrado = total;
    const qtd = total.toLocaleString("pt-BR");
    const partes = descreverFiltros();
    $("#resumo_filtros").text(`${qtd} ${total === 1 ? "cliente" : "clientes"}${partes.length ? " · " + partes.join(" · ") : ""}`);
    $("#qtd_filtrados").text(`(${qtd})`).toggleClass("text-danger", total > LIMITE).attr("title", total > LIMITE ? `Acima do limite de ${LIMITE} por vez` : "");
}

async function carregarListasDosFiltros() {
    const [vendedores, redes] = await Promise.all([
        $("#filtro_vendedor_id").prop("disabled") ? null : api_get("/colaborador/", { limit: -1, ordem: JSON.stringify([{ campo: "nome", ordem: "asc" }]) }).catch(() => null),
        api_get("/rede_grupo/", { limit: -1, ordem: JSON.stringify([{ campo: "nome", ordem: "asc" }]) }).catch(() => null),
    ]);
    (vendedores && Array.isArray(vendedores.data) ? vendedores.data : [])
        .forEach((v) => $("#filtro_vendedor_id").append(new Option(`${v.apelido || v.nome}${v.ativo === "N" ? " (inativo)" : ""}`, v.codigo)));
    (redes && Array.isArray(redes.data) ? redes.data : [])
        .forEach((r) => $("#filtro_rede_grupo_id").append(new Option(`${r.nome}${r.ativo === "N" ? " (inativa)" : ""}`, r.codigo)));
}

/* ---------------------------------------------------------------- seleção e campos */

const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray() : []);
const alcance = () => $("input[name=alcance]:checked").val();

function atualizarSelecao() {
    const qtd = selecionados().length;
    $("#qtd_selecionados").text(qtd ? `(${qtd.toLocaleString("pt-BR")})` : "(nenhum)").toggleClass("text-danger", qtd > LIMITE);
    invalidarPrevia();
}

function acessoNegado(aviso) {
    Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
}

// Sem a permissão do campo (001.03 para todos, 001.14 vendedor, 001.35 rede) a caixa não marca e o aviso mostra o caminho
function permissaoDoCampo(campo) {
    return avisoPermissao("alterar") || (CAMPOS[campo].aviso ? avisoPermissao(CAMPOS[campo].aviso) : "");
}

function marcarCampo(campo, marcado) {
    $(`#marcar_${campo}`).prop("checked", marcado);
    $(`.ad-campo[data-campo=${campo}]`).toggleClass("ad-marcado", marcado);
    invalidarPrevia();
}

function definirValor(campo, valor, texto) {
    const c = CAMPOS[campo];
    $(c.valor).val(valor);
    if (c.texto) $(c.texto).val(texto);
    if (c.remover) $(c.remover).prop("checked", false);
    marcarCampo(campo, true);
}

const BUSCAS = {
    vendedor: () => abrirBusca({
        titulo: "Novo vendedor",
        endpoint: "/colaborador/",
        params: { ativo: "S" },
        placeholder: "Nome, apelido ou código",
        ordem: { campo: "nome", ordem: "asc" },
        item: (v) => ({
            codigo: v.codigo,
            titulo: v.apelido || v.nome,
            subtitulo: v.apelido && v.apelido !== v.nome ? v.nome : "",
            detalhes: [{ icone: "fa-map-marker-alt", texto: [v.cidade, v.estado].filter(Boolean).join(" - ") }],
        }),
        aoSelecionar: (v) => definirValor("vendedor", v.codigo, `${v.codigo} - ${v.apelido || v.nome}`),
        aoLimpar: () => { definirValor("vendedor", "", ""); marcarCampo("vendedor", false); },
        temValor: () => $("#novo_vendedor").val() !== "",
    }),
    tabela: () => abrirBusca({
        titulo: "Nova tabela de preço padrão",
        endpoint: "/cliente/alteracao_dinamica/tabelas",
        params: { ativo: "S" },
        placeholder: "Descrição ou código",
        item: (t) => ({
            codigo: t.codigo,
            titulo: t.descricao,
            subtitulo: t.padrao === "S" ? "Tabela padrão do sistema" : "",
            detalhes: [{ icone: "fa-users", texto: `${Number(t.clientes || 0).toLocaleString("pt-BR")} cliente(s) vinculados` }],
        }),
        aoSelecionar: (t) => definirValor("tabela", t.codigo, `${t.codigo} - ${t.descricao}`),
        aoLimpar: () => { definirValor("tabela", "", ""); marcarCampo("tabela", false); },
        temValor: () => $("#nova_tabela").val() !== "",
    }),
    rede: () => abrirBusca({
        titulo: "Nova rede/grupo",
        endpoint: "/rede_grupo/",
        params: { ativo: "S" },
        placeholder: "Nome ou código",
        ordem: { campo: "nome", ordem: "asc" },
        item: (r) => ({ codigo: r.codigo, titulo: r.nome, subtitulo: r.email || "" }),
        aoSelecionar: (r) => definirValor("rede", r.codigo, `${r.codigo} - ${r.nome}`),
        aoLimpar: () => { definirValor("rede", "", ""); marcarCampo("rede", false); },
        temValor: () => $("#nova_rede").val() !== "",
    }),
};

/** Corpo da prévia/efetivação e a lista de pendências (vazia quando está tudo certo). */
function montarCorpo() {
    const pendentes = [];
    const alteracoes = {};
    Object.entries(CAMPOS).forEach(([campo, c]) => {
        if (!$(`#marcar_${campo}`).is(":checked")) return;
        if (c.remover && $(c.remover).is(":checked")) { alteracoes[campo] = { valor: 0 }; return; }
        const valor = $(c.valor).val();
        if (valor === "" || valor === null) pendentes.push({ foco: c.texto || c.valor, texto: `${c.rotulo}: escolha o novo valor${c.remover ? " ou marque a opção de remover" : ""}` });
        else alteracoes[campo] = { valor };
    });
    if (!Object.keys(alteracoes).length && !pendentes.length) pendentes.push({ foco: "#marcar_vendedor", texto: "Marque ao menos um campo para alterar (vendedor, tabela de preço, rede/grupo ou situação)" });

    let selecao;
    if (alcance() === "filtrados") {
        selecao = { filtros: lerFiltros() };
        if (!totalFiltrado) pendentes.unshift({ foco: "#filtro_texto", texto: "Nenhum cliente com os filtros atuais" });
        else if (totalFiltrado > LIMITE) pendentes.unshift({ foco: "#filtro_texto", texto: `Os filtros trazem ${totalFiltrado.toLocaleString("pt-BR")} clientes; o limite é ${LIMITE} por vez. Refine os filtros` });
    } else {
        const codigos = selecionados();
        selecao = { codigos };
        if (!codigos.length) pendentes.unshift({ foco: "#grid-clientes-alteracao", texto: "Marque os clientes na grid (caixa da primeira coluna) ou escolha \"Todos os clientes filtrados\"" });
        else if (codigos.length > LIMITE) pendentes.unshift({ foco: "#grid-clientes-alteracao", texto: `Você marcou ${codigos.length} clientes; o limite é ${LIMITE} por vez` });
    }
    return { corpo: { selecao, incluir: [...incluir], alteracoes }, pendentes };
}

function avisarPendencias(pendentes) {
    Swal.fire({
        icon: "warning",
        title: "Falta pouco",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
        confirmButtonColor: "#3d5170",
    }).then(() => {
        const $foco = $(pendentes[0].foco);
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

function desenharPrevia(r) {
    const novos = Object.entries(r.novos || {}).map(([campo, texto]) => `${escapar(CAMPOS[campo].rotulo)}: <strong>${escapar(texto)}</strong>`).join(" · ");
    $("#previa_resumo").html(`
        ${numero("clientes na seleção", r.total)}
        ${numero("serão alterados", r.alterar, "border-primary")}
        ${numero("já estão com o valor novo (ignorados)", r.ignorados)}
        <div class="w-100 small text-muted">Novos valores: ${novos}</div>`);

    // Clientes da mesma rede/grupo fora da seleção, com outro vendedor (parâmetro "Trocar o vendedor de toda a rede/grupo")
    const rede = r.rede || {};
    if (incluir.length) {
        $("#previa_rede").html(`<div class="alert alert-info py-2"><i class="fas fa-network-wired mr-1"></i> ${incluir.length} cliente(s) da mesma rede/grupo foram incluídos na alteração.
            <button type="button" class="btn btn-sm btn-link" id="btnDesfazerRede">Desfazer</button></div>`);
    } else if (rede.total) {
        $("#previa_rede").html(`
            <div class="alert alert-warning">
                <strong><i class="fas fa-network-wired mr-1"></i> ${rede.total} cliente(s) da mesma rede/grupo não estão na seleção e têm outro vendedor.</strong>
                <div class="small">Pelo parâmetro "Trocar o vendedor de toda a rede/grupo", você pode incluí-los para a rede ficar com o mesmo vendedor.</div>
                <ul class="ad-lista-rede small">${rede.clientes.map((c) => `<li>${escapar(c.codigo)} - ${escapar(c.titulo)} <span class="ad-detalhe">· ${escapar(c.rede)} · ${escapar(c.vendedor)}</span></li>`).join("")}</ul>
                <button type="button" class="btn btn-sm btn-primary" id="btnIncluirRede"><i class="fas fa-plus mr-1"></i> Incluir na alteração</button>
                <span class="small ml-2">ou continue só com a seleção.</span>
            </div>`);
    } else {
        $("#previa_rede").empty();
    }

    // Clientes de outros vendedores, sem a permissão 001.18
    $("#previa_bloqueados").html(r.bloqueados && r.bloqueados.length ? `
        <div class="alert alert-danger">
            <strong><i class="fas fa-lock mr-1"></i> ${r.bloqueados.length} cliente(s) de outros vendedores não podem ser alterados por você.</strong>
            <div class="small">Desmarque-os na grid ou peça a liberação de "Ver clientes de outros vendedores (001.18)". Enquanto estiverem na seleção, nada é gravado.</div>
            <ul class="ad-lista-rede small">${r.bloqueados.map((c) => `<li>${escapar(c.codigo)} - ${escapar(c.titulo)} <span class="ad-detalhe">· ${escapar(c.vendedor)}</span></li>`).join("")}</ul>
        </div>` : "");

    desenharGridPrevia();
    $("#previa_vazia").addClass("d-none");
    $("#previa").removeClass("d-none");
}

function desenharGridPrevia() {
    if (!previa) return;
    const campos = Object.keys(previa.novos || {});
    const bloqueados = new Set((previa.bloqueados || []).map((b) => String(b.codigo)));
    const soAlterar = $("#previa_so_alterar").is(":checked");
    const itens = previa.itens.filter((i) => !soAlterar || !i.ignorado);
    if (gridPrevia) { gridPrevia.destroy(); gridPrevia = null; }
    $("#grid-previa").html(`
        <table id="datatable-previa" class="table grid-padrao">
            <thead><tr><th>Cód.</th><th>Cliente</th>${campos.map((c) => `<th>${escapar(CAMPOS[c].rotulo)}</th>`).join("")}<th>Resultado</th></tr></thead>
            <tbody></tbody>
        </table>`);
    const linhas = itens.map((i) => {
        const mud = Object.fromEntries(i.mudancas.map((m) => [m.campo, m]));
        const resultado = bloqueados.has(String(i.codigo))
            ? '<span class="badge badge-danger">Bloqueado (carteira)</span>'
            : i.ignorado ? '<span class="badge badge-light border">Já está com o valor novo</span>' : '<span class="badge badge-primary">Será alterado</span>';
        return [
            `<span class="grid-numero">${escapar(i.codigo)}</span>`,
            `<div class="grid-titulo">${escapar(i.titulo)}</div><div class="grid-subtitulo">${escapar(i.cidade)}${i.incluido_rede ? " · incluído da mesma rede/grupo" : ""}</div>`,
            ...campos.map((c) => (mud[c]
                ? `<span class="ad-de">${escapar(mud[c].de)}</span><br><i class="fas fa-arrow-right fa-xs text-muted mr-1"></i><span class="ad-para">${escapar(mud[c].para)}</span>`
                : '<span class="grid-subtitulo">sem mudança</span>')),
            resultado,
        ];
    });
    gridPrevia = $("#datatable-previa").DataTable({
        data: linhas,
        responsive: true,
        autoWidth: false,
        searching: false,
        ordering: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [{ targets: 1, responsivePriority: 1 }, { targets: -1, responsivePriority: 2 }],
    });
}

async function verPrevia() {
    const { corpo, pendentes } = montarCorpo();
    if (pendentes.length) return avisarPendencias(pendentes);
    const $botao = $("#btnPrevia").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Montando...');
    const resultado = await api_requisicao("POST", "/cliente/alteracao_dinamica/previa", { ...corpo, offset: 0, limit: -1 });
    $botao.prop("disabled", false).html('<i class="fas fa-eye mr-1"></i> Ver prévia');
    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível montar a prévia");
        return;
    }
    previa = resultado.dados;
    corpoPrevia = corpo;
    desenharPrevia(previa);
    $("#btnEfetuar").prop("disabled", !previa.alterar).attr("title", previa.alterar ? "" : "Nenhum cliente precisa ser alterado");
    $("#previa")[0].scrollIntoView({ behavior: "smooth", block: "start" });
}

/* ---------------------------------------------------------------- efetivar */

function irParaLog() {
    // Parâmetros > Log de usuário já filtrado nas alterações de clientes de hoje
    try {
        const hoje = new Date();
        const dia = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}-${String(hoje.getDate()).padStart(2, "0")}`;
        sessionStorage.setItem("log_usuario_filtros", JSON.stringify({ texto: "", data_inicio: dia, data_fim: "", usuario_id: "", tabela: "cad_clie", acao: "A" }));
    } catch (e) { /* armazenamento indisponível */ }
}

async function efetuar() {
    if (!previa || !corpoPrevia) return;
    const novos = Object.entries(previa.novos || {}).map(([campo, texto]) => `<li>${escapar(CAMPOS[campo].rotulo)} → <strong>${escapar(texto)}</strong></li>`).join("");
    const confirmacao = await Swal.fire({
        icon: "question",
        title: "Efetuar a alteração?",
        html: `<p class="mb-2">Serão alterados <strong>${previa.alterar.toLocaleString("pt-BR")} cliente(s)</strong>${previa.ignorados ? ` (${previa.ignorados} já estão com o valor novo e serão ignorados)` : ""}:</p>
            <ul class="text-left">${novos}</ul>
            <p class="small text-muted mb-0">É tudo ou nada: se algum cliente não puder ser alterado, nenhum é gravado. Cada cliente fica com o registro da alteração no histórico.</p>`,
        showCancelButton: true,
        confirmButtonText: "Efetuar",
        cancelButtonText: "Revisar",
        confirmButtonColor: "#3d5170",
        focusCancel: true,
    });
    if (!confirmacao.isConfirmed) return;

    const $botao = $("#btnEfetuar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');
    const resultado = await api_requisicao("POST", "/cliente/alteracao_dinamica", corpoPrevia);
    $botao.html('<i class="fas fa-check mr-1"></i> Efetuar alteração');
    if (!resultado.ok) {
        $botao.prop("disabled", false);
        avisarErroApi(resultado, "Não foi possível efetuar a alteração");
        return;
    }
    const r = resultado.dados || {};
    const base = window.base_url || "";
    Swal.fire({
        icon: "success",
        title: "Alteração efetuada",
        html: `<p class="mb-2"><strong>${Number(r.alterados || 0).toLocaleString("pt-BR")}</strong> cliente(s) alterado(s)${r.ignorados ? ` e <strong>${r.ignorados}</strong> ignorado(s) (já estavam com o valor novo)` : ""}.</p>
            <p class="small mb-0">O que mudou em cada cliente fica no histórico do cadastro e em
            <a ${linkPermitido(`${base}/param/user_log`, "log")} id="link_log_usuario">Parâmetros &gt; Log de usuário</a>.</p>`,
        confirmButtonColor: "#3d5170",
        didOpen: () => $("#link_log_usuario").on("click", irParaLog),
    });
    // Recomeça com a seleção limpa e a grid atualizada (os filtros e os campos escolhidos continuam)
    incluir = [];
    previa = null;
    corpoPrevia = null;
    tabela.column(0).checkboxes.deselectAll();
    tabela.ajax.reload(null, false);
    $("#previa").addClass("d-none");
    $("#previa_vazia").removeClass("d-none");
    $("#btnEfetuar").attr("title", "Veja a prévia antes de efetuar");
    atualizarSelecao();
}

/* ---------------------------------------------------------------- tela */

$(async function () {
    const recarregar = () => {
        guardarFiltros();
        invalidarPrevia();
        if (tabela) tabela.ajax.reload();
    };

    // Mesmo filtro avançado (e os mesmos filtros salvos) da tela de clientes
    filtroAvancado = criarFiltroAvancado({
        tela: "clientes",
        catalogo: "/cliente/filtros",
        nomeSingular: "cliente",
        nomePlural: "clientes",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/cliente/alteracao_dinamica", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, , colunasGrid] = await Promise.all([carregarListasDosFiltros(), filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid("clientes_alteracao")]);
    restaurarFiltros();
    mostrarCamposCompras();
    desenharOrigem();
    // Vindos de outra tela: a grid já traz só esses clientes, então a alteração vale para "todos os filtrados"
    if (origem) $("#alcance_filtrados").prop("checked", true);

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela } = criarListagem({ getFiltros: lerFiltros, aoCarregar: mostrarResumoFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect", atualizarSelecao);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "clientes_alteracao", estado: colunasGrid, aoAplicar: montarGrid }));

    // Clique na linha marca/desmarca o cliente (a caixa da primeira coluna e o "Ver" têm o próprio clique)
    $("#grid-clientes-alteracao").on("click", "#datatable-clientes-alteracao tbody tr", function (e) {
        if ($(e.target).closest("td.dt-checkboxes-cell, a, button, input, .dtr-control").length) return;
        const linha = tabela.row(this);
        if (!linha.data()) return;
        if (linha.selected()) linha.deselect(); else linha.select();
    });
    $("#grid-clientes-alteracao").on("change", "#datatable-clientes-alteracao input[type=checkbox]", () => setTimeout(atualizarSelecao));

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $([...SELECTS, "#filtro_ativo"].join(", ")).on("change", recarregar);
    // Filtro de compras: sem a 477.01 mostra o aviso; com data, só recarrega depois de informar a data
    $("#filtro_compras").on("mousedown keydown", function (e) {
        const aviso = $(this).attr("data-aviso-compras");
        if (aviso && !(e.type === "keydown" && e.key === "Tab")) { e.preventDefault(); acessoNegado(aviso); }
    }).on("change", () => {
        const modo = $("#filtro_compras").val();
        if (COMPRAS_DIAS[modo] && !$("#filtro_compras_dias").val()) $("#filtro_compras_dias").val(COMPRAS_DIAS[modo]);
        mostrarCamposCompras();
        if (comprasIncompleto()) { guardarFiltros(); $("#filtro_compras_data").trigger("focus"); return; }
        recarregar();
    });
    $("#filtro_compras_dias").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(() => { if (Number($("#filtro_compras_dias").val()) >= 1) recarregar(); }, 450);
    });
    $("#filtro_compras_data").on("change", () => { if (!comprasIncompleto()) recarregar(); });
    $("#origem_filtro").on("click", "#btnRemoverOrigem", () => {
        origem = null;
        desenharOrigem();
        tabela.column(0).checkboxes.deselectAll();
        recarregar();
    });
    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto").val("");
        $(SELECTS.join(", ")).val("");
        $("#filtro_compras").val("");
        $("#filtro_compras_dias").val(180);
        $("#filtro_compras_data").val("");
        mostrarCamposCompras();
        origem = null;
        desenharOrigem();
        $("#filtro_ativo").val("S");
        tabela.column(0).checkboxes.deselectAll();
        recarregar();
        $("#filtro_texto").trigger("focus");
    });
    $("input[name=alcance]").on("change", invalidarPrevia);

    // Campos a alterar
    $(".ad-marcar").on("change", function () {
        const campo = $(this).closest(".ad-campo").data("campo");
        const aviso = this.checked ? permissaoDoCampo(campo) : "";
        if (aviso) { this.checked = false; return acessoNegado(aviso); }
        marcarCampo(campo, this.checked);
    });
    $(".btn-buscar").on("click", function () {
        const campo = $(this).data("busca");
        const aviso = permissaoDoCampo(campo);
        if (aviso) return acessoNegado(aviso);
        BUSCAS[campo]();
    });
    $(`${CAMPOS.vendedor.texto}, ${CAMPOS.tabela.texto}, ${CAMPOS.rede.texto}`).on("click", function () {
        $(this).closest(".input-group").find(".btn-buscar").trigger("click");
    });
    $(".ad-remover").on("change", function () {
        const campo = $(this).data("campo");
        const aviso = this.checked ? permissaoDoCampo(campo) : "";
        if (aviso) { this.checked = false; return acessoNegado(aviso); }
        const c = CAMPOS[campo];
        if (this.checked) { $(c.valor).val(""); $(c.texto).val(""); marcarCampo(campo, true); } else invalidarPrevia();
        $(c.texto).attr("placeholder", this.checked ? (campo === "vendedor" ? "Os clientes ficarão sem vendedor" : "Os clientes ficarão sem rede/grupo") : `Escolha ${campo === "vendedor" ? "o novo vendedor" : "a nova rede/grupo"}`);
    });
    $("#novo_ativo").on("change", function () {
        const aviso = permissaoDoCampo("ativo");
        if (aviso && this.value) { this.value = ""; return acessoNegado(aviso); }
        marcarCampo("ativo", this.value !== "");
    });

    // Prévia, inclusão dos clientes da mesma rede e efetivação
    $("#btnPrevia").on("click", verPrevia);
    $("#previa_so_alterar").on("change", desenharGridPrevia);
    $("#previa_rede").on("click", "#btnIncluirRede", () => {
        incluir = (previa && previa.rede ? previa.rede.clientes : []).map((c) => c.codigo);
        verPrevia();
    });
    $("#previa_rede").on("click", "#btnDesfazerRede", () => { incluir = []; verPrevia(); });
    $("#btnEfetuar").on("click", efetuar);
    $("#btnRecomecar").on("click", () => {
        incluir = [];
        tabela.column(0).checkboxes.deselectAll();
        Object.entries(CAMPOS).forEach(([campo, c]) => {
            $(c.valor).val("");
            if (c.texto) $(c.texto).val("");
            if (c.remover) $(c.remover).prop("checked", false).trigger("change");
            marcarCampo(campo, false);
        });
        $("#alcance_selecionados").prop("checked", true);
        previa = null;
        corpoPrevia = null;
        $("#previa").addClass("d-none");
        $("#previa_vazia").removeClass("d-none");
        $("#btnEfetuar").prop("disabled", true);
        atualizarSelecao();
        window.scrollTo({ top: 0, behavior: "smooth" });
    });

    // Exporta a prévia montada (de → para), sempre com no máximo 500 clientes
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        if (!previa || !corpoPrevia) {
            Swal.fire({ icon: "info", title: "Monte a prévia primeiro", text: "A exportação traz a prévia da alteração (cliente a cliente, de → para). Escolha os clientes e o que alterar e clique em \"Ver prévia\".", confirmButtonColor: "#3d5170" });
            return;
        }
        const formato = $(this).data("formato");
        const params = new URLSearchParams({
            selecao: JSON.stringify(corpoPrevia.selecao),
            alteracoes: JSON.stringify(corpoPrevia.alteracoes),
            incluir: corpoPrevia.incluir.join(","),
            descricao: corpoPrevia.selecao.filtros ? `todos os filtrados (${descreverFiltros().join(" · ") || "sem filtros"})` : `${corpoPrevia.selecao.codigos.length} cliente(s) marcado(s)`,
        });
        abrirExportacao({ url: `${window.base_url || ""}/general/clients_bulk/exportar/${formato}?${params}`, formato, total: previa.total, titulo: "Prévia da alteração dinâmica de clientes" });
    });

    // Aviso ao sair com uma prévia montada e não efetuada
    window.addEventListener("beforeunload", (e) => {
        if (previa && previa.alterar) { e.preventDefault(); e.returnValue = ""; }
    });

    atualizarSelecao();
    $("#filtro_texto").trigger("focus");
});
