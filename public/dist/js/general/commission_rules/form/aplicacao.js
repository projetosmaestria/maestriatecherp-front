import { api_get } from "../../../helpers/api/get.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { buscarFornecedor, textoFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { escapar } from "../../../helpers/acoes_registro.js";
import { avisoItensOcultos } from "../../../helpers/itens_ocultos.js";

/*
 * Aplicação da regra de comissão (as abas de "Condição: Cadastros" do TCad_RegraComis): uma seção por dimensão
 * (clientes, centros de custo, transações, empresas, séries, formas de pagamento, tipos de recebimento, vendedores,
 * tabelas de preço, produtos e serviços), cada uma geral, condicional (clientes e produtos), específica (com a lista
 * de itens) ou não aplicável (produtos e serviços). As dimensões e listas vêm da API (GET /regra_comissao/filtros).
 */

let meta = null;
let leitura = false;
let aoAlterar = () => {};
const estado = {};

const chaveItem = (x) => `${x.codigo}/${x.aux || 0}`;
const definicaoLista = (dim, lista) => dim.listas[lista] || Object.values(dim.listas)[0];
const opcoes = (pares, atual) => pares.map(([v, t]) => `<option value="${escapar(v)}"${String(v) === String(atual) ? " selected" : ""}>${escapar(t)}</option>`).join("");

function resumo(dim) {
    const a = estado[dim.chave];
    if (a.tipo !== "E") return { texto: meta.aplicacoes[a.tipo] || a.tipo, especifica: false };
    const lista = definicaoLista(dim, a.lista);
    return { texto: `Específica: ${a.itens.length + a.ocultas} em ${lista.rotulo.toLowerCase()}`, especifica: true };
}

function atualizarCabecalho(dim) {
    const r = resumo(dim);
    $(`#dim_${dim.chave} .dim-resumo`).text(r.texto).toggleClass("especifica", r.especifica);
}

function htmlItens(dim) {
    const a = estado[dim.chave];
    if (!a.itens.length) return `<tr><td colspan="4" class="text-muted small">Nenhum item na lista.${leitura ? "" : " Use \"Adicionar\" para incluir."}</td></tr>`;
    return a.itens.map((x) => `
        <tr>
            <td class="text-nowrap grid-numero" style="width:6rem">${escapar(x.codigo)}</td>
            <td>${escapar(x.nome || "")}</td>
            <td class="small text-muted">${escapar(x.detalhe || "")}</td>
            <td class="text-right" style="width:3rem">${leitura ? "" : `<button type="button" class="btn btn-sm btn-link text-danger dim-remover" data-item="${escapar(chaveItem(x))}" aria-label="Remover ${escapar(x.nome || x.codigo)}"><i class="fas fa-times"></i></button>`}</td>
        </tr>`).join("");
}

function htmlCondicionalClientes(c) {
    const campo = (id, rotulo, lista) => `<div class="col-6 col-md-3"><div class="form-group"><label for="cli_${id}" class="small">${rotulo}</label>
        <select id="cli_${id}" class="form-control form-control-sm cli-cond" data-campo="${id}" ${leitura ? "disabled" : ""}>${opcoes(meta.opcoes[lista], c[id] || "*")}</select></div></div>`;
    return `<div class="row">${campo("dominio", "Domínio", "dominio")}${campo("pessoa", "Pessoa", "pessoa")}${campo("consumidor_final", "Consumidor final", "consumidor_final")}${campo("atividade", "Tipo de empresa", "atividade")}</div>`;
}

const campoBusca = (id, rotulo, texto) => `
    <div class="col-12 col-md-6 col-xl-4"><div class="form-group">
        <label for="prod_${id}_texto" class="small">${rotulo}</label>
        <div class="input-group input-group-sm">
            <input type="text" id="prod_${id}_texto" class="form-control" readonly value="${escapar(texto)}" placeholder="${leitura ? "" : "Todos"}" data-prod-busca="${id}" ${leitura ? "disabled" : ""}>
            ${leitura ? "" : `<div class="input-group-append"><button type="button" class="btn btn-outline-secondary" data-prod-busca="${id}" aria-label="Buscar ${escapar(rotulo)}"><i class="fas fa-search"></i></button></div>`}
        </div>
    </div></div>`;

function htmlCondicionalProdutos(c) {
    const n = c.nomes || {};
    const texto = (id) => (Number(c[id]) ? `${c[id]} - ${n[id] || ""}` : "");
    return `
        <div class="row">
            ${campoBusca("grupo", "Grupo", texto("grupo"))}
            <div class="col-12 col-md-6 col-xl-4"><div class="form-group"><label for="prod_subgrupo" class="small">Subgrupo</label>
                <select id="prod_subgrupo" class="form-control form-control-sm" ${leitura ? "disabled" : ""}><option value="0">Todos</option></select></div></div>
            ${campoBusca("marca", "Marca", texto("marca"))}
            ${campoBusca("classificacao_fiscal", "Classificação fiscal", texto("classificacao_fiscal"))}
            ${campoBusca("fornecedor", "Fornecedor do produto", texto("fornecedor"))}
        </div>
        <label class="small obrigatorio mb-1">Tipos de produto</label>
        <div class="tipos-produto">
            ${meta.opcoes.tipos_produto.map((t, i) => `<div class="custom-control custom-checkbox">
                <input type="checkbox" class="custom-control-input prod-tipo" id="prod_tipo_${i}" data-indice="${i}" ${c.tipos && c.tipos[i] ? "checked" : ""} ${leitura ? "disabled" : ""}>
                <label class="custom-control-label small" for="prod_tipo_${i}">${escapar(t)}</label></div>`).join("")}
        </div>`;
}

function htmlDimensao(dim) {
    const a = estado[dim.chave];
    const aberta = a.tipo !== "G";
    const listas = Object.entries(dim.listas);
    return `
        <div class="card dimensao-regra mb-2" id="dim_${dim.chave}" data-dim="${dim.chave}">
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
                            <select id="dim_tipo_${dim.chave}" class="form-control dim-tipo" data-segmentos ${leitura ? "disabled" : ""}>${opcoes(dim.aplicacoes.map((v) => [v, meta.aplicacoes[v]]), a.tipo)}</select>
                        </div></div>
                        ${listas.length > 1 ? `<div class="col-12 col-lg-5 dim-lista-campo"><div class="form-group">
                            <label for="dim_lista_${dim.chave}" class="small">Específica por</label>
                            <select id="dim_lista_${dim.chave}" class="form-control dim-lista" ${leitura ? "disabled" : ""}>${opcoes(listas.map(([k, l]) => [k, l.rotulo]), a.lista)}</select>
                        </div></div>` : ""}
                    </div>
                    ${dim.chave === "clientes" ? `<div class="dim-condicional">${htmlCondicionalClientes(a.condicional)}</div>` : ""}
                    ${dim.chave === "produtos" ? `<div class="dim-condicional">${htmlCondicionalProdutos(a.condicional)}</div>` : ""}
                    <div class="dim-especifica">
                        <div class="d-flex justify-content-between align-items-center mb-1">
                            <span class="small text-muted dim-qtd"></span>
                            ${leitura ? "" : `<button type="button" class="btn btn-sm btn-outline-primary dim-adicionar"><i class="fas fa-plus mr-1"></i> Adicionar</button>`}
                        </div>
                        <div class="table-responsive"><table class="table table-sm grid-padrao itens-dimensao mb-0"><tbody></tbody></table></div>
                        <p class="ajuda dim-ocultas mb-0"></p>
                    </div>
                </div>
            </div>
        </div>`;
}

function mostrarPartes(dim) {
    const a = estado[dim.chave];
    const $d = $(`#dim_${dim.chave}`);
    $d.find(".dim-especifica, .dim-lista-campo").toggle(a.tipo === "E");
    $d.find(".dim-condicional").toggle(a.tipo === "C");
    $d.find(".itens-dimensao tbody").html(htmlItens(dim));
    $d.find(".dim-ocultas").toggle(a.ocultas > 0).text(a.ocultas ? avisoItensOcultos(a.ocultas, dim.chave) : "");
    $d.find(".dim-qtd").text(`${a.itens.length} ${a.itens.length === 1 ? "item" : "itens"} em ${definicaoLista(dim, a.lista).rotulo.toLowerCase()}`);
    atualizarCabecalho(dim);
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

function definirProduto(id, codigo, texto) {
    const c = estado.produtos.condicional;
    c[id] = Number(codigo) || 0;
    $(`#prod_${id}_texto`).val(c[id] ? texto : "");
    aoAlterar();
}

const BUSCAS_PRODUTO = {
    grupo: () => abrirBusca({
        titulo: "Grupo de produtos", endpoint: "/grupo/", placeholder: "Nome ou código", ordem: { campo: "nome", ordem: "asc" },
        item: (g) => ({ codigo: g.codigo, titulo: g.nome }),
        aoSelecionar: async (g) => { const mudou = estado.produtos.condicional.grupo !== Number(g.codigo); definirProduto("grupo", g.codigo, `${g.codigo} - ${g.nome}`); if (mudou) await carregarSubgrupos(g.codigo); },
        aoLimpar: async () => { definirProduto("grupo", 0, ""); await carregarSubgrupos(0); }, temValor: () => !!estado.produtos.condicional.grupo,
    }),
    marca: () => abrirBusca({
        titulo: "Marca", endpoint: "/marca/", placeholder: "Nome ou código", ordem: { campo: "descricao", ordem: "asc" },
        item: (m) => ({ codigo: m.codigo, titulo: m.descricao }), aoSelecionar: (m) => definirProduto("marca", m.codigo, `${m.codigo} - ${m.descricao}`),
        aoLimpar: () => definirProduto("marca", 0, ""), temValor: () => !!estado.produtos.condicional.marca,
    }),
    classificacao_fiscal: () => abrirBusca({
        titulo: "Classificação fiscal (NCM)", endpoint: "/class_fiscal/", placeholder: "NCM ou descrição", ordem: { campo: "ncm", ordem: "asc" },
        item: (c) => ({ codigo: c.codigo, titulo: c.ncm, subtitulo: String(c.descricao || "").split(";").pop().replace(/^[\s-]+/, "") }),
        aoSelecionar: (c) => definirProduto("classificacao_fiscal", c.codigo, `${c.codigo} - ${c.ncm}`),
        aoLimpar: () => definirProduto("classificacao_fiscal", 0, ""), temValor: () => !!estado.produtos.condicional.classificacao_fiscal,
    }),
    fornecedor: () => buscarFornecedor({
        titulo: "Fornecedor do produto", aoSelecionar: (f) => definirProduto("fornecedor", f.codigo, textoFornecedor(f)),
        aoLimpar: () => definirProduto("fornecedor", 0, ""), temValor: () => !!estado.produtos.condicional.fornecedor,
    }),
};

function adicionarItem(dim) {
    const a = estado[dim.chave];
    const lista = definicaoLista(dim, a.lista);
    abrirBusca({
        titulo: `Adicionar: ${lista.rotulo.toLowerCase()}`, endpoint: `/regra_comissao/busca/${dim.chave}`, params: () => ({ lista: a.lista }), placeholder: "Nome ou código",
        item: (r) => ({ codigo: r.codigo, titulo: r.nome, subtitulo: r.detalhe, selo: a.itens.some((x) => chaveItem(x) === chaveItem(r)) ? { texto: "Já na lista", cor: "secondary" } : null }),
        aoSelecionar: (r) => {
            if (a.itens.some((x) => chaveItem(x) === chaveItem(r))) { toastr["info"](`${r.nome} já está na lista.`); return; }
            a.itens.push({ codigo: r.codigo, aux: r.aux, nome: r.nome, detalhe: r.detalhe });
            mostrarPartes(dim);
            aoAlterar();
        },
    });
}

async function trocarLista(dim, nova) {
    const a = estado[dim.chave];
    if (a.itens.length) {
        const ok = await Swal.fire({ icon: "question", title: "Trocar a lista", text: `Os ${a.itens.length} item(ns) da lista atual saem. Continuar?`, showCancelButton: true, confirmButtonText: "Trocar", cancelButtonText: "Voltar", confirmButtonColor: "#375265" });
        if (!ok.isConfirmed) { $(`#dim_lista_${dim.chave}`).val(a.lista); return; }
    }
    a.lista = nova;
    a.itens = [];
    mostrarPartes(dim);
    aoAlterar();
}

/** Monta as seções. aplicacao = a da regra (GET /regra_comissao/:id) ou vazia (nova). */
export async function iniciarAplicacao({ meta: m, aplicacao = {}, modo, aoAlterar: alterou }) {
    meta = m;
    leitura = modo === "view";
    aoAlterar = () => { alterou(); };
    meta.dimensoes.forEach((dim) => {
        const a = aplicacao[dim.chave] || {};
        estado[dim.chave] = {
            tipo: dim.aplicacoes.includes(a.tipo) ? a.tipo : dim.aplicacoes.includes("G") ? "G" : dim.aplicacoes[0],
            lista: a.lista && dim.listas[a.lista] ? a.lista : dim.padrao_lista || "",
            itens: (a.itens || []).map((x) => ({ ...x })),
            condicional: { ...(a.condicional || {}) },
            // Itens de empresas não liberadas ao usuário: só a quantidade; a cópia nasce sem eles
            ocultas: modo === "create" ? 0 : Number(a.ocultas) || 0,
        };
    });
    const cp = estado.produtos.condicional;
    cp.tipos = Array.isArray(cp.tipos) ? cp.tipos : meta.opcoes.tipos_produto.map(() => false);
    $("#dimensoes").html(meta.dimensoes.map(htmlDimensao).join(""));
    meta.dimensoes.forEach(mostrarPartes);
    await carregarSubgrupos(cp.grupo, cp.subgrupo);

    if (leitura) return;
    const dimDe = (el) => meta.dimensoes.find((d) => d.chave === $(el).closest(".dimensao-regra").data("dim"));
    $("#dimensoes")
        .on("change", ".dim-tipo", function () { const dim = dimDe(this); estado[dim.chave].tipo = $(this).val(); mostrarPartes(dim); aoAlterar(); })
        .on("change", ".dim-lista", function () { trocarLista(dimDe(this), $(this).val()); })
        .on("click", ".dim-adicionar", function () { adicionarItem(dimDe(this)); })
        .on("click", ".dim-remover", function () {
            const dim = dimDe(this);
            const chave = String($(this).data("item"));
            estado[dim.chave].itens = estado[dim.chave].itens.filter((x) => chaveItem(x) !== chave);
            mostrarPartes(dim);
            aoAlterar();
        })
        .on("change", ".cli-cond", function () { estado.clientes.condicional[$(this).data("campo")] = $(this).val(); aoAlterar(); })
        .on("change", "#prod_subgrupo", function () { cp.subgrupo = Number($(this).val()) || 0; aoAlterar(); })
        .on("change", ".prod-tipo", function () { cp.tipos[Number($(this).data("indice"))] = $(this).is(":checked"); aoAlterar(); })
        .on("click", "[data-prod-busca]", function () { BUSCAS_PRODUTO[$(this).data("prod-busca")](); });
}

/** Aplicação no formato do POST/PUT. */
export function coletarAplicacao() {
    return Object.fromEntries(meta.dimensoes.map((dim) => {
        const a = estado[dim.chave];
        const saida = { tipo: a.tipo, lista: a.lista, itens: a.itens.map((x) => ({ codigo: x.codigo, aux: x.aux || 0 })) };
        if (dim.chave === "clientes" || dim.chave === "produtos") saida.condicional = { ...a.condicional };
        return [dim.chave, saida];
    }));
}

/** Prioridade com a aplicação atual: 1 específica por produto/serviço, 2 condicional por produto, 3 geral. */
export function prioridadeAtual() {
    if (estado.produtos.tipo === "E" || estado.servicos.tipo === "E") return 1;
    return estado.produtos.tipo === "C" ? 2 : 3;
}

/** Problemas que dá para apontar antes de gravar: [{ dim, texto }]. */
export function problemasAplicacao() {
    const p = [];
    meta.dimensoes.forEach((dim) => {
        const a = estado[dim.chave];
        if (a.tipo === "E" && !a.itens.length) p.push({ dim: dim.chave, texto: `${dim.rotulo}: inclua ao menos um item na lista (aplicação específica).` });
    });
    if (estado.produtos.tipo === "N" && estado.servicos.tipo === "N") p.push({ dim: "produtos", texto: "A regra precisa valer para produtos e/ou serviços." });
    if (estado.produtos.tipo === "C" && !estado.produtos.condicional.tipos.some(Boolean)) p.push({ dim: "produtos", texto: "Produtos (condicional): marque ao menos um tipo de produto." });
    return p;
}

/** Abre a seção da dimensão e rola até ela. */
export function mostrarDimensao(chave) {
    $(`#dim_corpo_${chave}`).collapse("show");
    const el = document.getElementById(`dim_${chave}`);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
}
