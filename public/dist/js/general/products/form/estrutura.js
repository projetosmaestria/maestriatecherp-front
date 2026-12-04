import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { buscarProduto } from "../../../helpers/buscas/produto.js";
import { escapar } from "../utils/listagem.js";
import { desenharArvore, ligarArvore, abrirEstruturaProduto, abrirOndeUsado } from "../utils/estrutura.js";
import { lerNumero, formatarNumero } from "./numeros.js";

/*
 * Estrutura (composição) do produto (com_prod), como Engenharia > Estrutura do cadastro do SAX desktop: componente,
 * quantidade para uma unidade do produto, perda (em quantidade ou em % da quantidade) e os custos (custo médio e
 * último custo × quantidade total). Vai junto com o produto ao salvar (a API confere de novo: unidade de saída com
 * fator 1, sem repetição, sem o próprio produto, sem ciclo, inteiros em unidade não fracionável).
 * "Copiar estrutura de outro produto" troca a lista pela do outro produto, como o desktop.
 */

let linhas = [];
let leitura = false;
let produtoAtual = 0;
let casasQtde = 3;
let casasValor = 4;
let custosOcultos = false;
let aoAlterar = () => {};

const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: Math.max(2, casasValor) });
const qtdTexto = (v) => formatarNumero(v, 7, 0);
const r7 = (v) => Math.round((Number(v) || 0) * 1e7) / 1e7;

/**
 * Campos que os módulos contratados à parte acrescentam às linhas (window.SAX_EXTENSOES.produto[].camposEstrutura):
 * vêm da API na linha, ficam na linha da tela (o módulo edita pelo painel dele em #estrutura_extensoes) e voltam ao gravar.
 */
const camposExtras = () => ((window.SAX_EXTENSOES && window.SAX_EXTENSOES.produto) || []).flatMap((e) => e.camposEstrutura || []);

/** Avisa os módulos que as linhas mudaram (incluída, removida, trocada de ordem ou de componente). */
const avisarExtensoes = () => document.dispatchEvent(new CustomEvent("estrutura:alterada", { detail: { linhas } }));

/** Linhas da estrutura na tela (os módulos leem e editam os campos deles nelas). */
export const linhasDaEstrutura = () => linhas;

/** Linha da tela a partir da linha da API (ou do cabeçalho de um produto escolhido). */
function linhaDaApi(l) {
    const linha = {
        id: l.id || 0, subproduto: Number(l.subproduto), descricao: l.descricao || "", ativo: l.ativo || "S", unidade: l.unidade || "",
        fracionavel: l.fracionavel || "S", num_original: l.num_original || "", num_fabricante: l.num_fabricante || "",
        quantidade: Number(l.quantidade) || 0, perda: Number(l.perda) || 0, custo_medio: l.custo_medio, ult_custo: l.ult_custo,
        componentes: Number(l.componentes) || 0, base: l.base !== false,
    };
    camposExtras().forEach((campo) => { if (l[campo] !== undefined) linha[campo] = l[campo]; });
    return linha;
}

const perdaPercentual = (l) => (l.quantidade > 0 && l.perda > 0 ? r7((l.perda / l.quantidade) * 100) : 0);
const casasDa = (l) => (l.fracionavel === "N" ? 0 : casasQtde);

function rodapeLinha(l) {
    const total = r7(l.quantidade + l.perda);
    const partes = [`Qtde total ${qtdTexto(total)}${l.unidade ? " " + escapar(l.unidade) : ""}`];
    if (custosOcultos || l.custo_medio === null || l.custo_medio === undefined) partes.push('custos <i class="fas fa-lock" title="Sem a permissão Visualizar custos (009.11)"></i>');
    else partes.push(`custo médio ${moeda(l.custo_medio)} · total ${moeda(total * l.custo_medio)}`, `último custo total ${moeda(total * (Number(l.ult_custo) || 0))}`);
    return partes.join(" · ");
}

function linhaEditavel(l, i) {
    const id = (campo) => `es_${campo}_${i}`;
    const nome = l.subproduto ? `${l.subproduto} - ${l.descricao}` : "";
    const sub = [l.num_original ? `Ref. ${escapar(l.num_original)}` : "", l.unidade ? `Unidade ${escapar(l.unidade)}${l.fracionavel === "N" ? " (não fracionável)" : ""}` : "",
        l.ativo === "N" ? '<span class="badge badge-secondary">Inativo</span>' : "",
        l.componentes ? `<a href="#" class="es-ver" data-codigo="${l.subproduto}"><i class="fas fa-sitemap mr-1"></i>Ver estrutura (${l.componentes})</a>` : ""].filter(Boolean).join(" · ");
    const casas = casasDa(l);
    return `
        <div class="item-editavel" data-indice="${i}">
            <div class="row">
                <div class="col-12 col-lg-5">
                    <div class="form-group">
                        <label for="${id("componente")}" class="obrigatorio">Componente ${i + 1}</label>
                        <div class="input-group">
                            <input type="text" class="form-control campo-busca es-buscar" id="${id("componente")}" value="${escapar(nome)}" readonly placeholder="Escolha o produto">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary es-buscar" title="Trocar o componente"><i class="fas fa-search"></i></button>
                                <button type="button" class="btn btn-outline-secondary es-subir" title="Subir" ${i ? "" : "disabled"}><i class="fas fa-arrow-up"></i></button>
                                <button type="button" class="btn btn-outline-secondary es-descer" title="Descer" ${i < linhas.length - 1 ? "" : "disabled"}><i class="fas fa-arrow-down"></i></button>
                                <button type="button" class="btn btn-outline-danger es-remover" title="Remover componente"><i class="fas fa-trash-alt"></i></button>
                            </div>
                        </div>
                        <div class="grid-subtitulo mt-1">${sub}</div>
                    </div>
                </div>
                <div class="col-4 col-lg-2">
                    <div class="form-group">
                        <label for="${id("quantidade")}" class="obrigatorio">Quantidade</label>
                        <input type="text" inputmode="decimal" class="form-control text-right es-campo" data-campo="quantidade" data-casas="${casas}" id="${id("quantidade")}" autocomplete="off" value="${l.quantidade ? formatarNumero(l.quantidade, 7, 0) : ""}">
                    </div>
                </div>
                <div class="col-4 col-lg-2">
                    <div class="form-group">
                        <label for="${id("perda_percentual")}">Perda (%)</label>
                        <input type="text" inputmode="decimal" class="form-control text-right es-campo" data-campo="perda_percentual" id="${id("perda_percentual")}" autocomplete="off" value="${perdaPercentual(l) ? formatarNumero(perdaPercentual(l), 4, 0) : ""}">
                    </div>
                </div>
                <div class="col-4 col-lg-3">
                    <div class="form-group">
                        <label for="${id("perda")}">Perda</label>
                        <input type="text" inputmode="decimal" class="form-control text-right es-campo" data-campo="perda" data-casas="${casas}" id="${id("perda")}" autocomplete="off" value="${l.perda ? formatarNumero(l.perda, 7, 0) : ""}">
                    </div>
                </div>
            </div>
            <div class="grid-subtitulo es-rodape">${rodapeLinha(l)}</div>
        </div>`;
}

function totaisTexto() {
    if (!linhas.length) return "";
    const soma = (f) => linhas.reduce((t, l) => t + f(l), 0);
    const partes = [`<b>${linhas.length}</b> componente${linhas.length === 1 ? "" : "s"}`, `quantidade total <b>${qtdTexto(soma((l) => l.quantidade))}</b>`];
    if (custosOcultos) partes.push('custos <i class="fas fa-lock" title="Sem a permissão Visualizar custos (009.11)"></i>');
    else partes.push(`custo médio total <b>${moeda(soma((l) => (l.quantidade + l.perda) * (Number(l.custo_medio) || 0)))}</b>`, `último custo total <b>${moeda(soma((l) => (l.quantidade + l.perda) * (Number(l.ult_custo) || 0)))}</b>`);
    return partes.join(" · ");
}

function atualizarResumo() {
    $("#estrutura_totais").html(totaisTexto()).toggleClass("d-none", leitura || !linhas.length);
    $("#resumo_estrutura").text(linhas.length ? `· ${linhas.length} componente${linhas.length === 1 ? "" : "s"}` : "· sem componentes");
}

function desenhar() {
    if (leitura) return;
    $("#lista_estrutura").html(linhas.length ? linhas.map(linhaEditavel).join("") : '<p class="text-muted mb-0">Nenhum componente. Produto sem estrutura não é fabricado pela ordem de produção.</p>');
    atualizarResumo();
    avisarExtensoes();
}

/** Cabeçalho de um produto (GET /produto/:id/estrutura) para usá-lo como componente. */
async function dadosDoProduto(codigo) {
    const r = await api_requisicao("GET", `/produto/${encodeURIComponent(codigo)}/estrutura`);
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível ler o produto");
        return null;
    }
    return r.dados;
}

/** Escolhe o componente da linha i (nova quando i = linhas.length). */
function escolher(i) {
    buscarProduto({
        titulo: "Componente da estrutura",
        detalhe: (p) => (linhas.some((l, j) => j !== i && Number(l.subproduto) === Number(p.codigo)) ? "Já está na estrutura" : ""),
        aoSelecionar: async (p) => {
            const codigo = Number(p.codigo);
            if (produtoAtual && codigo === produtoAtual) return Swal.fire({ icon: "warning", title: "Componente inválido", text: "O produto não pode ser componente dele mesmo." });
            const repetido = linhas.findIndex((l, j) => j !== i && Number(l.subproduto) === codigo);
            if (repetido >= 0) {
                toastr["warning"](`Este produto já está na estrutura (componente ${repetido + 1}). Ajuste a quantidade dele.`);
                $(`#es_quantidade_${repetido}`).trigger("focus");
                return;
            }
            const d = await dadosDoProduto(codigo);
            if (!d) return;
            if (!d.produto.base) {
                return Swal.fire({ icon: "warning", title: "Unidade do componente", text: `O produto ${codigo} - ${d.produto.descricao} não tem a unidade padrão de saída com fator 1. Ajuste as unidades de medida dele antes de usá-lo como componente.` });
            }
            const nova = linhaDaApi({ ...d.produto, subproduto: codigo, componentes: d.linhas.length });
            nova.alterada = true;
            if (i < linhas.length) Object.assign(linhas[i], { ...nova, id: linhas[i].id, quantidade: linhas[i].quantidade, perda: linhas[i].perda });
            else linhas.push(nova);
            desenhar();
            aoAlterar();
            $(`#es_quantidade_${i}`).trigger("focus");
        },
    });
}

/** Troca a lista pela estrutura de outro produto (SpeedButton20 do desktop: "Copiar composição de..."). */
function copiarDeOutro() {
    buscarProduto({
        titulo: "Copiar a estrutura de",
        params: {},
        aoSelecionar: async (p) => {
            const d = await dadosDoProduto(p.codigo);
            if (!d) return;
            const origem = (d.linhas || []).filter((l) => Number(l.subproduto) !== produtoAtual);
            if (!origem.length) return Swal.fire({ icon: "info", title: "Sem estrutura", text: `O produto ${p.codigo} - ${d.produto.descricao} não tem componentes para copiar.` });
            if (linhas.length) {
                const r = await Swal.fire({
                    icon: "question", title: "Copiar estrutura",
                    html: `Os <b>${linhas.length}</b> componentes já incluídos serão trocados pelos <b>${origem.length}</b> do produto ${escapar(p.codigo)} - ${escapar(d.produto.descricao)}.<br>Nada é gravado até você salvar.`,
                    showCancelButton: true, confirmButtonText: "Copiar", cancelButtonText: "Cancelar", confirmButtonColor: "#1e1d3f",
                });
                if (!r.isConfirmed) return;
            }
            linhas = origem.map((l) => ({ ...linhaDaApi(l), id: 0 }));
            if (origem.length < d.linhas.length) toastr["info"]("Este produto estava na estrutura copiada e foi retirado (não pode ser componente dele mesmo).");
            custosOcultos = !!d.custos_ocultos;
            desenhar();
            aoAlterar();
            toastr["success"](`${linhas.length} componente(s) copiado(s). Revise e salve o produto.`);
        },
    });
}

/** Visualização (modo view): árvore com os componentes que têm estrutura própria. */
async function desenharLeitura(codigo) {
    const $lista = $("#lista_estrutura");
    if (!codigo) return;
    const r = await api_requisicao("GET", `/produto/${encodeURIComponent(codigo)}/estrutura?arvore=1`);
    if (!r.ok) {
        $lista.html('<p class="text-muted mb-0">Não foi possível carregar a estrutura agora.</p>');
        return;
    }
    $lista.html(desenharArvore(r.dados, { vazio: "Este produto não tem estrutura (componentes)." }));
    ligarArvore($lista);
}

/**
 * @param {{lista:Array, modo:string, produto:number, descricao:string, alterou:Function, casasQuantidade:number,
 *          casasUnitario:number, ocultos:boolean, usadoEm:number}} opcoes
 */
export function iniciarEstrutura({ lista = [], modo, produto = 0, descricao = "", alterou, casasQuantidade = 3, casasUnitario = 4, ocultos = false, usadoEm = 0 }) {
    leitura = modo === "view";
    produtoAtual = Number(produto) || 0;
    casasQtde = casasQuantidade;
    casasValor = casasUnitario;
    custosOcultos = !!ocultos;
    aoAlterar = alterou || (() => {});
    linhas = lista.map(linhaDaApi);
    atualizarResumo();
    $("#estrutura_usado_em").html(usadoEm
        ? `Este produto é componente da estrutura de <b>${usadoEm}</b> produto${usadoEm === 1 ? "" : "s"}.`
        : "Este produto não é componente de nenhuma estrutura.");
    $("#btn_onde_usado").on("click", function () {
        if ($(this).is("[data-sem-permissao]")) return;
        abrirOndeUsado({ codigo: produtoAtual, descricao });
    });
    $("#btn_custo_composicao").on("click", function () {
        if ($(this).is("[data-sem-permissao]")) return;
        perguntarCustoComposicao(produtoAtual, { manual: true });
    });
    $("#lista_estrutura").on("click", ".es-ver", function (e) {
        e.preventDefault();
        abrirEstruturaProduto({ codigo: $(this).data("codigo") });
    });
    if (leitura) {
        desenharLeitura(produtoAtual);
        avisarExtensoes();
        return;
    }
    desenhar();

    const indice = (el) => Number($(el).closest(".item-editavel").data("indice"));
    $("#btn_adicionar_componente").on("click", () => escolher(linhas.length));
    $("#btn_copiar_estrutura").on("click", copiarDeOutro);
    const $lista = $("#lista_estrutura");
    $lista.on("click", ".es-buscar", function () { escolher(indice(this)); });
    $lista.on("click", ".es-remover", function () {
        linhas.splice(indice(this), 1);
        desenhar();
        aoAlterar();
    });
    $lista.on("click", ".es-subir, .es-descer", function () {
        const i = indice(this);
        const j = $(this).hasClass("es-subir") ? i - 1 : i + 1;
        if (j < 0 || j >= linhas.length) return;
        [linhas[i], linhas[j]] = [linhas[j], linhas[i]];
        desenhar();
        aoAlterar();
        $(`#es_componente_${j}`).closest(".item-editavel").find($(this).hasClass("es-subir") ? ".es-subir" : ".es-descer").trigger("focus");
    });
    // Como o desktop: a perda em % é sobre a quantidade; mudar a quantidade mantém o % e recalcula a perda
    $lista.on("input", ".es-campo", function () {
        const i = indice(this);
        const l = linhas[i];
        const campo = $(this).data("campo");
        const v = lerNumero($(this).val());
        $(this).toggleClass("is-invalid", Number.isNaN(v) || v < 0);
        if (Number.isNaN(v) || v < 0) return;
        const $item = $(this).closest(".item-editavel");
        l.alterada = true;
        if (campo === "quantidade") {
            const pct = lerNumero($item.find("[data-campo=perda_percentual]").val()) || 0;
            l.quantidade = v;
            l.perda = r7(v * (pct / 100));
            $item.find("[data-campo=perda]").val(l.perda ? formatarNumero(l.perda, 7, 0) : "");
        } else if (campo === "perda_percentual") {
            l.perda = r7(l.quantidade * (v / 100));
            $item.find("[data-campo=perda]").val(l.perda ? formatarNumero(l.perda, 7, 0) : "");
        } else {
            l.perda = v;
            const pct = perdaPercentual(l);
            $item.find("[data-campo=perda_percentual]").val(pct ? formatarNumero(pct, 4, 0) : "");
        }
        $item.find(".es-rodape").html(rodapeLinha(l));
        atualizarResumo();
        aoAlterar();
    });
}

/** Linhas para gravar; os problemas encontrados vão para a lista de pendências. */
export function coletarEstrutura(pendencias) {
    return linhas.map((l, i) => {
        const rotulo = `Componente ${i + 1}${l.subproduto ? ` (${l.subproduto} - ${l.descricao})` : ""}`;
        if (!l.subproduto) pendencias.push({ campo: `#es_componente_${i}`, texto: `${rotulo}: escolha o produto` });
        if (!(l.quantidade > 0)) pendencias.push({ campo: `#es_quantidade_${i}`, texto: `${rotulo}: a quantidade deve ser maior que zero` });
        else if (l.fracionavel === "N" && (!l.id || l.alterada) && (!Number.isInteger(r7(l.quantidade)) || !Number.isInteger(r7(l.perda)))) {
            // Só nas linhas novas ou alteradas: a API aceita a linha antiga sem mudança
            pendencias.push({ campo: `#es_quantidade_${i}`, texto: `${rotulo}: a unidade ${l.unidade} não é fracionável; use quantidade e perda inteiras` });
        }
        const linha = { id: l.id || 0, subproduto: l.subproduto, quantidade: r7(l.quantidade), perda: r7(l.perda) };
        // Campos dos módulos contratados à parte (a API só os lê com o módulo ativo)
        camposExtras().forEach((campo) => { if (l[campo] !== undefined) linha[campo] = l[campo]; });
        return linha;
    });
}

/**
 * Custo médio pela composição (009.24), como o desktop ao gravar com a estrutura alterada: mostra o custo atual e o
 * novo e, confirmado, grava pelo serviço de preços (recalcula as tabelas e os produtos que usam este na estrutura).
 * `manual`: chamado pelo botão (avisa quando já está igual).
 */
export async function perguntarCustoComposicao(codigo, { manual = false } = {}) {
    const previa = await api_requisicao("GET", `/produto/${encodeURIComponent(codigo)}/estrutura/custo`);
    if (!previa.ok) {
        if (manual) avisarErroApi(previa, "Não foi possível calcular o custo pela composição");
        return;
    }
    const d = previa.dados;
    if (!d.tem_estrutura) {
        if (manual) Swal.fire({ icon: "info", title: "Sem estrutura", text: "O produto não tem componentes para calcular o custo." });
        return;
    }
    if (d.igual) {
        if (manual) Swal.fire({ icon: "info", title: "Custo pela composição", text: "O custo médio do produto já é igual ao custo pela composição." });
        return;
    }
    const valores = d.custos_ocultos
        ? "<p class='mb-2'>O custo médio será trocado pelo custo calculado pela composição.</p>"
        : `<table class="table table-sm mb-2"><tbody>
            <tr><td class="text-left">Custo médio atual</td><td class="text-right text-nowrap">${moeda(d.custo_atual)}</td></tr>
            <tr><td class="text-left">Componentes (quantidade + perda × custo médio)</td><td class="text-right text-nowrap">${moeda(d.componentes)}</td></tr>
            ${Number(d.servicos) ? `<tr><td class="text-left">Serviços</td><td class="text-right text-nowrap">${moeda(d.servicos)}</td></tr>` : ""}
            <tr><td class="text-left"><b>Custo médio pela composição</b>${d.indexado ? " <small>(produto indexado: gravado ÷ índice)</small>" : ""}</td><td class="text-right text-nowrap"><b>${moeda(d.custo_novo)}</b></td></tr>
        </tbody></table>`;
    const r = await Swal.fire({
        icon: "question", title: "Atualizar o custo médio do produto?",
        html: `${valores}<p class="small text-muted mb-0">Isto atualiza os preços de venda (ou os lucros) deste produto em todas as tabelas de preços, conforme a regra de cada tabela, e o custo dos produtos que usam este na estrutura. As promoções não mudam.</p>`,
        showCancelButton: true, confirmButtonText: "Atualizar custo", cancelButtonText: "Agora não", confirmButtonColor: "#1e1d3f",
    });
    if (!r.isConfirmed) return;
    const g = await api_requisicao("POST", `/produto/${encodeURIComponent(codigo)}/estrutura/custo`, {});
    if (!g.ok) return avisarErroApi(g, "Não foi possível atualizar o custo");
    await Swal.fire({ icon: "success", title: "Custo atualizado", text: g.dados.message, confirmButtonColor: "#1e1d3f" });
    if (manual) location.reload();
}
