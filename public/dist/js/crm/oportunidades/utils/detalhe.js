import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { avisoPermissao, linkPermitido } from "../../../helpers/permissao.js";
import { escapar, dataBr, rodapePrevia, qtd } from "../../../helpers/acoes_registro.js";
import { itensMenu, cartaoNota, gravarFase, incluirNota, lembrar } from "./acoes.js";
import { seloProbabilidade, seloCor, seloSituacao, nomeCliente, moedaBr, rota, atrasada } from "./comum.js";
import { corParaHex, corDoTexto } from "../../../general/status/utils/cores.js";

/*
 * Prévia da oportunidade na listagem (painel lateral, helpers/painel_detalhe.js), com os dados de
 * GET /crm_oportunidade/:id/resumo: cliente com ligação, WhatsApp e e-mail, valores, fases da estratégia (o clique muda
 * a fase, com a 190.03), produtos e serviços, concorrentes e as últimas notas. Fases, concorrentes e notas exigem a
 * 190.06 (Exibir detalhes): sem ela a API devolve `detalhes.bloqueado` e o bloco aparece com cadeado.
 */

export async function carregarResumo(codigo) {
    const [r, t] = await Promise.all([
        api_requisicao("GET", `/crm_oportunidade/${encodeURIComponent(codigo)}/resumo`),
        api_requisicao("GET", `/projeto_tarefa/crm/O/${encodeURIComponent(codigo)}/resumo`),
    ]);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    lembrar(r.dados);
    // Tarefas (Minhas tarefas): resumo à parte; sem ele, a prévia sai sem o bloco
    r.dados.tarefas = t.ok ? t.dados : null;
    return r.dados;
}

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
const digitos = (t) => String(t || "").replace(/\D/g, "");
const telefoneValido = (t) => { const d = digitos(t); return d.length >= 10 && !/^0+$/.test(d.slice(2)) ? String(t).trim() : ""; };

function contatos(o) {
    const html = [];
    [o.cliente_celular, o.cliente_telefone].map(telefoneValido).filter(Boolean).filter((t, i, a) => a.indexOf(t) === i).forEach((t) => {
        const d = digitos(t);
        const zap = d.length === 11 ? `<a class="btn btn-sm btn-outline-success py-0 ml-auto" href="https://wa.me/55${d}" target="_blank" rel="noopener" title="Conversar no WhatsApp"><i class="fab fa-whatsapp"></i></a>` : "";
        html.push(`<div class="pd-contato"><i class="fas fa-phone fa-fw"></i><a href="tel:+55${d}">${escapar(t)}</a>${zap}</div>`);
    });
    if (o.cliente_email && /@/.test(o.cliente_email)) html.push(`<div class="pd-contato"><i class="fas fa-envelope fa-fw"></i><a href="mailto:${escapar(o.cliente_email)}">${escapar(o.cliente_email)}</a></div>`);
    return html.join("");
}

const bloqueado = (rotulo, d) => `<a href="#" class="pd-bloqueado" data-sem-permissao="${escapar(d.bloqueado)}"><i class="fas fa-lock mr-1"></i>${rotulo}: sem permissão</a>`;

/** Fases da estratégia em sequência; a atual em destaque. O clique numa outra fase muda a fase (190.03). */
function fases(o, d) {
    if (d.bloqueado) return bloqueado("Fases", d);
    if (!d.fases || !d.fases.length) return '<p class="text-muted mb-0">A estratégia não tem fases.</p>';
    const aviso = avisoPermissao("alterar");
    const atual = d.fases.findIndex((f) => f.fase === Number(o.fase));
    return `<div class="d-flex flex-wrap" style="gap:.35rem">${d.fases.map((f, i) => {
        const hex = corParaHex(f.cor);
        const eAtual = i === atual;
        const estilo = eAtual ? `background:${hex};color:${corDoTexto(hex)};border-color:${hex}` : i < atual ? `border-color:${hex};color:inherit` : "";
        const acao = eAtual ? 'aria-current="step" disabled' : aviso ? `data-sem-permissao="${escapar(aviso)}"` : `data-pd-fase="${f.fase}" data-pd-codigo="${escapar(o.codigo)}"`;
        return `<button type="button" class="btn btn-sm btn-light border" style="${estilo}" ${acao} title="${eAtual ? "Fase atual" : `Mudar para ${escapar(f.descricao)}`}${f.encerra === "S" ? " (encerra a oportunidade)" : ""}">
            ${i < atual ? '<i class="fas fa-check mr-1"></i>' : ""}${escapar(f.descricao)}${f.encerra === "S" ? ' <i class="fas fa-flag-checkered ml-1"></i>' : ""}</button>`;
    }).join("")}</div>`;
}

function itens(o) {
    const prod = (o.produtos || []).map((p) => `<div class="pd-linha"><span>${escapar(p.descricao || `Produto ${p.produto}`)} <span class="grid-subtitulo">${qtd(p.quantidade)} ${escapar(p.unidade_sigla || "")}</span></span><span class="grid-numero">${moedaBr(p.total)}</span></div>`);
    const serv = (o.servicos || []).map((s) => `<div class="pd-linha"><span>${escapar(s.descricao || `Serviço ${s.servico}`)}</span><span class="grid-numero">${moedaBr(s.total)}</span></div>`);
    const mais = (n, mostrados, nome) => (n > mostrados ? `<div class="grid-subtitulo">e mais ${n - mostrados} ${nome}</div>` : "");
    if (!prod.length && !serv.length) return '<p class="text-muted mb-0">Nenhum produto ou serviço.</p>';
    return `${prod.join("")}${mais(o.qtd_produtos, prod.length, "produto(s)")}${serv.join("")}${mais(o.qtd_servicos, serv.length, "serviço(s)")}`;
}

function concorrentes(o, d) {
    if (d.bloqueado) return bloqueado("Concorrentes", d);
    if (!d.concorrentes || !d.concorrentes.length) return '<p class="text-muted mb-0">Nenhum concorrente informado.</p>';
    return d.concorrentes.map((c) => {
        const valor = Number(c.valor_proposta) || 0;
        const dif = valor ? valor - (Number(o.total) || 0) : 0;
        const cor = dif < 0 ? "text-danger" : "text-success";
        return `<div class="pd-linha"><span>${escapar(c.descricao)}${c.cidade ? ` <span class="grid-subtitulo">${escapar([c.cidade, c.uf].filter(Boolean).join(" - "))}</span>` : ""}</span>
            <span class="grid-numero">${valor ? `${moedaBr(valor)}${o.total ? ` <small class="${cor}" title="Diferença para o total da oportunidade">${dif > 0 ? "+" : ""}${moedaBr(dif)}</small>` : ""}` : '<span class="grid-subtitulo">sem proposta</span>'}</span></div>`;
    }).join("");
}

function notas(o, d) {
    if (d.bloqueado) return bloqueado("Notas", d);
    const aviso = avisoPermissao("nota");
    const botao = `<button type="button" class="btn btn-sm btn-outline-primary mb-2" ${aviso ? `data-sem-permissao="${escapar(aviso)}"` : `data-pd-nota="${escapar(o.codigo)}"`}><i class="fas fa-comment-medical mr-1"></i>Incluir nota</button>`;
    const lista = (d.notas || []).map(cartaoNota).join("");
    const todas = (d.notas || []).length ? `<a href="#" class="small" data-acao-oportunidade="notas" data-codigo="${escapar(o.codigo)}">Ver todas as notas</a>` : "";
    return `${botao}${lista || '<p class="text-muted mb-0">Nenhuma nota registrada.</p>'}${todas}`;
}

function tarefas(o) {
    const t = o.tarefas;
    if (!t) return "";
    const nova = t.pode_criar && t.nova_tarefa ? `<a class="btn btn-sm btn-outline-primary mb-2" href="${window.base_url}/${t.nova_tarefa}"><i class="fas fa-plus mr-1"></i>Nova tarefa</a>` : "";
    const proxima = t.proxima_tarefa
        ? linha("Próxima", `<a href="${window.base_url}/project/tasks/view/${encodeURIComponent(t.proxima_tarefa.codigo)}">${escapar(t.proxima_tarefa.titulo)}</a>${t.proxima_tarefa.prazo ? ` · ${dataBr(t.proxima_tarefa.prazo)}` : ""}`)
        : "";
    const resumo = t.total
        ? `${linha("Abertas", String(t.tarefas_abertas || 0))}${t.tarefas_atrasadas ? linha("Atrasadas", `<span class="text-danger font-weight-bold">${t.tarefas_atrasadas}</span>`) : ""}${proxima}`
        : '<p class="text-muted mb-0">Nenhuma tarefa.</p>';
    return `<section class="pd-secao"><h3>Tarefas</h3>${nova}${resumo}</section>`;
}

function pedidos(o) {
    if (!o.pedidos || !o.pedidos.length) return "";
    return `<section class="pd-secao"><h3>Orçamentos e pedidos gerados</h3>${o.pedidos.map((p) => linha(escapar(p.tipo_texto || "Pedido"), `<span class="grid-numero">Nº ${escapar(p.codigo)}</span>`)).join("")}</section>`;
}

export function desenharResumo(o) {
    const d = o.detalhes || {};
    const titulo = escapar(o.descricao || "Oportunidade");
    const subtitulo = `Nº ${escapar(o.codigo)} · ${seloSituacao(o)} ${seloProbabilidade(o.probabilidade)}`;
    const termino = dataBr(o.data_termino);
    const corpo = `
        <section class="pd-secao">
            <h3>Cliente</h3>
            <div class="grid-titulo">${escapar(nomeCliente(o) || "—")}</div>
            <div class="grid-subtitulo mb-1">Cód. ${escapar(o.cliente)}${o.cliente_documento ? ` · ${escapar(o.cliente_documento)}` : ""}${o.cliente_cidade ? ` · ${escapar([o.cliente_cidade, o.cliente_uf].filter(Boolean).join(" - "))}` : ""}</div>
            ${contatos(o)}
        </section>
        <section class="pd-secao">
            <div class="pd-indicadores">
                <div class="pd-indicador"><small>Produtos</small><strong>${moedaBr(o.total_produtos)}</strong><small>${o.qtd_produtos || 0} item(ns)</small></div>
                <div class="pd-indicador"><small>Serviços</small><strong>${moedaBr(o.total_servicos)}</strong><small>${o.qtd_servicos || 0} item(ns)</small></div>
                <div class="pd-indicador"><small>Total</small><strong>${moedaBr(o.total)}</strong><small>&nbsp;</small></div>
            </div>
        </section>
        <section class="pd-secao"><h3>Fases · ${escapar(o.estrategia_nome || "sem estratégia")}</h3>${fases(o, d)}</section>
        <section class="pd-secao">
            <h3>Andamento</h3>
            ${linha("Status", seloCor(o.status_nome, o.status_cor))}
            ${linha("Colaborador", escapar(o.colaborador_nome || ""))}
            ${linha("Responsável", escapar(o.responsavel_nome || ""))}
            ${linha("Evento", escapar(o.evento_nome || ""))}
            ${linha("Início", dataBr(o.data_inicio))}
            ${linha("Previsão de término", termino ? `<span class="${atrasada(o) ? "text-danger font-weight-bold" : ""}">${termino}${atrasada(o) ? " (vencida)" : ""}</span>` : "")}
            ${linha("Término efetivo", dataBr(o.data_termino_efetivo))}
        </section>
        ${tarefas(o)}
        <section class="pd-secao"><h3>Produtos e serviços</h3>${itens(o)}</section>
        <section class="pd-secao"><h3>Concorrentes</h3>${concorrentes(o, d)}</section>
        ${pedidos(o)}
        <section class="pd-secao"><h3>Últimas notas</h3>${notas(o, d)}</section>`;
    const rodape = rodapePrevia({
        abrir: rota(`/view/${encodeURIComponent(o.codigo)}`),
        editar: linkPermitido(rota(`/edit/${encodeURIComponent(o.codigo)}`), "alterar"),
        menu: itensMenu(o),
        rotuloAbrir: "Abrir oportunidade",
    });
    return { titulo, subtitulo, corpo, rodape };
}

/** Cliques da prévia: mudar a fase e incluir nota (depois, o aoAtualizar de ligarAcoesOportunidade recarrega a grid e a prévia). */
export function ligarPrevia(painel) {
    painel.elemento.on("click", "[data-pd-fase]", async function () {
        const $b = $(this);
        const codigo = String($b.data("pd-codigo"));
        painel.elemento.find("[data-pd-fase]").prop("disabled", true);
        const r = await gravarFase({ codigo }, $b.data("pd-fase"));
        if (!r) painel.elemento.find("[data-pd-fase]").prop("disabled", false);
    });
    painel.elemento.on("click", "[data-pd-nota]", function () {
        const codigo = String($(this).data("pd-nota"));
        incluirNota({ codigo, descricao: painel.elemento.find(".pd-titulo").text() });
    });
}
