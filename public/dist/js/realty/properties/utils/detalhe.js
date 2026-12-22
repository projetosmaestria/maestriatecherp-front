import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { escapar, moeda, dataBr, base, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { SELOS } from "./listagem.js";
import { itensMenu } from "./acoes.js";

/*
 * Prévia do imóvel na listagem (painel lateral, helpers/painel_detalhe.js), com os dados de GET /imovel/:id/resumo:
 * identificação, proprietários, locação atual (449.01), contrato de administração (448.01), valores e último
 * reajuste (454.01). Blocos sem permissão aparecem com cadeado e o clique mostra o caminho para liberar.
 */

export async function carregarResumo(codigo) {
    const r = await api_requisicao("GET", `/imovel/${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
const bloqueado = (texto, mensagem) => `<a href="#" class="pd-bloqueado" data-sem-permissao="${escapar(mensagem || "")}"><i class="fas fa-lock mr-1"></i>${texto}</a>`;
const num = (v, casas = 2) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
const periodo = (i, f) => (i && !f ? `desde ${dataBr(i)}` : [dataBr(i), dataBr(f)].filter(Boolean).join(" a "));

function proprietarios(r) {
    if (!r.proprietarios.length) return '<p class="text-muted mb-0">Nenhum proprietário cadastrado.</p>';
    return r.proprietarios.map((p) => `
        <div class="pd-linha pd-linha-item">
            <span>${escapar(p.nome || `Fornecedor ${p.fornecedor}`)}${p.principal === "S" ? ' <span class="badge badge-primary">Principal</span>' : ""}
                <span class="grid-subtitulo d-block">Cód. ${escapar(p.fornecedor)}${p.cnpj ? ` · ${escapar(p.cnpj)}` : ""}</span></span>
            <span class="grid-numero">${num(p.quota)}%</span>
        </div>`).join("");
}

function locacao(r) {
    const l = r.locacao;
    if (l.bloqueado) return bloqueado("Locação: sem permissão", l.mensagem);
    const lista = l.atuais || (l.atual ? [l.atual] : []);
    const outras = l.outras_empresas ? `<p class="text-muted mb-0 mt-1">${l.outras_empresas} locação(ões) ativa(s) em empresa não liberada para você.</p>` : "";
    if (!lista.length && outras) return outras;
    if (!lista.length) {
        return `<p class="mb-0"><span class="badge badge-light border">Disponível</span> <span class="text-muted">sem contrato de locação ativo${l.total ? ` · ${l.total} contrato${l.total === 1 ? "" : "s"} anterior${l.total === 1 ? "" : "es"}` : ""}</span></p>`;
    }
    // Shopping: uma locação ativa por empresa
    return lista.map((a, i) => `<div class="${i ? "border-top pt-2 mt-2" : ""}">
        <div class="grid-titulo">${escapar(a.locatario_nome || `Locatário ${a.locatario}`)}</div>
        ${a.locatario_fantasia ? `<div class="grid-subtitulo">${escapar(a.locatario_fantasia)}</div>` : ""}
        ${a.shopping && a.empresa_nome ? linha("Empresa", escapar(a.empresa_nome)) : ""}
        ${linha("Contrato", a.shopping
            ? `<a href="${base()}/realty/shopping_leases/view/${encodeURIComponent(a.codigo)}" class="grid-numero">${escapar(a.codigo)}</a>`
            : `<span class="grid-numero">${escapar(a.codigo)}</span>`)}
        ${linha("Vigência", periodo(a.inicio, a.fim))}
        ${a.valor ? linha("Valor da locação", moeda(a.valor)) : ""}</div>`).join("") + outras;
}

function contrato(r) {
    const c = r.contrato_adm;
    if (c && c.bloqueado) return bloqueado("Contrato de administração: sem permissão", c.mensagem);
    if (!c) return '<p class="text-muted mb-0">Sem contrato de administração ativo.</p>';
    // O número abre o contrato (Imobiliária > Contratos de administração)
    const numero = `<a href="${base()}/realty/administration_contracts/view/${encodeURIComponent(c.codigo)}" class="grid-numero">${escapar(c.codigo)}</a>`;
    return `${linha("Contrato", numero)}${linha("Vigência", periodo(c.inicio, c.fim))}${c.taxa ? linha("Taxa de administração", `${num(c.taxa)}%`) : ""}`;
}

function valores(r) {
    const reajuste = r.reajuste.bloqueado
        ? `<div class="mt-1">${bloqueado("Reajuste: sem permissão", r.reajuste.mensagem)}</div>`
        : linha("Último reajuste", r.reajuste.data ? `${dataBr(r.reajuste.data)} · ${moeda(r.reajuste.valor)}` : "");
    return `
        <div class="pd-indicadores">
            <div class="pd-indicador"><small>Valor sugerido</small><strong>${moeda(r.valor_locacao_sugerido)}</strong><small>${r.data_alteracao_valor ? `desde ${dataBr(r.data_alteracao_valor)}` : "—"}</small></div>
            <div class="pd-indicador"><small>Área interna</small><strong>${num(r.area_interna)} m²</strong><small>frontal ${num(r.area_frontal)} m²</small></div>
        </div>
        ${reajuste}`;
}

export function desenharResumo(r) {
    const titulo = escapar(r.identificacao || "(sem identificação)");
    const selo = r.ativo === "N" ? '<span class="badge badge-secondary">Inativo</span>' : '<span class="badge badge-success">Ativo</span>';
    const subtitulo = `Cód. ${escapar(r.codigo)} · ${SELOS[r.tipo_admin] || '<span class="badge badge-light border">Sem tipo</span>'} ${selo}`;
    const corpo = `
        <section class="pd-secao">
            <h3>Identificação</h3>
            ${linha("Empresa", escapar(`${r.filial}${r.empresa_nome ? ` - ${r.empresa_nome}` : ""}`))}
            ${linha("Anexos", r.qtd_anexos ? String(r.qtd_anexos) : "")}
            ${linha("Cadastro", dataBr(r.data_cadastro))}
            ${r.observacao ? `<div class="grid-subtitulo mt-1" style="white-space:pre-line">${escapar(r.observacao)}</div>` : ""}
        </section>
        <section class="pd-secao"><h3>Proprietários</h3>${proprietarios(r)}</section>
        <section class="pd-secao"><h3>Locação</h3>${locacao(r)}</section>
        <section class="pd-secao"><h3>Contrato de administração</h3>${contrato(r)}</section>
        <section class="pd-secao"><h3>Valores</h3>${valores(r)}</section>`;
    const rodape = rodapePrevia({
        abrir: `${base()}/realty/properties/view/${encodeURIComponent(r.codigo)}`,
        editar: linkPermitido(`${base()}/realty/properties/edit/${encodeURIComponent(r.codigo)}`, "alterar"),
        menu: itensMenu(r),
    });
    return { titulo, subtitulo, corpo, rodape };
}
