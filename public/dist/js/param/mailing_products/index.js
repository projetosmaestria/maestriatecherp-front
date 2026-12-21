import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { buscarProduto, textoProduto } from "../../helpers/buscas/produto.js";
import { buscarVenda, textoVenda } from "../../helpers/buscas/venda.js";
import { buscarNota, textoNota } from "../../helpers/buscas/nota.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarGrid, MAX_DADOS } from "./grid.js";
import { abrirEtiquetasProdutos } from "./etiquetas.js";

/*
 * Parâmetros > Mala direta de produtos (TForm_EtiqProdutos do desktop, Utilitários > Etiquetas > Produtos): linhas do
 * cadastro (grupo/subgrupo, marca, grade, situação, indexado) com as cópias por um número fixo ou pelo estoque atual,
 * geral ou real, ou os itens de um orçamento, pedido, nota de saída ou lote de montagem com as cópias pela quantidade;
 * produtos acrescentados um a um com unidade, tabela, série/lote e referência; impressão pelo motor de etiquetas
 * (origem PRODUTO). API: GET /mala_direta/produtos(/opcoes|/linha|/produto/:id/opcoes) e POST /etiquetas/gerar, com a 023.01.
 */

const CHAVE_FILTROS = "mala_direta_produtos_filtros";
const DOCUMENTOS = { ORCAMENTO: "Número do orçamento", PEDIDO: "Número do pedido", FATURAMENTO: "Nota fiscal de saída", LOTE_MONTAGEM: "Código do lote de montagem" };
const qtd = (n) => Number(n || 0).toLocaleString("pt-BR");
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const opcao = (valor, texto, extra = "") => `<option value="${escapar(valor)}" ${extra}>${escapar(texto)}</option>`;

let grid = null;
let opcoes = null;
// Filtros e setor da lista que está na grid (a impressão e a exportação usam os mesmos)
let listaAtual = null;

const origem = () => $("#filtro_origem").val() || "CADASTRO";
const doDocumento = () => origem() !== "CADASTRO";

// ------------------------------------------------------------------ filtros
function lerFiltros() {
    const cadastro = !doDocumento();
    const f = {
        origem: origem(),
        documento: cadastro ? "" : $("#filtro_documento").val() || "",
        texto: cadastro ? $("#filtro_texto").val().trim() : "",
        copias: $("#filtro_copias").val() || "",
        copias_fixo: $("#filtro_copias").val() === "FIXO" ? $("#filtro_copias_fixo").val() || "1" : "",
        setor: $("#filtro_setor").val() || "",
    };
    if (cadastro) {
        Object.assign(f, {
            grupo: $("#filtro_grupo").val() || "",
            subgrupo: $("#filtro_grupo").val() ? $("#filtro_subgrupo").val() || "" : "",
            marca: $("#filtro_marca").val() || "",
            grade: $("#filtro_grade").val() || "",
            situacao: $("#filtro_situacao").val() || "TODOS",
            indexado: $("#filtro_indexado").val() || "TODOS",
            tabela: $("#filtro_tabela").val() || "",
            ordem: $("#filtro_ordem").val() || "DESCRICAO",
        });
    }
    return Object.fromEntries(Object.entries(f).filter(([, v]) => v !== ""));
}

/** Texto dos filtros (resumo da barra e da exportação). */
function descreverFiltros() {
    const f = lerFiltros();
    const partes = [];
    const textoDe = (sel) => $(`${sel} option:selected`).text();
    if (f.origem !== "CADASTRO") partes.push(f.documento ? $("#filtro_documento_texto").val() : `${textoDe("#filtro_origem")} (informe o documento)`);
    if (f.texto) partes.push(`Busca: "${f.texto}"`);
    if (f.grupo) partes.push(`Grupo ${textoDe("#filtro_grupo")}${f.subgrupo ? ` / ${textoDe("#filtro_subgrupo")}` : ""}`);
    if (f.marca) partes.push(`Marca ${textoDe("#filtro_marca")}`);
    if (f.grade) partes.push(`Grade ${textoDe("#filtro_grade")}`);
    if (f.situacao && f.situacao !== "TODOS") partes.push(f.situacao === "S" ? "Ativos" : "Inativos");
    if (f.indexado && f.indexado !== "TODOS") partes.push(f.indexado === "S" ? "Indexados" : "Não indexados");
    if (f.setor) partes.push(`Setor ${textoDe("#filtro_setor")}`);
    if (f.tabela && Number(f.tabela) !== Number(opcoes.tabela_padrao)) partes.push(`Tabela ${textoDe("#filtro_tabela")}`);
    partes.push(`Cópias: ${f.copias === "FIXO" ? `${f.copias_fixo} por linha` : textoDe("#filtro_copias").toLowerCase()}`);
    return partes;
}

function contarMaisFiltros() {
    const cadastro = !doDocumento();
    let n = 0;
    if (cadastro) {
        n += ["#filtro_grupo", "#filtro_marca", "#filtro_grade"].filter((s) => $(s).val()).length;
        n += $("#filtro_situacao").val() !== "TODOS" ? 1 : 0;
        n += $("#filtro_indexado").val() !== "TODOS" ? 1 : 0;
        n += $("#filtro_tabela").val() && Number($("#filtro_tabela").val()) !== Number(opcoes.tabela_padrao) ? 1 : 0;
        n += $("#filtro_ordem").val() !== "DESCRICAO" ? 1 : 0;
    }
    n += $("#filtro_setor").val() && Number($("#filtro_setor").val()) !== Number(opcoes.setor_padrao) ? 1 : 0;
    $("#qtd_mais_filtros").text(n).toggleClass("d-none", !n);
    $("#resumo_filtros").text(descreverFiltros().join(" · "));
}

/** Mostra os campos da origem: busca e filtros do cadastro ou o documento; cópias aceitas por ela. */
function aplicarOrigem({ manterCopias = false } = {}) {
    const doc = doDocumento();
    $(".grupo-cadastro").toggleClass("d-none", doc);
    $(".grupo-documento").toggleClass("d-none", !doc);
    if (doc) {
        $("#rotulo_documento").text(DOCUMENTOS[origem()]);
        // A nota é escolhida na busca (o código interno não é o número da NF); os demais aceitam o número digitado
        const busca = origem() === "FATURAMENTO";
        $("#filtro_documento_texto").prop("readonly", busca).attr("placeholder", busca ? "Clique para procurar a nota" : "Digite o número ou procure");
    }
    const aceitas = opcoes.copias_da_origem[doc ? "DOCUMENTO" : "CADASTRO"];
    const atual = $("#filtro_copias").val();
    $("#filtro_copias").html(opcoes.copias.filter((c) => aceitas.includes(c.valor)).map((c) => opcao(c.valor, c.rotulo)).join(""));
    $("#filtro_copias").val(manterCopias && aceitas.includes(atual) ? atual : aceitas[0]);
    aplicarCopias();
}

function aplicarCopias() {
    const fixo = $("#filtro_copias").val() === "FIXO";
    $("#filtro_copias_fixo").toggleClass("d-none", !fixo);
}

function definirDocumento(codigo, texto) {
    $("#filtro_documento").val(codigo || "");
    $("#filtro_documento_texto").val(codigo ? texto : "");
    contarMaisFiltros();
}

function procurarDocumento() {
    const comum = {
        aoSelecionar: (r) => definirDocumento(r.codigo, origem() === "FATURAMENTO" ? textoNota(r) : textoVenda(r, origem() === "ORCAMENTO" ? "orcamentos" : "pedidos")),
        aoLimpar: () => definirDocumento("", ""),
        temValor: () => !!$("#filtro_documento").val(),
    };
    if (origem() === "FATURAMENTO") return buscarNota({ titulo: "Produtos da nota de saída", params: {}, ...comum });
    if (origem() === "ORCAMENTO") return buscarVenda({ tela: "orcamentos", titulo: "Produtos do orçamento", params: {}, ...comum });
    if (origem() === "PEDIDO") return buscarVenda({ tela: "pedidos", titulo: "Produtos do pedido", params: {}, ...comum });
    $("#filtro_documento_texto").trigger("focus");
    return toastr["info"]("Digite o código do lote de montagem.");
}

function preencherSubgrupos() {
    const grupo = opcoes.grupos.find((g) => String(g.codigo) === String($("#filtro_grupo").val()));
    $("#filtro_subgrupo").html(opcao("", "Todos") + (grupo ? grupo.subgrupos.map((s) => opcao(s.codigo, s.nome)).join("") : "")).prop("disabled", !grupo);
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({ ...lerFiltros(), documento_texto: $("#filtro_documento_texto").val() }));
    } catch (e) { /* armazenamento indisponível */ }
}

function restaurarFiltros() {
    let s = null;
    try { s = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { s = null; }
    if (!s) return false;
    if (s.origem && opcoes.origens.some((o) => o.valor === s.origem)) $("#filtro_origem").val(s.origem);
    aplicarOrigem();
    if (s.copias) $("#filtro_copias").val(s.copias);
    if (!$("#filtro_copias").val()) aplicarOrigem();
    aplicarCopias();
    $("#filtro_copias_fixo").val(s.copias_fixo || 1);
    $("#filtro_texto").val(s.texto || "");
    if (s.documento) definirDocumento(s.documento, s.documento_texto || s.documento);
    ["situacao", "indexado", "ordem", "setor"].forEach((c) => { if (s[c] !== undefined) $(`#filtro_${c}`).val(s[c]); });
    if (s.tabela && opcoes.pode_trocar_tabela) $("#filtro_tabela").val(s.tabela);
    ["grupo", "marca", "grade"].forEach((c) => $(`#filtro_${c}`).val(s[c] || "").trigger("change.select2"));
    preencherSubgrupos();
    if (s.subgrupo) $("#filtro_subgrupo").val(s.subgrupo).trigger("change.select2");
    return true;
}

function limparFiltros() {
    $("#filtro_origem").val("CADASTRO");
    $("#filtro_texto").val("");
    definirDocumento("", "");
    aplicarOrigem();
    $("#filtro_copias_fixo").val(1);
    $("#filtro_situacao").val("TODOS");
    $("#filtro_indexado").val("TODOS");
    $("#filtro_ordem").val("DESCRICAO");
    $("#filtro_setor").val(opcoes.setor_padrao || "");
    $("#filtro_tabela").val(opcoes.tabela_padrao || "");
    $("#filtro_grupo, #filtro_marca, #filtro_grade").val("").trigger("change.select2");
    preencherSubgrupos();
    try { sessionStorage.removeItem(CHAVE_FILTROS); } catch (e) { /* armazenamento indisponível */ }
    contarMaisFiltros();
}

// ------------------------------------------------------------------ opções
function preencherOpcoes(o) {
    $("#filtro_origem").html(o.origens.map((x) => opcao(x.valor, x.rotulo)).join(""));
    $("#filtro_grupo").append(o.grupos.map((g) => opcao(g.codigo, `${g.codigo} - ${g.nome}`)).join(""));
    $("#filtro_marca").append(o.marcas.map((m) => opcao(m.codigo, `${m.codigo} - ${m.nome}`)).join(""));
    $("#filtro_grade").append(o.grades.map((g) => opcao(g.codigo, `${g.codigo} - ${g.nome}`)).join(""));
    $("#filtro_ordem").html(o.ordens.map((x) => opcao(x.valor, x.rotulo)).join(""));
    $("#filtro_setor").html(opcao("", "Meus setores (soma)") + o.setores.map((s) => opcao(s.codigo, `${s.codigo} - ${s.nome}${s.empresa ? ` · empresa ${s.empresa}` : ""}`)).join(""));
    $("#filtro_setor").val(o.setor_padrao || "");
    $("#filtro_tabela").html(o.tabelas.map((t) => opcao(t.codigo, `${t.codigo} - ${t.descricao}`)).join(""));
    $("#filtro_tabela").val(o.tabela_padrao || "").prop("disabled", !o.pode_trocar_tabela);
    $("#ajuda_tabela").text(o.pode_trocar_tabela ? "As linhas dos documentos usam a tabela de cada item." : "Sua tabela padrão. Outra tabela exige a permissão 017.36.");
    const select2 = (sel, placeholder) => $(sel).select2({ theme: "bootstrap4", language: "pt-BR", width: "100%", placeholder, allowClear: true });
    select2("#filtro_grupo", "Todos");
    select2("#filtro_subgrupo", "Todos");
    select2("#filtro_marca", "Todas");
    select2("#filtro_grade", "Todas");
}

// ------------------------------------------------------------------ lista
function atualizarResumo() {
    const c = grid.contagem();
    if (c.total || listaAtual) {
        $("#mala_resumo").html(`<b>${qtd(c.total)}</b> linha${c.total === 1 ? "" : "s"} na lista · <b>${qtd(c.marcados)}</b> marcada${c.marcados === 1 ? "" : "s"} · ${qtd(c.etiquetas)} etiqueta${c.etiquetas === 1 ? "" : "s"} (com as cópias)${listaAtual && listaAtual.resumo ? ` · ${escapar(listaAtual.resumo)}` : ""}`);
    }
    $("#btnImprimirEtiquetas, #btnPreencherMarcados, #btnRemoverMarcados").prop("disabled", !c.marcados);
}

async function pesquisar() {
    const filtros = lerFiltros();
    if (filtros.origem !== "CADASTRO" && !filtros.documento) {
        procurarDocumento();
        return toastr["warning"](`Informe: ${DOCUMENTOS[filtros.origem].toLowerCase()}.`);
    }
    guardarFiltros();
    contarMaisFiltros();
    const $b = $("#btnPesquisar").prop("disabled", true);
    const r = await api_requisicao("GET", `/mala_direta/produtos?${new URLSearchParams(filtros).toString()}`);
    $b.prop("disabled", false);
    if (!r.ok) return avisarErroApi(r, "Não foi possível listar os produtos");
    listaAtual = { filtros, setor: r.dados.setor || filtros.setor || "", resumo: r.dados.resumo || "" };
    grid.trocar(r.dados.data);
    atualizarResumo();
    (r.dados.avisos || []).forEach((a) => toastr["warning"](a));
    if (!r.dados.data.length) toastr["info"](filtros.origem === "CADASTRO" ? "Nenhum produto atende aos filtros (com estoque, quando as cópias são pelo estoque)." : "O documento não tem produtos para etiquetar.");
}

// ------------------------------------------------------------------ produto avulso
function htmlProdutoAvulso(p) {
    const tabelas = opcoes.tabelas.map((t) => opcao(t.codigo, `${t.codigo} - ${t.descricao}`, Number(t.codigo) === Number($("#filtro_tabela").val() || opcoes.tabela_padrao) ? "selected" : "")).join("");
    const unidades = p.unidades.map((u) => opcao(u.sigla, `${u.sigla}${u.base ? " (padrão)" : ""}`, u.base ? "selected" : "")).join("");
    return `
        <div class="form-row text-left">
            <div class="form-group col-6"><label for="pa_unidade">Unidade</label><select id="pa_unidade" class="form-control">${unidades || opcao("", "Padrão")}</select></div>
            <div class="form-group col-6"><label for="pa_tabela">Tabela de preços</label><select id="pa_tabela" class="form-control" ${opcoes.pode_trocar_tabela ? "" : "disabled"}>${tabelas}</select></div>
            ${p.controla_lote === "S" ? `<div class="form-group col-12"><label for="pa_lote">Série/lote</label><select id="pa_lote" class="form-control">${opcao("", "Sem série/lote")}${p.lotes.map((l) => opcao(l.id, l.texto)).join("")}</select></div>` : ""}
            ${p.referencias.length ? `<div class="form-group col-12"><label for="pa_referencia">Referência</label><select id="pa_referencia" class="form-control">${opcao("", "Sem referência")}${p.referencias.map((x) => opcao(x.id, x.texto)).join("")}</select></div>` : ""}
            <div class="form-group col-6"><label for="pa_quantidade">Quantidade</label><input type="text" id="pa_quantidade" class="form-control" value="1" inputmode="decimal"></div>
            <div class="form-group col-6"><label for="pa_copias">Cópias</label><input type="number" id="pa_copias" class="form-control" value="1" min="1" max="${opcoes.max_copias}"></div>
            <div class="form-group col-12"><label for="pa_dados">Dados adicionais</label><input type="text" id="pa_dados" class="form-control" maxlength="${MAX_DADOS}"></div>
        </div>`;
}

/** Acrescenta um produto com unidade, tabela, série/lote e referência (o "Produto" + Enter do desktop). */
function acrescentarProduto() {
    buscarProduto({
        titulo: "Acrescentar produto à lista",
        params: { ativo: "S" },
        aoSelecionar: async (p) => {
            const o = await api_requisicao("GET", `/mala_direta/produtos/produto/${encodeURIComponent(p.codigo)}/opcoes`);
            if (!o.ok) return avisarErroApi(o, "Não foi possível abrir o produto");
            const escolha = await Swal.fire({
                title: textoProduto(p),
                html: htmlProdutoAvulso(o.dados),
                focusConfirm: false, showCancelButton: true, confirmButtonText: "Acrescentar", cancelButtonText: "Cancelar", confirmButtonColor: "#375265",
                preConfirm: () => {
                    const copias = parseInt($("#pa_copias").val(), 10);
                    const quantidade = Number(String($("#pa_quantidade").val()).replace(",", "."));
                    if (!(copias >= 1 && copias <= opcoes.max_copias)) return Swal.showValidationMessage(`Cópias entre 1 e ${opcoes.max_copias}.`);
                    if (!(quantidade >= 0)) return Swal.showValidationMessage("Quantidade inválida.");
                    return {
                        produto: o.dados.produto, unidade: $("#pa_unidade").val() || "", tabela: $("#pa_tabela").val() || "",
                        lote: $("#pa_lote").val() || "", referencia: $("#pa_referencia").val() || "",
                        quantidade, copias, dados_adicionais: ($("#pa_dados").val() || "").slice(0, MAX_DADOS),
                        setor: (listaAtual && listaAtual.setor) || $("#filtro_setor").val() || "",
                    };
                },
            });
            if (!escolha.isConfirmed) return;
            const q = Object.fromEntries(Object.entries(escolha.value).filter(([, v]) => v !== ""));
            const r = await api_requisicao("GET", `/mala_direta/produtos/linha?${new URLSearchParams(q).toString()}`);
            if (!r.ok) return avisarErroApi(r, "Não foi possível acrescentar o produto");
            if (!listaAtual) listaAtual = { filtros: null, setor: q.setor || "", resumo: "" };
            grid.acrescentar([r.dados], { dados: escolha.value.dados_adicionais });
            toastr["success"](`${textoProduto(p)} acrescentado à lista.`);
            atualizarResumo();
        },
    });
}

async function preencherMarcados() {
    const r = await Swal.fire({
        title: "Preencher nos marcados",
        html: `
            <p class="small text-muted">Os campos em branco ficam como estão em cada linha.</p>
            <div class="form-row text-left">
                <div class="form-group col-6"><label for="pm_copias">Cópias</label><input type="number" id="pm_copias" class="form-control" min="1" max="${opcoes.max_copias}"></div>
                <div class="form-group col-6"><label for="pm_quantidade">Quantidade</label><input type="text" id="pm_quantidade" class="form-control" inputmode="decimal"></div>
                <div class="form-group col-12"><label for="pm_dados">Dados adicionais</label><input type="text" id="pm_dados" class="form-control" maxlength="${MAX_DADOS}"></div>
            </div>`,
        focusConfirm: false, showCancelButton: true, confirmButtonText: "Preencher", cancelButtonText: "Cancelar", confirmButtonColor: "#375265",
        preConfirm: () => {
            const c = $("#pm_copias").val().trim();
            const q = $("#pm_quantidade").val().trim();
            const copias = c === "" ? null : Math.min(Math.max(parseInt(c, 10) || 1, 1), opcoes.max_copias);
            const quantidade = q === "" ? null : Number(q.replace(",", "."));
            if (quantidade !== null && !(quantidade >= 0)) return Swal.showValidationMessage("Quantidade inválida.");
            return { copias, quantidade, dados: $("#pm_dados").val() === "" ? null : $("#pm_dados").val().slice(0, MAX_DADOS) };
        },
    });
    if (r.isConfirmed) grid.preencherMarcados(r.value);
}

async function removerMarcados() {
    const c = grid.contagem();
    const r = await Swal.fire({
        icon: "question", title: "Remover da lista?", text: `${qtd(c.marcados)} linha${c.marcados === 1 ? "" : "s"} marcada${c.marcados === 1 ? "" : "s"} sai${c.marcados === 1 ? "" : "em"} da lista (nada é apagado do cadastro).`,
        showCancelButton: true, confirmButtonText: "Remover", cancelButtonText: "Cancelar", confirmButtonColor: "#375265",
    });
    if (!r.isConfirmed) return;
    grid.removerMarcados();
    atualizarResumo();
}

function imprimir() {
    const c = grid.contagem();
    abrirEtiquetasProdutos({
        registros: grid.registros(),
        setor: (listaAtual && listaAtual.setor) || $("#filtro_setor").val() || "",
        descricao: `${qtd(c.marcados)} linha${c.marcados === 1 ? "" : "s"} marcada${c.marcados === 1 ? "" : "s"} · ${qtd(c.etiquetas)} etiqueta${c.etiquetas === 1 ? "" : "s"}`,
    });
}

function exportar(formato) {
    const filtros = listaAtual && listaAtual.filtros ? listaAtual.filtros : lerFiltros();
    if (filtros.origem !== "CADASTRO" && !filtros.documento) return toastr["warning"](`Informe: ${DOCUMENTOS[filtros.origem].toLowerCase()}.`);
    const params = new URLSearchParams({ ...filtros, filtros_texto: descreverFiltros().join(" · ") }).toString();
    abrirExportacao({ url: `${base_url}/param/mailing_products/exportar/${formato}?${params}`, formato, total: grid.contagem().total, titulo: "Mala direta de produtos" });
}

// ------------------------------------------------------------------ início
$(async function () {
    const r = await api_requisicao("GET", "/mala_direta/produtos/opcoes");
    if (!r.ok) return avisarErroApi(r, "Não foi possível abrir a mala direta de produtos");
    opcoes = r.dados;
    grid = criarGrid({ aoMudar: atualizarResumo, maxCopias: opcoes.max_copias });
    preencherOpcoes(opcoes);
    aplicarOrigem();
    const restaurados = restaurarFiltros();
    contarMaisFiltros();
    if (restaurados && Number($("#qtd_mais_filtros").text()) > 0) $("#painel_mais_filtros").removeClass("d-none");

    $("#btnMaisFiltros").on("click", function () {
        const aberto = $("#painel_mais_filtros").toggleClass("d-none").is(":visible");
        $(this).attr("aria-expanded", aberto);
    });
    $("#filtro_origem").on("change", () => { definirDocumento("", ""); aplicarOrigem(); contarMaisFiltros(); });
    $("#filtro_copias").on("change", () => { aplicarCopias(); contarMaisFiltros(); });
    $("#filtro_copias_fixo").on("input change", contarMaisFiltros);
    $("#filtro_grupo").on("change", () => { preencherSubgrupos(); contarMaisFiltros(); });
    $("#painel_mais_filtros").on("change", "select", contarMaisFiltros);
    $("#btnPesquisar").on("click", pesquisar);
    $("#filtro_texto, #filtro_copias_fixo").on("keydown", (e) => { if (e.key === "Enter") pesquisar(); });
    $("#btnLimparFiltros").on("click", limparFiltros);

    $("#btnBuscarDocumento").on("click", procurarDocumento);
    $("#filtro_documento_texto").on("click", () => { if (origem() === "FATURAMENTO") procurarDocumento(); });
    $("#filtro_documento_texto").on("input", function () {
        if (origem() === "FATURAMENTO") return;
        this.value = this.value.replace(/\D/g, "").slice(0, 10);
        $("#filtro_documento").val(this.value);
        contarMaisFiltros();
    });
    $("#filtro_documento_texto").on("keydown", (e) => { if (e.key === "Enter") pesquisar(); });

    $("#btnAdicionarProduto").on("click", acrescentarProduto);
    $("#btnPreencherMarcados").on("click", preencherMarcados);
    $("#btnRemoverMarcados").on("click", removerMarcados);
    $("#btnImprimirEtiquetas").on("click", imprimir);
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        exportar($(this).data("formato"));
    });
});
