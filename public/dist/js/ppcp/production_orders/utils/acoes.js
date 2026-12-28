import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, qtd, base, itensMenu as montarItens, janela, consultar, falhou, tabela, listaPaginada } from "../../../helpers/acoes_registro.js";
import { avisoPermissao, linkPermitido } from "../../../helpers/permissao.js";
import { textoRoteiroOrigem } from "./detalhe.js";
import { separarEstoque } from "./separar_estoque.js";
import { imprimirComModelo } from "../../../helpers/documentos.js";
import { abrirGeracaoEtiquetas } from "../../../helpers/etiquetas.js";
import { distribuirLotes, informarLotesPendentes, resumoLotes } from "../../../helpers/buscas/lote_serie.js";
import { encerrarParcial, estornarParcial } from "./encerramento_parcial.js";
import { calcularCustoPrevisto, htmlCustoPrevisto } from "./custo_previsto.js";

/*
 * Menu "Mais ações" da ordem de produção (linha da listagem, prévia e visualização), com as ações da consulta de
 * ordens de produção do SAX desktop (botões e menu de contexto). Sem a permissão o item aparece e o clique mostra o
 * aviso (data-aviso-<ação> da .tela); a API confere de novo.
 *   Consultas em janela: operações, componentes/empenho, apontamentos e pedidos de origem.
 *   Editar (424.03, ordem aberta) e Duplicar (424.02), pelo formulário da ordem (ppcp/production_orders/edit|duplicate).
 *   Encerrar (424.06), Estornar encerramento (424.07), Excluir (424.11), Relatório da ordem e Imprimir com modelo (424.04; o modelo é o de
 *   Parâmetros > Modelos de documentos, reimpressão exige 424.10), Etiquetas (400.08;
 *   acima da quantidade da OP exige 703.01) e o atalho para o Painel de operações filtrado pela OP.
 *   Ajuste de empenho (1038.01): abre a tela ppcp/production_orders/:id/empenho (também pelo botão da janela Encerrar).
 *   Encerramento parcial (424.08) e Estornar encerramento parcial (424.09): janelas em utils/encerramento_parcial.js.
 *   Separar estoque (424.05): reserva os lotes dos componentes da ordem aberta (utils/separar_estoque.js).
 */

const ordens = new Map();
export function lembrar(op) {
    if (!op || op.codigo === undefined) return;
    ordens.set(String(op.codigo), { ...(ordens.get(String(op.codigo)) || {}), ...op });
}

const SITUACAO_OPERACAO = {
    FINALIZADO: ["Finalizada", "badge-success"], "EM ANDAMENTO": ["Em andamento", "badge-primary"], PAUSADA: ["Pausada", "badge-warning"], "NAO INICIADA": ["Não iniciada", "badge-secondary"],
};
export const seloOperacao = (s) => {
    const [texto, classe] = SITUACAO_OPERACAO[String(s || "").toUpperCase()] || [s || "—", "badge-light border"];
    return `<span class="badge ${classe}">${escapar(texto)}</span>`;
};
const dataHora = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) ? `${String(d).slice(0, 10).split("-").reverse().join("/")}${String(d).length > 10 ? ` ${String(d).slice(11, 16)}` : ""}` : "");

export function itensMenu(op) {
    lembrar(op);
    const encerrada = op.situacao === "E";
    const producao = encerrada
        ? [["ajuste_empenho", "fa-balance-scale", "Ajuste de empenho (consulta)"], ["estornar", "fa-undo", "Estornar encerramento (reabrir)"]]
        : [
            ["ajuste_empenho", "fa-balance-scale", "Ajuste de empenho"],
            ["encerrar", "fa-flag-checkered", "Encerrar ordem"],
            ["parcial", "fa-adjust", "Encerramento parcial"],
            ["estornar_parcial", "fa-history", "Estornar encerramento parcial"],
            ["separar", "fa-dolly", "Separar estoque"],
        ];
    const grupos = [
        // Editar (424.03, só a ordem aberta) e Duplicar (424.02: nova ordem com o produto, a quantidade, o roteiro, os
        // componentes e as operações desta, sem os pedidos), pelo formulário da ordem
        ["Ordem", encerrada ? [["duplicar", "fa-copy", "Duplicar ordem"]] : [["editar", "fa-pen", "Editar ordem"], ["duplicar", "fa-copy", "Duplicar ordem"]]],
        ["Consultar", [
            ["operacoes", "fa-tasks", "Operações"],
            ["componentes", "fa-cubes", "Componentes e empenho"],
            ["apontamentos", "fa-stopwatch", "Apontamentos"],
            ["pedidos", "fa-file-invoice", "Pedidos de origem"],
        ]],
        ["Ver desta ordem", [["painel", "fa-th-large", "Ver em Operações/Apontamentos"]]],
        ["Imprimir", [["relatorio", "fa-file-pdf", "Relatório da ordem (PDF)"], ["imprimir_modelo", "fa-print", "Imprimir com modelo (PDF)"], ["etiquetas", "fa-tags", "Etiquetas do produto"], ["etiquetas_modelo", "fa-tag", "Etiquetas com modelo"], ["etiquetas_operacao", "fa-barcode", "Etiquetas das operações"]]],
        ["Produção", producao],
    ];
    if (!encerrada) grupos.push(["Excluir", [["excluir", "fa-trash-alt", "Excluir ordem"]]]);
    return montarItens(grupos, { atributo: "acao-op", codigo: op.codigo });
}

const titulo = (op) => `OP ${escapar(op.codigo)}${op.produto_descricao ? ` · ${escapar(op.produto_descricao)}` : ""}`;
let aoAlterar = () => {};

async function operacoes(op) {
    const $m = janela("Operações da ordem", `${titulo(op)} · roteiro, situação e tempos`);
    let d;
    try { d = await consultar(`/ordens_producao/${encodeURIComponent(op.codigo)}/operacoes`); } catch (r) { return falhou($m, r); }
    const linhas = d.data.map((o) => `
        <tr><td class="grid-numero">${o.sequencia}</td>
        <td><div class="grid-titulo">${escapar(o.descricao)}</div><div class="grid-subtitulo">${[o.recurso, o.celula ? `Célula ${o.celula}` : ""].filter(Boolean).map(escapar).join(" · ")}${o.cod_barras ? ` · <span class="grid-numero">${escapar(o.cod_barras)}</span>` : ""}</div></td>
        <td>${seloOperacao(o.situacao)}</td>
        <td class="text-right grid-numero">${escapar(o.tempo_previsto || "—")}</td><td class="text-right grid-numero">${escapar(o.tempo_gasto || "—")}</td>
        <td class="text-right grid-numero">${qtd(o.produzido)}</td><td class="text-right grid-numero">${o.perdido ? `<span class="text-danger">${qtd(o.perdido)}</span>` : "0"}</td>
        <td class="text-nowrap small">${dataHora(o.inicio_previsto)}${o.fim_previsto ? `<br>${dataHora(o.fim_previsto)}` : ""}</td></tr>`);
    $m.find(".modal-body").html(`<div class="tela-resumo mb-2"><i class="fas fa-route mr-1"></i>${textoRoteiroOrigem(d.roteiro)}</div>`
        + tabela([["Seq."], ["Operação"], ["Situação"], ["Tempo previsto", 1], ["Tempo gasto", 1], ["Produzido", 1], ["Perdido", 1], ["Programação"]], linhas, "Esta ordem não tem operações."));
}

async function componentes(op) {
    const $m = janela("Componentes e empenho", `${titulo(op)} · previsto × utilizado × perdido`);
    let d;
    try { d = await consultar(`/ordens_producao/${encodeURIComponent(op.codigo)}/componentes`); } catch (r) { return falhou($m, r); }
    const linhas = d.data.map((c) => `
        <tr><td><div class="grid-titulo">${escapar(c.descricao || `Produto ${c.produto}`)}</div><div class="grid-subtitulo">Cód. ${escapar(c.produto)}${c.referencia ? ` · Ref. ${escapar(c.referencia)}` : ""}${c.lote ? ` · Lote ${escapar(c.lote)}` : ""}</div></td>
        <td>${escapar(c.setor_nome || (c.setor ? `Setor ${c.setor}` : "—"))}</td>
        <td class="text-right grid-numero">${qtd(c.previsto)} ${escapar(c.unidade || "")}</td><td class="text-right grid-numero">${qtd(c.utilizado)}</td>
        <td class="text-right grid-numero">${c.perdido ? `<span class="text-danger">${qtd(c.perdido)}</span>` : "0"}</td>
        <td class="text-right grid-numero">${c.lote_serie ? qtd(c.separado) : "—"}</td>
        <td>${c.produto_substituto ? `${qtd(c.substituido)} por ${escapar(c.substituto_descricao || `produto ${c.produto_substituto}`)}` : "—"}</td></tr>`);
    $m.find(".modal-body").html(`<p class="ajuda mt-0">Previsto: quantidade da estrutura para a quantidade da ordem. Utilizado e perdido: o informado no ajuste de empenho, que sai do estoque no encerramento. Separado: lotes/séries reservados para a ordem em Separar estoque.</p>
        ${tabela([["Componente"], ["Setor"], ["Previsto", 1], ["Utilizado", 1], ["Perdido", 1], ["Separado", 1], ["Substituição"]], linhas, "Esta ordem não tem componentes.")}`);
}

function apontamentos(op) {
    listaPaginada({
        titulo: "Apontamentos de produção", subtitulo: `${titulo(op)} · do mais recente para o mais antigo`, url: `/ordens_producao/${encodeURIComponent(op.codigo)}/apontamentos`,
        vazio: "Nenhum apontamento nesta ordem.",
        cabecalho: [["Operação"], ["Início"], ["Fim"], ["Produzido", 1], ["Perdido", 1]],
        resumo: (d) => `${Number(d.total).toLocaleString("pt-BR")} apontamento${d.total === 1 ? "" : "s"}`,
        desenhar: (a) => `<tr><td><div class="grid-titulo">${escapar(a.operacao)}</div><div class="grid-subtitulo">Seq. ${a.sequencia}${a.encerramento_parcial === "S" ? ' · <span class="badge badge-info">Encerrado parcialmente</span>' : ""}</div></td>
            <td class="text-nowrap grid-numero">${dataHora(a.inicio) || "—"}</td><td class="text-nowrap grid-numero">${a.fim ? dataHora(a.fim) : '<span class="badge badge-primary">Em andamento</span>'}</td>
            <td class="text-right grid-numero">${qtd(a.produzido)}</td><td class="text-right grid-numero">${a.perdido ? `<span class="text-danger">${qtd(a.perdido)}</span>` : "0"}</td></tr>`,
    });
}

async function pedidos(op) {
    const $m = janela("Pedidos de origem", `${titulo(op)} · pedidos de venda que geraram a ordem`, "modal-lg");
    let d;
    try { d = await consultar(`/ordens_producao/${encodeURIComponent(op.codigo)}/pedidos`); } catch (r) { return falhou($m, r); }
    const linhas = d.data.map((p) => `
        <tr><td><div class="grid-titulo">Pedido ${escapar(p.numero || p.pedido)}</div><div class="grid-subtitulo">${p.data ? dataHora(p.data) : ""}${p.numero ? ` · cód. ${escapar(p.pedido)}` : ""}</div></td>
        <td><div>${escapar(p.cliente_nome || "—")}</div>${p.cliente_razao && p.cliente_razao !== p.cliente_nome ? `<div class="grid-subtitulo">${escapar(p.cliente_razao)}</div>` : ""}</td>
        <td>${escapar(p.vendedor || "—")}</td>
        <td class="text-right grid-numero">${p.quantidade === null ? "—" : qtd(p.quantidade)}</td>
        <td class="text-nowrap grid-numero">${dataHora(p.previsao_entrega) || "—"}</td></tr>`);
    $m.find(".modal-body").html(tabela([["Pedido"], ["Cliente"], ["Vendedor"], ["Quantidade", 1], ["Entrega prevista"]], linhas, "Esta ordem não foi gerada a partir de pedidos de venda."));
}

function painel(op) {
    try { sessionStorage.setItem("ppcp_painel_filtro_op", String(op.codigo)); } catch (e) { /* abre sem o filtro */ }
    location.href = `${base()}/ppcp/operations_panel`;
}

function relatorio(op) {
    window.open(`${base()}/ppcp/production_orders/relatorio/${encodeURIComponent(op.codigo)}`, "_blank");
}

async function etiquetas(op) {
    const r = await api_requisicao("GET", `/ordens_producao/${encodeURIComponent(op.codigo)}/etiquetas`);
    if (!r.ok) return avisarErroApi(r, "Etiquetas");
    const e = r.dados;
    const restante = Math.max(0, Math.ceil(Number(e.quantidade) - Number(e.impressas)));
    const resposta = await Swal.fire({
        title: "Etiquetas do produto",
        html: `<div class="text-left">
            <p class="mb-2"><strong>${escapar(e.produto_descricao)}</strong><br><small class="text-muted">OP ${escapar(e.codigo)} · ${qtd(e.quantidade)} ${escapar(e.unidade || "")} a produzir · ${e.impressas} etiqueta(s) já impressa(s)</small></p>
            <div class="form-row">
                <div class="form-group col-6"><label for="et_qtd" class="small mb-1">Etiquetas a imprimir</label><input id="et_qtd" type="number" min="1" max="10000" class="form-control" value="${restante || 1}"></div>
                <div class="form-group col-6"><label for="et_por" class="small mb-1">Quantidade por etiqueta</label><input id="et_por" type="number" min="0.001" step="any" class="form-control" value="1"></div>
            </div>
            <div class="form-group mb-1"><label for="et_modelo" class="small mb-1">Modelo</label>
                <select id="et_modelo" class="form-control"><option value="a4">Folha A4 (14 etiquetas por folha)</option><option value="termica">Impressora térmica (100 × 70 mm)</option></select></div>
            <p class="small text-muted mb-0" id="et_aviso">${e.pode_exceder ? "" : `Até ${restante} etiqueta(s) sem liberação: acima disso é preciso a permissão 703.01.`}</p>
        </div>`,
        showCancelButton: true, confirmButtonText: "Imprimir", cancelButtonText: "Cancelar", confirmButtonColor: "#3d5170", focusConfirm: false,
        preConfirm: () => {
            const quantidade = parseInt(document.getElementById("et_qtd").value, 10);
            if (!(quantidade > 0)) { Swal.showValidationMessage("Informe quantas etiquetas imprimir."); return false; }
            return { quantidade, por: document.getElementById("et_por").value || "1", modelo: document.getElementById("et_modelo").value };
        },
    });
    if (!resposta.isConfirmed) return;
    const { quantidade, por, modelo } = resposta.value;
    if (!e.pode_exceder && Number(e.impressas) + quantidade > Number(e.quantidade)) {
        // Mesma regra da API (703.01): mostra o aviso com o caminho sem abrir a aba
        const aviso = document.querySelector(".tela")?.getAttribute("data-aviso-etiquetas_acima") || "";
        return Swal.fire({ icon: "error", title: "Acesso Negado", html: `As etiquetas já impressas (${e.impressas}) mais as que deseja imprimir (${quantidade}) passam da quantidade da produção (${qtd(e.quantidade)}).${aviso ? `<br><br>${aviso}` : "<br><br>É preciso a permissão 703.01 (Aba PPCP &gt; Producao &gt; 703 - Imprimir quantidade superior de etiquetas)."}`, confirmButtonColor: "#06afa8" });
    }
    // Gerar o PDF não registra nada: a impressão só conta (etiquetas já impressas da OP) ao confirmar
    window.open(`${base()}/ppcp/production_orders/etiquetas/${encodeURIComponent(op.codigo)}?${new URLSearchParams({ quantidade, por_etiqueta: por, modelo })}`, "_blank");
    const confirmacao = await Swal.fire({
        icon: "question", title: "Confirmar a impressão?",
        html: `<p class="small text-left mb-0">O PDF com ${quantidade} etiqueta(s) foi aberto em outra aba. Depois de imprimir, confirme para registrar as etiquetas impressas desta ordem. Se não imprimiu, escolha "Não imprimi".</p>`,
        showCancelButton: true, confirmButtonText: "Confirmar impressão", cancelButtonText: "Não imprimi", confirmButtonColor: "#3d5170", allowOutsideClick: false,
    });
    if (!confirmacao.isConfirmed) return;
    const registro = await api_requisicao("POST", `/ordens_producao/${encodeURIComponent(op.codigo)}/etiquetas`, { quantidade });
    if (!registro.ok) return avisarErroApi(registro, "Impressão não registrada");
    toastr["success"](`${quantidade} etiqueta(s) registrada(s). Total impresso nesta ordem: ${registro.dados.impressas}.`, "Etiquetas");
    aoAlterar(op.codigo);
}

async function oferecerSaldo(op, restante, d) {
    const resp = await Swal.fire({
        icon: "question", title: "Criar uma ordem com o restante?",
        html: `<p class="small text-left mb-0">Esta ordem foi encerrada com ${qtd(Number(d.entrada.quantidade) + Number(d.entrada.parcial || 0))} de ${qtd(d.quantidade)} ${escapar(d.produto.unidade || "")} produzidos. Deseja criar uma nova ordem de produção do mesmo produto com o restante que falta (<strong>${qtd(restante)}</strong>)?</p>`,
        showCancelButton: true, confirmButtonText: "Criar ordem", cancelButtonText: "Não", confirmButtonColor: "#3d5170", allowOutsideClick: false,
    });
    if (!resp.isConfirmed) return;
    const aviso = avisoPermissao("saldo");
    if (aviso) return Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
    const r = await api_requisicao("POST", `/ordens_producao/${encodeURIComponent(op.codigo)}/saldo`, {});
    if (!r.ok) return avisarErroApi(r, "Ordem com o saldo não criada");
    await Swal.fire({ icon: "success", title: "Ordem criada", html: `${escapar(r.mensagem)}<br><a href="${base()}/ppcp/production_orders/view/${r.dados.codigo}">Abrir a ordem ${r.dados.codigo}</a>`, confirmButtonColor: "#3d5170" });
    aoAlterar(op.codigo);
}

const TEXTO_CUSTO_MEDIO = "Atenção: o custo médio do produto será alterado. Isso atualiza os preços de venda ou os lucros deste produto em todas as tabelas de preços cadastradas (os preços e validades das promoções não mudam). Deseja movimentar o custo médio?";

/**
 * Encerrar (424.06), como o "Encerrar" da consulta do desktop: a janela traz o ajuste de empenho (utilizado, perdido e
 * setor de cada componente), o setor do produto acabado e a quantidade que entra no estoque; com o parâmetro de custo
 * médio em "Perguntar", a tela pergunta antes de gravar. A API grava tudo numa transação.
 * Lotes/séries: o produto acabado que controla lote pede os lotes (distribuição compartilhada, como o desktop no
 * encerramento); o componente que controla lote mostra os lotes que vão sair (os do ajuste de empenho do desktop ou a
 * escolha automática FIFO do desktop) e o botão "Lotes" troca a escolha. Se a API pedir lotes (422), a tela pergunta.
 * Custo previsto: o custo dos componentes e o custo unitário do produto acabado, refeitos ao digitar (custo_previsto.js).
 */
async function encerrar(op) {
    const r = await api_requisicao("GET", `/ordens_producao/${encodeURIComponent(op.codigo)}/encerramento`);
    if (!r.ok) return avisarErroApi(r, "Encerrar ordem");
    const d = r.dados;
    if (d.situacao === "E") return Swal.fire({ icon: "info", title: "Ordem já encerrada", confirmButtonColor: "#3d5170" });
    const opcoesSetor = (lista, atual) => `<option value="0">—</option>${lista.map((s) => `<option value="${s.codigo}"${Number(s.codigo) === Number(atual) ? " selected" : ""}>${escapar(s.nome)}</option>`).join("")}`;
    // O setor de cada componente pode ser trocado por um setor do usuário; o atual sempre aparece
    const setoresDe = (atual) => (d.setores.some((s) => Number(s.codigo) === Number(atual)) || !Number(atual) ? d.setores : [...d.setores, ...d.todos_setores.filter((s) => Number(s.codigo) === Number(atual))]);
    const linhas = d.componentes.map((c, i) => `
        <tr data-i="${i}"><td><div class="grid-titulo">${escapar(c.descricao || `Produto ${c.produto}`)}</div><div class="grid-subtitulo">Cód. ${escapar(c.produto)} · previsto ${qtd(c.previsto)} ${escapar(c.unidade || "")}</div></td>
        <td style="min-width:7rem"><input type="number" min="0" step="any" class="form-control form-control-sm text-right enc-util" value="${c.utilizado > 0 ? c.utilizado : c.previsto}" aria-label="Utilizado"></td>
        <td style="min-width:6rem"><input type="number" min="0" step="any" class="form-control form-control-sm text-right enc-perd" value="${c.perdido}" aria-label="Perdido"></td>
        <td style="min-width:9rem"><select class="form-control form-control-sm enc-setor" aria-label="Setor">${opcoesSetor(setoresDe(c.setor), c.setor)}</select></td></tr>
        ${c.lote_serie ? `<tr data-lotes="${i}"><td colspan="4" class="pt-0 border-top-0"><div class="d-flex flex-wrap align-items-center small" style="gap:.5rem"><span class="badge badge-light border">Lotes/séries</span><span class="enc-lotes-texto text-muted"></span><button type="button" class="btn btn-outline-secondary btn-sm ml-auto enc-lotes-btn" data-i="${i}"><i class="fas fa-layer-group mr-1"></i>Lotes</button></div></td></tr>` : ""}`).join("");
    // Lotes escolhidos na tela (null = a API decide: ajuste de empenho do desktop ou escolha automática FIFO)
    const lotesComp = d.componentes.map(() => null);
    let lotesAcabado = null;
    const ORIGEM_LOTES = { empenho: "escolhidos no ajuste de empenho", separado: "separados para a ordem", separado_automatico: "separados para a ordem, completados pelos mais antigos (FIFO)", automatico: "escolha automática (FIFO, ordem de cadastro dos lotes)", pendente: "sem saldo suficiente nos lotes do setor: escolha os lotes" };
    const entrada = d.entrada.origem === "parcial"
        ? `${qtd(d.entrada.quantidade)} ${escapar(d.produto.unidade || "")} <small class="text-muted">(o produzido na última operação menos ${qtd(d.entrada.parcial)} já encerrado parcialmente)</small>`
        : d.entrada.origem === "produzido"
            ? `${qtd(d.entrada.quantidade)} ${escapar(d.produto.unidade || "")} <small class="text-muted">(o produzido na última operação)</small>`
            : `${qtd(d.entrada.quantidade)} ${escapar(d.produto.unidade || "")} <small class="text-muted">(a quantidade da ordem)</small>`;
    const setorAcabado = d.setor_acabado.escolher
        ? `<select id="enc_setor_acabado" class="form-control form-control-sm d-inline-block w-auto">${opcoesSetor(d.setores.length ? d.setores : d.todos_setores, d.setor_acabado.sugestao)}</select>`
        : `<strong>${escapar(d.setor_acabado.nome || `Setor ${d.setor_acabado.codigo}`)}</strong>`;
    const abertas = d.operacoes.abertas
        ? `<div class="alert alert-${d.operacoes.permite_abertas ? "warning" : "danger"} py-1 px-2 small mb-2">${d.operacoes.abertas} de ${d.operacoes.total} operações não finalizadas. ${d.operacoes.permite_abertas ? "Elas serão finalizadas no encerramento." : 'O encerramento será recusado: finalize as operações ou ligue o parâmetro "Encerrar a ordem com operações em aberto".'}</div>`
        : "";

    // Perdas do ajuste de empenho com produto destino (sucata, retalho...): entram no estoque ao encerrar
    const perdas = d.perdas_destino || [];
    const entradaPerdas = perdas.length
        ? `<div class="mt-2" id="enc_perdas"><div class="small font-weight-bold mb-1">Entrada das perdas com produto destino</div>
            ${perdas.map((x) => `<div class="pd-linha"><span>${escapar(x.produto)} - ${escapar(x.descricao)}<br><small class="text-muted">Perda de ${escapar(x.componente_descricao || x.componente)}${x.lote ? ` · lote ${escapar(x.lote)}` : ""}</small></span><span>${qtd(x.quantidade)} ${escapar(x.unidade || "")}</span></div>`).join("")}
            <p class="small text-muted mb-0">Entram no setor do produto acabado, sem custo.</p></div>`
        : "";
    const problemasPerdas = (d.perdas_problemas || []).length
        ? `<div class="alert alert-danger py-1 px-2 small mb-2">${d.perdas_problemas.map(escapar).join("<br>")}</div>`
        : "";

    const $m = janela("Encerrar ordem de produção", `${titulo({ ...op, produto_descricao: d.produto.descricao })} · ${qtd(d.quantidade)} ${escapar(d.produto.unidade || "")}`, "modal-lg");
    $m.find(".modal-body").html(`
        ${abertas}${problemasPerdas}
        <div class="d-flex flex-wrap align-items-start justify-content-between mb-2" style="gap:.5rem">
            <p class="small mb-0 flex-fill" style="min-width:14rem">Confira o <strong>ajuste de empenho</strong>: o utilizado mais o perdido de cada componente sai do estoque do setor do componente. ${d.informa_utilizado_todos ? "Informe o utilizado de todos os componentes." : "Informe o utilizado de pelo menos um componente."}</p>
            <a class="btn btn-outline-secondary btn-sm" ${linkPermitido(`${base()}/ppcp/production_orders/${encodeURIComponent(op.codigo)}/empenho`, "ajuste_empenho")} title="Abre a tela do ajuste de empenho (incluir, trocar e excluir componente, lotes e motivos de perda) sem encerrar"><i class="fas fa-balance-scale mr-1"></i>Ajustar empenho</a>
        </div>
        ${d.componentes.length ? `<div class="table-responsive"><table class="table table-sm grid-padrao mb-2"><thead><tr><th>Componente</th><th class="text-right">Utilizado</th><th class="text-right">Perdido</th><th>Setor</th></tr></thead><tbody>${linhas}</tbody></table></div>` : '<p class="text-muted">Esta ordem não tem componentes.</p>'}
        <div class="pd-linha"><span>Entrada do produto acabado</span><span>${entrada}</span></div>
        <div class="pd-linha"><span>Setor do produto acabado</span><span>${setorAcabado}</span></div>
        ${d.produto.lote_serie ? `<div class="pd-linha"><span>Lotes/séries do produto acabado <span class="text-danger">*</span></span><span><span id="enc_lotes_acabado" class="text-muted small mr-2">não informados</span><button type="button" class="btn btn-outline-secondary btn-sm" id="enc_lotes_acabado_btn"><i class="fas fa-layer-group mr-1"></i>Informar lotes</button></span></div>` : ""}
        <div id="enc_custo" aria-live="polite"></div>
        <div class="pd-linha"><span>Custo médio do produto</span><span>${{ ALTERAR_AUTOMATICAMENTE: "será recalculado", NAO_ALTERAR: "não será alterado", PERGUNTAR: "a tela pergunta ao encerrar" }[d.custo_medio] || ""}</span></div>
        ${entradaPerdas}
        <p class="small text-muted mt-2 mb-0">As operações em aberto são finalizadas e a ordem passa para Encerrada. O estorno (Mais ações &gt; Estornar encerramento) desfaz o movimento de estoque.</p>`);
    $m.find(".modal-footer").prepend('<button type="button" class="btn btn-primary" id="btn_confirmar_encerrar"><i class="fas fa-flag-checkered mr-1"></i>Encerrar</button>');
    const quantidadeComp = (i) => {
        const $l = $m.find(`tr[data-i=${i}]`);
        return Math.round((Number($l.find(".enc-util").val() || 0) + Number($l.find(".enc-perd").val() || 0)) * 1e7) / 1e7;
    };
    const desenharCusto = () => {
        const valores = d.componentes.map((c, i) => ({ custo: c.custo, quantidade: quantidadeComp(i) }));
        $m.find("#enc_custo").html(htmlCustoPrevisto(calcularCustoPrevisto(valores, d.custo_previsto), d.produto.unidade));
    };
    desenharCusto();
    $m.on("input change", ".enc-util, .enc-perd", desenharCusto);
    const desenharLotes = () => {
        d.componentes.forEach((c, i) => {
            if (!c.lote_serie) return;
            const $t = $m.find(`tr[data-lotes=${i}] .enc-lotes-texto`);
            if (lotesComp[i]) $t.text(`${resumoLotes(lotesComp[i])} (escolhidos)`);
            else $t.text(c.lotes_sugeridos && c.lotes_sugeridos.length && c.lotes_origem !== "pendente" ? `${resumoLotes(c.lotes_sugeridos)} · ${ORIGEM_LOTES[c.lotes_origem] || ""}` : (ORIGEM_LOTES[c.lotes_origem] || "definidos ao encerrar"));
        });
        if (d.produto.lote_serie) $m.find("#enc_lotes_acabado").text(lotesAcabado ? resumoLotes(lotesAcabado) : "não informados");
    };
    desenharLotes();
    // Quantidade ou setor do componente mudou: a escolha feita na tela deixa de valer (a API sugere de novo)
    $m.on("change", ".enc-util, .enc-perd, .enc-setor", function () {
        const i = Number($(this).closest("tr").data("i"));
        if (lotesComp[i]) { lotesComp[i] = null; desenharLotes(); }
    });
    $m.on("click", ".enc-lotes-btn", async function () {
        const i = Number($(this).data("i"));
        const c = d.componentes[i];
        const setor = Number($m.find(`tr[data-i=${i}] .enc-setor`).val() || 0);
        const quantidade = quantidadeComp(i);
        if (!setor || !(quantidade > 0)) return Swal.fire({ icon: "info", title: "Lotes do componente", text: "Informe o utilizado e o setor do componente antes de escolher os lotes.", confirmButtonColor: "#3d5170" });
        const atuais = lotesComp[i] || (Number(c.setor) === setor ? (c.lotes_sugeridos || []) : []);
        const r = await distribuirLotes({ produto: { codigo: c.produto, descricao: c.descricao }, quantidade, unidade: c.unidade || "", setor, entSai: "S", lotes: atuais, ordem: { producao: op.codigo, item: c.item } });
        if (r) { lotesComp[i] = r; desenharLotes(); }
    });
    const pedirLotesAcabado = async () => {
        const setor = d.setor_acabado.escolher ? Number($m.find("#enc_setor_acabado").val() || 0) : d.setor_acabado.codigo;
        const r = await distribuirLotes({ produto: { codigo: d.produto.codigo, descricao: d.produto.descricao }, quantidade: d.entrada.quantidade, unidade: d.produto.unidade || "", setor, entSai: "E", lotes: lotesAcabado || [] });
        if (r) { lotesAcabado = r; desenharLotes(); }
        return r;
    };
    $m.on("click", "#enc_lotes_acabado_btn", pedirLotesAcabado);
    $m.on("click", "#btn_confirmar_encerrar", async () => {
        const componentes = d.componentes.map((c, i) => {
            const $l = $m.find(`tr[data-i=${i}]`);
            return { item: c.item, produto: c.produto, utilizado: Number($l.find(".enc-util").val() || 0), perdido: Number($l.find(".enc-perd").val() || 0), setor: Number($l.find(".enc-setor").val() || 0) };
        });
        const pendentes = [];
        componentes.forEach((c, i) => {
            if (c.utilizado < 0 || c.perdido < 0) pendentes.push(`${d.componentes[i].descricao}: quantidade negativa`);
            if (c.utilizado > 0 && !c.setor) pendentes.push(`${d.componentes[i].descricao}: informe o setor`);
        });
        const setor_acabado = d.setor_acabado.escolher ? Number($m.find("#enc_setor_acabado").val() || 0) : d.setor_acabado.codigo;
        if (!setor_acabado) pendentes.push("Escolha o setor do produto acabado");
        if (pendentes.length) {
            Swal.fire({ icon: "warning", title: "Confira o ajuste de empenho", html: `<ul class="text-left small mb-0">${pendentes.map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>`, confirmButtonColor: "#3d5170" });
            return;
        }
        if (d.produto.lote_serie && d.entrada.quantidade > 0 && !lotesAcabado && !(await pedirLotesAcabado())) return;
        let alterar_custo_medio = false;
        if (d.custo_medio === "PERGUNTAR") {
            const resp = await Swal.fire({ icon: "warning", title: "Custo médio", text: TEXTO_CUSTO_MEDIO, showCancelButton: true, confirmButtonText: "Sim, movimentar", cancelButtonText: "Não", confirmButtonColor: "#3d5170", allowOutsideClick: false });
            alterar_custo_medio = resp.isConfirmed;
        }
        const corpoLotes = () => ({
            lotes_acabado: lotesAcabado || undefined,
            lotes_componentes: d.componentes.map((c, i) => (lotesComp[i] ? { item: c.item, produto: c.produto, lotes: lotesComp[i] } : null)).filter(Boolean),
        });
        let e = await api_requisicao("POST", `/ordens_producao/${encodeURIComponent(op.codigo)}/encerrar`, { componentes, setor_acabado, alterar_custo_medio, ...corpoLotes() });
        // A API pediu lotes (sem saldo para a escolha automática, por exemplo): a distribuição compartilhada pergunta
        for (let tentativa = 0; tentativa < 2 && !e.ok && e.status === 422 && e.dados && Array.isArray(e.dados.lotes_necessarios) && e.dados.lotes_necessarios.length; tentativa++) {
            const escolhidos = await informarLotesPendentes(e.dados.lotes_necessarios);
            if (!escolhidos) return;
            escolhidos.forEach((x) => {
                if (x.tipo === "acabado") lotesAcabado = x.lotes;
                else {
                    const i = d.componentes.findIndex((c) => Number(c.item) === Number(x.item) && Number(c.produto) === Number(x.produto));
                    if (i >= 0) lotesComp[i] = x.lotes;
                }
            });
            desenharLotes();
            e = await api_requisicao("POST", `/ordens_producao/${encodeURIComponent(op.codigo)}/encerrar`, { componentes, setor_acabado, alterar_custo_medio, ...corpoLotes() });
        }
        if (!e.ok) return avisarErroApi(e, "Não foi possível encerrar");
        $m.modal("hide");
        toastr["success"](`${e.mensagem || `Ordem ${op.codigo} encerrada.`}${e.dados && e.dados.custo_medio_alterado ? " Custo médio do produto atualizado." : ""}`, "Encerrada");
        aoAlterar(op.codigo);
        // Produziu menos que a quantidade da ordem: oferece criar uma ordem nova com o restante, como o desktop
        const produzido = Number(d.entrada.quantidade) + Number(d.entrada.parcial || 0);
        const restante = Math.round((Number(d.quantidade) - produzido) * 100000) / 100000;
        if (d.entrada.origem !== "ordem" && restante > 0) await oferecerSaldo(op, restante, d);
    });
}

async function estornar(op) {
    const confirmacao = await Swal.fire({
        icon: "warning", title: "Estornar o encerramento?",
        html: `<p class="mb-2">${titulo(op)}</p><p class="small text-left mb-0">A ordem volta para <strong>Aberta</strong>, o custo médio do produto volta ao valor de antes do encerramento e o movimento de estoque feito no encerramento é desfeito (os componentes voltam ao estoque de cada setor e as entradas do produto acabado e das perdas com produto destino saem). As operações que o encerramento finalizou voltam a ficar em aberto; os apontamentos e o ajuste de empenho continuam como estão.</p>`,
        showCancelButton: true, confirmButtonText: "Estornar", cancelButtonText: "Cancelar", confirmButtonColor: "#c82333",
    });
    if (!confirmacao.isConfirmed) return;
    const r = await api_requisicao("POST", `/ordens_producao/${encodeURIComponent(op.codigo)}/estornar`, {});
    if (!r.ok) return avisarErroApi(r, "Não foi possível estornar");
    toastr["success"](r.mensagem || `Ordem ${op.codigo} reaberta.`, "Estornada");
    aoAlterar(op.codigo);
}

/** Exclui uma ou mais ordens (tudo ou nada). Devolve true se excluiu. */
export async function excluirOrdens(codigos) {
    const lista = codigos.map(String);
    const resposta = await Swal.fire({
        icon: "warning", title: lista.length === 1 ? `Excluir a ordem ${escapar(lista[0])}?` : `Excluir ${lista.length} ordens?`,
        html: `<p class="small text-left mb-2">Ordens com apontamentos, entradas, pausas, movimento de estoque ou separação não são excluídas: se alguma estiver em uso, nenhuma é excluída. Os pedidos de venda não mudam.</p>
            <label for="motivo_exclusao" class="small d-block text-left mb-1">Motivo da exclusão (mínimo de 20 caracteres)</label>
            <textarea id="motivo_exclusao" class="form-control" rows="2" maxlength="250"></textarea>`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar", confirmButtonColor: "#c82333", focusConfirm: false,
        didOpen: () => document.getElementById("motivo_exclusao").focus(),
        preConfirm: () => {
            const motivo = document.getElementById("motivo_exclusao").value.trim();
            if (motivo.length < 20) { Swal.showValidationMessage(`Informe o motivo com pelo menos 20 caracteres (faltam ${20 - motivo.length}).`); return false; }
            return motivo;
        },
    });
    if (!resposta.isConfirmed) return false;
    const r = await api_requisicao("DELETE", `/ordens_producao/${lista.map(encodeURIComponent).join(",")}?${new URLSearchParams({ motivo: resposta.value })}`);
    if (r.status === 409 && r.dados && Array.isArray(r.dados.em_uso)) {
        await Swal.fire({
            icon: "warning", title: "Nenhuma ordem foi excluída",
            html: `<p class="small text-left mb-2">${r.dados.em_uso.length === 1 ? "Esta ordem está em uso" : "Estas ordens estão em uso"}:</p>
                <ul class="small text-left mb-2">${r.dados.em_uso.map((u) => `<li><strong>OP ${escapar(u.codigo)}</strong>: ${u.motivos.map(escapar).join("; ")}</li>`).join("")}</ul>
                <p class="small text-left text-muted mb-0">Desmarque ${r.dados.em_uso.length === 1 ? "essa ordem" : "essas ordens"} e exclua as demais.</p>`,
            confirmButtonColor: "#3d5170",
        });
        return false;
    }
    if (!r.ok) { avisarErroApi(r, "Não foi possível excluir"); return false; }
    toastr["success"](r.mensagem || "Ordem(ns) excluída(s).", "Excluída");
    return true;
}

/** Liga o menu (uma vez por página). aoAlterar(codigo) recarrega a grid/prévia ou a visualização depois de uma ação. */
export function ligarAcoesOrdem({ depoisDeAlterar = () => {}, depoisDeExcluir = () => {} } = {}) {
    aoAlterar = depoisDeAlterar;
    $(document).on("click", "[data-acao-op]", async function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-op");
        const op = ordens.get(String($(this).data("codigo"))) || { codigo: $(this).data("codigo") };
        switch (acao) {
            case "operacoes": operacoes(op); break;
            case "componentes": componentes(op); break;
            case "apontamentos": apontamentos(op); break;
            case "pedidos": pedidos(op); break;
            case "painel": painel(op); break;
            case "relatorio": relatorio(op); break;
            case "imprimir_modelo": imprimirComModelo(op.codigo, { tipo: "ordem_producao" }); break;
            case "etiquetas": etiquetas(op); break;
            case "etiquetas_modelo": abrirGeracaoEtiquetas({ origem: "ORDEM_PRODUCAO", ids: [op.codigo] }); break;
            case "etiquetas_operacao": location.href = `${base()}/ppcp/operation_labels?op=${encodeURIComponent(op.codigo)}`; break;
            case "encerrar": encerrar(op); break;
            case "ajuste_empenho": location.href = `${base()}/ppcp/production_orders/${encodeURIComponent(op.codigo)}/empenho`; break;
            case "estornar": estornar(op); break;
            case "excluir": if (await excluirOrdens([op.codigo])) depoisDeExcluir([op.codigo]); break;
            case "editar": location.href = `${base()}/ppcp/production_orders/edit/${encodeURIComponent(op.codigo)}`; break;
            case "duplicar": location.href = `${base()}/ppcp/production_orders/duplicate/${encodeURIComponent(op.codigo)}`; break;
            case "parcial": encerrarParcial(op, { titulo: titulo(op), encerrarOrdem: () => encerrar(op), depois: () => aoAlterar(op.codigo) }); break;
            case "estornar_parcial": estornarParcial(op, { titulo: titulo(op), depois: () => aoAlterar(op.codigo) }); break;
            case "separar": separarEstoque(op, { titulo: titulo(op), depois: () => aoAlterar(op.codigo) }); break;
            default: break;
        }
    });
}
