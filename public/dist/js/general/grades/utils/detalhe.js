import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { escapar, qtd, dataBr, base, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";

/*
 * Prévia da grade na listagem (painel lateral, helpers/painel_detalhe.js), com os dados de GET /grade/:id/resumo:
 * identificação e classificação, variações com o estoque atual de cada uma (até 30; estoque só das empresas
 * liberadas), preços das tabelas de consulta 1 e 2 (009.22) e composição (009.08).
 */

export async function carregarResumo(codigo) {
    const r = await api_requisicao("GET", `/grade/${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
const bloqueado = (texto, mensagem) => `<a href="#" class="pd-bloqueado" data-sem-permissao="${escapar(mensagem || "")}"><i class="fas fa-lock mr-1"></i>${texto}</a>`;
const numero = (v) => `<span class="grid-numero${Number(v) < 0 ? " text-danger" : ""}">${qtd(v)}</span>`;

function variacoes(g) {
    if (!g.variacoes.length) return '<p class="text-muted mb-0">A grade não tem variações.</p>';
    const lista = g.variacoes.map((v) => `
        <div class="pd-linha"><span>${escapar(v.valores || v.descricao)}${v.ativo === "N" ? ' <span class="badge badge-secondary">Inativa</span>' : ""}<div class="grid-subtitulo">Cód. ${escapar(v.codigo)}</div></span>${numero(v.estoque)}</div>`).join("");
    const faltam = g.total_variacoes - g.variacoes.length;
    const mais = faltam > 0 ? `<div class="grid-subtitulo mt-1">E mais ${faltam.toLocaleString("pt-BR")} variaç${faltam === 1 ? "ão" : "ões"}: veja todas em "Produtos da grade" (Mais ações).</div>` : "";
    const abaixo = Number(g.estoque_min) > 0 && g.estoque_total < Number(g.estoque_min);
    return `${lista}${mais}${abaixo ? `<div class="alert alert-warning py-1 px-2 mt-1 mb-0 small">Abaixo do estoque mínimo (${qtd(g.estoque_min)}).</div>` : ""}`;
}

function precos(g) {
    if (g.precos.bloqueado) return bloqueado("Preços: sem permissão", g.precos.mensagem);
    if (!g.precos.length) return '<p class="text-muted mb-0">Nenhuma tabela marcada como de consulta.</p>';
    return g.precos.map((p) => `
        <div class="pd-linha"><span>${escapar(p.nome)}<div class="grid-subtitulo">Tabela de consulta ${p.consulta}</div></span><span class="grid-numero">${p.preco === null ? '<span class="text-muted">sem preço</span>'
            : p.promocao !== null ? `<s class="text-muted mr-1">${moeda(p.preco)}</s><strong class="text-success" title="Promoção${p.validade_promocao ? ` até ${dataBr(p.validade_promocao)}` : ""}">${moeda(p.promocao)}</strong>`
            : moeda(p.preco)}</span></div>`).join("") + (g.indexado === "S" ? '<div class="grid-subtitulo">Grade indexada: preço multiplicado pelo índice financeiro.</div>' : "") + (g.unidade ? `<div class="grid-subtitulo">Preço por ${escapar(g.unidade)}</div>` : "");
}

function composicao(g) {
    const c = g.composicao;
    if (c.bloqueado) return bloqueado("Composição: sem permissão", c.mensagem);
    if (!c.itens.length) return `<p class="text-muted mb-0">Sem subprodutos na composição${c.servicos ? ` · ${c.servicos} serviço${c.servicos === 1 ? "" : "s"}` : ""}.</p>`;
    const itens = c.itens.map((i) => `
        <div class="pd-linha"><span>${escapar(i.descricao || `Produto ${i.produto}`)}<div class="grid-subtitulo">Item ${escapar(i.seq)} · Cód. ${escapar(i.produto)}${i.perda ? ` · perda ${qtd(i.perda, 4)}` : ""}</div></span>
        <span class="grid-numero text-nowrap">${qtd(i.quantidade, 4)} ${escapar(i.unidade || "")}</span></div>`).join("");
    const faltam = c.total - c.itens.length;
    return `${itens}${faltam > 0 ? `<div class="grid-subtitulo mt-1">E mais ${faltam} subproduto${faltam === 1 ? "" : "s"}.</div>` : ""}${c.servicos ? `<div class="grid-subtitulo mt-1">${c.servicos} serviço${c.servicos === 1 ? "" : "s"} na composição.</div>` : ""}`;
}

export function desenharResumo(g) {
    const titulo = escapar(g.descricao);
    const selo = g.ativo === "N" ? '<span class="badge badge-secondary">Inativa</span>' : '<span class="badge badge-success">Ativa</span>';
    const subtitulo = `Cód. ${escapar(g.codigo)}${g.num_original ? ` · ${escapar(g.rotulo_identificacao_1)} ${escapar(g.num_original)}` : ""} · ${selo}`;
    const inativas = g.total_variacoes - g.variacoes_ativas;

    const corpo = `
        <section class="pd-secao">
            <h3>Identificação</h3>
            ${linha(escapar(g.rotulo_identificacao_2), g.outro_cod ? `<span class="grid-numero">${escapar(g.outro_cod)}</span>` : "")}
            ${linha("Grupo", escapar([g.grupo, g.subgrupo].filter(Boolean).join(" › ")))}
            ${linha("Marca", escapar(g.marca || ""))}
            ${linha("Categoria", escapar(g.categoria || ""))}
            ${linha("Tipo", escapar(g.tipo_nome || ""))}
            ${linha("NCM", g.ncm ? `<span class="grid-numero">${escapar(g.ncm)}</span>` : '<span class="text-warning">sem NCM</span>')}
            ${linha("Unidade", escapar(g.unidade || ""))}
            ${linha("Características", escapar(g.caracteristicas || ""))}
            ${linha("Lote/série", g.lote_serie === "S" ? "Controla" : "")}
            ${linha("Cadastro", dataBr(g.data_cadastro))}
        </section>
        <section class="pd-secao">
            <h3>Variações <small class="text-muted">· ${g.total_variacoes.toLocaleString("pt-BR")}${inativas > 0 ? ` (${inativas} inativa${inativas === 1 ? "" : "s"})` : ""} · estoque ${qtd(g.estoque_total)}</small></h3>
            ${variacoes(g)}
        </section>
        <section class="pd-secao"><h3>Preços</h3>${precos(g)}</section>
        <section class="pd-secao"><h3>Composição</h3>${composicao(g)}</section>`;

    const rodape = rodapePrevia({
        abrir: `${base()}/general/grades/view/${encodeURIComponent(g.codigo)}`,
        editar: linkPermitido(`${base()}/general/grades/edit/${encodeURIComponent(g.codigo)}`, "alterar"),
        menu: itensMenu(g),
    });
    return { titulo, subtitulo, corpo, rodape };
}
