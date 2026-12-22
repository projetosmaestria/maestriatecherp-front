import { avisarBloqueados } from "../../general/sales_contracts/utils/acoes.js";
import { abrirFaturamento } from "../../general/sales/utils/faturar_pedido.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { escapar } from "../../helpers/acoes_registro.js";
import { confirmarEGravar, COR_PERIGO } from "../comum.js";
import { carregarContrato, verDetalhes } from "./detalhe.js";
import { emitirCobranca } from "./cobranca.js";

/* Ações próprias do contrato da Editora: os itens data-acao-editora do menu (menu.js). */

const ROTA = "/editora/contratos";

const autorizar = ({ codigo, cliente_nome: cliente }, aoConcluir) => confirmarEGravar({
    titulo: "Autorizar pedido de faturamento?", html: `O contrato <b>${escapar(codigo)}</b> de ${escapar(cliente)} passa a pedido aprovado e pode ser faturado.`, botao: "Autorizar",
    metodo: "POST", rota: `${ROTA}/${codigo}/autorizar`, falha: "Não foi possível autorizar",
}).then((feito) => { if (feito) aoConcluir(); });

const faturar = ({ codigo, cliente_nome: cliente }, aoConcluir) => abrirFaturamento(codigo, aoConcluir, { rota: `${ROTA}/${codigo}/faturar`, titulo: `Faturar o contrato ${codigo}`, subtitulo: cliente, botao: "Faturar", concluido: "Contrato faturado" });

async function excluir({ codigo }, aoExcluir, exigeMotivo) {
    const r = await Swal.fire({
        icon: "warning", title: "Excluir o contrato?", html: `O contrato <b>${escapar(codigo)}</b> é excluído com os itens, as parcelas e os títulos em aberto.`, showCancelButton: true, confirmButtonText: "Excluir", confirmButtonColor: COR_PERIGO, cancelButtonText: "Voltar", focusCancel: true,
        ...(exigeMotivo ? { input: "textarea", inputLabel: "Motivo da exclusão", inputAttributes: { maxlength: 500 }, inputValidator: (v) => (String(v || "").trim().length < 10 ? "Informe o motivo, com pelo menos 10 caracteres." : undefined) } : {}),
    });
    if (!r.isConfirmed) return;
    const g = await api_requisicao("DELETE", `/pedidos_venda/${codigo}`, exigeMotivo ? { motivo: String(r.value || "").trim() } : null);
    if (g.ok) {
        toastr["success"](g.mensagem || "Contrato excluído.", "Sucesso");
        return aoExcluir();
    }
    return g.status === 409 ? avisarBloqueados((g.dados && g.dados.bloqueados) || [], g.mensagem) : avisarErroApi(g, "Não foi possível excluir");
}

/** Liga os itens do menu. aoConcluir: recarrega a grid e a prévia; aoExcluir: fecha a prévia e recarrega a grid. */
export function ligarAcoesEditora({ regras, aoConcluir, aoExcluir }) {
    const acoes = {
        autorizar: (c) => autorizar(c, aoConcluir),
        faturar: (c) => faturar(c, aoConcluir),
        excluir: (c) => excluir(c, aoExcluir, regras().motivo_exclusao_reprovacao),
        ...Object.fromEntries(["boleto", "enviar-boleto", "duplicata", "recibo"].map((acao) => [acao, (c) => emitirCobranca(acao, c, aoConcluir)])),
    };
    $(document).on("click", "[data-acao-editora]", async function (e) {
        e.preventDefault();
        const { acaoEditora, codigo } = this.dataset;
        if (acaoEditora === "detalhes") return verDetalhes(codigo);
        try {
            acoes[acaoEditora](await carregarContrato(codigo));
        } catch (r) { avisarErroApi(r, "Não foi possível abrir o contrato"); }
    });
}
