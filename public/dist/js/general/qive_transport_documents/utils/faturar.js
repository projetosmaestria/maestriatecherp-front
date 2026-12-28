import { escapar } from "../../../helpers/acoes_registro.js";
import { lancarCte } from "../../../sales/received_documents/utils/lancar_cte.js";

/*
 * "Faturar selecionados" dos Conhecimentos de Transporte Qive: a mesma janela "Lançar o frete" de Documentos fiscais
 * recebidos, com o XML da Qive (POST /cte_qive/lancar/conferir e /cte_qive/lancar). Exige também a 032.01.
 */

const LIMITE = 50; // o mesmo da API (services/compra/documento_recebido/cte.js)
const aviso = () => $(".tela").data("aviso-faturar") || "";

/** Botão do rodapé da prévia (vazio quando já faturado). */
export const botaoFaturar = (r) => (r.nota_sax ? "" : `<a href="#" ${aviso() ? `data-sem-permissao="${escapar(aviso())}"` : `data-faturar-qive="${escapar(r.chave)}"`} class="btn btn-primary"><i class="fas fa-file-import mr-1"></i>Lançar o frete</a>`);

/** docs: linhas da grid; consulta: os filtros da consulta na Qive; aoConcluir() quando algum foi lançado. */
export async function faturar(docs, consulta, aoConcluir) {
    const aptos = docs.filter((d) => !d.nota_sax);
    const informar = (text) => Swal.fire({ icon: "info", title: "Lançar o frete", text, confirmButtonText: "Entendi" });
    if (!aptos.length) { informar(docs.length === 1 ? "O conhecimento já foi faturado no Maestria ERP." : "Os conhecimentos selecionados já foram faturados no Maestria ERP."); return; }
    if (aptos.length > LIMITE) { informar(`Lance até ${LIMITE} CT-e por vez.`); return; }
    if (aptos.length < docs.length) toastr["info"](`${docs.length - aptos.length} selecionado(s) já faturado(s) no Maestria ERP ficam de fora.`);
    await lancarCte(aptos.map((d) => ({ id: d.chave })), aoConcluir, { rota: "/cte_qive/lancar", corpo: { consulta } });
}
