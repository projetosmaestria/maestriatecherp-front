import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu, escapar, moeda, base } from "../../../helpers/acoes_registro.js";

/*
 * Ações do desconto de duplicatas (botões do desktop): efetuar, estornar, excluir (o efetuado é estornado antes), borderô
 * e relatório em PDF, editar. Permissões pelos data-aviso-* da .tela; a API confere de novo.
 */

export function menuAcoes(d) {
    const acoes = [];
    if (d.situacao === "A") acoes.push(["efetuar", "fa-check-double", "Efetuar desconto"]);
    if (d.situacao === "D") acoes.push(["estornar", "fa-undo", "Estornar desconto"]);
    if (d.situacao === "A") acoes.push(["alterar", "fa-pen", "Editar"]);
    const imprimir = [["imprimir", "fa-file-pdf", "Borderô (PDF)"], ["imprimir-relatorio", "fa-list", "Relatório do desconto (PDF)"]];
    return itensMenu([["Desconto", acoes], ["Imprimir", imprimir], ["Remover", [["excluir", "fa-trash-alt", "Excluir"]]]].filter(([, i]) => i.length), { atributo: "desconto-acao", codigo: d.codigo });
}

export function imprimir(codigo, tipo) {
    window.open(`${base()}/financial/bill_discounts/${tipo === "relatorio" ? "relatorio" : "bordero"}/${codigo}`, "_blank");
}

/** Efetua o desconto (confirma e avisa títulos sem juros, como o desktop). Devolve true quando efetuou. */
export async function efetuar(d) {
    const semJuros = d.resumo ? d.resumo.sem_juros : 0;
    const ok = await Swal.fire({
        icon: "question", title: `Efetuar o desconto nº ${d.codigo}`, showCancelButton: true, confirmButtonText: "Efetuar", cancelButtonText: "Cancelar", confirmButtonColor: "#16a34a",
        html: `${semJuros ? `<div class="alert alert-warning py-1 small">Há ${semJuros} título(s) sem valor de juros.</div>` : ""}
            Cada título entra como crédito na conta <b>${escapar(d.conta_nome || d.conta)}</b>${d.encargos > 0 ? ` e os juros e encargos (${moeda(d.encargos)}) viram títulos a pagar já pagos em nome do fornecedor` : ""}.
            Valor líquido: <b>${moeda(d.valor_dinheiro)}</b>.`,
    });
    if (!ok.isConfirmed) return false;
    const r = await api_requisicao("POST", `/desconto_duplicata/${d.codigo}/efetuar`, {});
    if (!r.ok) { avisarErroApi(r, "Efetuar desconto"); return false; }
    toastr["success"]("Desconto efetuado com sucesso.");
    return true;
}

export async function estornar(d) {
    const ok = await Swal.fire({
        icon: "warning", title: `Estornar o desconto nº ${d.codigo}`, showCancelButton: true, confirmButtonText: "Estornar", cancelButtonText: "Cancelar", confirmButtonColor: "#d97706",
        html: "Os créditos dos títulos e os pagamentos dos juros e encargos são excluídos da conta, e o desconto volta a ficar aberto (os títulos continuam no desconto).",
    });
    if (!ok.isConfirmed) return false;
    const r = await api_requisicao("POST", `/desconto_duplicata/${d.codigo}/estornar`, {});
    if (!r.ok) { avisarErroApi(r, "Estornar desconto"); return false; }
    toastr["success"]("Desconto estornado com sucesso.");
    return true;
}

/** Exclui um ou vários (tudo ou nada). `efetuado`: algum já foi efetuado (será estornado antes). */
export async function excluir(ids, descricao, efetuado = false) {
    const ok = await Swal.fire({
        icon: "warning", title: "Excluir desconto", showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar", confirmButtonColor: "#dc3545",
        html: `Deseja excluir ${escapar(descricao)}?${efetuado ? '<br><br><span class="small"><b>Atenção:</b> desconto já efetuado é estornado (créditos e pagamentos excluídos da conta) e depois excluído.</span>' : ""}
            <br><br><span class="small">Os títulos voltam a ficar livres para outro desconto.</span>`,
    });
    if (!ok.isConfirmed) return false;
    const r = await api_requisicao("DELETE", `/desconto_duplicata/${ids.join(",")}`);
    if (!r.ok) { avisarErroApi(r, "Excluir desconto"); return false; }
    toastr["success"](r.dados.message);
    return true;
}

export function ligarAcoes({ registro, aoConcluir }) {
    $(document).on("click", "[data-desconto-acao]", async function (e) {
        e.preventDefault();
        const acao = $(this).data("desconto-acao");
        const codigo = $(this).data("codigo");
        if (acao === "imprimir") return imprimir(codigo, "bordero");
        if (acao === "imprimir-relatorio") return imprimir(codigo, "relatorio");
        if (acao === "alterar") { location.href = `${base()}/financial/bill_discounts/edit/${codigo}`; return; }
        // Efetuar precisa do resumo (títulos sem juros): lê o detalhe
        let d = registro(codigo);
        if (acao === "efetuar") {
            const r = await api_requisicao("GET", `/desconto_duplicata/${codigo}`);
            if (!r.ok) return avisarErroApi(r, "Desconto");
            d = r.dados;
        }
        if (acao === "efetuar" && (await efetuar(d))) aoConcluir();
        if (acao === "estornar" && (await estornar(d))) aoConcluir();
        if (acao === "excluir" && (await excluir([codigo], `o desconto ${codigo}`, d && d.situacao === "D"))) aoConcluir();
    });
}
