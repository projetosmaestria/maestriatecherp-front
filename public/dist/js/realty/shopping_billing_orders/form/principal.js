import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { configBuscaPlanoFinanceiro, textoPlanoFinanceiro } from "../../../helpers/buscas/financeiro.js";
import { datasDasParcelas } from "../../../helpers/parcelas.js";
import { escapar } from "../../../helpers/acoes_registro.js";
import { motivoFechado } from "../utils/listagem.js";
import { configurarAcoes } from "../utils/acoes.js";
import { carregarPrevia, ligarPrevia } from "./previa.js";

/*
 * Ordem de faturamento do Shopping (criar, editar e visualizar; desktop: u_cadastroOrdensFaturCondominio.pas). A
 * transação, a série e o plano sugerido vêm da empresa escolhida. Na visualização, a prévia por box e as ações (previa.js).
 * ?copiar=<código> abre preenchida com os dados de outra ordem, um mês à frente. A API confere tudo de novo (422 com a lista
 * dos problemas, 409 quando já há ordem da mesma empresa, tipo e vencimento).
 */

let modo = "create";
let alterado = false;
let registro = null;
let opcoes = { transacoes: [], servicos: null };
let pedidoOpcoes = 0;

const urlBase = () => window.base_url || "";
const leitura = () => modo === "view";
const marcarAlterado = () => { if (!leitura()) alterado = true; };
const hoje = () => new Date().toLocaleDateString("sv-SE");
const lerNumero = (v) => Number(String(v || "").replace(",", "."));
const dataValida = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || "");
const mesSeguinte = (d) => (dataValida(d) ? datasDasParcelas(d, 2, Number(d.slice(8, 10)))[1] : "");

// ---------------------------------------------------------------- transação, série e plano

const transacaoAtual = () => opcoes.transacoes.find((t) => String(t.codigo) === $("#transacao").val());

function ajudaServico() {
    const tipo = $("#servico").val();
    const s = opcoes.servicos && opcoes.servicos[tipo];
    $("#ajuda_servico").toggleClass("text-danger", !!(s && !s.codigo)).text(!s ? "" : s.codigo ? `Serviço da nota: ${s.nome}` : `Falta o serviço ${tipo === "C" ? "do condomínio" : "da publicidade"} em Parâmetros do sistema > Shopping.`);
}

function preencherPlano(codigo, nome) {
    $("#plano_financeiro").val(codigo || "");
    $("#plano_texto").val(codigo ? textoPlanoFinanceiro({ codigo, nome }) : "").removeClass("is-invalid");
}

/** Séries da transação; `escolhida` continua na lista mesmo que não seja mais dela (a API avisa ao salvar). */
function desenharSeries(escolhida = "", nomeEscolhida = "") {
    const t = transacaoAtual();
    const series = t ? t.series : [];
    const $s = $("#serie").empty();
    if (series.length !== 1) $s.append(new Option(series.length ? "Escolha a série" : "—", ""));
    series.forEach((s) => $s.append(new Option(s.nome, s.codigo)));
    if (escolhida && !series.some((s) => String(s.codigo) === String(escolhida))) $s.append(new Option(nomeEscolhida || `Série ${escolhida}`, escolhida));
    if (escolhida) $s.val(String(escolhida));
    $("#ajuda_transacao").toggleClass("text-danger", !!t && (!series.length || t.gera_financeiro !== "S"))
        .text(t && !series.length ? "Esta transação não tem série de numeração automática." : t && t.gera_financeiro !== "S" ? "Esta transação não gera financeiro: as notas sairão sem título." : "");
}

function desenharTransacoes(escolhida = "", nomeEscolhida = "") {
    const $t = $("#transacao").empty();
    const lista = opcoes.transacoes;
    $t.append(new Option(!$("#filial").val() ? "Escolha a empresa primeiro" : lista.length ? "Escolha a transação" : "Nenhuma venda de serviço ativa nesta empresa", ""));
    lista.forEach((t) => $t.append(new Option(`${t.codigo} - ${t.nome}`, t.codigo)));
    if (escolhida && !lista.some((t) => String(t.codigo) === String(escolhida))) $t.append(new Option(`${escolhida} - ${nomeEscolhida}`, escolhida));
    if (escolhida) $t.val(String(escolhida));
    else if (lista.length === 1) $t.val(String(lista[0].codigo));
}

/** O plano da transação só entra no campo vazio: o que o usuário escolheu não é trocado. */
function sugerirPlano() {
    const t = transacaoAtual();
    if (t && t.plano_financeiro && !$("#plano_financeiro").val()) preencherPlano(t.plano_financeiro, t.plano_nome);
}

async function lerOpcoes(filial = "") {
    const pedido = ++pedidoOpcoes;
    const r = await api_requisicao("GET", `/shp_ordem_fatur/opcoes${filial ? `?filial=${encodeURIComponent(filial)}` : ""}`);
    // Resposta de uma empresa que já foi trocada
    if (pedido !== pedidoOpcoes) return null;
    if (!r.ok) { await avisarErroApi(r, "Não foi possível carregar as opções da empresa"); return null; }
    opcoes = r.dados;
    return r.dados;
}

async function trocarEmpresa() {
    opcoes = { transacoes: [], servicos: opcoes.servicos };
    desenharTransacoes();
    desenharSeries();
    if (!$("#filial").val() || !(await lerOpcoes($("#filial").val()))) return;
    desenharTransacoes();
    desenharSeries();
    sugerirPlano();
    ajudaServico();
}

function escolherPlano() {
    abrirBusca({
        ...configBuscaPlanoFinanceiro({ params: { tipo: "O" } }),
        temValor: () => !!$("#plano_financeiro").val(),
        aoSelecionar: (r) => { preencherPlano(r.codigo, r.nome); marcarAlterado(); },
        aoLimpar: () => { preencherPlano(""); marcarAlterado(); },
    });
}

// ---------------------------------------------------------------- carregar

function preencher(r) {
    if (!$("#filial option").filter((_, o) => o.value === String(r.filial)).length) $("#filial").append(new Option(`${r.filial} - ${r.empresa_nome}`, r.filial));
    $("#filial").val(String(r.filial));
    $("#servico").val(r.servico);
    $("#valor").val(r.valor.toFixed(2));
    $("#descricao").val(r.descricao);
    $("#data_fatur").val(r.data_fatur || "");
    $("#vencimento").val(r.vencimento || "");
    desenharTransacoes(r.transacao || "", r.transacao_nome);
    desenharSeries(r.serie || "", r.serie_nome);
    preencherPlano(r.plano_financeiro, r.plano_nome);
    ajudaServico();
}

/** Um mês à frente, inclusive o mm/aaaa da descrição. */
function preencherCopia(r) {
    const descricao = r.descricao.replace(/\b(0[1-9]|1[0-2])\/(\d{4})\b/g, (_, m, a) => (m === "12" ? `01/${Number(a) + 1}` : `${String(Number(m) + 1).padStart(2, "0")}/${a}`));
    preencher({ ...r, descricao, data_fatur: mesSeguinte(r.data_fatur), vencimento: mesSeguinte(r.vencimento) });
    $("#avisos_ordem").removeClass("d-none").html(`<i class="fas fa-copy mr-1"></i> Dados copiados da ordem ${escapar(r.numero)}, um mês à frente. Confira o valor e as datas antes de salvar.`);
}

async function ler(id) {
    const r = await api_requisicao("GET", `/shp_ordem_fatur/${encodeURIComponent(id)}`);
    if (r.ok) return r.dados;
    await avisarErroApi(r, "Não foi possível carregar a ordem");
    return null;
}

/** Editar só vale para a ordem não faturada. */
function atualizarEditar(r) {
    const $b = $("#btn_editar");
    if ($b.is("[data-sem-permissao]")) return;
    const motivo = motivoFechado(r);
    if (motivo) $b.attr({ href: "#", "data-indisponivel": motivo });
    else $b.attr("href", `${urlBase()}/realty/shopping_billing_orders/edit/${encodeURIComponent($("#id").val())}`).removeAttr("data-indisponivel");
}

// ---------------------------------------------------------------- salvar

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const pendentes = [];
    const falta = (campo, texto) => pendentes.push({ campo, texto });
    if (!$("#filial").val()) falta("#filial", "Empresa");
    if (!$("#servico").val()) falta("#servico", "Tipo");
    if (!(lerNumero($("#valor").val()) > 0)) falta("#valor", "Valor da ordem (maior que zero)");
    const [data, vencimento] = [$("#data_fatur").val(), $("#vencimento").val()];
    if (!dataValida(data)) falta("#data_fatur", "Data do faturamento");
    if (!dataValida(vencimento)) falta("#vencimento", "Vencimento");
    else if (dataValida(data) && vencimento < data) falta("#vencimento", "O vencimento não pode ser antes da data do faturamento");
    if (!$("#transacao").val()) falta("#transacao", "Transação");
    if (!$("#serie").val()) falta("#serie", "Série");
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
    filial: Number($("#filial").val()), servico: $("#servico").val(), valor: lerNumero($("#valor").val()), descricao: $("#descricao").val().trim(),
    data_fatur: $("#data_fatur").val(), vencimento: $("#vencimento").val(), transacao: Number($("#transacao").val()), serie: Number($("#serie").val()),
    // Código como veio da busca (com COD_HASHED ele não é um número); a API decodifica
    plano_financeiro: $("#plano_financeiro").val(),
});

async function salvar() {
    if (!validar()) return;
    if (modo === "edit" && registro.situacao === "P" && alterado) {
        const segue = await Swal.fire({
            icon: "question", title: "Salvar e apagar a prévia?", text: "A prévia desta ordem deixa de valer com a alteração e precisa ser gerada de novo. Os extras dela voltam a ficar em aberto.",
            showCancelButton: true, confirmButtonText: "Salvar", cancelButtonText: "Voltar",
        });
        if (!segue.isConfirmed) return;
    }
    const dados = dadosDaTela();
    const enviar = (extra = {}) => (modo === "edit"
        ? api_requisicao("PUT", `/shp_ordem_fatur/${encodeURIComponent($("#id").val())}`, { ...dados, ...extra })
        : api_requisicao("POST", "/shp_ordem_fatur/", { ...dados, ...extra }));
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
    setTimeout(() => { location.href = `${urlBase()}/realty/shopping_billing_orders/view/${encodeURIComponent(d.codigo)}`; }, 600);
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
    desenharTransacoes();
    desenharSeries();
    sugerirPlano();
}

export function iniciarFormulario(modoTela) {
    modo = modoTela;
    $(async function () {
        const voltar = () => { location.href = `${urlBase()}/realty/shopping_billing_orders`; };
        if (modo === "create") await iniciarInclusao();
        else {
            const id = $("#id").val();
            registro = await ler(id);
            if (!registro) { voltar(); return; }
            if (modo === "edit" && motivoFechado(registro)) {
                await Swal.fire({ icon: "info", title: "Ordem não pode ser alterada", text: motivoFechado(registro) });
                location.href = `${urlBase()}/realty/shopping_billing_orders/view/${encodeURIComponent(id)}`;
                return;
            }
            const dados = await lerOpcoes(registro.filial);
            (dados ? dados.empresas : []).forEach((e) => $("#filial").append(new Option(`${e.filial} - ${e.nome}`, e.filial)));
            $(".tela-cabecalho h1 small").text(`nº ${registro.numero}`);
            preencher(registro);
            iniciarHistorico({ tabela: "shp_ordens_fatur", registroId: registro.numero });
            if (leitura()) {
                atualizarEditar(registro);
                ligarPrevia();
                configurarAcoes({ depoisDeMudar: async () => { const o = await carregarPrevia(id); if (o) atualizarEditar(o); } });
                await carregarPrevia(id);
                return;
            }
        }

        $("#filial").on("change", trocarEmpresa);
        $("#servico").on("change", ajudaServico);
        $("#transacao").on("change", () => { desenharSeries(); sugerirPlano(); });
        $("#btn_buscar_plano, #plano_texto").on("click", escolherPlano);
        $("#form-ordem").on("input change", marcarAlterado);
        $("#form-ordem").on("input change", ".is-invalid", function () { $(this).removeClass("is-invalid"); });
        $("#btn_salvar").on("click", salvar);
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        $(modo === "create" ? "#servico" : "#valor").trigger("focus");
    });
}
