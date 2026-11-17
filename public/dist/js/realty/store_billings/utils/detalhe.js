import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { escapar, dataBr, base, moeda, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { SITUACOES, nomeLocatario, nomeImovel, mesReferencia, podeAlterar } from "./listagem.js";
import { itensMenu, lembrar } from "./acoes.js";

/*
 * Prévia do lançamento do faturamento de loja na listagem (painel lateral, helpers/painel_detalhe.js), com os dados de
 * GET /locacao_faturloja/:id/resumo: faturamento e valor calculado (com a conta), locação (locatário, empresa,
 * vigência, mínimo e percentual atuais), repasse, imposto de renda e a ordem de aluguel em que o lançamento está.
 */

export async function carregarResumo(codigo) {
    const r = await api_requisicao("GET", `/locacao_faturloja/${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span class="text-right">${valor}</span></div>` : "");
const simNao = (v) => (v === "S" ? "Sim" : "Não");
const percentual = (v) => `${(Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
const SITUACOES_LOCACAO = {
    A: '<span class="badge badge-success">Ativa</span>',
    I: '<span class="badge badge-secondary">Inativa</span>',
    C: '<span class="badge badge-danger">Cancelada</span>',
};

function locacao(r) {
    const l = r.locacao_dados;
    const numero = `<a href="${base()}/realty/leases/view/${encodeURIComponent(r.locacao)}" class="grid-numero">${escapar(r.locacao)}</a>`;
    return `<div class="grid-titulo">${escapar(nomeLocatario(r))}</div>
        <div class="grid-subtitulo mb-1">Cód. ${escapar(r.locatario)}${r.locatario_fantasia && r.locatario_fantasia !== r.locatario_nome ? ` · ${escapar(r.locatario_fantasia)}` : ""}</div>
        ${linha("Locação", `${numero} ${l ? SITUACOES_LOCACAO[l.situacao] || "" : ""}`)}
        ${l ? linha("Vigência", [dataBr(l.vigencia_inicial), dataBr(l.vigencia_final)].filter(Boolean).join(" a ")) : ""}
        ${l ? linha("Mínimo e % hoje", `${moeda(l.valor_minimo)} · ${percentual(l.perc_fatur)}`) : ""}
        ${linha("Empresa", escapar(`${r.filial}${r.empresa_nome ? ` - ${r.empresa_nome}` : ""}`))}`;
}

function ordem(r) {
    const o = r.ordem_dados;
    if (!r.ordem) return `<p class="text-muted mb-0">${r.situacao === "C" ? "Lançamento cancelado." : "Ainda não está em nenhuma ordem de aluguel."}</p>`;
    return `${linha("Ordem de aluguel", `<span class="grid-numero">${escapar(r.ordem)}</span>${o ? ` ${SITUACOES[o.situacao] || ""}` : ""}`)}
        ${o && o.descricao ? linha("Descrição", escapar(o.descricao)) : ""}
        ${o && (o.vencimento_inicial || o.vencimento_final) ? linha("Vencimentos da ordem", [dataBr(o.vencimento_inicial), dataBr(o.vencimento_final)].filter(Boolean).join(" a ")) : ""}
        ${o && o.faturamento ? linha("Faturada em", dataBr(o.faturamento)) : ""}`;
}

function aviso(r) {
    if (r.situacao === "F") return '<div class="small text-muted mt-2"><i class="fas fa-lock mr-1"></i>Faturado: não pode ser alterado nem excluído.</div>';
    if (r.situacao === "C") return '<div class="small text-muted mt-2"><i class="fas fa-lock mr-1"></i>Cancelado: não pode ser alterado (pode ser excluído).</div>';
    if (r.situacao === "P") return `<div class="small text-muted mt-2"><i class="fas fa-lock mr-1"></i>Na ordem de faturamento prévia nº ${escapar(r.ordem)}: não pode ser alterado nem excluído.</div>`;
    if (r.ordem) return `<div class="small text-warning mt-2"><i class="fas fa-exclamation-triangle mr-1"></i>Já está na ordem de aluguel nº ${escapar(r.ordem)}.</div>`;
    return "";
}

export function desenharResumo(r) {
    lembrar(r);
    const titulo = `${escapar(nomeImovel(r))} · ${escapar(mesReferencia(r.data_refer) || dataBr(r.data_refer))}`;
    const subtitulo = `${SITUACOES[r.situacao] || ""}${r.calcular_dobrado === "S" ? ' <span class="badge badge-light border">13º dobrado</span>' : ""}`;
    const conta = `${moeda(r.valor_fatur)} × ${percentual(r.perc_fatur)} − ${moeda(r.valor_referencia)}`;
    const corpo = `
        <section class="pd-secao">
            <h3>Faturamento</h3>
            <div class="pd-indicadores">
                <div class="pd-indicador"><small>Faturamento informado</small><strong>${moeda(r.valor_fatur)}</strong><small>referência ${dataBr(r.data_refer)}</small></div>
                <div class="pd-indicador"><small>Valor calculado</small><strong>${moeda(r.valor_calculado)}</strong><small>${Number(r.valor_calculado) > 0 ? "cobrado com o aluguel" : "não passou do mínimo"}</small></div>
            </div>
            ${linha("Número", `<span class="grid-numero">${escapar(r.numero || r.codigo)}</span>`)}
            ${linha("Conta", `<span class="grid-numero">${escapar(conta)}</span>`)}
            ${linha("Valor de referência", `${moeda(r.valor_referencia)}${r.calcular_dobrado === "S" ? " (mínimo em dobro)" : ""}`)}
            ${linha("Imóvel", escapar(nomeImovel(r)))}
            ${linha("Repassar ao proprietário", simNao(r.repassar))}
            ${linha("Somar na base do IR", simNao(r.soma_base_ir))}
            ${linha("Situação do repasse", SITUACOES[r.situacao_repasse] || "—")}
            ${aviso(r)}
        </section>
        <section class="pd-secao"><h3>Locação</h3>${locacao(r)}</section>
        <section class="pd-secao"><h3>Ordem de aluguel</h3>${ordem(r)}</section>
        <section class="pd-secao">
            <h3>Datas</h3>
            ${linha("Cadastro", dataBr(r.data_cadastro) || "—")}
            ${linha("Última alteração", dataBr(r.data_alteracao) || "—")}
        </section>`;
    const rodape = rodapePrevia({
        abrir: `${base()}/realty/store_billings/view/${encodeURIComponent(r.codigo)}`,
        rotuloAbrir: "Abrir lançamento",
        editar: podeAlterar(r) ? linkPermitido(`${base()}/realty/store_billings/edit/${encodeURIComponent(r.codigo)}`, "alterar") : null,
        menu: itensMenu(r),
    });
    return { titulo, subtitulo, corpo, rodape };
}
