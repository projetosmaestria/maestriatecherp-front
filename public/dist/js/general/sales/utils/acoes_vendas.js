import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { gravarComConfirmacoes } from "./travas_orcamento.js";

/*
 * Ações de Vendas > Pedidos, Orçamentos e OS pela API /pedidos_venda (finalizar, reprovar, estornar, cancelar e
 * alterar status), usadas pela listagem (utils/listagem_vendas.js) e pela visualização (visualizar.js).
 * "Finalizar (virar pedido)" (POST /:id/aprovar, como o "Finalizar (converter em Pedido)" do desktop) passa pelas mesmas
 * conferências do "Salvar e finalizar": a API responde 422 com o que corrigir ou pede a autorização do desconto do
 * vendedor ou a confirmação das travas (travas_orcamento.js), e a tela grava de novo com ela.
 * tela: pedidos | orcamentos | os (muda o texto das perguntas); aoConcluir: recarrega a grid ou a página.
 */

const ACOES = {
    aprovar: { titulo: "Finalizar (virar pedido)", pergunta: (tela, n) => (tela === "contratos" ? `Finalizar o contrato ${n}? Ele é convertido em pedido.` : tela === "os" ? `Finalizar a ordem de serviço ${n}? Ela vira pedido e passa para Pedidos.` : `Finalizar o orçamento ${n}? Ele vira pedido de venda.`), botao: "Finalizar", cor: "#16a34a", ajuda: "São conferidos a transação, as parcelas com o total, as regras dos parâmetros e o desconto máximo do vendedor, como no \"Salvar e finalizar\"." },
    // Finalizar e faturar (faturamento de saída, etapa 3): finaliza como o "Finalizar" e, finalizado, a tela abre a janela de faturar
    finalizar_faturar: { titulo: "Finalizar e faturar", pergunta: (tela, n) => `Finalizar ${tela === "os" ? "a ordem de serviço" : "o orçamento"} ${n} e faturar em seguida? Ele vira pedido e a janela de faturar abre logo depois.`, botao: "Finalizar e faturar", cor: "#1e1d3f", ajuda: "São conferidos a transação, as parcelas com o total, as regras dos parâmetros e o desconto máximo do vendedor; no faturamento, o crédito do cliente." },
    reprovar: { titulo: "Reprovar", pergunta: (tela, n) => `Reprovar ${tela === "os" ? "a ordem de serviço" : tela === "contratos" ? "o contrato" : "o orçamento"} ${n}?`, botao: "Reprovar", cor: "#dc2626", motivo: true },
    estornar: { titulo: "Estornar pedido", pergunta: (tela, n) => `Estornar o pedido ${n}? Ele volta a ficar em aberto (orçamento ou OS).`, botao: "Estornar", cor: "#d97706", motivo: true },
    cancelar: { titulo: "Cancelar pedido", pergunta: (tela, n) => `Cancelar o pedido ${n}? Esta ação não pode ser desfeita pelo Maestria ERP.`, botao: "Cancelar pedido", cor: "#dc2626", motivo: true },
    // Solicitação de aprovação (017.81 / 017.82, menu da consulta de orçamentos do desktop): texto opcional, que fica no
    // histórico do registro; POST/DELETE /pedidos_venda/:id/solicitar_aprovacao
    solicitar_aprovacao: {
        titulo: "Solicitar aprovação", pergunta: (tela, n) => `Enviar ${tela === "os" ? "a ordem de serviço" : "o orçamento"} ${n} para aprovação?`, botao: "Solicitar aprovação", cor: "#1e1d3f",
        ajuda: "O registro passa para o status de solicitação de aprovação da empresa e quem recebe os alertas de pedidos aguardando aprovação é avisado.",
        texto: { rotulo: "Descrição (opcional)", placeholder: "O que precisa ser aprovado (ex.: desconto, prazo, condição de pagamento)", campo: "descricao" },
        metodo: "POST", rota: "solicitar_aprovacao",
    },
    cancelar_solicitacao: {
        titulo: "Cancelar solicitação de aprovação", pergunta: (tela, n) => `Cancelar a solicitação de aprovação ${tela === "os" ? "da ordem de serviço" : "do orçamento"} ${n}?`, botao: "Cancelar solicitação", cor: "#d97706",
        ajuda: "O registro volta a ficar sem status e o vendedor é avisado.",
        texto: { rotulo: "Motivo (opcional)", placeholder: "Por que a solicitação foi cancelada", campo: "motivo" },
        metodo: "DELETE", rota: "solicitar_aprovacao",
    },
};

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export async function executarAcao(acao, codigo, tela, aoConcluir, regras = null, filial = 0) {
    const a = ACOES[acao];
    // MOTIVO_EXCLUIR_REPROVAR_ORC: a reprovação exige um motivo com pelo menos 10 caracteres (a API confere de novo)
    const minimo = acao === "reprovar" && regras && regras.motivo_exclusao_reprovacao ? 10 : 1;
    const resposta = await Swal.fire({
        icon: "question",
        title: a.titulo,
        html: `<p class="mb-0">${escapar(a.pergunta(tela, codigo))}</p>${a.ajuda ? `<p class="small text-muted text-left mt-3 mb-0">${escapar(a.ajuda)}</p>` : ""}`,
        input: a.motivo || a.texto ? "textarea" : undefined,
        inputLabel: a.texto ? a.texto.rotulo : a.motivo ? "Motivo" : undefined,
        inputPlaceholder: a.texto ? a.texto.placeholder : a.motivo ? "Explique o motivo (fica nas observações do registro)" : undefined,
        inputAttributes: a.motivo || a.texto ? { maxlength: 500 } : undefined,
        inputValidator: a.motivo ? (v) => (String(v || "").trim().length < minimo ? (minimo > 1 ? `Informe o motivo, com pelo menos ${minimo} caracteres.` : "Informe o motivo.") : undefined) : undefined,
        showCancelButton: true,
        confirmButtonText: a.botao,
        confirmButtonColor: a.cor,
        cancelButtonText: "Voltar",
        focusCancel: !a.motivo && !a.texto,
    });
    if (!resposta.isConfirmed) return;
    if (acao === "aprovar" || acao === "finalizar_faturar") return finalizar(codigo, filial, aoConcluir);
    if (a.rota) {
        const r = await api_requisicao(a.metodo, `/pedidos_venda/${codigo}/${a.rota}`, { [a.texto.campo]: String(resposta.value || "").trim() });
        if (!r.ok) return avisarErroApi(r, `Não foi possível ${a.titulo.charAt(0).toLowerCase()}${a.titulo.slice(1)}`);
        toastr["success"](r.mensagem || "Feito.", "Sucesso");
        return aoConcluir();
    }
    const resultado = await api_requisicao("POST", `/pedidos_venda/${codigo}/${acao}`, a.motivo ? { motivo: String(resposta.value).trim() } : {});
    if (!resultado.ok) return avisarErroApi(resultado, `Não foi possível ${a.titulo.toLowerCase()}`);
    toastr["success"](resultado.mensagem || "Feito.", "Sucesso");
    aoConcluir();
}

/**
 * Finalizar (POST /pedidos_venda/:id/aprovar): 422 com a lista do que corrigir (como o "Salvar e finalizar"); desconto
 * acima do máximo do vendedor pede a autorização e finaliza de novo com ela; os avisos dos impostos aparecem no fim.
 */
async function finalizar(codigo, filial, aoConcluir) {
    const resultado = await gravarComConfirmacoes((extras) => api_requisicao("POST", `/pedidos_venda/${codigo}/aprovar`, extras), { filial, orcamento: codigo });
    if (!resultado) return;
    if (!resultado.ok) {
        const erros = resultado.dados && Array.isArray(resultado.dados.erros) ? resultado.dados.erros : null;
        if (resultado.status === 422 && erros && erros.length) {
            return Swal.fire({
                icon: "warning", title: "Corrija antes de finalizar",
                html: `<ul class="text-left mb-2">${erros.map((e) => `<li>${escapar(e)}</li>`).join("")}</ul><p class="small text-left mb-0">Edite o registro para corrigir e finalize de novo (ou use "Salvar e finalizar" no formulário).</p>`,
            });
        }
        return avisarErroApi(resultado, "Não foi possível finalizar");
    }
    const avisos = resultado.dados && Array.isArray(resultado.dados.avisos_impostos) ? resultado.dados.avisos_impostos : [];
    if (avisos.length) {
        await Swal.fire({
            icon: "warning", title: "Finalizado. Confira os avisos dos impostos",
            html: `<p>${escapar(resultado.mensagem)}</p><ul class="text-left mb-0">${avisos.map((e) => `<li>${escapar(e)}</li>`).join("")}</ul>`,
            confirmButtonText: "Entendido",
        });
    } else if (/Atenção ao cliente:/.test(resultado.mensagem)) {
        await Swal.fire({ icon: "warning", title: "Finalizado", text: resultado.mensagem, confirmButtonText: "Entendido" });
    } else {
        toastr["success"](resultado.mensagem || "Finalizado.", "Sucesso");
    }
    aoConcluir();
}

export async function alterarStatus(codigo, listaStatus, aoConcluir) {
    const opcoes = Object.fromEntries(listaStatus.map((s) => [s.codigo, s.descricao]));
    const resposta = await Swal.fire({
        title: `Status do registro ${codigo}`,
        input: "select",
        inputOptions: opcoes,
        inputPlaceholder: "Escolha o status",
        inputValidator: (v) => (!v ? "Escolha um status." : undefined),
        showCancelButton: true,
        confirmButtonText: "Alterar status",
        cancelButtonText: "Voltar",
    });
    if (!resposta.isConfirmed) return;
    const resultado = await api_requisicao("PUT", `/pedidos_venda/${codigo}/status`, { status: Number(resposta.value) });
    if (!resultado.ok) return avisarErroApi(resultado, "Não foi possível alterar o status");
    toastr["success"](resultado.mensagem || "Status alterado.", "Sucesso");
    aoConcluir();
}

/** Status ativos usados na fase da tela (orçamentos/OS ou pedidos), para a troca de status. */
export async function statusDaFase(tela) {
    const resposta = await api_get("/status/", { limit: 200, offset: 0 }).catch(() => null);
    const campo = tela === "pedidos" ? "exibir_em_pedidos" : "exibir_em_orcamentos";
    return (resposta && Array.isArray(resposta.data) ? resposta.data : []).filter((s) => s[campo] !== "N");
}
