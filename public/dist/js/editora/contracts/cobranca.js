import { escapar, moeda, dataBr } from "../../helpers/acoes_registro.js";
import { executarAcao } from "../../financial/collections/utils/acoes.js";

/*
 * Boleto, boleto por e-mail, duplicata e recibo dos títulos do contrato: escolhe os títulos e usa as mesmas ações de
 * Financeiro > Cobrança (financial/collections/utils/acoes.js).
 */

const DOCUMENTOS = {
    boleto: { titulo: "Boleto", botao: "Gerar boleto", serve: (p) => p.situacao !== "RECEBIDA", vazio: "Não há parcela em aberto com título neste contrato." },
    "enviar-boleto": { titulo: "Enviar o boleto por e-mail", botao: "Continuar", serve: (p) => p.situacao !== "RECEBIDA", vazio: "Não há parcela em aberto com título neste contrato." },
    duplicata: { titulo: "Duplicata", botao: "Gerar duplicata", serve: () => true, vazio: "As parcelas deste contrato ainda não têm título. O título é gerado ao faturar." },
    recibo: { titulo: "Recibo", botao: "Gerar recibo", serve: (p) => p.situacao === "RECEBIDA", vazio: "Nenhuma parcela deste contrato foi recebida." },
};

export async function emitirCobranca(acao, contrato, aoConcluir) {
    const documento = DOCUMENTOS[acao];
    const parcelas = contrato.parcelas.filter((p) => p.titulo && documento.serve(p));
    if (!parcelas.length) return Swal.fire({ icon: "info", title: documento.titulo, text: documento.vazio });
    const vencida = parcelas.some((p) => p.situacao === "VENCIDA");
    const linhas = parcelas.map((p, i) => `<div class="custom-control custom-checkbox text-left py-1">
        <input type="checkbox" class="custom-control-input cb-titulo" id="cb_${p.titulo}" value="${p.titulo}" ${(vencida ? p.situacao === "VENCIDA" : !i) ? "checked" : ""}>
        <label class="custom-control-label" for="cb_${p.titulo}">${escapar(p.parcela)}ª parcela, ${dataBr(p.vencimento)}, ${moeda(p.valor)} <span class="text-muted">${escapar(p.documento)}</span></label></div>`).join("");
    const r = await Swal.fire({
        title: documento.titulo, html: `<p class="text-left">Contrato ${escapar(contrato.codigo)}. Escolha os títulos:</p>${linhas}`, showCancelButton: true, confirmButtonText: documento.botao, cancelButtonText: "Voltar",
        preConfirm: () => {
            const escolhidos = $(".cb-titulo:checked").toArray().map((c) => Number(c.value));
            if (!escolhidos.length) Swal.showValidationMessage("Escolha ao menos um título.");
            return escolhidos.length ? escolhidos : false;
        },
    });
    if (!r.isConfirmed) return;
    const titulos = parcelas.filter((p) => r.value.includes(Number(p.titulo))).map((p) => ({ codigo: p.titulo, filial: contrato.empresa, valor: p.valor }));
    executarAcao(acao, titulos, aoConcluir);
}
