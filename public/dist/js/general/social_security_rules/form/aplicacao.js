import { api_get } from "../../../helpers/api/get.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { escapar } from "../../../helpers/acoes_registro.js";

/*
 * Aplicação da regra de contribuição previdenciária (aba "Aplicação" do TCad_RegraContribPrev): produtos (não se aplica,
 * geral, condicional por grupo, subgrupo, marca, classificação fiscal, fornecedor e tipos, ou específica por produtos,
 * classificações fiscais, grupos ou padronizados), serviços (não se aplica, geral ou específica por serviços ou grupos) e
 * atividades CNAE (geral ou específica). As opções vêm de GET /regra_contribprev/filtros ("tela"); as buscas das listas,
 * de /regra_contribprev/busca/:lista.
 */

let tela = null;
let leitura = false;
let aoAlterar = () => {};
const estado = { prod: null, serv: null, ativ: null };

const opcoes = (pares, atual) => pares.map(([v, t]) => `<option value="${escapar(v)}"${String(v) === String(atual) ? " selected" : ""}>${escapar(t)}</option>`).join("");
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const rotulo = (chave) => ({ prod: () => tela.listas_produto[estado.prod.lista], serv: () => tela.listas_servico[estado.serv.lista], ativ: () => "Atividades (CNAE)" })[chave]() || "Itens";

/* Cada lista: a busca (/regra_contribprev/busca/:fonte), a contagem e o texto sem itens. */
const LISTAS = {
    prod: { busca: () => estado.prod.lista, campoLista: "#lista_produto" },
    serv: { busca: () => (estado.serv.lista === "G" ? "GS" : "S"), campoLista: "#lista_servico" },
    ativ: { busca: () => "A", campoLista: null },
};

function linhasItens(chave) {
    const itens = estado[chave].itens;
    if (!itens.length) return `<tr><td colspan="3" class="text-muted small">Nenhum item na lista.${leitura ? "" : ' Use "Adicionar" para incluir.'}</td></tr>`;
    return itens.map((x) => `
        <tr>
            <td class="text-nowrap grid-numero" style="width:7rem">${escapar(x.codigo)}</td>
            <td><span class="item-nome">${escapar(x.nome || "")}</span>${x.detalhe ? `<div class="small text-muted item-detalhe">${escapar(x.detalhe)}</div>` : ""}</td>
            <td class="text-right" style="width:3rem">${leitura ? "" : `<button type="button" class="btn btn-sm btn-link text-danger item-remover" data-lista="${chave}" data-item="${escapar(x.codigo)}" aria-label="Remover ${escapar(x.nome || x.codigo)}"><i class="fas fa-times"></i></button>`}</td>
        </tr>`).join("");
}

/** Redesenha as listas e mostra só as partes do tipo de aplicação escolhido. */
function mostrar() {
    const { prod, serv, ativ } = estado;
    $("#aplic_prod").val(prod.tipo);
    $("#aplic_serv").val(serv.tipo);
    $("#aplic_ativ").val(ativ.tipo);
    $("#lista_produto").closest(".form-group").parent().toggle(prod.tipo === "E");
    $("#lista_servico").closest(".form-group").parent().toggle(serv.tipo === "E");
    $("#parte_condicional").toggle(prod.tipo === "C");
    for (const chave of Object.keys(LISTAS)) {
        $(`#parte_${chave}`).toggle(estado[chave].tipo === "E");
        $(`#lista_${chave}`).html(linhasItens(chave));
        const n = estado[chave].itens.length;
        $(`#qtd_${chave}`).text(chave === "ativ" ? plural(n, "CNAE", "CNAEs") : `${plural(n, "item", "itens")} em ${rotulo(chave).toLowerCase()}`);
        if (chave !== "ativ") $(`.btn-adicionar[data-lista="${chave}"]`).html(`<i class="fas fa-plus mr-1"></i> Adicionar: ${escapar(rotulo(chave).toLowerCase())}`);
    }
}

/* ---------- condicional ---------- */

const campoBusca = (id, rotuloCampo, texto, placeholder = "Todos") => `
    <div class="col-12 col-md-6 col-xl-4"><div class="form-group">
        <label for="prod_${id}_texto" class="small">${rotuloCampo}</label>
        <div class="input-group input-group-sm">
            <input type="text" id="prod_${id}_texto" class="form-control" readonly value="${escapar(texto)}" placeholder="${leitura ? "" : placeholder}" data-prod-busca="${id}" ${leitura ? "disabled" : ""}>
            ${leitura ? "" : `<div class="input-group-append"><button type="button" class="btn btn-outline-secondary" data-prod-busca="${id}" aria-label="Buscar ${escapar(rotuloCampo)}"><i class="fas fa-search"></i></button></div>`}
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
        ${campoBusca("marca", "Marca", texto("marca"), "Todas")}
        ${campoBusca("classificacao_fiscal", "Classificação fiscal", texto("classificacao_fiscal"), "Todas")}
        ${campoBusca("fornecedor", "Fornecedor do produto", texto("fornecedor"))}`);
    $("#tipos_produto").html(tela.tipos_produto.map((t, i) => `<div class="custom-control custom-checkbox">
        <input type="checkbox" class="custom-control-input prod-tipo" id="prod_tipo_${i}" data-indice="${i}" ${c.tipos[i] ? "checked" : ""} ${leitura ? "disabled" : ""}>
        <label class="custom-control-label small" for="prod_tipo_${i}">${escapar(t)}</label></div>`).join(""));
}

async function carregarSubgrupos(grupo, selecionado = 0) {
    const $s = $("#prod_subgrupo").html('<option value="0">Todos</option>').prop("disabled", leitura || !Number(grupo));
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
        titulo: "Fornecedor do produto", endpoint: "/regra_contribprev/busca/F", placeholder: "Razão social, fantasia, CNPJ ou código",
        item: (f) => ({ codigo: f.codigo, titulo: f.nome, subtitulo: f.detalhe }),
        aoSelecionar: (f) => definir("fornecedor", f.codigo, `${f.codigo} - ${f.nome}`),
        aoLimpar: () => definir("fornecedor", 0, ""), temValor: () => !!estado.prod.condicional.fornecedor,
    }),
};

/* ---------- listas ---------- */

function adicionar(chave) {
    const alvo = estado[chave];
    abrirBusca({
        titulo: `Adicionar: ${rotulo(chave).toLowerCase()}`, endpoint: `/regra_contribprev/busca/${LISTAS[chave].busca()}`, placeholder: "Nome ou código",
        item: (r) => ({ codigo: r.codigo, titulo: r.nome, subtitulo: r.detalhe, selo: alvo.itens.some((x) => Number(x.codigo) === Number(r.codigo)) ? { texto: "Já na lista", cor: "secondary" } : null }),
        aoSelecionar: (r) => {
            if (alvo.itens.some((x) => Number(x.codigo) === Number(r.codigo))) { toastr["info"](`${r.nome} já está na lista.`); return; }
            alvo.itens.push({ codigo: r.codigo, nome: r.nome, detalhe: r.detalhe });
            mostrar();
            aoAlterar();
        },
    });
}

async function trocarLista(chave, nova) {
    const p = estado[chave];
    if (p.itens.length) {
        const ok = await Swal.fire({ icon: "question", title: "Trocar a lista", text: `Os ${p.itens.length} item(ns) de ${rotulo(chave).toLowerCase()} saem. Continuar?`, showCancelButton: true, confirmButtonText: "Trocar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f" });
        if (!ok.isConfirmed) { $(LISTAS[chave].campoLista).val(p.lista); return; }
    }
    p.lista = nova;
    p.itens = [];
    mostrar();
    aoAlterar();
}

/** Monta as partes. dados = a regra (GET /regra_contribprev/:id) ou null (nova: tudo geral, todos os tipos marcados). */
export async function iniciarAplicacao({ tela: t, dados, modo, aoAlterar: alterou }) {
    tela = t;
    leitura = modo === "view";
    aoAlterar = alterou;
    const p = (dados && dados.produtos) || {};
    const s = (dados && dados.servicos) || {};
    const c = { ...(p.condicional || {}) };
    // Regra nova: todos os tipos de produto marcados, como no desktop
    c.tipos = Array.isArray(c.tipos) ? c.tipos : tela.tipos_produto.map(() => true);
    const copia = (x) => ({ ...x });
    estado.prod = { tipo: p.tipo || "G", lista: tela.listas_produto[p.lista] ? p.lista : "P", itens: (p.itens || []).map(copia), condicional: c };
    estado.serv = { tipo: s.tipo || "G", lista: tela.listas_servico[s.lista] ? s.lista : "S", itens: (s.itens || []).map(copia) };
    const a = (dados && dados.atividades) || {};
    // "Não aplicável" (N) no CNAE fazia a regra nunca valer: a tela mostra geral para a pessoa salvar corrigido
    estado.ativ = { tipo: tela.aplicacoes_cnae[a.tipo] ? a.tipo : "G", itens: (a.itens || []).map(copia) };

    $("#aplic_prod").html(opcoes(Object.entries(tela.aplicacoes_produto), estado.prod.tipo));
    $("#aplic_serv").html(opcoes(Object.entries(tela.aplicacoes_servico), estado.serv.tipo));
    $("#lista_produto").html(opcoes(Object.entries(tela.listas_produto), estado.prod.lista));
    $("#lista_servico").html(opcoes(Object.entries(tela.listas_servico), estado.serv.lista));
    $("#aplic_ativ").html(opcoes(Object.entries(tela.aplicacoes_cnae), estado.ativ.tipo));
    montarCondicional();
    mostrar();
    await carregarSubgrupos(c.grupo, c.subgrupo);
    if (leitura) return;

    const trocar = (id, chave) => $(id).on("change", function () {
        estado[chave].tipo = $(this).val();
        // Ao ligar a condicional sem nenhum tipo marcado, marca todos (o padrão do desktop)
        if (chave === "prod" && estado.prod.tipo === "C" && !estado.prod.condicional.tipos.some(Boolean)) {
            estado.prod.condicional.tipos = tela.tipos_produto.map(() => true);
            $(".prod-tipo").prop("checked", true);
        }
        mostrar();
        aoAlterar();
    });
    trocar("#aplic_prod", "prod");
    trocar("#aplic_serv", "serv");
    trocar("#aplic_ativ", "ativ");
    $("#lista_produto").on("change", function () { trocarLista("prod", $(this).val()); });
    $("#lista_servico").on("change", function () { trocarLista("serv", $(this).val()); });
    $(".btn-adicionar").on("click", function () { adicionar($(this).data("lista")); });
    $("#form-cadastro").on("click", ".item-remover", function () {
        const chave = $(this).data("lista");
        const item = Number($(this).data("item"));
        estado[chave].itens = estado[chave].itens.filter((x) => Number(x.codigo) !== item);
        mostrar();
        aoAlterar();
    });
    $("#parte_condicional")
        .on("change", "#prod_subgrupo", function () { estado.prod.condicional.subgrupo = Number($(this).val()) || 0; aoAlterar(); })
        .on("change", ".prod-tipo", function () { estado.prod.condicional.tipos[Number($(this).data("indice"))] = $(this).is(":checked"); aoAlterar(); })
        .on("click", "[data-prod-busca]", function () { BUSCAS[$(this).data("prod-busca")](); });
}

/** Produtos, serviços e CNAEs no formato do POST/PUT. */
export function coletarAplicacao() {
    const { prod, serv, ativ } = estado;
    return {
        produtos: { tipo: prod.tipo, lista: prod.lista, itens: prod.itens.map((x) => ({ codigo: x.codigo })), condicional: { ...prod.condicional, nomes: undefined } },
        servicos: { tipo: serv.tipo, lista: serv.lista, itens: serv.itens.map((x) => ({ codigo: x.codigo })) },
        atividades: { tipo: ativ.tipo, itens: ativ.itens.map((x) => ({ codigo: x.codigo })) },
    };
}

/** Prioridades: produtos 1 específica, 2 condicional, 3 geral, 4 não se aplica; serviços 1 específica, 2 geral, 3 não se aplica. */
export const prioridadeAtual = () => ({ E: 1, C: 2, G: 3 }[estado.prod.tipo] || 4);
export const prioridadeServico = () => ({ E: 1, G: 2 }[estado.serv.tipo] || 3);

/** Problemas que dá para apontar antes de gravar: [{ alvo, texto }]. */
export function problemasAplicacao() {
    const p = [];
    const { prod, serv, ativ } = estado;
    if (prod.tipo === "N" && serv.tipo === "N") p.push({ alvo: "#aplic_prod", texto: "A regra precisa valer para produtos, serviços ou ambos." });
    if (ativ.tipo === "E" && !ativ.itens.length) p.push({ alvo: '[data-lista="ativ"]', texto: "Atividades: inclua ao menos um CNAE." });
    if (prod.tipo === "E" && !prod.itens.length) p.push({ alvo: '[data-lista="prod"]', texto: `Produtos: inclua ao menos um item em ${rotulo("prod").toLowerCase()}.` });
    if (prod.tipo === "C" && !prod.condicional.tipos.some(Boolean)) p.push({ alvo: "#prod_tipo_0", texto: "Produtos (condicional): marque ao menos um tipo de produto." });
    if (serv.tipo === "E" && !serv.itens.length) p.push({ alvo: '[data-lista="serv"]', texto: `Serviços: inclua ao menos um item em ${rotulo("serv").toLowerCase()}.` });
    return p;
}
