import { itensMenu as montarItens, listaPaginada, escapar, moeda, dataBr, base } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" da composição de outras despesas (linha da listagem). O desktop não tem menu de contexto nesta
 * consulta; a ação aprovada é a consulta do uso. Sem a permissão o item aparece e o clique mostra o aviso
 * (data-aviso-<ação> da .tela); a API confere de novo:
 *   Faturamentos que usam esta despesa   033.01   janela com os faturamentos e o valor da despesa em cada um
 */

const registros = new Map();
export function lembrar(r) {
    if (!r || r.codigo === undefined) return;
    registros.set(String(r.codigo), { ...(registros.get(String(r.codigo)) || {}), ...r });
}

const GRUPOS = [
    ["Consultar", [
        ["faturamentos", "fa-file-invoice", "Faturamentos que usam esta despesa"],
    ]],
];

export function itensMenu(r) {
    lembrar(r);
    return montarItens(GRUPOS, { atributo: "acao-despesa", codigo: r.codigo });
}

function linhaFaturamento(f) {
    const numero = `${f.numero ? f.numero.toLocaleString("pt-BR", { useGrouping: false }) : "—"}${f.serie ? `<span class="grid-subtitulo"> série ${f.serie}</span>` : ""}`;
    const cancelada = f.cancelada ? ' <span class="badge badge-secondary">Cancelada</span>' : "";
    return `<tr>
        <td class="text-nowrap"><a href="${base()}/financial/billings/view/${encodeURIComponent(f.codigo)}" target="_blank" rel="noopener">${numero}</a>${cancelada}</td>
        <td class="text-nowrap">${dataBr(f.data_emissao) || "—"}</td>
        <td><div class="grid-titulo">${escapar(f.nome) || "—"}</div><div class="grid-subtitulo">${escapar(f.tipo_destinatario)} · empresa ${f.filial}</div></td>
        <td class="text-right grid-numero">${moeda(f.valor)}</td>
        <td class="text-right grid-numero">${moeda(f.outras_despesas)}</td>
    </tr>`;
}

function executar(acao, r) {
    if (acao !== "faturamentos") return;
    listaPaginada({
        titulo: "Faturamentos que usam a despesa",
        subtitulo: escapar(r.descricao || ""),
        url: `/composicao_despesa/${encodeURIComponent(r.codigo)}/faturamentos`,
        cabecalho: [["Nota"], ["Emissão"], ["Cliente / fornecedor"], ["Valor da despesa", true], ["Outras despesas da nota", true]],
        desenhar: linhaFaturamento,
        vazio: "Nenhum faturamento (das empresas liberadas a você) usa esta despesa.",
        resumo: (d) => `${Number(d.total).toLocaleString("pt-BR")} faturamento${d.total === 1 ? "" : "s"} · ${moeda(d.valor_total)} nesta despesa`,
    });
}

export function ligarAcoes() {
    $(document).on("click", "[data-acao-despesa]", function (e) {
        e.preventDefault();
        const r = registros.get(String($(this).data("codigo"))) || { codigo: $(this).data("codigo") };
        executar($(this).data("acao-despesa"), r);
    });
}
