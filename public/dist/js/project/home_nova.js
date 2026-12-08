import {
    escapar, brl, inteiro, dataBr, andamento, comparar, cartao, cartaoBloqueado,
    ligarSegmentos, marcarSegmento, carregarEmpresas, lerSalvos, guardarSalvos, consultar,
} from "../helpers/tela_inicial.js";
import { criarPainelDetalhe } from "../helpers/painel_detalhe.js";
import { avisoPermissao } from "../helpers/permissao.js";
import { abrirTelaFiltrada } from "../helpers/acoes_registro.js";
import { corParaHex } from "../general/status/utils/cores.js";
import { carregarResumo, desenharResumo } from "../financial/projects/utils/detalhe.js";
import { ligarAcoesProjeto, lembrar, urlPainel } from "../financial/projects/utils/acoes.js";
import { SAUDE, ORDEM_SAUDE, seloSaude } from "./projeto_saude.js";

/*
 * Projetos > Tela inicial: a carteira de projetos (decisões em ../api/docs/projetos/tela_inicial_revisao.md).
 * Uma consulta só, GET /projeto/painel (1023.01), com:
 *  - Posição de hoje: projetos ativos, atrasados, meus projetos (pelo papel), contas a receber/pagar em aberto, saldo,
 *    orçamentos/pedidos, OPs e atividades vencidas;
 *  - No período: recebido, pago, orçamentos/pedidos lançados e faturados, OPs, projetos e atividades, comparados com o
 *    mesmo trecho do período anterior (comparação justa de helpers/tela_inicial.js);
 *  - Para acompanhar: atrasados, pago acima do estimado, atividades vencidas, sem status/responsável/interessados/prazo;
 *  - Carteira: por projeto, os recebimentos, pagamentos, orçamentos/pedidos e OPs (o que ficava nas abas da tela antiga),
 *    com "Ver todos" abrindo a tela de origem já filtrada pelo projeto.
 * Cada bloco sem a permissão da tela de origem volta { bloqueado, mensagem } e aparece com o cadeado (nunca oculto).
 * Clique no nome do projeto abre a prévia do projeto (a mesma da listagem de Projetos, com o "Mais ações").
 */

const CHAVE = "projetos_tela_inicial_filtros";
const LIMITE = 10;
const PERIODOS = ["mes", "mes_anterior", "30d", "ano"];
const filtros = { periodo: "mes", empresa: "", status: "", responsavel: "", meus: "" };
let dados = null;
let acompanharAtual = null;

const PAPEL = { responsavel: "Responsável", interessado: "Interessado", ambos: "Responsável e interessado" };
const ROTULO_ANTERIOR = { mes: "mês anterior", mes_anterior: "mês anterior", ano: "ano anterior", "30d": "30 dias anteriores" };
const bloqueado = (x) => !!(x && x.bloqueado);
const pequeno = (t) => `<small>${t}</small>`;
const plural = (n, um, varios) => `${inteiro(n)} ${Number(n) === 1 ? um : varios}`;

// ---------- Peças das listas ----------

function seloStatus(status) {
    if (!status) return '<span class="ti-selo ti-selo-aviso">Sem status</span>';
    const cor = status.cor === null || status.cor === undefined ? "" : ` style="background:${corParaHex(status.cor)}"`;
    return `<span class="ti-selo ti-selo-neutro"><span class="ti-status-cor"${cor}></span>${escapar(status.nome || `Status ${status.codigo}`)}</span>`;
}

function selos(p) {
    const lista = [];
    if (p.papel && PAPEL[p.papel]) {
        const icone = p.papel === "interessado" ? "fa-eye" : "fa-user-check";
        lista.push(`<span class="ti-selo ti-selo-neutro" title="Seu papel neste projeto"><i class="fas ${icone}" aria-hidden="true"></i>${PAPEL[p.papel]}</span>`);
    }
    lista.push(seloStatus(p.status));
    if (p.prazos && p.prazos.atrasado) lista.push(`<span class="ti-selo ti-selo-alerta">${plural(p.prazos.dias_atraso, "dia", "dias")} de atraso</span>`);
    if (p.ativo === "N") lista.push('<span class="ti-selo ti-selo-aviso">Inativo</span>');
    return lista.join("");
}

function linhaSecundaria(p) {
    const partes = [];
    if (p.cliente && p.cliente.nome) partes.push(escapar(p.cliente.nome));
    partes.push(p.responsavel ? `Resp.: ${escapar(p.responsavel.nome || `colaborador ${p.responsavel.codigo}`)}` : "Sem responsável");
    return `Cód. ${escapar(p.codigo)} · ${partes.join(" · ")}`;
}

/** Link para a tela de origem já filtrada pelo projeto (Mais ações do projeto); sem a permissão, o aviso no clique. */
function linkOrigem(p, acao, texto) {
    const aviso = avisoPermissao(acao);
    const atributos = aviso ? `data-sem-permissao="${escapar(aviso)}"` : `data-acao-projeto="${acao}" data-codigo="${escapar(p.codigo)}"`;
    return `<a href="#" class="ti-link-acao" ${atributos}>${aviso ? '<i class="fas fa-lock mr-1" aria-hidden="true"></i>' : ""}${texto}</a>`;
}

function itemProjeto(p, numeros, acoes = "") {
    lembrar({ codigo: p.codigo, descricao: p.descricao });
    const nums = numeros.filter(Boolean).map(([rotulo, valor, classe]) => `<div><dt>${rotulo}</dt><dd${classe ? ` class="${classe}"` : ""}>${valor}</dd></div>`).join("");
    return `<li class="ti-proj">
        <div class="ti-proj-topo"><button type="button" class="ti-proj-nome" data-previa="${escapar(p.codigo)}" title="Abrir a prévia do projeto">${escapar(p.descricao || `Projeto ${p.codigo}`)}</button>${selos(p)}</div>
        <span class="ti-sub">${linhaSecundaria(p)}</span>
        ${nums ? `<dl class="ti-proj-nums">${nums}</dl>` : ""}
        ${acoes ? `<div class="ti-proj-rodape">${acoes}</div>` : ""}
    </li>`;
}

function semAcesso(x, texto) {
    return `<p class="ti-vazio"><i class="fas fa-lock mr-1" aria-hidden="true"></i> ${escapar(texto)} <button type="button" class="ti-kpi-bloqueado" data-aviso="${escapar(x.mensagem || texto)}">Ver o caminho da permissão</button></p>`;
}

function lista(itens, desenhar, vazio, total) {
    if (!itens.length) return `<p class="ti-vazio">${vazio}</p>`;
    const mais = total > itens.length ? `<p class="ti-mais">Mostrando ${inteiro(itens.length)} de ${plural(total, "projeto", "projetos")}. Veja todos no Resumo dos projetos.</p>` : "";
    return `<ul class="ti-projetos">${itens.map(desenhar).join("")}</ul>${mais}`;
}

// ---------- Posição de hoje ----------

function desenharHoje(h) {
    const p = h.projetos;
    const meus = p.meus || {};
    const partesMeus = [["responsavel", "responsável"], ["interessado", "interessado"], ["ambos", "os dois"]]
        .filter(([k]) => meus[k]).map(([k, t]) => `${inteiro(meus[k])} ${t}`);
    const cards = [
        cartao("fa-hard-hat", "Projetos", inteiro(p.total), [
            { html: `${inteiro(p.andamento.em_andamento)} em andamento · ${inteiro(p.andamento.nao_iniciado)} não iniciado(s)` },
            p.andamento.concluido ? { html: `${inteiro(p.andamento.concluido)} concluído(s)` } : null,
        ], "Projetos da carteira (com os filtros acima): em andamento = com início real e sem fim real"),
        cartao("fa-exclamation-triangle", "Atrasados", inteiro(p.atrasados), [
            { classe: p.atrasados ? "ti-desce" : "ti-neutro", html: `<b>${inteiro(p.a_vencer_30d)}</b> a vencer em 30 dias` },
            p.sem_prazo ? { html: `${inteiro(p.sem_prazo)} sem prazo (fim estimado)` } : null,
        ], "Fim estimado antes de hoje e sem fim real"),
        cartao("fa-user-check", "Meus projetos", inteiro(meus.total || 0), [
            { html: partesMeus.length ? partesMeus.join(" · ") : "você não é responsável nem interessado" },
        ], "Projetos em que você é o responsável ou um dos interessados"),
    ];
    if (bloqueado(h.receber)) cards.push(cartaoBloqueado("fa-hand-holding-usd", "A receber em aberto", h.receber.mensagem));
    else cards.push(cartao("fa-hand-holding-usd", "A receber em aberto", brl(h.receber.aberto), [
        { classe: h.receber.vencido > 0 ? "ti-desce" : "ti-neutro", html: `<b>${brl(h.receber.vencido)}</b> vencido` },
        { html: `${plural(h.receber.titulos_abertos, "título", "títulos")} · recebido ${brl(h.receber.pago)}${h.receber.so_os_seus ? " · só os seus" : ""}` },
    ], "Títulos dos projetos em aberto, de qualquer vencimento"));
    if (bloqueado(h.pagar)) cards.push(cartaoBloqueado("fa-money-bill-wave", "A pagar em aberto", h.pagar.mensagem));
    else cards.push(cartao("fa-money-bill-wave", "A pagar em aberto", brl(h.pagar.aberto), [
        { classe: h.pagar.vencido > 0 ? "ti-desce" : "ti-neutro", html: `<b>${brl(h.pagar.vencido)}</b> vencido` },
        { html: `pago ${brl(h.pagar.pago)}${h.pagar.custo_estourado ? ` · ${plural(h.pagar.custo_estourado, "projeto", "projetos")} acima do custo estimado` : ""}` },
    ], "Títulos dos projetos em aberto, de qualquer vencimento"));
    if (h.saldo === null || h.saldo === undefined) {
        const x = bloqueado(h.pagar) ? h.pagar : h.receber;
        cards.push(cartaoBloqueado("fa-balance-scale", "Saldo (recebido − pago)", (x && x.mensagem) || "Sem permissão para ver o contas a receber e o contas a pagar."));
    } else {
        cards.push(cartao("fa-balance-scale", "Saldo (recebido − pago)", `<span class="${h.saldo < 0 ? "ti-atraso" : ""}">${brl(h.saldo)}</span>`, [
            { html: `recebido ${brl(h.receber.pago)} · pago ${brl(h.pagar.pago)}` },
        ], "Tudo o que já foi recebido menos o que já foi pago nos projetos (o mesmo saldo da prévia)"));
    }
    if (bloqueado(h.vendas)) cards.push(cartaoBloqueado("fa-file-alt", "Orçamentos e pedidos", h.vendas.mensagem));
    else cards.push(cartao("fa-file-alt", "Orçamentos e pedidos", inteiro(h.vendas.quantidade), [
        { html: `${brl(h.vendas.valor_total)} no total` },
        { html: `${inteiro(h.vendas.faturados)} faturado(s) · ${inteiro(h.vendas.nao_faturados)} a faturar` },
    ], "Orçamentos e pedidos ligados aos projetos, sem os cancelados"));
    if (bloqueado(h.ops)) cards.push(cartaoBloqueado("fa-industry", "OPs abertas", h.ops.mensagem));
    else cards.push(cartao("fa-industry", "OPs abertas", inteiro(h.ops.abertas), [
        { classe: h.ops.atrasadas ? "ti-desce" : "ti-neutro", html: `<b>${inteiro(h.ops.atrasadas)}</b> atrasada(s)` },
        { html: `${inteiro(h.ops.encerradas)} encerrada(s)` },
    ], "Ordens de produção dos pedidos de origem dos projetos"));
    if (bloqueado(h.atividades)) cards.push(cartaoBloqueado("fa-tasks", "Atividades vencidas", h.atividades.mensagem));
    else cards.push(cartao("fa-tasks", "Atividades vencidas", inteiro(h.atividades.vencidas), [
        { html: `${inteiro(h.atividades.em_andamento)} em andamento · ${inteiro(h.atividades.nao_iniciadas)} não iniciada(s)` },
        { html: `${inteiro(h.atividades.concluidas)} de ${inteiro(h.atividades.total)} concluída(s)` },
    ], "Atividades com o fim estimado antes de hoje e sem fim real"));
    $("#tp_hoje").html(cards.join(""));

    // Projetos por status: o clique filtra por ele (de novo, volta a todos)
    const atual = filtros.status;
    $("#tp_por_status").html((h.por_status || []).map((s) => {
        const valor = s.codigo ? String(s.codigo) : "sem";
        const cor = s.cor === null || s.cor === undefined ? "" : ` style="background:${corParaHex(s.cor)}"`;
        return `<button type="button" class="tp-status" data-status="${valor}" aria-pressed="${atual === valor}" title="Mostrar só os projetos com este status">
            <span class="ti-status-cor"${cor}></span>${escapar(s.nome || "Sem status")} <b>${inteiro(s.quantidade)}</b></button>`;
    }).join(""));
}

// ---------- No período ----------

function desenharPeriodo(d) {
    const per = d.periodo;
    const sit = andamento(per.ini, per.fim);
    const rotulo = ROTULO_ANTERIOR[per.tipo] || "período anterior";
    const comp = (x, formato, sentido = "bom", realizado = false) => comparar({ atual: x.valor, anterior: x.anterior, rotulo, formato, sentido, situacao: sit, realizado });
    const n = d.no_periodo;
    const cards = [];
    if (bloqueado(n.receber)) cards.push(cartaoBloqueado("fa-hand-holding-usd", "Recebido", n.receber.mensagem));
    else cards.push(cartao("fa-hand-holding-usd", "Recebido", brl(n.receber.recebido.valor), [
        comp(n.receber.recebido, brl, "bom"), { html: `${plural(n.receber.titulos.valor, "título", "títulos")} · a vencer no período ${brl(n.receber.a_vencer.valor)}` },
    ], "Títulos dos projetos baixados com a data do pagamento no período"));
    if (bloqueado(n.pagar)) cards.push(cartaoBloqueado("fa-money-bill-wave", "Pago", n.pagar.mensagem));
    else cards.push(cartao("fa-money-bill-wave", "Pago", brl(n.pagar.pago.valor), [
        comp(n.pagar.pago, brl, "neutro"), { html: `${plural(n.pagar.titulos.valor, "título", "títulos")} · a vencer no período ${brl(n.pagar.a_vencer.valor)}` },
    ], "Títulos dos projetos baixados com a data do pagamento no período"));
    if (bloqueado(n.vendas)) {
        cards.push(cartaoBloqueado("fa-file-alt", "Orçamentos/pedidos lançados", n.vendas.mensagem));
        cards.push(cartaoBloqueado("fa-file-invoice", "Faturados", n.vendas.mensagem));
    } else {
        cards.push(cartao("fa-file-alt", "Orçamentos/pedidos lançados", inteiro(n.vendas.lancados.valor), [
            comp(n.vendas.lancados, inteiro, "bom"), { html: `${brl(n.vendas.valor_lancado.valor)} lançado(s)` },
        ], "Orçamentos e pedidos dos projetos cadastrados no período (sem os cancelados)"));
        cards.push(cartao("fa-file-invoice", "Faturados", inteiro(n.vendas.faturados.valor), [
            comp(n.vendas.faturados, inteiro, "bom"), { html: `${brl(n.vendas.valor_faturado.valor)} faturado(s)` },
        ], "Dos lançados no período, os que já foram faturados"));
    }
    if (bloqueado(n.ops)) cards.push(cartaoBloqueado("fa-industry", "OPs encerradas", n.ops.mensagem));
    else cards.push(cartao("fa-industry", "OPs encerradas", inteiro(n.ops.encerradas.valor), [
        comp(n.ops.encerradas, inteiro, "bom"), { html: `${inteiro(n.ops.iniciadas.valor)} iniciada(s) no período` },
    ], "Ordens de produção dos projetos encerradas no período"));
    cards.push(cartao("fa-flag-checkered", "Projetos concluídos", inteiro(n.projetos.concluidos.valor), [
        comp(n.projetos.concluidos, inteiro, "bom"),
        { html: `${inteiro(n.projetos.iniciados.valor)} iniciado(s) · ${inteiro(n.projetos.cadastrados.valor)} cadastrado(s)` },
    ], "Pelo fim real (concluídos), início real (iniciados) e data de cadastro"));
    if (bloqueado(n.atividades)) cards.push(cartaoBloqueado("fa-tasks", "Atividades concluídas", n.atividades.mensagem));
    else cards.push(cartao("fa-tasks", "Atividades concluídas", inteiro(n.atividades.concluidas.valor), [comp(n.atividades.concluidas, inteiro, "bom")],
        "Atividades dos projetos com o fim real no período"));
    $("#tp_periodo").html(cards.join(""));
    $("#tp_texto_periodo").text(`· ${dataBr(per.ini)} a ${dataBr(per.fim)}, comparado com ${dataBr(per.anterior.ini)} a ${dataBr(per.anterior.fim)}`);
}

// ---------- Para acompanhar ----------

const ACOMPANHAR = [
    { chave: "atrasados", titulo: "Atrasados", detalhe: "Fim estimado vencido", condicao: [{ campo: "atrasado", operador: "sim" }],
        numeros: (p) => [["Fim estimado", dataBr(p.prazos.fim_estimado)], ["Atraso", plural(p.prazos.dias_atraso, "dia", "dias"), "ti-atraso"]] },
    { chave: "custo_estourado", titulo: "Pago acima do estimado", detalhe: "Custo pago maior que o estimado", condicao: [{ campo: "custo_estourado", operador: "sim" }],
        numeros: (p) => [["Custo estimado", brl(p.custo_estimado)], ["Pago", brl(p.pago)], ["Excedente", brl(p.excedente), "ti-atraso"]] },
    { chave: "atividades_vencidas", titulo: "Atividades vencidas", detalhe: "Projetos com atividade vencida", condicao: [{ campo: "atividades_vencidas", operador: "maior", valor: 0 }],
        numeros: (p) => [["Vencidas", inteiro(p.atividades.vencidas), "ti-atraso"], ["Em andamento", inteiro(p.atividades.em_andamento)], ["Concluídas", `${inteiro(p.atividades.concluidas)} de ${inteiro(p.atividades.total)}`]] },
    { chave: "sem_prazo", titulo: "Sem prazo", detalhe: "Sem fim estimado", condicao: [{ campo: "fim_estimado", operador: "vazio" }, { campo: "fim_real", operador: "vazio" }] },
    { chave: "sem_status", titulo: "Sem status", detalhe: "Status não informado", condicao: [{ campo: "status", operador: "vazio" }] },
    { chave: "sem_responsavel", titulo: "Sem responsável", detalhe: "Responsável não informado", condicao: [{ campo: "responsavel", operador: "vazio" }] },
    { chave: "sem_interessados", titulo: "Sem interessados", detalhe: "Nenhum interessado", condicao: [{ campo: "interessado", operador: "vazio" }] },
];
const numerosPadrao = (p) => [["Fim estimado", p.prazos.fim_estimado ? dataBr(p.prazos.fim_estimado) : "—"], ["Início real", p.prazos.inicio_real ? dataBr(p.prazos.inicio_real) : "—"]];

function desenharAcompanhar(a) {
    const tiles = ACOMPANHAR.map((c) => {
        const x = a[c.chave];
        if (bloqueado(x)) {
            return `<a href="#" class="ti-hoje-sem-acesso" data-sem-permissao="${escapar(x.mensagem)}"><span class="ti-hoje-num"><i class="fas fa-lock" aria-hidden="true"></i></span>
                <span class="ti-hoje-texto"><strong>${c.titulo}</strong><small>Sem permissão para ver</small></span></a>`;
        }
        const total = Number(x.total) || 0;
        const atencao = total && ["atrasados", "custo_estourado", "atividades_vencidas"].includes(c.chave);
        return `<a href="#" role="button" class="tp-acompanhar" data-chave="${c.chave}" aria-pressed="${acompanharAtual === c.chave}">
            <span class="ti-hoje-num${total ? (atencao ? " ti-atencao" : "") : " ti-zero"}">${inteiro(total)}</span>
            <span class="ti-hoje-texto"><strong>${c.titulo}</strong><small>${c.detalhe}</small></span></a>`;
    });
    $("#tp_acompanhar").addClass("ti-hoje-duas").html(tiles.join(""));
    desenharListaAcompanhar();
}

function desenharListaAcompanhar() {
    const a = dados && dados.acompanhar;
    const c = ACOMPANHAR.find((x) => x.chave === acompanharAtual);
    if (!a || !c || bloqueado(a[c.chave])) return $("#tp_acompanhar_lista").html("");
    const x = a[c.chave];
    const cab = `<div class="ti-lista-cabecalho">
        <strong>${c.titulo} · ${plural(x.total, "projeto", "projetos")}</strong>
        ${x.total ? `<a href="#" class="ti-link-acao tp-ver-resumo" data-acompanhar="${c.chave}">Ver todos no resumo</a>` : ""}</div>`;
    $("#tp_acompanhar_lista").html(cab + lista(x.itens || [], (p) => itemProjeto(p, (c.numeros || numerosPadrao)(p)), "Nenhum projeto nesta situação.", x.total));
}

// ---------- Saúde dos projetos (etapa 6, decisão 13) ----------

function desenharSaude(s) {
    const $card = $("#tp_card_saude");
    // Bloco ausente (API anterior à etapa 6): o cartão não aparece
    if (!s) return $card.prop("hidden", true);
    $card.prop("hidden", false);
    if (bloqueado(s)) {
        $("#tp_saude").html("");
        return $("#tp_saude_piores").html(semAcesso(s, "Sem permissão para ver a saúde dos projetos."));
    }
    const c = s.contagem || {};
    // Universo da contagem: "em acompanhamento" (ativos com tarefas ou fim estimado nos últimos 12 meses)
    $("#tp_titulo_saude small").text(s.universo === "em_acompanhamento"
        ? `· ${plural(s.total ?? ORDEM_SAUDE.reduce((t, k) => t + (Number(c[k]) || 0), 0), "projeto em acompanhamento", "projetos em acompanhamento")} · clique para ver no Resumo`
        : "· clique para ver no Resumo dos projetos");
    $("#tp_saude").attr("data-universo", s.universo || "");
    // "Sem cronograma" fica de fora: projeto sem fim estimado e sem tarefas não entra em "Em acompanhamento" (a contagem
    // seria sempre 0); esses projetos aparecem em "Sem prazo", no bloco "Para acompanhar"
    $("#tp_saude").html(ORDEM_SAUDE.filter((k) => k !== "sem_cronograma").map((k) => {
        const n = Number(c[k]) || 0;
        return `<a href="#" role="button" class="tp-saude" data-saude="${k}" title="${escapar(SAUDE[k].dica)}">
            <span class="ts-saude-num ${n ? `saude-${k}` : "saude-zero"}">${inteiro(n)}</span>
            <span class="ts-saude-texto"><strong>${SAUDE[k].rotulo}</strong><small>${n === 1 ? "projeto" : "projetos"}</small></span></a>`;
    }).join(""));
    const piores = Array.isArray(s.piores) ? s.piores.slice(0, 5) : [];
    $("#tp_saude_piores").html(!piores.length ? (Number(c.atrasado) || Number(c.atencao) ? "" : '<p class="ti-vazio mt-3 mb-0">Nenhum projeto atrasado nem em atenção.</p>')
        : `<div class="ti-lista-cabecalho mt-3"><strong>Os mais atrasados</strong></div><ul class="ts-piores">${piores.map((p) => `<li>
            ${seloSaude(p.situacao, p.motivo)}
            <a class="ts-nome" href="${urlPainel(p.id ?? p.codigo)}" title="Abrir o Painel do projeto">${escapar(p.descricao || `Projeto ${p.codigo ?? p.id}`)}</a>
            <span class="ti-sub">Cód. ${escapar(p.codigo ?? p.id)}${Number(p.dias_atraso) > 0 ? ` · <span class="ti-atraso">${plural(p.dias_atraso, "dia", "dias")} de atraso</span>` : ""}</span>
            ${p.motivo ? `<span class="saude-motivo">${escapar(p.motivo)}</span>` : ""}
        </li>`).join("")}</ul>`);
}

// ---------- Carteira ----------

const CARTEIRA = {
    recebimentos: {
        alvo: "#tp_cart_recebimentos", vazio: "Nenhum projeto com recebimento no período nem título a receber em aberto.",
        acoes: (p) => linkOrigem(p, "receber", "Ver todos os títulos"),
        numeros: (p) => [
            ["Recebido no período", `${brl(p.no_periodo)}${p.titulos_no_periodo ? ` ${pequeno(plural(p.titulos_no_periodo, "título", "títulos"))}` : ""}`],
            ["Em aberto", brl(p.aberto)], ["Vencido", brl(p.vencido), p.vencido > 0 ? "ti-atraso" : ""], ["Recebido (total)", brl(p.realizado)],
        ],
        condicao: { op: "OU", itens: [{ campo: "recebido", operador: "maior", valor: 0 }, { campo: "a_receber", operador: "maior", valor: 0 }] },
    },
    pagamentos: {
        alvo: "#tp_cart_pagamentos", vazio: "Nenhum projeto com pagamento no período nem título a pagar em aberto.",
        acoes: (p) => linkOrigem(p, "pagar", "Ver todos os títulos"),
        numeros: (p) => [
            ["Pago no período", `${brl(p.no_periodo)}${p.titulos_no_periodo ? ` ${pequeno(plural(p.titulos_no_periodo, "título", "títulos"))}` : ""}`],
            ["Em aberto", brl(p.aberto)], ["Vencido", brl(p.vencido), p.vencido > 0 ? "ti-atraso" : ""], ["Pago (total)", brl(p.realizado)],
        ],
        condicao: { op: "OU", itens: [{ campo: "pago", operador: "maior", valor: 0 }, { campo: "a_pagar", operador: "maior", valor: 0 }] },
    },
    vendas: {
        alvo: "#tp_cart_vendas", vazio: "Nenhum projeto com orçamento ou pedido.",
        acoes: (p) => linkOrigem(p, "orcamentos", "Orçamentos") + linkOrigem(p, "pedidos", "Pedidos"),
        numeros: (p) => [
            ["Lançados no período", `${inteiro(p.lancados_no_periodo)} ${pequeno(brl(p.valor_lancado_no_periodo))}`],
            ["Faturados no período", `${inteiro(p.faturados_no_periodo)} ${pequeno(brl(p.valor_faturado_no_periodo))}`],
            ["A faturar", `${inteiro(p.vendas.nao_faturados)} ${pequeno(brl(p.vendas.valor_nao_faturados))}`],
            ["Total", `${inteiro(p.vendas.quantidade)} ${pequeno(brl(p.vendas.valor_total))}`],
        ],
        condicao: { op: "OU", itens: [{ campo: "pedidos_faturados", operador: "maior", valor: 0 }, { campo: "pedidos_nao_faturados", operador: "maior", valor: 0 }] },
    },
    ops: {
        alvo: "#tp_cart_ops", vazio: "Nenhum projeto com ordem de produção aberta ou movimentada no período.",
        acoes: (p) => linkOrigem(p, "ops", "Ver todas as OPs"),
        numeros: (p) => [
            ["Abertas", inteiro(p.ops.abertas)], ["Atrasadas", inteiro(p.ops.atrasadas), p.ops.atrasadas ? "ti-atraso" : ""],
            ["Iniciadas no período", inteiro(p.iniciadas_no_periodo)], ["Encerradas no período", inteiro(p.encerradas_no_periodo)],
        ],
        condicao: { op: "E", itens: [{ campo: "ops_abertas", operador: "maior", valor: 0 }] },
    },
};
const TEXTO_BLOQUEIO = {
    recebimentos: "Sem permissão para ver o contas a receber.", pagamentos: "Sem permissão para ver o contas a pagar.",
    vendas: "Sem permissão para ver orçamentos e pedidos.", ops: "Sem permissão para ver as ordens de produção.",
};

function desenharCarteira(c) {
    Object.entries(CARTEIRA).forEach(([bloco, cfg]) => {
        const x = c[bloco];
        const $qtd = $(`.tp-qtd[data-bloco="${bloco}"]`);
        if (bloqueado(x)) {
            $qtd.text("");
            $(`.tp-ver-resumo[data-bloco="${bloco}"]`).addClass("d-none");
            return $(cfg.alvo).html(semAcesso(x, TEXTO_BLOQUEIO[bloco]));
        }
        $(`.tp-ver-resumo[data-bloco="${bloco}"]`).removeClass("d-none");
        $qtd.text(`· ${plural(x.total, "projeto", "projetos")}`);
        $(cfg.alvo).html(lista(x.itens || [], (p) => itemProjeto(p, cfg.numeros(p), cfg.acoes(p)), cfg.vazio, x.total));
    });
}

// ---------- Sem a permissão da tela (1023.01) ----------

function desenharSemPermissao(mensagem) {
    const aviso = mensagem || "Você não tem permissão para consultar projetos.";
    $("#tp_hoje").html([["fa-hard-hat", "Projetos"], ["fa-exclamation-triangle", "Atrasados"], ["fa-hand-holding-usd", "A receber em aberto"], ["fa-money-bill-wave", "A pagar em aberto"]]
        .map(([i, t]) => cartaoBloqueado(i, t, aviso)).join(""));
    $("#tp_por_status").html("");
    $("#tp_periodo").html([["fa-hand-holding-usd", "Recebido"], ["fa-money-bill-wave", "Pago"], ["fa-file-alt", "Orçamentos/pedidos lançados"], ["fa-industry", "OPs encerradas"]]
        .map(([i, t]) => cartaoBloqueado(i, t, aviso)).join(""));
    $("#tp_texto_periodo").text("");
    $("#tp_acompanhar").html("");
    $("#tp_acompanhar_lista").html(semAcesso({ mensagem: aviso }, "Sem permissão para consultar projetos."));
    Object.entries(CARTEIRA).forEach(([bloco, cfg]) => { $(`.tp-qtd[data-bloco="${bloco}"]`).text(""); $(cfg.alvo).html(semAcesso({ mensagem: aviso }, "Sem permissão para consultar projetos.")); });
}

function desenharAvisos(d) {
    const avisos = [];
    const h = d.hoje;
    if (h.receber && h.receber.so_os_seus) avisos.push("Contas a receber: você vê só os títulos em que é o vendedor (sem a permissão 102.14).");
    if (h.vendas && h.vendas.so_os_seus) avisos.push("Orçamentos e pedidos: você vê só os seus (sem as permissões 017.13 e 019.09).");
    if (h.vendas && h.vendas.so_produtos_do_resumo) avisos.push("Orçamentos e pedidos: entram só os produtos marcados para o resumo de projetos.");
    $("#tp_avisos").toggleClass("d-none", !avisos.length).html(avisos.map(escapar).join("<br>"));
}

// ---------- Carregar ----------

function parametros() {
    const p = new URLSearchParams({ periodo: filtros.periodo, limite: LIMITE });
    ["empresa", "status", "responsavel"].forEach((k) => { if (filtros[k]) p.set(k, filtros[k]); });
    if (filtros.meus) p.set("meus", "1");
    return p;
}

function descrever() {
    const partes = [];
    if (filtros.empresa) partes.push(`empresa ${$("#tp_empresa option:selected").text()}`);
    if (filtros.status) partes.push(`status ${$("#tp_status option:selected").text()}`);
    if (filtros.responsavel === "eu") partes.push("você é o responsável");
    if (filtros.meus) partes.push("só os seus projetos (responsável ou interessado)");
    const base = dados ? `Projetos ativos · posição de ${dataBr(dados.hoje.data)}` : "Projetos ativos";
    $("#tp_resumo").text([base, ...partes].join(" · "));
}

let pedido = 0;
async function carregar() {
    guardarSalvos(CHAVE, filtros);
    const meu = ++pedido;
    $("#tp_resumo").html('<i class="fas fa-spinner fa-spin mr-1"></i> Calculando…');
    $("#tp_atualizar i").addClass("fa-spin");
    const r = await consultar(`/projeto/painel?${parametros()}`);
    if (meu !== pedido) return;
    $("#tp_atualizar i").removeClass("fa-spin");
    if (!r.ok) {
        dados = null;
        if (r.status === 403) { desenharSemPermissao(r.mensagem); descrever(); return; }
        $("#tp_resumo").text("");
        return Swal.fire({ icon: "error", title: "Tela inicial de Projetos", text: (r.status === 404 || r.status === 422) && r.mensagem ? r.mensagem : "Não foi possível calcular os números agora. Tente novamente." });
    }
    dados = r.dados;
    if (!acompanharAtual || !ACOMPANHAR.some((c) => c.chave === acompanharAtual)) {
        const primeiro = ACOMPANHAR.find((c) => !bloqueado(dados.acompanhar[c.chave]) && Number(dados.acompanhar[c.chave].total) > 0);
        acompanharAtual = primeiro ? primeiro.chave : "atrasados";
    }
    desenharAvisos(dados);
    desenharHoje(dados.hoje);
    desenharSaude(dados.saude);
    desenharPeriodo(dados);
    desenharAcompanhar(dados.acompanhar);
    desenharCarteira(dados.carteira);
    descrever();
}

/** Abre o Resumo dos projetos com os mesmos filtros desta tela e, quando houver, uma condição do filtro avançado. */
function abrirResumo(condicao, saude = "") {
    abrirTelaFiltrada({
        chave: "resumo_projetos", rota: "project/projects_summary", condicao: condicao || null,
        filtros: { texto: "", ativo: "S", empresa: filtros.empresa, status: filtros.status, responsavel: filtros.responsavel, meus: filtros.meus, saude, cadastro: "todos", cadastro_inicial: "", cadastro_final: "" },
    });
}

$(async function () {
    const salvos = lerSalvos(CHAVE);
    if (PERIODOS.includes(salvos.periodo)) filtros.periodo = salvos.periodo;
    filtros.responsavel = salvos.responsavel === "eu" ? "eu" : "";
    filtros.meus = salvos.meus ? "1" : "";
    marcarSegmento(".tp-periodo", "periodo", filtros.periodo);
    marcarSegmento(".tp-responsavel", "responsavel", filtros.responsavel);
    marcarSegmento(".tp-meus", "meus", filtros.meus);

    // Empresas liberadas e status de projeto (catálogo do Resumo dos projetos; sem 1023.01 a lista fica só com "Sem status")
    const [, catalogo] = await Promise.all([carregarEmpresas("#tp_empresa", salvos.empresa), consultar("/projeto/resumo_projetos/filtros")]);
    const campoStatus = catalogo.ok && catalogo.dados && Array.isArray(catalogo.dados.campos) ? catalogo.dados.campos.find((c) => c.campo === "status") : null;
    if (campoStatus && Array.isArray(campoStatus.opcoes)) {
        $("#tp_status").append(campoStatus.opcoes.map((o) => `<option value="${escapar(o.valor)}">${escapar(o.texto)}</option>`).join(""));
    }
    if (salvos.status && $(`#tp_status option[value="${salvos.status}"]`).length) $("#tp_status").val(salvos.status);
    filtros.empresa = $("#tp_empresa").val() || "";
    filtros.status = $("#tp_status").val() || "";

    let espera = null;
    const recarregar = () => { clearTimeout(espera); espera = setTimeout(carregar, 300); };
    ligarSegmentos(".tp-periodo", "periodo", (v) => { filtros.periodo = v; recarregar(); });
    ligarSegmentos(".tp-responsavel", "responsavel", (v) => { filtros.responsavel = v ? "eu" : ""; recarregar(); });
    ligarSegmentos(".tp-meus", "meus", (v) => { filtros.meus = v ? "1" : ""; recarregar(); });
    $("#tp_empresa").on("change", () => { filtros.empresa = $("#tp_empresa").val() || ""; recarregar(); });
    $("#tp_status").on("change", () => { filtros.status = $("#tp_status").val() || ""; recarregar(); });
    $("#tp_atualizar").on("click", carregar);
    $(document).on("click", ".tp-status", function () {
        const valor = String($(this).data("status"));
        filtros.status = filtros.status === valor ? "" : valor;
        if (filtros.status && !$(`#tp_status option[value="${filtros.status}"]`).length) filtros.status = "";
        $("#tp_status").val(filtros.status);
        recarregar();
    });

    // Para acompanhar: o clique mostra os projetos daquela situação
    $(document).on("click", ".tp-acompanhar", function (e) {
        e.preventDefault();
        acompanharAtual = $(this).data("chave");
        $(".tp-acompanhar").each(function () { $(this).attr("aria-pressed", String($(this).data("chave") === acompanharAtual)); });
        desenharListaAcompanhar();
    });

    // Saúde dos projetos: o Resumo já filtrado pela saúde (com os filtros desta tela)
    $(document).on("click", ".tp-saude", function (e) {
        e.preventDefault();
        // Mesmo universo da contagem: o filtro pronto "Em acompanhamento" do Resumo, mais a saúde escolhida
        const universo = $("#tp_saude").attr("data-universo") === "em_acompanhamento" ? { op: "E", itens: [{ campo: "em_acompanhamento", operador: "sim" }] } : null;
        abrirResumo(universo, String($(this).data("saude")));
    });

    // Ver no Resumo dos projetos: os projetos do bloco, com os filtros desta tela
    $(document).on("click", ".tp-ver-resumo", function (e) {
        e.preventDefault();
        const bloco = $(this).data("bloco");
        const chave = $(this).data("acompanhar");
        if (bloco) return abrirResumo(CARTEIRA[bloco].condicao);
        const c = ACOMPANHAR.find((x) => x.chave === chave);
        abrirResumo(c ? { op: "E", itens: c.condicao } : null);
    });

    // Prévia do projeto (a mesma da listagem de Projetos): clique no nome; Esc fecha
    ligarAcoesProjeto();
    const painel = criarPainelDetalhe({ chave: "projetos_tela_inicial", carregar: carregarResumo, desenhar: desenharResumo });
    $(document).on("click", ".ti-proj-nome[data-previa]", function () {
        painel.abrir($(this).data("previa"));
        painel.elemento[0].focus({ preventScroll: true });
    });
    $(document).on("keydown", (e) => {
        if (e.key === "Escape" && painel.aberto() && !$(e.target).closest(".modal, .swal2-container").length) painel.fechar();
    });

    carregar();
});
