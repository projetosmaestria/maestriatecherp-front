import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar, moeda, dataBr, base, itensMenu as montarItens, janela, consultar, falhou, tabela } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" da ordem de faturamento de aluguel (linha da listagem, prévia e visualização), com o que o menu de
 * contexto e as abas da consulta do desktop (u_consultaordenslocacoes.pas) mostram e que vale na web na fase 1
 * (decisão de 17/11/2026):
 *   - Consultar: locações da ordem (com os proprietários dos imóveis), parcelas, 13º, extras, faturamento de loja,
 *     IRRF e títulos gerados (GET /ordem_locacao/:id/...);
 *   - Ações: alterar (455.03), excluir (455.04) e "Prévia, faturamento e estorno", que só explica que essas rotinas
 *     (455.06, 455.07 e 455.08, além de Editar IRRF e Corrigir ligação) continuam no SAX desktop — nada é gravado.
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
    acoes.push(["excluir", "fa-trash-alt", "Excluir a ordem"]);
    acoes.push(["faturar_desktop", "fa-desktop", "Prévia, faturamento e estorno (SAX desktop)"]);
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

export function tabelaParcelas(itens, { remover = false } = {}) {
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
        ${remover ? botaoRemover("parcelas", x) : ""}</tr>`);
    return tabela([["Locação"], ["Imóvel"], ["Parc."], ["Vencimento"], ["Aluguel", 1], ["Desconto", 1], ["Valor", 1], ["Tipo de recebimento"], ["Situação"], ...cabecalhoRemover(remover)],
        linhas, "Nenhuma parcela.");
}

export function tabelaDecimos(itens, { remover = false } = {}) {
    const linhas = itens.map((x) => `<tr>
        <td>${celulaLocacao(x)}</td>
        <td>${escapar(nomeImovelItem(x))}</td>
        <td class="grid-numero">${escapar(x.parcela ?? "")}</td>
        <td class="text-nowrap">${dataBr(x.vencimento)}</td>
        <td class="text-right grid-numero"><b>${moeda(x.valor)}</b></td>
        <td>${seloSituacao(x.situacao)}</td>
        ${remover ? botaoRemover("decimos", x) : ""}</tr>`);
    return tabela([["Locação"], ["Imóvel"], ["Parc."], ["Vencimento"], ["Valor", 1], ["Situação"], ...cabecalhoRemover(remover)], linhas, "Nenhum 13º.");
}

export function tabelaExtras(itens, { remover = false } = {}) {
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
        ${remover ? botaoRemover("extras", x) : ""}</tr>`;
    });
    return tabela([["Locação"], ["Serviço"], ["Imóvel"], ["Vencimento"], ["D/C"], ["Valor", 1], ["Repassar"], ["Situação"], ...cabecalhoRemover(remover)], linhas, "Nenhum extra.");
}

export function tabelaFaturloja(itens, { remover = false } = {}) {
    const linhas = itens.map((x) => `<tr>
        <td>${celulaLocacao(x)}</td>
        <td>${escapar(nomeImovelItem(x))}</td>
        <td class="text-nowrap">${dataBr(x.data_refer)}</td>
        <td class="text-right grid-numero">${moeda(x.valor_fatur)}</td>
        <td class="text-right grid-numero">${x.perc_fatur !== undefined && x.perc_fatur !== null ? percentual(x.perc_fatur) : "—"}</td>
        <td class="text-right grid-numero"><b>${moeda(x.valor_calculado)}</b></td>
        <td>${x.repassar ? simNao(x.repassar) : "—"}</td>
        <td>${seloSituacao(x.situacao)}</td>
        ${remover ? botaoRemover("faturloja", x) : ""}</tr>`);
    return tabela([["Locação"], ["Imóvel"], ["Referência"], ["Faturamento", 1], ["%", 1], ["Valor calculado", 1], ["Repassar"], ["Situação"], ...cabecalhoRemover(remover)],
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
        $m.find(".modal-body").html(`<div class="tela-resumo mb-2">${itens.length.toLocaleString("pt-BR")} ${itens.length === 1 ? "registro" : "registros"}</div>${desenhar(itens)}${itens.length && total ? total(itens) : ""}`);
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
            <td class="text-right grid-numero">${moeda(x.decimo)}</td>
            <td class="text-right grid-numero"><b>${moeda(x.valor)}</b></td>
            <td>${simNao(x.empresa_assume)}</td></tr>`);
        const totalIr = itens.reduce((t, x) => t + (Number(x.valor) || 0), 0);
        $m.find(".modal-body").html(`${tabela([["Locação"], ["Imóvel"], ["Proprietário"], ["Aluguel", 1], ["Base de cálculo", 1], ["13º", 1], ["Valor do IR", 1], ["Empresa assume"]], linhas,
            r.situacao === "A" ? "Nenhum IRRF: o imposto é calculado na prévia da ordem (SAX desktop)." : "Nenhum IRRF nesta ordem.")}${itens.length ? rodapeTotal("Total do IR", totalIr) : ""}`);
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
            r.situacao === "F" ? "Nenhum título ligado a esta ordem." : "Nenhum título: os títulos são gerados no faturamento definitivo (SAX desktop).")}${itens.length ? rodapeTotal("Total dos títulos", totalTitulos) : ""}`);
    } catch (erro) { falhou($m, erro); }
}

/** Explica que prévia, faturamento e estornos são feitos no SAX desktop, com as permissões de cada rotina. */
export function avisoDesktop(r = {}) {
    const permissao = (acao, codigo, nome) => {
        const liberada = !avisoPermissao(acao);
        return `<li>${nome} <span class="text-muted">(${codigo})</span>: ${liberada ? '<span class="text-success">liberada para você</span>' : '<span class="text-danger">não liberada</span>'}</li>`;
    };
    const situacao = { A: "em aberto", P: "em prévia", F: "faturada", C: "cancelada" }[r.situacao];
    return Swal.fire({
        icon: "info",
        title: "Feito no SAX desktop",
        html: `<div class="text-left">
            <p>A prévia, o faturamento definitivo e os estornos das ordens de aluguel ainda <b>não são feitos no SAX Web</b>.
            Use o SAX desktop em <b>Imobiliária &gt; Ordens de Faturamento &gt; Aluguéis</b>${r.codigo ? `, ordem nº <b>${escapar(r.codigo)}</b>${situacao ? ` (${situacao})` : ""}` : ""}.</p>
            <ul class="small mb-2">
                ${permissao("previa", "455.06", "Prévia")}
                ${permissao("definitivo", "455.07", "Faturar (definitivo)")}
                ${permissao("estornar", "455.08", "Estornar (a ordem inteira ou um item)")}
            </ul>
            <p class="small text-muted mb-0">Editar o movimento de IRRF e corrigir a ligação da ordem também continuam no SAX desktop.
            Aqui você cadastra, altera, consulta e exclui as ordens; o que for faturado no desktop aparece nesta tela.</p>
        </div>`,
        confirmButtonText: "Entendi",
    });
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
            <p class="text-left small text-muted mb-0">${qtdSelecionadas > 1 ? "Desmarque essas ordens e remova as demais. " : ""}Ordem faturada só sai depois do estorno, feito no SAX desktop.</p>`,
    });
}

/** Excluir uma ordem (Mais ações): confirmação e DELETE /ordem_locacao/:id (409 com o que impede). */
async function excluir(r) {
    if (r.situacao === "F") {
        return Swal.fire({ icon: "warning", title: "Ordem faturada", text: "Ordem faturada não pode ser excluída. Para desfazer o faturamento, estorne a ordem no SAX desktop." });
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
            case "faturar_desktop": avisoDesktop(r); break;
            default: break;
        }
    });
}
