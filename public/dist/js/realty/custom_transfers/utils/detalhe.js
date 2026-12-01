import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { escapar, dataBr, base, moeda, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { itensMenu, lembrar } from "./acoes.js";

/*
 * Prévia do relatório de repasse personalizado na listagem (painel lateral, helpers/painel_detalhe.js), com os dados de
 * GET /repasse_personalizado/:id/resumo: filtros da apuração, período ou ordem de repasse, totais por tipo de
 * lançamento e por empresa, tributos das NFS-e, quantidade de proprietários e itens e quem apurou. Também usado pela
 * visualização (form/principal.js).
 */

export async function carregarResumo(id) {
    const r = await api_requisicao("GET", `/repasse_personalizado/${encodeURIComponent(id)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const linha = (rotulo, valor) => (valor !== "" && valor !== null && valor !== undefined ? `<div class="pd-linha"><span>${rotulo}</span><span class="text-right">${valor}</span></div>` : "");

/** Totais do relatório (as colunas do total geral do relatório do desktop). */
export function blocoTotais(r) {
    const t = (r.somas && r.somas.total) || {};
    return `
        ${linha("Aluguel bruto", moeda(t.aluguel_bruto))}
        ${linha("Desconto", moeda(t.desconto))}
        ${linha("Aluguel", moeda(t.aluguel))}
        ${linha("I.R.", moeda(t.ir))}
        ${linha("Taxa de administração", moeda(t.taxa))}
        ${linha("Valor repasse", `<b>${moeda(t.repasse)}</b>`)}
        ${linha("Tributos s/ NFS-e", moeda(r.tributos))}
        ${linha("Outros (+/-)", moeda(t.outros))}
        ${linha("Repasse + tributos (+/-) outros", `<b>${moeda(r.total_final)}</b>`)}`;
}

/** Totais por tipo de lançamento (Aluguel, Faturamento, Res Sperata, Repasse Extra, Extra). */
export function blocoTipos(r) {
    const tipos = (r.somas && r.somas.por_tipo) || [];
    if (!tipos.length) return '<p class="text-muted small mb-0">Nenhum item nas empresas liberadas para você.</p>';
    return tipos.map((x) => linha(`${escapar(x.tipo)} <span class="grid-subtitulo">(${x.qtd} ${x.qtd === 1 ? "item" : "itens"})</span>`,
        `${moeda(x.repasse)}${Number(x.outros) ? `<div class="grid-subtitulo">outros ${moeda(x.outros)}</div>` : ""}`)).join("");
}

export function desenharResumo(r) {
    lembrar(r);
    const titulo = `Relatório ${escapar(r.id)}`;
    const porFilial = (r.somas && r.somas.por_filial) || [];
    const corpo = `
        <section class="pd-secao">
            <h3>Filtros da apuração</h3>
            ${linha("Empresa", escapar(r.filial ? `${r.filial} - ${r.empresa_nome}` : "Todas as empresas"))}
            ${linha("Proprietário", escapar(r.proprietario ? `${r.proprietario} - ${r.proprietario_nome}` : "Todos"))}
            ${linha("Locatário", escapar(r.locatario ? `${r.locatario} - ${r.locatario_nome}` : "Todos"))}
            ${r.ordem_repasse
        ? linha("Ordem de repasse", `${escapar(r.ordem_repasse)}${r.ordem_descricao ? ` - ${escapar(r.ordem_descricao)}` : ""}`)
        : ""}
            ${linha(r.ordem_repasse ? "Pagamentos da ordem" : "Pagamento", `${dataBr(r.data_pag_inicial)} a ${dataBr(r.data_pag_final)}`)}
            ${linha("Detalhes dos extras", r.exibir_extras === "S" ? "sim" : "não")}
        </section>
        <section class="pd-secao">
            <h3>Totais</h3>
            ${blocoTotais(r)}
            ${r.somente_liberadas ? '<div class="small text-muted mt-2"><i class="fas fa-info-circle mr-1"></i>Relatório de todas as empresas: os totais são só das empresas liberadas para você.</div>' : ""}
        </section>
        <section class="pd-secao"><h3>Por tipo de lançamento</h3>${blocoTipos(r)}</section>
        ${porFilial.length > 1 ? `<section class="pd-secao"><h3>Por empresa</h3>${porFilial.map((f) => linha(`Empresa ${escapar(f.filial)}`, moeda(f.repasse))).join("")}</section>` : ""}
        <section class="pd-secao">
            <h3>Apuração</h3>
            ${linha("Itens apurados", escapar(r.qtd_itens))}
            ${linha("Proprietários", escapar(r.qtd_proprietarios))}
            ${linha("Ordens de repasse", escapar(r.qtd_ordens_repasse))}
            ${linha("Apurado por", escapar(r.usuario_nome || "—"))}
            ${linha("Em", dataBr(r.data_cadastro))}
        </section>`;
    const rodape = rodapePrevia({
        abrir: `${base()}/realty/custom_transfers/view/${encodeURIComponent(r.id)}`,
        rotuloAbrir: "Abrir relatório",
        editar: linkPermitido(`${base()}/realty/custom_transfers/edit/${encodeURIComponent(r.id)}`, "repasse"),
        menu: itensMenu(r),
    }).replace("</i>Editar</a>", "</i>Reapurar</a>").replace("fa-pen mr-1", "fa-sync-alt mr-1");
    return { titulo, subtitulo: `${escapar(r.proprietario ? r.proprietario_nome : "Todos os proprietários")} · ${escapar(r.periodo_texto)}`, corpo, rodape };
}
