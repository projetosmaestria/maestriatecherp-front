import { api_get } from "../../../helpers/api/get.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { buscarFornecedor, textoFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { escapar } from "../../../helpers/acoes_registro.js";

/*
 * Aplicação da regra de desconto (as abas "Produtos" e "Empresas/Filiais" do TFrmCadastroRegraDesconto): produtos
 * geral, condicional (grupo, subgrupo, marca, classificação fiscal, fornecedor e tipos de produto), específica (a lista
 * escolhida em "Específica por") ou não aplicável; empresas todas ou específicas. As listas e os tipos de produto vêm
 * da API (GET /regra_desconto/filtros).
 */

let meta = null;
let leitura = false;
let aoAlterar = () => {};
const estado = { produtos: null, empresas: null };

const chaveItem = (x) => `${x.codigo}/${x.aux || 0}`;
const AJUDA = {
    E: "Vale só para os itens da lista. É a primeira regra conferida pelo PDV.",
    C: "Vale para os produtos que atendem a todas as condições preenchidas (campo vazio = todos) e são de um dos tipos marcados.",
    G: "Vale para os produtos que não estão em nenhuma regra mais restritiva ou prioritária com condições parecidas com as desta.",
    N: "A regra fica cadastrada, mas o PDV não a usa.",
};

function linhasItens(itens, vazio) {
    if (!itens.length) return `<tr><td colspan="4" class="text-muted small">${vazio}${leitura ? "" : ' Use "Adicionar" para incluir.'}</td></tr>`;
    return itens.map((x) => `
        <tr>
            <td class="text-nowrap grid-numero" style="width:6rem">${escapar(x.codigo)}</td>
            <td>${escapar(x.nome || "")}</td>
            <td class="small text-muted">${escapar(x.detalhe || "")}</td>
            <td class="text-right" style="width:3rem">${leitura ? "" : `<button type="button" class="btn btn-sm btn-link text-danger item-remover" data-item="${escapar(chaveItem(x))}" aria-label="Remover ${escapar(x.nome || x.codigo)}"><i class="fas fa-times"></i></button>`}</td>
        </tr>`).join("");
}

const rotuloLista = () => (meta.listas[estado.produtos.lista] || meta.listas.P).rotulo;

function mostrar() {
    const p = estado.produtos;
    $("#aplicacao_produto").val(p.tipo);
    $("#grupo_lista, #parte_especifica").toggle(p.tipo === "E");
    $("#parte_condicional").toggle(p.tipo === "C");
    $("#ajuda_aplicacao").text(AJUDA[p.tipo] || "");
    $("#lista_itens").html(linhasItens(p.itens, `Nenhum item em ${rotuloLista().toLowerCase()}.`));
    $("#qtd_itens").text(`${p.itens.length} ${p.itens.length === 1 ? "item" : "itens"} em ${rotuloLista().toLowerCase()}`);
    const e = estado.empresas;
    $("#aplicacao_empresa").val(e.tipo);
    $("#parte_empresas").toggle(e.tipo === "ESPECIFICO");
    $("#lista_empresas").html(linhasItens(e.itens, "Nenhuma empresa na lista."));
    $("#qtd_empresas").text(`${e.itens.length} empresa${e.itens.length === 1 ? "" : "s"}${e.ocultas ? ` + ${ocultas(e.ocultas)}` : ""}`);
    // Empresas da regra que não estão liberadas ao usuário: ele não as vê nem as tira; continuam na regra ao salvar
    $("#aviso_empresas_ocultas").toggle(e.tipo === "ESPECIFICO" && e.ocultas > 0)
        .text(e.ocultas ? `A regra também vale para ${ocultas(e.ocultas)}. ${e.ocultas === 1 ? "Ela continua" : "Elas continuam"} na regra ao salvar.` : "");
}
const ocultas = (n) => (n ? `${n} empresa${n === 1 ? "" : "s"} não liberada${n === 1 ? "" : "s"} para você` : "");


/* ---------- condicional ---------- */

const campoBusca = (id, rotulo, texto) => `
    <div class="col-12 col-md-6 col-xl-4"><div class="form-group">
        <label for="prod_${id}_texto" class="small">${rotulo}</label>
        <div class="input-group input-group-sm">
            <input type="text" id="prod_${id}_texto" class="form-control" readonly value="${escapar(texto)}" placeholder="${leitura ? "" : "Todos"}" data-prod-busca="${id}" ${leitura ? "disabled" : ""}>
            ${leitura ? "" : `<div class="input-group-append"><button type="button" class="btn btn-outline-secondary" data-prod-busca="${id}" aria-label="Buscar ${escapar(rotulo)}"><i class="fas fa-search"></i></button></div>`}
        </div>
    </div></div>`;

function montarCondicional() {
    const c = estado.produtos.condicional;
    const n = c.nomes || {};
    const texto = (id) => (Number(c[id]) ? `${c[id]} - ${n[id] || ""}` : "");
    $("#campos_condicional").html(`
        ${campoBusca("grupo", "Grupo", texto("grupo"))}
        <div class="col-12 col-md-6 col-xl-4"><div class="form-group"><label for="prod_subgrupo" class="small">Subgrupo</label>
            <select id="prod_subgrupo" class="form-control form-control-sm" ${leitura ? "disabled" : ""}><option value="0">Todos</option></select></div></div>
        ${campoBusca("marca", "Marca", texto("marca"))}
        ${campoBusca("classificacao_fiscal", "Classificação fiscal", texto("classificacao_fiscal"))}
        ${campoBusca("fornecedor", "Fornecedor do produto", texto("fornecedor"))}`);
    $("#tipos_produto").html(meta.tipos_produto.map((t, i) => `<div class="custom-control custom-checkbox">
        <input type="checkbox" class="custom-control-input prod-tipo" id="prod_tipo_${i}" data-indice="${i}" ${c.tipos[i] ? "checked" : ""} ${leitura ? "disabled" : ""}>
        <label class="custom-control-label small" for="prod_tipo_${i}">${escapar(t)}</label></div>`).join(""));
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

function definir(id, codigo, texto) {
    const c = estado.produtos.condicional;
    c[id] = Number(codigo) || 0;
    $(`#prod_${id}_texto`).val(c[id] ? texto : "");
    aoAlterar();
}

const BUSCAS = {
    grupo: () => abrirBusca({
        titulo: "Grupo de produtos", endpoint: "/grupo/", placeholder: "Nome ou código", ordem: { campo: "nome", ordem: "asc" },
        item: (g) => ({ codigo: g.codigo, titulo: g.nome }),
        aoSelecionar: async (g) => {
            const c = estado.produtos.condicional;
            const mudou = c.grupo !== Number(g.codigo);
            definir("grupo", g.codigo, `${g.codigo} - ${g.nome}`);
            if (mudou) { c.subgrupo = 0; await carregarSubgrupos(g.codigo); }
        },
        aoLimpar: async () => { definir("grupo", 0, ""); estado.produtos.condicional.subgrupo = 0; await carregarSubgrupos(0); },
        temValor: () => !!estado.produtos.condicional.grupo,
    }),
    marca: () => abrirBusca({
        titulo: "Marca", endpoint: "/marca/", placeholder: "Nome ou código", ordem: { campo: "descricao", ordem: "asc" },
        item: (m) => ({ codigo: m.codigo, titulo: m.descricao }), aoSelecionar: (m) => definir("marca", m.codigo, `${m.codigo} - ${m.descricao}`),
        aoLimpar: () => definir("marca", 0, ""), temValor: () => !!estado.produtos.condicional.marca,
    }),
    classificacao_fiscal: () => abrirBusca({
        titulo: "Classificação fiscal (NCM)", endpoint: "/class_fiscal/", placeholder: "NCM ou descrição", ordem: { campo: "ncm", ordem: "asc" },
        item: (c) => ({ codigo: c.codigo, titulo: c.ncm, subtitulo: String(c.descricao || "").split(";").pop().replace(/^[\s-]+/, "") }),
        aoSelecionar: (c) => definir("classificacao_fiscal", c.codigo, `${c.codigo} - ${c.ncm}`),
        aoLimpar: () => definir("classificacao_fiscal", 0, ""), temValor: () => !!estado.produtos.condicional.classificacao_fiscal,
    }),
    fornecedor: () => buscarFornecedor({
        titulo: "Fornecedor do produto", aoSelecionar: (f) => definir("fornecedor", f.codigo, textoFornecedor(f)),
        aoLimpar: () => definir("fornecedor", 0, ""), temValor: () => !!estado.produtos.condicional.fornecedor,
    }),
};

/* ---------- listas ---------- */

/** Busca de itens para uma lista (P, C, G, M, S ou "empresas") e inclusão sem repetir. */
function adicionar(lista, alvo, titulo) {
    abrirBusca({
        titulo, endpoint: `/regra_desconto/busca/${lista}`, placeholder: "Nome ou código",
        item: (r) => ({ codigo: r.codigo, titulo: r.nome, subtitulo: r.detalhe, selo: alvo.itens.some((x) => chaveItem(x) === chaveItem(r)) ? { texto: "Já na lista", cor: "secondary" } : null }),
        aoSelecionar: (r) => {
            if (alvo.itens.some((x) => chaveItem(x) === chaveItem(r))) { toastr["info"](`${r.nome} já está na lista.`); return; }
            alvo.itens.push({ codigo: r.codigo, aux: r.aux, nome: r.nome, detalhe: r.detalhe });
            mostrar();
            aoAlterar();
        },
    });
}

async function trocarLista(nova) {
    const p = estado.produtos;
    if (p.itens.length) {
        const ok = await Swal.fire({ icon: "question", title: "Trocar a lista", text: `Os ${p.itens.length} item(ns) de ${rotuloLista().toLowerCase()} saem. Continuar?`, showCancelButton: true, confirmButtonText: "Trocar", cancelButtonText: "Voltar", confirmButtonColor: "#375265" });
        if (!ok.isConfirmed) { $("#lista_produto").val(p.lista); return; }
    }
    p.lista = nova;
    p.itens = [];
    mostrar();
    aoAlterar();
}

/** Monta as partes. dados = a regra (GET /regra_desconto/:id) ou null (nova). */
export async function iniciarAplicacao({ meta: m, dados, modo, aoAlterar: alterou }) {
    meta = m;
    leitura = modo === "view";
    aoAlterar = alterou;
    const p = (dados && dados.produtos) || {};
    const c = { ...(p.condicional || {}) };
    c.tipos = Array.isArray(c.tipos) ? c.tipos : meta.tipos_produto.map(() => false);
    estado.produtos = { tipo: meta.aplicacoes[p.tipo] ? p.tipo : "G", lista: meta.listas[p.lista] ? p.lista : "P", itens: (p.itens || []).map((x) => ({ ...x })), condicional: c };
    const e = (dados && dados.empresas) || {};
    estado.empresas = { tipo: e.tipo === "ESPECIFICO" ? "ESPECIFICO" : "GERAL", itens: (e.itens || []).map((x) => ({ ...x, aux: 0 })), ocultas: Number(e.ocultas) || 0 };

    $("#lista_produto").html(Object.entries(meta.listas).map(([k, l]) => `<option value="${k}">${escapar(l.rotulo)}</option>`).join("")).val(estado.produtos.lista);
    montarCondicional();
    mostrar();
    await carregarSubgrupos(c.grupo, c.subgrupo);
    if (leitura) return;

    $("#aplicacao_produto").on("change", function () { estado.produtos.tipo = $(this).val(); mostrar(); aoAlterar(); });
    $("#aplicacao_empresa").on("change", function () { estado.empresas.tipo = $(this).val(); mostrar(); aoAlterar(); });
    $("#lista_produto").on("change", function () { trocarLista($(this).val()); });
    $("#btn_adicionar_item").on("click", () => adicionar(estado.produtos.lista, estado.produtos, `Adicionar: ${rotuloLista().toLowerCase()}`));
    $("#btn_adicionar_empresa").on("click", () => adicionar("empresas", estado.empresas, "Adicionar empresa"));
    $("#lista_itens, #lista_empresas").on("click", ".item-remover", function () {
        const alvo = $(this).closest("tbody").is("#lista_itens") ? estado.produtos : estado.empresas;
        const chave = String($(this).data("item"));
        alvo.itens = alvo.itens.filter((x) => chaveItem(x) !== chave);
        mostrar();
        aoAlterar();
    });
    $("#parte_condicional")
        .on("change", "#prod_subgrupo", function () { estado.produtos.condicional.subgrupo = Number($(this).val()) || 0; aoAlterar(); })
        .on("change", ".prod-tipo", function () { estado.produtos.condicional.tipos[Number($(this).data("indice"))] = $(this).is(":checked"); aoAlterar(); })
        .on("click", "[data-prod-busca]", function () { BUSCAS[$(this).data("prod-busca")](); });
}

/** Produtos e empresas no formato do POST/PUT. */
export function coletarAplicacao() {
    const p = estado.produtos;
    return {
        produtos: { tipo: p.tipo, lista: p.lista, itens: p.itens.map((x) => ({ codigo: x.codigo, aux: x.aux || 0 })), condicional: { ...p.condicional } },
        empresas: { tipo: estado.empresas.tipo, itens: estado.empresas.itens.map((x) => ({ codigo: x.codigo })) },
    };
}

/** Prioridade com a aplicação atual: 1 específica, 2 condicional, 3 geral, 4 não aplicável. */
export const prioridadeAtual = () => ({ E: 1, C: 2, G: 3 }[estado.produtos.tipo] || 4);

/** Problemas que dá para apontar antes de gravar: [{ alvo, texto }]. */
export function problemasAplicacao() {
    const p = [];
    const prod = estado.produtos;
    if (prod.tipo === "E" && !prod.itens.length) p.push({ alvo: "#btn_adicionar_item", texto: `Produtos: inclua ao menos um item em ${rotuloLista().toLowerCase()}.` });
    if (prod.tipo === "C" && !prod.condicional.tipos.some(Boolean)) p.push({ alvo: "#prod_tipo_0", texto: "Produtos (condicional): marque ao menos um tipo de produto." });
    if (estado.empresas.tipo === "ESPECIFICO" && !estado.empresas.itens.length) p.push({ alvo: "#btn_adicionar_empresa", texto: "Empresas: inclua ao menos uma empresa." });
    return p;
}
