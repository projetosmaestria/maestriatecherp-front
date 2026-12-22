import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { avisoPermissao, linkPermitido } from "../../../helpers/permissao.js";
import { documento } from "../../../helpers/buscas/cliente.js";
import { base, dataBr, escapar, moeda, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { seloSituacao, textoTotais, TIPOS, valorDc } from "./listagem.js";
import { itensMenu, lembrar } from "./acoes.js";

/*
 * Prévia do extra do Shopping (painel lateral), com GET /shp_extra/:id/resumo: cobrança, locatário atual e contato, os
 * números do lote e a nota (cadeado sem a permissão 033.01).
 */

export async function carregarResumo(codigo) {
    const r = await api_requisicao("GET", `/shp_extra/${encodeURIComponent(codigo)}/resumo`);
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
    if (!r.locatario) return '<p class="text-muted mb-0">O box não tem locação ativa nesta empresa: o extra só será cobrado quando tiver.</p>';
    const c = r.contato || {};
    const email = /@/.test(c.email || "") ? `<div class="pd-contato"><i class="fas fa-envelope fa-fw"></i><a href="mailto:${escapar(c.email)}">${escapar(c.email)}</a></div>` : "";
    return `<div class="grid-titulo">${escapar(r.locatario_nome || `Cliente ${r.locatario}`)}</div>
        <div class="grid-subtitulo mb-1">Cód. ${escapar(r.locatario)} · locação ${escapar(r.locacao)}</div>
        ${linha("CPF/CNPJ", escapar(documento(c.documento)))}
        ${linha("Cidade", escapar([c.cidade, c.estado].filter(Boolean).join(" - ")))}
        ${telefone(c.telefone, "fa-phone-alt")}${telefone(c.celular, "fa-mobile-alt")}${email}`;
}

function faturamento(r) {
    if (r.situacao === "A") return '<p class="text-muted mb-0">Ainda não está em ordem de faturamento nem em nota.</p>';
    if (r.situacao === "O") return linha("Ordem de faturamento", escapar(r.ordem));
    const nota = linha("Nota", r.nota ? `${escapar(r.nota)}${r.nota_serie ? ` · série ${escapar(r.nota_serie)}` : ""}${r.nota_cancelada === "S" ? ' <span class="badge badge-danger">Cancelada</span>' : ""}` : "Não está mais no cadastro");
    if (r.dados_nota) return `${nota}${linha("Emissão", dataBr(r.dados_nota.emissao))}${linha("Cliente", escapar(r.dados_nota.cliente_nome))}${linha("Total da nota", moeda(r.dados_nota.valor))}`;
    const aviso = r.nota ? avisoPermissao("nota") : "";
    return `${nota}${aviso ? `<div class="pd-bloqueado text-muted" role="button" data-sem-permissao="${escapar(aviso)}"><i class="fas fa-lock mr-1"></i>Dados da nota: sem permissão</div>` : ""}`;
}

function lote(r) {
    const l = r.dados_lote;
    if (!l) return "";
    return `<section class="pd-secao"><h3>Lote ${escapar(r.lote)}</h3>
        ${linha("Extras", `${l.quantidade} em ${l.boxes} ${l.boxes === 1 ? "box" : "boxes"}`)}
        ${l.fechados ? linha("Em ordem ou faturados", String(l.fechados)) : ""}
        <div class="small mt-1">${textoTotais(l.totais)}</div></section>`;
}

export function desenharResumo(r) {
    lembrar(r);
    const corpo = `
        <section class="pd-secao">
            <h3>Cobrança</h3>
            ${linha("Serviço", escapar(r.servico_nome))}
            ${linha("Valor", valorDc(r))}
            ${linha("Vencimento", dataBr(r.vencimento) || "Sem vencimento")}
            ${linha("Tipo", escapar(TIPOS[r.tipo] || r.tipo))}
            ${linha("Empresa", escapar(`${r.filial}${r.empresa_nome ? ` - ${r.empresa_nome}` : ""}`))}
            ${linha("Parcela", r.parcela ? String(r.parcela) : "")}
            ${linha("Cadastro", dataBr(r.data_cadastro))}
            ${r.observacao ? `<div class="grid-subtitulo mt-1" style="white-space:pre-line">${escapar(r.observacao)}</div>` : ""}
        </section>
        <section class="pd-secao"><h3>Locatário atual</h3>${locatario(r)}</section>
        <section class="pd-secao"><h3>Faturamento</h3>${faturamento(r)}</section>
        ${lote(r)}`;
    return {
        titulo: escapar(r.box_nome),
        subtitulo: `${seloSituacao(r)} <span class="badge badge-light border">Extra ${escapar(r.numero)}</span>${r.deb_cre === "C" ? ' <span class="badge badge-light border">Crédito</span>' : ""}`,
        corpo,
        rodape: rodapePrevia({
            abrir: `${base()}/realty/shopping_extras/view/${encodeURIComponent(r.codigo)}`,
            rotuloAbrir: "Abrir extra",
            editar: r.motivo_fechado ? "" : linkPermitido(`${base()}/realty/shopping_extras/edit/${encodeURIComponent(r.codigo)}`, "alterar"),
            menu: itensMenu(r),
        }),
    };
}
