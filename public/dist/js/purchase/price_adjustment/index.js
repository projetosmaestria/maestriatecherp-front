import { criarListagem, escapar, moeda, pct, dataBr } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import { avisoPermissao, linkPermitido } from "../../helpers/permissao.js";

/*
 * Compras > Custos e preços > Reajuste de preços (ReajustePrecos do desktop):
 * 1) tabela + filtros (+ filtro avançado de produtos) e "Carregar" (ou importar planilha);
 * 2) ajustes em lote e edição por linha: cada ajuste entra numa lista, na ordem, e a API refaz a prévia com ela
 *    (nada é gravado; "Desfazer" tira o último);
 * 3) opções (tabelas dependentes, compostos) e "Efetivar" (POST /preco/reajuste) com o resumo antes.
 */

const CHAVE_FILTROS = "reajuste_precos_filtros";
const CHAVE_AVANCADO = "reajuste_precos_filtro_avancado";
const ESTADO_ID = Math.random().toString(36).slice(2, 12) + Date.now().toString(36);

let opcoes = null;
let filtroAvancado = null;
let colunasGrid = null;
let grid = null;
let linhas = new Map();
let carga = null;            // { tabela, tabela_descricao, filtros, descricao }
let ajustes = [];            // lista na ordem em que o usuário fez
let totalCarga = 0;
let ultimoResultado = false;

const num = (v) => {
    const t = String(v ?? "").trim().replace(/\s|R\$|%/g, "");
    if (t === "") return undefined;
    const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
    return Number.isFinite(n) ? n : NaN;
};
const campoValor = (v, casas = 4) => (v === null || v === undefined ? "" : Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: casas, useGrouping: false }));
const podeCustos = () => !avisoPermissao("custos");
const ajusteDef = (chave) => (opcoes ? opcoes.ajustes.find((a) => a.chave === chave) : null);

function avisoAcesso(acao) {
    Swal.fire({ icon: "warning", title: "Acesso Negado", html: avisoPermissao(acao), confirmButtonColor: "#3d5170" });
}

/* ---------------------------------------------------------------- filtros */

function lerFiltrosRapidos() {
    return {
        tabela: $("#filtro_tabela").val(),
        unidade_modo: $("#filtro_unidade_modo").val(),
        unidade: $("#filtro_unidade").val() || "",
        texto: $("#filtro_texto").val().trim(),
        nota: $("#filtro_nota").val() || "",
        nota_texto: $("#filtro_nota_texto").val() || "",
        marca: $("#filtro_marca").val() || "",
        grupo: $("#filtro_grupo").val() || "",
        subgrupo: $("#filtro_subgrupo").val() || "",
        categoria: $("#filtro_categoria").val() || "",
        ncm: $("#filtro_ncm").val().trim(),
        nivel: $("#filtro_nivel").val() || "",
        situacao: $("#filtro_situacao").val(),
        ident1: $("#filtro_ident1").val().trim(),
        ident2: $("#filtro_ident2").val().trim(),
        so_com_preco: $("#filtro_so_preco").is(":checked"),
        so_promocao: $("#filtro_so_promocao").is(":checked"),
    };
}

function filtrosDaCarga() {
    const f = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    const { tabela, nota_texto, ...resto } = f;
    if (avancado) resto.avancado = JSON.stringify(avancado);
    return resto;
}

function descreverFiltros(f) {
    const texto = (sel) => $(`${sel} option:selected`).text();
    const partes = [{ S: "unidade padrão de saída", E: "unidade padrão de entrada", U: `unidade ${texto("#filtro_unidade")}` }[f.unidade_modo]];
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.nota) partes.push(`NF ${$("#filtro_nota_texto").val()}`);
    if (f.marca) partes.push(`marca ${texto("#filtro_marca")}`);
    if (f.grupo) partes.push(`grupo ${texto("#filtro_grupo")}`);
    if (f.subgrupo) partes.push(`subgrupo ${texto("#filtro_subgrupo")}`);
    if (f.categoria) partes.push(`categoria ${texto("#filtro_categoria")}`);
    if (f.ncm) partes.push(`NCM ${f.ncm}`);
    if (f.nivel) partes.push(`nível ${f.nivel}`);
    partes.push({ S: "ativos", N: "inativos", T: "ativos e inativos" }[f.situacao]);
    if (f.ident1) partes.push(`identificação 1 "${f.ident1}"`);
    if (f.ident2) partes.push(`identificação 2 "${f.ident2}"`);
    if (f.so_com_preco) partes.push("só com preço");
    if (f.so_promocao) partes.push("somente em promoção");
    if (f.codigos) partes.push(`${f.codigos.length} produto(s) da planilha`);
    if (f.avancado && filtroAvancado) partes.push(filtroAvancado.descricao());
    return partes.filter(Boolean).join(" · ");
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function restaurarFiltros() {
    let s = null;
    try { s = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { s = null; }
    if (!s) return;
    if (s.tabela && $(`#filtro_tabela option[value="${s.tabela}"]`).length) $("#filtro_tabela").val(s.tabela);
    $("#filtro_unidade_modo").val(s.unidade_modo || "S");
    ["unidade", "marca", "grupo", "subgrupo", "categoria", "nivel"].forEach((c) => { if (s[c]) $(`#filtro_${c}`).val(s[c]).trigger("change.select2"); });
    $("#filtro_texto").val(s.texto || "");
    $("#filtro_nota").val(s.nota || "");
    $("#filtro_nota_texto").val(s.nota_texto || "");
    $("#filtro_ncm").val(s.ncm || "");
    $("#filtro_situacao").val(s.situacao || "S");
    $("#filtro_ident1").val(s.ident1 || "");
    $("#filtro_ident2").val(s.ident2 || "");
    $("#filtro_so_preco").prop("checked", !!s.so_com_preco);
    $("#filtro_so_promocao").prop("checked", !!s.so_promocao);
}

function preencher(sel, lista, vazio = "Todos") {
    $(sel).html(`<option value="">${vazio}</option>${lista.map((o) => `<option value="${escapar(o.valor)}">${escapar(o.texto)}</option>`).join("")}`);
}

async function carregarOpcoes() {
    const r = await api_requisicao("GET", "/preco/reajuste/opcoes");
    if (!r.ok) { avisarErroApi(r, "Não foi possível abrir o reajuste"); return false; }
    opcoes = r.dados;
    $("#filtro_tabela").html(`<option value="">Escolha a tabela</option>${opcoes.tabelas.map((t) => `<option value="${escapar(t.codigo)}" data-dependentes="${t.dependentes}" data-nomes="${escapar(t.nomes_dependentes)}">${escapar(t.descricao)}${t.ativo === "N" ? " (inativa)" : ""}</option>`).join("")}`);
    const padrao = opcoes.tabelas.find((t) => t.padrao === "S" && t.ativo !== "N");
    if (padrao) $("#filtro_tabela").val(padrao.codigo);
    preencher("#filtro_marca", opcoes.marcas, "Todas");
    preencher("#filtro_grupo", opcoes.grupos);
    preencher("#filtro_subgrupo", opcoes.subgrupos);
    preencher("#filtro_categoria", opcoes.categorias, "Todas");
    preencher("#filtro_unidade", opcoes.unidades, "Escolha a unidade");
    preencher("#filtro_nivel", opcoes.niveis);
    $("#filtro_marca, #filtro_grupo, #filtro_subgrupo, #filtro_categoria, #filtro_unidade").select2({ theme: "bootstrap4", language: "pt-BR", width: "100%" });
    $("#lote_ajuste").html(`<option value="">Escolha o ajuste</option>${opcoes.ajustes.map((a) => `<option value="${a.chave}">${escapar(a.rotulo)}${a.custo && !opcoes.permissoes.custos ? " 🔒" : ""}</option>`).join("")}`);
    $("#lote_margens").html(opcoes.margens.map((m) => `<option value="${m.codigo}">${escapar(m.descricao)} (${pct(m.perc, 3)})</option>`).join(""))
        .select2({ theme: "bootstrap4", language: "pt-BR", width: "100%", placeholder: "Nenhuma margem (zera a margem adicional)" });
    return true;
}

/* ---------------------------------------------------------------- estado, prévia e grid */

function corpo(extra = {}) {
    return {
        tabela: carga ? carga.tabela : null, filtros: carga ? carga.filtros : {}, ajustes,
        opcoes: { dependentes: $("#atualizar_dependentes").is(":checked"), compostos: $("#ajustar_compostos").is(":checked") },
        localizar: $("#localizar").val().trim(), somente_alteradas: $("#so_alteradas").is(":checked") ? 1 : 0, ...extra,
    };
}

async function salvarEstado(resultado = null) {
    const dados = resultado
        ? { id: `${ESTADO_ID}r`, resultado }
        : { id: ESTADO_ID, tabela: carga.tabela, tabela_descricao: carga.tabela_descricao, filtros: carga.filtros, ajustes, opcoes: corpo().opcoes, descricao: carga.descricao };
    const r = await fetch(`${window.base_url || ""}/purchase/price_adjustment/estado`, {
        method: "POST", headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" }, body: JSON.stringify(dados),
    }).catch(() => null);
    return !!(r && r.ok);
}

function mostrarResumo(r) {
    const total = Number(r.total || 0);
    if (!$("#localizar").val().trim() && !$("#so_alteradas").is(":checked")) totalCarga = total;
    $("#resumo_previa").text(`${total.toLocaleString("pt-BR")} ${total === 1 ? "linha" : "linhas"} · tabela ${carga.tabela_descricao}${carga.descricao ? ` · ${carga.descricao}` : ""}${r.custos_bloqueados ? " · custos com cadeado (sem a permissão 009.11)" : ""}`);
    $("#resumo_carga").text(`${totalCarga.toLocaleString("pt-BR")} produto(s) carregado(s) da tabela ${carga.tabela_descricao}.`);
}

function montarGrid() {
    if (grid) grid.destroy();
    ({ tabela: grid, linhas } = criarListagem({ corpo: () => corpo(), aoCarregar: mostrarResumo, colunas: colunasEscolhidas(colunasGrid) }));
    grid.on("select deselect", atualizarBotoes);
}

const recarregar = () => grid && grid.ajax.reload(null, false);

function atualizarDependentes() {
    const $opcao = $(`#filtro_tabela option[value="${carga ? carga.tabela : ""}"]`);
    const qtd = Number($opcao.data("dependentes") || 0);
    $("#opcao_dependentes").toggleClass("d-none", !qtd);
    $("#rotulo_dependentes").text(`Atualizar também ${qtd === 1 ? "a tabela dependente" : `as ${qtd} tabelas dependentes`}`);
    $("#ajuda_dependentes").text(qtd ? `${$opcao.data("nomes")}: usam a ${carga.tabela_descricao} como base e acompanham o preço novo com o reajuste delas.` : "");
}

function atualizarBotoes() {
    const qtd = grid ? grid.column(0).checkboxes.selected().length : 0;
    $('#lote_alcance option[value="selecionadas"]').text(`Só as marcadas na grid${qtd ? ` (${qtd})` : ""}`);
    $("#btnEfetivar").html(`<i class="fas fa-check mr-1"></i> Efetivar${ajustes.length ? ` (${ajustes.length} ajuste${ajustes.length > 1 ? "s" : ""})` : ""}`);
}

function descreverAjuste(a) {
    const def = ajusteDef(a.ajuste) || { rotulo: a.ajuste };
    let valor = "";
    if (a.origem === "planilha") valor = `planilha: ${Object.keys(a.valores || {}).length} produto(s)`;
    else if (a.ajuste === "margem_adicional") valor = (a.margens_nomes || []).join(", ") || "nenhuma";
    else if (a.ajuste === "promocao_validade") valor = a.data ? dataBr(a.data) : "sem validade";
    else if (a.ajuste === "custo_engenharia") valor = "";
    else if (a.modo === "percentual") valor = /^(lbv|lbc)_/.test(a.ajuste) ? `${a.ajuste.endsWith("reajustar") && a.valor > 0 ? "+" : ""}${pct(a.valor, 3)}` : `${a.valor > 0 ? "+" : ""}${pct(a.valor, 3)}`;
    else valor = `${a.ajuste.endsWith("reajustar") && a.valor > 0 ? "+" : ""}R$ ${moeda(a.valor)}`;
    const onde = a.linha ? `produto ${a.linha}` : (Array.isArray(a.alcance) ? `${a.alcance.length} marcada(s)` : (a.origem === "planilha" ? "" : "todas"));
    return `${def.rotulo}${valor ? `: ${valor}` : ""}${onde ? ` · ${onde}` : ""}`;
}

function desenharAjustes() {
    if (!ajustes.length) {
        $("#lista_ajustes").html('<span class="ajuda">Nenhum ajuste ainda: a prévia mostra os valores de hoje.</span>');
    } else {
        $("#lista_ajustes").html(`${ajustes.map((a, i) => `<span class="badge badge-light border">${i + 1}. ${escapar(descreverAjuste(a))}</span>`).join("")}
            <button type="button" class="btn btn-sm btn-link" id="btnDesfazer"><i class="fas fa-undo mr-1"></i>Desfazer o último</button>
            <button type="button" class="btn btn-sm btn-link text-danger" id="btnDesfazerTodos">Desfazer todos</button>`);
    }
    atualizarBotoes();
}

function mudarAjustes(novos) {
    ajustes = novos;
    desenharAjustes();
    recarregar();
}

/* ---------------------------------------------------------------- carregar */

function mostrarCards() {
    $("#card_previa, #card_opcoes").removeClass("d-none");
}

async function confirmarDescarte() {
    if (!ajustes.length) return true;
    const r = await Swal.fire({
        icon: "question", title: "Descartar os ajustes?", text: `Há ${ajustes.length} ajuste(s) ainda não efetivado(s). Carregar de novo descarta esses ajustes.`,
        showCancelButton: true, confirmButtonText: "Descartar e carregar", cancelButtonText: "Voltar", confirmButtonColor: "#3d5170", focusCancel: true,
    });
    return r.isConfirmed;
}

async function carregar() {
    const f = lerFiltrosRapidos();
    const pendentes = [];
    if (!f.tabela) pendentes.push({ foco: "#filtro_tabela", texto: "Escolha a tabela de preços" });
    if (f.unidade_modo === "U" && !f.unidade) pendentes.push({ foco: "#filtro_unidade", texto: "Escolha a unidade de medida" });
    if (pendentes.length) return avisarPendencias(pendentes);
    if (!(await confirmarDescarte())) return;
    guardarFiltros();
    const filtros = filtrosDaCarga();
    carga = { tabela: f.tabela, tabela_descricao: $("#filtro_tabela option:selected").text(), filtros, descricao: descreverFiltros(filtros) };
    ajustes = [];
    $("#localizar").val("");
    $("#so_alteradas").prop("checked", false);
    mostrarCards();
    atualizarDependentes();
    desenharAjustes();
    montarGrid();
    $("#card_previa")[0].scrollIntoView({ behavior: "smooth", block: "start" });
}

function avisarPendencias(pendentes) {
    Swal.fire({
        icon: "warning", title: "Falta pouco", confirmButtonColor: "#3d5170",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
    }).then(() => {
        const $foco = $(pendentes[0].foco);
        if ($foco.length) { $foco[0].scrollIntoView({ block: "center" }); $foco.trigger("focus"); }
    });
}

/* ---------------------------------------------------------------- ajuste em lote */

const ROTULO_VALOR = {
    percentual: "Percentual (%)", valor: "Valor (R$)",
};

function atualizarFormularioLote() {
    const chave = $("#lote_ajuste").val();
    const def = ajusteDef(chave);
    const modos = def ? def.modos.filter((m) => m !== "data") : [];
    $("#grupo_lote_modo").toggleClass("d-none", modos.length < 2);
    $("#lote_modo").html(modos.map((m) => `<option value="${m}">${m === "percentual" ? "Em percentual (%)" : "Em reais (R$)"}</option>`).join(""));
    const usaValor = !!def && modos.length > 0;
    $("#grupo_lote_valor").toggleClass("d-none", !usaValor);
    $("#grupo_lote_data").toggleClass("d-none", chave !== "promocao_validade");
    $("#grupo_lote_margens").toggleClass("d-none", chave !== "margem_adicional");
    atualizarRotuloValor();
    const ajudas = {
        custo_medio_reajustar: "Ex.: 5 sobe o custo 5%; −3 desce 3%. Pela regra da linha, o preço acompanha (mantém o LBV) ou fica (mantém o preço e o LBV muda).",
        custo_medio_alterar: "O custo passa a ser o valor informado (unidade base do produto).",
        custo_engenharia: "O custo passa a ser a soma da composição na engenharia (quantidade + perda × custo de cada componente). Produto sem composição fica como está.",
        preco_reajustar: "Ex.: 10 sobe o preço 10%. O valor em R$ é somado ao preço da unidade escolhida.",
        lbv_reajustar: "Soma pontos ao LBV atual (ex.: 2 leva 30% para 32%) e recalcula o preço.",
        lbc_reajustar: "Soma pontos ao LBC atual e recalcula o LBV e o preço.",
        margem_adicional: "Troca as margens adicionais do produto nesta tabela (as das outras tabelas ficam).",
        promocao_sobre_preco: "Promoção = preço + percentual. Use negativo para desconto (ex.: −10).",
        desconto_reajustar: "Em %: soma pontos ao percentual; em R$: soma ao valor do desconto da unidade.",
    };
    $("#ajuda_lote").text(ajudas[chave] || "");
}

function atualizarRotuloValor() {
    const chave = $("#lote_ajuste").val();
    const modo = $("#lote_modo").val() || (ajusteDef(chave) ? ajusteDef(chave).modos[0] : "valor");
    $("#rotulo_lote_valor").text(/^(lbv|lbc)_reajustar/.test(chave) ? "Pontos (%)" : (ROTULO_VALOR[modo] || "Valor"));
}

function aplicarLote() {
    if (!carga) return;
    const chave = $("#lote_ajuste").val();
    const def = ajusteDef(chave);
    const pendentes = [];
    if (!def) return avisarPendencias([{ foco: "#lote_ajuste", texto: "Escolha o ajuste" }]);
    if (def.custo && !podeCustos()) return avisoAcesso("custos");
    const a = { ajuste: chave, modo: $("#lote_modo").val() || def.modos[0] };
    if (chave === "promocao_validade") a.data = $("#lote_data").val() || "";
    else if (chave === "margem_adicional") {
        a.margens = ($("#lote_margens").val() || []).map(Number);
        a.margens_nomes = $("#lote_margens option:selected").map(function () { return $(this).text(); }).get();
    } else if (def.modos.length) {
        const v = num($("#lote_valor").val());
        if (v === undefined || Number.isNaN(v)) pendentes.push({ foco: "#lote_valor", texto: "Informe o valor do ajuste" });
        else a.valor = v;
    }
    if ($("#lote_alcance").val() === "selecionadas") {
        const marcadas = grid.column(0).checkboxes.selected().toArray().map(String);
        if (!marcadas.length) pendentes.push({ foco: "#grid-reajuste", texto: "Marque as linhas na grid (caixa da primeira coluna) ou escolha \"Todas as carregadas\"" });
        a.alcance = marcadas;
    }
    if (pendentes.length) return avisarPendencias(pendentes);
    mudarAjustes([...ajustes, a]);
    $("#lote_valor").val("");
    toastr["success"]("Ajuste aplicado na prévia. Nada foi gravado ainda.");
}

/* ---------------------------------------------------------------- edição de uma linha */

const CAMPOS_LINHA = [
    { campo: "custo", ajuste: "custo_medio_alterar", rotulo: "Custo médio", custo: true },
    { campo: "ult_custo", ajuste: "ult_custo_alterar", rotulo: "Último custo", custo: true },
    { campo: "preco", ajuste: "preco_alterar", rotulo: "Preço" },
    { campo: "lbv", ajuste: "lbv_alterar", rotulo: "LBV (%)", casas: 3 },
    { campo: "lbc", ajuste: "lbc_alterar", rotulo: "LBC (%)", casas: 3 },
    { campo: "promocao", ajuste: "promocao_alterar", rotulo: "Promoção" },
    { campo: "validade", ajuste: "promocao_validade", rotulo: "Validade da promoção", data: true },
    { campo: "desc_perc", ajuste: "desconto_alterar", modo: "percentual", rotulo: "Desconto máximo (%)", casas: 2 },
    { campo: "desc_valor", ajuste: "desconto_alterar", modo: "valor", rotulo: "Desconto máximo (R$)" },
];

function htmlEdicao(l) {
    const linhaCampo = (c) => {
        const a = l.antes[c.campo];
        const d = l.depois[c.campo];
        const bloqueado = c.custo && (a === null || !podeCustos());
        const formatar = (v) => (c.data ? dataBr(v) : (c.casas ? pct(v, c.casas) : moeda(v)));
        const entrada = bloqueado
            ? `<span class="rp-cadeado" data-sem-permissao="${escapar(avisoPermissao("custos"))}"><i class="fas fa-lock"></i></span>`
            : (c.data
                ? `<input type="date" class="form-control form-control-sm rp-campo" data-campo="${c.campo}" value="${escapar(d || "")}" aria-label="${c.rotulo}">`
                : `<input type="text" inputmode="decimal" class="form-control form-control-sm rp-campo" data-campo="${c.campo}" value="${campoValor(d, c.casas || 4)}" aria-label="${c.rotulo}">`);
        return `<tr><th>${c.rotulo}</th><td class="num rp-ocultar-celular">${bloqueado ? "—" : (formatar(a) || "—")}</td><td class="num">${entrada}</td></tr>`;
    };
    return `<div class="rp-edicao">
        <p class="small text-muted text-left mb-2">Unidade ${escapar(l.unidade)}${l.fator !== 1 ? ` (× ${l.fator})` : ""} · regra: ${l.regra === "LUCRO" ? "o custo novo mantém o preço" : "o custo novo mantém o LBV"}${l.base ? " · a tabela usa outra como base" : ""}${l.indexado === "S" ? ` · indexado (índice ${Number(l.indice).toLocaleString("pt-BR")})` : ""}</p>
        <table><thead><tr><th>Campo</th><th class="num rp-ocultar-celular">Hoje</th><th class="num">Novo</th></tr></thead>
        <tbody>${CAMPOS_LINHA.map(linhaCampo).join("")}</tbody></table>
        ${l.avisos && l.avisos.length ? `<div class="alert alert-warning py-1 mt-2 mb-0 small">${l.avisos.map(escapar).join("<br>")}</div>` : ""}
        <p class="small text-muted mt-2 mb-0 text-left">Mude um campo e clique em "Recalcular" para ver os demais (como no desktop: preço recalcula o LBV, LBV e LBC recalculam o preço, custo segue a regra da linha).</p>
    </div>`;
}

/** Ajustes da linha: um por campo digitado diferente do valor atual da prévia. */
function ajustesDaEdicao(l) {
    const novos = [];
    const erros = [];
    $(".rp-campo").each(function () {
        const campo = $(this).data("campo");
        const c = CAMPOS_LINHA.find((x) => x.campo === campo);
        if (c.data) {
            const v = $(this).val() || "";
            if (v !== (l.depois.validade || "")) novos.push({ ajuste: c.ajuste, data: v, alcance: [l.chave], linha: l.codigo });
            return;
        }
        const v = num($(this).val());
        if (v === undefined) return;
        if (Number.isNaN(v) || v < 0) { erros.push(`${c.rotulo}: valor inválido`); return; }
        const atual = Number(l.depois[campo] || 0);
        if (Math.abs(v - atual) > (c.casas ? 0.0005 : 0.00005)) novos.push({ ajuste: c.ajuste, modo: c.modo || (c.casas ? "percentual" : "valor"), valor: v, alcance: [l.chave], linha: l.codigo });
    });
    return { novos, erros };
}

async function linhaCom(chave, lista) {
    const r = await api_requisicao("POST", "/preco/reajuste/previa", { ...corpo(), ajustes: lista, chaves: [chave], localizar: "", somente_alteradas: 0, limit: 1 });
    if (!r.ok) { avisarErroApi(r, "Não foi possível recalcular a linha"); return null; }
    return (r.dados.data || [])[0] || null;
}

async function editarLinha(chave) {
    let l = linhas.get(String(chave));
    if (!l) return;
    let pendentes = [];
    const mostrar = () => Swal.fire({
        title: `${escapar(l.codigo)} - ${escapar(l.descricao)}`,
        html: htmlEdicao(l),
        width: 720,
        showCancelButton: true,
        showDenyButton: true,
        confirmButtonText: "Usar na prévia",
        denyButtonText: "Recalcular",
        cancelButtonText: "Fechar",
        confirmButtonColor: "#3d5170",
        denyButtonColor: "#06afa8",
        preDeny: () => {
            const { erros } = ajustesDaEdicao(l);
            if (erros.length) { Swal.showValidationMessage(erros.join("; ")); return false; }
            return true;
        },
        preConfirm: () => {
            const { erros } = ajustesDaEdicao(l);
            if (erros.length) { Swal.showValidationMessage(erros.join("; ")); return false; }
            return true;
        },
        didOpen: () => $(".rp-campo").first().trigger("focus"),
    }).then(async (r) => {
        if (r.isDismissed) return;
        const { novos } = ajustesDaEdicao(l);
        pendentes = [...pendentes, ...novos];
        if (r.isDenied) {
            const nova = await linhaCom(l.chave, [...ajustes, ...pendentes]);
            if (nova) l = nova;
            mostrar();
            return;
        }
        if (pendentes.length) mudarAjustes([...ajustes, ...pendentes]);
    });
    mostrar();
}

/* ---------------------------------------------------------------- planilha */

async function importarPlanilha(arquivo) {
    const tabela = $("#filtro_tabela").val();
    if (!tabela) return avisarPendencias([{ foco: "#filtro_tabela", texto: "Escolha a tabela de preços antes de importar a planilha" }]);
    if ($("#filtro_unidade_modo").val() === "U" && !$("#filtro_unidade").val()) return avisarPendencias([{ foco: "#filtro_unidade", texto: "Escolha a unidade de medida" }]);
    if (!(await confirmarDescarte())) return;
    const dados = new FormData();
    dados.append("arquivo", arquivo);
    dados.append("tabela", tabela);
    dados.append("filtros", JSON.stringify({ unidade_modo: $("#filtro_unidade_modo").val(), unidade: $("#filtro_unidade").val() || "" }));
    Swal.fire({ title: "Conferindo a planilha...", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    const resposta = await fetch(`${window.base_url || ""}/purchase/price_adjustment/planilha`, { method: "POST", body: dados, headers: { "X-Requested-With": "XMLHttpRequest" } }).catch(() => null);
    const r = resposta ? await resposta.json().catch(() => null) : null;
    if (!resposta || !resposta.ok || !r || !r.linhas) {
        Swal.fire({ icon: resposta && resposta.status === 403 ? "warning" : "error", title: "Não foi possível usar a planilha", html: (r && r.message) || "Tente de novo em instantes.", confirmButtonColor: "#3d5170" });
        return;
    }
    const cor = { aplicada: "success", sem_alteracao: "secondary", ignorada: "warning" };
    const nome = { aplicada: "Aplicada", sem_alteracao: "Sem alteração", ignorada: "Ignorada" };
    const s = r.resumo;
    const ok = await Swal.fire({
        icon: s.aplicadas ? "info" : "warning",
        title: "Conferência da planilha",
        width: 860,
        html: `<p class="mb-2">${s.linhas} linha(s): <strong>${s.aplicadas} aplicada(s)</strong>, ${s.sem_alteracao} sem alteração, ${s.ignoradas} ignorada(s). Colunas: ${escapar(r.colunas.join(", "))}.</p>
            ${r.colunas_ignoradas && r.colunas_ignoradas.length ? `<p class="small text-muted mb-2">Colunas não reconhecidas (ignoradas): ${escapar(r.colunas_ignoradas.join(", "))}</p>` : ""}
            <div class="rp-conferencia"><table><thead><tr><th>Linha</th><th>Produto</th><th>Situação</th><th>Detalhe</th></tr></thead><tbody>
            ${r.linhas.map((l) => `<tr><td>${l.linha}</td><td>${escapar(l.id)}${l.descricao ? `<div class="grid-subtitulo">${escapar(l.descricao)}</div>` : ""}</td>
                <td><span class="badge badge-${cor[l.situacao]}">${nome[l.situacao]}</span></td><td>${escapar(l.motivo)}${l.avisos.length ? `<div class="text-warning small">${l.avisos.map(escapar).join("<br>")}</div>` : ""}</td></tr>`).join("")}
            </tbody></table></div>
            <p class="small text-muted mt-2 mb-0">Nada foi gravado: os valores entram na prévia e você confere antes de efetivar.</p>`,
        showCancelButton: true,
        confirmButtonText: s.aplicadas ? "Ver na prévia" : "Fechar",
        showConfirmButton: true,
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#3d5170",
    });
    if (!ok.isConfirmed || !s.aplicadas) return;
    const filtros = { unidade_modo: $("#filtro_unidade_modo").val(), unidade: $("#filtro_unidade").val() || "", situacao: "T", codigos: r.codigos };
    carga = { tabela, tabela_descricao: $("#filtro_tabela option:selected").text(), filtros, descricao: `planilha ${arquivo.name} (${r.codigos.length} produto(s))` };
    ajustes = r.ajustes;
    $("#localizar").val("");
    $("#so_alteradas").prop("checked", false);
    mostrarCards();
    atualizarDependentes();
    desenharAjustes();
    montarGrid();
    $("#card_previa")[0].scrollIntoView({ behavior: "smooth", block: "start" });
}

/* ---------------------------------------------------------------- efetivar */

function irParaLog() {
    try {
        const hoje = new Date();
        const dia = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}-${String(hoje.getDate()).padStart(2, "0")}`;
        sessionStorage.setItem("log_usuario_filtros", JSON.stringify({ texto: "reajuste de preços", data_inicio: dia, data_fim: "", usuario_id: "", tabela: "cad_prod", acao: "A" }));
    } catch (e) { /* armazenamento indisponível */ }
}

async function efetivar() {
    if (!carga) return avisarPendencias([{ foco: "#filtro_tabela", texto: "Escolha a tabela e carregue os produtos" }]);
    if (!ajustes.length) return avisarPendencias([{ foco: "#lote_ajuste", texto: "Faça ao menos um ajuste na prévia (em lote, na linha ou pela planilha)" }]);
    const rr = await api_requisicao("POST", "/preco/reajuste/previa", { ...corpo(), localizar: "", somente_alteradas: 1, resumo: 1, limit: 1 });
    if (!rr.ok) return avisarErroApi(rr, "Não foi possível montar o resumo");
    const s = rr.dados.resumo;
    if (!s.alteradas) {
        Swal.fire({ icon: "info", title: "Nada a gravar", text: "Os ajustes não mudam nenhum valor dos produtos carregados.", confirmButtonColor: "#3d5170" });
        return;
    }
    const dependentes = !$("#opcao_dependentes").hasClass("d-none") && $("#atualizar_dependentes").is(":checked");
    const lista = (itens) => itens.filter(Boolean).map((t) => `<li>${t}</li>`).join("");
    const confirmacao = await Swal.fire({
        icon: "question",
        title: "Efetivar o reajuste?",
        width: 640,
        html: `<ul class="text-left mb-2">${lista([
            `<strong>${s.produtos.toLocaleString("pt-BR")} produto(s)</strong> na tabela <strong>${escapar(carga.tabela_descricao)}</strong>`,
            s.precos_alterados ? `${s.precos_alterados} preço(s)${s.variacao_media !== null ? `, variação média de ${s.variacao_media > 0 ? "+" : ""}${s.variacao_media.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%` : ""}` : "",
            s.custos_alterados ? `${s.custos_alterados} custo(s): as outras tabelas desses produtos seguem a regra de ajuste de cada uma` : "",
            s.promocoes_alteradas ? `${s.promocoes_alteradas} promoção(ões)` : "",
            s.descontos_alterados ? `${s.descontos_alterados} desconto(s) máximo(s) da unidade` : "",
            s.margens_alteradas ? `${s.margens_alteradas} troca(s) de margens adicionais (só nesta tabela)` : "",
            s.dependentes.length ? (dependentes
                ? `Tabelas dependentes atualizadas: ${s.dependentes.map((d) => `${escapar(d.descricao)} (${escapar(d.reajuste)})`).join(", ")}`
                : `Tabelas dependentes <strong>não</strong> serão atualizadas: ${s.dependentes.map((d) => escapar(d.descricao)).join(", ")}`) : "",
            $("#ajustar_compostos").is(":checked") && s.custos_alterados ? "Os produtos compostos que usam esses produtos também terão custo e preços ajustados" : "",
            s.avisos ? `<span class="text-warning">${s.avisos} linha(s) com aviso (veja o ícone na grid)</span>` : "",
        ])}</ul>
        <p class="small text-muted mb-0">${s.segundo_plano ? `Acima de ${s.limite_na_hora.toLocaleString("pt-BR")} produtos o reajuste vai para segundo plano e o sino avisa quando terminar.` : "É tudo ou nada: se algum produto falhar, nada é gravado."} Cada produto fica com o registro no histórico.</p>`,
        showCancelButton: true,
        confirmButtonText: "Efetivar",
        cancelButtonText: "Revisar",
        confirmButtonColor: "#3d5170",
        focusCancel: true,
    });
    if (!confirmacao.isConfirmed) return;
    const $botao = $("#btnEfetivar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');
    const resultado = await api_requisicao("POST", "/preco/reajuste", corpo());
    $botao.prop("disabled", false);
    if (!resultado.ok) { atualizarBotoes(); return avisarErroApi(resultado, "Não foi possível efetivar o reajuste"); }
    const r = resultado.dados || {};
    if (!r.segundo_plano && Array.isArray(r.itens)) {
        ultimoResultado = await salvarEstado({ itens: r.itens, tabela: r.tabela, custos_bloqueados: !podeCustos() });
    }
    const base = window.base_url || "";
    Swal.fire({
        icon: r.segundo_plano ? "info" : "success",
        title: r.segundo_plano ? "Em segundo plano" : "Reajuste efetivado",
        html: `<p class="mb-2">${escapar(r.message)}</p>${r.compostos ? `<p class="mb-2">${r.compostos} produto(s) composto(s) ajustado(s).</p>` : ""}
            ${ultimoResultado && !r.segundo_plano ? '<p class="mb-2">O resultado pode ser exportado em Exportar &gt; Resultado da última efetivação.</p>' : ""}
            <p class="small mb-0">O que mudou em cada produto fica no histórico do cadastro e em
            <a ${linkPermitido(`${base}/param/user_log`, "log")} id="link_log_usuario">Parâmetros &gt; Log de usuário</a>.</p>`,
        confirmButtonColor: "#3d5170",
        didOpen: () => $("#link_log_usuario").on("click", irParaLog),
    });
    ajustes = [];
    desenharAjustes();
    grid.column(0).checkboxes.deselectAll();
    recarregar();
}

/* ---------------------------------------------------------------- tela */

$(async function () {
    if (!(await carregarOpcoes())) return;

    filtroAvancado = criarFiltroAvancado({
        tela: "produtos",
        catalogo: "/produto/cadastro/filtros",
        nomeSingular: "produto",
        nomePlural: "produtos",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: async (definicao) => {
            const tabela = $("#filtro_tabela").val();
            if (!tabela) return null;
            const r = await api_requisicao("POST", "/preco/reajuste/previa", { tabela, filtros: { ...filtrosDaCarga(), avancado: JSON.stringify(definicao) }, ajustes: [], somente_total: 1 });
            return r.ok ? Number(r.dados.total) : null;
        },
        aoAplicar: guardarFiltros,
    });
    let avancadoSalvo = null;
    try { avancadoSalvo = JSON.parse(sessionStorage.getItem(CHAVE_AVANCADO) || "null"); } catch (e) { avancadoSalvo = null; }
    [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(avancadoSalvo), carregarColunasGrid("reajuste_precos")]);
    restaurarFiltros();
    $("#grupo_unidade").toggleClass("d-none", $("#filtro_unidade_modo").val() !== "U");

    $("#filtro_unidade_modo").on("change", function () { $("#grupo_unidade").toggleClass("d-none", $(this).val() !== "U"); guardarFiltros(); });
    $("#filtros-reajuste").on("change", "select, input", guardarFiltros);
    $("#filtro_texto, #filtro_ncm, #filtro_ident1, #filtro_ident2").on("keydown", (e) => { if (e.key === "Enter") carregar(); });
    $("#btnCarregar").on("click", carregar);
    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto, #filtro_ncm, #filtro_ident1, #filtro_ident2, #filtro_nota, #filtro_nota_texto").val("");
        $("#filtro_marca, #filtro_grupo, #filtro_subgrupo, #filtro_categoria, #filtro_unidade").val("").trigger("change.select2");
        $("#filtro_nivel").val("");
        $("#filtro_unidade_modo").val("S").trigger("change");
        $("#filtro_situacao").val("S");
        $("#filtro_so_preco, #filtro_so_promocao").prop("checked", false);
        guardarFiltros();
        $("#filtro_texto").trigger("focus");
    });
    $("#btnBuscarNota").on("click", () => abrirBusca({
        titulo: "NF de entrada",
        endpoint: "/preco/reajuste/notas",
        placeholder: "Número da nota ou fornecedor",
        item: (n) => ({
            codigo: n.codigo, titulo: `NF ${n.numero}${n.serie ? `-${n.serie}` : ""} · ${dataBr(n.data)}`, subtitulo: n.fornecedor || "",
            detalhes: [{ icone: "fa-exchange-alt", texto: n.transacao }, { icone: "fa-box", texto: `${n.produtos} produto(s)` }, { icone: "fa-dollar-sign", texto: moeda(n.total, 2) }, { icone: "fa-building", texto: `Empresa ${n.filial}` }],
        }),
        aoSelecionar: (n) => { $("#filtro_nota").val(n.codigo); $("#filtro_nota_texto").val(`${n.numero}${n.serie ? `-${n.serie}` : ""} · ${n.fornecedor || ""}`); guardarFiltros(); },
        aoLimpar: () => { $("#filtro_nota, #filtro_nota_texto").val(""); guardarFiltros(); },
        temValor: () => !!$("#filtro_nota").val(),
    }));

    $("#lote_ajuste").on("change", function () {
        const def = ajusteDef($(this).val());
        if (def && def.custo && !podeCustos()) { avisoAcesso("custos"); $(this).val(""); }
        atualizarFormularioLote();
    });
    $("#lote_modo").on("change", atualizarRotuloValor);
    $("#lote_valor").on("keydown", (e) => { if (e.key === "Enter") aplicarLote(); });
    $("#btnAplicarLote").on("click", aplicarLote);
    $("#lista_ajustes").on("click", "#btnDesfazer", () => mudarAjustes(ajustes.slice(0, -1)));
    $("#lista_ajustes").on("click", "#btnDesfazerTodos", () => mudarAjustes([]));
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "reajuste_precos", estado: colunasGrid, aoAplicar: montarGrid }));
    let temporizador = null;
    $("#localizar").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 350); });
    $("#so_alteradas").on("change", recarregar);

    $("#grid-reajuste").on("click", "#datatable-reajuste tbody tr", function (e) {
        if ($(e.target).closest("td.dt-checkboxes-cell, a, input, .dtr-control, [data-sem-permissao]").length) return;
        const dados = grid.row(this).data();
        if (dados) editarLinha(String(dados[0]));
    });

    $("#btnImportar").on("click", () => $("#arquivo_planilha").val("").trigger("click"));
    $("#arquivo_planilha").on("change", function () { if (this.files && this.files[0]) importarPlanilha(this.files[0]); });
    $("#btnModelo").on("click", async (e) => {
        e.preventDefault();
        if (carga) await salvarEstado();
        location.href = `${window.base_url || ""}/purchase/price_adjustment/modelo${carga ? `?estado=${ESTADO_ID}` : ""}`;
    });

    $(".btn-exportar").on("click", async function (e) {
        e.preventDefault();
        if (!carga) return avisarPendencias([{ foco: "#filtro_tabela", texto: "Carregue os produtos antes de exportar a prévia" }]);
        if (!(await salvarEstado())) { toastr["error"]("Não foi possível preparar a exportação. Tente de novo."); return; }
        const formato = $(this).data("formato");
        const params = new URLSearchParams({ estado: ESTADO_ID, origem: "previa", so_alteradas: $("#so_alteradas").is(":checked") ? "1" : "0" });
        abrirExportacao({ url: `${window.base_url || ""}/purchase/price_adjustment/exportar/${formato}?${params}`, formato, total: totalCarga, titulo: "Prévia do reajuste de preços" });
    });
    $(".btn-exportar-resultado").on("click", function (e) {
        e.preventDefault();
        if (!ultimoResultado) {
            Swal.fire({ icon: "info", title: "Sem resultado ainda", text: "Efetive um reajuste nesta tela para exportar o resultado (o reajuste em segundo plano fica registrado no histórico de cada produto e no Log de usuário).", confirmButtonColor: "#3d5170" });
            return;
        }
        const formato = $(this).data("formato");
        abrirExportacao({ url: `${window.base_url || ""}/purchase/price_adjustment/exportar/${formato}?estado=${ESTADO_ID}r&origem=resultado`, formato, total: 1, titulo: "Resultado do reajuste de preços" });
    });

    $("#btnEfetivar").on("click", (e) => { if (!e.currentTarget.hasAttribute("data-sem-permissao")) efetivar(); });
    $("#btnRecomecar").on("click", async () => {
        if (!(await confirmarDescarte())) return;
        ajustes = [];
        desenharAjustes();
        if (grid) { grid.column(0).checkboxes.deselectAll(); recarregar(); }
        window.scrollTo({ top: 0, behavior: "smooth" });
    });
    $("#atualizar_dependentes").on("change", recarregar);

    window.addEventListener("beforeunload", (e) => {
        if (ajustes.length) { e.preventDefault(); e.returnValue = ""; }
    });

    atualizarFormularioLote();
    desenharAjustes();
    $("#filtro_tabela").trigger("focus");
});
