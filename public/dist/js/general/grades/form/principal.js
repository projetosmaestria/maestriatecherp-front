import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar } from "../utils/listagem.js";
import { lerNumero, formatarNumero, ligarCamposNumero } from "../../products/form/numeros.js";
import { iniciarUnidades, coletarUnidades } from "../../products/form/unidades.js";
import { iniciarPrecos, coletarPrecos } from "../../products/form/precos.js";

let alterado = false;
let leitura = false;
const marcarAlterado = () => (alterado = true);

// Campos simples da tela (id = nome na API)
const TEXTOS = ["descricao", "descr_reduz", "num_original", "outro_cod", "msg_produto", "observacoes", "descricao_ecommerce", "informacao_html"];
const MAIUSCULOS = ["descricao", "descr_reduz", "num_original", "outro_cod"];
const NUMEROS = { estoque_min: 3, estoque_max: 3, peso: 4, cm_cubico: 3, volumes: 2, garantia: 0 };
const SELECTS = ["tipo", "subgrupo", "categoria", "origem", "carac_descr"];
const CHAVES = { ativo: "S", mov_saldo: "S", contr_lote_serie: "N", produto_sem_gtin: "N" };

// Variações: características escolhidas (eixos), valores marcados e as variações (produtos)
let caracteristicas = [];
let eixos = [];
let variacoes = [];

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
    $sub.append(lista.map((s) => `<option value="${s.codigo}">${escapar(s.descricao)}</option>`).join(""));
    if (Number(selecionado) && !lista.some((s) => Number(s.codigo) === Number(selecionado))) $sub.append(`<option value="${selecionado}">${selecionado} - subgrupo inválido</option>`);
    $sub.val(String(selecionado || 0));
}

async function carregarCategorias(selecionada = 0) {
    const resposta = await api_get("/categoria/", { limit: -1, ordem: JSON.stringify([{ campo: "descricao", ordem: "asc" }]) }).catch(() => null);
    const lista = resposta && Array.isArray(resposta.data) ? resposta.data : [];
    $("#categoria").append(lista.filter((c) => c.ativo !== "N" || Number(c.codigo) === Number(selecionada)).map((c) => `<option value="${c.codigo}">${escapar(c.descricao)}</option>`).join(""));
    $("#categoria").val(String(selecionada || 0));
}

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
            if (mudou) await carregarSubgrupos(g.codigo);
            marcarAlterado();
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
};

// ---------- Variações ----------

const caracteristica = (codigo) => caracteristicas.find((c) => Number(c.codigo) === Number(codigo));
const chave = (v) => eixos.map((e) => v.valores[e] || "").join(" / ");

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
        : `<span class="text-muted">Nenhuma característica cadastrada. <a href="${urlBase()}/general/grade_characteristics/create" target="_blank" rel="noopener">Cadastre COR, TAMANHO etc.</a></span>`);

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
}

function desenharVariacoes() {
    const ativas = variacoes.filter((v) => v.ativo !== "N").length;
    $("#resumo_variacoes").text(variacoes.length ? `(${variacoes.length}${ativas !== variacoes.length ? `, ${ativas} ativa(s)` : ""})` : "");
    if (!variacoes.length) {
        $("#lista_variacoes").html(`<p class="text-muted mb-0">${leitura ? "Nenhuma variação." : "Nenhuma variação. Escolha as características, marque os valores e clique em Gerar variações."}</p>`);
        return;
    }
    const dis = leitura ? "disabled" : "";
    const cabecalho = eixos.map((e) => `<th>${escapar((caracteristica(e) || {}).descricao || "")}</th>`).join("");
    $("#lista_variacoes").html(`
        <table class="table grid-padrao tabela-variacoes mb-0">
            <thead><tr>${cabecalho}<th>Código de barras</th><th>Produto</th><th>Ativa</th>${leitura ? "" : "<th></th>"}</tr></thead>
            <tbody>${variacoes.map((v, i) => `
                <tr data-indice="${i}">
                    ${eixos.map((e) => {
                        const c = caracteristica(e) || { valores: [] };
                        if (leitura) return `<td data-rotulo="${escapar(c.descricao)}"><span class="grid-titulo">${escapar(v.valores[e] || "—")}</span></td>`;
                        const opcoes = (c.valores || []).map((x) => `<option ${x.valor === v.valores[e] ? "selected" : ""}>${escapar(x.valor)}</option>`).join("");
                        return `<td data-rotulo="${escapar(c.descricao)}"><select class="form-control form-control-sm var-valor" data-eixo="${e}" id="var_${i}_${e}"><option value="">—</option>${opcoes}</select></td>`;
                    }).join("")}
                    <td data-rotulo="Código de barras"><input type="text" class="form-control form-control-sm var-barras" id="var_barras_${i}" maxlength="80" value="${escapar(v.num_fabricante || "")}" ${dis}></td>
                    <td data-rotulo="Produto">${v.produto
                        ? `<a href="${urlBase()}/general/products/view/${v.produto}" target="_blank" rel="noopener">${v.produto}</a>${Number(v.estoque) ? ` <small class="text-muted">estoque ${formatarNumero(v.estoque, 3, 0)}</small>` : ""}`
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
        </table>`);
}

/** Gera as combinações dos valores marcados que ainda não existem. */
function gerarVariacoes() {
    if (!eixos.length) {
        Swal.fire({ icon: "info", title: "Escolha as características", text: "Marque ao menos uma característica (ex.: COR) e os valores desejados." });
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
        const v = { produto: 0, valores, num_fabricante: "", ativo: "S" };
        if (existentes.has(chave(v))) return;
        variacoes.push(v);
        novas++;
    });
    desenharVariacoes();
    if (novas) marcarAlterado();
    toastr[novas ? "success" : "info"](novas ? `${novas} variação(ões) incluída(s). Elas são gravadas ao salvar.` : "Todas as combinações marcadas já existem.");
}

// ---------- Leitura e gravação ----------

function preencher(g) {
    TEXTOS.forEach((campo) => $("#" + campo).val(g[campo] ?? ""));
    Object.entries(NUMEROS).forEach(([campo, casas]) => $("#" + campo).val(Number(g[campo]) ? formatarNumero(g[campo], casas, 0) : ""));
    Object.entries(CHAVES).forEach(([campo, padrao]) => $("#" + campo).prop("checked", (g[campo] || padrao) === "S"));
    $("#tipo").val(String(g.tipo ?? ""));
    $("#origem").val(String(g.origem || "0"));
    $("#carac_descr").val(g.carac_descr || "C");
    definir("grupo", g.grupo, `${g.grupo} - ${g.grupo_nome || ""}`);
    definir("marca", g.marca, `${g.marca} - ${g.marca_nome || ""}`);
    definir("class_fiscal", g.class_fiscal, `${g.ncm || g.class_fiscal} - ${ultimoTrecho(g.class_fiscal_descricao)}`);
    eixos = (g.eixos || []).map((e) => Number(e.carac));
    variacoes = (g.variacoes || []).map((v) => ({ ...v, valores: Object.fromEntries(Object.entries(v.valores || {}).map(([k, x]) => [Number(k), x])) }));
    // Característica que não está mais cadastrada: mostra pelo nome gravado
    (g.eixos || []).forEach((e) => { if (!caracteristica(e.carac)) caracteristicas.push({ codigo: Number(e.carac), descricao: e.descricao, ordem: e.ordem, valores: [] }); });
}

function coletar(pendencias) {
    const dados = {};
    TEXTOS.forEach((campo) => {
        const valor = String($("#" + campo).val() ?? "").trim();
        dados[campo] = MAIUSCULOS.includes(campo) ? valor.toUpperCase() : valor;
    });
    Object.keys(NUMEROS).forEach((campo) => {
        dados[campo] = lerNumero($("#" + campo).val());
        if (Number.isNaN(dados[campo]) || dados[campo] < 0) pendencias.push({ campo: "#" + campo, texto: $(`label[for=${campo}]`).text() + ": valor inválido" });
    });
    Object.keys(CHAVES).forEach((campo) => (dados[campo] = $("#" + campo).is(":checked") ? "S" : "N"));
    SELECTS.forEach((campo) => (dados[campo] = $("#" + campo).val()));
    ["grupo", "marca", "class_fiscal", "subgrupo", "categoria"].forEach((campo) => (dados[campo] = Number($("#" + campo).val()) || 0));
    dados.eixos = eixos;
    dados.variacoes = variacoes.map((v) => ({ produto: v.produto || 0, valores: v.valores, num_fabricante: String(v.num_fabricante || "").trim(), ativo: v.ativo === "N" ? "N" : "S" }));
    if (!eixos.length) pendencias.push({ campo: "#lista_eixos", texto: "Escolha ao menos uma característica" });
    if (!variacoes.length) pendencias.push({ campo: "#btn_gerar", texto: "Gere ao menos uma variação" });
    const vistas = new Set();
    variacoes.forEach((v, i) => {
        eixos.forEach((e) => { if (!v.valores[e]) pendencias.push({ campo: `#var_${i}_${e}`, texto: `Variação ${i + 1}: ${(caracteristica(e) || {}).descricao}` }); });
        const k = chave(v);
        if (vistas.has(k)) pendencias.push({ campo: `#var_${i}_${eixos[0]}`, texto: `Variação repetida: ${k}` });
        vistas.add(k);
    });
    dados.unidades = coletarUnidades(pendencias);
    dados.precos = coletarPrecos(pendencias);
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

async function salvar(modo) {
    const dados = validar();
    if (!dados) return;
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/grade/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/grade/", dados);
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível salvar a grade");
        return;
    }
    alterado = false;
    const codigo = resultado.dados.codigo;
    toastr["success"](modo === "edit" ? "Grade atualizada." : `Grade ${codigo} cadastrada com ${(resultado.dados.variacoes || []).length} produto(s).`, "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/general/grades/view/" + codigo), 600);
}

async function carregar() {
    const resultado = await api_requisicao("GET", "/grade/" + $("#id").val());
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

async function precosNovos() {
    const resposta = await api_get("/produto/cadastro/novo").catch(() => null);
    return resposta && Array.isArray(resposta.precos) ? resposta.precos : [];
}

export function iniciarFormulario(modo) {
    $(async function () {
        leitura = modo === "view";
        await carregarCaracteristicas();
        let grade = null;
        if (modo !== "create") {
            grade = await carregar();
            if (!grade) return;
            await Promise.all([carregarSubgrupos(grade.grupo, grade.subgrupo), carregarCategorias(grade.categoria)]);
            preencher(grade);
            iniciarHistorico({ tabela: "grades", registroId: $("#id").val() });
        } else {
            await carregarCategorias(0);
        }
        ordenarEixos();
        desenharEixos();
        desenharVariacoes();
        iniciarUnidades({ lista: grade ? grade.unidades : [], modo, alterou: marcarAlterado, tributaria: false });
        iniciarPrecos({ lista: grade ? grade.precos : await precosNovos(), modo, alterou: marcarAlterado });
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
        });
        $variacoes.on("input", ".var-barras", function () { variacoes[indice(this)].num_fabricante = this.value; marcarAlterado(); });
        $variacoes.on("change", ".var-ativo", function () { variacoes[indice(this)].ativo = this.checked ? "S" : "N"; desenharVariacoes(); marcarAlterado(); });
        $variacoes.on("click", ".var-remover", function () {
            variacoes.splice(indice(this), 1);
            desenharVariacoes();
            marcarAlterado();
        });

        $("#form-cadastro").on("click", ".btn-buscar, .campo-busca:not(.un-buscar)", function () {
            const nome = $(this).data("campo");
            if (BUSCAS[nome]) BUSCAS[nome]();
        });
        $("#form-cadastro").on("click", ".btn-limpar", function () { definir($(this).data("campo"), 0, ""); marcarAlterado(); });
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("keydown", "input", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                salvar(modo);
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
