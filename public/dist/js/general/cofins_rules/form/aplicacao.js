import { api_get } from "../../../helpers/api/get.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { escapar } from "../../../helpers/acoes_registro.js";
import { avisoItensOcultos, textoItensOcultos } from "../../../helpers/itens_ocultos.js";

/*
 * Aplicação da regra de Cofins, PIS/Pasep e CSLL (abas "Produtos", "Serviços", "CFOP" e "Transação" do
 * TCad_RegraCofins): produtos (geral, condicional por grupo, subgrupo, marca, classificação fiscal, fornecedor e tipos
 * de produto, específica por produtos, classificações fiscais, grupos ou padronizados, ou não aplicável), serviços
 * (geral, específica por serviços ou grupos, ou não aplicável), regras de CFOP e transações (geral, específica ou não
 * aplicável). As opções vêm da API (GET /regra_cofins/filtros, "tela").
 */

let tela = null;
let leitura = false;
let aoAlterar = () => {};
const estado = { prod: null, serv: null, cfop: null, trans: null };

const chaveItem = (x) => `${x.codigo}/${x.filial || 0}`;
const opcoes = (pares, atual) => pares.map(([v, t]) => `<option value="${escapar(v)}"${String(v) === String(atual) ? " selected" : ""}>${escapar(t)}</option>`).join("");
const SO_PADRONIZADOS = "Com \"não aplicável\" o cálculo só usa esta regra nos produtos padronizados. Para valer em qualquer venda, escolha \"Geral\".";
const AJUDA = {
    cfop: { E: "Vale só quando a regra de CFOP do item é uma das da lista.", G: "Vale com qualquer regra de CFOP.", N: SO_PADRONIZADOS },
    trans: { E: "Vale só nas vendas com uma das transações da lista. O cálculo confere estas regras antes de todas as outras.", G: "Vale para qualquer transação.", N: SO_PADRONIZADOS },
};
const rotuloProd = () => ((tela.listas_produto[estado.prod.lista] || tela.listas_produto.P).rotulo);
const rotuloServ = () => ((tela.listas_servico[estado.serv.lista] || tela.listas_servico.S).rotulo);
const quantos = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
/** Lista: endpoint da busca, título e texto da contagem. */
const LISTAS = {
    prod: {
        busca: () => estado.prod.lista, titulo: () => `Adicionar: ${rotuloProd().toLowerCase()}`,
        contagem: (n) => `${quantos(n, "item", "itens")} em ${rotuloProd().toLowerCase()}`, vazio: "Nenhum item na lista.",
    },
    serv: {
        busca: () => tela.listas_servico[estado.serv.lista].busca, titulo: () => `Adicionar: ${rotuloServ().toLowerCase()}`,
        contagem: (n) => `${quantos(n, "item", "itens")} em ${rotuloServ().toLowerCase()}`, vazio: "Nenhum item na lista.",
    },
    cfop: { busca: () => "CF", titulo: "Adicionar regra de CFOP", contagem: (n) => quantos(n, "regra de CFOP", "regras de CFOP"), vazio: "Nenhuma regra de CFOP na lista." },
    trans: { busca: () => "T", titulo: "Adicionar transação", contagem: (n) => quantos(n, "transação", "transações"), vazio: "Nenhuma transação na lista." },
};

function linhasItens(itens, vazio) {
    if (!itens.length) return `<tr><td colspan="4" class="text-muted small">${vazio}${leitura ? "" : ' Use "Adicionar" para incluir.'}</td></tr>`;
    return itens.map((x) => `
        <tr>
            <td class="text-nowrap grid-numero" style="width:7rem">${escapar(x.codigo)}</td>
            <td>${escapar(x.nome || "")}</td>
            <td class="small text-muted">${escapar(x.detalhe || "")}</td>
            <td class="text-right" style="width:3rem">${leitura ? "" : `<button type="button" class="btn btn-sm btn-link text-danger item-remover" data-item="${escapar(chaveItem(x))}" aria-label="Remover ${escapar(x.nome || x.codigo)}"><i class="fas fa-times"></i></button>`}</td>
        </tr>`).join("");
}

/** Redesenha as listas e mostra só as partes do tipo de aplicação escolhido. */
export function mostrar() {
    const { prod, serv, cfop, trans } = estado;
    $("#aplic_prod").val(prod.tipo);
    $("#aplic_serv").val(serv.tipo);
    $("#aplic_cfop").val(cfop.tipo);
    $("#aplic_trans").val(trans.tipo);
    $("#ajuda_cfop").text(AJUDA.cfop[cfop.tipo] || "").toggleClass("text-warning", cfop.tipo === "N");
    $("#ajuda_trans").text(AJUDA.trans[trans.tipo] || "").toggleClass("text-warning", trans.tipo === "N");
    $("#parte_prod").toggle(prod.tipo === "E");
    $("#lista_produto").closest(".form-group").parent().toggle(prod.tipo === "E");
    $("#parte_condicional").toggle(prod.tipo === "C");
    $("#parte_serv").toggle(serv.tipo === "E");
    $("#lista_servico").closest(".form-group").parent().toggle(serv.tipo === "E");
    $("#parte_cfop").toggle(cfop.tipo === "E");
    $("#parte_trans").toggle(trans.tipo === "E");
    $("#aviso_trans_ocultas").toggle(trans.ocultas > 0).text(avisoItensOcultos(trans.ocultas, "transacoes"));
    for (const [chave, def] of Object.entries(LISTAS)) {
        $(`#lista_${chave}`).html(linhasItens(estado[chave].itens, def.vazio));
        $(`#qtd_${chave}`).text(def.contagem(estado[chave].itens.length));
    }
}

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
    const c = estado.prod.condicional;
    const n = c.nomes || {};
    const texto = (id) => (Number(c[id]) ? `${c[id]} - ${n[id] || ""}` : "");
    $("#campos_condicional").html(`
        ${campoBusca("grupo", "Grupo", texto("grupo"))}
        <div class="col-12 col-md-6 col-xl-4"><div class="form-group"><label for="prod_subgrupo" class="small">Subgrupo</label>
            <select id="prod_subgrupo" class="form-control form-control-sm" ${leitura ? "disabled" : ""}><option value="0">Todos</option></select></div></div>
        ${campoBusca("marca", "Marca", texto("marca"))}
        ${campoBusca("classificacao_fiscal", "Classificação fiscal", texto("classificacao_fiscal"))}
        ${campoBusca("fornecedor", "Fornecedor do produto", texto("fornecedor"))}`);
    $("#tipos_produto").html(tela.tipos_produto.map((t, i) => `<div class="custom-control custom-checkbox">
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
    const c = estado.prod.condicional;
    c[id] = Number(codigo) || 0;
    $(`#prod_${id}_texto`).val(c[id] ? texto : "");
    aoAlterar();
}

const BUSCAS = {
    grupo: () => abrirBusca({
        titulo: "Grupo de produtos", endpoint: "/grupo/", placeholder: "Nome ou código", ordem: { campo: "nome", ordem: "asc" },
        item: (g) => ({ codigo: g.codigo, titulo: g.nome }),
        aoSelecionar: async (g) => {
            const c = estado.prod.condicional;
            const mudou = c.grupo !== Number(g.codigo);
            definir("grupo", g.codigo, `${g.codigo} - ${g.nome}`);
            if (mudou) { c.subgrupo = 0; await carregarSubgrupos(g.codigo); }
        },
        aoLimpar: async () => { definir("grupo", 0, ""); estado.prod.condicional.subgrupo = 0; await carregarSubgrupos(0); },
        temValor: () => !!estado.prod.condicional.grupo,
    }),
    marca: () => abrirBusca({
        titulo: "Marca", endpoint: "/marca/", placeholder: "Nome ou código", ordem: { campo: "descricao", ordem: "asc" },
        item: (m) => ({ codigo: m.codigo, titulo: m.descricao }), aoSelecionar: (m) => definir("marca", m.codigo, `${m.codigo} - ${m.descricao}`),
        aoLimpar: () => definir("marca", 0, ""), temValor: () => !!estado.prod.condicional.marca,
    }),
    classificacao_fiscal: () => abrirBusca({
        titulo: "Classificação fiscal (NCM)", endpoint: "/class_fiscal/", placeholder: "NCM ou descrição", ordem: { campo: "ncm", ordem: "asc" },
        item: (c) => ({ codigo: c.codigo, titulo: c.ncm, subtitulo: String(c.descricao || "").split(";").pop().replace(/^[\s-]+/, "") }),
        aoSelecionar: (c) => definir("classificacao_fiscal", c.codigo, `${c.codigo} - ${c.ncm}`),
        aoLimpar: () => definir("classificacao_fiscal", 0, ""), temValor: () => !!estado.prod.condicional.classificacao_fiscal,
    }),
    fornecedor: () => abrirBusca({
        titulo: "Fornecedor do produto", endpoint: "/regra_cofins/busca/F", placeholder: "Nome ou código",
        item: (f) => ({ codigo: f.codigo, titulo: f.nome, subtitulo: f.detalhe !== f.nome ? f.detalhe : "" }),
        aoSelecionar: (f) => definir("fornecedor", f.codigo, `${f.codigo} - ${f.nome}`),
        aoLimpar: () => definir("fornecedor", 0, ""), temValor: () => !!estado.prod.condicional.fornecedor,
    }),
};

/* ---------- listas ---------- */

function adicionar(chave) {
    const def = LISTAS[chave];
    const alvo = estado[chave];
    abrirBusca({
        titulo: typeof def.titulo === "function" ? def.titulo() : def.titulo, endpoint: `/regra_cofins/busca/${def.busca()}`, placeholder: "Nome ou código",
        item: (r) => ({ codigo: r.codigo, titulo: r.nome, subtitulo: r.detalhe, selo: alvo.itens.some((x) => chaveItem(x) === chaveItem(r)) ? { texto: "Já na lista", cor: "secondary" } : null }),
        aoSelecionar: (r) => {
            if (alvo.itens.some((x) => chaveItem(x) === chaveItem(r))) { toastr["info"](`${r.nome} já está na lista.`); return; }
            alvo.itens.push({ codigo: r.codigo, filial: r.filial || 0, nome: r.nome, detalhe: r.detalhe });
            mostrar();
            aoAlterar();
        },
    });
}

/** Troca a lista da específica (produtos ou serviços): os itens da lista anterior saem, com confirmação. */
async function trocarLista(chave, nova, $select, rotulo) {
    const p = estado[chave];
    if (p.itens.length) {
        const ok = await Swal.fire({ icon: "question", title: "Trocar a lista", text: `Os ${p.itens.length} item(ns) de ${rotulo().toLowerCase()} saem. Continuar?`, showCancelButton: true, confirmButtonText: "Trocar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f" });
        if (!ok.isConfirmed) { $select.val(p.lista); return; }
    }
    p.lista = nova;
    p.itens = [];
    mostrar();
    aoAlterar();
}

/** Monta as partes. dados = a regra (GET /regra_cofins/:id) ou null (nova). */
export async function iniciarAplicacao({ tela: t, dados, modo, aoAlterar: alterou }) {
    tela = t;
    leitura = modo === "view";
    aoAlterar = alterou;
    const copia = (x) => ({ ...x, filial: x.filial || 0 });
    const parte = (nome, padrao) => (dados && dados[nome]) || { tipo: padrao, itens: [] };
    const p = parte("produtos", "G");
    const c = { ...(p.condicional || {}) };
    c.tipos = Array.isArray(c.tipos) ? c.tipos : tela.tipos_produto.map(() => false);
    const s = parte("servicos", "N");
    estado.prod = { tipo: p.tipo || "G", lista: tela.listas_produto[p.lista] ? p.lista : "P", itens: (p.itens || []).map(copia), condicional: c };
    estado.serv = { tipo: s.tipo || "N", lista: tela.listas_servico[s.lista] ? s.lista : "S", itens: (s.itens || []).map(copia) };
    // Regra nova: CFOP e transações gerais (o desktop começava o CFOP em "não aplicável", e a regra só valia para padronizados)
    estado.cfop = { tipo: parte("cfop", "G").tipo || "G", itens: (parte("cfop", "G").itens || []).map(copia) };
    estado.trans = { tipo: parte("transacoes", "G").tipo || "G", itens: (parte("transacoes", "G").itens || []).map(copia) };
    // A cópia nasce sem as transações que o usuário não vê
    estado.trans.ocultas = modo === "create" ? 0 : Number(parte("transacoes", "G").ocultas) || 0;

    $("#aplic_prod").html(opcoes(Object.entries(tela.aplicacoes_produto), estado.prod.tipo));
    $("#lista_produto").html(opcoes(Object.entries(tela.listas_produto).map(([k, l]) => [k, l.rotulo]), estado.prod.lista));
    $("#aplic_serv").html(opcoes(Object.entries(tela.aplicacoes_servico), estado.serv.tipo));
    $("#lista_servico").html(opcoes(Object.entries(tela.listas_servico).map(([k, l]) => [k, l.rotulo]), estado.serv.lista));
    $("#aplic_cfop").html(opcoes(Object.entries(tela.aplicacoes_cfop), estado.cfop.tipo));
    $("#aplic_trans").html(opcoes(Object.entries(tela.aplicacoes_transacao), estado.trans.tipo));
    montarCondicional();
    mostrar();
    await carregarSubgrupos(c.grupo, c.subgrupo);
    if (leitura) return;

    const tipoDe = { aplic_prod: "prod", aplic_serv: "serv", aplic_cfop: "cfop", aplic_trans: "trans" };
    $("#aplic_prod, #aplic_serv, #aplic_cfop, #aplic_trans").on("change", function () { estado[tipoDe[this.id]].tipo = $(this).val(); mostrar(); aoAlterar(); });
    $("#lista_produto").on("change", function () { trocarLista("prod", $(this).val(), $(this), rotuloProd); });
    $("#lista_servico").on("change", function () { trocarLista("serv", $(this).val(), $(this), rotuloServ); });
    $(".btn-adicionar").on("click", function () { adicionar($(this).data("lista")); });
    $("#lista_prod, #lista_serv, #lista_cfop, #lista_trans").on("click", ".item-remover", function () {
        const chave = $(this).closest("tbody").attr("id").replace("lista_", "");
        const item = String($(this).data("item"));
        estado[chave].itens = estado[chave].itens.filter((x) => chaveItem(x) !== item);
        mostrar();
        aoAlterar();
    });
    $("#parte_condicional")
        .on("change", "#prod_subgrupo", function () { estado.prod.condicional.subgrupo = Number($(this).val()) || 0; aoAlterar(); })
        .on("change", ".prod-tipo", function () { estado.prod.condicional.tipos[Number($(this).data("indice"))] = $(this).is(":checked"); aoAlterar(); })
        .on("click", "[data-prod-busca]", function () { BUSCAS[$(this).data("prod-busca")](); });
}

/** Produtos, serviços, CFOP e transações no formato do POST/PUT. */
export function coletarAplicacao() {
    const { prod, serv, cfop, trans } = estado;
    const itens = (l) => l.itens.map((x) => ({ codigo: x.codigo, filial: x.filial || 0 }));
    return {
        produtos: { tipo: prod.tipo, lista: prod.lista, itens: itens(prod), condicional: { ...prod.condicional } },
        servicos: { tipo: serv.tipo, lista: serv.lista, itens: itens(serv) },
        cfop: { tipo: cfop.tipo, itens: itens(cfop) },
        transacoes: { tipo: trans.tipo, itens: itens(trans) },
    };
}

/** Prioridade pelos produtos: 1 específica, 2 condicional, 3 geral, 4 só serviços. */
export const prioridadeAtual = () => ({ E: 1, C: 2, G: 3 }[estado.prod.tipo] || 4);
export const transacaoEspecifica = () => estado.trans.tipo === "E";
export const comServicos = () => estado.serv.tipo !== "N";

/** Problemas que dá para apontar antes de gravar: [{ alvo, texto }]. */
export function problemasAplicacao() {
    const p = [];
    const { prod, serv, cfop, trans } = estado;
    if (prod.tipo === "N" && serv.tipo === "N") p.push({ alvo: "#aplic_prod", texto: "A regra precisa valer para produtos e/ou serviços." });
    if (prod.tipo === "E" && !prod.itens.length) p.push({ alvo: '[data-lista="prod"]', texto: `Produtos: inclua ao menos um item em ${rotuloProd().toLowerCase()}.` });
    if (prod.tipo === "C" && !prod.condicional.tipos.some(Boolean)) p.push({ alvo: "#prod_tipo_0", texto: "Produtos (condicional): marque ao menos um tipo de produto." });
    if (serv.tipo === "E" && !serv.itens.length) p.push({ alvo: '[data-lista="serv"]', texto: `Serviços: inclua ao menos um item em ${rotuloServ().toLowerCase()}.` });
    if (cfop.tipo === "E" && !cfop.itens.length) p.push({ alvo: '[data-lista="cfop"]', texto: "CFOP: inclua ao menos uma regra de CFOP." });
    if (trans.tipo === "E" && !trans.itens.length && !trans.ocultas) p.push({ alvo: '[data-lista="trans"]', texto: "Transações: inclua ao menos uma transação." });
    if (trans.ocultas && trans.tipo !== "E") p.push({ alvo: "#aplic_trans", texto: `A regra tem ${textoItensOcultos(trans.ocultas, "transacoes")}: mantenha as transações específicas.` });
    return p;
}
