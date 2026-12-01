import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { escapar, dataBr, qtd, base, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";
import { tempoLegivel } from "./listagem.js";

/*
 * Prévia do roteiro na listagem (painel lateral, helpers/painel_detalhe.js), com os dados de GET /operacoes/:id/resumo:
 * produto (ou grupo de produtos, com os produtos que usam o roteiro), setor e os outros roteiros, as etapas na ordem (célula, recurso, ferramenta e tempos) e as
 * últimas ordens de produção geradas a partir dele (só das empresas liberadas para o usuário).
 */

export async function carregarResumo(codigo) {
    const r = await api_requisicao("GET", `/operacoes/${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");

function etapas(r) {
    if (!r.etapas.length) return '<p class="text-muted mb-0">Nenhuma etapa cadastrada.</p>';
    return `<ol class="pl-3 mb-0">${r.etapas.map((e) => `
        <li class="mb-2">
            <div class="font-weight-bold">${escapar(e.descricao)}</div>
            <div class="grid-subtitulo">${escapar(e.celula || `Célula ${e.cod_celula_ter}`)}${e.celula_externa ? ' <span class="badge badge-info">Terceirizada</span>' : ""} · ${escapar(e.recurso || `Recurso ${e.cod_recurso}`)}</div>
            ${e.ferramenta ? `<div class="grid-subtitulo"><i class="fas ${e.ferramenta_tipo === "C" ? "fa-boxes" : "fa-wrench"} fa-fw"></i> ${e.ferramenta_tipo === "C" ? "Conjunto: " : ""}${escapar(e.ferramenta_nome)}</div>` : ""}
            <div class="grid-subtitulo">${tempoLegivel(e.tempo_prev) ? `<i class="far fa-clock fa-fw"></i> ${tempoLegivel(e.tempo_prev)} previstos` : "Sem tempo previsto"}${tempoLegivel(e.setup) ? ` · setup ${tempoLegivel(e.setup)}` : ""}</div>
        </li>`).join("")}</ol>`;
}

function ultimasOps(r) {
    const lista = r.ultimas_ops || [];
    if (!lista.length) return '<p class="text-muted mb-0">Nenhuma ordem de produção gerada a partir deste roteiro.</p>';
    return lista.map((o) => `
        <div class="d-flex justify-content-between align-items-start mb-2" style="gap:.5rem">
            <div><div class="font-weight-bold">OP ${escapar(o.numero)} · ${qtd(o.quantidade)} un.</div>
                <div class="grid-subtitulo">Início ${dataBr(o.inicio) || "—"} · ${o.finalizadas}/${o.operacoes} operações</div></div>
            <span class="badge badge-${o.aberta ? "warning" : "success"}">${o.situacao}</span>
        </div>`).join("");
}

// Bloco do roteiro de grupo: padrão, produtos que usam e os primeiros deles
function blocoGrupo(r) {
    const g = r.produtos_grupo || {};
    const lista = (r.produtos_que_usam && r.produtos_que_usam.data) || [];
    const total = (r.produtos_que_usam && r.produtos_que_usam.total) || 0;
    const outros = (r.outros_roteiros || []).length ? `O grupo também tem o${r.outros_roteiros.length > 1 ? "s" : ""} roteiro${r.outros_roteiros.length > 1 ? "s" : ""} ${r.outros_roteiros.join(", ")}` : "";
    return `
        <section class="pd-secao">
            <h3>Grupo de produtos</h3>
            ${linha("Grupo", `${escapar(r.grupo.nome)}${r.grupo.ativo ? "" : ' <span class="badge badge-secondary">Inativo</span>'}`)}
            ${linha("Código", `<span class="grid-numero">${escapar(r.grupo.codigo)}</span>`)}
            ${linha("Padrão do grupo", r.roteiro_padrao ? '<i class="fas fa-star text-warning"></i> Sim' : "Não")}
            ${linha("Setor de estoque", escapar(r.setor.nome || "—"))}
            ${outros ? `<div class="grid-subtitulo mt-1">${escapar(outros)}</div>` : ""}
        </section>
        <section class="pd-secao">
            <h3>Produtos que usam este roteiro</h3>
            <p class="grid-subtitulo mb-2">Vale para os produtos do grupo que não têm roteiro próprio${(r.outros_roteiros || []).length ? " (com mais de um roteiro no grupo, vale o padrão do grupo ou o de menor número)" : ""}.</p>
            ${linha("Usam este roteiro", total.toLocaleString("pt-BR"))}
            ${g.com_proprio ? linha("Com roteiro próprio (não usam)", g.com_proprio.toLocaleString("pt-BR")) : ""}
            ${lista.length ? `<ul class="pl-3 mb-0">${lista.map((p) => `<li><span class="font-weight-bold">${escapar(p.descricao)}</span> <span class="grid-subtitulo">Cód. ${escapar(p.codigo)}${p.referencia ? ` · Ref. ${escapar(p.referencia)}` : ""}</span></li>`).join("")}</ul>` : ""}
            ${total > lista.length ? `<div class="grid-subtitulo mt-1">e mais ${(total - lista.length).toLocaleString("pt-BR")} — veja em "Mais ações" &gt; "Produtos que usam este roteiro".</div>` : ""}
        </section>`;
}

export function desenharResumo(r) {
    const ehGrupo = r.tipo === "G";
    const titulo = ehGrupo ? escapar(r.grupo.nome || `Grupo ${r.grupo_id}`) : `${escapar(r.produto.descricao || `Produto ${r.produto_id}`)}`;
    const subtitulo = `${ehGrupo ? '<span class="badge badge-info font-weight-normal">Grupo de produtos</span> ' : ""}Roteiro ${escapar(r.roteiro)}${r.roteiro_padrao ? (ehGrupo ? " (padrão do grupo)" : " (padrão)") : ""} · Cód. ${escapar(r.codigo)}`;
    const outros = (r.outros_roteiros || []).length ? `Também tem o${r.outros_roteiros.length > 1 ? "s" : ""} roteiro${r.outros_roteiros.length > 1 ? "s" : ""} ${r.outros_roteiros.join(", ")}` : "";
    const doGrupo = (r.roteiros_do_grupo_do_produto || []).length
        ? `O grupo ${r.grupo.nome || ""} também tem roteiro (${r.roteiros_do_grupo_do_produto.join(", ")}), que não é usado por este produto porque ele tem roteiro próprio.` : "";
    const blocoProduto = `
        <section class="pd-secao">
            <h3>Produto</h3>
            ${linha("Código", `<span class="grid-numero">${escapar(r.produto.codigo)}</span>`)}
            ${linha("Referência", escapar(r.produto.referencia || ""))}
            ${linha("Grupo", escapar(r.grupo.nome || ""))}
            ${linha("Situação", r.produto.ativo ? "Ativo" : '<span class="badge badge-secondary">Inativo</span>')}
            ${linha("Setor de estoque", escapar(r.setor.nome || "—"))}
            ${outros ? `<div class="grid-subtitulo mt-1">${escapar(outros)}</div>` : ""}
            ${doGrupo ? `<div class="grid-subtitulo mt-1"><i class="fas fa-layer-group mr-1"></i>${escapar(doGrupo)}</div>` : ""}
        </section>`;
    const corpo = `
        <div class="pd-indicadores">
            <div class="pd-indicador"><small>Etapas</small><strong>${r.etapas.length}</strong><small>&nbsp;</small></div>
            <div class="pd-indicador"><small>Tempo previsto</small><strong>${tempoLegivel(r.tempo_total) || "—"}</strong><small>soma das etapas</small></div>
            <div class="pd-indicador"><small>Setup</small><strong>${tempoLegivel(r.setup_total) || "—"}</strong><small>por OP</small></div>
        </div>
        ${ehGrupo ? blocoGrupo(r) : blocoProduto}
        <section class="pd-secao"><h3>Etapas</h3>${etapas(r)}</section>
        <section class="pd-secao">
            <h3>Ordens de produção</h3>
            ${r.ops.total ? `${linha("Geradas", r.ops.total.toLocaleString("pt-BR"))}${linha("Em aberto", r.ops.abertas.toLocaleString("pt-BR"))}` : ""}
            ${ultimasOps(r)}
        </section>`;
    const rodape = rodapePrevia({
        abrir: `${base()}/ppcp/routings/view/${encodeURIComponent(r.codigo)}`,
        editar: linkPermitido(`${base()}/ppcp/routings/edit/${encodeURIComponent(r.codigo)}`, "alterar"),
        menu: itensMenu({ codigo: r.codigo, tipo: r.tipo, produto: r.produto.descricao, grupo_nome: r.grupo.nome, roteiro: r.roteiro }),
    });
    return { titulo, subtitulo, corpo, rodape };
}
