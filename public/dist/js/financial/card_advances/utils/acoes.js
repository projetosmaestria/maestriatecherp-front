import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { janela, tabela, moeda, dataBr, escapar, base } from "../../../helpers/acoes_registro.js";
import { seloSituacao, avisarProblemas, numero } from "./comum.js";

/*
 * Ações de cada antecipação (botões do CadAntecipaCartao.pas): Detalhes, Alterar (abre o formulário), Efetuar, Estornar
 * e Excluir. Antes de cada ação a antecipação é lida de novo (GET /antecipacao_cartao/:codigo), para a confirmação
 * mostrar os valores atuais; a API confere a situação e as permissões outra vez ao gravar.
 */

async function ler(codigo) {
    const r = await api_requisicao("GET", `/antecipacao_cartao/${codigo}`);
    if (!r.ok) { avisarErroApi(r, "Não foi possível consultar a antecipação"); return null; }
    return r.dados;
}

async function gravar(metodo, url, titulo) {
    const r = await api_requisicao(metodo, url, metodo === "DELETE" ? null : {});
    if (!r.ok) { avisarProblemas(r, titulo); return null; }
    toastr["success"](r.dados.message || "Gravado.", "Sucesso");
    return r.dados;
}

const resumo = (a) => `<b>Antecipação ${a.codigo}</b> · ${escapar(a.cartao_nome)}<br>Conta ${a.conta} - ${escapar(a.conta_nome)} · ${a.quantidade} recebível(is)`;

/** Pagamentos que o efetuar gera (mesma regra da API: regras.pagamentos). */
function pagamentosPrevistos(a) {
    const lista = [];
    const desmembrado = a.desmembrar && a.valor_desmembramento > 0;
    if (desmembrado) lista.push(["Juros de antecipação", a.valor_desmembramento, a.nomes.desmembramento.fornecedor]);
    const juros = desmembrado ? a.valor_juros : a.total_juros;
    if (juros > 0) lista.push([desmembrado ? "Taxas do cartão" : "Tarifas/juros", juros, a.nomes.fornecedor]);
    return lista;
}

const LINHAS = (a) => [
    ["Situação", `${seloSituacao(a)}${a.efetivacao ? ` em ${dataBr(a.efetivacao)}` : ""}`],
    ["Conta", `${a.conta} - ${escapar(a.conta_nome)}`],
    ["Cartão", escapar(a.cartao_nome)],
    ["Cadastro / antecipação", `${dataBr(a.cadastro) || "—"} / ${dataBr(a.antecipacao) || "—"}`],
    ["Último crédito dos recebíveis", dataBr(a.data_final) || "—"],
    ["Bruto dos recebíveis", moeda(a.bruto)],
    ["Taxas do cartão", moeda(a.valor_juros)],
    ["Juros de antecipação", moeda(a.valor_desmembramento)],
    ["Tarifa/juros totais", `<span class="text-danger">${moeda(a.total_juros)}</span>`],
    ["Valor recebido", `<b>${moeda(a.recebido)}</b>`],
    ["Plano do dinheiro", escapar(`${a.plano_dinheiro} - ${a.nomes.plano_dinheiro}`)],
    ["Centro de custo", a.centro ? escapar(`${a.centro} - ${a.centro_nome}`) : "—"],
    ["Pagamento das tarifas/juros", escapar(`${a.nomes.fornecedor} · ${a.nomes.tipo_pagamento} · plano ${a.plano_tarifa} - ${a.nomes.plano_tarifa} · empresa ${a.empresa}`)],
    ["Juros desmembrados", a.desmembrar ? escapar(`Sim: ${a.nomes.desmembramento.fornecedor} · ${a.nomes.desmembramento.tipo_pagamento} · plano ${a.desmembramento.plano} - ${a.nomes.desmembramento.plano}`) : "Não"],
    ["Lançamentos gerados", a.situacao === "B" ? `crédito ${a.mvto_din}${a.mvto_tar ? ` · pagamento ${a.mvto_tar}` : ""}${a.mvto_desmembramento ? ` · pagamento ${a.mvto_desmembramento}` : ""}` : "—"],
    ["Histórico", escapar(a.historico) || "—"],
];

async function detalhes(codigo) {
    const $m = janela("Detalhes da antecipação", `Antecipação ${escapar(codigo)}`, "modal-lg");
    const a = await ler(codigo);
    if (!a) { $m.modal("hide"); return; }
    const recebiveis = a.recebiveis.map((r) => `<tr><td>${r.codigo}</td><td>${escapar(r.clientes || r.documentos) || "—"}<div class="grid-subtitulo">${r.nsu ? `NSU ${escapar(r.nsu)}` : ""}${r.parcela ? ` · parcela ${r.parcela}` : ""}</div></td>
        <td class="text-nowrap">${dataBr(r.lancamento)}</td><td class="text-nowrap">${dataBr(r.credito)}</td><td class="text-right">${numero(r.bruto)}</td>
        <td class="text-right">${numero(r.taxa)}%</td><td class="text-right">${numero(r.liquido)}</td></tr>`);
    $m.find(".modal-body").html(`
        <dl class="row small mb-3">${LINHAS(a).map(([k, v]) => `<dt class="col-sm-4 text-muted font-weight-normal">${k}</dt><dd class="col-sm-8 mb-1">${v}</dd>`).join("")}</dl>
        <h6 class="mb-2">Recebíveis antecipados</h6>
        ${tabela([["Cód."], ["Cliente / NSU"], ["Lançamento"], ["Crédito"], ["Bruto", true], ["Taxa", true], ["Líquido", true]], recebiveis, "Nenhum recebível.")}`);
}

async function efetuar(codigo, aoConcluir) {
    const a = await ler(codigo);
    if (!a) return;
    const pagamentos = pagamentosPrevistos(a).map(([nome, valor, fornecedor]) => `<li>Pagamento de ${nome.toLowerCase()}: <b>${moeda(valor)}</b> (${escapar(fornecedor)}), já baixado</li>`).join("");
    const ok = await Swal.fire({
        icon: "question", title: "Efetuar a antecipação?",
        html: `${resumo(a)}<ul class="text-left small mt-3 mb-0">
            <li>Crédito de <b>${moeda(a.bruto)}</b> na conta, conciliado em ${dataBr(a.antecipacao)}</li>${pagamentos}
            <li>Saldo da conta: <b>+${moeda(a.recebido)}</b>; os recebíveis ficam conciliados</li></ul>`,
        showCancelButton: true, confirmButtonText: "Efetuar", cancelButtonText: "Voltar", confirmButtonColor: "#3d5170",
    });
    if (ok.isConfirmed && (await gravar("POST", `/antecipacao_cartao/${codigo}/efetuar`, "Não foi possível efetuar"))) aoConcluir();
}

async function estornar(codigo, aoConcluir) {
    const a = await ler(codigo);
    if (!a) return;
    const ok = await Swal.fire({
        icon: "warning", title: "Estornar a antecipação?",
        html: `${resumo(a)}<br><br>O crédito de ${moeda(a.bruto)} e os pagamentos das tarifas/juros (${moeda(a.total_juros)}) são excluídos, os recebíveis voltam a ficar em aberto e a antecipação volta para "Em aberto".`,
        showCancelButton: true, confirmButtonText: "Estornar", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (ok.isConfirmed && (await gravar("POST", `/antecipacao_cartao/${codigo}/estornar`, "Não foi possível estornar"))) aoConcluir();
}

async function excluir(codigo, aoConcluir) {
    const a = await ler(codigo);
    if (!a) return;
    const ok = await Swal.fire({
        icon: "warning", title: "Excluir a antecipação?",
        html: `${resumo(a)}<br><br>A antecipação é excluída e os recebíveis ficam livres para outra antecipação ou conciliação.`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (ok.isConfirmed && (await gravar("DELETE", `/antecipacao_cartao/${codigo}`, "Não foi possível excluir"))) aoConcluir();
}

/** Liga os cliques do menu; aoConcluir() roda depois de gravar. */
export function ligarAcoes({ aoConcluir }) {
    $(document).on("click", "[data-acao-antecipacao]", function (e) {
        e.preventDefault();
        const codigo = String($(this).data("codigo"));
        switch ($(this).data("acao-antecipacao")) {
            case "detalhes": return detalhes(codigo);
            case "alterar": location.href = `${base()}/financial/card_advances/edit/${encodeURIComponent(codigo)}`; return undefined;
            case "efetuar": return efetuar(codigo, aoConcluir);
            case "estornar": return estornar(codigo, aoConcluir);
            case "excluir": return excluir(codigo, aoConcluir);
            default: return undefined;
        }
    });
}
