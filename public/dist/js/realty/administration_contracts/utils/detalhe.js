import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { escapar, moeda, dataBr, base, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { SITUACOES, vigencia } from "./listagem.js";
import { itensMenu, lembrar } from "./acoes.js";

/*
 * Prévia do contrato de administração na listagem (painel lateral, helpers/painel_detalhe.js), com os dados de
 * GET /contrato_adm/:id/resumo: imóvel e empresa, vigência e valores, proprietários do repasse, locação atual do
 * imóvel (449.01, com cadeado sem a permissão) e o movimento (extras, ordens de repasse, títulos a pagar em aberto).
 */

export async function carregarResumo(codigo) {
    const r = await api_requisicao("GET", `/contrato_adm/${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
const bloqueado = (texto, mensagem) => `<a href="#" class="pd-bloqueado" data-sem-permissao="${escapar(mensagem || "")}"><i class="fas fa-lock mr-1"></i>${texto}</a>`;
const num = (v) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function proprietarios(r) {
    if (!r.proprietarios.length) return '<p class="text-muted mb-0">Nenhum proprietário na lista de repasse.</p>';
    return r.proprietarios.map((p) => `
        <div class="pd-linha">
            <span style="flex-shrink:1;min-width:0">${escapar(p.nome || `Fornecedor ${p.fornecedor}`)}${p.principal === "S" ? ' <span class="badge badge-primary">Principal</span>' : ""}${p.repassar === "N" ? ' <span class="badge badge-light border">Sem repasse</span>' : ""}
                <span class="grid-subtitulo d-block">Cód. ${escapar(p.fornecedor)}${p.cnpj ? ` · ${escapar(p.cnpj)}` : ""} · taxa ${num(p.taxa_adm)}%</span></span>
            <span class="grid-numero">${num(p.quota)}%</span>
        </div>`).join("");
}

function locacao(r) {
    const l = r.locacao;
    if (l.bloqueado) return bloqueado("Locação: sem permissão", l.mensagem);
    if (!l.atual) return '<p class="mb-0"><span class="badge badge-light border">Disponível</span> <span class="text-muted">imóvel sem contrato de locação ativo.</span></p>';
    const a = l.atual;
    return `
        <div class="grid-titulo">${escapar(a.locatario_nome || `Locatário ${a.locatario}`)}</div>
        ${a.locatario_fantasia ? `<div class="grid-subtitulo">${escapar(a.locatario_fantasia)}</div>` : ""}
        ${linha("Contrato de locação", `<span class="grid-numero">${escapar(a.codigo)}</span>`)}
        ${linha("Vigência", [dataBr(a.inicio), dataBr(a.fim)].filter(Boolean).join(" a "))}
        ${a.valor ? linha("Valor da locação", moeda(a.valor)) : ""}`;
}

function movimento(r) {
    const e = r.extras;
    const extras = [e.A && `${e.A} em aberto`, e.P && `${e.P} em prévia`, e.F && `${e.F} faturado${e.F === 1 ? "" : "s"}`, e.C && `${e.C} cancelado${e.C === 1 ? "" : "s"}`].filter(Boolean).join(" · ");
    return `
        <div class="pd-indicadores">
            <div class="pd-indicador"><small>Ordens de repasse</small><strong>${r.movimento.qtd.toLocaleString("pt-BR")}</strong><small>${r.movimento.ultima ? `última ${escapar(r.movimento.ultima)}` : "nenhum lançamento"}</small></div>
            <div class="pd-indicador"><small>Títulos a pagar em aberto</small><strong>${r.titulos_pendentes.qtd}</strong><small>${r.titulos_pendentes.qtd ? moeda(r.titulos_pendentes.valor) : "—"}</small></div>
        </div>
        ${linha("Lançamentos extras", extras || "nenhum")}`;
}

export function desenharResumo(r) {
    lembrar(r);
    const titulo = `Contrato ${escapar(r.codigo)} · ${escapar(r.imovel_nome || `imóvel ${r.imovel}`)}`;
    const subtitulo = `${SITUACOES[r.situacao] || ""} ${r.aluguel_garantido === "S" ? '<span class="badge badge-info">Aluguel garantido</span>' : ""} ${r.data_duplicacao ? '<span class="badge badge-light border">Renovado</span>' : ""}`;
    const corpo = `
        <section class="pd-secao">
            <h3>Contrato</h3>
            ${linha("Empresa", escapar(`${r.filial}${r.empresa_nome ? ` - ${r.empresa_nome}` : ""}`))}
            ${linha("Imóvel", escapar(`${r.imovel} - ${r.imovel_nome}`))}
            <div class="pd-linha"><span>Vigência</span><span class="text-right">${vigencia(r)}</span></div>
            ${linha("Duração", `${r.duracao} ano${r.duracao === 1 ? "" : "s"}`)}
            ${r.data_cancelamento ? linha("Cancelado em", dataBr(r.data_cancelamento)) : ""}
            ${r.data_duplicacao ? linha("Renovado (duplicado) em", dataBr(r.data_duplicacao)) : ""}
            ${linha("Anexos", r.qtd_anexos ? String(r.qtd_anexos) : "")}
        </section>
        <section class="pd-secao">
            <h3>Valores</h3>
            <div class="pd-indicadores">
                <div class="pd-indicador"><small>Aluguel</small><strong>${moeda(r.valor_aluguel)}</strong><small>na data do contrato</small></div>
                <div class="pd-indicador"><small>Taxa adm. 13º</small><strong>${num(r.perc_taxa_adm13)}%</strong><small>&nbsp;</small></div>
            </div>
        </section>
        <section class="pd-secao"><h3>Proprietários (repasse)</h3>${proprietarios(r)}</section>
        <section class="pd-secao"><h3>Locação do imóvel</h3>${locacao(r)}</section>
        <section class="pd-secao"><h3>Movimento</h3>${movimento(r)}</section>`;
    const rodape = rodapePrevia({
        abrir: `${base()}/realty/administration_contracts/view/${encodeURIComponent(r.codigo)}`,
        rotuloAbrir: "Abrir contrato",
        editar: linkPermitido(`${base()}/realty/administration_contracts/edit/${encodeURIComponent(r.codigo)}`, "alterar"),
        menu: itensMenu(r),
    });
    return { titulo, subtitulo, corpo, rodape };
}
