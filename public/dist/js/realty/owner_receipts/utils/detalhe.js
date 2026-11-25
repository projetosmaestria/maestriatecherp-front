import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { escapar, dataBr, base, moeda, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { seloEmissao, seloEmail } from "./listagem.js";
import { itensMenu, lembrar } from "./acoes.js";

/*
 * Prévia do recibo do proprietário na listagem (painel lateral, helpers/painel_detalhe.js), com os dados de
 * GET /recibo_proprietario/:id/resumo: proprietário com o contato (ligar, WhatsApp, e-mail, mapa), a ordem de repasse,
 * o título a pagar e a situação do recibo (emissão, usuário e envio do e-mail).
 */

export async function carregarResumo(id) {
    const r = await api_requisicao("GET", `/recibo_proprietario/${encodeURIComponent(id)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span class="text-right">${valor}</span></div>` : "");
const digitos = (t) => String(t || "").replace(/\D/g, "");

function contato(r) {
    const c = r.contato || {};
    const fone = c.celular || c.telefone;
    const acoes = [];
    if (c.telefone) acoes.push(`<a class="btn btn-sm btn-light border" href="tel:${digitos(c.telefone)}" title="Ligar"><i class="fas fa-phone-alt mr-1"></i>${escapar(c.telefone)}</a>`);
    if (c.celular) acoes.push(`<a class="btn btn-sm btn-light border" href="https://wa.me/55${digitos(c.celular)}" target="_blank" rel="noopener" title="WhatsApp"><i class="fab fa-whatsapp mr-1"></i>${escapar(c.celular)}</a>`);
    if (r.proprietario_email) acoes.push(`<a class="btn btn-sm btn-light border" href="mailto:${escapar(r.proprietario_email.split(/[;,]/)[0].trim())}" title="E-mail"><i class="fas fa-envelope mr-1"></i>E-mail</a>`);
    const endereco = [c.endereco, c.bairro, [c.cidade, c.estado].filter(Boolean).join(" - ")].filter(Boolean).join(", ");
    if (endereco) acoes.push(`<a class="btn btn-sm btn-light border" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(endereco)}" target="_blank" rel="noopener" title="Mapa"><i class="fas fa-map-marker-alt mr-1"></i>Mapa</a>`);
    return `${linha("CPF/CNPJ", escapar(r.proprietario_documento || "—"))}
        ${linha("Tipo de pessoa", escapar(r.tipo_pessoa_nome || "—"))}
        ${linha("E-mail", r.proprietario_email ? `${escapar(r.proprietario_email)}${r.email_valido ? "" : ' <span class="badge badge-light border text-danger">inválido</span>'}` : '<span class="text-danger">sem e-mail</span>')}
        ${linha("Cidade", escapar([c.cidade, c.estado].filter(Boolean).join(" - ")))}
        ${!fone && !r.proprietario_email ? '<p class="text-muted small mb-0">Sem telefone nem e-mail no cadastro.</p>' : ""}
        ${acoes.length ? `<div class="d-flex flex-wrap mt-2" style="gap:.35rem">${acoes.join("")}</div>` : ""}`;
}

export function desenharResumo(r) {
    lembrar(r);
    const o = r.ordem_info || {};
    const titulo = escapar(r.proprietario_nome);
    const corpo = `
        <section class="pd-secao"><h3>Proprietário</h3>${contato(r)}</section>
        <section class="pd-secao">
            <h3>Ordem de repasse</h3>
            ${linha("Ordem", `${escapar(r.ordem)}${r.ordem_descricao ? ` - ${escapar(r.ordem_descricao)}` : ""}`)}
            ${linha("Mês de referência", escapar(r.mes_referencia || "—"))}
            ${linha("Situação", escapar(r.ordem_situacao_nome))}
            ${linha("Faturada em", dataBr(o.data_faturamento))}
            ${linha("Empresa", escapar(`${r.filial}${r.empresa_nome ? ` - ${r.empresa_nome}` : ""}`))}
            ${linha("Taxa de administração", Number(o.taxa) ? moeda(o.taxa) : "")}
            ${linha("NFS-e da taxa", o.nfse ? "gerada" : "")}
        </section>
        <section class="pd-secao">
            <h3>Título a pagar</h3>
            ${linha("Documento", `<span class="grid-numero">${escapar(r.documento || "—")}</span> <span class="grid-subtitulo">cód. ${escapar(r.titulo)}</span>`)}
            ${linha("Valor", `<b>${moeda(r.valor)}</b>`)}
            ${linha("Vencimento", dataBr(r.vencimento) || "—")}
            ${linha("Pago", r.pago === "S" ? `sim, em ${dataBr(r.data_pagamento)}${Number(r.valor_pago) ? ` (${moeda(r.valor_pago)})` : ""}` : "não")}
        </section>
        <section class="pd-secao">
            <h3>Recibo</h3>
            <div class="pd-linha"><span>Emissão</span><span class="text-right">${seloEmissao(r)}</span></div>
            <div class="pd-linha"><span>E-mail</span><span class="text-right">${seloEmail(r)}</span></div>
            ${r.ordem_situacao !== "F" ? '<div class="small text-muted mt-2"><i class="fas fa-info-circle mr-1"></i>Ordem não faturada: o recibo sai, mas a emissão não é gravada.</div>' : ""}
        </section>`;
    const rodape = rodapePrevia({
        abrir: `${base()}/realty/transfer_orders/view/${encodeURIComponent(r.ordem_codigo || r.ordem)}`,
        rotuloAbrir: "Abrir a ordem",
        editar: null,
        menu: itensMenu(r),
    });
    // Sem a permissão da ordem (456.01) o "Abrir a ordem" mostra o aviso
    const rodapeComPermissao = rodape.replace(`href="${base()}/realty/transfer_orders/view/${encodeURIComponent(r.ordem_codigo || r.ordem)}"`,
        linkPermitido(`${base()}/realty/transfer_orders/view/${encodeURIComponent(r.ordem_codigo || r.ordem)}`, "ordem"));
    return { titulo, subtitulo: `Ordem ${escapar(r.ordem)} · ${r.data_emissao_recibo ? "recibo emitido" : "recibo não emitido"}`, corpo, rodape: rodapeComPermissao };
}
