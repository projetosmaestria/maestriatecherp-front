import { itensMenu, base, listaPaginada, escapar } from "../../../helpers/acoes_registro.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";

/*
 * Menu "Mais ações" de Compras > Estoque > Acertos MPT (linha da grid e visualização). A consulta do desktop
 * (AcertosSaldos.pas) não tem menu de contexto; os itens são os aprovados no levantamento: abrir o movimento e a nota,
 * o cadastro do cliente/fornecedor e do produto, os movimentos daquele cliente/fornecedor no produto (com o saldo) e
 * o Estornar (novo acerto no sentido oposto, 324.02; só acerto manual). Sem a permissão de um item (data-aviso-<ação>
 * na .tela) ele aparece e o clique mostra o aviso.
 */

const qtd = (v) => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 4 });
const dataBr = (d) => (d ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
const nomeTipo = (r) => (r.cli_for === "F" ? "fornecedor" : "cliente");

/** HTML dos itens do menu para um movimento (linha da API). */
export function menuAcoes(r) {
    const movimento = [["ver", "fa-eye", "Abrir o movimento"]];
    if (r.origem === "nota") movimento.push(["nota", "fa-file-invoice", `Abrir a nota ${escapar(r.nota || r.nota_codigo)}`]);
    if (r.origem !== "nota") {
        const motivo = r.estornado_por ? `Este acerto já foi estornado pelo acerto ${r.estornado_por}.` : r.estorno_de ? `Este acerto é o estorno do acerto ${r.estorno_de}: lance um novo acerto se precisar.` : "";
        movimento.push(["estornar", "fa-undo", "Estornar acerto", motivo ? { indisponivel: motivo } : {}]);
    }
    return itensMenu([
        ["Movimento", movimento],
        [r.cli_for === "F" ? "Fornecedor" : "Cliente", [
            ["terceiro", r.cli_for === "F" ? "fa-truck" : "fa-user", `Abrir cadastro do ${nomeTipo(r)}`, { permissao: r.cli_for === "F" ? "fornecedor" : "cliente" }],
            ["movimentos", "fa-exchange-alt", `Movimentos e saldo deste ${nomeTipo(r)} no produto`],
        ]],
        ["Produto", [["produto", "fa-box", "Abrir cadastro do produto"]]],
    ], { atributo: "acao-mpt", codigo: r.codigo });
}

/** Janela com os movimentos de um cliente/fornecedor num produto e o saldo (entradas − saídas). */
export function mostrarMovimentos({ cli_for, cod_cli_for, terceiro_nome, produto, produto_descricao }) {
    listaPaginada({
        titulo: `Movimentos MPT de ${escapar(terceiro_nome || cod_cli_for)}`,
        subtitulo: `${escapar(produto)} - ${escapar(produto_descricao || "")}`,
        url: `/acerto_mpt/?${new URLSearchParams({ cli_for, cod_cli_for, produto, ordem: JSON.stringify([{ campo: "data", ordem: "desc" }]) })}`,
        cabecalho: [["Data"], ["E/S"], ["Quantidade", true], ["Origem"], ["Histórico"]],
        vazio: "Nenhum movimento.",
        desenhar: (m) => `<tr><td class="text-nowrap">${dataBr(m.data)} ${escapar(m.hora || "")}</td>
            <td>${m.ent_sai === "S" ? '<span class="badge badge-danger">Saída</span>' : '<span class="badge badge-success">Entrada</span>'}</td>
            <td class="text-right text-nowrap">${m.ent_sai === "S" ? "−" : "+"} ${qtd(m.quantidade)} ${escapar(m.unidade)}</td>
            <td class="text-nowrap">${m.origem === "nota" ? `<a href="${base()}/financial/billings/view/${escapar(m.nota_codigo)}">NF ${escapar(m.nota || m.nota_codigo)}</a>` : `<a href="${base()}/purchase/mpt_adjustments/view/${escapar(m.codigo)}">Acerto ${escapar(m.codigo)}</a>`}</td>
            <td>${escapar(m.historico)}</td></tr>`,
        resumo: (d) => `${Number(d.total).toLocaleString("pt-BR")} movimento${d.total === 1 ? "" : "s"}`,
    });
    // Saldo no rodapé (mesma regra da tela: entradas − saídas)
    api_requisicao("GET", `/acerto_mpt/saldos?${new URLSearchParams({ cli_for, cod_cli_for, produto, saldo: "todos" })}`).then((r) => {
        const s = r.ok && r.dados.data && r.dados.data[0];
        if (s) $("#modal-acao-registro .modal-footer").prepend(`<div class="mr-auto">Saldo: <b class="${Number(s.saldo) < 0 ? "text-danger" : ""}">${qtd(s.saldo)}</b> ${escapar(s.unidade || "")} <small class="text-muted">(entradas ${qtd(s.entradas)} − saídas ${qtd(s.saidas)})</small></div>`);
    });
}

/** Estorno: pede o motivo e grava um novo acerto no sentido oposto (POST /acerto_mpt/:codigo/estornar). */
export async function estornarAcerto(r, aoConcluir) {
    const oposto = r.ent_sai === "S" ? "entrada" : "saída";
    const confirmacao = await Swal.fire({
        icon: "question",
        title: `Estornar o acerto ${escapar(r.codigo)}?`,
        html: `<p class="mb-2">Será lançado um novo acerto de <b>${oposto}</b> de <b>${qtd(r.quantidade)} ${escapar(r.unidade || "")}</b> de
            ${escapar(r.produto)} - ${escapar(r.produto_descricao || "")} para o ${nomeTipo(r)} ${escapar(r.terceiro_nome || r.cod_cli_for)}.
            O acerto original continua no histórico, marcado como estornado. O estoque não muda: se este acerto também acertou o estoque, estorne o acerto de estoque na tela própria.</p>`,
        input: "textarea",
        inputLabel: "Motivo do estorno",
        inputPlaceholder: "Ex.: lançado no cliente errado",
        inputAttributes: { maxlength: 200, "aria-label": "Motivo do estorno" },
        showCancelButton: true,
        confirmButtonText: "Estornar",
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#375265",
        inputValidator: (v) => (!String(v || "").trim() ? "Informe o motivo do estorno." : undefined),
    });
    if (!confirmacao.isConfirmed) return;
    const res = await api_requisicao("POST", `/acerto_mpt/${r.codigo}/estornar`, { motivo: String(confirmacao.value || "").trim() });
    if (!res.ok) {
        avisarErroApi(res, "Não foi possível estornar");
        return;
    }
    const avisos = (res.dados.avisos || []).map((a) => `<li>${escapar(a)}</li>`).join("");
    await Swal.fire({
        icon: "success",
        title: "Acerto estornado",
        html: `${escapar(res.dados.message)}${avisos ? `<ul class="text-left small mt-2 mb-0">${avisos}</ul>` : ""}`,
        confirmButtonColor: "#375265",
    });
    if (aoConcluir) aoConcluir(res.dados.codigo);
}

/**
 * Liga os cliques do menu (grid e visualização). registro(codigo) devolve a linha da API (ou a promessa dela);
 * aoEstornar(novoCodigo) roda depois do estorno gravado.
 */
export function ligarAcoes({ registro, aoEstornar }) {
    $(document).on("click", "[data-acao-mpt]", async function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-mpt");
        const codigo = String($(this).data("codigo"));
        const r = (await registro(codigo)) || { codigo };
        switch (acao) {
            case "ver": location.href = `${base()}/purchase/mpt_adjustments/view/${codigo}`; return;
            case "nota": location.href = `${base()}/financial/billings/view/${r.nota_codigo}`; return;
            case "estornar": return estornarAcerto(r, aoEstornar);
            case "terceiro": location.href = `${base()}/general/${r.cli_for === "F" ? "providers" : "clients"}/view/${r.cod_cli_for}`; return;
            case "movimentos": return mostrarMovimentos(r);
            case "produto": location.href = `${base()}/general/products/view/${r.produto}`; return;
            default:
        }
    });
}
