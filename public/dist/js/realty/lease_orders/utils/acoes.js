import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar, moeda, dataBr, base, itensMenu as montarItens, janela, consultar, falhou, tabela } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" da ordem de faturamento de aluguel (linha da listagem, prévia e visualização), com o que o menu de
 * contexto e as abas da consulta do desktop (u_consultaordenslocacoes.pas) mostram e que vale na web na fase 1
 * (decisão de 17/11/2026):
 *   - Consultar: locações da ordem (com os proprietários dos imóveis), parcelas, 13º, extras, faturamento de loja,
 *     IRRF e títulos gerados (GET /ordem_locacao/:id/...);
 *   - Ações: alterar (455.03), fazer/refazer a prévia (455.06) e faturar em definitivo (455.07) — POST
 *     /ordem_locacao/:id/faturar —, excluir (455.04) e, na ordem faturada, os estornos e ajustes (02/12/2026): estornar a
 *     ordem e corrigir a ligação (455.08) no menu; o estorno individual (455.08) em cada linha das janelas de parcelas,
 *     13º, extras e faturamento de loja; zerar/recalcular o I.R. (455.03) na janela do IRRF. Cada ação primeiro confere
 *     na API ({ simular: true }) e mostra o que será desfeito; a API confere de novo e responde 403/409/422 com o motivo.
 * Sem a permissão o item aparece e o clique mostra o aviso (data-aviso-<ação> da .tela); a API confere de novo.
 * As tabelas dos itens (parcelas, 13º, extras, faturamento de loja) também são usadas pelo formulário.
 */

const ordens = new Map();
let aoMudar = null;
const SITUACAO_ITEM = { A: ["warning", "Em aberto"], P: ["info", "Prévia"], F: ["success", "Faturado"], C: ["secondary", "Cancelado"] };
const lista = (d) => (Array.isArray(d) ? d : (d && Array.isArray(d.data) ? d.data : []));
const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
const num = (v) => `<span class="grid-numero">${escapar(v ?? "")}</span>`;
const simNao = (v) => (v === "S" ? "Sim" : "Não");
const percentual = (v) => `${(Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;

/** O que fazer depois de mudar uma ordem (recarregar a grid e a prévia, ou voltar para a listagem). */
export function configurarAcoes({ depoisDeMudar }) {
    aoMudar = depoisDeMudar || null;
}

export function lembrar(r) {
    if (!r || r.codigo === undefined) return;
    ordens.set(String(r.codigo), { ...(ordens.get(String(r.codigo)) || {}), ...r });
}

/** Ordem já carregada na grid ou na prévia. */
export const ordem = (codigo) => ordens.get(String(codigo)) || null;

export function itensMenu(r, { semAlterar = false } = {}) {
    lembrar(r);
    const acoes = [];
    if (!semAlterar && (r.situacao === "A" || r.situacao === "P")) acoes.push(["alterar", "fa-pen", "Alterar a ordem"]);
    if (r.situacao === "A" || r.situacao === "P") {
        acoes.push(["previa", "fa-calculator", r.situacao === "P" ? "Refazer a prévia" : "Fazer a prévia"]);
        acoes.push(["definitivo", "fa-file-invoice-dollar", "Faturar (definitivo)"]);
    }
    acoes.push(["excluir", "fa-trash-alt", "Excluir a ordem"]);
    if (r.situacao === "F") {
        acoes.push(["estornar", "fa-undo", "Estornar a ordem", { permissao: "estornar" }]);
        acoes.push(["corrigir_ligacao", "fa-link", "Corrigir ligação desta ordem", { permissao: "estornar" }]);
    }
    return montarItens([
        ["Consultar", [
            ["locacoes", "fa-file-contract", "Locações da ordem"],
            ["parcelas", "fa-list-ol", "Parcelas"],
            ["decimos", "fa-gift", "13º (décimo terceiro)"],
            ["extras", "fa-plus-circle", "Extras"],
            ["faturloja", "fa-store", "Faturamento de loja"],
            ["irrf", "fa-landmark", "IRRF"],
            ["titulos", "fa-file-invoice-dollar", "Títulos gerados"],
        ]],
        ["Ações", acoes],
        ["Relatórios", [["relatorio", "fa-file-pdf", "Movimento das locações (PDF)", { permissao: "relatorio" }]]],
    ], { atributo: "acao-ordem", codigo: r.codigo });
}

/* ---------- Tabelas dos itens (janelas do Mais ações e formulário) ---------- */

export const seloSituacao = (s) => { const [cor, texto] = SITUACAO_ITEM[s] || ["light", s || "—"]; return `<span class="badge badge-${cor}">${texto}</span>`; };
export const nomeLocatarioItem = (x) => textoValido(x.locatario_nome) || textoValido(x.locatario_fantasia) || (x.locatario ? `Cliente ${x.locatario}` : "—");
export const nomeImovelItem = (x) => textoValido(x.imovel_nome) || textoValido(x.imovel_numero) || (x.imovel ? `Imóvel ${x.imovel}` : "—");

/** Célula da locação: número e locatário. */
const celulaLocacao = (x) => `<div class="grid-titulo">${escapar(nomeLocatarioItem(x))}</div><div class="grid-subtitulo">Locação ${num(x.locacao)}${textoValido(x.locatario_fantasia) && x.locatario_fantasia !== x.locatario_nome ? ` · ${escapar(x.locatario_fantasia)}` : ""}</div>`;
/** Botão de tirar o item da ordem (formulário). */
const botaoRemover = (tipo, x) => `<td class="text-right"><button type="button" class="btn btn-sm btn-light border btn-remover-item" data-tipo="${tipo}" data-id="${escapar(x.id)}" title="Tirar da ordem"><i class="fas fa-times"></i></button></td>`;
const cabecalhoRemover = (remover) => (remover ? [[""]] : []);
/** Botão de estorno individual do item faturado (janelas do Mais ações). */
const botaoEstornar = (tipo, x) => `<td class="text-right">${x.situacao === "F"
    ? `<button type="button" class="btn btn-sm btn-light border btn-estornar-item" data-tipo="${tipo}" data-locacao="${escapar(x.locacao)}" data-imovel="${escapar(x.imovel)}"
        data-parcela="${escapar(x.parcela ?? "")}" title="Estorno individual: tira esta locação deste imóvel da ordem"><i class="fas fa-undo mr-1"></i>Estornar</button>` : ""}</td>`;
const colunaExtra = (remover, estornar) => (remover || estornar ? [[""]] : []);

export function tabelaParcelas(itens, { remover = false, estornar = false } = {}) {
    const linhas = itens.map((x) => `<tr>
        <td>${celulaLocacao(x)}</td>
        <td>${escapar(nomeImovelItem(x))}${textoValido(x.tipo_loja) ? `<div class="grid-subtitulo">${escapar(x.tipo_loja)}</div>` : ""}</td>
        <td class="grid-numero">${escapar(x.parcela ?? "")}</td>
        <td class="text-nowrap">${dataBr(x.vencimento)}</td>
        <td class="text-right grid-numero">${moeda(x.valor_bruto)}</td>
        <td class="text-right grid-numero ${Number(x.valor_desconto) ? "text-danger" : ""}">${Number(x.valor_desconto) ? `− ${moeda(x.valor_desconto)}` : "—"}</td>
        <td class="text-right grid-numero"><b>${moeda(x.valor)}</b></td>
        <td>${escapar(textoValido(x.tipo_recebimento_nome) || (Number(x.tipo_recebimento) ? `Tipo ${x.tipo_recebimento}` : "—"))}</td>
        <td>${seloSituacao(x.situacao)}</td>
        ${remover ? botaoRemover("parcelas", x) : estornar ? botaoEstornar("parcela", x) : ""}</tr>`);
    return tabela([["Locação"], ["Imóvel"], ["Parc."], ["Vencimento"], ["Aluguel", 1], ["Desconto", 1], ["Valor", 1], ["Tipo de recebimento"], ["Situação"], ...colunaExtra(remover, estornar)],
        linhas, "Nenhuma parcela.");
}

export function tabelaDecimos(itens, { remover = false, estornar = false } = {}) {
    const linhas = itens.map((x) => `<tr>
        <td>${celulaLocacao(x)}</td>
        <td>${escapar(nomeImovelItem(x))}</td>
        <td class="grid-numero">${escapar(x.parcela ?? "")}</td>
        <td class="text-nowrap">${dataBr(x.vencimento)}</td>
        <td class="text-right grid-numero"><b>${moeda(x.valor)}</b></td>
        <td>${seloSituacao(x.situacao)}</td>
        ${remover ? botaoRemover("decimos", x) : estornar ? botaoEstornar("decimo", x) : ""}</tr>`);
    return tabela([["Locação"], ["Imóvel"], ["Parc."], ["Vencimento"], ["Valor", 1], ["Situação"], ...colunaExtra(remover, estornar)], linhas, "Nenhum 13º.");
}

export function tabelaExtras(itens, { remover = false, estornar = false } = {}) {
    const linhas = itens.map((x) => {
        const debito = String(x.deb_cre || "").toUpperCase() === "D";
        return `<tr>
        <td>${celulaLocacao(x)}</td>
        <td>${escapar(textoValido(x.servico_nome) || (x.servico ? `Serviço ${x.servico}` : "—"))}${textoValido(x.obs) ? `<div class="grid-subtitulo">${escapar(x.obs)}</div>` : ""}</td>
        <td>${escapar(nomeImovelItem(x))}</td>
        <td class="text-nowrap">${dataBr(x.vencimento)}</td>
        <td><span class="badge ${debito ? "badge-danger" : "badge-success"}">${debito ? "Débito" : "Crédito"}</span></td>
        <td class="text-right grid-numero ${debito ? "text-danger" : ""}"><b>${debito ? "− " : ""}${moeda(x.valor)}</b></td>
        <td>${x.repassar ? simNao(x.repassar) : "—"}</td>
        <td>${seloSituacao(x.situacao)}</td>
        ${remover ? botaoRemover("extras", x) : estornar ? botaoEstornar("extra", x) : ""}</tr>`;
    });
    return tabela([["Locação"], ["Serviço"], ["Imóvel"], ["Vencimento"], ["D/C"], ["Valor", 1], ["Repassar"], ["Situação"], ...colunaExtra(remover, estornar)], linhas, "Nenhum extra.");
}

export function tabelaFaturloja(itens, { remover = false, estornar = false } = {}) {
    const linhas = itens.map((x) => `<tr>
        <td>${celulaLocacao(x)}</td>
        <td>${escapar(nomeImovelItem(x))}</td>
        <td class="text-nowrap">${dataBr(x.data_refer)}</td>
        <td class="text-right grid-numero">${moeda(x.valor_fatur)}</td>
        <td class="text-right grid-numero">${x.perc_fatur !== undefined && x.perc_fatur !== null ? percentual(x.perc_fatur) : "—"}</td>
        <td class="text-right grid-numero"><b>${moeda(x.valor_calculado)}</b></td>
        <td>${x.repassar ? simNao(x.repassar) : "—"}</td>
        <td>${seloSituacao(x.situacao)}</td>
        ${remover ? botaoRemover("faturloja", x) : estornar ? botaoEstornar("faturloja", x) : ""}</tr>`);
    return tabela([["Locação"], ["Imóvel"], ["Referência"], ["Faturamento", 1], ["%", 1], ["Valor calculado", 1], ["Repassar"], ["Situação"], ...colunaExtra(remover, estornar)],
        linhas, "Nenhum faturamento de loja.");
}

/** Totais dos itens: parcelas, 13º, extras (crédito − débito) e faturamento de loja (valor calculado). */
export function calcularTotais({ parcelas = [], decimos = [], extras = [], faturloja = [] }) {
    const soma = (itens, campo) => Math.round(itens.reduce((t, x) => t + (Number(x[campo]) || 0), 0) * 100) / 100;
    const extrasCredito = soma(extras.filter((x) => String(x.deb_cre || "").toUpperCase() !== "D"), "valor");
    const extrasDebito = soma(extras.filter((x) => String(x.deb_cre || "").toUpperCase() === "D"), "valor");
    const t = {
        parcelas: soma(parcelas, "valor"),
        decimos: soma(decimos, "valor"),
        extras_credito: extrasCredito,
        extras_debito: extrasDebito,
        extras: Math.round((extrasCredito - extrasDebito) * 100) / 100,
        faturloja: soma(faturloja, "valor_calculado"),
    };
    t.geral = Math.round((t.parcelas + t.decimos + t.extras + t.faturloja) * 100) / 100;
    return t;
}

/* ---------- Janelas do Mais ações ---------- */

const titulo = (r) => `Ordem ${escapar(r.codigo)}${r.descricao ? ` · ${escapar(r.descricao)}` : ""}`;
const rodapeTotal = (rotulo, valor) => `<div class="d-flex justify-content-end mt-2" style="gap:1rem"><span>${rotulo}</span><b class="grid-numero">${moeda(valor)}</b></div>`;

async function janelaItens(r, { caminho, nome, subtitulo, desenhar, total }) {
    const $m = janela(nome, `${titulo(r)} · ${subtitulo}`, "modal-xl");
    try {
        const itens = lista(await consultar(`/ordem_locacao/${encodeURIComponent(r.codigo)}/${caminho}`));
        $m.find(".modal-body").html(`<div class="tela-resumo mb-2">${itens.length.toLocaleString("pt-BR")} ${itens.length === 1 ? "registro" : "registros"}</div>${desenhar(itens, { estornar: r.situacao === "F" })}${itens.length && total ? total(itens) : ""}`);
        $m.on("click", ".btn-estornar-item", function () { estornarItem(r, $(this).data(), $m); });
    } catch (erro) { falhou($m, erro); }
}

async function locacoes(r) {
    const $m = janela("Locações da ordem", `${titulo(r)} · locações escolhidas no filtro da ordem (sem nenhuma, a ordem vale para todas as locações da empresa)`, "modal-lg");
    try {
        const itens = lista(await consultar(`/ordem_locacao/${encodeURIComponent(r.codigo)}/locacoes`));
        const linhas = itens.map((x) => `<tr>
            <td>${celulaLocacao(x)}</td>
            <td>${escapar(textoValido(x.imoveis_texto) || (Array.isArray(x.imoveis) ? x.imoveis.map(nomeImovelItem).join(", ") : "—"))}</td>
            <td class="text-right"><button type="button" class="btn btn-sm btn-light border btn-proprietarios" data-locacao="${escapar(x.locacao)}"><i class="fas fa-user-tie mr-1"></i>Proprietários</button></td></tr>
            <tr class="d-none linha-proprietarios" data-locacao="${escapar(x.locacao)}"><td colspan="3"></td></tr>`);
        $m.find(".modal-body").html(tabela([["Locação"], ["Imóveis"], [""]], linhas,
            "Nenhuma locação escolhida: a ordem considera todas as locações ativas e aprovadas da empresa."));
        $m.on("click", ".btn-proprietarios", async function () {
            const locacao = $(this).data("locacao");
            const $linha = $m.find(`.linha-proprietarios[data-locacao="${locacao}"]`);
            if (!$linha.hasClass("d-none")) { $linha.addClass("d-none"); return; }
            $linha.removeClass("d-none").find("td").html('<span class="text-muted small"><span class="spinner-border spinner-border-sm mr-1"></span>Carregando…</span>');
            try {
                const donos = lista(await consultar(`/ordem_locacao/${encodeURIComponent(r.codigo)}/proprietarios?locacao=${encodeURIComponent(locacao)}`));
                const html = donos.map((p) => `<tr>
                    <td>${escapar(nomeImovelItem(p))}</td>
                    <td>${escapar(textoValido(p.proprietario_nome) || (p.proprietario ? `Fornecedor ${p.proprietario}` : "—"))}<div class="grid-subtitulo">${escapar(p.documento || "")}</div></td>
                    <td class="text-right grid-numero">${percentual(p.quota)}</td></tr>`);
                $linha.find("td").html(tabela([["Imóvel"], ["Proprietário"], ["Quota", 1]], html, "Nenhum proprietário nos imóveis desta locação."));
            } catch (erro) {
                $linha.find("td").html(`<span class="text-muted small">${escapar((erro && erro.mensagem) || "Não foi possível carregar os proprietários.")}</span>`);
            }
        });
    } catch (erro) { falhou($m, erro); }
}

async function irrf(r) {
    const $m = janela("IRRF", `${titulo(r)} · imposto de renda retido sobre o aluguel, gerado na prévia/faturamento`, "modal-xl");
    try {
        const itens = lista(await consultar(`/ordem_locacao/${encodeURIComponent(r.codigo)}/irrf`));
        const linhas = itens.map((x) => `<tr>
            <td class="grid-numero">${escapar(x.locacao ?? "")}</td>
            <td>${escapar(nomeImovelItem(x))}</td>
            <td>${escapar(textoValido(x.proprietario_nome) || (x.proprietario ? `Fornecedor ${x.proprietario}` : "—"))}</td>
            <td class="text-right grid-numero">${moeda(x.valor_aluguel)}</td>
            <td class="text-right grid-numero">${moeda(x.base_calculo)}</td>
            <td>${x.decimo === "S" ? "13º" : "Aluguel"}</td>
            <td class="text-right grid-numero"><b>${moeda(x.valor)}</b></td>
            <td>${simNao(x.empresa_assume)}</td>
            <td class="text-right text-nowrap">${r.situacao === "F" ? `<button type="button" class="btn btn-sm btn-light border btn-irrf" data-acao="${x.empresa_assume === "S" ? "recalcular" : "zerar"}"
                data-locacao="${escapar(x.locacao)}" data-imovel="${escapar(x.imovel)}" data-proprietario="${escapar(x.proprietario)}" data-decimo="${escapar(x.decimo)}">
                ${x.empresa_assume === "S" ? '<i class="fas fa-redo mr-1"></i>Recalcular' : '<i class="fas fa-ban mr-1"></i>Zerar (empresa assume)'}</button>` : ""}</td></tr>`);
        const totalIr = itens.reduce((t, x) => t + (Number(x.valor) || 0), 0);
        $m.find(".modal-body").html(`${tabela([["Locação"], ["Imóvel"], ["Proprietário"], ["Aluguel", 1], ["Base de cálculo", 1], ["Lançamento"], ["Valor do IR", 1], ["Empresa assume"], [""]], linhas,
            r.situacao === "A" ? "Nenhum IRRF: o imposto é calculado na prévia da ordem." : "Nenhum IRRF nesta ordem.")}${itens.length ? rodapeTotal("Total do IR", totalIr) : ""}${r.situacao === "F" && itens.length ? '<p class="small text-muted mt-2 mb-0">Zerar: a empresa assume o imposto e o título do locatário deixa de descontá-lo. Recalcular: volta o imposto original. Só com o título em aberto e fora do repasse.</p>' : ""}`);
        $m.on("click", ".btn-irrf", function () { editarIrrf(r, $(this).data(), $m); });
    } catch (erro) { falhou($m, erro); }
}

async function titulos(r) {
    const $m = janela("Títulos gerados", `${titulo(r)} · contas a receber geradas no faturamento definitivo`, "modal-xl");
    try {
        const itens = lista(await consultar(`/ordem_locacao/${encodeURIComponent(r.codigo)}/titulos`));
        const linhas = itens.map((x) => {
            const pago = Number(x.valor_pago) > 0 || (x.data_pagamento && String(x.data_pagamento).slice(0, 4) > "1900");
            return `<tr>
            <td class="grid-numero">${escapar(x.codigo ?? "")}</td>
            <td>${escapar(x.documento || "—")}${textoValido(x.cliente_nome || x.locatario_nome) ? `<div class="grid-subtitulo">${escapar(x.cliente_nome || x.locatario_nome)}</div>` : ""}</td>
            <td class="text-nowrap">${dataBr(x.vencimento)}</td>
            <td class="text-right grid-numero">${moeda(x.valor)}</td>
            <td class="text-right grid-numero">${pago ? moeda(x.valor_pago) : "—"}</td>
            <td class="text-nowrap">${dataBr(x.data_pagamento) || "—"}</td>
            <td>${escapar(textoValido(x.situacao_nome) || (pago ? "Recebido" : "Em aberto"))}${x.agrupado === "S" ? ' <span class="badge badge-light border">Agrupado</span>' : ""}${x.em_repasse === "S" ? ' <span class="badge badge-light border">No repasse</span>' : ""}</td></tr>`;
        });
        const totalTitulos = itens.reduce((t, x) => t + (Number(x.valor) || 0), 0);
        $m.find(".modal-body").html(`${tabela([["Código"], ["Documento"], ["Vencimento"], ["Valor", 1], ["Valor pago", 1], ["Pagamento"], ["Situação"]], linhas,
            r.situacao === "F" ? "Nenhum título ligado a esta ordem." : "Nenhum título: os títulos são gerados no faturamento definitivo.")}${itens.length ? rodapeTotal("Total dos títulos", totalTitulos) : ""}`);
    } catch (erro) { falhou($m, erro); }
}

/** Resumo das rotinas da ordem (link "Saiba mais" do formulário), com as permissões de cada uma. */
export function avisoDesktop(r = {}) {
    const permissao = (acao, codigo, nome) => {
        const liberada = !avisoPermissao(acao);
        return `<li>${nome} <span class="text-muted">(${codigo})</span>: ${liberada ? '<span class="text-success">liberada para você</span>' : '<span class="text-danger">não liberada</span>'}</li>`;
    };
    return Swal.fire({
        icon: "info",
        title: "Faturamento e estornos da ordem",
        html: `<div class="text-left">
            <p>A <b>prévia</b>, o <b>faturamento definitivo</b>, o <b>estorno da ordem</b> e a <b>correção das ligações</b> ficam no <b>Mais ações</b> da ordem${r.codigo ? ` nº <b>${escapar(r.codigo)}</b>` : ""}.
            O <b>estorno individual</b> fica em cada linha das janelas de parcelas, 13º, extras e faturamento de loja, e o <b>IRRF "empresa assume"</b> na janela do IRRF.</p>
            <ul class="small mb-0">
                ${permissao("previa", "455.06", "Prévia")}
                ${permissao("definitivo", "455.07", "Faturar (definitivo)")}
                ${permissao("estornar", "455.08", "Estornar e corrigir ligação")}
                ${permissao("alterar", "455.03", "IRRF (empresa assume)")}
            </ul>
        </div>`,
        confirmButtonText: "Entendi",
    });
}

/* ---------- Estornos e ajustes da ordem faturada ---------- */

const listaTitulos = (titulos) => (titulos && titulos.length
    ? `<ul class="text-left small mb-2" style="max-height:180px;overflow:auto">${titulos.map((t) => `<li>${escapar(t.documento || `Título ${t.codigo}`)} · ${moeda(t.valor)}</li>`).join("")}</ul>`
    : '<p class="text-left small text-muted mb-2">Nenhum título a excluir.</p>');

function negado(permissao) {
    const aviso = avisoPermissao(permissao);
    if (aviso) Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso });
    return !!aviso;
}

/** Confere na API (simulação), mostra o que será desfeito e, confirmado, executa. */
async function executarComConfirmacao({ permissao, rota, corpo, tituloErro, montar, botao, depois }) {
    if (negado(permissao)) return;
    const previa = await api_requisicao("POST", rota, { ...corpo, simular: true });
    if (!previa.ok) { avisarErroApi(previa, tituloErro); return; }
    const { titulo: tituloConfirmacao, html } = montar(previa.dados || {});
    const resposta = await Swal.fire({ icon: "warning", title: tituloConfirmacao, html, showCancelButton: true, confirmButtonText: botao, confirmButtonColor: "#dc3545", cancelButtonText: "Voltar", width: 640 });
    if (!resposta.isConfirmed) return;
    const resultado = await api_requisicao("POST", rota, corpo);
    if (!resultado.ok) { avisarErroApi(resultado, tituloErro); return; }
    toastr["success"]((resultado.dados && resultado.dados.message) || "Feito.", "Sucesso");
    if (depois) depois(resultado.dados || {});
}

function estornarOrdem(r) {
    return executarComConfirmacao({
        permissao: "estornar", rota: `/ordem_locacao/${encodeURIComponent(r.codigo)}/estornar`, corpo: {}, tituloErro: "Não foi possível estornar a ordem", botao: "Estornar a ordem",
        montar: (d) => ({
            titulo: `Estornar a ordem ${escapar(r.codigo)}?`,
            html: `<p class="text-left">O faturamento é desfeito: ${d.titulos && d.titulos.length ? `<b>${d.titulos.length} título(s)</b> do contas a receber serão excluídos` : "não há títulos a excluir"}${d.agrupadores && d.agrupadores.length ? ` (e ${d.agrupadores.length} título(s) agrupado(s))` : ""},
                a ordem volta para <b>Em aberto</b> com o movimento em prévia, e as parcelas e demais itens continuam nela, prontos para faturar de novo.</p>${listaTitulos(d.titulos)}
                <p class="text-left small text-muted mb-0">Não é possível desfazer.</p>`,
        }),
        depois: () => { lembrar({ codigo: r.codigo, situacao: "A" }); if (aoMudar) aoMudar(r.codigo, "estornada"); },
    });
}

const ROTULO_ITEM = { parcela: "a parcela", decimo: "o 13º", extra: "o extra", faturloja: "o faturamento de loja" };
function estornarItem(r, item, $janela) {
    const corpo = { tipo: item.tipo, locacao: item.locacao, imovel: item.imovel, parcela: item.parcela || undefined };
    return executarComConfirmacao({
        permissao: "estornar", rota: `/ordem_locacao/${encodeURIComponent(r.codigo)}/estornar_item`, corpo, tituloErro: "Não foi possível fazer o estorno individual", botao: "Estornar",
        montar: (d) => ({
            titulo: `Estornar ${ROTULO_ITEM[item.tipo]}${item.parcela ? ` ${escapar(item.parcela)}` : ""} da locação ${escapar(item.locacao)}?`,
            html: `<p class="text-left">A locação ${escapar(item.locacao)} no imóvel <b>${escapar((d.imoveis_nomes || []).join(", "))}</b> sai desta ordem: o movimento e os títulos são excluídos e
                ${item.tipo === "decimo" ? "o 13º volta" : "as parcelas, os extras e o faturamento de loja desse imóvel voltam"} para <b>Em aberto</b>, livres para outra ordem.</p>
                ${d.outros_imoveis ? '<p class="text-left text-warning small">Os títulos também cobrem outro imóvel da locação: ele sai da ordem junto.</p>' : ""}
                ${Number(d.proprietarios) > 1 ? `<p class="text-left text-warning small">O imóvel tem ${d.proprietarios} proprietários: os títulos de todos eles são excluídos.</p>` : ""}
                ${listaTitulos(d.titulos)}<p class="text-left small text-muted mb-0">Se a ordem ficar sem lançamentos, ela volta para Em aberto. Não é possível desfazer.</p>`,
        }),
        depois: (d) => { if ($janela) $janela.modal("hide"); if (d.ordem_vazia) lembrar({ codigo: r.codigo, situacao: "A" }); if (aoMudar) aoMudar(r.codigo, "estorno_item"); },
    });
}

function editarIrrf(r, item, $janela) {
    const corpo = { acao: item.acao, locacao: item.locacao, imovel: item.imovel, proprietario: item.proprietario, decimo: item.decimo };
    const zerar = item.acao === "zerar";
    return executarComConfirmacao({
        permissao: "alterar", rota: `/ordem_locacao/${encodeURIComponent(r.codigo)}/irrf`, corpo, tituloErro: "Não foi possível alterar o IRRF", botao: zerar ? "Zerar o I.R." : "Recalcular",
        montar: (d) => ({
            titulo: zerar ? "Zerar o I.R. (a empresa assume)?" : "Recalcular o I.R.?",
            html: `<p class="text-left">${zerar ? "O imposto deste proprietário fica com a empresa: o título do locatário deixa de descontá-lo." : "O imposto volta ao valor original e o título do locatário volta a descontá-lo."}</p>
                <ul class="text-left small mb-0"><li>I.R.: ${moeda(d.ir_antes)} → <b>${moeda(d.ir_depois)}</b></li>
                <li>Título ${escapar(d.documento || d.titulo)}: ${moeda(d.valor_antes)} → <b>${moeda(d.valor_depois)}</b></li></ul>`,
        }),
        depois: () => { if ($janela) $janela.modal("hide"); irrf(r); },
    });
}

function corrigirLigacao(r) {
    return executarComConfirmacao({
        permissao: "estornar", rota: `/ordem_locacao/${encodeURIComponent(r.codigo)}/corrigir_ligacao`, corpo: {}, tituloErro: "Não foi possível corrigir as ligações", botao: "Corrigir",
        montar: (d) => ({
            titulo: `Corrigir as ligações da ordem ${escapar(r.codigo)}?`,
            html: `<p class="text-left">Confere os <b>${escapar(d.titulos)}</b> título(s) da ordem com o movimento e o repasse e refaz o que estiver desligado.</p>
                ${(d.mudancas || []).length ? `<ul class="text-left small mb-0" style="max-height:200px;overflow:auto">${d.mudancas.map((m) => `<li>${escapar(m.documento)}: ${escapar(m.acao)}</li>`).join("")}</ul>`
                : '<p class="text-left small text-muted mb-0">Nenhuma diferença encontrada nas ligações com o movimento (a situação do repasse é conferida de novo).</p>'}`,
        }),
    });
}

/** Prévia (455.06) ou faturamento definitivo (455.07): confirmação, POST /ordem_locacao/:id/faturar e o resumo do que foi gerado. */
async function faturar(r, definitivo) {
    const nome = definitivo ? "Faturar a ordem em definitivo" : (r.situacao === "P" ? "Refazer a prévia" : "Fazer a prévia");
    const texto = definitivo
        ? `<p class="text-left">Gera o movimento de locação (aluguel, taxa de administração, IRRF, extras e faturamento de loja, rateados por proprietário) e
            os <b>títulos no contas a receber</b> dos locatários. As parcelas e os demais itens ficam <b>faturados</b>.</p>
           <p class="text-left small text-muted mb-0">Depois de faturada, a ordem não pode ser alterada nem excluída; para desfazer, use "Estornar a ordem" no Mais ações.</p>`
        : `<p class="text-left">Calcula o movimento de locação (aluguel, taxa de administração, IRRF, extras e faturamento de loja, rateados por proprietário)
            para conferência, <b>sem gerar títulos</b>.</p>
           <p class="text-left small text-muted mb-0">${r.situacao === "P" ? "O movimento da prévia anterior é apagado e calculado de novo." : "A prévia pode ser refeita ou desfeita alterando os itens da ordem."}</p>`;
    const resposta = await Swal.fire({
        icon: definitivo ? "warning" : "question",
        title: `${nome}?`,
        html: `<p class="text-left mb-2"><b>Ordem ${escapar(r.codigo)}</b>${r.descricao ? ` · ${escapar(r.descricao)}` : ""}</p>${texto}`,
        showCancelButton: true, confirmButtonText: definitivo ? "Faturar" : "Fazer a prévia", cancelButtonText: "Voltar",
    });
    if (!resposta.isConfirmed) return;
    Swal.fire({ title: definitivo ? "Faturando a ordem…" : "Calculando a prévia…", text: "Aguarde: pode levar alguns segundos.", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    const resultado = await api_requisicao("POST", `/ordem_locacao/${encodeURIComponent(r.codigo)}/faturar`, { definitivo: !!definitivo });
    Swal.close();
    if (!resultado.ok) return avisarErroApi(resultado, definitivo ? "Não foi possível faturar a ordem" : "Não foi possível fazer a prévia");
    const d = resultado.dados || {};
    const mov = d.movimento || {};
    const tit = d.titulos || {};
    const linhas = [
        `<li>Movimento gerado: <b>${Number(mov.qtd) || 0}</b> lançamento(s), total ${moeda(mov.total)}${Number(mov.ir_total) ? ` · IRRF ${moeda(mov.ir_total)}` : ""}</li>`,
        definitivo ? `<li>Títulos no contas a receber: <b>${Number(tit.qtd) || 0}</b>, total ${moeda(tit.valor)}${Number(tit.agrupados) ? ` · ${tit.agrupados} agrupado(s) (aluguel + 13º)` : ""}</li>` : "",
    ].join("");
    const avisos = (Array.isArray(d.avisos) ? d.avisos : []).map((a) => `<li>${escapar(a)}</li>`).join("");
    lembrar({ codigo: r.codigo, situacao: d.situacao || (definitivo ? "F" : "P") });
    await Swal.fire({
        icon: avisos ? "warning" : "success",
        title: d.message || (definitivo ? "Ordem faturada" : "Prévia feita"),
        html: `<ul class="text-left mb-2">${linhas}</ul>${avisos ? `<p class="text-left mb-1"><b>Avisos</b></p><ul class="text-left small mb-0" style="max-height:220px;overflow:auto">${avisos}</ul>` : ""}`,
        confirmButtonText: "OK",
    });
    if (aoMudar) aoMudar(r.codigo, definitivo ? "faturada" : "previa");
}

/** 409 ao excluir: as ordens que impedem e o motivo (faturada, títulos, repasse, movimento definitivo). */
export function avisarBloqueados(bloqueados, mensagem, qtdSelecionadas) {
    if (!bloqueados.length) return Swal.fire({ icon: "warning", title: "Nenhuma ordem foi removida", html: escapar(mensagem || "") });
    const itens = bloqueados.map((b) => `<li><b>${escapar(b.nome || `Ordem ${b.codigo}`)}</b>: ${escapar((b.usos || []).join(", "))}</li>`).join("");
    return Swal.fire({
        icon: "warning",
        title: "Nenhuma ordem foi removida",
        html: `<p class="text-left">${bloqueados.length === qtdSelecionadas ? (qtdSelecionadas === 1 ? "A ordem não pode ser removida" : "As ordens selecionadas não podem ser removidas") : `${bloqueados.length} das ${qtdSelecionadas} ordens selecionadas não podem ser removidas`}:</p>
            <ul class="text-left small mb-2" style="max-height:240px;overflow:auto">${itens}</ul>
            <p class="text-left small text-muted mb-0">${qtdSelecionadas > 1 ? "Desmarque essas ordens e remova as demais. " : ""}Ordem faturada só sai depois do estorno (Mais ações > Estornar a ordem).</p>`,
    });
}

/** Excluir uma ordem (Mais ações): confirmação e DELETE /ordem_locacao/:id (409 com o que impede). */
async function excluir(r) {
    if (r.situacao === "F") {
        return Swal.fire({ icon: "warning", title: "Ordem faturada", text: "Ordem faturada não pode ser excluída. Para desfazer o faturamento, use “Estornar a ordem” no Mais ações." });
    }
    const resposta = await Swal.fire({
        icon: "warning",
        title: `Excluir a ordem ${escapar(r.codigo)}?`,
        html: `<p class="text-left mb-0">As parcelas, o 13º, os extras e o faturamento de loja da ordem voltam a ficar livres para outra ordem${r.situacao === "P" ? ", e o movimento da prévia é apagado" : ""}. Não é possível desfazer.</p>`,
        showCancelButton: true, confirmButtonText: "Excluir", confirmButtonColor: "#dc3545", cancelButtonText: "Voltar",
    });
    if (!resposta.isConfirmed) return;
    const resultado = await api_requisicao("DELETE", `/ordem_locacao/${encodeURIComponent(r.codigo)}`);
    if (!resultado.ok) {
        if (resultado.status === 409) return avisarBloqueados((resultado.dados && resultado.dados.bloqueados) || [], resultado.mensagem, 1);
        return avisarErroApi(resultado, "Não foi possível excluir a ordem");
    }
    ordens.delete(String(r.codigo));
    toastr["success"]((resultado.dados && resultado.dados.message) || `Ordem ${r.codigo} excluída.`, "Sucesso");
    if (aoMudar) aoMudar(r.codigo, "excluida");
}

/**
 * Mais ações > Movimento das locações (PDF): o relatorioMvtoOrdemLocacoes.fr3 que a consulta do desktop imprime (455.05).
 * A janela tem as mesmas opções da do desktop: ordem de impressão, subtotal por proprietário, histórico de observação,
 * taxa administrativa, só o 13º, só as locações com imposto de renda e o filtro de locatário, proprietário ou imóvel.
 */
async function relatorioMovimento(r) {
    const resposta = await api_requisicao("GET", `/ordem_locacao/${encodeURIComponent(r.codigo)}/relatorio_movimento/opcoes`);
    if (!resposta.ok) return avisarErroApi(resposta, "Não foi possível abrir o relatório");
    const op = resposta.dados || {};
    const opcoes = (lista, rotulo) => ['<option value="">Todos</option>', ...(lista || []).map((x) => `<option value="${escapar(x.codigo)}">${escapar(rotulo(x))}</option>`)].join("");
    const marcar = (id, texto) => `<div class="custom-control custom-checkbox text-left mb-1"><input type="checkbox" class="custom-control-input" id="${id}"><label class="custom-control-label" for="${id}">${texto}</label></div>`;
    const nomeLocatario = (x) => `${x.nome || x.fantasia}${x.fantasia && x.fantasia !== x.nome ? ` (${x.fantasia})` : ""}`;
    const nomeImovel = (x) => `${x.nome || `Imóvel ${x.codigo}`}${x.sub_box ? " (sub-box)" : ""}`;
    const escolha = await Swal.fire({
        title: "Movimento das locações",
        width: 640,
        html: `<p class="text-left small text-muted mb-2">Ordem ${escapar(r.numero || r.codigo)}${r.descricao ? ` - ${escapar(r.descricao)}` : ""}: os lançamentos da ordem por locação, com os totais.</p>
            <div class="form-group text-left mb-2"><label for="rel_ordem" class="mb-1">Ordem de impressão</label>
                <select id="rel_ordem" class="form-control">${(op.ordens_impressao || []).map((o) => `<option value="${escapar(o.valor)}">${escapar(o.texto)}</option>`).join("")}</select></div>
            <div class="row text-left">
                <div class="col-12 col-sm-6">${marcar("rel_subtotal", "Subtotal por proprietário")}${marcar("rel_obs", "Histórico de observação")}${marcar("rel_taxa", "Taxa administrativa")}</div>
                <div class="col-12 col-sm-6">${marcar("rel_decimo", "Somente o 13º")}${marcar("rel_irrf", "Somente os que tiveram imposto de renda")}</div>
            </div>
            <div class="form-group text-left mb-2 mt-2"><label for="rel_locatario" class="mb-1">Locatário</label>
                <select id="rel_locatario" class="form-control">${opcoes(op.locatarios, nomeLocatario)}</select></div>
            <div class="form-group text-left mb-2"><label for="rel_proprietario" class="mb-1">Proprietário</label>
                <select id="rel_proprietario" class="form-control">${opcoes(op.proprietarios, (x) => x.nome || x.fantasia)}</select></div>
            <div class="form-group text-left mb-0"><label for="rel_imovel" class="mb-1">Imóvel</label>
                <select id="rel_imovel" class="form-control">${opcoes(op.imoveis, nomeImovel)}</select></div>`,
        showCancelButton: true, confirmButtonText: "Gerar PDF", cancelButtonText: "Cancelar", focusConfirm: false,
        preConfirm: () => {
            const valor = (id) => document.getElementById(id).value;
            const marcado = (id) => (document.getElementById(id).checked ? "S" : "");
            return {
                ordem: valor("rel_ordem"), subtotal_proprietario: marcado("rel_subtotal"), observacao: marcado("rel_obs"), taxa: marcado("rel_taxa"),
                decimo: marcado("rel_decimo"), irrf: marcado("rel_irrf"),
                locatario: valor("rel_locatario"), proprietario: valor("rel_proprietario"), imovel: valor("rel_imovel"),
            };
        },
    });
    if (!escolha.isConfirmed) return;
    const params = new URLSearchParams(Object.entries(escolha.value).filter(([, v]) => v !== ""));
    window.open(`${base()}/realty/lease_orders/relatorio_movimento/${encodeURIComponent(r.numero || r.codigo)}?${params}`, "_blank", "noopener");
}

export function ligarAcoesOrdem() {
    $(document).on("click", "[data-acao-ordem]", function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-ordem");
        const r = ordens.get(String($(this).data("codigo"))) || { codigo: $(this).data("codigo") };
        const id = encodeURIComponent(r.codigo);
        switch (acao) {
            case "locacoes": locacoes(r); break;
            case "parcelas": janelaItens(r, { caminho: "parcelas", nome: "Parcelas", subtitulo: "parcelas do aluguel na ordem", desenhar: tabelaParcelas, total: (i) => rodapeTotal("Total das parcelas", calcularTotais({ parcelas: i }).parcelas) }); break;
            case "decimos": janelaItens(r, { caminho: "decimos", nome: "13º (décimo terceiro)", subtitulo: "parcelas do 13º aluguel na ordem", desenhar: tabelaDecimos, total: (i) => rodapeTotal("Total do 13º", calcularTotais({ decimos: i }).decimos) }); break;
            case "extras": janelaItens(r, { caminho: "extras", nome: "Extras", subtitulo: "lançamentos extras da locação na ordem", desenhar: tabelaExtras, total: (i) => { const t = calcularTotais({ extras: i }); return `${rodapeTotal("Créditos", t.extras_credito)}${rodapeTotal("Débitos", t.extras_debito)}${rodapeTotal("Total (créditos − débitos)", t.extras)}`; } }); break;
            case "faturloja": janelaItens(r, { caminho: "faturloja", nome: "Faturamento de loja", subtitulo: "valor que passou do mínimo, cobrado com o aluguel", desenhar: tabelaFaturloja, total: (i) => rodapeTotal("Total calculado", calcularTotais({ faturloja: i }).faturloja) }); break;
            case "irrf": irrf(r); break;
            case "titulos": titulos(r); break;
            case "alterar": window.location.href = `${base()}/realty/lease_orders/edit/${id}`; break;
            case "excluir": excluir(r); break;
            case "previa": faturar(r, false); break;
            case "definitivo": faturar(r, true); break;
            case "estornar": estornarOrdem(r); break;
            case "corrigir_ligacao": corrigirLigacao(r); break;
            case "relatorio": relatorioMovimento(r); break;
            default: break;
        }
    });
}
