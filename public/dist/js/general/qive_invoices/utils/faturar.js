import { escapar, base, moeda, dataBr, janela } from "../../../helpers/acoes_registro.js";

/*
 * "Faturar selecionadas" das Notas Fiscais Qive: cada NF-e é lançada na tela da nota de entrada, já com o XML da Qive
 * (GET /notas_qive/entrada), porque a transação e o de-para dos produtos são conferidos nota a nota. Com várias, a
 * janela lista as notas e abre uma por vez em outra aba. Exige também a 032.01.
 */

const aviso = () => $(".tela").data("aviso-faturar") || "";
const endereco = (chave, consulta) => `${base()}/financial/billings/entry_note?${new URLSearchParams({ qive: chave, empresa: consulta.empresa, tipo: consulta.tipo })}`;

/** Botão do rodapé da prévia (vazio quando já lançada). */
export const botaoFaturar = (r) => (r.nota_sax ? "" : `<a href="#" ${aviso() ? `data-sem-permissao="${escapar(aviso())}"` : `data-faturar-qive="${escapar(r.chave)}"`} class="btn btn-primary"><i class="fas fa-file-import mr-1"></i>Lançar a entrada</a>`);

const linha = (n, consulta) => `<div class="border rounded p-2 mb-2 d-flex flex-wrap justify-content-between align-items-center" style="gap:.5rem">
    <div style="min-width:0"><b>NF-e nº ${escapar(n.numero)}</b> · ${escapar(n.emitente)}
        <div class="grid-subtitulo">${escapar(dataBr(n.emissao))} · ${moeda(n.valor)}${n.fornecedor ? "" : " · fornecedor não cadastrado"}</div></div>
    <a class="btn btn-sm btn-primary" data-abrir-entrada href="${escapar(endereco(n.chave, consulta))}" target="_blank" rel="noopener"><i class="fas fa-file-import mr-1" aria-hidden="true"></i><span>Lançar a entrada</span></a>
</div>`;

/** docs: linhas da grid; consulta: os filtros da consulta na Qive; aoConcluir() ao fechar a janela, para reler o Maestria ERP. */
export function faturar(docs, consulta, aoConcluir) {
    const aptas = docs.filter((d) => !d.nota_sax);
    if (!aptas.length) {
        Swal.fire({ icon: "info", title: "Lançar a entrada", text: docs.length === 1 ? "A nota já foi lançada no Maestria ERP." : "As notas selecionadas já foram lançadas no Maestria ERP.", confirmButtonText: "Entendi" });
        return;
    }
    const fora = docs.length - aptas.length;
    const $m = janela(aptas.length === 1 ? "Lançar a entrada" : `Lançar a entrada de ${aptas.length} notas`, "Cada nota abre em outra aba, com o XML da Qive já carregado", "modal-lg");
    $m.find(".modal-body").html(`${fora ? `<div class="small text-muted mb-2">${fora} selecionada(s) já lançada(s) no Maestria ERP fica(m) de fora.</div>` : ""}${aptas.map((n) => linha(n, consulta)).join("")}`);
    let abriu = false;
    $m.on("click auxclick", "[data-abrir-entrada]", function () {
        abriu = true;
        $(this).removeClass("btn-primary").addClass("btn-light border").find("span").text("Abrir de novo");
    });
    $m.on("hidden.bs.modal", () => { if (abriu) aoConcluir(); });
}
