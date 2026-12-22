import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { buscarCliente, textoCliente } from "../../../helpers/buscas/cliente.js";
import { buscarColaborador, textoColaborador } from "../../../helpers/buscas/colaborador.js";
import { buscarVeiculo, textoVeiculo } from "../../../helpers/buscas/veiculo.js";
import { escapar, moeda } from "../../../helpers/acoes_registro.js";
import { arred, digitos, hoje, lerNumero, numeroBr } from "../form/numeros.js";
import { criarLote } from "../utils/lote.js";
import { criarNotas } from "./notas.js";
import { criarConferencia } from "./conferencia.js";

/*
 * Gerar CT-e das notas (não existe no SAX desktop): a configuração do lote, as notas de saída, a conferência e a geração.
 *   notas.js         lista das notas sem CT-e e as marcadas
 *   conferencia.js   os CT-e que serão gerados, com frete e CFOP editáveis, e a geração um por vez
 * A última configuração de cada empresa fica guardada no navegador. A transmissão, no fim, é a da Consulta CT-e (utils/lote.js).
 */
const AJUDA_FRETE = {
    PERCENTUAL_NOTA: "Sobre o total da nota, com frete e impostos.", PERCENTUAL_CARGA: "Sobre o valor dos produtos da nota.",
    POR_UNIDADE: "Multiplica pela quantidade da carga. Quilo e tonelada são convertidos. Sem quantidade nesta unidade, você digita o frete na conferência.",
    FIXO: "O mesmo valor em cada CT-e.", TOTAL: "Divide pelo valor da carga de cada CT-e.",
};
const ROTULO_VALOR = { PERCENTUAL_NOTA: "Percentual (%)", PERCENTUAL_CARGA: "Percentual (%)", POR_UNIDADE: "Valor (R$)", FIXO: "Valor por CT-e (R$)", TOTAL: "Valor total (R$)" };
const GUARDADOS = ["transacao", "serie", "cfop", "frete_tipo", "frete_valor", "frete_unidade", "frete_minimo", "servico_descricao", "pagador", "forma", "tipo_recebimento", "juntar", "unidade"];

let opcoes = null;
let empresa = null;
let notas = null;
let conferencia = null;
let transmitido = false;
const escolhas = { vendedor: null, cliente: null, motorista: null, veiculo: null };

const opcoesHtml = (lista, primeiro) => (primeiro !== undefined ? `<option value="">${escapar(primeiro)}</option>` : "") + lista.map((o) => `<option value="${escapar(o.valor)}">${escapar(o.texto)}</option>`).join("");
const chave = () => `saxweb_cte_lote:${api_url}:${$("#empresa").val()}`;
const lerSalvo = () => { try { return JSON.parse(localStorage.getItem(chave()) || "null") || {}; } catch (e) { return {}; } };
function guardar() {
    const v = Object.fromEntries(GUARDADOS.map((c) => [c, $(`#${c}`).val()]));
    try { localStorage.setItem(chave(), JSON.stringify({ ...v, vendedor: escolhas.vendedor, cliente: escolhas.cliente })); } catch (e) { /* sem armazenamento */ }
}

function definirEscolha(campo, valor) {
    escolhas[campo] = valor;
    $(`#${campo}_texto`).val(valor ? valor.texto : "").removeClass("is-invalid");
}
const mudou = () => conferencia.vencer();

// ------------------------------------------------------------------ empresa, transação, série e CFOP
const transacaoAtual = () => (empresa ? empresa.transacoes.find((t) => String(t.codigo) === $("#transacao").val()) : null);
/** Escolhe o valor só se ele existe na lista. */
const escolher = (id, valor) => { if (valor && $(`#${id} option`).toArray().some((o) => o.value === String(valor))) $(`#${id}`).val(String(valor)); };

async function empresaMudou() {
    empresa = null;
    $("#transacao, #serie, #cfop").html('<option value="">—</option>');
    const filial = $("#empresa").val();
    if (!filial) return;
    const r = await api_requisicao("GET", `/consulta_cte/cadastro/empresa/${encodeURIComponent(filial)}`);
    if (!r.ok) { avisarErroApi(r, "Não foi possível carregar a empresa"); return; }
    if ($("#empresa").val() !== filial) return;
    empresa = r.dados;
    $("#rntrc").val(empresa.rntrc).removeClass("is-invalid");
    $("#transacao").html(opcoesHtml(empresa.transacoes.map((t) => ({ valor: t.codigo, texto: `${t.codigo} - ${t.nome}` })), empresa.transacoes.length ? "Selecione" : "Nenhuma transação gera CT-e nesta empresa"));
    const s = lerSalvo();
    if (empresa.transacoes.length === 1) $("#transacao").val(String(empresa.transacoes[0].codigo));
    for (const c of GUARDADOS.filter((x) => !["serie", "cfop"].includes(x))) { if (["frete_valor", "frete_minimo", "servico_descricao"].includes(c)) { if (s[c]) $(`#${c}`).val(s[c]); } else escolher(c, s[c]); }
    if (s.vendedor) definirEscolha("vendedor", s.vendedor);
    if (s.cliente) definirEscolha("cliente", s.cliente);
    await transacaoMudou(s);
    ajustarCampos();
}

async function transacaoMudou(salvo = {}) {
    const t = transacaoAtual();
    // Série de número informado não serve para o lote: o número sai da própria série
    const series = t ? t.series.filter((s) => s.numeracao !== "3") : [];
    $("#serie").html(t ? opcoesHtml(series.map((s) => ({ valor: s.codigo, texto: s.texto })), series.length === 1 ? undefined : series.length ? "Selecione" : "Nenhuma de número automático") : '<option value="">—</option>');
    escolher("serie", salvo.serie);
    $("#grupo_forma, #grupo_tipo_recebimento").toggleClass("d-none", !!t && !t.gera_financeiro);
    if (!t) { $("#cfop").html('<option value="">—</option>'); return; }
    // Os finais que servem dentro e fora do estado
    const fora = empresa.uf === "SP" ? "PR" : "SP";
    const listas = await Promise.all([empresa.uf, fora].map((fim) => api_requisicao("GET", `/consulta_cte/cadastro/cfops?${new URLSearchParams({ filial: empresa.filial, transacao: t.codigo, inicio: empresa.uf, fim })}`, null, { silencioso: true })));
    const finais = new Map(listas.flatMap((r) => (r.ok ? r.dados : [])).map((c) => [digitos(c.codigo).slice(-3), c.descricao]));
    $("#cfop").html(opcoesHtml([...finais].map(([valor, texto]) => ({ valor, texto: `x.${valor} - ${texto}` })), finais.size === 1 ? undefined : "Escolher em cada CT-e"));
    escolher("cfop", salvo.cfop);
}

function ajustarCampos() {
    const tipo = $("#frete_tipo").val();
    $("label[for=frete_valor]").text(ROTULO_VALOR[tipo] || "Valor");
    $("#grupo_frete_unidade").toggleClass("d-none", tipo !== "POR_UNIDADE");
    $("#grupo_frete_minimo").toggleClass("d-none", ["FIXO", "TOTAL"].includes(tipo));
    $("#grupo_cliente").toggleClass("d-none", $("#pagador").val() !== "4");
    $("#ajuda_frete").text(AJUDA_FRETE[tipo] || "");
}

// ------------------------------------------------------------------ coletar, conferir e gerar
function coletar() {
    const codigo = (x) => (x ? x.codigo : 0);
    const tipo = $("#frete_tipo").val();
    return {
        filial: $("#empresa").val(), transacao: $("#transacao").val(), serie: $("#serie").val(), rntrc: digitos($("#rntrc").val()),
        data_emissao: $("#data_emissao").val(), data_saida: $("#data_saida").val(), data_previsao: $("#data_previsao").val(), vendedor: codigo(escolhas.vendedor), cfop: $("#cfop").val(),
        frete: { tipo, valor: lerNumero($("#frete_valor").val()), unidade: tipo === "POR_UNIDADE" ? $("#frete_unidade").val() : "", minimo: ["FIXO", "TOTAL"].includes(tipo) ? 0 : lerNumero($("#frete_minimo").val()) },
        servico: { descricao: $("#servico_descricao").val().trim() }, tomador: { papel: $("#pagador").val(), cliente: $("#pagador").val() === "4" ? codigo(escolhas.cliente) : 0 },
        recebimento: { forma: $("#forma").val(), tipo: $("#tipo_recebimento").val() }, juntar: $("#juntar").val() === "S", unidade: $("#unidade").val(),
        motorista: codigo(escolhas.motorista), veiculo: codigo(escolhas.veiculo), observacoes: $("#observacoes").val().trim(),
    };
}

function validar(config) {
    const pendencias = [];
    $("#form-lote .is-invalid").removeClass("is-invalid");
    const exigir = (seletor, texto, ok = !!String($(seletor).val() ?? "").trim()) => { if (!ok) { $(seletor).addClass("is-invalid"); pendencias.push(texto); } };
    exigir("#empresa", "Empresa");
    exigir("#transacao", "Transação");
    exigir("#serie", "Série");
    exigir("#rntrc", "RNTRC com 8 dígitos", config.rntrc.length === 8);
    exigir("#data_emissao", "Data de emissão");
    exigir("#data_saida", "Data de saída");
    if (config.data_previsao) exigir("#data_previsao", "Previsão de entrega a partir da emissão", config.data_previsao >= config.data_emissao);
    exigir("#vendedor_texto", "Vendedor");
    exigir("#frete_valor", $("label[for=frete_valor]").text(), config.frete.valor > 0);
    if (config.frete.tipo === "POR_UNIDADE") exigir("#frete_unidade", "Unidade em que o frete é cobrado");
    if ($("#frete_minimo").val().trim() && config.frete.minimo !== 0) exigir("#frete_minimo", "Frete mínimo", config.frete.minimo > 0);
    if (config.tomador.papel === "4") exigir("#cliente_texto", "Cliente que paga o frete");
    if (!notas.marcadas().length) pendencias.push("Ao menos uma nota marcada");
    if (!pendencias.length) return true;
    Swal.fire({ icon: "warning", title: "Antes de conferir", html: `Preencha:<ul class="text-left mb-0 mt-2">${pendencias.map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>`, didClose: () => $("#form-lote .is-invalid").first().trigger("focus") });
    return false;
}

async function conferir() {
    const config = coletar();
    if (!validar(config)) return;
    const r = await api_requisicao("POST", "/consulta_cte/cadastro/lote/conferir", { config, notas: notas.marcadas() });
    if (!r.ok) { avisarErroApi(r, "Conferir o lote"); return; }
    guardar();
    transmitido = false;
    conferencia.mostrar(r.dados, config);
    $("#card_conferencia")[0].scrollIntoView({ behavior: "smooth", block: "start" });
}

async function gerar() {
    const lista = conferencia.prontos();
    const total = arred(lista.reduce((s, x) => s + x.frete, 0));
    const t = transacaoAtual();
    const ok = await Swal.fire({
        icon: "question", title: "Gerar CT-e", html: `Gerar <b>${lista.length} CT-e</b> com frete total de <b>${moeda(total)}</b>?${t && t.gera_financeiro ? "<br>Os recebimentos do frete são criados junto." : ""}<br><span class="small text-muted">Eles ficam pendentes até você transmitir.</span>`,
        showCancelButton: true, confirmButtonText: "Gerar", cancelButtonText: "Voltar",
    });
    if (!ok.isConfirmed) return;
    $("#campos_lote").prop("disabled", true);
    const geracao = conferencia.gerar();
    botoes();
    const gerados = await geracao;
    $("#campos_lote").prop("disabled", false);
    notas.desmarcar(gerados.flatMap((x) => x.notas.map((n) => n.codigo)));
    botoes();
    notas.carregar();
}

function botoes() {
    const rodando = conferencia.rodando();
    const prontos = conferencia.prontos().length;
    const gerados = conferencia.gerados().length;
    $("#btn_voltar").toggleClass("disabled", rodando);
    $("#btn_parar").toggleClass("d-none", !rodando);
    if (!rodando) $("#btn_parar").prop("disabled", false).html('<i class="fas fa-stop mr-1"></i> Parar');
    $("#btn_conferir").toggleClass("d-none", rodando).toggleClass("btn-primary", !prontos && !gerados).toggleClass("btn-outline-secondary", !!(prontos || gerados)).find("span").text(conferencia.temItens() ? "Conferir de novo" : "Conferir");
    $("#btn_gerar").toggleClass("d-none", rodando || !prontos).find("span").text(`Gerar ${prontos} CT-e`);
    $("#btn_transmitir").toggleClass("d-none", rodando || !gerados || transmitido).toggleClass("btn-primary", !prontos).toggleClass("btn-outline-primary", !!prontos).find("span").text(`Transmitir ${gerados} CT-e`);
}

// ------------------------------------------------------------------ início
function ligarBuscas() {
    const buscas = {
        vendedor: [buscarColaborador, textoColaborador, "Vendedor", { ativo: "S" }], cliente: [buscarCliente, textoCliente, "Cliente que paga o frete", { ativo: "S" }],
        motorista: [buscarColaborador, textoColaborador, "Motorista", { ativo: "S" }], veiculo: [buscarVeiculo, textoVeiculo, "Veículo", {}],
    };
    for (const [campo, [buscar, texto, titulo, params]] of Object.entries(buscas)) {
        const limpar = () => { definirEscolha(campo, null); mudou(); };
        $(`#btn_${campo}`).on("click", () => buscar({ titulo, params, temValor: () => !!escolhas[campo], aoLimpar: limpar, aoSelecionar: (r) => { definirEscolha(campo, { codigo: r.codigo, texto: texto(r) }); mudou(); } }));
        $(`#btn_${campo}_limpar`).on("click", limpar);
    }
}

function montar(lote) {
    const unidades = opcoes.unidades;
    $("#empresa").html(opcoesHtml(opcoes.empresas.map((e) => ({ valor: e.filial, texto: e.texto })), opcoes.empresas.length > 1 ? "Selecione" : undefined));
    $("#nota_empresa").html(opcoesHtml(opcoes.empresas.map((e) => ({ valor: e.filial, texto: e.texto })), "Todas"));
    $("#frete_tipo").html(opcoesHtml(lote.fretes)).val("PERCENTUAL_CARGA");
    $("#frete_unidade").html(opcoesHtml(unidades)).val("TON");
    $("#pagador").html(opcoesHtml([...lote.pagadores].sort((a, b) => (a.valor === "" ? -1 : b.valor === "" ? 1 : 0)))).val("");
    $("#unidade").html(opcoesHtml(unidades, "Não gerar o CT-e"));
    $("#forma").html(opcoesHtml(opcoes.formas_pagamento.map((f) => ({ valor: f.codigo, texto: f.nome })), "A do cadastro de quem paga"));
    $("#tipo_recebimento").html(opcoesHtml(opcoes.tipos_recebimento.map((x) => ({ valor: x.codigo, texto: x.nome })), "O do cadastro de quem paga"));
    $("#data_emissao, #data_saida, #nota_ate").val(hoje());
    const ontem = new Date(`${hoje()}T12:00:00`);
    ontem.setDate(ontem.getDate() - 1);
    $("#nota_de").val(ontem.toLocaleDateString("sv-SE"));
    if (opcoes.vendedor_padrao) definirEscolha("vendedor", { codigo: opcoes.vendedor_padrao.codigo, texto: textoColaborador(opcoes.vendedor_padrao) });
    ajustarCampos();
}

async function iniciar() {
    const [r, l] = await Promise.all([api_requisicao("GET", "/consulta_cte/cadastro/opcoes"), api_requisicao("GET", "/consulta_cte/cadastro/lote/opcoes")]);
    if (!r.ok || !l.ok) { avisarErroApi(r.ok ? l : r, "Não foi possível abrir a tela"); return; }
    opcoes = r.dados;
    conferencia = criarConferencia({ aoMudar: botoes });
    notas = criarNotas({ limite: l.dados.limite, aoMudar: mudou });
    montar(l.dados);
    ligarBuscas();
    const transmissao = criarLote({ marcados: () => conferencia.gerados().map((x) => x.feito.codigo), aoTerminar: () => { transmitido = true; botoes(); } });

    $("#empresa").on("change", async () => { mudou(); await empresaMudou(); });
    $("#transacao").on("change", () => transacaoMudou());
    $("#frete_tipo").on("change", () => $("#frete_valor").val(""));
    $("#frete_tipo, #pagador").on("change", ajustarCampos);
    $("#frete_valor, #frete_minimo").on("blur", function () { const v = lerNumero(this.value); if (this.value.trim() && Number.isFinite(v)) this.value = numeroBr(v, 2, 4); });
    // Os filtros e a marcação das notas não são configuração: a marcação avisa por aoMudar
    $("#campos_lote").on("input change", "input, select, textarea", function () { $(this).removeClass("is-invalid"); if (!$(this).closest("#card_notas").length) mudou(); });
    $("#btn_conferir").on("click", conferir);
    $("#btn_gerar").on("click", gerar);
    $("#btn_parar").on("click", function () { conferencia.parar(); $(this).prop("disabled", true).text("Parando…"); });
    $("#btn_transmitir").on("click", () => transmissao.abrir("transmitir"));
    if (opcoes.empresas.length === 1) await empresaMudou();
    botoes();
    await notas.carregar();
}

iniciar();
