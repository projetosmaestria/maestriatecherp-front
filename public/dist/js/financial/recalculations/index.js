import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { buscarCliente, nomeCliente } from "../../helpers/buscas/cliente.js";
import { buscarFornecedor, nomeFornecedor } from "../../helpers/buscas/fornecedor.js";

/*
 * Financeiro > Utilitários > Recalcular crédito dos clientes / crédito de fornecedores / saldo das contas (RecalcCredito.pas
 * e Recalcular_Saldos do desktop). A tela confere primeiro: lista só os registros com o saldo gravado diferente da soma dos
 * lançamentos; o usuário recalcula os marcados ou todos. A API (/recalculo/:tipo) confere de novo, grava pelo serviço único
 * de baixa e registra cada alteração no log de auditoria.
 */

const $tela = $("#tela_recalculo");
const TIPO = String($tela.data("tipo"));
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const numero = (v) => (Number(v) || 0).toLocaleString("pt-BR");
const diferenca = (v) => (Math.abs(Number(v) || 0) < 0.005 ? '<span class="text-muted">—</span>' : `<span class="${v > 0 ? "text-danger" : "text-primary"} font-weight-bold">${v > 0 ? "+" : ""}${moeda(v)}</span>`);

const TEXTOS = {
    clientes: {
        explicacao: "Saldo de crédito gravado no cadastro do cliente comparado com a soma dos lançamentos (créditos − débitos). O crédito liberado não pode ficar acima do saldo. Diferença positiva: o cadastro tem mais crédito do que os lançamentos justificam.",
        nome: "cliente(s)", vazio: "todos os saldos de crédito dos clientes conferem com os lançamentos",
    },
    fornecedores: {
        explicacao: "Saldo de crédito gravado no cadastro do fornecedor comparado com a soma dos lançamentos (créditos − débitos). Diferença positiva: o cadastro tem mais crédito do que os lançamentos justificam.",
        nome: "fornecedor(es)", vazio: "todos os saldos de crédito dos fornecedores conferem com os lançamentos",
    },
    contas: {
        explicacao: "Saldo do sistema (todos os lançamentos da conta) e saldo conciliado (só os lançamentos conciliados) gravados em cada conta movimento, comparados com a soma dos lançamentos. Aparecem só as contas das empresas liberadas para você.",
        nome: "conta(s)", vazio: "todos os saldos das contas conferem com os lançamentos",
    },
}[TIPO];

let linhas = [];
let conferidos = 0;
const marcados = new Set();

function cabecalho() {
    const chk = '<th class="text-center" style="width:36px"><input type="checkbox" id="marcar_todos" aria-label="Marcar todos"></th>';
    if (TIPO === "contas") return `<tr>${chk}<th>Conta</th><th class="text-right">Lançamentos</th><th class="text-right">Saldo do sistema<br><small class="text-muted">gravado · soma · diferença</small></th><th class="text-right">Saldo conciliado<br><small class="text-muted">gravado · soma · diferença</small></th></tr>`;
    const extra = TIPO === "clientes" ? '<th class="text-right">Crédito liberado</th>' : "";
    return `<tr>${chk}<th>${escapar($tela.data("pessoa"))}</th><th class="text-right">Lançamentos</th><th class="text-right">Saldo gravado</th><th class="text-right">Soma dos lançamentos</th><th class="text-right">Diferença</th>${extra}</tr>`;
}

function linha(l) {
    const codigo = String(l.codigo);
    const chk = `<td class="text-center"><input type="checkbox" class="marcar" value="${escapar(codigo)}" ${marcados.has(codigo) ? "checked" : ""} aria-label="Marcar ${escapar(l.nome)}"></td>`;
    const tr = (conteudo) => `<tr data-codigo="${escapar(codigo)}" class="${marcados.has(codigo) ? "selected" : ""}">${chk}${conteudo}</tr>`;
    if (TIPO === "contas") {
        const bloco = (gravado, soma, dif) => `<td class="text-right grid-numero text-nowrap">${moeda(gravado)}<div class="grid-subtitulo">soma ${moeda(soma)}</div><div>${diferenca(dif)}</div></td>`;
        return tr(`<td class="text-wrap"><div class="grid-titulo">${escapar(l.nome)}</div><div class="grid-subtitulo">Conta ${escapar(codigo)} · empresa ${escapar(l.filial)}${l.ativa ? "" : ' · <span class="badge badge-secondary">Inativa</span>'}</div></td>
            <td class="text-right grid-numero">${numero(l.lancamentos)}</td>${bloco(l.saldo_sistema, l.soma_sistema, l.diferenca_sistema)}${bloco(l.saldo_conciliado, l.soma_conciliado, l.diferenca_conciliado)}`);
    }
    const liberado = TIPO === "clientes"
        ? `<td class="text-right grid-numero text-nowrap">${moeda(l.liberado)}${Math.abs(l.liberado - l.novo_liberado) >= 0.005 ? `<div class="grid-subtitulo">passa a ${moeda(l.novo_liberado)}</div>` : ""}</td>` : "";
    return tr(`<td class="text-wrap"><div class="grid-titulo">${escapar(l.nome)}</div><div class="grid-subtitulo">${escapar(codigo)}${l.fantasia && l.fantasia !== l.nome ? ` · ${escapar(l.fantasia)}` : ""}</div></td>
        <td class="text-right grid-numero">${numero(l.lancamentos)}</td><td class="text-right grid-numero">${moeda(l.credito)}</td><td class="text-right grid-numero">${moeda(l.soma)}</td>
        <td class="text-right grid-numero">${diferenca(l.diferenca)}</td>${liberado}`);
}

function desenhar() {
    $("#grid thead").html(cabecalho());
    const colunas = TIPO === "contas" ? 5 : TIPO === "clientes" ? 7 : 6;
    $("#grid tbody").html(linhas.map(linha).join("")
        || `<tr><td colspan="${colunas}" class="text-center py-4"><i class="fas fa-check-circle text-success fa-2x mb-2 d-block"></i>Nenhuma diferença: ${TEXTOS.vazio}.</td></tr>`);
    $("#resumo").html(`${numero(conferidos)} ${TEXTOS.nome} conferido(s) · <strong>${numero(linhas.length)}</strong> com diferença`);
    atualizarBotoes();
}

function atualizarBotoes() {
    $("#marcar_todos").prop("checked", linhas.length > 0 && linhas.every((l) => marcados.has(String(l.codigo))));
    $("#btnRecalcularSelecionados").prop("disabled", !marcados.size).find(".qtd").text(marcados.size ? `(${marcados.size})` : "");
    $("#btnRecalcularTodos").prop("disabled", !linhas.length).find(".qtd").text(linhas.length ? `(${linhas.length})` : "");
}

async function conferir() {
    $("#grid tbody").html('<tr><td class="text-center text-muted py-4"><span class="spinner-border spinner-border-sm mr-2"></span>Conferindo os saldos…</td></tr>');
    const codigo = $("#filtro_pessoa").val();
    const r = await api_requisicao("GET", `/recalculo/${TIPO}${codigo ? `?codigo=${encodeURIComponent(codigo)}` : ""}`);
    if (!r.ok) {
        $("#grid tbody").html('<tr><td class="text-center text-danger py-4">Não foi possível conferir os saldos.</td></tr>');
        return avisarErroApi(r, "Não foi possível conferir os saldos");
    }
    linhas = r.dados.data || [];
    conferidos = r.dados.conferidos || 0;
    const existentes = new Set(linhas.map((l) => String(l.codigo)));
    [...marcados].forEach((c) => { if (!existentes.has(c)) marcados.delete(c); });
    desenhar();
}

async function recalcular(todos) {
    const qtd = todos ? linhas.length : marcados.size;
    if (!qtd) return;
    const c = await Swal.fire({
        icon: "question", title: "Recalcular pelos lançamentos?",
        html: `<p class="mb-2">${numero(qtd)} ${TEXTOS.nome} ${todos ? "com diferença" : "marcado(s)"} terão o saldo regravado com a soma dos lançamentos.</p><p class="small text-muted mb-0">Cada alteração fica no histórico do registro e em Parâmetros &gt; Log de usuário.</p>`,
        showCancelButton: true, confirmButtonText: "Recalcular", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
    });
    if (!c.isConfirmed) return;
    const r = await api_requisicao("POST", `/recalculo/${TIPO}`, todos ? { todos: true } : { codigos: [...marcados] });
    if (!r.ok) return avisarErroApi(r, "Não foi possível recalcular");
    const d = r.dados;
    const valor = (x) => (TIPO === "contas" ? `sistema ${moeda(x.saldo_sistema)} · conciliado ${moeda(x.saldo_conciliado)}` : `${moeda(x.credito)}${TIPO === "clientes" ? ` (liberado ${moeda(x.liberado)})` : ""}`);
    await Swal.fire({
        icon: "success", title: "Recálculo concluído", width: 680, confirmButtonColor: "#1e1d3f",
        html: `<p>${escapar(d.message)}</p>${d.alterados.length ? `<div class="text-left" style="max-height:300px;overflow:auto"><table class="table table-sm mb-0"><thead><tr><th>Registro</th><th>Antes</th><th>Depois</th></tr></thead><tbody>${d.alterados.slice(0, 200).map((a) => `<tr><td>${escapar(a.codigo)} - ${escapar(a.nome)}</td><td class="text-nowrap small">${valor(a.antes)}</td><td class="text-nowrap small">${valor(a.depois)}</td></tr>`).join("")}</tbody></table></div>` : ""}`,
    });
    marcados.clear();
    conferir();
}

function escolherPessoa() {
    const aoSelecionar = (r) => {
        $("#filtro_pessoa").val(r.codigo);
        $("#filtro_pessoa_texto").val(`${r.codigo} - ${TIPO === "clientes" ? nomeCliente(r) : nomeFornecedor(r)}`);
        $("#btnLimparPessoa").removeClass("d-none");
        conferir();
    };
    const aoLimpar = () => limparPessoa();
    const temValor = () => !!$("#filtro_pessoa").val();
    if (TIPO === "clientes") buscarCliente({ titulo: "Conferir um cliente", params: {}, aoSelecionar, aoLimpar, temValor });
    else buscarFornecedor({ titulo: "Conferir um fornecedor", params: {}, aoSelecionar, aoLimpar, temValor });
}
function limparPessoa() {
    $("#filtro_pessoa, #filtro_pessoa_texto").val("");
    $("#btnLimparPessoa").addClass("d-none");
    conferir();
}

$(function () {
    $("#explicacao").text(TEXTOS.explicacao);
    $("#grid").on("change", ".marcar", function () {
        const codigo = String($(this).val());
        if (this.checked) marcados.add(codigo); else marcados.delete(codigo);
        $(this).closest("tr").toggleClass("selected", this.checked);
        atualizarBotoes();
    });
    $("#grid").on("click", "tbody tr[data-codigo]", function (e) {
        if ($(e.target).closest("input, a").length) return;
        $(this).find(".marcar").prop("checked", (i, v) => !v).trigger("change");
    });
    $("#grid").on("change", "#marcar_todos", function () {
        linhas.forEach((l) => (this.checked ? marcados.add(String(l.codigo)) : marcados.delete(String(l.codigo))));
        $("#grid .marcar").prop("checked", this.checked).closest("tr").toggleClass("selected", this.checked);
        atualizarBotoes();
    });
    $("#btnConferir").on("click", conferir);
    $("#btnBuscarPessoa, #filtro_pessoa_texto").on("click", escolherPessoa);
    $("#btnLimparPessoa").on("click", limparPessoa);
    $("#btnRecalcularSelecionados").on("click", () => recalcular(false));
    $("#btnRecalcularTodos").on("click", () => recalcular(true));
    conferir();
});
