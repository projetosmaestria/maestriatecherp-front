import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar, moeda, dataBr, base, itensMenu as montarItens, janela, consultar, falhou, tabela } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" da ordem de faturamento de repasse (linha da listagem, prévia e visualização), com o que as abas e
 * o menu de contexto da consulta do desktop (u_consultaOrdensContratoAdm.pas) mostram e que vale na web na fase 1:
 *   - Consultar: proprietários do filtro, os itens de cada tipo (recebidos, aluguel garantido, 13º, 13º de todos,
 *     extras do proprietário, repasse de extras, faturamento de loja, Res Sperata, cancelados), o movimento do repasse
 *     gerado na prévia/faturamento, as pré-notas com a NFS-e e os títulos a pagar (GET /ordem_repasse/:id/...);
 *   - Ações: alterar (456.03), excluir (456.04) e "Faturamento, estornos e ajustes", que só explica o que continua no
 *     SAX desktop (prévia 456.06, definitivo e NFS-e 456.07, estornos 456.08, recalcular, corrigir ligação, IBS/CBS,
 *     recibo) — nada é gravado.
 * Sem a permissão o item aparece e o clique mostra o aviso (data-aviso-<ação> da .tela); a API confere de novo.
 * As tabelas dos itens também são usadas pelo formulário.
 */

const ordens = new Map();
let aoMudar = null;
const SITUACAO_ITEM = { A: ["warning", "Em aberto"], P: ["info", "Prévia"], F: ["success", "Repassado"], C: ["secondary", "Cancelado"] };
const lista = (d) => (Array.isArray(d) ? d : (d && Array.isArray(d.data) ? d.data : []));
const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");

/** Os nove tipos de item, na ordem das abas do cadastro do desktop. */
export const TIPOS = {
    recebidos: { rotulo: "Títulos recebidos", icone: "fa-hand-holding-usd", opcao: "considerar_titulos", ajuda: "Aluguéis recebidos dos imóveis não garantidos." },
    garantidos: { rotulo: "Aluguel garantido", icone: "fa-shield-alt", opcao: "considerar_aluguel_garantido", ajuda: "Aluguéis dos imóveis com aluguel garantido, repassados mesmo sem o recebimento." },
    decimos: { rotulo: "13º recebido (garantidos)", icone: "fa-gift", opcao: "decimo_terceiro", ajuda: "13º aluguel recebido dos imóveis com aluguel garantido." },
    decimo_todos: { rotulo: "13º de todos (não garantidos)", icone: "fa-gifts", opcao: "decimo_todos", ajuda: "13º aluguel recebido dos imóveis não garantidos. Repassado sozinho, sem as outras opções." },
    extras: { rotulo: "Extras do proprietário", icone: "fa-plus-circle", opcao: "considerar_extras", ajuda: "Lançamentos extras do contrato de administração (créditos e débitos), até a data final." },
    repasse_extras: { rotulo: "Repasse de extras da locação", icone: "fa-share-square", opcao: "repassar_extras", ajuda: "Extras cobrados do locatário que são repassados ao proprietário. O percentual da taxa pode ser mudado." },
    faturloja: { rotulo: "Repasse do faturamento de loja", icone: "fa-store", opcao: "repassar_faturloja", ajuda: "Faturamento de loja cobrado do locatário e repassado ao proprietário." },
    luvas: { rotulo: "Repasse de Res Sperata", icone: "fa-key", opcao: "repassar_luvas", ajuda: "Parcelas de Res Sperata (luvas) recebidas." },
    cancelados: { rotulo: "Repasse de parcelas canceladas", icone: "fa-ban", opcao: "repassar_cancelados", ajuda: "Parcelas de cancelamento de locação recebidas." },
};
export const CHAVES = Object.keys(TIPOS);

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
    if (r.situacao !== "F") acoes.push(["excluir", "fa-trash-alt", "Excluir a ordem"]);
    acoes.push(["desktop", "fa-desktop", "Faturamento, estornos e ajustes (SAX desktop)"]);
    const tipos = CHAVES.filter((c) => r[TIPOS[c].opcao] === "S").map((c) => [`itens:${c}`, TIPOS[c].icone, TIPOS[c].rotulo]);
    return montarItens([
        ["Consultar", [
            ["proprietarios", "fa-user-tie", "Proprietários do filtro"],
            ...(tipos.length ? tipos : CHAVES.map((c) => [`itens:${c}`, TIPOS[c].icone, TIPOS[c].rotulo])),
            ["movimento", "fa-list-alt", "Movimento do repasse"],
            ["prenotas", "fa-file-invoice", "Pré-notas e NFS-e"],
            ["titulos", "fa-file-invoice-dollar", "Títulos a pagar gerados"],
        ]],
        ["Ações", acoes],
    ], { atributo: "acao-ordem", codigo: r.codigo });
}

/* ---------- Tabelas dos itens (janelas do Mais ações e formulário) ---------- */

export const seloSituacao = (s) => { const [cor, texto] = SITUACAO_ITEM[s] || ["light", s || "—"]; return `<span class="badge badge-${cor}">${texto}</span>`; };
export const nomeProprietario = (x) => textoValido(x.proprietario_nome) || textoValido(x.proprietario_fantasia) || (x.proprietario ? `Fornecedor ${x.proprietario}` : "—");
const nomeImovel = (x) => textoValido(x.imovel_nome) || (x.imovel ? `Imóvel ${x.imovel}` : "—");
const celulaProprietario = (x) => `<div class="grid-titulo">${escapar(nomeProprietario(x))}</div>${textoValido(x.proprietario_fantasia) && x.proprietario_fantasia !== x.proprietario_nome ? `<div class="grid-subtitulo">${escapar(x.proprietario_fantasia)}</div>` : ""}`;
const celulaDocumento = (x) => `<div class="grid-numero">${escapar(textoValido(x.documento) || (x.titulo ? `Título ${x.titulo}` : "—"))}</div>${x.titulo ? `<div class="grid-subtitulo">Cód. ${escapar(x.titulo)}</div>` : ""}`;
const celulaLocacao = (x) => `${escapar(nomeImovel(x))}<div class="grid-subtitulo">${x.locacao ? `Locação ${escapar(x.locacao)}` : ""}${x.parcela ? ` · parc. ${escapar(x.parcela)}` : ""}</div>`;
const botaoRemover = (tipo, x) => `<td class="text-right"><button type="button" class="btn btn-sm btn-light border btn-remover-item" data-tipo="${tipo}" data-id="${escapar(x.id)}" title="Tirar da ordem"><i class="fas fa-times"></i></button></td>`;

/**
 * Tabela dos itens de um tipo. Opções: remover (botão de tirar da ordem, no formulário) e editarTaxa (percentual da
 * taxa de administração do repasse de extras, editável como no desktop).
 */
export function tabelaItens(chave, itens, { remover = false, editarTaxa = false } = {}) {
    const fim = (x) => `<td>${seloSituacao(x.situacao)}</td>${remover ? botaoRemover(chave, x) : ""}`;
    const cabRemover = remover ? [[""]] : [];
    if (chave === "extras") {
        const linhas = itens.map((x) => {
            const debito = x.deb_cre === "D";
            return `<tr>
                <td>${celulaProprietario(x)}</td>
                <td>${escapar(textoValido(x.servico_nome) || (x.servico ? `Serviço ${x.servico}` : "—"))}${textoValido(x.observacao) ? `<div class="grid-subtitulo">${escapar(x.observacao)}</div>` : ""}</td>
                <td>${escapar(nomeImovel(x))}</td>
                <td class="text-nowrap">${dataBr(x.data_refer)}</td>
                <td><span class="badge ${debito ? "badge-danger" : "badge-success"}">${debito ? "Débito" : "Crédito"}</span></td>
                <td class="text-right grid-numero ${debito ? "text-danger" : ""}"><b>${debito ? "− " : ""}${moeda(x.valor)}</b></td>
                ${fim(x)}</tr>`;
        });
        return tabela([["Proprietário"], ["Serviço"], ["Imóvel"], ["Referência"], ["D/C"], ["Valor", 1], ["Situação"], ...cabRemover], linhas, "Nenhum extra do proprietário.");
    }
    if (["recebidos", "garantidos", "decimos", "decimo_todos"].includes(chave)) {
        const linhas = itens.map((x) => `<tr>
            <td>${celulaDocumento(x)}</td>
            <td>${celulaProprietario(x)}</td>
            <td>${celulaLocacao(x)}</td>
            <td class="text-nowrap">${dataBr(x.vencimento)}</td>
            <td class="text-nowrap">${dataBr(x.data_pgto) || "—"}</td>
            <td class="text-right grid-numero"><b>${moeda(x.valor)}</b></td>
            <td class="text-right grid-numero">${Number(x.saldo_receber) ? moeda(x.saldo_receber) : "—"}</td>
            ${fim(x)}</tr>`);
        return tabela([["Documento"], ["Proprietário"], ["Imóvel / locação"], ["Vencimento"], ["Recebimento"], ["Valor do repasse", 1], ["Saldo a receber", 1], ["Situação"], ...cabRemover],
            linhas, "Nenhum título.");
    }
    const linhas = itens.map((x) => `<tr>
        <td>${celulaDocumento(x)}${x.do_garantido === "S" ? '<div class="grid-subtitulo">no título do aluguel garantido</div>' : ""}</td>
        <td>${celulaProprietario(x)}</td>
        <td>${celulaLocacao(x)}${textoValido(x.locatario_nome) ? `<div class="grid-subtitulo">${escapar(x.locatario_nome)}</div>` : ""}</td>
        <td class="text-nowrap">${dataBr(x.vencimento) || "—"}</td>
        <td class="text-nowrap">${dataBr(x.data_pgto) || "—"}</td>
        ${chave === "repasse_extras" ? `<td class="text-right">${editarTaxa
            ? `<input type="number" class="form-control form-control-sm text-right campo-taxa" style="max-width:90px;margin-left:auto" min="0" max="100" step="0.01" data-id="${escapar(x.id)}" value="${Number(x.perc_taxa_adm) || 0}" aria-label="Percentual da taxa de administração">`
            : `${(Number(x.perc_taxa_adm) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`}</td>` : ""}
        <td class="text-right grid-numero"><b>${moeda(x.valor)}</b></td>
        ${fim(x)}</tr>`);
    return tabela([["Documento"], ["Proprietário"], ["Imóvel / locatário"], ["Vencimento"], ["Pagamento"], ...(chave === "repasse_extras" ? [["% taxa adm.", 1]] : []),
        ["Valor do repasse", 1], ["Situação"], ...cabRemover], linhas, "Nenhum lançamento.");
}

/** Totais como a API: extras do proprietário com sinal (débito subtrai); o geral soma todos os tipos. */
export function calcularTotais(itens) {
    const centavos = (v) => Math.round(v * 100) / 100;
    const t = {};
    CHAVES.forEach((c) => {
        t[c] = centavos((itens[c] || []).reduce((s, x) => s + (c === "extras" && x.deb_cre === "D" ? -1 : 1) * (Number(x.valor) || 0), 0));
    });
    t.geral = centavos(CHAVES.reduce((s, c) => s + t[c], 0));
    return t;
}

/* ---------- Janelas do Mais ações ---------- */

const titulo = (r) => `Ordem ${escapar(r.codigo)}${r.descricao ? ` · ${escapar(r.descricao)}` : ""}`;
const rodapeTotal = (rotulo, valor) => `<div class="d-flex justify-content-end mt-2" style="gap:1rem"><span>${rotulo}</span><b class="grid-numero">${moeda(valor)}</b></div>`;

async function janelaItens(r, chave) {
    const t = TIPOS[chave];
    const $m = janela(t.rotulo, `${titulo(r)} · ${t.ajuda}`, "modal-xl");
    try {
        const itens = lista(await consultar(`/ordem_repasse/${encodeURIComponent(r.codigo)}/itens/${chave}`));
        $m.find(".modal-body").html(`<div class="tela-resumo mb-2">${itens.length.toLocaleString("pt-BR")} ${itens.length === 1 ? "item" : "itens"}</div>${tabelaItens(chave, itens)}${itens.length ? rodapeTotal("Total", calcularTotais({ [chave]: itens })[chave]) : ""}`);
    } catch (erro) { falhou($m, erro); }
}

async function proprietarios(r) {
    const $m = janela("Proprietários do filtro", `${titulo(r)} · sem nenhum, a ordem vale para todos os proprietários da empresa`, "modal-lg");
    try {
        const itens = lista(await consultar(`/ordem_repasse/${encodeURIComponent(r.codigo)}/proprietarios`));
        const linhas = itens.map((p) => `<tr><td class="grid-numero">${escapar(p.proprietario)}</td><td><div class="grid-titulo">${escapar(textoValido(p.nome) || "—")}</div>${textoValido(p.fantasia) ? `<div class="grid-subtitulo">${escapar(p.fantasia)}</div>` : ""}</td><td class="grid-numero">${escapar(p.documento || "")}</td></tr>`);
        $m.find(".modal-body").html(tabela([["Código"], ["Proprietário"], ["CPF/CNPJ"]], linhas, "Nenhum proprietário escolhido: a ordem considera todos os proprietários da empresa."));
    } catch (erro) { falhou($m, erro); }
}

async function movimento(r) {
    const $m = janela("Movimento do repasse", `${titulo(r)} · lançamentos gerados na prévia ou no faturamento, por proprietário`, "modal-xl");
    try {
        const itens = lista(await consultar(`/ordem_repasse/${encodeURIComponent(r.codigo)}/movimento`));
        const linhas = itens.map((x) => `<tr>
            <td>${escapar(nomeProprietario(x))}</td>
            <td>${escapar(x.tipo_nome)} <span class="grid-subtitulo">(${escapar(x.tipo)})</span></td>
            <td class="grid-numero">${escapar(x.qtd)}</td>
            <td class="text-right grid-numero ${x.deb_cre === "D" ? "text-danger" : ""}">${x.deb_cre === "D" ? "− " : ""}${moeda(x.valor)}</td>
            <td>${x.definitivo === "S" ? '<span class="badge badge-success">Definitivo</span>' : '<span class="badge badge-info">Prévia</span>'}</td></tr>`);
        $m.find(".modal-body").html(tabela([["Proprietário"], ["Lançamento"], ["Qtd."], ["Valor", 1], ["Tipo"]], linhas,
            r.situacao === "A" ? "Nenhum movimento: o repasse é calculado na prévia, feita no SAX desktop." : "Nenhum movimento nesta ordem."));
    } catch (erro) { falhou($m, erro); }
}

async function prenotas(r) {
    const $m = janela("Pré-notas e NFS-e", `${titulo(r)} · nota de serviço da taxa de administração de cada proprietário`, "modal-xl");
    try {
        const itens = lista(await consultar(`/ordem_repasse/${encodeURIComponent(r.codigo)}/prenotas`));
        const linhas = itens.map((x) => `<tr>
            <td class="grid-numero">${escapar(x.id)}</td>
            <td>${escapar(nomeProprietario(x))}</td>
            <td class="text-right grid-numero">${moeda(x.total_aluguel)}</td>
            <td class="text-right grid-numero">${moeda(x.total_servico)}</td>
            <td class="text-right grid-numero">${moeda(x.total_repasse)}</td>
            <td>${x.definitivo === "S" ? "Definitiva" : "Prévia"}</td>
            <td>${x.nota ? `${escapar(x.numero_nfse || `Nota ${x.nota}`)} <span class="grid-subtitulo">${escapar(x.situacao_nfse_nome)}</span>` : '<span class="grid-subtitulo">Sem nota</span>'}</td></tr>`);
        $m.find(".modal-body").html(tabela([["Pré-nota"], ["Proprietário"], ["Aluguel", 1], ["Taxa (serviço)", 1], ["Repasse", 1], ["Situação"], ["NFS-e"]], linhas,
            "Nenhuma pré-nota: elas são geradas na prévia e no faturamento, feitos no SAX desktop."));
    } catch (erro) { falhou($m, erro); }
}

async function titulos(r) {
    const $m = janela("Títulos gerados", `${titulo(r)} · contas a pagar dos proprietários (e a receber do saldo negativo) gerados no faturamento definitivo`, "modal-xl");
    try {
        const itens = lista(await consultar(`/ordem_repasse/${encodeURIComponent(r.codigo)}/titulos`));
        const linhas = itens.map((x) => `<tr>
            <td class="grid-numero">${escapar(x.codigo)}</td>
            <td>${escapar(x.tipo_nome)}</td>
            <td>${escapar(x.documento || "—")}<div class="grid-subtitulo">${escapar(x.pessoa_nome || "")}</div></td>
            <td class="text-nowrap">${dataBr(x.vencimento)}</td>
            <td class="text-right grid-numero">${moeda(x.valor)}</td>
            <td class="text-right grid-numero">${Number(x.valor_pago) ? moeda(x.valor_pago) : "—"}</td>
            <td>${escapar(x.situacao_nome)}${x.agrupado === "S" ? ' <span class="badge badge-light border">Agrupado</span>' : ""}</td></tr>`);
        const total = itens.filter((x) => x.tipo === "P").reduce((s, x) => s + (Number(x.valor) || 0), 0);
        $m.find(".modal-body").html(`${tabela([["Código"], ["Tipo"], ["Documento"], ["Vencimento"], ["Valor", 1], ["Valor pago", 1], ["Situação"]], linhas,
            r.situacao === "F" ? "Nenhum título ligado a esta ordem." : "Nenhum título: os títulos são gerados no faturamento definitivo, feito no SAX desktop.")}${itens.length ? rodapeTotal("Total a pagar", total) : ""}`);
    } catch (erro) { falhou($m, erro); }
}

/** Explica o que continua no SAX desktop, com as permissões de cada rotina. */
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
            <p>A <b>prévia</b>, o <b>faturamento definitivo</b>, a <b>NFS-e</b>, os <b>estornos</b> (da ordem inteira ou de um proprietário),
            <b>Recalcular a pré-nota</b>, <b>Recalcular o total</b>, <b>Corrigir a ligação</b>, <b>Alterar o IBS/CBS das pré-notas</b> e a
            <b>emissão do recibo</b> ainda são feitos no SAX desktop, em <b>Imobiliária &gt; Ordens de Faturamento &gt; Repasse</b>${r.codigo ? `,
            ordem nº <b>${escapar(r.codigo)}</b>${situacao ? ` (${situacao})` : ""}` : ""}.</p>
            <ul class="small mb-0">
                ${permissao("previa", "456.06", "Prévia")}
                ${permissao("definitivo", "456.07", "Faturar (definitivo) e gerar NFS-e")}
                ${permissao("estornar", "456.08", "Estornar")}
            </ul>
        </div>`,
        confirmButtonText: "Entendi",
    });
}

/** 409 ao excluir: as ordens que impedem e o motivo. */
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

/** Excluir uma ordem (Mais ações): confirmação e DELETE /ordem_repasse/:id (409 com o que impede). */
async function excluir(r) {
    if (r.situacao === "F") {
        return Swal.fire({ icon: "warning", title: "Ordem faturada", text: "Ordem faturada não pode ser excluída. Para desfazer o faturamento, estorne a ordem no SAX desktop." });
    }
    const resposta = await Swal.fire({
        icon: "warning",
        title: `Excluir a ordem ${escapar(r.codigo)}?`,
        html: `<p class="text-left mb-0">Os títulos recebidos, o 13º, os extras e os demais itens da ordem voltam a ficar livres para outra ordem${r.situacao === "P" ? ", e o movimento e as pré-notas da prévia são apagados" : ""}. Não é possível desfazer.</p>`,
        showCancelButton: true, confirmButtonText: "Excluir", confirmButtonColor: "#dc3545", cancelButtonText: "Voltar",
    });
    if (!resposta.isConfirmed) return;
    const resultado = await api_requisicao("DELETE", `/ordem_repasse/${encodeURIComponent(r.codigo)}`);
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
        const acao = String($(this).data("acao-ordem"));
        const r = ordens.get(String($(this).data("codigo"))) || { codigo: $(this).data("codigo") };
        if (acao.startsWith("itens:")) return janelaItens(r, acao.slice(6));
        switch (acao) {
            case "proprietarios": proprietarios(r); break;
            case "movimento": movimento(r); break;
            case "prenotas": prenotas(r); break;
            case "titulos": titulos(r); break;
            case "alterar": window.location.href = `${base()}/realty/transfer_orders/edit/${encodeURIComponent(r.codigo)}`; break;
            case "excluir": excluir(r); break;
            case "desktop": avisoDesktop(r); break;
            default: break;
        }
    });
}
