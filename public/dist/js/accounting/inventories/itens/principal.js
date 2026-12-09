import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirExportacao } from "../../../helpers/exportacao.js";
import { buscarProduto } from "../../../helpers/buscas/produto.js";
import { escapar, moeda, dataBr, base } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { itensMenu, ligarAcoes, abrirLivro, numeroInventario } from "../utils/acoes.js";
import { seloSituacao, textoTipoCusto, textoPeriodo, linkEditar } from "../utils/listagem.js";

/*
 * Itens do inventário: a digitação (edit, CONTABIL/DigitInvent.pas do desktop) e a consulta (view).
 *   - cabeçalho com a empresa, o período, o custo base, a situação e os totais;
 *   - grade paginada no servidor (GET /contabil_inventario/:id/itens) com busca e filtro de estoque;
 *   - na digitação: incluir produto (busca compartilhada de produto; se ele já estiver no inventário, altera), alterar a
 *     quantidade e o custo (PUT /:id/itens/:produto; quantidade maior que zero; produto indexado: o custo é informado sem
 *     o índice e a API grava multiplicado por ele) e remover os selecionados (DELETE /:id/itens/:produtos);
 *   - exportação dos itens, livro de inventário, Mais ações e o histórico de alterações.
 * Só o inventário aberto aceita a digitação; a API confere a situação e a permissão de novo (422/409/403).
 */

const ID = $("#id").val();
const EDITANDO = $("#modo").val() === "edit";
const LISTAGEM = () => base() + "/accounting/inventories";
// Colunas da grade (sem contar a caixa de seleção da digitação) que ordenam na API
const ORDENS = { 0: "codigo", 1: "descricao", 4: "quantidade", 6: "total" };
const DESLOCAMENTO = EDITANDO ? 1 : 0; // a digitação tem a caixa de seleção na primeira coluna

let registro = null;
let opcoes = { indice: 1, decimais: {} };
let tabela = null;
let itemAtual = null; // item aberto no modal ({ produto, descricao, unidade, indexado, fracionavel, ... }) e se é inclusão

const casas = () => {
    const d = (opcoes.decimais || {})[registro && registro.filial] || {};
    return { qtde: Number.isInteger(Number(d.qtde)) ? Number(d.qtde) : 3, unit: Number.isInteger(Number(d.unit)) ? Number(d.unit) : 2 };
};
const textoQtd = (v) => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: Math.min(Math.max(casas().qtde, 0), 7) });
const textoCusto = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: Math.min(Math.max(casas().unit, 2), 7) });
// Valor nos campos do modal: sem separador de milhar (o ponto seria lido como decimal) e sem perder casas digitadas
const textoEntrada = (v, minimo = 0) => (Number(v) || 0).toLocaleString("pt-BR", { useGrouping: false, minimumFractionDigits: minimo, maximumFractionDigits: 7 });
const indice = () => Number(opcoes.indice) || 1;
const ehIndexado = (item) => item && (item.indexado === "S" || item.indexado === true);

/** Número digitado ("1.234,5", "1234,5" ou "1234.5") em número; NaN se não for número. */
function lerNumero(texto) {
    const t = String(texto ?? "").trim().replace(/^R\$\s*/, "");
    if (!t) return NaN;
    const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
    return Number.isFinite(n) ? n : NaN;
}

// ---------------------------------------------------------------------------------------------------- cabeçalho

function mostrarCabecalho(r) {
    const negativos = Number(r.negativos) || 0;
    $("#titulo_inventario").text(`Inventário ${numeroInventario(r)}${r.data_final ? ` · estoques em ${dataBr(r.data_final)}` : ""}`);
    $("#info_empresa").text(r.filial ? `${r.filial} - ${r.empresa || ""}` : "—");
    $("#info_periodo").text(textoPeriodo(r) || "—");
    $("#info_cadastro").text(dataBr(r.data_cadastro) || "—");
    $("#info_custo").text(textoTipoCusto(r) || "—");
    $("#info_situacao").html(seloSituacao(r));
    $("#info_valor").text(moeda(r.valor_total));
    $("#info_itens").text(`${(Number(r.itens) || 0).toLocaleString("pt-BR")}${Number(r.zerados) ? ` (${Number(r.zerados).toLocaleString("pt-BR")} com quantidade zero)` : ""}`);
    $("#info_negativos").html(negativos ? `<span class="text-danger font-weight-bold">${negativos.toLocaleString("pt-BR")}</span>` : "Nenhum");
    $("#info_k280").text(r.situacao === "E"
        ? (Number(r.diferencas_k280) ? `${Number(r.diferencas_k280).toLocaleString("pt-BR")} gravada(s)` : "Não geradas")
        : "Geradas depois do encerramento");

    const avisos = {
        E: "Inventário encerrado: os itens só podem ser consultados. Para alterá-los, reabra-o (Mais ações > Reabrir inventário).",
        X: "A geração deste inventário não terminou e ele não tem itens válidos. Remova-o na listagem e gere de novo.",
    };
    let aviso = avisos[r.situacao] || "";
    if (r.situacao === "A" && negativos) {
        aviso = `${negativos.toLocaleString("pt-BR")} item(ns) com quantidade negativa: o inventário só é encerrado depois de corrigi-los (filtre por estoque "Negativo" ou use Mais ações > Zerar quantidades negativas).`;
    }
    $("#alerta_situacao").toggleClass("d-none", !aviso).toggleClass("alert-danger", r.situacao === "X").toggleClass("alert-warning", r.situacao !== "X")
        .html(aviso ? `<i class="fas fa-${r.situacao === "A" ? "exclamation-triangle" : r.situacao === "E" ? "lock" : "times-circle"} mr-1"></i>${escapar(aviso)}` : "");

    $("#menu_mais_acoes").html(itensMenu(r));
    if (!EDITANDO) {
        // Digitar itens: bloqueado (encerrado ou com erro), sem permissão (alterar) ou o link
        $("#btn_editar").replaceWith(`<a ${linkEditar(r)} class="btn btn-primary" id="btn_editar"><i class="fas fa-pen mr-1"></i> Digitar itens</a>`);
    }
}

async function carregarCabecalho() {
    const r = await api_requisicao("GET", "/contabil_inventario/" + encodeURIComponent(ID));
    if (!r.ok || !r.dados || r.dados.id === undefined) {
        await Swal.fire({ icon: "error", title: "Inventário não encontrado", text: "Ele pode ter sido excluído ou ser de uma empresa não liberada para você." });
        location.href = LISTAGEM();
        return false;
    }
    registro = r.dados;
    mostrarCabecalho(registro);
    return true;
}

// ---------------------------------------------------------------------------------------------------- grade

function lerFiltros() {
    const filtros = { texto: $("#itens_texto").val().trim() };
    if ($("#itens_estoque").val()) filtros.estoque = $("#itens_estoque").val();
    return filtros;
}

function ordemAtual() {
    const [coluna, direcao] = (tabela && tabela.order()[0]) || [1 + DESLOCAMENTO, "asc"];
    return { ordem: ORDENS[coluna - DESLOCAMENTO] || "descricao", direcao: direcao === "desc" ? "desc" : "asc" };
}

function celulaDescricao(r) {
    const detalhes = [r.referencia ? `Ref. ${r.referencia}` : "", r.grupo_nome, r.subgrupo_nome].filter(Boolean).join(" · ");
    const selo = ehIndexado(r) ? ' <span class="badge badge-light border" title="O custo é informado sem o índice e gravado multiplicado por ele">Indexado</span>' : "";
    return `<div class="grid-titulo">${escapar(String(r.descricao || "").trim() || "Produto " + r.produto)}${selo}</div>${detalhes ? `<div class="grid-subtitulo">${escapar(detalhes)}</div>` : ""}`;
}

function celulaQuantidade(r) {
    const q = Number(r.quantidade) || 0;
    if (!q) return '<span class="grid-subtitulo">0</span>';
    return `<span class="grid-numero${q < 0 ? " text-danger font-weight-bold" : ""}">${textoQtd(q)}</span>`;
}

function celulaCusto(r) {
    const custo = `<span class="grid-numero">${textoCusto(r.custo)}</span>`;
    return ehIndexado(r) && r.custo_digit !== undefined
        ? `${custo}<div class="grid-subtitulo" title="Custo gravado (com o índice)">gravado ${textoCusto(r.custo_digit)}</div>`
        : custo;
}

function celulaAcoes(r) {
    return `
        <div class="btn-group">
            <button type="button" class="btn btn-sm btn-light border" data-item-alterar="${escapar(r.produto)}" title="Alterar quantidade e custo"><i class="fas fa-pen"></i></button>
            <button type="button" class="btn btn-sm btn-light border text-danger" data-item-remover="${escapar(r.produto)}" title="Remover do inventário"><i class="fas fa-trash-alt"></i></button>
        </div>`;
}

const itensPagina = new Map();

function criarGrade() {
    const cabecalho = [
        ...(EDITANDO ? ["<th></th>"] : []),
        "<th>Código</th>", "<th>Produto</th>", "<th>NCM</th>", "<th>Unid.</th>",
        '<th class="text-right">Quantidade</th>', '<th class="text-right">Custo unitário</th>', '<th class="text-right">Total</th>',
        ...(EDITANDO ? ["<th></th>"] : []),
    ];
    $("#grade_itens").html(`<table id="datatable-itens-inventario" class="table grid-padrao"><thead><tr>${cabecalho.join("")}</tr></thead><tbody></tbody></table>`);
    const d = DESLOCAMENTO;

    tabela = $("#datatable-itens-inventario").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 50,
        lengthMenu: [[25, 50, 100, 200], [25, 50, 100, 200]],
        order: [[1 + d, "asc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            ...(EDITANDO ? [{ targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 }] : []),
            { targets: 0 + d, orderable: true, className: "text-nowrap", responsivePriority: 4 },
            { targets: 1 + d, orderable: true, responsivePriority: 1 },
            { targets: 2 + d, orderable: false, className: "text-nowrap", responsivePriority: 8 },
            { targets: 3 + d, orderable: false, className: "text-nowrap", responsivePriority: 7 },
            { targets: 4 + d, orderable: true, className: "text-right text-nowrap", responsivePriority: 2 },
            { targets: 5 + d, orderable: false, className: "text-right text-nowrap", responsivePriority: 6 },
            { targets: 6 + d, orderable: true, className: "text-right text-nowrap", responsivePriority: 5 },
            ...(EDITANDO ? [{ targets: 7 + d, orderable: false, className: "text-right text-nowrap", responsivePriority: 2 }] : []),
        ],
        ...(EDITANDO ? { select: { style: "multi", selector: "td:first-child" } } : {}),
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: 1 + d, dir: "asc" };
            const params = {
                ...lerFiltros(),
                ordem: ORDENS[ordem.column - d] || "descricao",
                direcao: ordem.dir === "desc" ? "desc" : "asc",
                offset: data.start,
                limit: data.length,
            };
            api_get(`/contabil_inventario/${encodeURIComponent(ID)}/itens`, params)
                .then((resposta) => {
                    if (typeof resposta === "string") throw new Error(resposta);
                    const lista = resposta && Array.isArray(resposta.data) ? resposta.data : [];
                    const total = resposta && resposta.total ? parseInt(resposta.total, 10) : 0;
                    itensPagina.clear();
                    lista.forEach((r) => itensPagina.set(String(r.produto), r));
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => [
                            ...(EDITANDO ? [r.produto] : []),
                            `<span class="grid-numero">${escapar(r.produto)}</span>`,
                            celulaDescricao(r),
                            `<span class="grid-numero">${escapar(r.ncm || "")}</span>`,
                            escapar(r.unidade || ""),
                            celulaQuantidade(r),
                            celulaCusto(r),
                            `<span class="grid-numero">${textoCusto(r.total)}</span>`,
                            ...(EDITANDO ? [celulaAcoes(r)] : []),
                        ]),
                    });
                    resumir(total, resposta);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os itens do inventário. Tente novamente.");
                });
        },
    });
    tabela.one("draw", () => {
        const fontes = document.fonts ? document.fonts.ready : Promise.resolve();
        fontes.then(() => requestAnimationFrame(() => tabela.columns.adjust().responsive.recalc()));
    });
    if (EDITANDO) {
        tabela.on("select deselect draw", atualizarSelecionados);
        $("#grade_itens").on("change", "input[type=checkbox]", () => setTimeout(atualizarSelecionados));
    }
}

/** Resumo da grade: a quantidade de itens (com a busca e o filtro) e, quando a API manda, o valor deles. */
function resumir(total, resposta) {
    const f = lerFiltros();
    const partes = [];
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.estoque) partes.push(`estoque ${$("#itens_estoque option:selected").text().toLowerCase()}`);
    const valor = resposta && resposta.valor_total !== undefined ? ` · ${moeda(resposta.valor_total)}` : "";
    $("#resumo_itens").text(`${total.toLocaleString("pt-BR")} ${total === 1 ? "item" : "itens"}${valor}${partes.length ? ` · ${partes.join(" · ")}` : ""}`);
}

const selecionados = () => (tabela && EDITANDO ? tabela.column(0).checkboxes.selected().toArray() : []);
function atualizarSelecionados() {
    const qtd = selecionados().length;
    $("#btn_remover_itens").prop("disabled", qtd === 0).html(`<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionados"}`);
}

/** Recarrega a grade (na mesma página) e os totais do cabeçalho depois de uma gravação. */
async function atualizarTudo() {
    if (tabela) tabela.ajax.reload(null, false);
    const r = await api_requisicao("GET", "/contabil_inventario/" + encodeURIComponent(ID));
    if (r.ok && r.dados) {
        registro = r.dados;
        mostrarCabecalho(registro);
    }
}

// ---------------------------------------------------------------------------------------------------- digitação

function atualizarTotalItem() {
    const q = lerNumero($("#item_quantidade").val());
    const c = lerNumero($("#item_custo").val());
    if (!Number.isFinite(q) || !Number.isFinite(c)) {
        $("#item_total").html("");
        return;
    }
    const gravado = ehIndexado(itemAtual) ? c * indice() : c;
    $("#item_total").html(`Total do item: <b>${moeda(q * gravado)}</b>${ehIndexado(itemAtual) ? ` <span class="text-muted">(custo gravado ${textoCusto(gravado)})</span>` : ""}`);
}

/**
 * Abre o modal do item. `item`: o item do inventário (alteração) ou o produto escolhido na busca (inclusão; se ele já
 * estiver no inventário, vira alteração com os valores atuais).
 */
function abrirItem(item, inclusao) {
    itemAtual = { ...item, inclusao };
    $(".is-invalid").removeClass("is-invalid");
    $("#titulo_item").text(inclusao ? "Incluir produto no inventário" : "Alterar item do inventário");
    $("#item_produto").text(`${item.produto} - ${String(item.descricao || "").trim()}`);
    $("#item_produto_detalhe").text([item.unidade ? `Unidade ${item.unidade}` : "", item.referencia ? `Ref. ${item.referencia}` : "", item.grupo_nome].filter(Boolean).join(" · "));
    $("#item_existente").toggleClass("d-none", !item.existente)
        .text(item.existente ? `O produto já está no inventário com ${textoQtd(item.quantidade)}${item.unidade ? " " + item.unidade : ""}: gravar altera a quantidade e o custo dele.` : "");
    $("#item_quantidade").val(item.quantidade !== undefined && item.quantidade !== null && item.quantidade !== "" ? textoEntrada(item.quantidade) : "");
    $("#item_custo").val(item.custo !== undefined && item.custo !== null && item.custo !== "" ? textoEntrada(item.custo, 2) : "");
    const ajuda = [];
    if (ehIndexado(item)) ajuda.push(`Produto indexado: informe o custo sem o índice; ele é gravado multiplicado pelo índice (${indice().toLocaleString("pt-BR", { maximumFractionDigits: 6 })}).`);
    if (item.fracionavel === "N") ajuda.push("A unidade do produto não aceita fração: informe uma quantidade inteira.");
    if (inclusao && !item.existente) ajuda.push("O custo sugerido é o último custo do cadastro do produto.");
    $("#item_ajuda").text(ajuda.join(" ")).toggleClass("d-none", !ajuda.length);
    $("#item_salvar_outro").toggleClass("d-none", !inclusao);
    atualizarTotalItem();
    $("#modal_item").modal("show");
}

/** Produto escolhido na busca: procura no inventário (para alterar) ou prepara a inclusão com o último custo. */
async function incluirProduto(p) {
    const codigo = Number(p.codigo);
    const resposta = await api_get(`/contabil_inventario/${encodeURIComponent(ID)}/itens`, { texto: String(codigo), offset: 0, limit: 50 }).catch(() => null);
    const lista = resposta && Array.isArray(resposta.data) ? resposta.data : [];
    const existente = lista.find((r) => Number(r.produto) === codigo);
    if (existente) {
        abrirItem({ ...existente, existente: true }, true);
        return;
    }
    const ultimo = p.ult_custo ?? p.ultimo_custo ?? p.custo;
    const custo = ultimo !== undefined && ultimo !== null && ultimo !== "" ? Number(ultimo) / (p.indexado === "S" ? indice() : 1) : "";
    abrirItem({
        produto: codigo,
        descricao: p.descricao,
        unidade: p.unidade,
        referencia: p.num_original || p.num_fabricante || "",
        grupo_nome: p.grupo_nome,
        indexado: p.indexado,
        fracionavel: p.fracionavel,
        quantidade: "",
        custo: Number.isFinite(custo) ? custo : "",
    }, true);
}

function abrirBuscaProduto() {
    buscarProduto({
        titulo: "Incluir produto no inventário",
        aoSelecionar: (p) => incluirProduto(p),
    });
}

function validarItem() {
    $(".is-invalid").removeClass("is-invalid");
    const quantidade = lerNumero($("#item_quantidade").val());
    const custo = lerNumero($("#item_custo").val());
    const pendentes = [];
    if (!Number.isFinite(quantidade) || quantidade <= 0) pendentes.push({ campo: "#item_quantidade", texto: "Quantidade maior que zero (para tirar o produto do inventário, use Remover)" });
    else if (itemAtual.fracionavel === "N" && !Number.isInteger(quantidade)) pendentes.push({ campo: "#item_quantidade", texto: "Quantidade inteira: a unidade do produto não aceita fração" });
    if (!Number.isFinite(custo) || custo < 0) pendentes.push({ campo: "#item_custo", texto: "Custo unitário (zero ou maior)" });
    if (pendentes.length) {
        pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
        Swal.fire({ icon: "warning", title: "Revise o item", html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>` })
            .then(() => $(pendentes[0].campo).trigger("focus"));
        return null;
    }
    return { quantidade, custo };
}

async function gravarItem(incluirOutro) {
    const dados = validarItem();
    if (!dados) return;
    const $botoes = $("#item_salvar, #item_salvar_outro").prop("disabled", true);
    // A API devolve o motivo (403 com o caminho da permissão, 422 com a lista: quantidade, fração, inventário não aberto)
    const resultado = await api_requisicao("PUT", `/contabil_inventario/${encodeURIComponent(ID)}/itens/${encodeURIComponent(itemAtual.produto)}`, dados);
    $botoes.prop("disabled", false);
    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível gravar o item");
        return;
    }
    toastr["success"](`Produto ${itemAtual.produto} ${itemAtual.inclusao && !itemAtual.existente ? "incluído" : "alterado"}.`, "Sucesso");
    $("#modal_item").modal("hide");
    atualizarTudo();
    if (incluirOutro) $("#modal_item").one("hidden.bs.modal", abrirBuscaProduto);
}

async function removerItens(produtos) {
    if (!produtos.length) return;
    const um = produtos.length === 1 ? itensPagina.get(String(produtos[0])) : null;
    const confirmacao = await Swal.fire({
        icon: "warning",
        title: produtos.length === 1 ? "Remover o produto do inventário?" : `Remover ${produtos.length} produtos do inventário?`,
        html: um ? escapar(`${um.produto} - ${String(um.descricao || "").trim()}`) : "Os produtos selecionados deixam de fazer parte do inventário.",
        showCancelButton: true,
        confirmButtonText: "Remover",
        cancelButtonText: "Cancelar",
        focusCancel: true,
    });
    if (!confirmacao.isConfirmed) return;
    const resultado = await api_requisicao("DELETE", `/contabil_inventario/${encodeURIComponent(ID)}/itens/${produtos.map(encodeURIComponent).join(",")}`);
    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível remover");
        return;
    }
    toastr["success"]((resultado.dados && resultado.dados.message) || `${produtos.length} item(ns) removido(s).`, "Sucesso");
    tabela.column(0).checkboxes.deselectAll();
    atualizarTudo();
}

// ---------------------------------------------------------------------------------------------------- início

export function iniciarItens() {
    $(async function () {
        const [, resposta] = await Promise.all([carregarCabecalho(), api_get("/contabil_inventario/opcoes").catch(() => null)]);
        if (resposta && typeof resposta === "object") opcoes = { ...opcoes, ...resposta };
        if (!registro) return;
        iniciarHistorico({ tabela: "inventarios", registroId: ID });

        // Digitação só no inventário aberto: o encerrado ou com erro volta para a consulta com a explicação
        if (EDITANDO && registro.situacao !== "A") {
            await Swal.fire({
                icon: "info",
                title: "Inventário não está aberto",
                text: registro.situacao === "E"
                    ? "O inventário está encerrado: para alterar os itens, reabra-o (Mais ações > Reabrir inventário)."
                    : "A geração deste inventário não terminou: ele não tem itens válidos. Remova-o e gere de novo.",
            });
            location.href = `${LISTAGEM()}/view/${encodeURIComponent(ID)}`;
            return;
        }

        criarGrade();
        // Encerrar na digitação leva à consulta; reabrir na consulta leva à digitação (com a permissão de alterar)
        ligarAcoes("#menu_mais_acoes", {
            registro: () => registro,
            aoConcluir: (acao) => {
                if (EDITANDO && acao === "encerrar") location.href = `${LISTAGEM()}/view/${encodeURIComponent(ID)}`;
                else if (!EDITANDO && acao === "reabrir" && !avisoPermissao("alterar")) location.href = `${LISTAGEM()}/edit/${encodeURIComponent(ID)}`;
                else location.reload();
            },
        });

        let temporizador = null;
        $("#itens_texto").on("input", () => {
            clearTimeout(temporizador);
            temporizador = setTimeout(() => tabela.ajax.reload(), 350);
        });
        $("#itens_estoque").on("change", () => tabela.ajax.reload());
        $("#btn_limpar_itens").on("click", () => {
            $("#itens_texto").val("");
            $("#itens_estoque").val("");
            tabela.ajax.reload();
            $("#itens_texto").trigger("focus");
        });

        $("#btn_livro").on("click", (e) => {
            e.preventDefault();
            if ($(e.currentTarget).attr("data-sem-permissao")) return;
            abrirLivro(ID, registro);
        });
        $(".btn-exportar-itens").on("click", function (e) {
            e.preventDefault();
            if ($(this).attr("data-sem-permissao")) return;
            const formato = $(this).data("formato");
            const params = new URLSearchParams({ id: ID, ...lerFiltros(), ...ordemAtual() });
            const url = `${base()}/accounting/inventories/itens/exportar/${formato}?${params}`;
            abrirExportacao({ url, formato, tabela, titulo: `Itens do inventário ${numeroInventario(registro)}` });
        });

        if (!EDITANDO) {
            $("#itens_texto").trigger("focus");
            return;
        }

        $("#btn_incluir_item").on("click", abrirBuscaProduto);
        $("#btn_remover_itens").on("click", () => removerItens(selecionados()));
        $("#grade_itens")
            .on("click", "[data-item-alterar]", function () {
                const item = itensPagina.get(String($(this).attr("data-item-alterar")));
                if (item) abrirItem(item, false);
            })
            .on("click", "[data-item-remover]", function () { removerItens([$(this).attr("data-item-remover")]); });
        $("#item_quantidade, #item_custo").on("input", atualizarTotalItem).on("keydown", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                gravarItem(false);
            }
        });
        $("#item_quantidade").on("blur", function () {
            const v = lerNumero($(this).val());
            if (Number.isFinite(v)) $(this).val(textoEntrada(v));
        });
        $("#item_custo").on("blur", function () {
            const v = lerNumero($(this).val());
            if (Number.isFinite(v)) $(this).val(textoEntrada(v, 2));
        });
        $("#modal_item").on("shown.bs.modal", () => $("#item_quantidade").trigger("focus").trigger("select"));
        $("#item_salvar").on("click", () => gravarItem(false));
        $("#item_salvar_outro").on("click", () => gravarItem(true));
        $("#itens_texto").trigger("focus");
    });
}
