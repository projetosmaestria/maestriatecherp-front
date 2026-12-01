import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { escapar, dataBr, moeda, base, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";
import { selos, textoReajuste } from "./listagem.js";

/*
 * Prévia da tabela de preços na listagem (painel lateral, helpers/painel_detalhe.js), com os dados de
 * GET /tabela_preco_cadastro/:id/resumo: identificação, regras (ajustes, base e reajuste, dependentes), produtos com e
 * sem preço e em promoção, níveis, clientes e colaboradores vinculados e o último orçamento/pedido com a tabela.
 */

export async function carregarResumo(codigo) {
    const r = await api_requisicao("GET", `/tabela_preco_cadastro/${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const AJUSTES_CUSTO = { L: "Lucro bruto", P: "Preços de venda" };
const AJUSTES_DESC = { P: "Percentual", V: "Valor" };
const TIPOS_PEDIDO = { 1: "Pedido", 2: "Orçamento", 3: "Ordem de serviço" };
const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
const numero = (v, casas = 0) => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: casas });

function pedido(p) {
    if (!p) return '<p class="text-muted mb-0">Nenhum orçamento ou pedido com esta tabela nas empresas liberadas para você.</p>';
    if (p.bloqueado) return `<a href="#" class="pd-bloqueado" data-sem-permissao="${escapar(p.mensagem)}"><i class="fas fa-lock mr-1"></i>Último pedido: de outro vendedor (sem permissão)</a>`;
    return `${linha(TIPOS_PEDIDO[p.tipo] || "Documento", `nº ${escapar(p.numero)} · ${dataBr(p.data)}`)}${linha("Cliente", escapar(p.cliente))}${linha("Valor", moeda(p.total))}`;
}

const nomes = (lista, total, vazio) => (lista && lista.length
    ? `<div>${lista.map((x) => escapar(x.nome)).join(", ")}${total > lista.length ? ` <span class="text-muted">e mais ${numero(total - lista.length)}</span>` : ""}</div>`
    : `<p class="text-muted mb-0">${vazio}</p>`);

export function desenharResumo(t) {
    const titulo = `${escapar(t.descricao)} ${selos(t)}`;
    const subtitulo = `Cód. ${escapar(t.codigo)}${t.codigo_externo ? ` · Externo ${escapar(t.codigo_externo)}` : ""}${t.site === "S" ? " · Usada no site" : ""}`;
    const regras = `
        ${linha("Ajuste pelo custo", AJUSTES_CUSTO[t.ajuste_custo] || "")}
        ${linha("Desconto máximo em", AJUSTES_DESC[t.ajuste_desc] || "")}
        ${Number(t.tabela_base_id) ? linha("Tabela base", `${escapar(t.tabela_base)} · ${escapar(textoReajuste(t))}`) : ""}
        ${t.dependentes_lista && t.dependentes_lista.length ? linha("Base de", t.dependentes_lista.map((d) => escapar(d.descricao)).join(", ")) : ""}
        ${linha("Periodicidade", escapar(t.periodicidade || ""))}
        ${linha("Cadastro", dataBr(t.data_cadastro))}`;
    const niveis = t.niveis && t.niveis.length
        ? t.niveis.map((n) => linha(`Nível ${escapar(n.sigla)}${n.descricao && n.descricao !== n.sigla ? ` <small class="text-muted">${escapar(n.descricao)}</small>` : ""}`, `LBV ${numero(n.lbv, 3)}% · LBC ${numero(n.lbc, 3)}%`)).join("")
        : '<p class="text-muted mb-0">Nenhum nível com LBV padrão.</p>';
    const corpo = `
        <section class="pd-secao">
            <h3>Produtos</h3>
            <div class="pd-indicadores">
                <div class="pd-indicador"><small>Com preço</small><strong>${numero(t.produtos)}</strong><small>&nbsp;</small></div>
                <div class="pd-indicador"><small>Sem preço</small><strong>${numero(t.sem_preco)}</strong><small>&nbsp;</small></div>
                <div class="pd-indicador"><small>Em promoção</small><strong>${numero(t.promocao)}</strong><small>vigente</small></div>
            </div>
            <a href="#" class="small" data-acao-tabela-preco="precos" data-codigo="${escapar(t.codigo)}"><i class="fas fa-tags mr-1"></i>Ver os preços dos produtos</a>
        </section>
        <section class="pd-secao"><h3>Regras de cálculo</h3>${regras}</section>
        <section class="pd-secao"><h3>Níveis (LBV padrão)</h3>${niveis}</section>
        <section class="pd-secao"><h3>Clientes (${numero(t.clientes)})</h3>${nomes(t.clientes_recentes, t.clientes, "Nenhum cliente vinculado.")}</section>
        <section class="pd-secao"><h3>Colaboradores liberados (${numero(t.vendedores)})</h3>${nomes(t.vendedores_lista, t.vendedores, "Nenhum colaborador liberado: só supervisores veem esta tabela.")}</section>
        <section class="pd-secao"><h3>Último orçamento/pedido</h3>${pedido(t.ultimo_pedido)}</section>`;
    const rodape = rodapePrevia({
        abrir: `${base()}/purchase/price_tables/view/${encodeURIComponent(t.codigo)}`,
        editar: linkPermitido(`${base()}/purchase/price_tables/edit/${encodeURIComponent(t.codigo)}`, "alterar"),
        menu: itensMenu(t),
    });
    return { titulo, subtitulo, corpo, rodape };
}
