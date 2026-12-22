import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { escapar, moeda } from "../../helpers/acoes_registro.js";
import { confirmarEGravar, contar } from "../comum.js";

/* Ações do lote de comissões: finalizar (gera os títulos a pagar), estornar e excluir. */

const ROTA = "/editora/comissao_direitos/lote";

export function acoesDoLote({ pagamento, aoConcluir, aoExcluir }) {
    const $janela = $("#modal_finalizar");
    let aberto = null;

    async function finalizar(lote) {
        const r = await api_requisicao("GET", `${ROTA}/${lote}`);
        if (!r.ok) return avisarErroApi(r, "Não foi possível abrir o lote");
        aberto = r.dados;
        $("#titulo_finalizar").text(`Finalizar o lote ${aberto.lote}`);
        $("#fl_resumo").html(`${contar(aberto.comissoes, "comissão", "comissões")}, total a pagar de <b>${moeda(aberto.pagar)}</b>.`);
        pagamento.preencher(aberto);
        $("#fl_finalizar").prop("disabled", false);
        $janela.modal("show");
    }

    $("#fl_finalizar").on("click", async function () {
        const motivo = pagamento.falta();
        if (motivo) return toastr["warning"](motivo);
        $(this).prop("disabled", true);
        const r = await api_requisicao("POST", `${ROTA}/${aberto.lote}/finalizar`, pagamento.ler());
        $(this).prop("disabled", false);
        if (!r.ok) return avisarErroApi(r, "Não foi possível finalizar");
        toastr["success"](r.mensagem || "Lote finalizado.", "Sucesso");
        $janela.modal("hide");
        aoConcluir();
    });

    return {
        finalizar,
        estornar: async (lote) => {
            const feito = await confirmarEGravar({
                titulo: "Estornar a finalização?", html: `Os títulos a pagar do lote <b>${escapar(lote)}</b> são excluídos e ele volta a ficar em aberto. Com título pago ou agrupado, nada é gravado.`, botao: "Estornar", perigo: true,
                metodo: "POST", rota: `${ROTA}/${lote}/estornar`, falha: "Não foi possível estornar",
            });
            if (feito) aoConcluir();
        },
        excluir: async (lote) => {
            const feito = await confirmarEGravar({
                titulo: "Excluir o lote?", html: `Todas as comissões do lote <b>${escapar(lote)}</b> são excluídas. Os itens apurados continuam e podem entrar em outro lote.`, botao: "Excluir o lote", perigo: true,
                metodo: "DELETE", rota: `${ROTA}/${lote}`, falha: "Não foi possível excluir",
            });
            if (feito) aoExcluir();
        },
    };
}
