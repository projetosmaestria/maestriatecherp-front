import { api_get } from "../../../helpers/api/get.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { buscarFornecedor, textoFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { escapar } from "../../../helpers/acoes_registro.js";
import { avisoItensOcultos } from "../../../helpers/itens_ocultos.js";

/*
 * Aplicação da regra de comissão marketplace (as abas Produtos, Empresas/Filiais, Região, Vendedores/Canal e Forma de
 * Pagamento do cadastro do desktop): uma seção por lista, geral ou específica (com a lista de itens); produtos também
 * pode ser não aplicável ou condicional (grupo, subgrupo, marca, classificação fiscal, fornecedor). Os itens da forma
 * de pagamento levam o % de coparticipação no desconto e os produtos o preço de venda, como no desktop. As listas vêm
 * da API (GET /regra_comissao_marketplace/opcoes).
 */

let opcoes = null;
let leitura = false;
let aoAlterar = () => {};
const estado = {};

const chaveItem = (x) => `${x.codigo}/${x.grupo || 0}`;
const definicaoLista = (dim, lista) => dim.listas[lista] || null;
const opcoesSelect = (pares, atual) => pares.map(([v, t]) => `<option value="${escapar(v)}"${String(v) === String(atual) ? " selected" : ""}>${escapar(t)}</option>`).join("");
const num = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const lerNumero = (v) => {
    const t = String(v ?? "").trim();
    if (!t) return 0;
    const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
    return Number.isFinite(n) ? n : NaN;
};

function resumo(dim) {
    const a = estado[dim.chave];
    if (a.tipo !== "E") return { texto: opcoes.aplicacoes[a.tipo] || a.tipo, especifica: false };
    const def = definicaoLista(dim, a.lista);
    return { texto: def ? `Específica: ${a.itens.length + a.ocultas} em ${def.rotulo.toLowerCase()}` : "Específica: escolha a lista", especifica: true };
}

function htmlItens(dim) {
    const a = estado[dim.chave];
    const def = definicaoLista(dim, a.lista);
    if (!def) return "";
    if (!a.itens.length) return `<tr><td colspan="5" class="text-muted small">Nenhum item na lista.${leitura ? "" : " Use \"Adicionar\" para incluir."}</td></tr>`;
    return a.itens.map((x) => `
        <tr data-item="${escapar(chaveItem(x))}">
            <td class="text-nowrap grid-numero" style="width:7rem">${def.grupo ? `<span class="text-muted">${escapar(x.grupo)}/</span>` : ""}${escapar(x.codigo)}</td>
            <td>${escapar(x.nome || "")}${x.detalhe ? `<div class="small text-muted">${escapar(x.detalhe)}</div>` : ""}</td>
            ${def.valor ? `<td class="text-right" style="width:10rem"><input type="text" class="form-control form-control-sm text-right item-valor" inputmode="decimal"
                aria-label="${escapar(def.valor.rotulo)} de ${escapar(x.nome || x.codigo)}" value="${x.valor ? num(x.valor) : ""}" placeholder="0,00" ${leitura ? "disabled" : ""}></td>` : ""}
            <td class="text-right" style="width:3rem">${leitura ? "" : `<button type="button" class="btn btn-sm btn-link text-danger dim-remover" aria-label="Remover ${escapar(x.nome || x.codigo)}"><i class="fas fa-times"></i></button>`}</td>
        </tr>`).join("");
}

const campoBusca = (id, rotulo, texto) => `
    <div class="col-12 col-md-6 col-xl-4"><div class="form-group">
        <label for="prod_${id}_texto" class="small">${rotulo}</label>
        <div class="input-group input-group-sm">
            <input type="text" id="prod_${id}_texto" class="form-control" readonly value="${escapar(texto)}" placeholder="${leitura ? "" : "Todos"}" data-prod-busca="${id}" ${leitura ? "disabled" : ""}>
            ${leitura ? "" : `<div class="input-group-append"><button type="button" class="btn btn-outline-secondary" data-prod-busca="${id}" aria-label="Buscar ${escapar(rotulo)}"><i class="fas fa-search"></i></button></div>`}
        </div>
    </div></div>`;

function htmlCondicional(c) {
    const n = c.nomes || {};
    const texto = (id) => (Number(c[id]) ? `${c[id]} - ${n[id] || ""}` : "");
    return `
        <p class="ajuda mt-0">Vale para os produtos que atendem todas as condições preenchidas; em branco = todos.</p>
        <div class="row">
            ${campoBusca("grupo", "Grupo", texto("grupo"))}
            <div class="col-12 col-md-6 col-xl-4"><div class="form-group"><label for="prod_subgrupo" class="small">Subgrupo</label>
                <select id="prod_subgrupo" class="form-control form-control-sm" ${leitura ? "disabled" : ""}><option value="0">Todos</option></select></div></div>
            ${campoBusca("marca", "Marca", texto("marca"))}
            ${campoBusca("classificacao_fiscal", "Classificação fiscal", texto("classificacao_fiscal"))}
            ${campoBusca("fornecedor", "Fornecedor do produto", texto("fornecedor"))}
        </div>`;
}

function htmlDimensao(dim) {
    const a = estado[dim.chave];
    const aberta = a.tipo !== "G";
    const listas = Object.entries(dim.listas).filter(([k]) => k !== "");
    return `
        <div class="card dimensao-rcm mb-2" id="dim_${dim.chave}" data-dim="${dim.chave}">
            <div class="card-header py-2">
                <a data-toggle="collapse" href="#dim_corpo_${dim.chave}" role="button" aria-expanded="${aberta}" aria-controls="dim_corpo_${dim.chave}">
                    <span>${escapar(dim.rotulo)} <span class="dim-resumo ml-1"></span></span><i class="fas fa-angle-down"></i>
                </a>
            </div>
            <div id="dim_corpo_${dim.chave}" class="collapse${aberta ? " show" : ""}">
                <div class="card-body py-2">
                    <div class="row">
                        <div class="col-12 col-lg-7"><div class="form-group">
                            <label for="dim_tipo_${dim.chave}" class="small">Tipo de aplicação</label>
                            <select id="dim_tipo_${dim.chave}" class="form-control dim-tipo" data-segmentos ${leitura ? "disabled" : ""}>${opcoesSelect(dim.aplicacoes.map((v) => [v, opcoes.aplicacoes[v]]), a.tipo)}</select>
                        </div></div>
                        ${listas.length ? `<div class="col-12 col-lg-5 dim-lista-campo"><div class="form-group">
                            <label for="dim_lista_${dim.chave}" class="small obrigatorio">Específica por</label>
                            <select id="dim_lista_${dim.chave}" class="form-control dim-lista" ${leitura ? "disabled" : ""}>${opcoesSelect(listas.map(([k, l]) => [k, l.rotulo]), a.lista)}</select>
                        </div></div>` : ""}
                    </div>
                    ${dim.chave === "produtos" ? `<div class="dim-condicional">${htmlCondicional(a.condicional)}</div><p class="ajuda dim-nao-aplicavel mt-0">Com produtos "não aplicável" a regra fica fora do cálculo da comissão.</p>` : ""}
                    <div class="dim-especifica">
                        <div class="d-flex justify-content-between align-items-center mb-1">
                            <span class="small text-muted dim-qtd"></span>
                            ${leitura ? "" : `<button type="button" class="btn btn-sm btn-outline-primary dim-adicionar"><i class="fas fa-plus mr-1"></i> Adicionar</button>`}
                        </div>
                        <div class="table-responsive"><table class="table table-sm grid-padrao itens-dimensao mb-0"><thead></thead><tbody></tbody></table></div>
                        <p class="ajuda dim-ocultas mb-0"></p>
                    </div>
                </div>
            </div>
        </div>`;
}

function mostrarPartes(dim) {
    const a = estado[dim.chave];
    const $d = $(`#dim_${dim.chave}`);
    const def = definicaoLista(dim, a.lista);
    $d.find(".dim-especifica, .dim-lista-campo").toggle(a.tipo === "E");
    $d.find(".dim-condicional").toggle(a.tipo === "C");
    $d.find(".dim-nao-aplicavel").toggle(a.tipo === "N");
    $d.find(".itens-dimensao thead").html(def ? `<tr><th>Código</th><th>${escapar(def.rotulo)}</th>${def.valor ? `<th class="text-right">${escapar(def.valor.rotulo)}</th>` : ""}<th></th></tr>` : "");
    $d.find(".itens-dimensao tbody").html(htmlItens(dim));
    $d.find(".dim-ocultas").toggle(a.ocultas > 0).text(a.ocultas ? avisoItensOcultos(a.ocultas, dim.chave) : "");
    $d.find(".dim-adicionar").prop("disabled", !def);
    $d.find(".dim-qtd").text(def ? `${a.itens.length} ${a.itens.length === 1 ? "item" : "itens"} em ${def.rotulo.toLowerCase()}` : "Escolha a lista.");
    const r = resumo(dim);
    $d.find(".dim-resumo").text(r.texto).toggleClass("especifica", r.especifica);
}

async function carregarSubgrupos(grupo, selecionado = 0) {
    const $s = $("#prod_subgrupo").html('<option value="0">Todos</option>');
    if (!Number(grupo)) return;
    const r = await api_get("/subgrupo/", { cod_grupo: grupo, limit: -1, ordem: JSON.stringify([{ campo: "descricao", ordem: "asc" }]) }).catch(() => null);
    const lista = r && Array.isArray(r.data) ? r.data : [];
    $s.append(lista.map((s) => `<option value="${s.codigo}">${escapar(s.descricao)}</option>`).join(""));
    if (Number(selecionado) && !lista.some((s) => Number(s.codigo) === Number(selecionado))) $s.append(`<option value="${selecionado}">${selecionado} - não existe neste grupo</option>`);
    $s.val(String(selecionado || 0));
}

function definirCondicao(id, codigo, texto) {
    const c = estado.produtos.condicional;
    c[id] = Number(codigo) || 0;
    $(`#prod_${id}_texto`).val(c[id] ? texto : "");
    aoAlterar();
}

const BUSCAS_CONDICIONAL = {
    grupo: () => abrirBusca({
        titulo: "Grupo de produtos", endpoint: "/grupo/", placeholder: "Nome ou código", ordem: { campo: "nome", ordem: "asc" },
        item: (g) => ({ codigo: g.codigo, titulo: g.nome }),
        aoSelecionar: async (g) => {
            const mudou = estado.produtos.condicional.grupo !== Number(g.codigo);
            definirCondicao("grupo", g.codigo, `${g.codigo} - ${g.nome}`);
            if (mudou) { estado.produtos.condicional.subgrupo = 0; await carregarSubgrupos(g.codigo); }
        },
        aoLimpar: async () => { definirCondicao("grupo", 0, ""); estado.produtos.condicional.subgrupo = 0; await carregarSubgrupos(0); }, temValor: () => !!estado.produtos.condicional.grupo,
    }),
    marca: () => abrirBusca({
        titulo: "Marca", endpoint: "/marca/", placeholder: "Nome ou código", ordem: { campo: "descricao", ordem: "asc" },
        item: (m) => ({ codigo: m.codigo, titulo: m.descricao }), aoSelecionar: (m) => definirCondicao("marca", m.codigo, `${m.codigo} - ${m.descricao}`),
        aoLimpar: () => definirCondicao("marca", 0, ""), temValor: () => !!estado.produtos.condicional.marca,
    }),
    classificacao_fiscal: () => abrirBusca({
        titulo: "Classificação fiscal (NCM)", endpoint: "/class_fiscal/", placeholder: "NCM ou descrição", ordem: { campo: "ncm", ordem: "asc" },
        item: (c) => ({ codigo: c.codigo, titulo: c.ncm, subtitulo: String(c.descricao || "").split(";").pop().replace(/^[\s-]+/, "") }),
        aoSelecionar: (c) => definirCondicao("classificacao_fiscal", c.codigo, `${c.codigo} - ${c.ncm}`),
        aoLimpar: () => definirCondicao("classificacao_fiscal", 0, ""), temValor: () => !!estado.produtos.condicional.classificacao_fiscal,
    }),
    fornecedor: () => buscarFornecedor({
        titulo: "Fornecedor do produto", aoSelecionar: (f) => definirCondicao("fornecedor", f.codigo, textoFornecedor(f)),
        aoLimpar: () => definirCondicao("fornecedor", 0, ""), temValor: () => !!estado.produtos.condicional.fornecedor,
    }),
};

function adicionarItem(dim) {
    const a = estado[dim.chave];
    const def = definicaoLista(dim, a.lista);
    if (!def) return;
    abrirBusca({
        titulo: `Adicionar: ${def.rotulo.toLowerCase()}`, endpoint: `/regra_comissao_marketplace/busca/${dim.chave}`, params: () => ({ lista: a.lista }), placeholder: "Nome ou código",
        item: (r) => ({
            codigo: def.grupo ? `${r.grupo}/${r.codigo}` : r.codigo, titulo: r.nome, subtitulo: r.detalhe,
            selo: a.itens.some((x) => chaveItem(x) === chaveItem(r)) ? { texto: "Já na lista", cor: "secondary" } : null,
        }),
        aoSelecionar: (r) => {
            if (a.itens.some((x) => chaveItem(x) === chaveItem(r))) { toastr["info"](`${r.nome} já está na lista.`); return; }
            a.itens.push({ codigo: r.codigo, grupo: r.grupo || 0, valor: 0, nome: r.nome, detalhe: r.detalhe });
            mostrarPartes(dim);
            aoAlterar();
            if (def.valor) $(`#dim_${dim.chave} tr[data-item="${chaveItem(r)}"] .item-valor`).trigger("focus");
        },
    });
}

async function trocarLista(dim, nova) {
    const a = estado[dim.chave];
    if (a.itens.length) {
        const ok = await Swal.fire({ icon: "question", title: "Trocar a lista", text: `Os ${a.itens.length} item(ns) da lista atual saem. Continuar?`, showCancelButton: true, confirmButtonText: "Trocar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f" });
        if (!ok.isConfirmed) { $(`#dim_lista_${dim.chave}`).val(a.lista); return; }
    }
    a.lista = nova;
    a.itens = [];
    mostrarPartes(dim);
    aoAlterar();
}

/** Monta as seções. aplicacao = a da regra (GET /regra_comissao_marketplace/:id) ou vazia (nova). */
export async function iniciarAplicacao({ opcoes: o, aplicacao = {}, modo, aoAlterar: alterou }) {
    opcoes = o;
    leitura = modo === "view";
    aoAlterar = () => alterou();
    opcoes.dimensoes.forEach((dim) => {
        const a = aplicacao[dim.chave] || {};
        const tipo = dim.aplicacoes.includes(a.tipo) ? a.tipo : "G";
        estado[dim.chave] = {
            tipo,
            lista: a.lista && dim.listas[a.lista] ? a.lista : dim.padrao_lista || "",
            itens: (a.itens || []).map((x) => ({ ...x })),
            condicional: { ...(a.condicional || {}) },
            // Itens de empresas não liberadas ao usuário: só a quantidade; a cópia nasce sem eles
            ocultas: modo === "create" ? 0 : Number(a.ocultas) || 0,
        };
    });
    // Ordem das abas do desktop: produtos primeiro
    const ordem = ["produtos", "empresas", "regioes", "vendedores", "formas_pagamento"];
    const dims = [...opcoes.dimensoes].sort((x, y) => ordem.indexOf(x.chave) - ordem.indexOf(y.chave));
    $("#dimensoes").html(dims.map(htmlDimensao).join(""));
    opcoes.dimensoes.forEach(mostrarPartes);
    await carregarSubgrupos(estado.produtos.condicional.grupo, estado.produtos.condicional.subgrupo);

    if (leitura) return;
    const dimDe = (el) => opcoes.dimensoes.find((d) => d.chave === $(el).closest(".dimensao-rcm").data("dim"));
    $("#dimensoes")
        .on("change", ".dim-tipo", function () { const dim = dimDe(this); estado[dim.chave].tipo = $(this).val(); mostrarPartes(dim); aoAlterar(); })
        .on("change", ".dim-lista", function () { trocarLista(dimDe(this), $(this).val()); })
        .on("click", ".dim-adicionar", function () { adicionarItem(dimDe(this)); })
        .on("click", ".dim-remover", function () {
            const dim = dimDe(this);
            const chave = String($(this).closest("tr").data("item"));
            estado[dim.chave].itens = estado[dim.chave].itens.filter((x) => chaveItem(x) !== chave);
            mostrarPartes(dim);
            aoAlterar();
        })
        .on("change", ".item-valor", function () {
            const dim = dimDe(this);
            const chave = String($(this).closest("tr").data("item"));
            const item = estado[dim.chave].itens.find((x) => chaveItem(x) === chave);
            const v = lerNumero($(this).val());
            if (item) item.valor = Number.isFinite(v) ? v : NaN;
            if (Number.isFinite(v) && String($(this).val()).trim()) $(this).val(num(v));
            aoAlterar();
        })
        .on("change", "#prod_subgrupo", function () { estado.produtos.condicional.subgrupo = Number($(this).val()) || 0; aoAlterar(); })
        .on("click", "[data-prod-busca]", function () { BUSCAS_CONDICIONAL[$(this).data("prod-busca")](); });
}

/** Aplicação no formato do POST/PUT. */
export function coletarAplicacao() {
    return Object.fromEntries(opcoes.dimensoes.map((dim) => {
        const a = estado[dim.chave];
        const saida = { tipo: a.tipo, lista: a.lista, itens: a.itens.map((x) => ({ codigo: x.codigo, grupo: x.grupo || 0, valor: x.valor })) };
        if (dim.chave === "produtos") saida.condicional = { ...a.condicional };
        return [dim.chave, saida];
    }));
}

/** Prioridade com a aplicação atual em produtos: 1 específica, 2 condicional, 3 geral, 4 fora do cálculo. */
export const prioridadeAtual = () => ({ E: 1, C: 2, G: 3 }[estado.produtos.tipo] || 4);

/** Problemas que dá para apontar antes de gravar: [{ dim, texto }]. */
export function problemasAplicacao() {
    const p = [];
    opcoes.dimensoes.forEach((dim) => {
        const a = estado[dim.chave];
        if (a.tipo !== "E") return;
        const def = definicaoLista(dim, a.lista);
        if (!def) { p.push({ dim: dim.chave, texto: `${dim.rotulo}: escolha por qual lista a regra é específica.` }); return; }
        if (!a.itens.length) p.push({ dim: dim.chave, texto: `${dim.rotulo}: inclua ao menos um item na lista (aplicação específica).` });
        if (def.valor && a.itens.some((x) => !Number.isFinite(x.valor) || x.valor < 0 || x.valor > def.valor.maximo)) {
            p.push({ dim: dim.chave, texto: `${dim.rotulo}: revise o ${def.valor.rotulo.toLowerCase()} dos itens.` });
        }
    });
    const c = estado.produtos.condicional;
    if (estado.produtos.tipo === "C" && c.subgrupo && !c.grupo) p.push({ dim: "produtos", texto: "Produtos (condicional): escolha o grupo do subgrupo." });
    return p;
}

/** Abre a seção da lista e rola até ela. */
export function mostrarDimensao(chave) {
    $(`#dim_corpo_${chave}`).collapse("show");
    const el = document.getElementById(`dim_${chave}`);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
}
