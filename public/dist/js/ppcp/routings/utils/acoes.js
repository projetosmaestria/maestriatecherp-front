import { escapar, dataBr, qtd, base, itensMenu as montarItens, listaPaginada, cartao } from "../../../helpers/acoes_registro.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";

/*
 * Menu "Mais ações" do roteiro (linha da listagem e prévia). A consulta de roteiros do desktop não tem menu de
 * contexto próprio; as ações vêm do que o cadastro do desktop oferece ("Copiar roteiro de...") e do uso do roteiro:
 *   - Ordens de produção geradas a partir do roteiro (GET /operacoes/:id/ordens, só das empresas liberadas);
 *   - Duplicar para outro produto (abre o "Novo roteiro" com as etapas deste; exige 1007.02);
 *   - Marcar como padrão do produto (POST /operacoes/:id/padrao; exige 1007.03). Avisa a tela com o evento
 *     "roteiro:alterado" para recarregar a grid e a prévia.
 */

const roteiros = new Map();
export function lembrar(r) {
    if (!r || r.codigo === undefined) return;
    roteiros.set(String(r.codigo), { ...(roteiros.get(String(r.codigo)) || {}), ...r });
}

const GRUPOS = [
    ["Consultar", [["ordens", "fa-industry", "Ordens de produção geradas"]]],
    ["Cadastro", [["alterar", "fa-star", "Marcar como padrão do produto"], ["novo", "fa-copy", "Duplicar para outro produto"]]],
];

export function itensMenu(r) {
    lembrar(r);
    return montarItens(GRUPOS, { atributo: "acao-roteiro", codigo: r.codigo });
}

const produtoDe = (r) => (typeof r.produto === "object" && r.produto ? r.produto.descricao : r.produto) || "";

export function ordens(r) {
    listaPaginada({
        titulo: "Ordens de produção geradas pelo roteiro",
        subtitulo: `${escapar(produtoDe(r))} · roteiro ${escapar(r.roteiro ?? "")}`,
        url: `/operacoes/${encodeURIComponent(r.codigo)}/ordens`,
        vazio: "Nenhuma ordem de produção foi gerada a partir deste roteiro (nas empresas liberadas para você).",
        resumo: (d) => `${d.total.toLocaleString("pt-BR")} ${d.total === 1 ? "ordem" : "ordens"} de produção · ${(d.abertas || 0).toLocaleString("pt-BR")} em aberto`,
        desenhar: (o) => cartao(
            `<strong>OP ${escapar(o.numero)} · ${qtd(o.quantidade)} un.</strong><span>${o.urgente ? '<span class="badge badge-danger mr-1">Urgente</span>' : ""}<span class="badge badge-${o.aberta ? "warning" : "success"}">${o.situacao}</span></span>`,
            `<div class="grid-subtitulo">Início ${dataBr(o.inicio) || "—"} · previsão ${dataBr(o.previsao) || "—"}${o.termino ? ` · encerrada em ${dataBr(o.termino)}` : ""}</div>
             <div class="grid-subtitulo">${o.finalizadas} de ${o.operacoes} operações finalizadas</div>`,
        ),
    });
}

async function marcarPadrao(r) {
    const ok = await Swal.fire({
        icon: "question", title: "Marcar como padrão?",
        text: `O roteiro ${r.roteiro ?? ""} passa a ser o usado ao gerar a OP de ${produtoDe(r) || "este produto"} quando nenhum outro for escolhido.`,
        showCancelButton: true, confirmButtonText: "Marcar", cancelButtonText: "Cancelar",
    });
    if (!ok.isConfirmed) return;
    const resultado = await api_requisicao("POST", `/operacoes/${encodeURIComponent(r.codigo)}/padrao`, {});
    if (!resultado.ok) { avisarErroApi(resultado, "Não foi possível marcar o roteiro padrão"); return; }
    toastr["success"](resultado.dados && resultado.dados.message ? resultado.dados.message : "Roteiro marcado como padrão.");
    document.dispatchEvent(new CustomEvent("roteiro:alterado", { detail: { codigo: r.codigo } }));
}

export function ligarAcoesRoteiro() {
    $(document).on("click", "[data-acao-roteiro]", function (e) {
        e.preventDefault();
        const r = roteiros.get(String($(this).data("codigo"))) || { codigo: $(this).data("codigo") };
        const acao = $(this).data("acao-roteiro");
        if (acao === "ordens") ordens(r);
        if (acao === "alterar") marcarPadrao(r);
        if (acao === "novo") location.href = `${base()}/ppcp/routings/create?copiar=${encodeURIComponent(r.codigo)}`;
    });
}
