import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu, escapar, base, abrirTelaFiltrada } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { abrirDarfs, gerarDarfNotas } from "../../darf_cbs/darf.js";

/*
 * "Mais ações" da linha e da prévia: nota no Maestria ERP, documento recebido, reler o XML, marcar sem direito a crédito e o
 * DARF das notas do fornecedor (gerar com 1052.07 e ver o DARF desta nota).
 */

export function menuAcoes(r) {
    const semNota = r.nota ? "" : "Esta nota não está lançada no Maestria ERP.";
    return itensMenu([
        ["Documento", [
            ["previa", "fa-columns", "Ver prévia"],
            ["nota", "fa-file-invoice", "Abrir a nota no Maestria ERP", { indisponivel: semNota }],
            ["recebido", "fa-inbox", "Ver em Documentos fiscais recebidos", { indisponivel: r.chave ? "" : "O documento não tem chave de acesso." }],
            ["reler", "fa-sync-alt", "Ler o XML de novo", { indisponivel: semNota }],
        ]],
        ["Crédito", [r.sem_direito_manual
            ? ["desmarcar", "fa-undo", "Desfazer o \"sem direito\"", { permissao: "marcar" }]
            : ["marcar", "fa-ban", "Marcar sem direito a crédito", { permissao: "marcar" }]]],
        ["DARF da CBS", [
            ["gerar_darf", "fa-file-invoice-dollar", "Gerar DARF desta nota", { permissao: "gerar_darf", indisponivel: r.situacao === "AGUARDANDO_FORNECEDOR" || r.situacao === "A_APROPRIAR" ? "" : "Só para nota com CBS aguardando o fornecedor." }],
            ["darf", "fa-list", "DARF desta nota", { indisponivel: r.chave ? "" : "O documento não tem chave de acesso." }],
        ]],
    ], { atributo: "acao-credito", codigo: r.id });
}

async function enviar(corpo) {
    const r = await api_requisicao("POST", "/credito_ibscbs/sem_direito", corpo);
    if (!r.ok) { avisarErroApi(r, "Não foi possível marcar"); return false; }
    toastr["success"](r.dados.message);
    return true;
}

/** Marca os documentos (pede o motivo). Devolve true quando gravou. */
export async function marcarSemDireito(docs) {
    const aviso = avisoPermissao("marcar");
    if (aviso) { Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8" }); return false; }
    const r = await Swal.fire({
        title: "Marcar sem direito a crédito", input: "textarea", inputPlaceholder: "Ex.: compra para uso pessoal dos sócios", inputAttributes: { maxlength: 255, "aria-label": "Motivo" },
        inputLabel: docs.length === 1 ? `Motivo para a nota ${docs[0].numero} de ${docs[0].emitente}` : `Motivo para os ${docs.length} documentos`,
        footer: '<span class="small text-muted">O crédito esperado passa a ser zero nos dois tributos. A marcação não altera a apuração na Receita.</span>',
        showCancelButton: true, confirmButtonText: "Marcar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
        preConfirm: (v) => { const t = String(v || "").trim(); if (t.length < 5) { Swal.showValidationMessage("Informe o motivo (pelo menos 5 letras)."); return false; } return t; },
    });
    return r.isConfirmed ? enviar({ ids: docs.map((d) => d.id), marcar: true, motivo: r.value }) : false;
}

async function desmarcar(d) {
    const r = await Swal.fire({
        icon: "question", title: "Desfazer a marcação?", html: `A nota ${escapar(d.numero)} volta a ter o crédito calculado pelo XML.<p class="small text-muted mt-2 mb-0">Motivo atual: ${escapar(d.sem_direito_motivo)}</p>`,
        showCancelButton: true, confirmButtonText: "Desfazer", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
    });
    return r.isConfirmed && enviar({ ids: [d.id], marcar: false });
}

async function reler(d) {
    const r = await api_requisicao("POST", "/credito_ibscbs/reler", { ids: [d.id] });
    if (!r.ok) { avisarErroApi(r, "Não foi possível ler o XML"); return false; }
    toastr["success"](r.dados.message);
    return true;
}

export function ligarAcoes({ registro, abrirPrevia, aoConcluir }) {
    $(document).on("click", "[data-acao-credito]", async function (e) {
        e.preventDefault();
        const id = String($(this).data("codigo"));
        const d = registro(id);
        if (!d) return;
        switch ($(this).data("acao-credito")) {
            case "previa": abrirPrevia(id); return;
            case "nota": location.href = `${base()}/financial/billings/view/${d.nota}`; return;
            case "recebido":
                abrirTelaFiltrada({
                    chave: "documentos_recebidos", rota: "sales/received_documents", condicao: { op: "E", itens: [{ campo: "chave", operador: "contem", valor: d.chave }] },
                    filtros: { texto: "", empresa: "", tipo: "", manifesto: "todas", de: "", ate: "" },
                });
                return;
            case "reler": if (await reler(d)) aoConcluir(); return;
            case "marcar": if (await marcarSemDireito([d])) aoConcluir(); return;
            case "gerar_darf": gerarDarfNotas({ ids: [d.id], aoConcluir }); return;
            case "darf": abrirDarfs({ tipo: "ADQUIRENTE", chave: d.chave }); return;
            case "desmarcar": if (await desmarcar(d)) aoConcluir(); return;
            default:
        }
    });
}
