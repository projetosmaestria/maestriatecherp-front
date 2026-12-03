import { avisoPermissao, linkPermitido } from "../../../helpers/permissao.js";
import { escapar, base, qtd, moeda, dataBr, rodapePrevia, itensMenu as montarItens } from "../../../helpers/acoes_registro.js";
import { carregarResumo, desenharResumo } from "../../../general/products/utils/detalhe.js";

/*
 * "Mais ações" e prévia de Produtos sem movimentação.
 *  - Mais ações (linha e rodapé da prévia): abrir o cadastro do produto (009.01), "Movimentação de estoque" (posição do
 *    produto nos setores e no período do relatório) e "Extrato do produto no período" (as movimentações dele, uma a
 *    uma), as duas em Compras > Movimentação de estoque (051.01) já filtrada pelo sessionStorage dela.
 *  - Prévia (helpers/painel_detalhe.js): bloco "No período" com os números da própria linha (estoque anterior, compras,
 *    vendas, outras saídas, giro, últimas datas e valor parado) seguido da prévia de Produtos (GET /produto/:id/resumo).
 * Sem a permissão do item (data-aviso-<ação> na .tela) o item aparece e o clique mostra o aviso.
 */

const registros = new Map();
export function lembrar(o) {
    registros.set(String(o.produto), o);
}
export const registro = (codigo) => registros.get(String(codigo));

export function itensMenu(o) {
    lembrar(o);
    return montarItens([
        ["Produto", [["ver-produto", "fa-box", "Abrir o cadastro do produto"]]],
        ["Estoque", [
            ["movimentacao", "fa-exchange-alt", "Movimentação de estoque"],
            ["extrato", "fa-list-ol", "Extrato do produto no período"],
        ]],
    ], { atributo: "acao-sem-movimento", codigo: o.produto });
}

const negado = (acao) => {
    const aviso = avisoPermissao(acao);
    if (!aviso) return false;
    Swal.fire({ icon: "warning", title: "Acesso Negado", html: aviso });
    return true;
};

const urlProduto = (codigo) => `${base()}/general/products/view/${encodeURIComponent(codigo)}`;

/**
 * Abre Compras > Movimentação de estoque filtrada pelo produto, pela empresa, pelo setor e pelo período do relatório.
 * visao: "produtos" (posição) ou "movimentos" (extrato, uma linha por movimentação).
 */
function abrirMovimentacao(o, visao, f) {
    try {
        const salvos = JSON.parse(sessionStorage.getItem("estoque_movimentacao_filtros") || "null") || {};
        sessionStorage.setItem("estoque_movimentacao_filtros", JSON.stringify({
            ...salvos, produto: String(o.produto), produto_texto: `${o.produto} - ${o.descricao || ""}`, visao,
            filial: f.filial || "", setor: f.setor || "", data_inicial: f.data_inicial || "", data_final: f.data_final || "",
            tipo: "", ent_sai: "", texto: "", situacao: "", lote: "",
        }));
    } catch (e) { /* sem sessionStorage: abre sem filtro */ }
    location.href = `${base()}/purchase/stock_movement`;
}

/** Executa a ação do menu. filtros(): empresa, setor e período atuais da tela. */
export function executar(acao, codigo, filtros) {
    const o = registro(codigo) || { produto: codigo };
    if (negado(acao)) return;
    if (acao === "ver-produto") location.href = urlProduto(o.produto);
    else if (acao === "movimentacao") abrirMovimentacao(o, "produtos", filtros());
    else if (acao === "extrato") abrirMovimentacao(o, "movimentos", filtros());
}

/* ---------------------------------------------------------------- prévia */

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");

function blocoPeriodo(o, periodo, casas) {
    const q = (v) => qtd(v, casas);
    const un = o.unidade ? ` <small class="text-muted">${escapar(o.unidade)}</small>` : "";
    const giro = Number(o.giro) || 0;
    const custos = o.valor_parado === null || o.valor_parado === undefined
        ? `<a href="#" class="pd-bloqueado" data-sem-permissao="${escapar(avisoPermissao("custos"))}"><i class="fas fa-lock mr-1"></i>Valor parado: sem permissão</a>`
        : linha('<span title="Estoque atual (positivo) × custo médio">Valor parado</span>', `<span class="grid-numero font-weight-bold">${moeda(o.valor_parado)}</span>`);
    return `
        <section class="pd-secao">
            <h3>No período <small class="text-muted text-lowercase">· ${escapar(periodo)}</small></h3>
            <div class="pd-indicadores">
                <div class="pd-indicador"><small>Estoque anterior</small><strong>${q(o.anterior)}</strong></div>
                <div class="pd-indicador"><small>Compras</small><strong>${q(o.compras)}</strong></div>
                <div class="pd-indicador"><small>Vendas</small><strong class="${Number(o.vendas) ? "" : "text-danger"}">${q(o.vendas)}</strong></div>
                <div class="pd-indicador${giro === 0 ? " alerta" : ""}"><small>% Giro</small><strong>${giro.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%</strong></div>
            </div>
            ${linha("Estoque atual", `<span class="grid-numero${Number(o.estoque) < 0 ? " text-danger" : ""}">${q(o.estoque)}</span>${un}`)}
            ${linha("Outras saídas (fora do giro)", Number(o.outras_saidas) ? `<span class="grid-numero">${q(o.outras_saidas)}</span>${un}` : "")}
            ${linha("Última compra", dataBr(o.ult_compra) || "—")}
            ${linha("Última venda", o.ult_venda ? `${dataBr(o.ult_venda)} <small class="text-muted">· há ${Number(o.dias_sem_venda).toLocaleString("pt-BR")} dias</small>` : "nunca vendeu")}
            ${custos}
            <small class="text-muted d-block mt-1">Números dos setores filtrados, na unidade base.</small>
        </section>`;
}

/**
 * Carregar da prévia: a linha da grid (já lida pela tela) + o resumo do produto. Sem acesso ao resumo (ex.: sem
 * 009.01), o bloco do período continua e o aviso da API aparece no lugar do produto.
 */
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
        const bloco = d.o ? blocoPeriodo(d.o, periodo(), casas()) : "";
        const rodape = rodapePrevia({
            abrir: urlProduto(o.produto),
            editar: linkPermitido(`${base()}/general/products/edit/${encodeURIComponent(o.produto)}`, "editar-produto"),
            menu: itensMenu(o),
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
