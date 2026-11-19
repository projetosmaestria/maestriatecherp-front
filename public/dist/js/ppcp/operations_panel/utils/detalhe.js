import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { escapar, qtd, base, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { itensMenu, lembrar } from "./acoes.js";
import { seloSituacao, dataHora } from "./listagem.js";

/*
 * Prévia da operação (painel lateral, helpers/painel_detalhe.js) com o que a consulta do SAX desktop mostra nas abas
 * abaixo da grid: apontamentos, entradas, paradas (com a cor do motivo) e observações, mais as perdas e os retalhos.
 * Dados de GET /operacoes/painel/:id/resumo.
 */

export async function carregarResumo(id) {
    const r = await api_requisicao("GET", `/operacoes/painel/${encodeURIComponent(id)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    const op = r.dados && r.dados.data ? r.dados.data : r.dados;
    lembrar(op);
    return op;
}

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
const hora = (h) => String(h || "").slice(0, 5);
const quando = (data, h) => [dataHora(data), hora(h)].filter(Boolean).join(" ");
const vazio = (texto) => `<p class="text-muted small mb-0">${texto}</p>`;

// Cor do motivo de parada: TColor do Delphi (inteiro BGR) ou "#rrggbb"
function cor(valor) {
    if (valor === null || valor === undefined || valor === "") return "";
    if (/^#[0-9a-f]{6}$/i.test(String(valor))) return String(valor);
    const n = Number(valor);
    if (!Number.isInteger(n) || n < 0 || n > 0xffffff) return "";
    const hex = (v) => v.toString(16).padStart(2, "0");
    return `#${hex(n & 0xff)}${hex((n >> 8) & 0xff)}${hex((n >> 16) & 0xff)}`;
}

function blocoApontamentos(lista) {
    if (!lista.length) return vazio("Nenhum apontamento nesta operação.");
    return lista.map((a) => `
        <div class="op-registro">
            <div class="op-registro-topo">
                <span class="grid-numero">${quando(a.data_inicio, a.hora_inicio) || "—"} → ${a.em_andamento ? '<span class="badge badge-primary">Em andamento</span>' : quando(a.data_fim, a.hora_fim) || "—"}</span>
                <span class="grid-numero">${qtd(a.produzido)} produzido${a.perdido ? ` · <span class="text-danger">${qtd(a.perdido)} perdido</span>` : ""}</span>
            </div>
            <div class="grid-subtitulo">${[a.usuario ? `<i class="fas fa-user fa-fw"></i>${escapar(a.usuario)}` : "", a.fornecedor ? `<i class="fas fa-truck fa-fw"></i>${escapar(a.fornecedor)}` : "",
                a.cod_barras_apontamento ? `Cód. ${escapar(a.cod_barras_apontamento)}` : "", a.cod_barras_entrada ? `Entrada ${escapar(a.cod_barras_entrada)}` : ""].filter(Boolean).join(" · ")}</div>
        </div>`).join("");
}

function blocoEntradas(lista) {
    if (!lista.length) return vazio("Nenhuma entrada nesta operação.");
    return lista.map((e) => `
        <div class="op-registro">
            <div class="op-registro-topo"><span class="grid-numero">${quando(e.data, e.hora) || "—"}</span><strong class="grid-numero">${qtd(e.quantidade)}</strong></div>
            <div class="grid-subtitulo">${[e.fornecedor ? escapar(e.fornecedor) : "", e.usuario ? escapar(e.usuario) : "", e.cod_barras_entrada ? `Cód. ${escapar(e.cod_barras_entrada)}` : ""].filter(Boolean).join(" · ")}</div>
        </div>`).join("");
}

function blocoParadas(lista) {
    if (!lista.length) return vazio("Nenhuma pausa nesta operação.");
    return lista.map((x) => {
        const c = cor(x.cor);
        return `
        <div class="op-registro">
            <div class="op-registro-topo">
                <span>${c ? `<span class="op-cor-motivo" style="background:${c}" aria-hidden="true"></span>` : ""}${escapar(x.motivo || "Sem motivo")}</span>
                ${x.em_andamento ? '<span class="badge badge-warning">Em andamento</span>' : ""}
            </div>
            <div class="grid-subtitulo grid-numero">${quando(x.data_inicio, x.hora_inicio)} até ${x.hora_fim ? hora(x.hora_fim) : "—"}${x.usuario ? ` · ${escapar(x.usuario)}` : ""}</div>
        </div>`;
    }).join("");
}

function blocoPerdas(lista) {
    if (!lista.length) return vazio("Nenhuma perda apontada nesta ordem.");
    return lista.map((p) => `<div class="pd-linha pd-linha-item"><span>${escapar(p.descricao || `Produto ${p.produto}`)}<br><small class="text-muted">${escapar(p.motivo || "")}</small></span><span class="grid-numero text-danger">${qtd(p.quantidade)}</span></div>`).join("");
}

function blocoRetalhos(lista) {
    if (!lista.length) return vazio("Nenhum retalho apontado nesta operação.");
    return lista.map((r) => `<div class="pd-linha pd-linha-item"><span>${escapar(r.descricao || `Produto ${r.produto}`)}<br><small class="text-muted">${[r.dimensoes, r.observacao, dataHora(r.data_hora)].filter(Boolean).map(escapar).join(" · ")}</small></span><span class="grid-numero">${qtd(r.quantidade)} ${escapar(r.unidade || "")}</span></div>`).join("");
}

export function desenharResumo(op) {
    const titulo = `OP ${escapar(op.producao)} · ${op.prioridade ? `${escapar(op.prioridade)}. ` : ""}${escapar(op.operacao || "")}`;
    const subtitulo = `${seloSituacao(op.situacao)} ${op.situacao_op === "E" ? '<span class="badge badge-light border">OP encerrada</span>' : ""}${op.urgente === "S" ? ' <span class="badge badge-light border border-danger text-danger">Urgente</span>' : ""}`;
    const apontamentos = op.apontamentos || [];
    const entradas = op.entradas || [];
    const paradas = op.paradas || [];
    const corpo = `
        <section class="pd-secao">
            <h3>Identificação</h3>
            ${linha("Produto", `${escapar(op.produto_descricao || "")}<br><small class="text-muted">Cód. ${escapar(op.produto)}${op.referencia ? ` · Ref. ${escapar(op.referencia)}` : ""}</small>`)}
            ${linha("Código da produção", `<span class="grid-numero">${escapar(op.cod_producao || "")}</span>`)}
            ${linha("Cód. barras", `<span class="grid-numero">${escapar(op.cod_barras || "")}</span>`)}
            ${linha("Operação", op.operacao_codigo ? `<span class="grid-numero">${escapar(op.operacao_codigo)}</span>` : "")}
            ${linha("Recurso", escapar(op.recurso || "—"))}
            ${linha("Célula de trabalho", `${escapar(op.celula || "—")}${op.celula_tipo === "E" ? ' <span class="badge badge-info">Externa</span>' : ""}`)}
            ${linha("Empresa", escapar(op.empresa || ""))}
            ${linha("Lote", escapar(op.lote || ""))}
        </section>
        <section class="pd-secao">
            <h3>Andamento</h3>
            <div class="pd-indicadores">
                <div class="pd-indicador"><small>Tempo</small><strong>${escapar(op.tempo_gasto || "00:00")}</strong><small>previsto ${escapar(op.tempo_previsto || "—")}</small></div>
                <div class="pd-indicador"><small>Produzido</small><strong>${qtd(op.produzido)}</strong><small>de ${qtd(op.quantidade_op)} na OP</small></div>
                <div class="pd-indicador${Number(op.perdido) ? " alerta" : ""}"><small>Perdido</small><strong>${qtd(op.perdido)}</strong><small>na operação</small></div>
            </div>
            ${linha("Previsto", `<span class="grid-numero">${dataHora(op.inicio_previsto) || "—"} → ${dataHora(op.fim_previsto) || "—"}</span>`)}
            ${linha("Realizado", op.inicio_real ? `<span class="grid-numero">${dataHora(op.inicio_real)} → ${dataHora(op.termino_real) || "…"}</span>` : "")}
        </section>
        <section class="pd-secao"><h3>Apontamentos (${apontamentos.length})</h3>${blocoApontamentos(apontamentos)}</section>
        <section class="pd-secao"><h3>Entradas (${entradas.length})</h3>${blocoEntradas(entradas)}</section>
        <section class="pd-secao"><h3>Paradas (${paradas.length})</h3>${blocoParadas(paradas)}</section>
        <section class="pd-secao"><h3>Observações</h3>${op.observacao ? `<div class="small" style="white-space:pre-wrap">${escapar(op.observacao)}</div>` : vazio("Sem observações.")}</section>
        <section class="pd-secao"><h3>Perdas da ordem</h3>${blocoPerdas(op.perdas || [])}</section>
        <section class="pd-secao"><h3>Retalhos</h3>${blocoRetalhos(op.retalhos || [])}</section>`;
    const rodape = rodapePrevia({
        abrir: `${base()}/ppcp/operation_appointment?cod_barras=${encodeURIComponent(op.cod_barras || "")}`,
        rotuloAbrir: "Abrir apontamento",
        menu: itensMenu(op),
    });
    // Sem a 400.05 o botão principal mostra o aviso em vez de abrir o apontamento
    const atributos = linkPermitido(`${base()}/ppcp/operation_appointment?cod_barras=${encodeURIComponent(op.cod_barras || "")}`, "apontamento");
    return { titulo, subtitulo, corpo, rodape: rodape.replace(/href="[^"]*operation_appointment[^"]*"/, atributos) };
}
