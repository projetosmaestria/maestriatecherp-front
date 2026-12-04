import { escapar, moeda, dataBr, base, itensMenu as montarItens, janela, consultar, falhou, tabela, listaPaginada } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { renderizar } from "../../../helpers/historico.js";

/*
 * Menu "Mais ações" da comissão (linha da grid e prévia), com o que o menu da tela do SAX desktop oferece e faz sentido
 * na web: abrir o faturamento e o título a receber, ver os títulos a pagar do pagamento, o histórico de alterações e as
 * ações da própria comissão (liberar, bloquear, ajustar, gerar e estornar pagamento). Só aparecem os itens que valem
 * para a situação da comissão; sem a permissão o item aparece e o clique mostra o aviso (data-aviso-<ação> da .tela).
 *
 *   itensMenu(r)                      HTML dos itens
 *   ligarAcoesComissao({ executar })  executar(acao, [codigo]) roda as ações de gravação (utils/lote.js)
 */

const comissoes = new Map();
export function lembrar(r) {
    if (!r || r.codigo === undefined) return;
    comissoes.set(String(r.codigo), { ...(comissoes.get(String(r.codigo)) || {}), ...r });
}
export const lembrada = (codigo) => comissoes.get(String(codigo)) || { codigo };

const temHistorico = () => String($(".tela").data("historico")) === "1";

export function itensMenu(r) {
    lembrar(r);
    const s = r.selos || {};
    const consultar = [];
    if (!s.faturamento_excluido) consultar.push(["faturamento", "fa-file-invoice", "Abrir o faturamento"]);
    if (Number(r.titulo_receber) > 0 && !s.titulo_excluido) consultar.push(["receber", "fa-hand-holding-usd", "Abrir o título a receber"]);
    if (s.paga) consultar.push(["pagar_titulo", "fa-file-invoice-dollar", "Títulos a pagar do pagamento"]);
    // Comissões por item (produtos e serviços): consulta sempre; edição só sem pagamento (a janela explica)
    if (!s.faturamento_excluido) consultar.push(["itens", "fa-list-ol", "Comissões por item"]);
    if (temHistorico()) consultar.push(["historico", "fa-history", "Histórico de alterações"]);

    const acoes = [];
    if (!s.paga) {
        if (r.liberado === "S") acoes.push(["bloquear", "fa-lock", "Bloquear"]);
        else acoes.push(["liberar", "fa-unlock", "Liberar"]);
        acoes.push(["ajustar", "fa-percentage", "Ajustar % / valor"]);
        if (r.selecionavel) acoes.push(["pagar", "fa-money-check-alt", "Gerar pagamento"]);
    } else {
        acoes.push(["estornar", "fa-undo", "Estornar pagamento"]);
    }
    const grupos = [["Consultar", consultar], ["Ações", acoes]].filter(([, itens]) => itens.length);
    return montarItens(grupos, { atributo: "acao-comissao", codigo: r.codigo });
}

const titulo = (r) => `Comissão ${escapar(r.codigo)}${r.vendedor_nome ? ` · ${escapar(r.vendedor_nome)}` : ""}`;

/** Link para outra tela, ou o aviso "Acesso Negado" quando falta a permissão (data-aviso-<acao> da .tela). */
export function linkTela(href, acao, texto, extra = "") {
    const aviso = avisoPermissao(acao);
    return aviso ? `<a href="#" data-sem-permissao="${escapar(aviso)}" ${extra}>${texto}</a>` : `<a href="${href}" ${extra}>${texto}</a>`;
}

export function abrirFaturamento(r, novaAba = false) {
    if (r.selos && r.selos.faturamento_excluido) return toastr["info"]("O faturamento desta comissão foi excluído.");
    const aviso = avisoPermissao("faturamento");
    if (aviso) return Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
    const url = `${base()}/financial/billings/view/${encodeURIComponent(r.nota)}`;
    if (novaAba) window.open(url, "_blank", "noopener");
    else location.href = url;
    return undefined;
}

export const linhaTituloPagar = (t) => `<tr>
    <td>${linkTela(`${base()}/financial/payments/view/${encodeURIComponent(t.codigo)}`, "pagar_titulo", `Título ${escapar(t.codigo)}`, 'target="_blank" rel="noopener"')}
        <div class="grid-subtitulo">${escapar(t.documento || "")}${t.parcela ? ` · parcela ${escapar(t.parcela)}` : ""}</div></td>
    <td>${escapar(t.fornecedor_nome || "")}</td>
    <td class="text-nowrap">${dataBr(t.vencimento)}</td>
    <td class="text-right grid-numero">${moeda(t.valor)}</td>
    ${t.bloqueio !== undefined ? `<td>${t.bloqueio ? `<span class="badge badge-danger">Não pode ser excluído</span><div class="grid-subtitulo">${escapar(t.bloqueio)}</div>` : '<span class="badge badge-light border">Em aberto</span>'}</td>` : ""}
</tr>`;

async function titulosPagar(r) {
    const $m = janela("Títulos a pagar do pagamento", titulo(r), "modal-lg");
    let d;
    try { d = await consultar(`/comissao_gerenciador/${encodeURIComponent(r.codigo)}/resumo`); } catch (e) { return falhou($m, e); }
    const lista = d.titulos_pagar || [];
    $m.find(".modal-body").html(`
        <p class="ajuda mt-0">Títulos gerados no contas a pagar pelo pagamento desta comissão${d.comissao && d.comissao.data_pgto ? ` em ${dataBr(d.comissao.data_pgto)}` : ""}. Um pagamento pode reunir várias comissões do mesmo vendedor.</p>
        ${tabela([["Título"], ["Fornecedor"], ["Vencimento"], ["Valor", 1]], lista.map(linhaTituloPagar), "Nenhum título a pagar ligado a esta comissão (pagamento gerado fora do gerenciador ou título já excluído).")}`);
    return undefined;
}

function historico(r) {
    listaPaginada({
        titulo: "Histórico de alterações",
        subtitulo: titulo(r),
        url: `/log_alteracao/?tabela=comis_pgto&registro_id=${encodeURIComponent(r.codigo)}`,
        desenhar: (item) => `<ul class="historico-lista mb-2">${renderizar(item)}</ul>`,
        vazio: "Nenhuma alteração registrada pelo Maestria ERP para esta comissão.",
    });
}

export function ligarAcoesComissao({ executar }) {
    $(document).on("click", "[data-acao-comissao]", function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-comissao");
        const r = lembrada($(this).data("codigo"));
        switch (acao) {
            case "faturamento": abrirFaturamento(r, true); break;
            case "receber":
                window.open(`${base()}/financial/receipts/view/${encodeURIComponent(r.titulo_receber)}`, "_blank", "noopener"); break;
            case "pagar_titulo": titulosPagar(r); break;
            case "historico": historico(r); break;
            default: executar(acao, [String(r.codigo)]); break;
        }
    });
}
