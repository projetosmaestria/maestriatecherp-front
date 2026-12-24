import { api_get } from "../../../helpers/api/get.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { escapar } from "../../../helpers/acoes_registro.js";
import { avisoOcultas, textoOcultas } from "../../../helpers/transacoes_ocultas.js";

/*
 * Aplicação da regra de IBS e CBS de NF-e (abas "Localidades", "Produtos", "Serviços", "Atividade" e "Transação" do
 * TFrmCadastroRegraIBSCBS): cidades do destinatário, transações, produtos (geral, condicional, específica por produtos
 * com a pauta, classificações fiscais, grupos ou CEST, ou não aplicável), serviços (lista com serviços, itens da lista
 * de serviços e NBS) e atividades CNAE (com o percentual de CTM). As opções vêm de GET /regra_ibscbs/filtros ("tela").
 */

let tela = null;
let leitura = false;
let aoAlterar = () => {};
let empresaDaRegra = () => 0;
const estado = { local: null, trans: null, prod: null, serv: null, ativ: null };

const chaveItem = (x) => (x.tipo ? `${x.tipo}/${x.codigo}` : String(x.codigo));
const opcoes = (pares, atual) => pares.map(([v, t]) => `<option value="${escapar(v)}"${String(v) === String(atual) ? " selected" : ""}>${escapar(t)}</option>`).join("");
const num = (v, casas = 2) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
const lerNumero = (v) => {
    const t = String(v ?? "").trim();
    if (!t) return 0;
    const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
    return Number.isFinite(n) ? n : NaN;
};
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const rotuloLista = () => tela.listas_produto[estado.prod.lista] || "Produtos";
/** A lista de grupos ou de CEST só grava onde o ENUM dos itens aceita G/N (script_itens_regra_ibscbs_tipo.sql). */
export const listaGravavel = (lista) => tela.tipos_item.includes(lista);

/*
 * Cada lista: o tipo de aplicação que a mostra, a busca (endpoint /regra_ibscbs/busca/:lista), a contagem e, nas que
 * têm, o campo de valor por item (pauta do produto, CTM do CNAE).
 */
const LISTAS = {
    local: { especifica: "E", busca: () => "L", titulo: () => "Adicionar cidade", contagem: (n) => plural(n, "cidade", "cidades"), vazio: "Nenhuma cidade na lista." },
    trans: {
        especifica: "E", busca: () => "T", titulo: () => "Adicionar transação", contagem: (n) => plural(n, "transação", "transações"), vazio: "Nenhuma transação na lista.",
        params: () => (empresaDaRegra() ? { filial: empresaDaRegra() } : {}),
    },
    prod: {
        especifica: "E", busca: () => estado.prod.lista, titulo: () => `Adicionar: ${rotuloLista().toLowerCase()}`,
        contagem: (n) => `${plural(n, "item", "itens")} em ${rotuloLista().toLowerCase()}`, vazio: "Nenhum item na lista.",
        valor: () => (estado.prod.lista === "P" ? { campo: "pauta", rotulo: "Pauta (R$)", casas: 4 } : null),
    },
    serv: { especifica: "C", contagem: (n) => plural(n, "item", "itens"), vazio: "Nenhum serviço, item da lista ou NBS." },
    ativ: {
        especifica: "E", busca: () => "A", titulo: () => "Adicionar CNAE", contagem: (n) => plural(n, "CNAE", "CNAEs"), vazio: "Nenhum CNAE na lista.",
        valor: () => ({ campo: "ctm", rotulo: "CTM (%)", casas: 2 }),
    },
};

function linhasItens(chave) {
    const def = LISTAS[chave];
    const itens = estado[chave].itens;
    const valor = def.valor ? def.valor() : null;
    if (!itens.length) return `<tr><td colspan="5" class="text-muted small">${def.vazio}${leitura ? "" : ' Use "Adicionar" para incluir.'}</td></tr>`;
    return itens.map((x) => `
        <tr>
            <td class="text-nowrap grid-numero" style="width:7rem">${x.tipo ? `<span class="badge badge-light border mr-1">${escapar(tela.tipos_servico[x.tipo].split(" ")[0])}</span>` : ""}${escapar(x.codigo)}</td>
            <td><span class="item-nome">${escapar(x.nome || "")}</span>${x.detalhe ? `<div class="small text-muted item-detalhe">${escapar(x.detalhe)}</div>` : ""}</td>
            ${valor ? `<td class="text-right" style="width:10rem">${leitura ? escapar(num(x[valor.campo], valor.casas))
                : `<input type="text" inputmode="decimal" class="form-control form-control-sm text-right valor-item" data-lista="${chave}" data-item="${escapar(chaveItem(x))}" data-casas="${valor.casas}" value="${Number(x[valor.campo]) ? escapar(num(x[valor.campo], valor.casas)) : ""}" placeholder="${valor.rotulo}" aria-label="${valor.rotulo} de ${escapar(x.nome || x.codigo)}">`}</td>` : ""}
            <td class="text-right" style="width:3rem">${leitura ? "" : `<button type="button" class="btn btn-sm btn-link text-danger item-remover" data-lista="${chave}" data-item="${escapar(chaveItem(x))}" aria-label="Remover ${escapar(x.nome || x.codigo)}"><i class="fas fa-times"></i></button>`}</td>
        </tr>`).join("");
}

/** Redesenha as listas e mostra só as partes do tipo de aplicação escolhido. */
export function mostrar() {
    const { local, trans, prod, serv, ativ } = estado;
    $("#aplic_local").val(local.tipo);
    $("#aplic_trans").val(trans.tipo);
    $("#aplic_prod").val(prod.tipo);
    $("#aplic_serv").val(serv.tipo);
    $("#aplic_ativ").val(ativ.tipo);
    $("#lista_produto").closest(".form-group").parent().toggle(prod.tipo === "E");
    $("#parte_condicional").toggle(prod.tipo === "C");
    $("#aviso_lista_produto").toggle(prod.tipo === "E" && !listaGravavel(prod.lista));
    for (const [chave, def] of Object.entries(LISTAS)) {
        $(`#parte_${chave}`).toggle(estado[chave].tipo === def.especifica);
        $(`#lista_${chave}`).html(linhasItens(chave));
        $(`#qtd_${chave}`).text(def.contagem(estado[chave].itens.length));
    }
    $("#aviso_trans_ocultas").toggle(trans.ocultas > 0).text(avisoOcultas(trans.ocultas));
}

/* ---------- condicional ---------- */

const campoBusca = (id, rotulo, texto) => `
    <div class="col-12 col-md-6 col-xl-3"><div class="form-group">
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
        <div class="col-12 col-md-6 col-xl-3"><div class="form-group"><label for="prod_subgrupo" class="small">Subgrupo</label>
            <select id="prod_subgrupo" class="form-control form-control-sm" ${leitura ? "disabled" : ""}><option value="0">Todos</option></select></div></div>
        ${campoBusca("marca", "Marca", texto("marca"))}
        ${campoBusca("classificacao_fiscal", "Classificação fiscal", texto("classificacao_fiscal"))}`);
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

/** Abre a busca de uma lista. `tipoServico` (S, I, B) escolhe o que a lista de serviços inclui. */
function adicionar(chave, tipoServico = "") {
    const def = LISTAS[chave];
    const alvo = estado[chave];
    const busca = chave === "serv" ? tipoServico : def.busca();
    const comTipo = (r) => (chave === "serv" ? { ...r, tipo: tipoServico } : r);
    abrirBusca({
        titulo: chave === "serv" ? `Adicionar: ${tela.tipos_servico[tipoServico].toLowerCase()}` : def.titulo(), endpoint: `/regra_ibscbs/busca/${busca}`,
        placeholder: "Nome ou código", params: def.params,
        item: (r) => ({ codigo: r.codigo, titulo: r.nome, subtitulo: r.detalhe, selo: alvo.itens.some((x) => chaveItem(x) === chaveItem(comTipo(r))) ? { texto: "Já na lista", cor: "secondary" } : null }),
        aoSelecionar: (r) => {
            const novo = comTipo({ codigo: r.codigo, filial: r.filial || 0, nome: r.nome, detalhe: r.detalhe });
            if (alvo.itens.some((x) => chaveItem(x) === chaveItem(novo))) { toastr["info"](`${r.nome} já está na lista.`); return; }
            alvo.itens.push(novo);
            mostrar();
            aoAlterar();
            if (def.valor && def.valor()) $(`#lista_${chave} .valor-item`).last().trigger("focus");
        },
    });
}

async function trocarLista(nova) {
    const p = estado.prod;
    if (p.itens.length) {
        const ok = await Swal.fire({ icon: "question", title: "Trocar a lista", text: `Os ${p.itens.length} item(ns) de ${rotuloLista().toLowerCase()} saem. Continuar?`, showCancelButton: true, confirmButtonText: "Trocar", cancelButtonText: "Voltar", confirmButtonColor: "#375265" });
        if (!ok.isConfirmed) { $("#lista_produto").val(p.lista); return; }
    }
    p.lista = nova;
    p.itens = [];
    mostrar();
    aoAlterar();
}

/** Transações de outra empresa (quando a regra é de uma empresa). */
export const transacoesDeOutraEmpresa = (empresa) => (Number(empresa) ? estado.trans.itens.filter((x) => Number(x.filial) !== Number(empresa)) : []);

/** Monta as partes. dados = a regra (GET /regra_ibscbs/:id) ou null (nova). empresa() devolve a empresa escolhida. */
export async function iniciarAplicacao({ tela: t, dados, modo, aoAlterar: alterou, empresa }) {
    tela = t;
    leitura = modo === "view";
    aoAlterar = alterou;
    empresaDaRegra = empresa;
    const copia = (x) => ({ ...x, filial: x.filial || 0 });
    const parte = (nome, padrao) => ({ tipo: (dados && dados[nome] && dados[nome].tipo) || padrao, itens: ((dados && dados[nome] && dados[nome].itens) || []).map(copia) });
    const p = (dados && dados.produtos) || {};
    const c = { ...(p.condicional || {}) };
    c.tipos = Array.isArray(c.tipos) ? c.tipos : tela.tipos_produto.map(() => false);
    estado.local = parte("localidades", "G");
    estado.trans = parte("transacoes", "G");
    // A cópia nasce sem as transações que o usuário não vê
    estado.trans.ocultas = modo === "create" ? 0 : Number(dados && dados.transacoes && dados.transacoes.ocultas) || 0;
    estado.prod = { tipo: p.tipo || "G", lista: tela.listas_produto[p.lista] ? p.lista : "P", itens: (p.itens || []).map(copia), condicional: c };
    estado.serv = parte("servicos", "G");
    estado.ativ = parte("atividades", "G");

    $("#aplic_local").html(opcoes(Object.entries(tela.aplicacoes_local), estado.local.tipo));
    $("#aplic_trans").html(opcoes(Object.entries(tela.aplicacoes_transacao), estado.trans.tipo));
    $("#aplic_prod").html(opcoes(Object.entries(tela.aplicacoes_produto), estado.prod.tipo));
    $("#aplic_serv").html(opcoes(Object.entries(tela.aplicacoes_servico), estado.serv.tipo));
    $("#aplic_ativ").html(opcoes(Object.entries(tela.aplicacoes_atividade), estado.ativ.tipo));
    $("#lista_produto").html(Object.entries(tela.listas_produto).map(([k, rotulo]) => `<option value="${k}"${k === estado.prod.lista ? " selected" : ""}>${escapar(rotulo)}${listaGravavel(k) ? "" : " (não disponível neste banco)"}</option>`).join(""));
    montarCondicional();
    mostrar();
    await carregarSubgrupos(c.grupo, c.subgrupo);
    if (leitura) return;

    const trocar = (id, chave) => $(id).on("change", function () { estado[chave].tipo = $(this).val(); mostrar(); aoAlterar(); });
    trocar("#aplic_local", "local");
    trocar("#aplic_trans", "trans");
    trocar("#aplic_prod", "prod");
    trocar("#aplic_serv", "serv");
    trocar("#aplic_ativ", "ativ");
    $("#lista_produto").on("change", function () { trocarLista($(this).val()); });
    $(".btn-adicionar").on("click", function () { adicionar($(this).data("lista"), $(this).data("tipo") || ""); });
    $("#form-cadastro")
        .on("click", ".item-remover", function () {
            const chave = $(this).data("lista");
            const item = String($(this).data("item"));
            estado[chave].itens = estado[chave].itens.filter((x) => chaveItem(x) !== item);
            mostrar();
            aoAlterar();
        })
        .on("input", ".valor-item", function () {
            const chave = $(this).data("lista");
            const x = estado[chave].itens.find((i) => chaveItem(i) === String($(this).data("item")));
            if (x) x[LISTAS[chave].valor().campo] = lerNumero($(this).val());
            $(this).removeClass("is-invalid");
        })
        .on("blur", ".valor-item", function () {
            const v = lerNumero($(this).val());
            if (String($(this).val()).trim() && Number.isFinite(v)) $(this).val(num(v, Number($(this).data("casas")) || 2));
        });
    $("#parte_condicional")
        .on("change", "#prod_subgrupo", function () { estado.prod.condicional.subgrupo = Number($(this).val()) || 0; aoAlterar(); })
        .on("change", ".prod-tipo", function () { estado.prod.condicional.tipos[Number($(this).data("indice"))] = $(this).is(":checked"); aoAlterar(); })
        .on("click", "[data-prod-busca]", function () { BUSCAS[$(this).data("prod-busca")](); });
}

/** Cidades, transações, produtos, serviços e atividades no formato do POST/PUT. */
export function coletarAplicacao() {
    const { local, trans, prod, serv, ativ } = estado;
    return {
        localidades: { tipo: local.tipo, itens: local.itens.map((x) => ({ codigo: x.codigo })) },
        transacoes: { tipo: trans.tipo, itens: trans.itens.map((x) => ({ codigo: x.codigo, filial: x.filial || 0 })) },
        produtos: { tipo: prod.tipo, lista: prod.lista, itens: prod.itens.map((x) => ({ codigo: x.codigo, pauta: x.pauta || 0 })), condicional: { ...prod.condicional } },
        servicos: { tipo: serv.tipo, itens: serv.itens.map((x) => ({ tipo: x.tipo, codigo: x.codigo })) },
        atividades: { tipo: ativ.tipo, itens: ativ.itens.map((x) => ({ codigo: x.codigo, ctm: x.ctm || 0 })) },
    };
}

/** Prioridade pelos produtos: 1 específica, 2 condicional, 3 geral, 4 não aplicável. */
export const prioridadeAtual = () => ({ E: 1, C: 2, G: 3 }[estado.prod.tipo] || 4);
export const transacaoEspecifica = () => estado.trans.tipo === "E";

/** Problemas que dá para apontar antes de gravar: [{ alvo, texto }]. */
export function problemasAplicacao() {
    const p = [];
    const { local, trans, prod, serv, ativ } = estado;
    if (local.tipo === "E" && !local.itens.length) p.push({ alvo: '[data-lista="local"]', texto: "Cidades: inclua ao menos uma cidade." });
    if (trans.tipo === "E" && !trans.itens.length && !trans.ocultas) p.push({ alvo: '[data-lista="trans"]', texto: "Transações: inclua ao menos uma transação." });
    if (trans.ocultas && (trans.tipo !== "E" || empresaDaRegra())) {
        p.push({ alvo: trans.tipo !== "E" ? "#aplic_trans" : "#empresa", texto: `A regra tem ${textoOcultas(trans.ocultas)}: mantenha "Todas as empresas" e as transações específicas.` });
    }
    const outras = transacoesDeOutraEmpresa(empresaDaRegra());
    if (trans.tipo === "E" && outras.length) p.push({ alvo: '[data-lista="trans"]', texto: `Transações: ${outras.map((x) => x.nome || x.codigo).join(", ")} não são da empresa da regra.` });
    if (prod.tipo === "E" && !listaGravavel(prod.lista)) p.push({ alvo: "#lista_produto", texto: `Este banco ainda não grava listas de ${rotuloLista().toLowerCase()}: escolha outra lista.` });
    if (prod.tipo === "E" && !prod.itens.length) p.push({ alvo: '[data-lista="prod"]', texto: `Produtos: inclua ao menos um item em ${rotuloLista().toLowerCase()}.` });
    if (prod.tipo === "C" && !prod.condicional.tipos.some(Boolean)) p.push({ alvo: "#prod_tipo_0", texto: "Produtos (condicional): marque ao menos um tipo de produto." });
    if (serv.tipo === "C" && !serv.itens.length) p.push({ alvo: '[data-lista="serv"]', texto: "Serviços: inclua ao menos um serviço, item da lista ou NBS." });
    if (ativ.tipo === "E" && !ativ.itens.length) p.push({ alvo: '[data-lista="ativ"]', texto: "Atividades: inclua ao menos um CNAE." });
    if (prod.tipo === "N" && serv.tipo === "N") p.push({ alvo: "#aplic_prod", texto: "A regra precisa valer para produtos e/ou serviços." });
    return p;
}
