import { api_get } from "../../../helpers/api/get.js";
import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { configBuscaPlanoFinanceiro, textoPlanoFinanceiro, configBuscaCentroCusto, textoCentroCusto, configBuscaProjeto, textoProjeto, configBuscaAtividade, textoAtividade } from "../../../helpers/buscas/financeiro.js";
import { configBuscaFornecedor, textoFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { configBuscaRegraCfop, textoRegraCfop } from "../../../helpers/buscas/regra_cfop.js";
import { carregarEmpresas } from "../../boxes/utils/listagem.js";
import { TIPOS } from "../utils/listagem.js";
import { aplicarRegras, bloqueioNuncaPermitido } from "./regras.js";
import { iniciarRelacoes, carregarRelacoes, atualizarRelacoes, coletarRelacoes, pendenciasRelacoes } from "./relacoes.js";

/*
 * Cadastro de transações (criar, editar e visualizar). As configurações das abas do SAX desktop vêm do catálogo da
 * API (GET /transacoes/campos?filial=: seções, campos, opções e os só de consulta) e as regras por tipo são as de
 * ./regras.js (espelho da API, que confere tudo de novo ao gravar). O CFOP relacional e os grupos de serviço aceitos
 * ficam em ./relacoes.js e vão no mesmo POST/PUT.
 */

let modo = "view";
let alterado = false;
let catalogo = null;
let contexto = {};
let filialAtual = "";
let anterior = {};
const IDENTIFICACAO = ["nome", "natureza", "tipo", "ent_sai", "cli_for"];
const SELECTS_FILIAL = { serie: true, setor: true, empresa: true };

const urlBase = () => window.base_url || "";
const escapar = (texto) => String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ultimoTrecho = (texto) => String(texto || "").split(";").pop().trim();
const marcarAlterado = () => { alterado = true; };

// Regras de CFOP preenchidas na tela (CFOP01–CFOP08), sem repetir, para o card do CFOP relacional
function regrasDaTela() {
    const lista = [];
    [1, 2, 3, 4, 5, 6, 7, 8].forEach((n) => {
        const codigo = Number($(`#cfop0${n}`).val()) || 0;
        if (codigo > 0 && !lista.some((r) => r.codigo === codigo)) lista.push({ n, codigo, texto: String($(`#cfop0${n}_texto`).val() || "") });
    });
    return lista;
}

function definir(campo, valor, texto) {
    $("#" + campo).val(valor || valor === 0 ? valor : "");
    $("#" + campo + "_texto").val(valor ? texto : "").removeClass("is-invalid");
}

// ---------- Montagem das seções pelo catálogo ----------

function htmlCampo(c) {
    const id = c.campo;
    const ajuda = c.ajuda ? `<div class="ajuda">${escapar(c.ajuda)}</div>` : "";
    const rotulo = `<label for="${id}"${c.obrigatorio ? ' class="obrigatorio"' : ""}>${escapar(c.rotulo)}</label>`;
    if (c.somente_leitura) {
        return `<div class="col-12 col-md-6 col-xl-4"><div class="form-group"><label>${escapar(c.rotulo)}</label>
            <div class="form-control-plaintext" id="leitura_${id}">—</div>${ajuda}</div></div>`;
    }
    if (c.tipo === "sn") {
        return `<div class="col-12 col-md-6 col-xl-4"><div class="form-group">
            <div class="custom-control custom-switch"><input type="checkbox" class="custom-control-input campo-regra" id="${id}" data-campo="${id}">
            <label class="custom-control-label" for="${id}">${escapar(c.rotulo)}</label></div>${ajuda}</div></div>`;
    }
    if (c.tipo === "lista") {
        const opcoes = c.opcoes.map((o) => `<option value="${escapar(o.valor)}">${escapar(o.texto)}</option>`).join("");
        return `<div class="col-12 col-md-6 col-xl-4"><div class="form-group">${rotulo}
            <select class="form-control campo-regra" id="${id}" data-campo="${id}">${opcoes}</select>${ajuda}</div></div>`;
    }
    if (c.tipo === "vinculo" && SELECTS_FILIAL[c.busca]) {
        const vazio = c.busca === "serie" ? "Nenhuma" : "Nenhum";
        return `<div class="col-12 col-md-6 col-xl-4"><div class="form-group">${rotulo}
            <select class="form-control campo-regra" id="${id}" data-campo="${id}" data-lista="${c.busca}"><option value="0">${c.busca === "empresa" ? "Selecione" : vazio}</option></select>${ajuda}</div></div>`;
    }
    // Vínculo com busca: código oculto + texto + buscar/remover
    return `<div class="col-12 col-md-6"><div class="form-group">
        <label for="${id}_texto"${c.obrigatorio ? ' class="obrigatorio"' : ""}>${escapar(c.rotulo)}</label>
        <input type="hidden" id="${id}" data-campo="${id}" class="campo-vinculo">
        <div class="input-group"><input type="text" class="form-control campo-busca" id="${id}_texto" data-campo="${id}" readonly placeholder="Opcional">
            <div class="input-group-append">
                <button type="button" class="btn btn-outline-secondary btn-buscar" data-campo="${id}" title="Buscar"><i class="fas fa-search"></i></button>
                <button type="button" class="btn btn-outline-secondary btn-limpar" data-campo="${id}" title="Remover seleção"><i class="fas fa-times"></i></button>
            </div></div>${ajuda}</div></div>`;
}

// Tipos de produto: aceitos (TIPOS_PROD) e que movimentam o estoque (MOV_ESTOQUE), uma linha por tipo
function htmlTiposProduto(nomes) {
    const linhas = nomes.map((nome, i) => `<tr>
        <td>${escapar(nome)}</td>
        <td class="text-center"><input type="checkbox" class="tipo-prod" data-posicao="${i}" aria-label="${escapar(nome)}: aceito"></td>
        <td class="text-center"><input type="checkbox" class="mov-estoque" data-posicao="${i}" aria-label="${escapar(nome)}: movimenta estoque"></td></tr>`).join("");
    return `<div class="col-12 col-lg-8"><div class="form-group"><label>Tipos de produto</label>
        <table class="table table-sm grid-padrao mb-1" id="tabela_tipos_prod" style="table-layout:fixed"><thead><tr><th style="width:52%">Tipo</th><th class="text-center" style="white-space:normal">Aceito</th><th class="text-center" style="white-space:normal">Movimenta estoque</th></tr></thead>
        <tbody>${linhas}</tbody></table>
        <div class="ajuda">Com "Aceita produtos", marque ao menos um tipo; só os tipos aceitos podem movimentar o estoque.</div></div></div>`;
}

function montarSecoes() {
    const campos = catalogo.campos.concat(catalogo.somente_leitura);
    const abertas = new Set(["configuracao", "cfops"]);
    const html = catalogo.secoes.map((s) => {
        const daSecao = campos.filter((c) => c.secao === s.id);
        let corpo = "";
        if (s.id === "estoque") {
            corpo = daSecao.filter((c) => c.tipo !== "mapa").map(htmlCampo).join("") + htmlTiposProduto(catalogo.tipos_produto);
        } else if (s.id === "custos") {
            const itens = daSecao.filter((c) => c.grupo === "itens_custo");
            corpo = daSecao.filter((c) => c.grupo !== "itens_custo").map(htmlCampo).join("")
                + `<div class="col-12"><h3 class="h6 mt-2">Considerar no cálculo do custo médio</h3><p class="ajuda mt-0">Livres só no recálculo personalizado; nos automáticos o Maestria ERP marca conforme a opção, e (-) ICMS vale só no regime normal e (+) DIFAL só no Simples Nacional.</p></div>`
                + itens.map((c) => htmlCampo({ ...c, ajuda: "" }).replace("col-12 col-md-6 col-xl-4", "col-6 col-md-4 col-xl-3")).join("");
        } else if (s.id === "transferencia") {
            corpo = `<div class="col-12"><div class="form-group"><div class="custom-control custom-switch">
                <input type="checkbox" class="custom-control-input campo-regra" id="gerar_entrada" data-campo="gerar_entrada">
                <label class="custom-control-label" for="gerar_entrada">Gerar o faturamento de entrada automático na empresa destino (transferência)</label></div>
                <div class="ajuda">Só em transação de saída do tipo Transferência ou Venda. Marcado, a empresa destino, a transação de entrada e o fornecedor são obrigatórios.</div></div></div>`
                + daSecao.map(htmlCampo).join("");
        } else corpo = daSecao.map(htmlCampo).join("");
        const aberta = abertas.has(s.id);
        return `<div class="card" data-secao="${s.id}">
            <div class="card-header"><a data-toggle="collapse" href="#secao_${s.id}" role="button" aria-expanded="${aberta}" aria-controls="secao_${s.id}">
                <span>${escapar(s.titulo)} <small class="d-none d-md-inline">· ${escapar(s.resumo)}</small></span><i class="fas fa-angle-down"></i></a></div>
            <div id="secao_${s.id}" class="collapse${aberta ? " show" : ""}"><div class="card-body pb-1"><div class="row">${corpo}</div></div></div></div>`;
    }).join("");
    $("#secoes_transacao").html(html);
    $("#secoes_status").addClass("d-none");
}

// ---------- Valores da tela ----------

const camposEditaveis = () => (catalogo ? catalogo.campos : []);

function lerValores() {
    const v = {};
    IDENTIFICACAO.forEach((c) => (v[c] = (document.getElementById(c) || {}).value || ""));
    camposEditaveis().forEach((c) => {
        if (c.tipo === "sn") v[c.campo] = $("#" + c.campo).is(":checked") ? "S" : "N";
        else if (c.tipo === "mapa") {
            const classe = c.campo === "tipos_prod" ? ".tipo-prod" : ".mov-estoque";
            v[c.campo] = $(classe).toArray().sort((a, b) => $(a).data("posicao") - $(b).data("posicao")).map((e) => ($(e).is(":checked") ? "S" : "N")).join("");
        } else {
            // valor do DOM: o jQuery devolve null quando a opção escolhida está desabilitada
            const el = document.getElementById(c.campo);
            v[c.campo] = el ? String(el.value ?? "") : "";
        }
    });
    v.gerar_entrada = $("#gerar_entrada").is(":checked") ? "S" : "N";
    return v;
}

function escreverValor(c, valor) {
    if (c.tipo === "sn") $("#" + c.campo).prop("checked", valor === "S");
    else if (c.tipo === "mapa") {
        const classe = c.campo === "tipos_prod" ? ".tipo-prod" : ".mov-estoque";
        const s = String(valor || "");
        $(classe).each(function () { $(this).prop("checked", s[$(this).data("posicao")] === "S"); });
    } else if (c.tipo === "lista" || SELECTS_FILIAL[c.busca]) {
        const $s = $("#" + c.campo);
        const texto = valor === null || valor === undefined ? "" : String(valor);
        $s.val($s.find(`option[value="${texto.replace(/"/g, "")}"]`).length ? texto : (c.padrao !== null && c.padrao !== undefined ? String(c.padrao) : $s.find("option:first").val()));
    } else if (!valor || valor === "0") definir(c.campo, "", "");
    else $("#" + c.campo).val(valor);
}

// Valores lidos da transação (ou dos padrões) para a tela; listas fora das opções ficam no valor inicial do desktop
function preencherConfiguracoes(t, vinculos = {}) {
    camposEditaveis().forEach((c) => {
        let valor = t[c.campo];
        if (c.tipo === "vinculo" && !SELECTS_FILIAL[c.busca]) {
            const v = vinculos[c.campo];
            definir(c.campo, Number(valor) > 0 ? Number(valor) : "", v ? v.texto : (Number(valor) > 0 ? String(valor) : ""));
            return;
        }
        if (c.campo === "decimal_prod_unit" && Number(valor) <= 1) valor = "1";
        escreverValor(c, valor);
    });
    // Sem tipo de produto marcado (transações antigas) o desktop abre com todos marcados
    if (!/S/.test(String(t.tipos_prod || ""))) {
        $(".tipo-prod").prop("checked", true);
        if (!/S/.test(String(t.mov_estoque || ""))) $(".mov-estoque").prop("checked", true);
    }
    $("#gerar_entrada").prop("checked", Number(t.filial_destino) > 0);
    catalogo.somente_leitura.forEach((c) => {
        const bruto = t[c.campo];
        const opcao = c.opcoes ? c.opcoes.find((o) => o.valor === String(bruto)) : null;
        const texto = bruto === null || bruto === undefined || bruto === "" || (c.tipo === "numero" && !Number(bruto)) ? "—" : opcao ? opcao.texto : String(bruto);
        $("#leitura_" + c.campo).text(texto);
    });
}

function preencherIdentificacao(t) {
    $("#nome").val(t.nome || "");
    $("#natureza").val(t.natureza || "");
    $("#tipo").val(t.tipo || "");
    $("#ent_sai").val(t.ent_sai || "");
    $("#cli_for").val(t.cli_for || "");
    $("#ativa").prop("checked", t.ativa !== "N");
}

// ---------- Regras por tipo (habilitar/desabilitar e preencher) ----------

function aplicarNaTela(mudou = null) {
    if (!catalogo) return;
    if (modo === "view") {
        // Visualização: mostra o que está gravado, tudo travado
        $("#form-transacao").find("input, select, button.btn-buscar, button.btn-limpar").not("#busca_configuracao").prop("disabled", true);
        atualizarRelacoes(regrasDaTela(), lerValores());
        return;
    }
    const antes = lerValores();
    const { valores, travados } = aplicarRegras(antes, contexto, { anterior, mudou });
    // Trocar entrada/saída zera as regras de CFOP (são de um sentido só), como o desktop
    if (antes.ent_sai !== valores.ent_sai || mudou === "ent_sai") {
        const tinha = [1, 2, 3, 4, 5, 6, 7, 8].some((n) => Number($(`#cfop0${n}`).val()) > 0);
        if (mudou && tinha) {
            [1, 2, 3, 4, 5, 6, 7, 8].forEach((n) => definir(`cfop0${n}`, "", ""));
            toastr["info"]("As regras de CFOP foram removidas: escolha as da nova entrada/saída.");
        }
    }
    IDENTIFICACAO.forEach((c) => { if (valores[c] !== antes[c]) $("#" + c).val(valores[c]); });
    camposEditaveis().forEach((c) => { if (valores[c.campo] !== antes[c.campo]) escreverValor(c, valores[c.campo]); });
    $("#gerar_entrada").prop("checked", valores.gerar_entrada === "S");

    const leitura = modo === "view";
    ["tipo", "ent_sai", "cli_for"].forEach((c) => $("#" + c).prop("disabled", leitura || travados.has(c)));
    camposEditaveis().forEach((c) => {
        const travar = leitura || travados.has(c.campo);
        if (c.tipo === "mapa") return;
        $("#" + c.campo).prop("disabled", travar);
        $(`.btn-buscar[data-campo="${c.campo}"], .btn-limpar[data-campo="${c.campo}"]`).prop("disabled", travar);
        $("#" + c.campo + "_texto").prop("disabled", travar);
    });
    $("#gerar_entrada").prop("disabled", leitura || travados.has("gerar_entrada"));
    const semProdutos = valores.produtos !== "S";
    $(".tipo-prod").prop("disabled", leitura || semProdutos);
    $(".mov-estoque").each(function () {
        const p = $(this).data("posicao");
        $(this).prop("disabled", leitura || semProdutos || !$(`.tipo-prod[data-posicao="${p}"]`).is(":checked"));
    });
    // "Nunca" só no recálculo personalizado (no manual com bloqueio a opção fica indisponível)
    $('#bloq_prod option[value="N"]').prop("disabled", valores.custo === "M" && !bloqueioNuncaPermitido(valores));
    if (window.iniciarSegmentos) window.iniciarSegmentos(document.getElementById("secoes_transacao"));
    // CFOP relacional (regra retirada ou trocada: as relações dela saem) e grupos de serviço (só com "Aceita serviços")
    atualizarRelacoes(regrasDaTela(), lerValores());
}

// ---------- Listas que dependem da empresa ----------

async function carregarListasDaFilial(filial, valores = {}) {
    filialAtual = String(filial || "");
    const series = filialAtual ? await api_get("/serie/", { filial: filialAtual, limit: 100 }).catch(() => null) : null;
    const listaSeries = series && Array.isArray(series.data) ? series.data.filter((s) => String(s.filial) === filialAtual) : [];
    $('select[data-lista="serie"]').each(function () {
        const atual = valores[this.id] !== undefined ? String(valores[this.id]) : $(this).val();
        $(this).empty().append(new Option("Nenhuma", "0"));
        listaSeries.forEach((s) => $(this).append(new Option(`${s.codigo} - ${s.nome}`, String(s.codigo))));
        $(this).val($(this).find(`option[value="${atual}"]`).length ? atual : "0");
    });

    const setores = filialAtual ? await api_get("/setor/", { limit: 200 }).catch(() => null) : null;
    const listaSetores = setores && Array.isArray(setores.data)
        ? setores.data.filter((s) => String(s.filial && typeof s.filial === "object" ? s.filial.codigo : s.filial) === filialAtual) : [];
    const setorAtual = valores.setor !== undefined ? String(valores.setor) : $("#setor").val();
    $("#setor").empty().append(new Option("Nenhum", "0"));
    listaSetores.forEach((s) => $("#setor").append(new Option(`${s.codigo} - ${s.nome}`, String(s.codigo))));
    $("#setor").val($("#setor").find(`option[value="${setorAtual}"]`).length ? setorAtual : "0");

    const empresas = await carregarEmpresas().catch(() => []);
    const destinoAtual = valores.filial_destino !== undefined ? String(valores.filial_destino) : $("#filial_destino").val();
    $("#filial_destino").empty().append(new Option("Selecione", "0"));
    empresas.filter((e) => String(e.codigo) !== filialAtual).forEach((e) => $("#filial_destino").append(new Option(e.nome, String(e.codigo))));
    if (destinoAtual && destinoAtual !== "0" && !$("#filial_destino").find(`option[value="${destinoAtual}"]`).length) {
        $("#filial_destino").append(new Option(`Empresa ${destinoAtual}`, destinoAtual));
    }
    $("#filial_destino").val(destinoAtual && $("#filial_destino").find(`option[value="${destinoAtual}"]`).length ? destinoAtual : "0");
}

// Catálogo da empresa (o regime e o módulo Editora mudam os campos): monta as seções uma vez por empresa
async function prepararCatalogo(filial) {
    if (catalogo && String(filial) === filialAtual) return;
    const resposta = await api_get("/transacoes/campos", { filial }).catch(() => null);
    if (!resposta || !Array.isArray(resposta.campos)) {
        $("#secoes_status").removeClass("d-none").text("Não foi possível carregar as configurações da transação.");
        throw new Error("catálogo");
    }
    catalogo = resposta;
    contexto = resposta.contexto || {};
    filialAtual = String(filial);
    montarSecoes();
}

// ---------- Gravação ----------

function coletar() {
    const v = lerValores();
    const dados = {};
    IDENTIFICACAO.forEach((c) => (dados[c] = String(v[c] || "").trim()));
    camposEditaveis().forEach((c) => (dados[c.campo] = v[c.campo]));
    if (v.gerar_entrada !== "S") ["filial_destino", "trans_destino", "fornec_origem"].forEach((c) => (dados[c] = 0));
    dados.ativa = $("#ativa").is(":checked") ? "S" : "N";
    Object.assign(dados, coletarRelacoes());
    if (modo === "create") {
        if ($("#modo_criacao").val() === "branco") dados.filial = $("#filial_modelo").val();
        else dados.duplicar_de = $("#duplicar_de").val();
    }
    return dados;
}

function validar() {
    const pendentes = [];
    $(".is-invalid").removeClass("is-invalid");
    const d = coletar();
    const v = lerValores();
    if (modo === "create" && $("#modo_criacao").val() !== "branco" && !d.duplicar_de) pendentes.push({ campo: "#duplicar_de_texto", texto: "Transação modelo" });
    if (modo === "create" && !$("#filial_modelo").val()) pendentes.push({ campo: "#filial_modelo", texto: "Empresa" });
    if (!d.nome) pendentes.push({ campo: "#nome", texto: "Nome" });
    if (!d.natureza) pendentes.push({ campo: "#natureza", texto: "Natureza da operação" });
    if (!d.tipo) pendentes.push({ campo: "#tipo", texto: "Tipo" });
    if (!d.ent_sai) pendentes.push({ campo: "#ent_sai", texto: "Entrada/Saída" });
    if (!d.cli_for) pendentes.push({ campo: "#cli_for", texto: "Cliente/Fornecedor" });
    if (catalogo) {
        if (!(Number(d.serie1) > 0)) pendentes.push({ campo: "#serie1", texto: "Série 1" });
        if (d.produtos === "S" && !/S/.test(d.tipos_prod)) pendentes.push({ campo: "#tabela_tipos_prod .tipo-prod:first", texto: "Ao menos um tipo de produto aceito (Estoque)" });
        if (d.tipo === "P" && !(Number(d.trans_permuta) > 0)) pendentes.push({ campo: "#trans_permuta_texto", texto: "Transação de venda da permuta" });
        if (d.faturar_automatico === "S" && !(Number(d.centro_custo) > 0)) pendentes.push({ campo: "#centro_custo_texto", texto: "Plano de contas (obrigatório com \"Faturar automático\")" });
        if (v.gerar_entrada === "S") {
            if (!(Number(d.filial_destino) > 0)) pendentes.push({ campo: "#filial_destino", texto: "Empresa destino" });
            if (!(Number(d.trans_destino) > 0)) pendentes.push({ campo: "#trans_destino_texto", texto: "Transação de entrada" });
            if (!(Number(d.fornec_origem) > 0)) pendentes.push({ campo: "#fornec_origem_texto", texto: "Fornecedor (empresa origem)" });
        }
        pendentes.push(...pendenciasRelacoes());
    }
    if (!pendentes.length) return true;

    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
    }).then(() => focar(pendentes[0].campo));
    return false;
}

// Abre a seção recolhida do campo antes de focar
function focar(seletor) {
    const $campo = $(seletor).first();
    const $secao = $campo.closest(".collapse");
    if ($secao.length && !$secao.hasClass("show")) $secao.collapse("show");
    setTimeout(() => $campo.trigger("focus"), $secao.length ? 350 : 0);
}

async function salvar() {
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = coletar();
    // A API devolve o motivo (403 com o caminho da permissão, 422 com a lista); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/transacoes/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/transacoes/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar a transação");
        return;
    }
    const resposta = resultado.dados || {};
    alterado = false;
    toastr["success"](modo === "edit" ? "Transação atualizada." : `Transação ${resposta.codigo} cadastrada.`, "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/general/transactions"), 600);
}

// ---------- Buscas ----------

const vinculo = (campo, texto) => ({
    aoSelecionar: (r) => { definir(campo, texto(r).codigo, texto(r).texto); marcarAlterado(); aplicarNaTela(campo); },
    aoLimpar: () => { definir(campo, "", ""); marcarAlterado(); aplicarNaTela(campo); },
    temValor: () => Number($("#" + campo).val()) > 0,
});
const itemTransacao = (t) => ({
    codigo: t.codigo,
    titulo: t.nome,
    subtitulo: t.natureza !== t.nome ? t.natureza : "",
    detalhes: [{ icone: "fa-tag", texto: (TIPOS[t.tipo] || [t.tipo])[0] }, { icone: "fa-exchange-alt", texto: { E: "Entrada", S: "Saída" }[t.ent_sai] }],
    selo: t.ativa === "N" ? { texto: "Inativa", cor: "secondary" } : null,
});

const BUSCAS = {
    plano: (campo) => abrirBusca({ ...configBuscaPlanoFinanceiro({ titulo: "Plano de contas" }), ...vinculo(campo, (r) => ({ codigo: r.codigo, texto: textoPlanoFinanceiro(r) })) }),
    centro_custo: (campo) => abrirBusca({ ...configBuscaCentroCusto(), ...vinculo(campo, (r) => ({ codigo: r.codigo, texto: textoCentroCusto(r) })) }),
    projeto: (campo) => abrirBusca({
        ...configBuscaProjeto(),
        ...vinculo(campo, (r) => ({ codigo: r.id_projeto, texto: textoProjeto(r) })),
        aoSelecionar: (r) => {
            if (Number($("#projeto_id").val()) !== Number(r.id_projeto)) definir("atividade_id", "", "");
            definir(campo, r.id_projeto, textoProjeto(r));
            marcarAlterado();
            aplicarNaTela(campo);
        },
    }),
    atividade: (campo) => {
        const projeto = Number($("#projeto_id").val());
        if (!projeto) return toastr["info"]("Escolha o projeto primeiro.");
        return abrirBusca({ ...configBuscaAtividade(projeto), ...vinculo(campo, (r) => ({ codigo: r.id_atividade, texto: textoAtividade(r) })) });
    },
    cfop: (campo) => abrirBusca({
        ...configBuscaRegraCfop({ entSai: () => $("#ent_sai").val() }),
        ...vinculo(campo, (r) => ({ codigo: r.codigo, texto: textoRegraCfop(r) })),
    }),
    class_fiscal: (campo) => abrirBusca({
        titulo: "Classificação fiscal (NCM)",
        endpoint: "/class_fiscal/",
        placeholder: "NCM (ex.: 6109.10) ou descrição",
        ordem: { campo: "ncm", ordem: "asc" },
        item: (c) => ({ codigo: c.codigo, titulo: `${c.ncm}${c.ex && c.ex !== "00" ? ` ex ${c.ex}` : ""}`, subtitulo: ultimoTrecho(c.descricao) }),
        ...vinculo(campo, (c) => ({ codigo: c.codigo, texto: `${c.ncm} - ${ultimoTrecho(c.descricao)}` })),
    }),
    tab_precos: (campo) => abrirBusca({
        titulo: "Tabela de preços",
        endpoint: "/tabela_precos/",
        params: { ativo: "S" },
        placeholder: "Descrição ou código",
        ordem: { campo: "descricao", ordem: "asc" },
        item: (t) => ({ codigo: t.codigo, titulo: t.descricao, selo: t.padrao === "S" ? { texto: "Padrão", cor: "info" } : null }),
        ...vinculo(campo, (t) => ({ codigo: t.codigo, texto: `${t.codigo} - ${t.descricao}` })),
    }),
    transacao_venda: (campo) => abrirBusca({
        titulo: "Transação de venda da permuta",
        endpoint: "/transacoes/",
        params: () => ({ filial: filialAtual, tipo: "V", ativa: "S" }),
        placeholder: "Nome, natureza ou código",
        ordem: { campo: "nome", ordem: "asc" },
        item: itemTransacao,
        ...vinculo(campo, (t) => ({ codigo: t.codigo, texto: `${t.codigo} - ${t.nome}` })),
    }),
    transacao_destino: (campo) => {
        const destino = Number($("#filial_destino").val());
        if (!destino) return toastr["info"]("Escolha a empresa destino primeiro.");
        // Transferência de entrada ou venda de saída da empresa destino (como o desktop)
        const avancado = JSON.stringify({ op: "OU", itens: [
            { op: "E", itens: [{ campo: "tipo", operador: "em", valor: ["T"] }, { campo: "ent_sai", operador: "em", valor: ["E"] }] },
            { op: "E", itens: [{ campo: "tipo", operador: "em", valor: ["V"] }, { campo: "ent_sai", operador: "em", valor: ["S"] }] },
        ] });
        return abrirBusca({
            titulo: "Transação de entrada na empresa destino",
            endpoint: "/transacoes/",
            params: { filial: destino, avancado },
            placeholder: "Nome, natureza ou código",
            ordem: { campo: "nome", ordem: "asc" },
            item: itemTransacao,
            ...vinculo(campo, (t) => ({ codigo: t.codigo, texto: `${t.codigo} - ${t.nome}` })),
        });
    },
    fornecedor: (campo) => abrirBusca({ ...configBuscaFornecedor({ titulo: "Fornecedor (empresa origem)" }), ...vinculo(campo, (r) => ({ codigo: r.codigo, texto: textoFornecedor(r) })) }),
};

function abrirBuscaDoCampo(campo) {
    if (campo === "duplicar_de") return buscaModelo();
    const c = camposEditaveis().find((x) => x.campo === campo);
    if (c && BUSCAS[c.busca] && !$("#" + campo + "_texto").prop("disabled")) BUSCAS[c.busca](campo);
}

function buscaModelo() {
    const filial = $("#filial_modelo").val();
    if (!filial) {
        toastr["info"]("Escolha a empresa primeiro.");
        return;
    }
    abrirBusca({
        titulo: "Transação modelo",
        endpoint: "/transacoes/",
        params: { filial },
        placeholder: "Nome, natureza ou código",
        ordem: { campo: "nome", ordem: "asc" },
        item: itemTransacao,
        aoSelecionar: (t) => aplicarModelo(t.id),
    });
}

// Modelo escolhido: a tela começa com os valores dele (o nome ganha "Cópia de")
async function aplicarModelo(id) {
    const t = await api_get_id("/transacoes/", id);
    if (!t || !t.id) {
        toastr["error"]("Não foi possível carregar a transação modelo.");
        return;
    }
    definir("duplicar_de", t.id, `${t.codigo} - ${t.nome}`);
    $("#filial_modelo").val(String(t.filial));
    await prepararCatalogo(t.filial);
    preencherIdentificacao(t);
    preencherConfiguracoes(t, t.vinculos || {});
    await carregarListasDaFilial(t.filial, t);
    anterior = lerValores();
    carregarRelacoes(t, regrasDaTela(), anterior);
    $("#nome").val(`Cópia de ${t.nome}`.slice(0, 50));
    $("#ativa").prop("checked", true);
    aplicarNaTela(null);
    alterado = true;
    $("#nome").trigger("focus");
}

// Em branco: os padrões do desktop ao clicar em Novo (tipo Venda)
async function iniciarEmBranco() {
    const filial = $("#filial_modelo").val();
    definir("duplicar_de", "", "");
    if (!filial) return;
    catalogo = null;
    await prepararCatalogo(filial);
    const p = { ...catalogo.padroes };
    preencherIdentificacao({ nome: $("#nome").val(), natureza: $("#natureza").val(), tipo: p.tipo, ent_sai: p.ent_sai, cli_for: p.cli_for, ativa: "S" });
    preencherConfiguracoes(p, {});
    await carregarListasDaFilial(filial, p);
    anterior = lerValores();
    carregarRelacoes({}, regrasDaTela(), anterior);
    aplicarNaTela(null);
}

async function carregar() {
    const t = await api_get_id("/transacoes/", $("#id").val());
    if (!t || typeof t !== "object" || !t.id) {
        Swal.fire({ icon: "error", title: "Transação não encontrada" }).then(() => (location.href = urlBase() + "/general/transactions"));
        return false;
    }
    $("#titulo_codigo").text(`nº ${t.codigo} · empresa ${t.filial}`);
    const f = t.filial_dados;
    $("#filial_texto").text(f ? `${f.nome_reduz || f.nome_fantasia || f.razao_social}${f.cidade ? ` · ${f.cidade}` : ""} (${f.codigo})` : `Empresa ${t.filial}`);
    await prepararCatalogo(t.filial);
    preencherIdentificacao(t);
    preencherConfiguracoes(t, t.vinculos || {});
    await carregarListasDaFilial(t.filial, t);
    anterior = lerValores();
    carregarRelacoes(t, regrasDaTela(), anterior);
    // Na visualização a tela mostra o que está gravado; na edição já aplica as regras do tipo (o que será gravado)
    aplicarNaTela(null);
    if (modo === "edit" && Number(t.uso_faturamento) > 0) {
        $("#aviso_uso").removeClass("d-none").html(`<i class="fas fa-exclamation-triangle mr-1"></i> Esta transação já foi usada em <b>${Number(t.uso_faturamento).toLocaleString("pt-BR")}</b> nota(s) fiscal(is). As alterações valem para os próximos faturamentos e ficam no histórico; as notas já emitidas não mudam.`);
    }
    return true;
}

export function iniciarFormulario(m) {
    modo = m;
    $(async function () {
        iniciarRelacoes({ modo, aoAlterar: marcarAlterado });
        if (modo !== "create") {
            if (!(await carregar().catch(() => false))) return;
            iniciarHistorico({ tabela: "transacoes", registroId: $("#id").val() });
        } else {
            const filiais = await carregarEmpresas();
            $("#filial_modelo").empty().append(new Option("Selecione", ""));
            filiais.forEach((f) => $("#filial_modelo").append(new Option(f.nome, f.codigo)));
            if (filiais.length === 1) $("#filial_modelo").val(filiais[0].codigo);
            const trocarModo = () => {
                const branco = $("#modo_criacao").val() === "branco";
                $("#bloco_modelo").toggleClass("d-none", branco);
                if (branco) iniciarEmBranco();
            };
            $("#filial_modelo").on("change", () => {
                definir("duplicar_de", "", "");
                if ($("#modo_criacao").val() === "branco") iniciarEmBranco();
                else if (catalogo) carregarListasDaFilial($("#filial_modelo").val());
            });
            $("#modo_criacao").on("change", trocarModo);
            const modelo = $("#form-transacao").data("modelo-inicial");
            if (modelo) await aplicarModelo(modelo);
            else $("#filial_modelo").trigger("focus");
        }
        if (modo === "view") return;

        $("#form-transacao").on("click", ".btn-buscar, .campo-busca", function () {
            abrirBuscaDoCampo($(this).data("campo"));
        });
        $("#form-transacao").on("click", ".btn-limpar", function () {
            definir($(this).data("campo"), "", "");
            marcarAlterado();
            aplicarNaTela($(this).data("campo"));
        });
        $("#form-transacao").on("change", ".campo-regra", function () { aplicarNaTela($(this).data("campo")); });
        $("#form-transacao").on("change", ".tipo-prod", () => aplicarNaTela("tipos_prod"));
        $("#form-transacao").on("change", ".mov-estoque", () => aplicarNaTela("mov_estoque"));
        $("#form-transacao").on("change", "#filial_destino", () => { definir("trans_destino", "", ""); });
        $("#form-transacao, #ativa").on("input change", marcarAlterado);
        $("#btn_salvar").on("click", salvar);
        $("#form-transacao").on("keydown", "input:not(#busca_configuracao)", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                salvar();
            }
        });
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
    });
}
