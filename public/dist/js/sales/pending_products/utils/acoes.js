import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar, base, qtd, janela, consultar, falhou, tabela, itensMenu as montarItens } from "../../../helpers/acoes_registro.js";

/*
 * "Mais ações" de cada linha de Produtos pendentes: abrir o pedido, abrir o cadastro do produto (009.01) e ver o
 * estoque do produto por setor (GET /produtos_pendentes/estoque/:produto, setores das empresas liberadas).
 * Sem a permissão do item (data-aviso-<ação> na .tela) o item aparece e o clique mostra o aviso.
 */

const registros = new Map();
export function lembrar(o) {
    registros.set(String(o.chave), o);
}
export const registro = (chave) => registros.get(String(chave));

export function itensMenu(o) {
    lembrar(o);
    const pedido = o.pedido ? [["abrir-pedido", "fa-file-invoice", `Abrir o pedido ${escapar(o.pedido)}`]] : [];
    return montarItens([
        ["Pedido e produto", [...pedido, ["ver-produto", "fa-box", "Abrir o cadastro do produto"]]],
        ["Estoque", [["estoque", "fa-warehouse", "Estoque do produto por setor"]]],
    ], { atributo: "acao-pendente", codigo: o.chave });
}

export const negado = (acao) => {
    const aviso = avisoPermissao(acao);
    if (!aviso) return false;
    Swal.fire({ icon: "warning", title: "Acesso Negado", html: aviso });
    return true;
};

/** Janela com o estoque do produto em cada setor liberado e o total pendente dele. */
export async function abrirEstoque(o, casas = 3) {
    const $m = janela("Estoque por setor", `${escapar(o.produto)} - ${escapar(o.descricao)}`, "modal-lg");
    try {
        const d = await consultar(`/produtos_pendentes/estoque/${encodeURIComponent(o.produto)}`);
        const un = d.unidade ? ` ${escapar(d.unidade)}` : "";
        const linhas = d.setores.map((s) => `<tr><td><div class="grid-titulo">${escapar(s.nome)}</div><div class="grid-subtitulo">${escapar(s.empresa)}${s.estoque_atual ? "" : " · fora do estoque atual"}</div></td>`
            + `<td class="text-right grid-numero${s.quantidade < 0 ? " text-danger" : ""}">${qtd(s.quantidade, casas)}${un}</td></tr>`);
        const falta = Math.max(d.pendente - d.total_estoque_atual, 0);
        $m.find(".modal-body").html(`
            <div class="tela-resumo mb-2">Estoque atual (setores marcados como estoque atual): <b>${qtd(d.total_estoque_atual, casas)}${un}</b>
                · pendente em todos os pedidos: <b>${qtd(d.pendente, casas)}${un}</b>${falta > 0 ? ` · <span class="text-danger">faltam ${qtd(falta, casas)}${un}</span>` : ""}</div>
            ${tabela([["Setor"], ["Estoque", true]], linhas, "O produto não tem estoque nos setores liberados para você.")}
            <p class="ajuda mt-2 mb-0">Quantidades na unidade base do produto. Só aparecem os setores das empresas liberadas para você.</p>`);
    } catch (r) {
        falhou($m, r);
    }
}

/** Executa a ação do menu de uma linha. */
export function executar(acao, chave, casas) {
    const o = registro(chave);
    if (!o || negado(acao)) return;
    if (acao === "abrir-pedido" && o.pedido) location.href = `${base()}/sales/details_view/${encodeURIComponent(o.pedido)}`;
    else if (acao === "ver-produto") location.href = `${base()}/general/products/view/${encodeURIComponent(o.produto)}`;
    else if (acao === "estoque") abrirEstoque(o, casas);
}
