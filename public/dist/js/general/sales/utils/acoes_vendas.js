import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";

/*
 * Ações de Vendas > Pedidos, Orçamentos e OS pela API /pedidos_venda (aprovar, reprovar, estornar, cancelar e
 * alterar status), usadas pela listagem (utils/listagem_vendas.js) e pela visualização (visualizar.js).
 * tela: pedidos | orcamentos | os (muda o texto das perguntas); aoConcluir: recarrega a grid ou a página.
 */

const ACOES = {
    aprovar: { titulo: "Aprovar", pergunta: (tela, n) => (tela === "orcamentos" ? `Aprovar o orçamento ${n}? Ele passa a ser um pedido de venda.` : `Aprovar a ordem de serviço ${n}? Ela passa para Pedidos.`), botao: "Aprovar", cor: "#16a34a" },
    reprovar: { titulo: "Reprovar", pergunta: (tela, n) => `Reprovar ${tela === "os" ? "a ordem de serviço" : "o orçamento"} ${n}?`, botao: "Reprovar", cor: "#dc2626", motivo: true },
    estornar: { titulo: "Estornar pedido", pergunta: (tela, n) => `Estornar o pedido ${n}? Ele volta a ficar em aberto (orçamento ou OS).`, botao: "Estornar", cor: "#d97706", motivo: true },
    cancelar: { titulo: "Cancelar pedido", pergunta: (tela, n) => `Cancelar o pedido ${n}? Esta ação não pode ser desfeita pelo SAX Web.`, botao: "Cancelar pedido", cor: "#dc2626", motivo: true },
};

export async function executarAcao(acao, codigo, tela, aoConcluir, regras = null) {
    const a = ACOES[acao];
    // MOTIVO_EXCLUIR_REPROVAR_ORC: a reprovação exige um motivo com pelo menos 10 caracteres (a API confere de novo)
    const minimo = acao === "reprovar" && regras && regras.motivo_exclusao_reprovacao ? 10 : 1;
    const resposta = await Swal.fire({
        icon: "question",
        title: a.titulo,
        text: a.pergunta(tela, codigo),
        input: a.motivo ? "textarea" : undefined,
        inputLabel: a.motivo ? "Motivo" : undefined,
        inputPlaceholder: a.motivo ? "Explique o motivo (fica nas observações do registro)" : undefined,
        inputAttributes: a.motivo ? { maxlength: 500 } : undefined,
        inputValidator: a.motivo ? (v) => (String(v || "").trim().length < minimo ? (minimo > 1 ? `Informe o motivo, com pelo menos ${minimo} caracteres.` : "Informe o motivo.") : undefined) : undefined,
        showCancelButton: true,
        confirmButtonText: a.botao,
        confirmButtonColor: a.cor,
        cancelButtonText: "Voltar",
        focusCancel: !a.motivo,
    });
    if (!resposta.isConfirmed) return;
    const resultado = await api_requisicao("POST", `/pedidos_venda/${codigo}/${acao}`, a.motivo ? { motivo: String(resposta.value).trim() } : {});
    if (!resultado.ok) return avisarErroApi(resultado, `Não foi possível ${a.titulo.toLowerCase()}`);
    toastr["success"](resultado.mensagem || "Feito.", "Sucesso");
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
