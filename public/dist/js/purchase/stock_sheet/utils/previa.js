import { avisoPermissao, linkPermitido } from "../../../helpers/permissao.js";
import { escapar, base, qtd, moeda, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { carregarResumo, desenharResumo } from "../../../general/products/utils/detalhe.js";

/*
 * Prévia do produto na Planilha do estoque geral (helpers/painel_detalhe.js): bloco "Na planilha" com os números da
 * própria linha (estoques, pedidos, movimentos e vendas do período, valores) seguido da prévia de Produtos
 * (GET /produto/:id/resumo). Rodapé com "Abrir cadastro" e "Editar"; esta tela não tem "Mais ações".
 */

const registros = new Map();
export const lembrar = (o) => { if (o && o.produto !== undefined) registros.set(String(o.produto), o); };
export const registro = (codigo) => registros.get(String(codigo));
export const urlProduto = (codigo) => `${base()}/general/products/view/${encodeURIComponent(codigo)}`;

/** Abre o cadastro do produto (sem 009.01 mostra o aviso). */
export function abrirProduto(codigo) {
    const aviso = avisoPermissao("ver-produto");
    if (aviso) { Swal.fire({ icon: "warning", title: "Acesso Negado", html: aviso }); return; }
    location.href = urlProduto(codigo);
}

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
const bloqueado = (texto) => `<a href="#" class="pd-bloqueado" data-sem-permissao="${escapar(avisoPermissao("custos"))}"><i class="fas fa-lock mr-1"></i>${texto}: sem permissão</a>`;

function blocoPlanilha(o, { periodo, casas }) {
    const q = (v) => (v === null || v === undefined ? "—" : qtd(v, casas));
    const un = o.unidade ? ` <small class="text-muted">${escapar(o.unidade)}</small>` : "";
    const neg = (v) => (Number(v) < 0 ? " text-danger" : "");
    const semCustos = o.valor_custo_medio === null || o.valor_custo_medio === undefined;
    return `
        <section class="pd-secao">
            <h3>Na planilha</h3>
            <div class="pd-indicadores">
                <div class="pd-indicador${Number(o.estoque_atual) < 0 ? " alerta" : ""}"><small>Estoque atual</small><strong>${q(o.estoque_atual)}</strong></div>
                <div class="pd-indicador"><small>Estoque geral</small><strong>${q(o.estoque_geral)}</strong></div>
                <div class="pd-indicador${Number(o.estoque_real) < 0 ? " alerta" : ""}"><small>Estoque real</small><strong>${q(o.estoque_real)}</strong></div>
                <div class="pd-indicador"><small>Inventariado</small><strong>${q(o.estoque_inventario)}</strong></div>
            </div>
            ${linha("A receber (compras)", Number(o.a_receber) ? `<span class="grid-numero">${q(o.a_receber)}</span>${un}` : "")}
            ${linha("Em pedidos de venda", Number(o.pedidos_venda) ? `<span class="grid-numero">${q(o.pedidos_venda)}</span>${un}` : "")}
            ${linha("Estoque mínimo", Number(o.estoque_min) ? `<span class="grid-numero">${q(o.estoque_min)}</span>${un}` : "")}
            ${linha("Total pelo preço", `<span class="grid-numero">${moeda(o.valor_preco)}</span>`)}
            ${semCustos ? bloqueado("Custos") : linha("Total pelo custo médio", `<span class="grid-numero${neg(o.valor_custo_medio)}">${moeda(o.valor_custo_medio)}</span>`)}
            <small class="text-muted d-block mt-1">Quantidades em ${escapar(o.unidade || "unidade base")}, nos setores filtrados.</small>
        </section>
        <section class="pd-secao">
            <h3>No período <small class="text-muted text-lowercase">· ${escapar(periodo)}</small></h3>
            ${linha("Saldo anterior", `<span class="grid-numero${neg(o.saldo_anterior)}">${q(o.saldo_anterior)}</span>`)}
            ${linha("Entradas", `<span class="grid-numero">${q(o.entradas)}</span>`)}
            ${linha("Saídas", `<span class="grid-numero">${q(o.saidas)}</span>`)}
            ${porTipo(o, q)}
            ${linha("Quantidade vendida", `<span class="grid-numero">${q(o.venda_quantidade)}</span>`)}
            ${linha("Venda líquida", `<span class="grid-numero">${moeda(o.venda_liquida)}</span>`)}
            ${semCustos ? "" : linha("Lucro bruto", `<span class="grid-numero${neg(o.lucro_bruto)}">${moeda(o.lucro_bruto)}</span>${o.lbv_perc !== null && o.lbv_perc !== undefined ? ` <small class="text-muted">· LBV ${Number(o.lbv_perc).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%</small>` : ""}`)}
        </section>`;
}

// Movimentos do período por tipo (entradas − saídas), só os que tiveram movimento (o antigo relatório 056)
const TIPOS_MOVIMENTO = [["mov_faturamento", "Faturamento"], ["mov_acerto", "Acertos"], ["mov_producao", "Produção"],
    ["mov_requisicao", "Requisições"], ["mov_balanco", "Balanço"], ["mov_expedicao", "Expedição"],
    ["mov_transferencia", "Transferências"], ["mov_corretor", "Corretor de estoque"],
    ["mov_inventario", "Inventário (contábil)"], ["mov_outros", "Outros tipos"]];
function porTipo(o, q) {
    return TIPOS_MOVIMENTO.filter(([k]) => Number(o[k]))
        .map(([k, rotulo]) => linha(`&nbsp;&nbsp;${rotulo}`, `<span class="grid-numero${Number(o[k]) < 0 ? " text-danger" : ""}">${q(o[k])}</span>`))
        .join("");
}

/** Carregar da prévia: a linha da grid + o resumo do produto (sem acesso ao resumo, o aviso da API no lugar). */
export function carregarPrevia() {
    return async (codigo) => {
        let resumo;
        try { resumo = { dados: await carregarResumo(codigo) }; } catch (erro) { resumo = { erro: erro || {} }; }
        return { codigo, o: registro(codigo) || null, resumo };
    };
}

export function desenharPrevia({ periodo, casas }) {
    return (d) => {
        const o = d.o || { produto: d.codigo, descricao: d.resumo.dados ? d.resumo.dados.descricao : "" };
        const bloco = d.o ? blocoPlanilha(d.o, { periodo: periodo(), casas: casas() }) : "";
        const rodape = rodapePrevia({
            abrir: urlProduto(o.produto),
            editar: linkPermitido(`${base()}/general/products/edit/${encodeURIComponent(o.produto)}`, "editar-produto"),
        });
        if (d.resumo.dados) {
            const html = desenharResumo(d.resumo.dados);
            return { ...html, corpo: bloco + html.corpo, rodape };
        }
        const erro = d.resumo.erro || {};
        const mensagem = erro.mensagem ? (erro.status === 403 ? erro.mensagem : escapar(erro.mensagem)) : "Não foi possível carregar os dados do produto agora.";
        return {
            titulo: escapar(o.descricao || `Produto ${o.produto}`),
            subtitulo: `Cód. ${escapar(o.produto)}`,
            corpo: `${bloco}<div class="alert alert-warning mt-3 mb-0">${mensagem}</div>`,
            rodape,
        };
    };
}
