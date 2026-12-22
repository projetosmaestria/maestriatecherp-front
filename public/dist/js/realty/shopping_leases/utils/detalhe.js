import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { avisoPermissao, linkPermitido } from "../../../helpers/permissao.js";
import { documento } from "../../../helpers/buscas/cliente.js";
import { base, dataBr, escapar, moeda, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { nomeLocatario, SITUACOES } from "./listagem.js";
import { itensMenu, lembrar } from "./acoes.js";

/*
 * Prévia da locação do Shopping (painel lateral), com GET /shp_locacao/:id/resumo: locatário e contato, período, boxes
 * com o proprietário atual e os títulos em aberto (cadeado sem a permissão 102.01).
 */

export async function carregarResumo(codigo) {
    const r = await api_requisicao("GET", `/shp_locacao/${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span class="text-right">${valor}</span></div>` : "");

function telefone(t, icone) {
    const d = String(t || "").replace(/\D/g, "");
    if (d.length < 10 || /^0+$/.test(d.slice(2))) return "";
    const zap = d.length === 11 ? `<a class="btn btn-sm btn-outline-success py-0 ml-auto" href="https://wa.me/55${d}" target="_blank" rel="noopener" title="Conversar no WhatsApp"><i class="fab fa-whatsapp"></i></a>` : "";
    return `<div class="pd-contato"><i class="fas ${icone} fa-fw"></i><a href="tel:+55${d}">${escapar(t)}</a>${zap}</div>`;
}

function locatario(r) {
    const c = r.contato || {};
    const email = /@/.test(c.email || "") ? `<div class="pd-contato"><i class="fas fa-envelope fa-fw"></i><a href="mailto:${escapar(c.email)}">${escapar(c.email)}</a></div>` : "";
    return `<div class="grid-titulo">${escapar(nomeLocatario(r))}</div>
        <div class="grid-subtitulo mb-1">Cód. ${escapar(r.locatario)}${r.locatario_fantasia && r.locatario_fantasia !== r.locatario_nome ? ` · ${escapar(r.locatario_fantasia)}` : ""}</div>
        ${linha("CPF/CNPJ", escapar(documento(r.locatario_documento)))}
        ${linha("Cidade", escapar([c.cidade, c.estado].filter(Boolean).join(" - ")))}
        ${telefone(c.telefone, "fa-phone-alt")}${telefone(c.celular, "fa-mobile-alt")}${email}`;
}

function boxes(r) {
    if (!r.boxes.length) return '<p class="text-muted mb-0">Locação sem box.</p>';
    return r.boxes.map((b, i) => `<div class="${i ? "border-top pt-2 mt-2" : ""}">
        <div class="grid-titulo">${escapar(b.nome)}${b.excluido !== "S" && b.ativo === "N" ? ' <span class="badge badge-secondary">Inativo</span>' : ""}</div>
        <div class="grid-subtitulo">${b.proprietario_nome ? `Proprietário: ${escapar(b.proprietario_nome)}` : "Sem proprietário principal"}</div></div>`).join("");
}

function titulos(r) {
    if (!r.titulos) {
        const aviso = avisoPermissao("titulos");
        return `<div class="pd-bloqueado text-muted" ${aviso ? `role="button" data-sem-permissao="${escapar(aviso)}"` : ""}><i class="fas fa-lock mr-1"></i>Títulos em aberto: sem permissão</div>`;
    }
    if (!r.titulos.quantidade) return '<p class="text-muted mb-0">Nenhum título em aberto desta locação.</p>';
    return `<div class="pd-indicadores">
        <div class="pd-indicador"><small>Em aberto</small><strong>${moeda(r.titulos.valor)}</strong><small>${r.titulos.quantidade} título${r.titulos.quantidade === 1 ? "" : "s"}</small></div>
        <div class="pd-indicador"><small>Vencidos</small><strong class="${r.titulos.vencidos ? "text-danger" : ""}">${r.titulos.vencidos}</strong><small>de ${r.titulos.quantidade}</small></div>
    </div>`;
}

export function desenharResumo(r) {
    lembrar(r);
    const avisos = (r.avisos || []).map((a) => `<div class="small text-warning mb-1"><i class="fas fa-exclamation-triangle mr-1"></i>${escapar(a)}</div>`).join("");
    const corpo = `
        ${avisos ? `<section class="pd-secao">${avisos}</section>` : ""}
        <section class="pd-secao">
            <h3>Locação</h3>
            ${linha("Empresa", escapar(`${r.filial}${r.empresa_nome ? ` - ${r.empresa_nome}` : ""}`))}
            ${linha("Início", dataBr(r.inicio) || "Não informado")}
            ${linha("Término", dataBr(r.termino) || "Não informado")}
            ${linha("Agrupar boleto", r.agrupar_boleto === "S" ? "Sim" : "Não")}
            ${linha("Ordens de faturamento", String(r.ordens || "Nenhuma"))}
            ${r.observacao ? `<div class="grid-subtitulo mt-1" style="white-space:pre-line">${escapar(r.observacao)}</div>` : ""}
        </section>
        <section class="pd-secao"><h3>Boxes</h3>${boxes(r)}</section>
        <section class="pd-secao"><h3>Locatário</h3>${locatario(r)}</section>
        <section class="pd-secao"><h3>Financeiro</h3>${titulos(r)}</section>
        <section class="pd-secao">
            <h3>Datas</h3>
            ${linha("Cadastro", dataBr(r.data_cadastro) || "—")}
            ${linha("Última alteração", dataBr(r.data_alteracao) || "—")}
        </section>`;
    return {
        titulo: escapar(r.boxes_nomes || `Locação ${r.numero}`),
        subtitulo: `${SITUACOES[r.ativo] || ""} <span class="badge badge-light border">Locação ${escapar(r.numero)}</span>`,
        corpo,
        rodape: rodapePrevia({
            abrir: `${base()}/realty/shopping_leases/view/${encodeURIComponent(r.codigo)}`,
            rotuloAbrir: "Abrir cadastro",
            editar: linkPermitido(`${base()}/realty/shopping_leases/edit/${encodeURIComponent(r.codigo)}`, "alterar"),
            menu: itensMenu(r),
        }),
    };
}
