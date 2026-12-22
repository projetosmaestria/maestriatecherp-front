import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { configBuscaCentroCusto, configBuscaPlanoFinanceiro, textoCentroCusto, textoPlanoFinanceiro } from "../../../helpers/buscas/financeiro.js";
import { datasDasParcelas } from "../../../helpers/parcelas.js";
import { escapar } from "../../../helpers/acoes_registro.js";
import { motivoFechado } from "../utils/listagem.js";
import { configurarAcoes } from "../utils/acoes.js";
import { carregarPrevia, ligarPrevia } from "./previa.js";

/*
 * Ordem de chamada de capital do Shopping (criar, editar e visualizar; desktop: u_cadastroOrdensChamadaCapital.pas). O tipo
 * de recebimento e o plano sugeridos vêm dos parâmetros da empresa. A tela mostra a soma dos coeficientes dos boxes ativos,
 * que precisa ser 1 para gerar a prévia. Na visualização, a prévia por proprietário e as ações (previa.js).
 * ?copiar=<código> abre preenchida com os dados de outra ordem, um mês à frente. A API confere tudo de novo (422 com a lista
 * dos problemas, 409 quando já há ordem da mesma empresa e vencimento).
 */

let modo = "create";
let alterado = false;
let registro = null;
let opcoes = { tipos_recebimento: [] };
let pedidoOpcoes = 0;

const urlBase = () => window.base_url || "";
const leitura = () => modo === "view";
const marcarAlterado = () => { if (!leitura()) alterado = true; };
const hoje = () => new Date().toLocaleDateString("sv-SE");
const lerNumero = (v) => Number(String(v || "").replace(",", "."));
const dataValida = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || "");
const mesSeguinte = (d) => (dataValida(d) ? datasDasParcelas(d, 2, Number(d.slice(8, 10)))[1] : "");

// ---------------------------------------------------------------- parâmetros, tipo de recebimento, plano e centro

/** Soma dos coeficientes e serviço dos parâmetros: o que impede a ordem ou a prévia aparece antes de preencher. */
function desenharSituacao() {
    const $s = $("#situacao_cadastro");
    if (opcoes.soma_coeficientes === undefined || (registro && registro.situacao === "F")) { $s.addClass("d-none"); return; }
    const soma = opcoes.soma_coeficientes.toLocaleString("pt-BR", { maximumFractionDigits: 7 });
    const problemas = [];
    if (opcoes.servico_definido !== "S") problemas.push("Falta o serviço da chamada de capital em Parâmetros do sistema &gt; Shopping. Sem ele a ordem não é gravada.");
    if (opcoes.soma_coeficientes !== 1) problemas.push(`Os coeficientes de chamada de capital dos boxes ativos somam <b>${soma}</b>, e precisam somar 1 para gerar a prévia. Acerte em Shopping &gt; Boxes.`);
    $s.removeClass("d-none alert-danger alert-light border").addClass(problemas.length ? "alert-danger" : "alert-light border")
        .html(problemas.length ? problemas.map((p) => `<div><i class="fas fa-exclamation-triangle mr-1"></i> ${p}</div>`).join("")
            : `<i class="fas fa-check text-success mr-1"></i> ${opcoes.boxes} ${opcoes.boxes === 1 ? "box ativo participa" : "boxes ativos participam"}. Os coeficientes somam ${soma}.`);
}

function preencherPlano(codigo, nome) {
    $("#plano_financeiro").val(codigo || "");
    $("#plano_texto").val(codigo ? textoPlanoFinanceiro({ codigo, nome }) : "").removeClass("is-invalid");
}

function preencherCentro(codigo, nome) {
    $("#centro_custo").val(codigo || "");
    $("#centro_texto").val(codigo ? textoCentroCusto({ codigo, nome }) : "");
}

/** Tipos da empresa; `escolhido` continua na lista mesmo que esteja inativo (a API avisa ao salvar). */
function desenharTipos(escolhido = "", nomeEscolhido = "") {
    const lista = opcoes.tipos_recebimento;
    const $t = $("#tipo_recebimento").empty();
    $t.append(new Option(!$("#filial").val() ? "Escolha a empresa primeiro" : lista.length ? "Escolha o tipo de recebimento" : "Nenhum tipo ativo nesta empresa", ""));
    lista.forEach((t) => $t.append(new Option(t.nome, t.codigo)));
    if (escolhido && !lista.some((t) => String(t.codigo) === String(escolhido))) $t.append(new Option(nomeEscolhido || `Tipo ${escolhido}`, escolhido));
    if (escolhido) $t.val(String(escolhido));
}

/** Sugestões da empresa: só entram no campo vazio, o que o usuário escolheu não é trocado. */
function sugerir(tipoAtual = "", nomeAtual = "") {
    const existe = opcoes.tipos_recebimento.some((t) => String(t.codigo) === String(tipoAtual));
    desenharTipos(existe ? tipoAtual : opcoes.tipo_recebimento || "", nomeAtual);
    if (opcoes.plano_financeiro && !$("#plano_financeiro").val()) preencherPlano(opcoes.plano_financeiro, opcoes.plano_nome);
}

async function lerOpcoes(filial = "") {
    const pedido = ++pedidoOpcoes;
    const r = await api_requisicao("GET", `/shp_chamada_capital/opcoes${filial ? `?filial=${encodeURIComponent(filial)}` : ""}`);
    // Resposta de uma empresa que já foi trocada
    if (pedido !== pedidoOpcoes) return null;
    if (!r.ok) { await avisarErroApi(r, "Não foi possível carregar as opções da empresa"); return null; }
    opcoes = r.dados;
    return r.dados;
}

async function trocarEmpresa() {
    const tipo = $("#tipo_recebimento").val();
    opcoes = { ...opcoes, tipos_recebimento: [] };
    desenharTipos();
    if (!$("#filial").val() || !(await lerOpcoes($("#filial").val()))) return;
    sugerir(tipo);
    desenharSituacao();
}

function escolherPlano() {
    abrirBusca({
        ...configBuscaPlanoFinanceiro({ params: { tipo: "O" } }),
        temValor: () => !!$("#plano_financeiro").val(),
        aoSelecionar: (r) => { preencherPlano(r.codigo, r.nome); marcarAlterado(); },
        aoLimpar: () => { preencherPlano(""); marcarAlterado(); },
    });
}

function escolherCentro() {
    abrirBusca({
        ...configBuscaCentroCusto(),
        temValor: () => !!$("#centro_custo").val(),
        aoSelecionar: (r) => { preencherCentro(r.codigo, r.nome); marcarAlterado(); },
        aoLimpar: () => { preencherCentro(""); marcarAlterado(); },
    });
}

// ---------------------------------------------------------------- carregar

function preencher(r) {
    if (!$("#filial option").filter((_, o) => o.value === String(r.filial)).length) $("#filial").append(new Option(`${r.filial} - ${r.empresa_nome}`, r.filial));
    $("#filial").val(String(r.filial));
    $("#valor").val(r.valor.toFixed(2));
    $("#descricao").val(r.descricao);
    $("#data_fatur").val(r.data_fatur || "");
    $("#vencimento").val(r.vencimento || "");
    desenharTipos(r.tipo_recebimento || "", r.tipo_recebimento_nome);
    preencherPlano(r.plano_financeiro, r.plano_nome);
    preencherCentro(r.centro_custo, r.centro_custo_nome);
    $("#observacao").val(r.observacao);
    desenharSituacao();
}

/** Um mês à frente, inclusive o mm/aaaa da descrição. */
function preencherCopia(r) {
    const descricao = r.descricao.replace(/\b(0[1-9]|1[0-2])\/(\d{4})\b/g, (_, m, a) => (m === "12" ? `01/${Number(a) + 1}` : `${String(Number(m) + 1).padStart(2, "0")}/${a}`));
    preencher({ ...r, descricao, data_fatur: mesSeguinte(r.data_fatur), vencimento: mesSeguinte(r.vencimento) });
    $("#avisos_ordem").removeClass("d-none").html(`<i class="fas fa-copy mr-1"></i> Dados copiados da ordem ${escapar(r.numero)}, um mês à frente. Confira o valor e as datas antes de salvar.`);
}

async function ler(id) {
    const r = await api_requisicao("GET", `/shp_chamada_capital/${encodeURIComponent(id)}`);
    if (r.ok) return r.dados;
    await avisarErroApi(r, "Não foi possível carregar a ordem");
    return null;
}

/** Editar só vale para a ordem não definitiva. */
function atualizarEditar(r) {
    const $b = $("#btn_editar");
    if ($b.is("[data-sem-permissao]")) return;
    const motivo = motivoFechado(r);
    if (motivo) $b.attr({ href: "#", "data-indisponivel": motivo });
    else $b.attr("href", `${urlBase()}/realty/shopping_capital_calls/edit/${encodeURIComponent($("#id").val())}`).removeAttr("data-indisponivel");
}

// ---------------------------------------------------------------- salvar

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const pendentes = [];
    const falta = (campo, texto) => pendentes.push({ campo, texto });
    if (!$("#filial").val()) falta("#filial", "Empresa");
    if (!(lerNumero($("#valor").val()) > 0)) falta("#valor", "Valor da ordem (maior que zero)");
    const [data, vencimento] = [$("#data_fatur").val(), $("#vencimento").val()];
    if (!dataValida(data)) falta("#data_fatur", "Data do faturamento");
    if (!dataValida(vencimento)) falta("#vencimento", "Vencimento");
    else if (dataValida(data) && vencimento < data) falta("#vencimento", "O vencimento não pode ser antes da data do faturamento");
    if (!$("#tipo_recebimento").val()) falta("#tipo_recebimento", "Tipo de recebimento");
    if (!$("#plano_financeiro").val()) falta("#plano_texto", "Plano financeiro");
    if (!pendentes.length) return true;
    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0" style="max-height:260px;overflow:auto">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].campo).trigger("focus"));
    return false;
}

const dadosDaTela = () => ({
    filial: Number($("#filial").val()), valor: lerNumero($("#valor").val()), descricao: $("#descricao").val().trim(),
    data_fatur: $("#data_fatur").val(), vencimento: $("#vencimento").val(), tipo_recebimento: Number($("#tipo_recebimento").val()),
    observacao: $("#observacao").val().trim(),
    // Códigos como vieram da busca (com COD_HASHED não são números); a API decodifica
    plano_financeiro: $("#plano_financeiro").val(), centro_custo: $("#centro_custo").val(),
});

async function salvar() {
    if (!validar()) return;
    if (modo === "edit" && registro.situacao === "P" && alterado) {
        const segue = await Swal.fire({
            icon: "question", title: "Salvar e apagar a prévia?", text: "A prévia desta ordem deixa de valer com a alteração e precisa ser gerada de novo.",
            showCancelButton: true, confirmButtonText: "Salvar", cancelButtonText: "Voltar",
        });
        if (!segue.isConfirmed) return;
    }
    const dados = dadosDaTela();
    const enviar = (extra = {}) => (modo === "edit"
        ? api_requisicao("PUT", `/shp_chamada_capital/${encodeURIComponent($("#id").val())}`, { ...dados, ...extra })
        : api_requisicao("POST", "/shp_chamada_capital/", { ...dados, ...extra }));
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const restaurarBotao = () => $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    let resultado = await enviar();
    if (!resultado.ok && resultado.status === 409 && resultado.dados && resultado.dados.confirmar) {
        const segue = await Swal.fire({
            icon: "warning", title: "Ordem repetida?", text: resultado.mensagem,
            showCancelButton: true, confirmButtonText: "Gravar assim mesmo", cancelButtonText: "Voltar",
        });
        if (!segue.isConfirmed) { restaurarBotao(); return; }
        resultado = await enviar({ confirmar: "S" });
    }
    if (!resultado.ok) {
        restaurarBotao();
        avisarErroApi(resultado, "Não foi possível salvar a ordem");
        return;
    }
    alterado = false;
    const d = resultado.dados;
    toastr["success"](modo === "edit" ? `Ordem ${d.numero} atualizada.` : `Ordem ${d.numero} criada. Gere a prévia para conferir.`, "Sucesso");
    // A próxima etapa é a prévia, na tela da ordem
    setTimeout(() => { location.href = `${urlBase()}/realty/shopping_capital_calls/view/${encodeURIComponent(d.codigo)}`; }, 600);
}

// ---------------------------------------------------------------- início

async function iniciarInclusao() {
    const copiar = $("#copiar").val();
    const origem = copiar ? await ler(copiar) : null;
    const dados = await lerOpcoes(origem ? origem.filial : "");
    (dados ? dados.empresas : []).forEach((e) => $("#filial").append(new Option(`${e.filial} - ${e.nome}`, e.filial)));
    if (origem) { preencherCopia(origem); return; }
    if (dados && dados.filial) $("#filial").val(String(dados.filial));
    $("#data_fatur").val(hoje());
    sugerir();
    desenharSituacao();
}

export function iniciarFormulario(modoTela) {
    modo = modoTela;
    $(async function () {
        const voltar = () => { location.href = `${urlBase()}/realty/shopping_capital_calls`; };
        if (modo === "create") await iniciarInclusao();
        else {
            const id = $("#id").val();
            registro = await ler(id);
            if (!registro) { voltar(); return; }
            if (modo === "edit" && motivoFechado(registro)) {
                await Swal.fire({ icon: "info", title: "Ordem não pode ser alterada", text: motivoFechado(registro) });
                location.href = `${urlBase()}/realty/shopping_capital_calls/view/${encodeURIComponent(id)}`;
                return;
            }
            const dados = await lerOpcoes(registro.filial);
            (dados ? dados.empresas : []).forEach((e) => $("#filial").append(new Option(`${e.filial} - ${e.nome}`, e.filial)));
            $(".tela-cabecalho h1 small").text(`nº ${registro.numero}`);
            preencher(registro);
            iniciarHistorico({ tabela: "shp_ordens_chamadacap", registroId: registro.numero });
            if (leitura()) {
                atualizarEditar(registro);
                ligarPrevia();
                configurarAcoes({ depoisDeMudar: async () => { const o = await carregarPrevia(id); if (o) atualizarEditar(o); } });
                await carregarPrevia(id);
                return;
            }
        }

        $("#filial").on("change", trocarEmpresa);
        $("#btn_buscar_plano, #plano_texto").on("click", escolherPlano);
        $("#btn_buscar_centro, #centro_texto").on("click", escolherCentro);
        $("#form-ordem").on("input change", marcarAlterado);
        $("#form-ordem").on("input change", ".is-invalid", function () { $(this).removeClass("is-invalid"); });
        $("#btn_salvar").on("click", salvar);
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        $("#valor").trigger("focus");
    });
}
