import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { escapar, dataBr, base, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { SITUACOES, mesAno, valorDc } from "./listagem.js";
import { itensMenu, lembrar } from "./acoes.js";

/*
 * Prévia do lançamento extra na listagem (painel lateral, helpers/painel_detalhe.js), com os dados de
 * GET /contrato_adm_extra/:id/resumo: valor e situação, proprietário, imóvel e contrato de administração, ordem de
 * repasse e as contas contábeis do serviço (o painel "Contabilidade" da consulta do desktop).
 */

export async function carregarResumo(codigo) {
    const r = await api_requisicao("GET", `/contrato_adm_extra/${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span class="text-right">${valor}</span></div>` : "");

function contrato(r) {
    const c = r.contrato_dados;
    if (!c) return '<p class="text-muted mb-0">Contrato não encontrado.</p>';
    const numero = `<a href="${base()}/realty/administration_contracts/view/${encodeURIComponent(c.codigo)}" class="grid-numero">${escapar(c.codigo)}</a>`;
    return `${linha("Contrato", `${numero} ${c.ativo === "S" ? '<span class="badge badge-success">Ativo</span>' : '<span class="badge badge-secondary">Inativo</span>'}`)}
        ${linha("Vigência", [dataBr(c.inicio), dataBr(c.fim)].filter(Boolean).join(" a "))}
        ${linha("Imóvel", escapar(`${r.imovel} - ${r.imovel_nome || ""}`))}
        ${linha("Empresa", escapar(`${r.filial}${r.empresa_nome ? ` - ${r.empresa_nome}` : ""}`))}`;
}

function ordem(r) {
    const o = r.ordem_dados;
    if (!r.ordem) return `<p class="text-muted mb-0">${r.situacao === "C" ? "Lançamento cancelado." : "Ainda não está em nenhuma ordem de repasse."}</p>`;
    return `${linha("Ordem", `<span class="grid-numero">${escapar(r.ordem)}</span>`)}
        ${o ? linha("Descrição", escapar(o.descricao)) : ""}
        ${o && o.referencia ? linha("Referência da ordem", dataBr(o.referencia)) : ""}
        ${o && o.faturamento ? linha("Faturada em", dataBr(o.faturamento)) : ""}`;
}

function contabilidade(r) {
    const c = r.contabilidade;
    if (!c) return '<p class="text-muted mb-0">Serviço sem contas contábeis nos parâmetros da contabilidade da imobiliária.</p>';
    const conta = (codigo, externo, nome) => (codigo || nome ? `${escapar(nome)}<span class="grid-subtitulo d-block">${escapar(codigo)}${externo ? ` · cód. externo ${escapar(externo)}` : ""}</span>` : "—");
    return `${linha("Débito", conta(c.debito_codigo, c.debito_externo, c.debito_nome))}${linha("Crédito", conta(c.credito_codigo, c.credito_externo, c.credito_nome))}`;
}

export function desenharResumo(r) {
    lembrar(r);
    const titulo = `${escapar(r.servico_nome || `Serviço ${r.servico}`)} · ${mesAno(r.referencia)}`;
    const subtitulo = `${SITUACOES[r.situacao] || ""} ${r.deb_cre === "C" ? '<span class="badge badge-light border text-success">Crédito ao proprietário</span>' : '<span class="badge badge-light border">Débito ao proprietário</span>'}`;
    const editavel = r.situacao !== "P" && r.situacao !== "F";
    const corpo = `
        <section class="pd-secao">
            <h3>Lançamento</h3>
            <div class="pd-indicadores">
                <div class="pd-indicador"><small>Valor</small><strong>${valorDc(r)}</strong><small>${r.deb_cre === "C" ? "somado ao repasse" : "descontado do repasse"}</small></div>
                <div class="pd-indicador"><small>Referência</small><strong>${mesAno(r.referencia)}</strong><small>${dataBr(r.referencia)}</small></div>
            </div>
            ${linha("Número", `<span class="grid-numero">${escapar(r.codigo)}</span>`)}
            ${linha("Serviço", escapar(`${r.servico} - ${r.servico_nome}`))}
            ${r.observacao ? `<div class="grid-subtitulo mt-1" style="white-space:pre-line">${escapar(r.observacao)}</div>` : ""}
            ${editavel ? "" : '<div class="small text-muted mt-2"><i class="fas fa-lock mr-1"></i>Já está na ordem de repasse: não pode ser alterado nem excluído.</div>'}
        </section>
        <section class="pd-secao">
            <h3>Proprietário</h3>
            <div class="grid-titulo">${escapar(r.proprietario_nome || `Fornecedor ${r.proprietario}`)}</div>
            <div class="grid-subtitulo">Cód. ${escapar(r.proprietario)}${r.proprietario_fantasia ? ` · ${escapar(r.proprietario_fantasia)}` : ""}${r.proprietario_cnpj ? ` · ${escapar(r.proprietario_cnpj)}` : ""}</div>
        </section>
        <section class="pd-secao"><h3>Imóvel e contrato</h3>${contrato(r)}</section>
        <section class="pd-secao"><h3>Ordem de repasse</h3>${ordem(r)}</section>
        <section class="pd-secao"><h3>Contabilidade</h3>${contabilidade(r)}</section>`;
    const rodape = rodapePrevia({
        abrir: `${base()}/realty/administration_extras/view/${encodeURIComponent(r.codigo)}`,
        rotuloAbrir: "Abrir lançamento",
        editar: editavel ? linkPermitido(`${base()}/realty/administration_extras/edit/${encodeURIComponent(r.codigo)}`, "alterar") : null,
        menu: itensMenu(r),
    });
    return { titulo, subtitulo, corpo, rodape };
}
