import { api_get } from "../../../helpers/api/get.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { escapar } from "../../../helpers/acoes_registro.js";

/*
 * Aplicação da regra de IPI e II (abas "Localidades", "Transação" e "Produtos" do TCad_RegraIPIeII): cidades do
 * destinatário (geral ou específica), transações (específica, geral ou não aplicável) e produtos (geral, condicional
 * por grupo, subgrupo, marca, classificação fiscal, origem e tipos de produto, ou específica por produtos,
 * classificações fiscais, grupos ou origens). As opções vêm da API (GET /regra_ipi/filtros, "tela").
 */

let tela = null;
let leitura = false;
let aoAlterar = () => {};
let filialDaRegra = () => 0;
const estado = { local: null, trans: null, prod: null };

/** "2 transações de empresas não liberadas para você" (a API manda só a quantidade). */
export const textoOcultas = (n) => `${n} ${n === 1 ? "transação de empresa não liberada" : "transações de empresas não liberadas"} para você`;

const chaveItem = (x) => `${x.codigo}/${x.filial || 0}`;
const opcoes = (pares, atual) => pares.map(([v, t]) => `<option value="${escapar(v)}"${String(v) === String(atual) ? " selected" : ""}>${escapar(t)}</option>`).join("");
const AJUDA_TRANS = {
    E: "Vale só nas vendas com uma das transações da lista. O cálculo confere estas regras antes de todas as outras.",
    G: "Vale para qualquer transação.",
    N: "Vale só nas vendas sem transação.",
};
const rotuloLista = () => ((tela.listas_produto[estado.prod.lista] || tela.listas_produto.P).rotulo);
/** Lista: endpoint da busca, título e texto da contagem. */
const LISTAS = {
    local: { busca: () => "L", titulo: "Adicionar cidade", contagem: (n) => `${n} cidade${n === 1 ? "" : "s"}`, vazio: "Nenhuma cidade na lista." },
    trans: {
        busca: () => "T", titulo: "Adicionar transação", contagem: (n) => `${n} ${n === 1 ? "transação" : "transações"}`, vazio: "Nenhuma transação na lista.",
        params: () => (filialDaRegra() ? { filial: filialDaRegra() } : {}),
    },
    prod: {
        busca: () => estado.prod.lista, titulo: () => `Adicionar: ${rotuloLista().toLowerCase()}`,
        contagem: (n) => `${n} ${n === 1 ? "item" : "itens"} em ${rotuloLista().toLowerCase()}`, vazio: "Nenhum item na lista.",
    },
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
    const { local, trans, prod } = estado;
    $("#aplic_local").val(local.tipo);
    $("#aplic_trans").val(trans.tipo);
    $("#aplic_prod").val(prod.tipo);
    $("#ajuda_trans").text(AJUDA_TRANS[trans.tipo] || "");
    $("#parte_local").toggle(local.tipo === "E");
    $("#parte_trans").toggle(trans.tipo === "E");
    $("#parte_prod").toggle(prod.tipo === "E");
    $("#lista_produto").closest(".form-group").parent().toggle(prod.tipo === "E");
    $("#parte_condicional").toggle(prod.tipo === "C");
    for (const [chave, def] of Object.entries(LISTAS)) {
        $(`#lista_${chave}`).html(linhasItens(estado[chave].itens, def.vazio));
        $(`#qtd_${chave}`).text(def.contagem(estado[chave].itens.length));
    }
    $("#aviso_trans_ocultas").toggle(trans.ocultas > 0)
        .text(trans.ocultas ? `A regra também tem ${textoOcultas(trans.ocultas)}. ${trans.ocultas === 1 ? "Ela continua" : "Elas continuam"} na regra ao salvar.` : "");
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
        <div class="col-12 col-md-6 col-xl-8"><div class="form-group"><label for="prod_origem" class="small">Origem da mercadoria</label>
            <select id="prod_origem" class="form-control form-control-sm" ${leitura ? "disabled" : ""}>${opcoes([[-1, "Todas"], ...tela.origens.map(([v, t]) => [v, `${v} - ${t}`])], c.origem)}</select></div></div>`);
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
};

/* ---------- listas ---------- */

function adicionar(chave) {
    const def = LISTAS[chave];
    const alvo = estado[chave];
    abrirBusca({
        titulo: typeof def.titulo === "function" ? def.titulo() : def.titulo, endpoint: `/regra_ipi/busca/${def.busca()}`, placeholder: "Nome ou código",
        params: def.params,
        item: (r) => ({ codigo: r.codigo, titulo: r.nome, subtitulo: r.detalhe, selo: alvo.itens.some((x) => chaveItem(x) === chaveItem(r)) ? { texto: "Já na lista", cor: "secondary" } : null }),
        aoSelecionar: (r) => {
            if (alvo.itens.some((x) => chaveItem(x) === chaveItem(r))) { toastr["info"](`${r.nome} já está na lista.`); return; }
            alvo.itens.push({ codigo: r.codigo, filial: r.filial || 0, nome: r.nome, detalhe: r.detalhe });
            mostrar();
            aoAlterar();
        },
    });
}

async function trocarLista(nova) {
    const p = estado.prod;
    if (p.itens.length) {
        const ok = await Swal.fire({ icon: "question", title: "Trocar a lista", text: `Os ${p.itens.length} item(ns) de ${rotuloLista().toLowerCase()} saem. Continuar?`, showCancelButton: true, confirmButtonText: "Trocar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f" });
        if (!ok.isConfirmed) { $("#lista_produto").val(p.lista); return; }
    }
    p.lista = nova;
    p.itens = [];
    mostrar();
    aoAlterar();
}

/** Transações de outra empresa (quando a regra passa a ser de uma empresa): [{ codigo, filial, nome }]. */
export const transacoesDeOutraEmpresa = (filial) => (Number(filial) ? estado.trans.itens.filter((x) => Number(x.filial) !== Number(filial)) : []);

/** Monta as partes. dados = a regra (GET /regra_ipi/:id) ou null (nova). filial() devolve a empresa escolhida na regra. */
export async function iniciarAplicacao({ tela: t, dados, modo, aoAlterar: alterou, filial }) {
    tela = t;
    leitura = modo === "view";
    aoAlterar = alterou;
    filialDaRegra = filial;
    const copia = (x) => ({ ...x, filial: x.filial || 0 });
    const p = (dados && dados.produtos) || {};
    const c = { ...(p.condicional || {}) };
    c.tipos = Array.isArray(c.tipos) ? c.tipos : tela.tipos_produto.map(() => false);
    c.origem = c.origem === undefined ? -1 : c.origem;
    estado.local = { tipo: (dados && dados.localidades.tipo) || "G", itens: ((dados && dados.localidades.itens) || []).map(copia) };
    estado.trans = { tipo: (dados && dados.transacoes.tipo) || "G", itens: ((dados && dados.transacoes.itens) || []).map(copia), ocultas: modo === "create" ? 0 : Number(dados && dados.transacoes.ocultas) || 0 };
    estado.prod = { tipo: p.tipo || "G", lista: tela.listas_produto[p.lista] ? p.lista : "P", itens: (p.itens || []).map(copia), condicional: c };

    $("#aplic_local").html(opcoes(Object.entries(tela.aplicacoes_local), estado.local.tipo));
    $("#aplic_trans").html(opcoes(Object.entries(tela.aplicacoes_transacao), estado.trans.tipo));
    $("#aplic_prod").html(opcoes(Object.entries(tela.aplicacoes_produto), estado.prod.tipo));
    $("#lista_produto").html(opcoes(Object.entries(tela.listas_produto).map(([k, l]) => [k, l.rotulo]), estado.prod.lista));
    montarCondicional();
    mostrar();
    await carregarSubgrupos(c.grupo, c.subgrupo);
    if (leitura) return;

    $("#aplic_local").on("change", function () { estado.local.tipo = $(this).val(); mostrar(); aoAlterar(); });
    $("#aplic_trans").on("change", function () { estado.trans.tipo = $(this).val(); mostrar(); aoAlterar(); });
    $("#aplic_prod").on("change", function () { estado.prod.tipo = $(this).val(); mostrar(); aoAlterar(); });
    $("#lista_produto").on("change", function () { trocarLista($(this).val()); });
    $(".btn-adicionar").on("click", function () { adicionar($(this).data("lista")); });
    $("#lista_local, #lista_trans, #lista_prod").on("click", ".item-remover", function () {
        const chave = $(this).closest("tbody").attr("id").replace("lista_", "");
        const item = String($(this).data("item"));
        estado[chave].itens = estado[chave].itens.filter((x) => chaveItem(x) !== item);
        mostrar();
        aoAlterar();
    });
    $("#parte_condicional")
        .on("change", "#prod_subgrupo", function () { estado.prod.condicional.subgrupo = Number($(this).val()) || 0; aoAlterar(); })
        .on("change", "#prod_origem", function () { estado.prod.condicional.origem = Number($(this).val()); aoAlterar(); })
        .on("change", ".prod-tipo", function () { estado.prod.condicional.tipos[Number($(this).data("indice"))] = $(this).is(":checked"); aoAlterar(); })
        .on("click", "[data-prod-busca]", function () { BUSCAS[$(this).data("prod-busca")](); });
}

/** Cidades, transações e produtos no formato do POST/PUT. */
export function coletarAplicacao() {
    const { local, trans, prod } = estado;
    const itens = (l) => l.itens.map((x) => ({ codigo: x.codigo, filial: x.filial || 0 }));
    return {
        localidades: { tipo: local.tipo, itens: itens(local) },
        transacoes: { tipo: trans.tipo, itens: itens(trans) },
        produtos: { tipo: prod.tipo, lista: prod.lista, itens: itens(prod), condicional: { ...prod.condicional } },
    };
}

/** Prioridade pelos produtos: 1 específica, 2 condicional, 3 geral. */
export const prioridadeAtual = () => ({ E: 1, C: 2 }[estado.prod.tipo] || 3);
export const transacaoEspecifica = () => estado.trans.tipo === "E";

/** Problemas que dá para apontar antes de gravar: [{ alvo, texto }]. */
export function problemasAplicacao() {
    const p = [];
    const { local, trans, prod } = estado;
    if (local.tipo === "E" && !local.itens.length) p.push({ alvo: '[data-lista="local"]', texto: "Cidades: inclua ao menos uma cidade." });
    if (trans.tipo === "E" && !trans.itens.length && !trans.ocultas) p.push({ alvo: '[data-lista="trans"]', texto: "Transações: inclua ao menos uma transação." });
    if (trans.ocultas && (trans.tipo !== "E" || filialDaRegra())) {
        p.push({ alvo: trans.tipo !== "E" ? "#aplic_trans" : "#filial", texto: `A regra tem ${textoOcultas(trans.ocultas)}: mantenha "Todas as empresas" e as transações específicas.` });
    }
    const outras = transacoesDeOutraEmpresa(filialDaRegra());
    if (trans.tipo === "E" && outras.length) p.push({ alvo: '[data-lista="trans"]', texto: `Transações: ${outras.map((x) => x.codigo).join(", ")} não são da empresa da regra.` });
    if (prod.tipo === "E" && !prod.itens.length) p.push({ alvo: '[data-lista="prod"]', texto: `Produtos: inclua ao menos um item em ${rotuloLista().toLowerCase()}.` });
    if (prod.tipo === "C" && !prod.condicional.tipos.some(Boolean)) p.push({ alvo: "#prod_tipo_0", texto: "Produtos (condicional): marque ao menos um tipo de produto." });
    return p;
}
