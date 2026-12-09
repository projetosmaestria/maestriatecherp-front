import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { seloSituacao } from "./situacao.js";
import { itensMenu, janela, tabela as tabelaHtml, moeda, dataBr, escapar } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" dos cartões recebidos (menu de botão direito do Cartoes.pas): Detalhes, Estornar conciliação,
 * Alterar NSU, Alterar código de autorização, Alterar cartão/bandeira e Excluir. O item que não vale para o lançamento
 * (pela situação) aparece esmaecido com o motivo vindo da API (rec.acoes); sem a permissão (data-aviso-<ação> na .tela)
 * o clique mostra o aviso. Antes de gravar, o lançamento é lido de novo (GET /cartoes_recebidos/:codigo).
 */

const ACOES = [
    ["estornar", "fa-undo-alt", "Estornar conciliação..."],
    ["nsu", "fa-hashtag", "Alterar NSU..."],
    ["autorizacao", "fa-key", "Alterar código de autorização..."],
    ["trocar_cartao", "fa-exchange-alt", "Alterar cartão/bandeira..."],
    ["excluir", "fa-trash-alt", "Excluir lançamento"],
];

/** HTML dos itens do menu para um lançamento (linha da API). */
export function menuAcoes(r) {
    const motivo = (acao) => (r.acoes && r.acoes[acao] && !r.acoes[acao].pode ? r.acoes[acao].motivo : "");
    return itensMenu([
        ["Lançamento", [["detalhes", "fa-list-ul", "Detalhes (títulos de origem)", { permissao: "detalhes" }]]],
        ["Ações", ACOES.map(([acao, icone, texto]) => [acao, icone, texto, { indisponivel: motivo(acao) }])],
    ], { atributo: "acao-cartao", codigo: r.codigo });
}

async function lerLancamento(codigo) {
    const r = await api_requisicao("GET", `/cartoes_recebidos/${codigo}`);
    if (!r.ok) { avisarErroApi(r, "Não foi possível consultar o lançamento de cartão"); return null; }
    return r.dados;
}

/** Lançamento com a ação permitida; senão mostra o motivo e devolve null. */
async function lancamentoPara(codigo, acao, titulo) {
    const c = await lerLancamento(codigo);
    if (!c) return null;
    const a = c.acoes && c.acoes[acao];
    if (a && !a.pode) {
        await Swal.fire({ icon: "info", title, text: a.motivo, confirmButtonColor: "#3d5170", confirmButtonText: "Entendi" });
        return null;
    }
    return c;
}

const resumoLancamento = (c) => `<b>${escapar(c.cartao_nome)}</b> · ${moeda(c.bruto)} · crédito ${dataBr(c.credito) || "—"}${c.documento ? ` · doc. ${escapar(c.documento)}` : ""}`;

/** Mostra o erro da API; 409/422 com a lista de problemas (`erros`) quando houver. */
export function avisarProblemas(r, titulo) {
    const itens = (r.dados && r.dados.erros) || [];
    if (![409, 422].includes(r.status) || !itens.length) return avisarErroApi(r, titulo);
    return Swal.fire({
        icon: "warning", title: titulo,
        html: `${escapar(r.mensagem)}<ul class="text-left small mt-2 mb-0">${itens.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>`,
        confirmButtonColor: "#06afa8", confirmButtonText: "Entendi",
    });
}

async function gravar(metodo, url, corpo, titulo) {
    const r = await api_requisicao(metodo, url, corpo);
    if (!r.ok) { avisarProblemas(r, titulo); return null; }
    toastr["success"](r.dados.message || "Gravado.", "Sucesso");
    return r.dados;
}

// ---------------------------------------------------------------- detalhes

const LINHAS_DETALHE = (c) => [
    ["Conta", `${c.conta} - ${escapar(c.conta_nome)}`],
    ["Cartão", `${escapar(c.cartao_nome)} (${escapar(c.tipo_cartao_texto)}${c.parcela ? `, parcela ${c.parcela}` : ""})`],
    ["Valor bruto", moeda(c.bruto)],
    ["Taxa", `${c.taxa.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}% = ${moeda(c.valor_taxa)}`],
    ["Valor líquido", `<b>${moeda(c.liquido)}</b>`],
    ["Lançamento / crédito", `${dataBr(c.lancamento) || "—"} / ${dataBr(c.credito) || "—"}`],
    ["Conciliação", c.conciliacao ? `${dataBr(c.conciliacao)} · lançamento na conta ${c.mvto_din}${c.mvto_jur ? ` · título da taxa ${c.mvto_jur}` : ""}` : "—"],
    ["NSU / autorização", `${escapar(c.nsu) || "—"} / ${escapar(c.autorizacao) || "—"}`],
    ["Controle", escapar(c.controle) || "—"],
    ["Antecipação", c.antecipacao ? `nº ${c.antecipacao}` : "—"],
    ["Histórico", escapar(c.historico) || "—"],
];

async function detalhes(codigo) {
    const $m = janela("Detalhes do lançamento de cartão", `Lançamento ${escapar(codigo)}`, "modal-lg");
    const c = await lerLancamento(codigo);
    if (!c) { $m.modal("hide"); return; }
    const titulos = (c.lista_titulos || []).map((t) => `<tr><td>${t.titulo}</td><td>${escapar(t.documento) || "—"}</td>
        <td>${t.cliente ? `${t.cliente} - ${escapar(t.cliente_nome)}` : "—"}</td><td>${t.filial || ""}</td>
        <td class="text-nowrap">${dataBr(t.vencimento)}</td><td class="text-nowrap">${dataBr(t.data_pgto)}</td><td class="text-right">${moeda(t.valor)}</td></tr>`);
    $m.find(".modal-body").html(`
        <div class="mb-2">${seloSituacao(c)}${c.conciliado_xkey ? ' <span class="badge badge-light border">Conciliado pela MaestriaTech Conciliação</span>' : ""}</div>
        <dl class="row small mb-3">${LINHAS_DETALHE(c).map(([k, v]) => `<dt class="col-sm-4 text-muted font-weight-normal">${k}</dt><dd class="col-sm-8 mb-1">${v}</dd>`).join("")}</dl>
        <h6 class="mb-2">Títulos a receber de origem</h6>
        ${tabelaHtml([["Título"], ["Documento"], ["Cliente"], ["Empresa"], ["Vencimento"], ["Pagamento"], ["Valor", true]], titulos,
            c.manual ? "Lançamento feito à mão: não tem título a receber." : "Nenhum título encontrado.")}`);
}

// ---------------------------------------------------------------- ações simples

async function estornar(codigo, aoConcluir) {
    const c = await lancamentoPara(codigo, "estornar", "Estornar conciliação");
    if (!c) return;
    const ok = await Swal.fire({
        icon: "warning", title: "Estornar a conciliação?",
        html: `${resumoLancamento(c)}<br><br>O crédito de ${moeda(c.bruto)} na conta e o título pago da taxa (${moeda(c.valor_taxa)}) são excluídos e o lançamento volta a ficar em aberto.`,
        showCancelButton: true, confirmButtonText: "Estornar", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (ok.isConfirmed && (await gravar("POST", `/cartoes_recebidos/${codigo}/estornar`, {}, "Não foi possível estornar"))) aoConcluir();
}

async function alterarIdentificacao(codigo, campo, aoConcluir) {
    const nome = campo === "nsu" ? "NSU" : "código de autorização";
    const c = await lancamentoPara(codigo, campo, `Alterar ${nome}`);
    if (!c) return;
    const r = await Swal.fire({
        title: `Alterar ${nome}`, html: resumoLancamento(c), input: "text", inputValue: c[campo] || "",
        inputAttributes: { maxlength: 20, autocomplete: "off", "aria-label": nome }, inputLabel: `Novo ${nome} (até 20 caracteres; em branco apaga)`,
        showCancelButton: true, confirmButtonText: "Gravar", cancelButtonText: "Cancelar", confirmButtonColor: "#3d5170",
    });
    if (!r.isConfirmed || String(r.value).trim() === String(c[campo] || "")) return;
    if (await gravar("PUT", `/cartoes_recebidos/${codigo}/${campo}`, { [campo]: String(r.value).trim() }, `Não foi possível alterar o ${nome}`)) aoConcluir();
}

async function excluir(codigo, aoConcluir) {
    const c = await lancamentoPara(codigo, "excluir", "Excluir lançamento");
    if (!c) return;
    const ok = await Swal.fire({
        icon: "warning", title: "Excluir o lançamento?", html: `${resumoLancamento(c)}<br><br>O lançamento feito à mão é excluído definitivamente.`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (ok.isConfirmed && (await gravar("DELETE", `/cartoes_recebidos/${codigo}`, null, "Não foi possível excluir"))) aoConcluir();
}

// ---------------------------------------------------------------- trocar cartão

/** <option> dos cartões, agrupados por conta (opcoes.contas da API). */
export function opcoesCartoes(contas, { atual = 0, conta = 0 } = {}) {
    return contas.filter((ct) => !conta || ct.codigo === Number(conta)).map((ct) => `<optgroup label="${escapar(`${ct.codigo} - ${ct.nome}`)}">${ct.cartoes.map((ca) => `
        <option value="${ca.codigo}"${ca.codigo === atual ? " disabled" : ""} data-taxa="${ca.taxa}" data-parcelas="${ca.parcelas_padrao}" data-tipo="${ca.tipo}">
            ${escapar(ca.nome)} · ${ca.tipo === "D" ? "débito" : "crédito"} · taxa ${ca.taxa.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}%${ca.codigo === atual ? " (atual)" : ""}
        </option>`).join("")}</optgroup>`).join("");
}

async function trocarCartao(codigo, opcoes, aoConcluir) {
    const c = await lancamentoPara(codigo, "trocar_cartao", "Alterar cartão/bandeira");
    if (!c) return;
    const $m = janela("Alterar cartão/bandeira", `Lançamento ${c.codigo}`, "modal-md");
    $m.find(".modal-body").html(`
        <div class="border rounded p-2 mb-3 bg-light small">${resumoLancamento(c)}<br>Conta ${c.conta} - ${escapar(c.conta_nome)}</div>
        <div class="form-group">
            <label class="obrigatorio" for="ac_cartao">Novo cartão</label>
            <select id="ac_cartao" class="form-control"><option value="">Escolha a conta e o cartão</option>${opcoesCartoes(opcoes.contas, { atual: c.cartao_id })}</select>
        </div>
        <p class="ajuda mb-0">A taxa passa a ser a do novo cartão. As demais parcelas da mesma venda (mesmo NSU) ainda em aberto também são alteradas, como no desktop.</p>`);
    $m.find(".modal-footer").html(`<button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
        <button type="button" class="btn btn-primary" id="ac_confirmar"><i class="fas fa-exchange-alt mr-1"></i> Alterar</button>`);
    $m.on("click", "#ac_confirmar", async () => {
        const cartao = Number($m.find("#ac_cartao").val());
        if (!cartao) { $m.find("#ac_cartao").addClass("is-invalid"); toastr["warning"]("Escolha o novo cartão."); return; }
        if (await gravar("PUT", `/cartoes_recebidos/${c.codigo}/cartao`, { cartao }, "Não foi possível alterar o cartão")) { $m.modal("hide"); aoConcluir(); }
    });
}

/**
 * Liga os cliques do menu. opcoes() devolve as opções da tela (contas e cartões); aoConcluir() roda depois de gravar.
 */
export function ligarAcoes({ opcoes, aoConcluir }) {
    $(document).on("click", "[data-acao-cartao]", function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-cartao");
        const codigo = String($(this).data("codigo"));
        switch (acao) {
            case "detalhes": return detalhes(codigo);
            case "estornar": return estornar(codigo, aoConcluir);
            case "nsu":
            case "autorizacao": return alterarIdentificacao(codigo, acao, aoConcluir);
            case "trocar_cartao": return trocarCartao(codigo, opcoes(), aoConcluir);
            case "excluir": return excluir(codigo, aoConcluir);
            default:
        }
    });
}
