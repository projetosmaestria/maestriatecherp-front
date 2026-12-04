import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar } from "../utils/listagem.js";
import { lerNumero, formatarNumero, ligarCamposNumero } from "../../products/form/numeros.js";
import { iniciarUnidades, coletarUnidades, trocarUnidades } from "../../products/form/unidades.js";
import { iniciarPrecos, coletarPrecos, coletarEdicoesPreco, recalcularPrecos, aplicarNivel } from "../../products/form/precos.js";
import { iniciarFotos } from "../../products/form/fotos.js";
import { iniciarEstrutura, coletarEstrutura } from "../../products/form/estrutura.js";
import {
    iniciarCaracteristicas, coletarCaracteristicas, iniciarServicos, coletarServicos, desenharEstruturaLeitura,
    iniciarEtiquetas, coletarEtiquetas, buscarGrade,
} from "./engenharia.js";

/*
 * Formulário de Cadastros > Produtos > Grades (criar, editar e visualizar), como o TFRM_CadastroGrade do SAX desktop:
 * dados comuns, variações (cada combinação de valores das características vira um produto, com código de barras e peso
 * próprios), descrição montada dos produtos (modelo com marcadores), unidades, preços (o bloco do cadastro de produtos),
 * fiscal, estoque, medidas, características técnicas, estrutura e serviços, fotos, etiquetas, e-commerce, projeto e
 * observações. A API grava tudo numa transação e copia para os produtos da grade o que mudou.
 */

let alterado = false;
let leitura = false;
let modo = "create";
let regras = {};
let grade = null;
const marcarAlterado = () => (alterado = true);

// Campos simples da tela (id = nome na API)
const TEXTOS = ["descricao", "descr_reduz", "num_original", "outro_cod", "num_fabricante", "ppb", "msg_produto", "aplicacao", "observacoes", "observacoes2", "observacoes3",
    "descricao_ecommerce", "descricao_ecommerce_lingua_2", "informacao_html", "configuracao_nome_produto", "data_lancamento"];
const NUMEROS = { estoque_min: 3, estoque_max: 3, peso: 4, cm_cubico: 3, volumes: 2, garantia: 0, crossdocking_skyhub: 0 };
const SELECTS = ["tipo", "subgrupo", "categoria", "origem", "carac_descr", "tipo_identificacao", "nivel", "local_produto"];
const CHAVES = {
    ativo: "S", mov_saldo: "N", contr_lote_serie: "N", produto_sem_gtin: "N", usar_desc: "S", indexado: "N", destacar: "N",
    integrar_saxweb: "N", integrar_corpem: "N", integrar_wapstore: "N", integrar_skyhub: "N",
};

// Variações: características escolhidas (eixos), valores marcados e as variações (produtos)
let caracteristicas = [];
let eixos = [];
let variacoes = [];
let removidas = [];
let custoOriginal = { custo_medio: null, ult_custo: null };
// Duplicar grade: código da grade de origem (create?copiar=<código>)
const copiarDe = (() => { const c = new URLSearchParams(location.search).get("copiar"); return /^\d+$/.test(c || "") ? c : ""; })();

function urlBase() {
    return window.base_url || "";
}

function definir(campo, valor, texto) {
    $("#" + campo).val(valor || 0);
    $("#" + campo + "_texto").val(Number(valor) ? texto : "");
}

// Descrição do NCM: o último nível da hierarquia, com o anterior quando ele é genérico ("Outros")
function ultimoTrecho(texto) {
    const niveis = String(texto || "").split(";").map((t) => t.replace(/^[\s-]+/, "").replace(/[\s:.]+$/, "").trim()).filter(Boolean);
    const ultimo = niveis.pop() || "";
    return ultimo.length < 25 && niveis.length ? `${niveis.pop()} › ${ultimo}` : ultimo;
}

async function carregarSubgrupos(grupo, selecionado = 0) {
    const $sub = $("#subgrupo").html('<option value="0">Sem subgrupo</option>');
    if (!Number(grupo)) return;
    const resposta = await api_get("/subgrupo/", { cod_grupo: grupo, limit: -1, ordem: JSON.stringify([{ campo: "descricao", ordem: "asc" }]) }).catch(() => null);
    const lista = resposta && Array.isArray(resposta.data) ? resposta.data : [];
    $sub.append(lista.map((s) => `<option value="${s.codigo}" data-reduzida="${escapar(s.descricao_reduzida || "")}">${escapar(s.descricao)}</option>`).join(""));
    if (Number(selecionado) && !lista.some((s) => Number(s.codigo) === Number(selecionado))) $sub.append(`<option value="${selecionado}">${selecionado} - subgrupo inválido</option>`);
    $sub.val(String(selecionado || 0));
}

async function carregarCategorias(selecionada = 0) {
    const resposta = await api_get("/categoria/", { limit: -1, ordem: JSON.stringify([{ campo: "descricao", ordem: "asc" }]) }).catch(() => null);
    const lista = resposta && Array.isArray(resposta.data) ? resposta.data : [];
    $("#categoria").append(lista.filter((c) => c.ativo !== "N" || Number(c.codigo) === Number(selecionada)).map((c) => `<option value="${c.codigo}">${escapar(c.descricao)}</option>`).join(""));
    $("#categoria").val(String(selecionada || 0));
}

let grupoInfo = { codigo: 0, nome: "", nome_reduzido: "" };

const BUSCAS = {
    grupo: () => abrirBusca({
        titulo: "Grupo de produtos",
        endpoint: "/grupo/",
        params: { ativo: "S" },
        placeholder: "Nome ou código",
        ordem: { campo: "nome", ordem: "asc" },
        item: (g) => ({ codigo: g.codigo, titulo: g.nome, subtitulo: `${Number(g.qtd_subgrupos) || 0} subgrupo(s) · ${Number(g.qtd_produtos) || 0} produto(s)` }),
        aoSelecionar: async (g) => {
            const mudou = Number($("#grupo").val()) !== Number(g.codigo);
            definir("grupo", g.codigo, `${g.codigo} - ${g.nome}`);
            grupoInfo = { codigo: g.codigo, nome: g.nome, nome_reduzido: g.nome_reduzido || "" };
            if (mudou) await carregarSubgrupos(g.codigo);
            marcarAlterado();
            desenharPrevia();
        },
    }),
    marca: () => abrirBusca({
        titulo: "Marca",
        endpoint: "/marca/",
        params: { ativo: "S" },
        placeholder: "Nome ou código",
        ordem: { campo: "descricao", ordem: "asc" },
        item: (m) => ({ codigo: m.codigo, titulo: m.descricao, subtitulo: `${Number(m.qtd_produtos) || 0} produto(s)` }),
        aoSelecionar: (m) => { definir("marca", m.codigo, `${m.codigo} - ${m.descricao}`); marcarAlterado(); },
        aoLimpar: () => { definir("marca", 0, ""); marcarAlterado(); },
        temValor: () => !!Number($("#marca").val()),
    }),
    class_fiscal: () => abrirBusca({
        titulo: "Classificação fiscal (NCM)",
        endpoint: "/class_fiscal/",
        placeholder: "NCM (ex.: 6109.10) ou descrição",
        ordem: { campo: "ncm", ordem: "asc" },
        item: (c) => ({ codigo: c.codigo, titulo: `${c.ncm}${c.ex && c.ex !== "00" ? ` ex ${c.ex}` : ""}`, subtitulo: ultimoTrecho(c.descricao) }),
        aoSelecionar: (c) => { definir("class_fiscal", c.codigo, `${c.ncm} - ${ultimoTrecho(c.descricao)}`); marcarAlterado(); },
    }),
    id_projeto: () => abrirBusca({
        titulo: "Projeto",
        endpoint: "/projeto/",
        params: { ativo: "S" },
        placeholder: "Descrição do projeto",
        item: (p) => ({ codigo: p.id_projeto, titulo: p.descricao, subtitulo: `Projeto ${p.id_projeto}${p.nome_cliente ? ` · ${p.nome_cliente}` : ""}` }),
        aoSelecionar: (p) => {
            if (Number($("#id_projeto").val()) !== Number(p.id_projeto)) definir("id_atividade", 0, "");
            definir("id_projeto", p.id_projeto, `${p.id_projeto} - ${p.descricao}`);
            marcarAlterado();
        },
        aoLimpar: () => { definir("id_projeto", 0, ""); definir("id_atividade", 0, ""); marcarAlterado(); },
        temValor: () => !!Number($("#id_projeto").val()),
    }),
    id_atividade: () => {
        const projeto = Number($("#id_projeto").val());
        if (!projeto) return Swal.fire({ icon: "info", title: "Escolha o projeto", text: "A atividade é escolhida entre as do projeto." });
        return abrirBusca({
            titulo: "Atividade do projeto",
            endpoint: "/projeto_atividade/",
            params: { id_projeto: projeto },
            placeholder: "Descrição da atividade",
            item: (a) => ({ codigo: a.id_atividade, titulo: a.descricao, subtitulo: `Atividade ${a.id_atividade}` }),
            aoSelecionar: (a) => { definir("id_atividade", a.id_atividade, `${a.id_atividade} - ${a.descricao}`); marcarAlterado(); },
            aoLimpar: () => { definir("id_atividade", 0, ""); marcarAlterado(); },
            temValor: () => !!Number($("#id_atividade").val()),
        });
    },
};

// ---------- Variações ----------

const caracteristica = (codigo) => caracteristicas.find((c) => Number(c.codigo) === Number(codigo));
const chave = (v) => eixos.map((e) => v.valores[e] || "").join(" / ");
const pesoDaGrade = () => lerNumero($("#peso").val()) || 0;

function ordenarEixos() {
    eixos.sort((a, b) => {
        const ca = caracteristica(a) || {};
        const cb = caracteristica(b) || {};
        return (ca.ordem ?? 9999) - (cb.ordem ?? 9999) || String(ca.descricao).localeCompare(String(cb.descricao));
    });
}

function desenharEixos() {
    if (leitura) return;
    $("#lista_eixos").html(caracteristicas.length
        ? caracteristicas.map((c) => `
            <div class="custom-control custom-checkbox">
                <input type="checkbox" class="custom-control-input eixo" id="eixo_${c.codigo}" value="${c.codigo}" ${eixos.includes(Number(c.codigo)) ? "checked" : ""}>
                <label class="custom-control-label" for="eixo_${c.codigo}">${escapar(c.descricao)} <small class="text-muted">(${(c.valores || []).length})</small></label>
            </div>`).join("")
        : `<span class="text-muted">Nenhuma característica cadastrada. <a href="${urlBase()}/general/grade_characteristics/create" target="_blank" rel="noopener">Cadastre cor, tamanho etc.</a></span>`);

    // Valores marcados: os já usados nas variações ficam marcados
    $("#valores_eixos").html(eixos.map((e) => {
        const c = caracteristica(e);
        if (!c) return "";
        const usados = new Set(variacoes.map((v) => v.valores[e]).filter(Boolean));
        return `
            <div class="col-12 col-md-4 mb-2">
                <label class="d-block">${escapar(c.descricao)}</label>
                <div class="d-flex flex-wrap" style="gap: .15rem .9rem">
                    ${(c.valores || []).map((v) => `
                        <div class="custom-control custom-checkbox">
                            <input type="checkbox" class="custom-control-input valor-eixo" id="ve_${e}_${v.codigo}" data-eixo="${e}" value="${escapar(v.valor)}" ${usados.has(v.valor) ? "checked" : ""}>
                            <label class="custom-control-label" for="ve_${e}_${v.codigo}">${escapar(v.valor)}</label>
                        </div>`).join("") || '<span class="text-muted small">Sem valores cadastrados</span>'}
                </div>
            </div>`;
    }).join(""));
    desenharMarcadores();
}

function desenharVariacoes() {
    const ativas = variacoes.filter((v) => v.ativo !== "N").length;
    $("#resumo_variacoes").text(variacoes.length ? `(${variacoes.length}${ativas !== variacoes.length ? `, ${ativas} ativa(s)` : ""})` : "");
    if (!variacoes.length) {
        $("#lista_variacoes").html(`<p class="text-muted mb-0">${leitura ? "Nenhuma variação." : "Nenhuma variação. Escolha as características, marque os valores e clique em Gerar variações."}</p>`);
        desenharPrevia();
        return;
    }
    const dis = leitura ? "disabled" : "";
    const pesoGrade = formatarNumero(pesoDaGrade(), 4, 0) || "0";
    const cabecalho = eixos.map((e) => `<th>${escapar((caracteristica(e) || {}).descricao || "")}</th>`).join("");
    $("#lista_variacoes").html(`
        <div class="table-responsive"><table class="table grid-padrao tabela-variacoes mb-0">
            <thead><tr>${cabecalho}<th>Código de barras</th><th style="width: 8rem">Peso (kg)</th><th>Produto</th><th>Ativa</th>${leitura ? "" : "<th></th>"}</tr></thead>
            <tbody>${variacoes.map((v, i) => `
                <tr data-indice="${i}">
                    ${eixos.map((e) => {
                        const c = caracteristica(e) || { valores: [] };
                        if (leitura) return `<td data-rotulo="${escapar(c.descricao)}"><span class="grid-titulo">${escapar(v.valores[e] || "—")}</span></td>`;
                        const opcoes = (c.valores || []).map((x) => `<option ${x.valor === v.valores[e] ? "selected" : ""}>${escapar(x.valor)}</option>`).join("");
                        return `<td data-rotulo="${escapar(c.descricao)}"><select class="form-control form-control-sm var-valor" data-eixo="${e}" id="var_${i}_${e}"><option value="">—</option>${opcoes}</select></td>`;
                    }).join("")}
                    <td data-rotulo="Código de barras"><input type="text" class="form-control form-control-sm var-barras" id="var_barras_${i}" maxlength="80" style="text-transform: uppercase" value="${escapar(v.num_fabricante || "")}" placeholder="${v.produto ? String(v.produto).padStart(6, "0") : "automático"}" aria-label="Código de barras" ${dis}></td>
                    <td data-rotulo="Peso (kg)"><input type="text" inputmode="decimal" class="form-control form-control-sm text-right var-peso" id="var_peso_${i}" value="${v.peso === null || v.peso === undefined || v.peso === "" ? "" : escapar(formatarNumero(v.peso, 4, 0))}" placeholder="${escapar(pesoGrade)}" aria-label="Peso" ${dis}></td>
                    <td data-rotulo="Produto">${v.produto
                        ? `<a href="${urlBase()}/general/products/view/${v.produto}" target="_blank" rel="noopener" title="${escapar(v.descricao || "")}">${v.produto}</a>${Number(v.estoque) ? ` <small class="text-muted" title="Soma de todos os setores, inclusive os que não entram no estoque atual (a prévia da listagem mostra só o estoque atual)">estoque em todos os setores ${formatarNumero(v.estoque, 3, 0)}</small>` : ""}`
                        : '<span class="badge badge-info">Nova</span>'}</td>
                    <td data-rotulo="Ativa">
                        <div class="custom-control custom-switch">
                            <input type="checkbox" class="custom-control-input var-ativo" id="var_ativo_${i}" ${v.ativo !== "N" ? "checked" : ""} ${dis}>
                            <label class="custom-control-label" for="var_ativo_${i}"><span class="sr-only">Ativa</span></label>
                        </div>
                    </td>
                    ${leitura ? "" : `<td class="text-right"><button type="button" class="btn btn-sm btn-outline-danger var-remover" title="${v.produto ? "Remover (só se o produto não tiver movimento)" : "Remover"}"><i class="fas fa-trash-alt"></i></button></td>`}
                </tr>`).join("")}
            </tbody>
        </table></div>`);
    desenharPrevia();
}

/** Gera as combinações dos valores marcados que ainda não existem. */
function gerarVariacoes() {
    if (!eixos.length) {
        Swal.fire({ icon: "info", title: "Escolha as características", text: "Marque ao menos uma característica (ex.: cor) e os valores desejados." });
        return;
    }
    const marcados = eixos.map((e) => $(`.valor-eixo[data-eixo=${e}]:checked`).map((_, el) => el.value).get());
    const vazio = eixos.findIndex((e, i) => !marcados[i].length);
    if (vazio >= 0) {
        Swal.fire({ icon: "info", title: "Marque os valores", text: `Marque ao menos um valor de ${(caracteristica(eixos[vazio]) || {}).descricao}.` });
        return;
    }
    let combinacoes = [{}];
    eixos.forEach((e, i) => {
        combinacoes = combinacoes.flatMap((c) => marcados[i].map((valor) => ({ ...c, [e]: valor })));
    });
    const existentes = new Set(variacoes.map(chave));
    let novas = 0;
    combinacoes.forEach((valores) => {
        const v = { produto: 0, valores, num_fabricante: "", peso: null, ativo: "S" };
        if (existentes.has(chave(v))) return;
        variacoes.push(v);
        novas++;
    });
    desenharVariacoes();
    if (novas) marcarAlterado();
    toastr[novas ? "success" : "info"](novas ? `${novas} variação(ões) incluída(s). Elas são gravadas ao salvar.` : "Todas as combinações marcadas já existem.");
}

async function removerVariacao(i) {
    const v = variacoes[i];
    if (v.produto && Number(v.estoque)) {
        await Swal.fire({ icon: "info", title: "Variação com estoque", html: `O produto ${v.produto} tem estoque e não pode ser excluído. Desmarque <b>Ativa</b> para tirá-lo de uso.` });
        return;
    }
    if (v.produto) {
        const r = await Swal.fire({
            icon: "question", title: "Remover a variação?", showCancelButton: true, confirmButtonText: "Remover", cancelButtonText: "Cancelar", confirmButtonColor: "#1e1d3f",
            html: `O produto ${v.produto} (${escapar(chave(v))}) será excluído ao salvar.<br><small>Se ele tiver movimento, a grade não é gravada e a variação volta para a lista: nesse caso desmarque <b>Ativa</b>.</small>`,
        });
        if (!(r.isConfirmed || r.value)) return;
        removidas.push({ ...v, indice: i });
    }
    variacoes.splice(i, 1);
    desenharVariacoes();
    marcarAlterado();
}

/** A API recusou excluir uma variação com movimento (409): ela volta para a lista, destacada. */
function devolverRemovida(produto) {
    const r = removidas.find((x) => Number(x.produto) === Number(produto));
    if (!r) return;
    removidas = removidas.filter((x) => x !== r);
    variacoes.splice(Math.min(r.indice, variacoes.length), 0, { ...r });
    desenharVariacoes();
    const $linha = $(`#lista_variacoes tr[data-indice=${variacoes.findIndex((v) => Number(v.produto) === Number(produto))}]`);
    $linha.addClass("table-warning");
    if ($linha.length) $linha[0].scrollIntoView({ block: "center" });
}

// ---------- Descrição montada (prévia) ----------

/** Marcadores do modelo (os do desktop: grade, grupo, subgrupo e cada característica escolhida). */
function marcadoresDisponiveis() {
    const grupo = (nome, campos) => ({ grupo: nome, itens: campos.map((c) => `[${nome}.${c}]`) });
    return [
        grupo("GRADE", ["DESCRIÇÃO", "DESCRIÇÃO REDUZIDA", "CÓDIGO"]),
        grupo("GRUPO", ["DESCRIÇÃO", "DESCRIÇÃO REDUZIDA", "CÓDIGO"]),
        grupo("SUBGRUPO", ["DESCRIÇÃO", "DESCRIÇÃO REDUZIDA", "CÓDIGO"]),
        ...eixos.map((e) => grupo(String((caracteristica(e) || {}).descricao || "").toLocaleUpperCase("pt-BR"), ["VALOR", "VALOR_REDUZIDO", "DESCRIÇÃO", "DESCRIÇÃO REDUZIDA"])),
    ];
}

function desenharMarcadores() {
    if (leitura) return;
    $("#marcadores").html(marcadoresDisponiveis().map((g) => g.itens.map((m) => `<button type="button" class="btn btn-sm btn-outline-secondary marcador" data-marcador="${escapar(m)}">${escapar(m)}</button>`).join("")).join(""));
}

function trocar(modelo, marcador, valor) {
    const alvo = marcador.toLocaleUpperCase("pt-BR");
    let resultado = "";
    let resto = modelo;
    for (;;) {
        const i = resto.toLocaleUpperCase("pt-BR").indexOf(alvo);
        if (i < 0) break;
        resultado += resto.slice(0, i) + (valor ?? "");
        resto = resto.slice(i + marcador.length);
    }
    return resultado + resto;
}

/** Mesma regra da API (services/geral/grade_regras.js), para a prévia da primeira variação. */
function descricaoMontada(v) {
    const valores = eixos.map((e) => v.valores[e] || "").filter(Boolean);
    const base = String($("#descricao").val() || "").trim();
    const padrao = valores.length ? `${base} - ${valores.join("/")}` : base;
    let r = String($("#configuracao_nome_produto").val() || "").trim();
    if (!r) return { padrao, personalizada: "" };
    const codigoGrade = $("#id").val() || "";
    const $sub = $("#subgrupo option:selected");
    const sub = Number($("#subgrupo").val()) ? { codigo: $("#subgrupo").val(), descricao: $sub.text(), reduzida: $sub.data("reduzida") || "" } : { codigo: "0", descricao: "", reduzida: "" };
    r = trocar(r, "[GRADE.CÓDIGO]", codigoGrade);
    r = trocar(r, "[GRADE.DESCRIÇÃO REDUZIDA]", $("#descr_reduz").val());
    r = trocar(r, "[GRADE.DESCRIÇÃO]", base);
    r = trocar(r, "[GRUPO.CÓDIGO]", String(Number($("#grupo").val()) || 0));
    r = trocar(r, "[GRUPO.DESCRIÇÃO REDUZIDA]", grupoInfo.nome_reduzido);
    r = trocar(r, "[GRUPO.DESCRIÇÃO]", grupoInfo.nome);
    r = trocar(r, "[SUBGRUPO.CÓDIGO]", sub.codigo);
    r = trocar(r, "[SUBGRUPO.DESCRIÇÃO REDUZIDA]", sub.reduzida);
    r = trocar(r, "[SUBGRUPO.DESCRIÇÃO]", sub.descricao);
    eixos.forEach((e) => {
        const c = caracteristica(e) || {};
        const nome = String(c.descricao || "").trim();
        if (!nome) return;
        const item = (c.valores || []).find((x) => x.valor === v.valores[e]) || {};
        r = trocar(r, `[${nome}.DESCRIÇÃO REDUZIDA]`, c.descricao_reduzida || "");
        r = trocar(r, `[${nome}.DESCRIÇÃO]`, nome);
        r = trocar(r, `[${nome}.VALOR_REDUZIDO]`, item.valor_reduzido || "");
        r = trocar(r, `[${nome}.VALOR]`, v.valores[e] || "");
    });
    return { padrao, personalizada: r };
}

function desenharPrevia() {
    const v = variacoes[0];
    if (!v) {
        $("#previa_descricao").html('<span class="text-muted">A prévia aparece depois de gerar as variações.</span>');
        return;
    }
    const { padrao, personalizada } = descricaoMontada(v);
    const tipo = Number($("#tipo_identificacao").val()) || 0;
    const rotulo = tipo === 1 ? $("#rotulo_num_original").text() : $("#rotulo_outro_cod").text();
    const descricao = tipo === 0 && personalizada ? personalizada : padrao;
    const partes = [`<b>Descrição:</b> ${escapar(descricao)}${descricao.length > 150 ? ' <span class="text-danger">(passa de 150 caracteres e será cortada)</span>' : ""}`];
    if (tipo !== 0 && personalizada) partes.push(`<b>${escapar(rotulo)}:</b> ${escapar(personalizada)}`);
    $("#previa_descricao").html(`Prévia da 1ª variação (${escapar(chave(v))}) · ${partes.join(" · ")}`);
}

// ---------- Leitura e gravação ----------

function preencher(g) {
    TEXTOS.forEach((campo) => $("#" + campo).val(g[campo] ?? ""));
    Object.entries(NUMEROS).forEach(([campo, casas]) => $("#" + campo).val(Number(g[campo]) ? formatarNumero(g[campo], casas, 0) : ""));
    Object.entries(CHAVES).forEach(([campo, padrao]) => $("#" + campo).prop("checked", (g[campo] || padrao) === "S"));
    $("#tipo").val(String(g.tipo ?? ""));
    $("#origem").val(String(g.origem || "0"));
    $("#carac_descr").val(g.carac_descr || "N");
    $("#tipo_identificacao").val(String(g.tipo_identificacao ?? 0));
    if (g.nivel && !$(`#nivel option[value="${g.nivel}"]`).length) $("#nivel").append(`<option value="${escapar(g.nivel)}">${escapar(g.nivel)} (inativo)</option>`);
    $("#nivel").val(g.nivel || "");
    if (g.local_produto && !$("#local_produto option").filter((_, o) => o.value === g.local_produto).length) $("#local_produto").append(`<option value="${escapar(g.local_produto)}">${escapar(g.local_produto)} (setor inativo)</option>`);
    $("#local_produto").val(g.local_produto || "");
    if (g.codigo || g.copia_de) {
        definir("grupo", g.grupo, `${g.grupo} - ${g.grupo_nome || ""}`);
        grupoInfo = { codigo: g.grupo, nome: g.grupo_nome || "", nome_reduzido: g.grupo_nome_reduzido || "" };
        definir("marca", g.marca, `${g.marca} - ${g.marca_nome || ""}`);
        definir("class_fiscal", g.class_fiscal, `${g.ncm || g.class_fiscal} - ${ultimoTrecho(g.class_fiscal_descricao)}`);
        definir("id_projeto", g.id_projeto, `Projeto ${g.id_projeto}`);
        definir("id_atividade", g.id_atividade, `Atividade ${g.id_atividade}`);
    }
    if (g.codigo) {
        $("#data_cadastro").val(g.data_cadastro || "");
        $("#data_recadastro").val(g.data_recadastro || "");
        $("#ult_fornecedor_texto").val(Number(g.ult_fornecedor) ? `${g.ult_fornecedor} - ${g.ult_fornecedor_nome || "não encontrado"}` : "");
        if (Number(g.wapstore_id)) { $("#bloco_wapstore").removeClass("d-none"); $("#wapstore_id").val(g.wapstore_id); }
        custoOriginal = { custo_medio: g.custo_medio, ult_custo: g.ult_custo };
        $("#custo_medio").val(g.custo_medio === null ? "" : formatarNumero(g.custo_medio, 4, 2));
        $("#ult_custo").val(g.ult_custo === null ? "" : formatarNumero(g.ult_custo, 4, 2));
        if (g.custos_ocultos) $("#custo_medio, #ult_custo").attr("placeholder", "sem a permissão 009.11");
    }
    eixos = (g.eixos || []).map((e) => Number(e.carac));
    const pesoGrade = Number(g.peso) || 0;
    variacoes = (g.variacoes || []).map((v) => ({
        ...v,
        // Peso igual ao da grade aparece vazio (segue o da grade); diferente, é o peso próprio da variação
        peso: v.peso === null || Number(v.peso) === pesoGrade ? null : Number(v.peso),
        valores: Object.fromEntries(Object.entries(v.valores || {}).map(([k, x]) => [Number(k), x])),
    }));
    // Característica que não está mais cadastrada: mostra pelo nome gravado
    (g.eixos || []).forEach((e) => { if (!caracteristica(e.carac)) caracteristicas.push({ codigo: Number(e.carac), descricao: e.descricao, ordem: e.ordem, valores: [] }); });
}

function preencherListas(r) {
    regras = r.regras || {};
    $("#rotulo_num_original").text(regras.rotulo_identificacao_1 || "Identificação 1");
    $("#rotulo_outro_cod").text(regras.rotulo_identificacao_2 || "Identificação 2");
    $("#opcao_identificacao_1").text(`Na ${regras.rotulo_identificacao_1 || "Identificação 1"}`);
    $("#opcao_identificacao_2").text(`Na ${regras.rotulo_identificacao_2 || "Identificação 2"}`);
    $("#nivel").append((regras.niveis || []).filter((n) => n.ativo === "S").map((n) => `<option value="${escapar(n.sigla)}">${escapar(n.sigla)}${n.descricao ? ` - ${escapar(n.descricao)}` : ""}</option>`).join(""));
    $("#local_produto").append((r.setores || []).map((s) => `<option value="${escapar(s.nome)}">${escapar(s.nome)}</option>`).join(""));
    $("#bloco_projeto").toggleClass("d-none", !regras.recurso_projeto);
    $("#ajuda_barras_auto").toggleClass("d-none", !regras.codigo_barras_automatico);
    const podeCusto = !leitura && r.pode_precos && r.ver_custos;
    $("#custo_medio").prop("disabled", !podeCusto);
    $("#ult_custo").prop("disabled", !(!leitura && r.ver_custos && r.pode_ultimo_custo));
    if (!leitura && !r.pode_ultimo_custo) $("#ult_custo").closest(".form-group").append('<div class="ajuda">Alterar com a permissão "Alterar o último custo" (009.18).</div>');
}

function coletar(pendencias) {
    const dados = {};
    TEXTOS.forEach((campo) => (dados[campo] = String($("#" + campo).val() ?? "").trim()));
    Object.keys(NUMEROS).forEach((campo) => {
        dados[campo] = lerNumero($("#" + campo).val());
        if (Number.isNaN(dados[campo]) || dados[campo] < 0) pendencias.push({ campo: "#" + campo, texto: $(`label[for=${campo}]`).text() + ": valor inválido" });
    });
    Object.keys(CHAVES).forEach((campo) => (dados[campo] = $("#" + campo).is(":checked") ? "S" : "N"));
    SELECTS.forEach((campo) => (dados[campo] = $("#" + campo).val()));
    ["grupo", "marca", "class_fiscal", "subgrupo", "categoria", "id_projeto", "id_atividade"].forEach((campo) => (dados[campo] = Number($("#" + campo).val()) || 0));
    dados.eixos = eixos;
    dados.variacoes = variacoes.map((v, i) => {
        const peso = v.peso === null || v.peso === undefined || v.peso === "" ? null : lerNumero(v.peso);
        if (peso !== null && (Number.isNaN(peso) || peso < 0)) pendencias.push({ campo: `#var_peso_${i}`, texto: `Variação ${chave(v)}: peso inválido` });
        return { produto: v.produto || 0, valores: v.valores, num_fabricante: String(v.num_fabricante || "").trim().toUpperCase(), peso, ativo: v.ativo === "N" ? "N" : "S" };
    });
    if (!eixos.length) pendencias.push({ campo: "#lista_eixos", texto: "Escolha ao menos uma característica" });
    if (!variacoes.length) pendencias.push({ campo: "#btn_gerar", texto: "Gere ao menos uma variação" });
    const vistas = new Set();
    variacoes.forEach((v, i) => {
        eixos.forEach((e) => { if (!v.valores[e]) pendencias.push({ campo: `#var_${i}_${e}`, texto: `Variação ${i + 1}: ${(caracteristica(e) || {}).descricao}` }); });
        const k = chave(v);
        if (vistas.has(k.toUpperCase())) pendencias.push({ campo: `#var_${i}_${eixos[0]}`, texto: `Variação repetida: ${k}` });
        vistas.add(k.toUpperCase());
    });
    dados.unidades = coletarUnidades(pendencias);
    if (modo === "create") dados.precos = coletarPrecos(pendencias);
    else {
        const edicoes = coletarEdicoesPreco();
        if (edicoes) dados.precos_edicoes = edicoes;
        if (!$("#custo_medio").prop("disabled")) dados.custo_medio = lerNumero($("#custo_medio").val()) || 0;
        if (!$("#ult_custo").prop("disabled")) dados.ult_custo = lerNumero($("#ult_custo").val()) || 0;
    }
    dados.caracteristicas_tecnicas = coletarCaracteristicas(pendencias);
    dados.estrutura = coletarEstrutura(pendencias);
    dados.servicos = coletarServicos(pendencias);
    dados.etiquetas = coletarEtiquetas();
    if (modo === "create" && copiarDe) dados.copia_de = copiarDe;
    return dados;
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const pendencias = [];
    if (!$("#descricao").val().trim()) pendencias.push({ campo: "#descricao", texto: "Descrição" });
    if ($("#tipo").val() === "") pendencias.push({ campo: "#tipo", texto: "Tipo" });
    if (!Number($("#grupo").val())) pendencias.push({ campo: "#grupo_texto", texto: "Grupo" });
    if (!Number($("#class_fiscal").val())) pendencias.push({ campo: "#class_fiscal_texto", texto: "Classificação fiscal (NCM)" });
    const dados = coletar(pendencias);
    if (dados.estoque_max && dados.estoque_min > dados.estoque_max) pendencias.push({ campo: "#estoque_min", texto: "Estoque mínimo maior que o máximo" });
    if (dados.id_atividade && !dados.id_projeto) pendencias.push({ campo: "#id_projeto_texto", texto: "Escolha o projeto da atividade" });
    if (!pendencias.length) return dados;
    pendencias.forEach((p) => $(p.campo).addClass("is-invalid"));
    $(pendencias[0].campo).closest(".collapse").collapse("show");
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendencias.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
    }).then(() => $(pendencias[0].campo).trigger("focus"));
    return null;
}

/**
 * Grava; as perguntas da API (409 com `confirmar`) são feitas aqui e a gravação é repetida com a resposta:
 * descrição/referência repetida (gravar assim mesmo), reativar as variações e levar o custo novo para os produtos.
 */
async function enviar(dados) {
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/grade/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/grade/", dados);
    if (resultado.ok || resultado.status !== 409 || !resultado.dados || !resultado.dados.confirmar) return resultado;
    const c = resultado.dados;
    const r = await Swal.fire({
        icon: c.pergunta ? "question" : "warning", title: c.titulo || "Confirme", text: c.message,
        showCancelButton: true, showDenyButton: !!c.pergunta, confirmButtonText: "Sim", denyButtonText: "Não", cancelButtonText: "Cancelar",
        confirmButtonColor: "#1e1d3f",
    });
    if (r.isConfirmed || (r.value && !r.isDenied)) return enviar({ ...dados, [c.pergunta ? c.confirmar : `confirmar_${c.confirmar}`]: true });
    if (r.isDenied && c.pergunta) return enviar({ ...dados, [c.confirmar]: false });
    return { cancelado: true };
}

async function salvar() {
    const dados = validar();
    if (!dados) return;
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const resultado = await enviar(dados);
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (resultado.cancelado) return;
    if (!resultado.ok) {
        // Variação com movimento que o usuário tirou: volta para a lista antes do aviso
        if (resultado.status === 409 && resultado.dados && resultado.dados.produto) devolverRemovida(resultado.dados.produto);
        avisarErroApi(resultado, "Não foi possível salvar a grade");
        return;
    }
    alterado = false;
    const codigo = resultado.dados.codigo;
    (resultado.dados.avisos || []).forEach((a) => toastr["warning"](a));
    toastr["success"](modo === "edit" ? "Grade atualizada." : `Grade ${codigo} cadastrada com ${(resultado.dados.variacoes || []).length} produto(s).`, "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/general/grades/view/" + codigo), (resultado.dados.avisos || []).length ? 2500 : 600);
}

async function carregar() {
    const resultado = await api_requisicao("GET", "/grade/" + (modo === "create" ? "novo" + (copiarDe ? `?copiar=${encodeURIComponent(copiarDe)}` : "") : $("#id").val()));
    if (!resultado.ok || !resultado.dados) {
        await avisarErroApi(resultado.status ? resultado : { status: 404, mensagem: "Grade não encontrada." }, "Grade não disponível");
        location.href = urlBase() + "/general/grades";
        return null;
    }
    return resultado.dados;
}

async function carregarCaracteristicas() {
    const resposta = await api_get("/carac_grade/", { limit: -1, valores: "S", ordem: JSON.stringify([{ campo: "ordem", ordem: "asc" }]) }).catch(() => null);
    caracteristicas = resposta && Array.isArray(resposta.data) ? resposta.data.map((c) => ({ ...c, codigo: Number(c.codigo) })) : [];
}

/** Copiar unidades de outra grade (btnCopiarUnidadeDeMediaClick do desktop: pergunta se apaga as atuais). */
function copiarUnidades() {
    buscarGrade("Copiar as unidades de", async (g) => {
        const r = await api_requisicao("GET", `/grade/${encodeURIComponent(g.codigo)}/unidades`);
        if (!r.ok) return avisarErroApi(r, "Não foi possível copiar as unidades");
        if (!r.dados.unidades.length) return Swal.fire({ icon: "info", title: "Sem unidades", text: `A grade ${g.codigo} - ${g.descricao} não tem unidades.` });
        const pergunta = await Swal.fire({
            icon: "question", title: "Copiar unidades",
            text: "Deseja apagar as unidades de medida atuais antes de trazer as da outra grade?",
            showCancelButton: true, showDenyButton: true, confirmButtonText: "Sim, trocar", denyButtonText: "Não, acrescentar", cancelButtonText: "Cancelar", confirmButtonColor: "#1e1d3f",
        });
        if (!pergunta.isConfirmed && !pergunta.isDenied) return;
        trocarUnidades(r.dados.unidades, { acrescentar: pergunta.isDenied });
        toastr["success"](`Unidades da grade ${g.codigo} copiadas. Salve a grade para gravar.`);
    });
}

function custoDigitado() {
    if ($("#custo_medio").prop("disabled")) return {};
    const v = lerNumero($("#custo_medio").val());
    if (Number.isNaN(v) || Math.abs((v || 0) - (Number(custoOriginal.custo_medio) || 0)) < 1e-7) return {};
    return { custo: v || 0 };
}

export function iniciarFormulario(modoTela) {
    $(async function () {
        modo = modoTela;
        leitura = modo === "view";
        await carregarCaracteristicas();
        grade = await carregar();
        if (!grade) return;
        preencherListas(grade);
        if (modo === "create") {
            // Como o desktop (Grades.pas): grade nova só com característica de grade cadastrada
            if (!grade.regras.tem_caracteristicas) {
                await Swal.fire({ icon: "info", title: "Características de grade", text: "É necessário cadastrar as Características de Grade para criar uma nova Grade." });
                location.href = urlBase() + "/general/grade_characteristics";
                return;
            }
            if (grade.copia_de) {
                // Duplicar: a grade nova vem preenchida; o usuário revisa e só grava ao salvar
                await Promise.all([carregarSubgrupos(grade.iniciais.grupo, grade.iniciais.subgrupo), carregarCategorias(grade.iniciais.categoria)]);
                preencher({ variacoes: [], eixos: [], ...grade.iniciais });
                $("#aviso_copia").removeClass("d-none").find("span").text(`Cópia da grade ${grade.copia_de.codigo} - ${grade.copia_de.descricao}. Revise os dados e as variações: nada foi gravado ainda.`);
            } else {
                await carregarCategorias(0);
                preencher({ ...grade.iniciais, variacoes: [], eixos: [] });
            }
        } else {
            await Promise.all([carregarSubgrupos(grade.grupo, grade.subgrupo), carregarCategorias(grade.categoria)]);
            preencher(grade);
            iniciarHistorico({ tabela: "grades", registroId: $("#id").val() });
            iniciarFotos({ produto: grade.codigo, lista: grade.fotos || [], modo, situacao: grade.fotos_situacao, base: "grade" });
        }
        ordenarEixos();
        desenharEixos();
        desenharVariacoes();
        const eng = grade.engenharia || { caracteristicas_tecnicas: [], estrutura: [], servicos: [] };
        iniciarUnidades({ lista: grade.unidades || [], modo, alterou: marcarAlterado, tributaria: false });
        iniciarPrecos({
            produto: modo === "create" ? "novo" : grade.codigo, modo, alterou: marcarAlterado, bloqueado: !grade.pode_precos, verCustos: grade.ver_custos,
            url: `/grade/${modo === "create" ? "novo" : encodeURIComponent(grade.codigo)}/precos`, nome: "grade", corpo: custoDigitado,
            iniciais: grade.precos_copia || [],
        });
        iniciarCaracteristicas({ lista: eng.caracteristicas_tecnicas, modo, alterou: marcarAlterado });
        iniciarServicos({ lista: eng.servicos, modo, alterou: marcarAlterado });
        iniciarEtiquetas({ lista: grade.etiquetas || [], modo, alterou: marcarAlterado });
        if (leitura) desenharEstruturaLeitura(eng.estrutura, { ocultos: grade.custos_ocultos });
        else iniciarEstrutura({ lista: eng.estrutura, modo, produto: 0, alterou: marcarAlterado, ocultos: !!grade.custos_ocultos });
        $("#engenharia_total").html(eng.custo_engenharia === null || eng.custo_engenharia === undefined ? "" : `Custo da engenharia gravada (componentes pelo custo médio + serviços): <b>${(Number(eng.custo_engenharia) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</b>`);
        if (leitura) return;

        ligarCamposNumero($("#form-cadastro"));
        $("#lista_eixos").on("change", ".eixo", function () {
            const codigo = Number(this.value);
            eixos = this.checked ? [...eixos, codigo] : eixos.filter((e) => e !== codigo);
            ordenarEixos();
            desenharEixos();
            desenharVariacoes();
            marcarAlterado();
        });
        $("#btn_gerar").on("click", gerarVariacoes);
        const $variacoes = $("#lista_variacoes");
        const indice = (el) => Number($(el).closest("tr").data("indice"));
        $variacoes.on("change", ".var-valor", function () {
            variacoes[indice(this)].valores[Number($(this).data("eixo"))] = this.value;
            marcarAlterado();
            desenharPrevia();
        });
        $variacoes.on("input", ".var-barras", function () { variacoes[indice(this)].num_fabricante = this.value; marcarAlterado(); });
        $variacoes.on("input", ".var-peso", function () {
            const t = String(this.value || "").trim();
            const v = t === "" ? null : lerNumero(t);
            $(this).toggleClass("is-invalid", v !== null && (Number.isNaN(v) || v < 0));
            variacoes[indice(this)].peso = t === "" ? null : t;
            marcarAlterado();
        });
        $variacoes.on("change", ".var-ativo", function () { variacoes[indice(this)].ativo = this.checked ? "S" : "N"; desenharVariacoes(); marcarAlterado(); });
        $variacoes.on("click", ".var-remover", function () { removerVariacao(indice(this)); });
        $("#peso").on("change", () => desenharVariacoes());

        // Inativar a grade inativa as variações; reativar pergunta ao salvar se elas também voltam
        $("#ativo").on("change", function () {
            if (!this.checked && variacoes.some((v) => v.ativo !== "N")) toastr["info"]("Ao salvar, todas as variações (produtos) da grade também ficam inativas.");
        });

        $("#marcadores").on("click", ".marcador", function () {
            const campo = document.getElementById("configuracao_nome_produto");
            const m = $(this).data("marcador");
            const ini = campo.selectionStart ?? campo.value.length;
            const fim = campo.selectionEnd ?? campo.value.length;
            campo.value = (campo.value.slice(0, ini) + m + campo.value.slice(fim)).slice(0, 255);
            campo.focus();
            campo.setSelectionRange(ini + m.length, ini + m.length);
            marcarAlterado();
            desenharPrevia();
        });
        $("#configuracao_nome_produto, #descricao, #descr_reduz").on("input", desenharPrevia);
        $("#tipo_identificacao, #subgrupo").on("change", desenharPrevia);
        $("#nivel").on("change", function () { if (this.value) aplicarNivel(this.value); });
        $("#custo_medio").on("change", () => recalcularPrecos());
        $("#btn_copiar_unidades").on("click", copiarUnidades);
        $("#btn_custo_engenharia").on("click", function () {
            if ($(this).is("[data-sem-permissao]")) return;
            if ($("#custo_medio").prop("disabled")) return Swal.fire({ icon: "info", title: "Custo médio", text: "Alterar o custo médio exige as permissões de preços (009.17 ou 009.22) e Visualizar custos (009.11)." });
            const valor = Number((grade.engenharia || {}).custo_engenharia);
            if (!(valor > 0)) return Swal.fire({ icon: "info", title: "Sem custo de engenharia", text: "A grade gravada não tem componentes nem serviços com custo. Inclua a estrutura, salve e use o botão de novo." });
            $("#custo_medio").val(formatarNumero(valor, 4, 2)).trigger("change");
            marcarAlterado();
            toastr["info"]("Custo médio da grade trocado pela soma da engenharia gravada. Os preços foram recalculados; salve para gravar.");
        });

        $("#form-cadastro").on("click", ".btn-buscar, .campo-busca:not(.un-buscar):not(.es-buscar):not(.sv-buscar)", function () {
            const nome = $(this).data("campo");
            if (BUSCAS[nome]) BUSCAS[nome]();
        });
        $("#form-cadastro").on("click", ".btn-limpar", function () {
            const campo = $(this).data("campo");
            definir(campo, 0, "");
            if (campo === "id_projeto") definir("id_atividade", 0, "");
            marcarAlterado();
        });
        $("#btn_salvar").on("click", salvar);
        $("#form-cadastro").on("keydown", "input", (e) => {
            if (e.key === "Enter" && !$(e.target).closest(".bloco-precos").length) {
                e.preventDefault();
                salvar();
            }
        });
        $("#form-cadastro").on("input change", "input, select, textarea", marcarAlterado);
        window.addEventListener("beforeunload", (e) => {
            if (!alterado) return;
            e.preventDefault();
            e.returnValue = "";
        });
        $("#descricao").trigger("focus");
    });
}
