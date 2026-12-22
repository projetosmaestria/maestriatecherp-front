import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { buscarColaborador, textoColaborador } from "../../../helpers/buscas/colaborador.js";
import { buscarCliente } from "../../../helpers/buscas/cliente.js";
import { buscarFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { buscarVeiculo, textoVeiculo } from "../../../helpers/buscas/veiculo.js";
import { buscarServico } from "../../../helpers/buscas/servico.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar, moeda, base } from "../../../helpers/acoes_registro.js";
import { arred, digitos, hoje, lerNumero, numeroBr } from "./numeros.js";
import { criarLinhas } from "./linhas.js";
import { criarDocumentos } from "./documentos.js";
import { criarImpostos } from "./impostos.js";
import { criarParcelas } from "./parcelas.js";
import { criarOrigem, COMPLEMENTO, SUBSTITUICAO } from "./origem.js";

/*
 * Cadastro de CT-e rodoviário (SAX desktop: VENDAS/form_cadastro/u_cadastroCTE.pas), para incluir, alterar e
 * visualizar. A nota do Maestria ERP ou o XML preenche o que estiver vazio; os impostos e as parcelas são calculados pela API, que
 * confere tudo de novo ao gravar e devolve todos os problemas numa lista (422). Gravar não transmite.
 *   origem.js      CT-e complementado ou substituído
 *   documentos.js  notas, XML e documentos digitados      linhas.js    linhas editáveis (serviços, carga, parcelas)
 *   impostos.js    ICMS, PIS/COFINS e IBS/CBS             parcelas.js  recebimento do frete
 */

const LISTA = () => `${base()}/general/cte_consultation`;
const TIPO_PARTE = { remetente: "cliente", destinatario: "cliente", tomador: "cliente", expedidor: "fornecedor", recebedor: "fornecedor" };
const PARTE_DO_TOMADOR = { 0: "remetente", 1: "expedidor", 2: "recebedor", 3: "destinatario", 4: "tomador" };

let modo = "create";
let opcoes = null;
let empresa = null;
let alterado = false;
let carregando = true;
let importouXml = false;
// Registros escolhidos nas buscas: partes completas (documento, cidade...) e os demais só com código e texto
const partes = { remetente: null, destinatario: null, tomador: null, expedidor: null, recebedor: null };
const escolhas = { vendedor: null, motorista: null, veiculo: null };
const municipiosPorUf = new Map();
let documentos = null;
let servicos = null;
let carga = null;
let impostos = null;
let parcelas = null;
let origem = null;
let pedidoCfop = 0;
let pedidoTomador = 0;

const ver = () => modo === "view";
const opcoesHtml = (lista, primeiro) => (primeiro !== undefined ? `<option value="">${escapar(primeiro)}</option>` : "")
    + lista.map((o) => `<option value="${escapar(o.valor)}">${escapar(o.texto)}</option>`).join("");
const total = () => arred(servicos.itens().reduce((s, x) => s + (Number(x.valor) || 0), 0));

/** Tira a marca de erro dos campos que a própria tela acabou de preencher. */
const limparMarcas = () => $("#form-cte .is-invalid").filter(function () { return String($(this).val() || "").trim() !== ""; }).removeClass("is-invalid");

function mudou() {
    if (carregando) return;
    limparMarcas();
    alterado = true;
    impostos.agendar();
}

// ------------------------------------------------------------------ tipo do CT-e, serviço e CT-e de origem
const tipoCte = () => $("#tipo").val() || "0";
const complemento = () => tipoCte() === COMPLEMENTO;
const comAnterior = () => opcoes.servicos_com_anterior.includes($("#servico").val());
const AJUDA_TIPO = {
    [COMPLEMENTO]: "Soma um valor de frete ou de imposto ao CT-e já autorizado. A carga e os documentos são os dele.",
    [SUBSTITUICAO]: "Corrige um CT-e autorizado que não pode mais ser cancelado. As partes, as UFs e as notas são as dele.",
};
const AJUDA_SERVICO = {
    1: "Outra transportadora contratou você para o transporte: quem paga é ela, a emissora do CT-e anterior.",
    2: "Você assume a carga no meio do caminho e entrega ao destinatário. Quem paga é a transportadora do CT-e anterior.",
    3: "Você faz só um trecho do meio, entre duas transportadoras. O CT-e leva apenas os CT-e anteriores.",
};

/** Mostra e trava os campos conforme o tipo, o serviço e o CT-e de origem. */
function ajustarTipo() {
    const tipo = tipoCte();
    const servico = $("#servico").val();
    const copia = tipo !== "0" && !!origem.atual();
    const substituto = tipo === SUBSTITUICAO && copia;
    $("#card_referencia").toggleClass("d-none", tipo === "0");
    $("#titulo_referencia").text(complemento() ? "CT-e complementado" : "CT-e substituído");
    $("#grupo_observacao_substituicao").toggleClass("d-none", tipo !== SUBSTITUICAO);
    $("#card_documentos, #card_carga, .so-transporte").toggleClass("d-none", complemento());
    $("#ajuda_tipo").text(AJUDA_TIPO[tipo] || AJUDA_SERVICO[servico] || "");
    $("#ajuda_documentos").text(substituto ? "São os documentos do CT-e substituído: a SEFAZ não aceita outros." : comAnterior()
        ? "Comece pelo XML do CT-e anterior: as partes, o percurso, a carga e as notas são preenchidos com os dados dele, e o tomador é a transportadora que o emitiu."
        : "Comece pela nota do Maestria ERP ou pelo XML da NF-e: as partes, o percurso e a carga são preenchidos com os dados dela. Pode incluir várias.");
    documentos.servicoMudou(comAnterior(), servico === "3");
    if (ver()) return;
    documentos.travar(substituto);
    $("#servico").prop("disabled", tipo !== "0");
    $("#inicio_uf, #fim_uf").prop("disabled", substituto);
    for (const campo of ["remetente", "destinatario", "expedidor", "recebedor"]) $(`#btn_${campo}, #btn_${campo}_limpar`).prop("disabled", substituto);
}

function tipoMudou() {
    origem.limpar();
    ajustarTipo();
}

/** Copia o CT-e de origem: no substituto, tudo; no complemento, sem os valores, a carga e os documentos. */
async function copiarOrigem(c) {
    $("#servico").val(c.servico);
    if (modo === "create" && $("#empresa").val() !== String(c.filial)) {
        $("#empresa").val(String(c.filial));
        await empresaMudou();
    }
    if ($(`#transacao option[value="${c.transacao}"]`).length && $("#transacao").val() !== String(c.transacao)) {
        $("#transacao").val(String(c.transacao));
        transacaoMudou();
    }
    if (c.vendedor) definirEscolha("vendedor", { codigo: c.vendedor, texto: `${c.vendedor} - ${c.vendedor_nome}` });
    for (const lado of ["envio", "inicio", "fim"]) await definirLocal(lado, c[lado]);
    for (const campo of ["remetente", "destinatario", "expedidor", "recebedor"]) { partes[campo] = c[campo]; mostrarParte(campo); }
    partes.tomador = c.tomador.cliente;
    mostrarParte("tomador");
    $("#tomador_papel").val(c.tomador.papel);
    $("#frete").val(c.modalidade_frete);
    $("#retira").prop("checked", c.retira);
    if (tipoCte() === SUBSTITUICAO) {
        if (c.rntrc) $("#rntrc").val(c.rntrc);
        documentos.definir(c.documentos);
        servicos.definir(c.servicos);
        $("#carga_valor").val(numeroBr(c.carga.valor));
        $("#carga_produto").val(c.carga.produto);
        $("#carga_outras").val(c.carga.outras);
        carga.definir(c.carga.itens);
        $("#observacoes").val(c.observacoes);
        definirEscolha("motorista", c.motorista ? { codigo: c.motorista, texto: `${c.motorista} - ${c.motorista_nome}` } : null);
        definirEscolha("veiculo", c.veiculo ? { codigo: c.veiculo, texto: c.veiculo_placa || `Veículo ${c.veiculo}` } : null);
    }
    await carregarCfops(c.cfop);
    await tomadorMudou();
    $("#tomador_contribuinte").val(c.tomador.contribuinte);
    if (c.expedidor || c.recebedor) $("#secao_partes").collapse("show");
    totalMudou();
    ajustarTipo();
}

// ------------------------------------------------------------------ cidades (select2)
async function municipios(uf) {
    if (!uf) return [];
    if (!municipiosPorUf.has(uf)) {
        const r = await api_requisicao("GET", `/consulta_cte/cadastro/municipios?uf=${encodeURIComponent(uf)}`, null, { silencioso: true });
        if (!r.ok) return [];
        municipiosPorUf.set(uf, r.dados);
    }
    return municipiosPorUf.get(uf);
}

/** Preenche a UF e a cidade de um lado do percurso (inicio, fim ou envio). */
async function definirLocal(lado, local) {
    $(`#${lado}_uf`).val(local.uf || "");
    const $m = $(`#${lado}_municipio`);
    const lista = ver() ? (local.municipio ? [{ ibge: local.municipio, nome: local.municipio_nome || local.municipio }] : []) : await municipios(local.uf);
    if ($(`#${lado}_uf`).val() !== (local.uf || "")) return; // trocou de UF enquanto carregava
    $m.html(`<option value="">${local.uf ? "Selecione a cidade" : "Escolha a UF"}</option>${lista.map((m) => `<option value="${m.ibge}">${escapar(m.nome)}</option>`).join("")}`);
    $m.val(local.municipio ? String(local.municipio) : "").removeClass("is-invalid").trigger("change.select2");
}
const semLocal = (lado) => !$(`#${lado}_municipio`).val();

// ------------------------------------------------------------------ empresa, transação, série e CFOP
const transacaoAtual = () => (empresa ? empresa.transacoes.find((t) => String(t.codigo) === $("#transacao").val()) : null);

async function carregarEmpresa(filial, transacao = "") {
    empresa = null;
    $("#transacao").html('<option value="">—</option>');
    if (!filial) return;
    const r = await api_requisicao("GET", `/consulta_cte/cadastro/empresa/${encodeURIComponent(filial)}${transacao ? `?transacao=${encodeURIComponent(transacao)}` : ""}`);
    if (!r.ok) { avisarErroApi(r, "Não foi possível carregar a empresa"); return; }
    if ($("#empresa").val() !== String(filial)) return;
    empresa = r.dados;
    $("#transacao").html(opcoesHtml(empresa.transacoes.map((t) => ({ valor: t.codigo, texto: `${t.codigo} - ${t.nome}` })),
        empresa.transacoes.length ? "Selecione" : "Nenhuma transação gera CT-e nesta empresa"));
}

async function empresaMudou() {
    await carregarEmpresa($("#empresa").val());
    if (empresa) {
        if (empresa.rntrc) $("#rntrc").val(empresa.rntrc);
        await definirLocal("envio", empresa);
        impostos.cstPadrao(empresa.cst_padrao);
        if (empresa.transacoes.length === 1) $("#transacao").val(String(empresa.transacoes[0].codigo));
    }
    transacaoMudou();
}

function transacaoMudou() {
    const t = transacaoAtual();
    if (modo === "create") {
        $("#serie").html(t ? opcoesHtml(t.series.map((s) => ({ valor: s.codigo, texto: s.texto })), t.series.length === 1 ? undefined : "Selecione") : '<option value="">—</option>');
        serieMudou();
    }
    parcelas.ativar(!!(t && t.gera_financeiro));
    $("#sem_financeiro").text(t ? "A transação escolhida não gera financeiro: o CT-e é gravado sem parcelas." : "Escolha a transação para ver se o frete gera recebimento.");
    limparMarcas();
    carregarCfops();
}

function numeracao(tipo, proximo) {
    const informado = tipo === "3";
    const sugerido = tipo === "2";
    const $n = $("#numero").prop("disabled", !informado && !sugerido).attr("placeholder", informado ? "Informe" : "Automático");
    $("label[for=numero]").toggleClass("obrigatorio", informado);
    if (modo === "create") $n.val(sugerido && proximo ? proximo : "");
    $("#ajuda_numero").text(informado ? "Série de número informado." : modo === "create" && proximo ? `Próximo da série: ${proximo}.` : "");
}

function serieMudou() {
    const t = transacaoAtual();
    const s = t && t.series.find((x) => String(x.codigo) === $("#serie").val());
    numeracao(s ? s.numeracao : "0", s ? s.proximo : 0);
}

/** CFOP da transação para o percurso; mantém o escolhido quando ele continua servindo. */
async function carregarCfops(atual = $("#cfop").val()) {
    const meu = ++pedidoCfop;
    const q = { filial: $("#empresa").val(), transacao: $("#transacao").val(), inicio: $("#inicio_uf").val(), fim: $("#fim_uf").val() };
    const vazio = (texto) => { $("#cfop").html(`<option value="">${texto}</option>`); $("#ajuda_cfop").text(""); };
    if (!q.filial || !q.transacao || !q.inicio || !q.fim) { vazio("Escolha a transação e o percurso"); return; }
    const r = await api_requisicao("GET", `/consulta_cte/cadastro/cfops?${new URLSearchParams(q)}`, null, { silencioso: true });
    if (meu !== pedidoCfop) return;
    const lista = r.ok ? r.dados : [];
    if (!lista.length) { vazio("Nenhum CFOP"); $("#ajuda_cfop").text(r.ok ? "As regras de CFOP da transação não têm código para este percurso." : "Não foi possível carregar os CFOP."); return; }
    $("#cfop").html(opcoesHtml(lista.map((c) => ({ valor: c.codigo, texto: `${c.codigo} - ${c.descricao}` })), lista.length === 1 ? undefined : "Selecione"));
    $("#ajuda_cfop").text("");
    if (lista.some((c) => c.codigo === atual)) $("#cfop").val(atual);
    if ($("#cfop").val()) $("#cfop").removeClass("is-invalid");
}

// ------------------------------------------------------------------ partes e tomador
function mostrarParte(campo) {
    const p = partes[campo];
    $(`#${campo}_texto`).val(p ? `${p.codigo} - ${p.nome}` : "").removeClass("is-invalid");
    const detalhe = p ? [p.documento, p.ie ? `IE ${p.ie}` : "", p.municipio_nome ? `${p.municipio_nome}/${p.uf}` : ""].filter(Boolean).join(" · ") : "";
    $(`#ajuda_${campo}`).html(`${escapar(detalhe)}${p && p.pendencias.length ? `<div class="text-danger">Corrija no cadastro: ${escapar(p.pendencias.join(" e "))}.</div>` : ""}`);
}

async function definirParte(campo, p) {
    partes[campo] = p;
    mostrarParte(campo);
    if (p && campo === "remetente" && semLocal("inicio") && p.municipio) await definirLocal("inicio", p);
    if (p && campo === "destinatario" && semLocal("fim") && p.municipio) await definirLocal("fim", p);
    if (["inicio", "fim"].some((l) => $(`#${l}_uf`).val())) carregarCfops();
    if (PARTE_DO_TOMADOR[$("#tomador_papel").val()] === campo) await tomadorMudou();
}

async function lerParte(tipo, codigo) {
    const r = await api_requisicao("GET", `/consulta_cte/cadastro/parte/${tipo}/${encodeURIComponent(codigo)}`);
    if (!r.ok) { avisarErroApi(r, "Não foi possível ler o cadastro"); return null; }
    return r.dados;
}

/** Mostra quem paga e sugere o ICMS e o recebimento padrão do cadastro dele. */
async function tomadorMudou({ sugerir = true } = {}) {
    const papel = $("#tomador_papel").val();
    $("#grupo_tomador").toggleClass("d-none", papel !== "4");
    const campo = PARTE_DO_TOMADOR[papel];
    let p = campo ? partes[campo] : null;
    const meu = ++pedidoTomador;
    let texto = "";
    if (campo && !p) texto = campo === "tomador" ? "Escolha o cliente que paga o frete." : `Escolha o ${{ remetente: "remetente", destinatario: "destinatário", expedidor: "expedidor", recebedor: "recebedor" }[campo]}.`;
    else if (p) texto = `Paga o frete: ${p.nome}.`;
    if (p && TIPO_PARTE[campo] === "fornecedor") {
        if (!p.cliente) { texto = `${p.nome} não está cadastrado como cliente: cadastre-o em Clientes com o mesmo CNPJ/CPF para gerar o recebimento.`; p = null; } else if (sugerir) {
            p = await lerParte("cliente", p.cliente);
            if (meu !== pedidoTomador) return;
        }
    }
    $("#ajuda_tomador_papel").text(texto);
    if (!p || !sugerir) return;
    if (p.contribuinte) $("#tomador_contribuinte").val(p.contribuinte).removeClass("is-invalid");
    parcelas.padroes(p);
}

function ligarBuscas() {
    for (const [campo, tipo] of Object.entries(TIPO_PARTE)) {
        const titulo = $(`label[for=${campo}_texto]`).text();
        const limpar = async () => { await definirParte(campo, null); mudou(); };
        $(`#btn_${campo}`).on("click", () => (tipo === "cliente" ? buscarCliente : buscarFornecedor)({
            titulo, temValor: () => !!partes[campo], aoLimpar: limpar,
            aoSelecionar: async (r) => {
                const p = await lerParte(tipo, r.codigo);
                if (p) { await definirParte(campo, p); mudou(); }
            },
        }));
        $(`#btn_${campo}_limpar`).on("click", limpar);
    }
    const simples = { vendedor: [buscarColaborador, textoColaborador, "Vendedor", { ativo: "S" }], motorista: [buscarColaborador, textoColaborador, "Motorista", { ativo: "S" }], veiculo: [buscarVeiculo, textoVeiculo, "Veículo", {}] };
    for (const [campo, [buscar, texto, titulo, params]] of Object.entries(simples)) {
        const limpar = () => { definirEscolha(campo, null); mudou(); };
        $(`#btn_${campo}`).on("click", () => buscar({
            titulo, params, temValor: () => !!escolhas[campo], aoLimpar: limpar,
            aoSelecionar: (r) => { definirEscolha(campo, { codigo: r.codigo, texto: texto(r) }); mudou(); },
        }));
        $(`#btn_${campo}_limpar`).on("click", limpar);
    }
}

function definirEscolha(campo, valor) {
    escolhas[campo] = valor;
    $(`#${campo}_texto`).val(valor ? valor.texto : "").removeClass("is-invalid");
}

// ------------------------------------------------------------------ nota do Maestria ERP ou XML
const mesmaCarga = (a, b) => (a.unidade || a.unidade_original) === (b.unidade || b.unidade_original) && a.tipo_medida === b.tipo_medida;

/** Soma (ou desconta, ao remover) a carga do documento. */
function somarCarga(c, sinal) {
    $("#carga_valor").val(numeroBr(Math.max(0, arred((lerNumero($("#carga_valor").val()) || 0) + sinal * c.valor)))).removeClass("is-invalid");
    const itens = carga.itens();
    for (const novo of c.itens) {
        const atual = itens.find((x) => mesmaCarga(x, novo));
        if (atual) atual.quantidade = arred((Number(atual.quantidade) || 0) + sinal * novo.quantidade, 4);
        else if (sinal > 0) itens.push({ ...novo });
    }
    carga.definir(itens.filter((x) => x.quantidade > 0));
}

/** Preenche o que está vazio com os dados do documento. Devolve os avisos de diferença. */
function aplicarOrigem(o, primeiro) {
    const avisos = [];
    if (o.importou_xml) importouXml = true;
    const cteAnterior = o.documento.tipo === "CTE";
    if (cteAnterior && !comAnterior()) {
        $("#servico").val(o.servico);
        ajustarTipo();
        avisos.push(`O XML é de um CT-e: o tipo de serviço mudou para ${$("#servico option:selected").text().toLowerCase()}. Troque se for redespacho.`);
    }
    if (cteAnterior) $("#tomador_papel").val("4").removeClass("is-invalid");
    for (const [campo, nome] of [["remetente", "remetente"], ["destinatario", "destinatário"]]) {
        if (o[campo] && partes[campo] && Number(o[campo].codigo) !== Number(partes[campo].codigo)) avisos.push(`O ${nome} do documento ${o.documento.numero} (${o[campo].nome}) é diferente do ${nome} do CT-e.`);
    }
    if (primeiro) {
        if (!$("#tomador_papel").val() && o.tomador !== "4") $("#tomador_papel").val(o.tomador).removeClass("is-invalid");
        if (o.frete && o.frete !== "S") $("#frete").val(o.frete);
        if (o.veiculo && !escolhas.veiculo) definirEscolha("veiculo", { codigo: o.veiculo, texto: o.veiculo_placa || `Veículo ${o.veiculo}` });
    }
    if (!$("#carga_produto").val().trim()) $("#carga_produto").val(o.carga.produto).removeClass("is-invalid");
    somarCarga(o.carga, 1);
    preencherDaOrigem(o);
    return avisos;
}

/** O que depende da API (cidades, CFOP), em sequência para não disputar os mesmos campos. */
let fila = Promise.resolve();
function preencherDaOrigem(o) {
    fila = fila.then(async () => {
        if (o.inicio && o.inicio.municipio && semLocal("inicio")) await definirLocal("inicio", o.inicio);
        if (o.fim && o.fim.municipio && semLocal("fim")) await definirLocal("fim", o.fim);
        for (const campo of ["remetente", "destinatario", "expedidor", "recebedor"]) if (o[campo] && !partes[campo]) await definirParte(campo, o[campo]);
        if (o.tomador_cliente && !partes.tomador) await definirParte("tomador", o.tomador_cliente);
        if (o.expedidor || o.recebedor) $("#secao_partes").collapse("show");
        await tomadorMudou();
        await carregarCfops();
        mudou();
    }).catch((e) => console.error(e));
}

// ------------------------------------------------------------------ montar, carregar e coletar
function montar() {
    $("select[data-ufs]").html(opcoesHtml(opcoes.ufs.map((u) => ({ valor: u, texto: u })), "UF"));
    $("#tipo").html(opcoesHtml(opcoes.tipos));
    $("#servico").html(opcoesHtml(opcoes.servicos));
    $("#tomador_papel").html(opcoesHtml(opcoes.tomadores, "Selecione"));
    $("#tomador_contribuinte").html(opcoesHtml(opcoes.contribuintes, "Selecione"));
    $("#frete").html(opcoesHtml(opcoes.fretes));
    $("#icms_cst").html(opcoesHtml(opcoes.csts, "Selecione"));
    $("#medidas_carga").html(opcoes.tipos_medida.map((t) => `<option value="${escapar(t)}">`).join(""));
    $("#empresa").html(opcoesHtml(opcoes.empresas.map((e) => ({ valor: e.filial, texto: e.texto })), opcoes.empresas.length > 1 ? "Selecione" : undefined));
    $("#forma").html(opcoesHtml(opcoes.formas_pagamento.map((f) => ({ valor: f.codigo, texto: f.nome })), "Digitar as parcelas e os dias"));
    const tipos = opcoes.tipos_recebimento.map((t) => ({ valor: t.codigo, texto: t.nome }));
    $("#forma_tipo").html(opcoesHtml(tipos, "Selecione"));

    servicos = criarLinhas({
        container: "#lista_servicos", vazio: "Nenhum serviço. Inclua ao menos um (frete peso, pedágio, gris...).", somenteLeitura: ver(),
        colunas: [
            { campo: "descricao", titulo: "Serviço", classes: "col-12 col-md-7 col-xl-8", extra: 'maxlength="50" placeholder="Ex.: Frete peso"' },
            { campo: "valor", titulo: "Valor (R$)", tipo: "numero", classes: "col-9 col-md-4 col-xl-3" },
        ],
        aoMudar: () => { totalMudou(); mudou(); },
    });
    carga = criarLinhas({
        container: "#lista_carga", vazio: "Nenhuma quantidade. Inclua ao menos uma (peso, volumes...).", somenteLeitura: ver(),
        colunas: [
            { campo: "quantidade", titulo: "Quantidade", tipo: "numero", casas: 0, maximo: 4, classes: "col-5 col-md-3" },
            { campo: "unidade", titulo: "Unidade", tipo: "select", classes: "col-7 col-md-4", opcoes: () => opcoes.unidades, ajuda: (x) => (!x.unidade && x.unidade_original ? `"${x.unidade_original}" não é aceita no CT-e: escolha a unidade.` : "") },
            { campo: "tipo_medida", titulo: "Medida", classes: "col-10 col-md-4", extra: 'maxlength="20" list="medidas_carga" placeholder="Ex.: PESO BRUTO"' },
        ],
        aoMudar: mudou,
    });
    documentos = criarDocumentos({
        tipos: opcoes.documentos, limite: opcoes.limites.documentos, servico: () => $("#servico").val(), somenteLeitura: ver(), aoMudar: mudou, aoOrigem: aplicarOrigem, aoRemover: (c) => somarCarga(c, -1),
    });
    origem = criarOrigem({ tipo: tipoCte, empresa: () => $("#empresa").val(), cteAtual: () => $("#id").val(), aoCopiar: copiarOrigem, aoMudar: () => { ajustarTipo(); mudou(); } });
    impostos = criarImpostos({ corpo: coletar, cstsComValor: opcoes.csts_com_valor, somenteLeitura: ver() });
    parcelas = criarParcelas({ total, emissao: () => $("#data_emissao").val(), tipos: () => tipos, somenteLeitura: ver(), aoMudar: mudou });
}

function totalMudou() {
    $("#total_frete").text(moeda(total()));
    if (!carregando) parcelas.agendar();
}

async function padroesNovo() {
    $("#data_emissao, #data_saida").val(hoje());
    $("#frete").val("C");
    if (opcoes.vendedor_padrao) definirEscolha("vendedor", { codigo: opcoes.vendedor_padrao.codigo, texto: textoColaborador(opcoes.vendedor_padrao) });
    if (opcoes.empresas.length === 1) await empresaMudou();
    else transacaoMudou();
    // Aberta pela Consulta CT-e: ?tipo=1&origem=123 complementa e ?tipo=3&origem=123 substitui
    const q = new URLSearchParams(location.search);
    if (![COMPLEMENTO, SUBSTITUICAO].includes(q.get("tipo"))) return;
    $("#tipo").val(q.get("tipo"));
    if (/^\d+$/.test(q.get("origem") || "")) await origem.escolher(q.get("origem"));
}

async function preencher(c) {
    // CT-e de anulação ou multimodal, do desktop: só na visualização
    if (!$(`#tipo option[value="${c.tipo}"]`).length) $("#tipo").append(new Option("Anulação", c.tipo));
    if (!$(`#servico option[value="${c.servico}"]`).length) $("#servico").append(new Option("Vinculado a multimodal", c.servico));
    $("#tipo").val(c.tipo);
    $("#servico").val(c.servico);
    origem.mostrar(c.referencia);
    $("#observacao_substituicao").val(c.observacao_substituicao);
    $("#titulo_numero").text(c.numero);
    if (!$(`#empresa option[value="${c.filial}"]`).length) $("#empresa").append(new Option(c.empresa_texto, c.filial));
    $("#empresa").val(String(c.filial)).prop("disabled", true);
    if (ver()) $("#transacao").html(`<option value="${c.transacao}">${escapar(c.transacao ? `${c.transacao} - ${c.transacao_nome}` : "Sem transação")}</option>`);
    else await carregarEmpresa(c.filial, c.transacao);
    $("#transacao").val(String(c.transacao));
    $("#serie").html(`<option value="${c.serie}">${escapar(c.serie_texto)}</option>`).prop("disabled", true);
    $("#numero").val(c.numero);
    if (!ver()) {
        // O rejeitado já levou o número à SEFAZ
        numeracao(c.situacao === "R" ? "0" : c.numeracao, 0);
    }
    for (const campo of ["data_emissao", "data_saida", "data_previsao", "rntrc", "observacoes"]) $(`#${campo}`).val(c[campo]);
    definirEscolha("vendedor", c.vendedor ? { codigo: c.vendedor, texto: `${c.vendedor} - ${c.vendedor_nome}` } : null);
    definirEscolha("motorista", c.motorista ? { codigo: c.motorista, texto: `${c.motorista} - ${c.motorista_nome}` } : null);
    definirEscolha("veiculo", c.veiculo ? { codigo: c.veiculo, texto: c.veiculo_placa || `Veículo ${c.veiculo}` } : null);
    for (const lado of ["envio", "inicio", "fim"]) await definirLocal(lado, c[lado]);
    for (const campo of ["remetente", "destinatario", "expedidor", "recebedor"]) { partes[campo] = c[campo]; mostrarParte(campo); }
    partes.tomador = c.tomador.cliente;
    mostrarParte("tomador");
    $("#tomador_papel").val(c.tomador.papel);
    $("#tomador_contribuinte").val(c.tomador.contribuinte);
    $("#frete").val(c.modalidade_frete);
    $("#retira").prop("checked", c.retira);
    if (ver()) $("#cfop").html(`<option>${escapar(c.cfop)}</option>`);
    else {
        await carregarCfops(c.cfop);
        // CFOP gravado que saiu das regras da transação continua valendo enquanto a transação não muda
        if (c.cfop && $("#cfop").val() !== c.cfop) $("#cfop").append(new Option(`${c.cfop} (gravado)`, c.cfop)).val(c.cfop);
    }
    documentos.definir(c.documentos);
    servicos.definir(c.servicos);
    $("#carga_valor").val(numeroBr(c.carga.valor));
    $("#carga_produto").val(c.carga.produto);
    $("#carga_outras").val(c.carga.outras);
    carga.definir(c.carga.itens);
    importouXml = c.importou_xml;
    impostos.definir(c.impostos);
    parcelas.definir(c.parcelas, c.forma);
    parcelas.ativar(ver() ? c.parcelas.length > 0 : !!(transacaoAtual() && transacaoAtual().gera_financeiro));
    if (ver() && !c.parcelas.length) $("#sem_financeiro").text("Sem parcelas.");
    await tomadorMudou({ sugerir: false });
    totalMudou();
    ajustarTipo();
    if (c.expedidor || c.recebedor) $("#secao_partes").collapse("show");
    if (c.motorista || c.veiculo) $("#secao_veiculo").collapse("show");
    if (c.observacoes) $("#secao_observacoes").collapse("show");
}

function coletar() {
    const local = (l) => ({ uf: $(`#${l}_uf`).val(), municipio: $(`#${l}_municipio`).val() });
    const codigo = (x) => (x ? x.codigo : 0);
    return {
        tipo: tipoCte(), servico: $("#servico").val(), referencia: codigo(origem.atual()), observacao_substituicao: $("#observacao_substituicao").val(),
        filial: $("#empresa").val(), transacao: $("#transacao").val(), serie: $("#serie").val(), numero: $("#numero").prop("disabled") ? "" : digitos($("#numero").val()),
        data_emissao: $("#data_emissao").val(), data_saida: $("#data_saida").val(), data_previsao: $("#data_previsao").val(),
        vendedor: codigo(escolhas.vendedor), motorista: codigo(escolhas.motorista), veiculo: codigo(escolhas.veiculo), cfop: $("#cfop").val(), rntrc: digitos($("#rntrc").val()),
        envio: local("envio"), inicio: local("inicio"), fim: local("fim"),
        remetente: codigo(partes.remetente), destinatario: codigo(partes.destinatario), expedidor: codigo(partes.expedidor), recebedor: codigo(partes.recebedor),
        tomador: { papel: $("#tomador_papel").val(), cliente: codigo(partes.tomador), contribuinte: $("#tomador_contribuinte").val() },
        retira: $("#retira").is(":checked"), modalidade_frete: $("#frete").val(),
        servicos: servicos.itens(), documentos: documentos.itens(),
        carga: { valor: lerNumero($("#carga_valor").val()), produto: $("#carga_produto").val().trim(), outras: $("#carga_outras").val().trim(), itens: carga.itens() },
        observacoes: $("#observacoes").val(), importou_xml: importouXml, impostos: impostos.coletar(), parcelas: parcelas.itens(), forma: parcelas.forma(),
    };
}

// ------------------------------------------------------------------ validar e salvar
/** Carga: o complemento não a leva. */
function validarCarga(exigir, pendencias) {
    exigir("#carga_valor", "Valor da carga", lerNumero($("#carga_valor").val()) > 0);
    exigir("#carga_produto", "Produto predominante");
    if (!carga.itens().length) pendencias.push("Ao menos uma quantidade da carga");
    else if (carga.marcarInvalidos((x) => [["quantidade", !(x.quantidade > 0)], ["unidade", !x.unidade]].filter(([, ruim]) => ruim).map(([c]) => c))) pendencias.push("Quantidade e unidade de cada linha da carga");
}

function validar() {
    const pendencias = [];
    $(".is-invalid").removeClass("is-invalid");
    const exigir = (seletor, texto, ok = !!String($(seletor).val() ?? "").trim()) => {
        if (ok) return;
        $(seletor).addClass("is-invalid");
        pendencias.push(texto);
    };
    if (tipoCte() !== "0") exigir("#referencia_texto", complemento() ? "CT-e que está sendo complementado" : "CT-e que está sendo substituído");
    if (tipoCte() === SUBSTITUICAO) exigir("#observacao_substituicao", "Motivo da substituição, no fim da observação", !/(^|em virtude de|\.\.\.)$/i.test($("#observacao_substituicao").val().trim()));
    exigir("#empresa", "Empresa");
    exigir("#transacao", "Transação");
    exigir("#serie", "Série");
    if ($("label[for=numero]").hasClass("obrigatorio")) exigir("#numero", "Número do CT-e");
    exigir("#data_emissao", "Data de emissão");
    exigir("#data_saida", "Data de saída");
    if ($("#data_previsao").val()) exigir("#data_previsao", "Previsão de entrega a partir da emissão", $("#data_previsao").val() >= $("#data_emissao").val());
    exigir("#vendedor_texto", "Vendedor");
    if (!complemento()) {
        exigir("#rntrc", "RNTRC com 8 dígitos", digitos($("#rntrc").val()).length === 8);
        if (comAnterior() && !documentos.itens().some((d) => d.tipo === "CTE")) pendencias.push("O CT-e anterior, nos documentos transportados");
        else if (!documentos.itens().length) pendencias.push("Ao menos um documento transportado");
    }
    exigir("#remetente_texto", "Remetente");
    exigir("#destinatario_texto", "Destinatário");
    exigir("#tomador_papel", "Quem paga o frete (tomador)");
    const campo = PARTE_DO_TOMADOR[$("#tomador_papel").val()];
    if (campo && ["tomador", "expedidor", "recebedor"].includes(campo) && !partes[campo]) {
        exigir(`#${campo}_texto`, { tomador: "Cliente tomador", expedidor: "Expedidor (é quem paga o frete)", recebedor: "Recebedor (é quem paga o frete)" }[campo], false);
        if (campo !== "tomador") $("#secao_partes").collapse("show");
    }
    exigir("#tomador_contribuinte", "ICMS do tomador (contribuinte ou não)");
    exigir("#inicio_uf", "UF de início");
    exigir("#inicio_municipio", "Cidade de início da prestação");
    exigir("#fim_uf", "UF de término");
    exigir("#fim_municipio", "Cidade de término da prestação");
    exigir("#cfop", "CFOP");
    if (!servicos.itens().length && complemento()) {
        // Complemento só de imposto: sem frete, com a base digitada
        const i = impostos.coletar();
        if (i.calcular || !(i.icms.base > 0 || i.pis_cofins.base > 0)) pendencias.push("Valor do frete a complementar ou, só para imposto, desligue as regras de imposto e digite a base");
    } else if (!servicos.itens().length) pendencias.push("Ao menos um serviço no valor do frete");
    else if (servicos.marcarInvalidos((s) => [["descricao", !String(s.descricao || "").trim() && !s.servico], ["valor", !(s.valor > 0)]].filter(([, ruim]) => ruim).map(([c]) => c))) pendencias.push("Descrição e valor de cada serviço");
    if (!complemento()) validarCarga(exigir, pendencias);
    if (impostos.precisaDeCst()) exigir("#icms_cst", "Situação tributária (CST) do ICMS", false);
    pendencias.push(...parcelas.pendencias());
    if (["#envio_uf", "#envio_municipio"].some((s) => !$(s).val())) {
        exigir("#envio_municipio", "Cidade de envio do CT-e", false);
        $("#secao_partes").collapse("show");
    }
    if (pendencias.length) {
        Swal.fire({ icon: "warning", title: "Confira os campos", html: `<ul class="text-left mb-0">${pendencias.map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>` }).then(() => {
            const primeiro = $(".is-invalid").first();
            if (!primeiro.length) return;
            primeiro[0].scrollIntoView({ behavior: "smooth", block: "center" });
            primeiro.trigger("focus");
        });
    }
    return !pendencias.length;
}

function avisarErro(r) {
    const erros = r.dados && Array.isArray(r.dados.erros) ? r.dados.erros : [];
    if (r.status !== 422 || !erros.length) return avisarErroApi(r, "Não foi possível gravar o CT-e");
    return Swal.fire({ icon: "warning", title: "Corrija antes de gravar", html: `<ul class="text-left mb-0">${erros.map((e) => `<li>${escapar(e)}</li>`).join("")}</ul>` });
}

async function salvar() {
    const $botao = $("#btn_salvar").prop("disabled", true);
    const normal = $botao.html();
    await fila; // termina de preencher o que veio da nota
    if (!validar()) { $botao.prop("disabled", false); return; }
    $botao.html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const editar = modo === "edit";
    const r = await api_requisicao(editar ? "PUT" : "POST", editar ? `/consulta_cte/${encodeURIComponent($("#id").val())}` : "/consulta_cte", coletar());
    $botao.prop("disabled", false).html(normal);
    if (!r.ok) { avisarErro(r); return; }
    alterado = false;
    const avisos = r.dados.avisos.length ? `<ul class="text-left small mt-2 mb-0">${r.dados.avisos.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul>` : "";
    await Swal.fire({ icon: "success", title: editar ? "CT-e alterado" : "CT-e gravado", html: `${escapar(r.dados.message)}${avisos}`, confirmButtonText: "Ver o CT-e" });
    location.href = `${LISTA()}/view/${encodeURIComponent(r.dados.codigo)}`;
}

function ligarEventos() {
    ligarBuscas();
    $("#tipo").on("change", tipoMudou);
    $("#servico").on("change", ajustarTipo);
    $("#empresa").on("change", empresaMudou);
    $("#transacao").on("change", transacaoMudou);
    $("#serie").on("change", serieMudou);
    for (const lado of ["envio", "inicio", "fim"]) {
        $(`#${lado}_uf`).on("change", async function () {
            await definirLocal(lado, { uf: this.value });
            if (lado !== "envio") carregarCfops();
        });
    }
    $("#tomador_papel").on("change", () => tomadorMudou());
    $("#data_emissao").on("change", () => parcelas.agendar());
    $("#carga_valor").on("blur", function () { if (lerNumero(this.value) >= 0 && this.value.trim()) this.value = numeroBr(this.value); });
    $("#btn_servico_adicionar").on("click", () => servicos.adicionar({ servico: 0, descricao: "", valor: "" }, { focar: "descricao" }));
    $("#btn_servico_buscar").on("click", () => buscarServico({
        titulo: "Serviço do frete",
        aoSelecionar: (s) => servicos.adicionar({ servico: s.codigo, descricao: String(s.descricao || "").trim().slice(0, 50), valor: "" }, { focar: "valor" }),
    }));
    $("#btn_carga_adicionar").on("click", () => carga.adicionar({ quantidade: "", unidade: "KG", unidade_original: "", tipo_medida: "PESO BRUTO" }, { focar: "quantidade" }));
    $("#btn_salvar").on("click", salvar);
    $("#form-cte").on("input change", "input, select, textarea", function () {
        if (this.id.startsWith("doc_")) return;
        $(this).removeClass("is-invalid");
        mudou();
    });
    window.addEventListener("beforeunload", (e) => {
        if (!alterado) return;
        e.preventDefault();
        e.returnValue = "";
    });
}

const voltar = () => { location.href = LISTA(); };

export function iniciarFormulario(modoTela) {
    modo = modoTela;
    $(async () => {
        const op = await api_requisicao("GET", "/consulta_cte/cadastro/opcoes");
        if (!op.ok) { await avisarErroApi(op, "Cadastro de CT-e"); voltar(); return; }
        opcoes = op.dados;
        montar();
        if ($.fn.select2) $("#envio_municipio, #inicio_municipio, #fim_municipio").prop("disabled", ver()).select2({ theme: "bootstrap4", width: "100%", language: "pt-BR" });
        if (!ver()) ligarEventos();
        if (modo === "create") await padroesNovo();
        else {
            const id = $("#id").val();
            const c = await api_requisicao("GET", `/consulta_cte/${encodeURIComponent(id)}/edicao`);
            if (!c.ok) { await avisarErroApi(c, "CT-e não encontrado"); voltar(); return; }
            if (modo === "edit" && !c.dados.editavel) {
                await Swal.fire({ icon: "info", title: "Este CT-e não pode ser alterado", text: c.dados.motivo_bloqueio });
                location.href = `${LISTA()}/view/${encodeURIComponent(id)}`;
                return;
            }
            iniciarHistorico({ tabela: "cad_cte", registroId: id });
            await preencher(c.dados);
            const aviso = c.dados.ultimo_motivo ? `Rejeitado pela SEFAZ: ${c.dados.ultimo_motivo}` : ver() ? c.dados.motivo_bloqueio : "";
            $("#aviso_cte").toggleClass("d-none", !aviso).text(aviso);
            $("#btn_editar").toggleClass("d-none", !c.dados.editavel);
        }
        ajustarTipo();
        carregando = false;
        alterado = false;
        if (!ver()) impostos.agendar();
    });
}
