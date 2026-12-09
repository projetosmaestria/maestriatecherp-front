import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { escapar, qtd as qtdPadrao, dataBr, base, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";

/*
 * Prévia do produto na listagem (painel lateral, helpers/painel_detalhe.js), com os dados de GET /produto/:id/resumo:
 * identificação, preços por tabela, estoque por empresa e setor (só das empresas liberadas), custos (009.11),
 * última compra, última venda e orçamentos em aberto.
 */

// Tipo do produto: posição na lista do desktop (a mesma de utils/produto_tipos.js da API)
const TIPOS = ["Consumível", "Matéria-prima", "Material de consumo", "Material de montagem", "Material para construção/reforma", "Material para escritório",
    "Patrimônio", "Produto acabado", "Produto para revenda", "Produto para locação", "Mão de obra", "Máquina/Ferramenta"];

export async function carregarResumo(codigo) {
    const r = await api_requisicao("GET", `/produto/${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

// Casas decimais da empresa do login (parâmetros da empresa), definidas a cada prévia
let casas = { quantidade: 3, unitario: 2 };
const qtd = (v) => qtdPadrao(v, casas.quantidade);
const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: Math.max(2, casas.unitario) });

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
const bloqueado = (texto, mensagem) => `<a href="#" class="pd-bloqueado" data-sem-permissao="${escapar(mensagem || "")}"><i class="fas fa-lock mr-1"></i>${texto}</a>`;

function precos(p) {
    if (!p.precos.length) return '<p class="text-muted mb-0">Sem preço nas tabelas ativas.</p>';
    return p.precos.map((x) => `
        <div class="pd-linha"><span>${escapar(x.nome)}</span><span class="grid-numero">${x.promocao !== null
            ? `<s class="text-muted mr-1">${moeda(x.preco)}</s><strong class="text-success" title="Promoção${x.validade_promocao ? ` até ${dataBr(x.validade_promocao)}` : ""}">${moeda(x.promocao)}</strong>`
            : moeda(x.preco)}</span></div>`).join("") + (p.unidade_preco ? `<div class="grid-subtitulo">Preço por ${escapar(p.unidade_preco)}</div>` : "");
}

/*
 * Unidade em que o estoque aparece: a mesma escolhida na listagem ("Estoque na unidade": saída, entrada ou base).
 * O resumo devolve o estoque na unidade base; divide pelo fator da unidade escolhida.
 */
function unidadeEstoque(p) {
    const escolha = $("#filtro_unidade").val() || "saida";
    const lista = p.unidades || [];
    const base = lista.find((u) => Math.abs((Number(u.fator_qtde) || 1) - 1) < 1e-7);
    const u = (escolha === "entrada" ? lista.find((x) => x.entrada) : escolha === "base" ? base : lista.find((x) => x.saida)) || base || lista[0];
    return { sigla: u ? u.sigla : "", fator: u ? Number(u.fator_qtde) || 1 : 1 };
}

/** Estoque atual do produto (setores marcados como "Estoque atual"); resumo antigo, sem o campo: o total. */
const estoqueAtual = (p) => (p.estoque_atual !== undefined ? Number(p.estoque_atual) || 0 : Number(p.estoque_total) || 0);

/*
 * Estoque por empresa e setor, como o painel de estoque do desktop: todos os setores que o usuário vê, com a marca
 * "Estoque atual" nos que entram na coluna da listagem; o total de todos os setores aparece quando é diferente.
 */
function estoque(p) {
    if (!p.estoque.length) return '<p class="text-muted mb-0">Sem estoque nos setores liberados para você.</p>';
    const unidade = unidadeEstoque(p);
    const naUnidade = (v) => v / unidade.fator;
    const empresas = [...new Set(p.estoque.map((e) => e.filial))];
    // A marca só aparece quando algum setor fica de fora do estoque atual
    const marca = p.estoque.some((e) => !e.estoque_atual)
        ? '<span class="badge badge-light border ml-1" title="Setor marcado como Estoque atual no cadastro de setores">Estoque atual</span>' : "";
    const porEmpresa = empresas.map((f) => {
        const setores = p.estoque.filter((e) => e.filial === f);
        const total = naUnidade(setores.reduce((s, e) => s + e.estoque, 0));
        return `<div class="mb-1"><div class="pd-linha"><span class="font-weight-bold">${escapar(setores[0].empresa)}</span><span class="grid-numero font-weight-bold${total < 0 ? " text-danger" : ""}">${qtd(total)}</span></div>
            ${setores.map((e) => `<div class="pd-linha small"><span class="pl-2">${escapar(e.setor_nome || `Setor ${e.setor}`)}${e.estoque_atual ? marca : ""}</span><span class="grid-numero${e.estoque < 0 ? " text-danger" : ""}">${qtd(naUnidade(e.estoque))}</span></div>`).join("")}</div>`;
    }).join("");
    const total = Number(p.estoque_total) || 0;
    const todos = Math.abs(total - estoqueAtual(p)) > 1e-7
        ? `<div class="pd-linha small"><span>Total de todos os setores</span><span class="grid-numero${total < 0 ? " text-danger" : ""}">${qtd(naUnidade(total))}</span></div>` : "";
    const abaixo = Number(p.estoque_min) > 0 && estoqueAtual(p) < Number(p.estoque_min);
    return `${porEmpresa}${todos}${unidade.sigla ? `<div class="grid-subtitulo">Quantidades em ${escapar(unidade.sigla)}</div>` : ""}${abaixo ? `<div class="alert alert-warning py-1 px-2 mb-0 small">Estoque atual abaixo do mínimo (${qtd(p.estoque_min)}).</div>` : ""}`;
}

function movimento(p) {
    const c = p.ultima_compra;
    const v = p.ultima_venda;
    const o = p.orcamentos_abertos;
    return `
        <div class="pd-indicadores">
            <div class="pd-indicador"><small>Última compra</small><strong>${c ? dataBr(c.data) : "—"}</strong><small>${c ? `${escapar(c.participante)}${c.unitario !== null ? ` · ${moeda(c.unitario)}${c.unidade ? "/" + escapar(c.unidade) : ""}` : ""}` : "nenhuma"}</small></div>
            <div class="pd-indicador"><small>Última venda</small><strong>${v ? dataBr(v.data) : "—"}</strong><small>${v ? `${escapar(v.participante)} · ${moeda(v.unitario)}${v.unidade ? "/" + escapar(v.unidade) : ""}` : "nenhuma"}</small></div>
            <div class="pd-indicador"><small>Em orçamentos</small><strong>${qtd(o.quantidade)}</strong><small>${o.orcamentos} em aberto</small></div>
        </div>`;
}

export function desenharResumo(p) {
    casas = p.decimais || { quantidade: 3, unitario: 2 };
    const titulo = escapar(p.descricao);
    const selo = (p.ativo === "N" ? '<span class="badge badge-secondary">Inativo</span>' : '<span class="badge badge-success">Ativo</span>')
        + (p.destacar_grid === "S" ? ' <span class="badge badge-destaque" title="Produto destacado (Mais ações &gt; Destacar)"><i class="fas fa-star mr-1" aria-hidden="true"></i>Destacado</span>' : "");
    const subtitulo = `Cód. ${escapar(p.codigo)}${p.referencia ? ` · Ref. ${escapar(p.referencia)}` : ""} · ${selo}`;
    const unidades = (p.unidades || []).map((u) => `${escapar(u.sigla)}${u.fator_qtde !== 1 ? ` (${qtd(u.fator_qtde)})` : ""}${u.entrada && u.saida ? "" : u.entrada ? " · entrada" : u.saida ? " · saída" : ""}`).join(", ");
    const custos = p.custos.bloqueado ? bloqueado("Custos: sem permissão", p.custos.mensagem)
        : `${linha("Custo médio", `<span class="grid-numero">${moeda(p.custos.custo_medio)}</span>`)}${linha("Último custo", `<span class="grid-numero">${moeda(p.custos.ultimo_custo)}</span>`)}`;

    const corpo = `
        <section class="pd-secao">
            <h3>Identificação</h3>
            ${linha("Código de barras / fabricante", `<span class="grid-numero">${escapar(p.num_fabricante || "")}</span>`)}
            ${linha("Grupo", escapar([p.grupo, p.subgrupo].filter(Boolean).join(" › ")))}
            ${linha("Marca", escapar(p.marca || ""))}
            ${linha("NCM", `<span class="grid-numero">${escapar(p.ncm || "")}</span>`)}
            ${linha("Tipo", escapar(TIPOS[p.tipo] || ""))}
            ${linha("Unidades", unidades)}
            ${linha("Cadastro", dataBr(p.data_cadastro))}
        </section>
        <section class="pd-secao"><h3>Preços</h3>${precos(p)}</section>
        <section class="pd-secao"><h3>Estoque atual <small class="text-muted">· ${qtd(estoqueAtual(p) / unidadeEstoque(p).fator)} ${escapar(unidadeEstoque(p).sigla)}</small></h3>${estoque(p)}</section>
        <section class="pd-secao"><h3>Custos</h3>${custos}</section>
        <section class="pd-secao"><h3>Movimento</h3>${movimento(p)}</section>`;

    const rodape = rodapePrevia({
        abrir: `${base()}/general/products/view/${encodeURIComponent(p.codigo)}`,
        editar: linkPermitido(`${base()}/general/products/edit/${encodeURIComponent(p.codigo)}`, "alterar"),
        menu: itensMenu(p),
    });
    return { titulo, subtitulo, corpo, rodape };
}
