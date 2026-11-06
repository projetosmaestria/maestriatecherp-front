import { escapar, dataBr, qtd, base, itensMenu as montarItens, listaPaginada, cartao } from "../../../helpers/acoes_registro.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";

/*
 * Menu "Mais ações" do roteiro (linha da listagem e prévia). A consulta de roteiros do desktop não tem menu de
 * contexto próprio; as ações vêm do que o cadastro do desktop oferece ("Copiar roteiro de...") e do uso do roteiro:
 *   - Ordens de produção geradas a partir do roteiro (GET /operacoes/:id/ordens, só das empresas liberadas);
 *   - Produtos que usam este roteiro (só no roteiro de grupo: produtos do grupo sem roteiro próprio, GET /operacoes/:id/produtos);
 *   - Duplicar para outro produto ou grupo (abre o "Novo roteiro" com as etapas deste; exige 1007.02);
 *   - Marcar como padrão do produto / do grupo (POST /operacoes/:id/padrao; exige 1007.03). Avisa a tela com o evento
 *     "roteiro:alterado" para recarregar a grid e a prévia.
 */

const roteiros = new Map();
export function lembrar(r) {
    if (!r || r.codigo === undefined) return;
    roteiros.set(String(r.codigo), { ...(roteiros.get(String(r.codigo)) || {}), ...r });
}

const ehGrupo = (r) => r.tipo === "G";

export function itensMenu(r) {
    lembrar(r);
    const consultar = [["ordens", "fa-industry", "Ordens de produção geradas"]];
    if (ehGrupo(r)) consultar.push(["produtos", "fa-boxes", "Produtos que usam este roteiro"]);
    const grupos = [
        ["Consultar", consultar],
        ["Cadastro", [["alterar", "fa-star", ehGrupo(r) ? "Marcar como padrão do grupo" : "Marcar como padrão do produto"], ["novo", "fa-copy", "Duplicar para outro produto ou grupo"]]],
    ];
    return montarItens(grupos, { atributo: "acao-roteiro", codigo: r.codigo });
}

/** Nome do que o roteiro atende: o produto ou "Grupo X". */
export function aplicaA(r) {
    if (ehGrupo(r)) return `Grupo ${typeof r.grupo === "object" && r.grupo ? r.grupo.nome : r.grupo_nome || ""}`.trim();
    return (typeof r.produto === "object" && r.produto ? r.produto.descricao : r.produto) || "";
}

export function ordens(r) {
    listaPaginada({
        titulo: "Ordens de produção geradas pelo roteiro",
        subtitulo: `${escapar(aplicaA(r))} · roteiro ${escapar(r.roteiro ?? "")}`,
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

/** Produtos do grupo que usam o roteiro de grupo ao gerar a OP (fabricados, ativos e sem roteiro próprio). */
export function produtos(r) {
    // A primeira página é pedida dentro de listaPaginada, antes de "lista" receber o retorno
    let lista = null;
    lista = listaPaginada({
        titulo: "Produtos que usam este roteiro",
        subtitulo: `${escapar(aplicaA(r))} · roteiro ${escapar(r.roteiro ?? "")}`,
        url: `/operacoes/${encodeURIComponent(r.codigo)}/produtos`,
        filtros: '<input type="search" class="form-control mb-2 ac-filtro-texto" placeholder="Buscar produto, referência ou código" autocomplete="off">',
        params: () => ({ texto: (lista && lista.$m.find(".ac-filtro-texto").val()) || "" }),
        vazio: "Nenhum produto usa este roteiro agora: os produtos fabricados do grupo têm roteiro próprio ou o grupo usa outro roteiro (o padrão do grupo ou o de menor número).",
        resumo: (d) => {
            const g = d.produtos_grupo || {};
            return `${d.total.toLocaleString("pt-BR")} produto${d.total === 1 ? "" : "s"} usa${d.total === 1 ? "" : "m"} este roteiro`
                + (g.com_proprio ? ` · ${g.com_proprio.toLocaleString("pt-BR")} do grupo ${g.com_proprio === 1 ? "tem" : "têm"} roteiro próprio e não ${g.com_proprio === 1 ? "usa" : "usam"}` : "");
        },
        desenhar: (p) => cartao(
            `<strong>${escapar(p.descricao || `Produto ${p.codigo}`)}</strong>`,
            `<div class="grid-subtitulo">Cód. ${escapar(p.codigo)}${p.referencia ? ` · Ref. ${escapar(p.referencia)}` : ""}</div>`,
        ),
    });
}

async function marcarPadrao(r) {
    const grupo = ehGrupo(r);
    const ok = await Swal.fire({
        icon: "question", title: grupo ? "Marcar como padrão do grupo?" : "Marcar como padrão?",
        text: grupo
            ? `O roteiro ${r.roteiro ?? ""} passa a ser o usado ao gerar a OP dos produtos do ${aplicaA(r) || "grupo"} que não têm roteiro próprio, quando nenhum outro for escolhido.`
            : `O roteiro ${r.roteiro ?? ""} passa a ser o usado ao gerar a OP de ${aplicaA(r) || "este produto"} quando nenhum outro for escolhido.`,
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
        if (acao === "produtos") produtos(r);
        if (acao === "alterar") marcarPadrao(r);
        if (acao === "novo") location.href = `${base()}/ppcp/routings/create?copiar=${encodeURIComponent(r.codigo)}`;
    });
}
