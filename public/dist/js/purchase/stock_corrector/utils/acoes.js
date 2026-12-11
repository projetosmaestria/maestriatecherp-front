import { itensMenu, base, janela, tabela as tabelaHtml, escapar } from "../../../helpers/acoes_registro.js";
import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { sentidoDiferenca } from "./listagem.js";

/*
 * Menu "Mais ações" de Compras > Estoque > Corretor de estoque (linha da grid, rodapé da prévia e visualização).
 * Do desktop (TFRM_ConsultaCorretorEstoque): abrir a correção e o Relatório (379.03). Da web: as diferenças apuradas,
 * o movimento gerado e os produtos escolhidos no filtro em janela, e a Movimentação de estoque do setor.
 * Não há alterar, excluir nem estornar: a correção encerrada fica como está (como no desktop).
 * Sem a permissão de um item (data-aviso-<ação> na .tela) ele aparece e o clique mostra o aviso.
 */

const qtd = (v) => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 4 });
const dataBr = (d) => (d && String(d).slice(0, 4) > "1900" ? String(d).slice(0, 10).split("-").reverse().join("/") : "");

/** HTML dos itens do menu para uma correção (linha da API: codigo, tipo, setor, produtos...). */
export function menuAcoes(r) {
    const semDiferencas = Number(r.produtos) ? null : "Esta correção não encontrou diferenças: não há produtos corrigidos nem movimento gerado.";
    return itensMenu([
        ["Correção", [
            ["ver", "fa-eye", "Abrir a correção"],
            ["diferencas", "fa-list-ol", "Diferenças apuradas", { indisponivel: semDiferencas }],
            ["movimentos", "fa-exchange-alt", "Movimento gerado", { indisponivel: semDiferencas, permissao: "movimentacao" }],
            ["produtos-filtro", "fa-filter", "Produtos escolhidos no filtro", { indisponivel: Number(r.produtos_filtro) || (Array.isArray(r.produtos_filtro) && r.produtos_filtro.length) ? null : "Esta correção não teve produtos escolhidos: valeram todos os do setor (com os filtros de grupo e marca)." }],
            ["relatorio", "fa-file-pdf", "Relatório da correção"],
        ]],
        ["Estoque", [
            ["movimentacao", "fa-boxes", "Movimentação de estoque do setor"],
        ]],
    ], { atributo: "acao-corretor", codigo: r.codigo });
}

async function detalhe(codigo) {
    const r = await api_requisicao("GET", `/corretor_estoque/${codigo}`);
    if (!r.ok) throw r;
    return r.dados;
}

/** Tabela das diferenças (prévia da Nova correção, janela e visualização). */
export function tabelaDiferencas(linhas, { tipo = "", vazio = "Nenhuma diferença." } = {}) {
    const balanco = tipo === "B";
    const cab = [["Produto"], ["Un."], ["Entradas", true], ["Saídas", true], ["Saldo do movimento", true], ["Estoque", true]];
    if (balanco) cab.push(["Contado no balanço", true]);
    cab.push(["Estoque correto", true], [tipo === "M" ? "Ajuste do saldo" : "Diferença", true]);
    return tabelaHtml(cab, linhas.map((l) => `<tr>
        <td><div class="grid-titulo">${escapar(l.produto)} - ${escapar(l.descricao || "")}</div>${l.referencia ? `<div class="grid-subtitulo">Ref. ${escapar(l.referencia)}</div>` : ""}</td>
        <td>${escapar(l.unidade || "")}</td>
        <td class="text-right">${qtd(l.entradas)}</td>
        <td class="text-right">${qtd(l.saidas)}</td>
        <td class="text-right">${qtd(l.saldo_mvto)}</td>
        <td class="text-right">${qtd(l.estoque)}</td>
        ${balanco ? `<td class="text-right">${l.estoque_balanco === null || l.estoque_balanco === undefined ? '<span class="text-muted">—</span>' : qtd(l.estoque_balanco)}</td>` : ""}
        <td class="text-right"><b>${qtd(l.estoque_correto ?? l.novo_saldo)}</b></td>
        <td class="text-right text-nowrap"><span class="${sentidoDiferenca(l, tipo).classe}">${sentidoDiferenca(l, tipo).texto}</span></td>
    </tr>`), vazio);
}

export const tabelaMovimentos = (movs) => tabelaHtml([["Item"], ["Data"], ["Produto"], ["Entrada/saída"], ["Quantidade", true]],
    movs.map((m) => `<tr><td>${escapar(m.item)}</td><td>${dataBr(m.data)}</td><td>${escapar(m.produto)} - ${escapar(m.descricao || "")}</td>
        <td>${m.ent_sai === "S" ? '<span class="badge badge-danger">Saída</span>' : '<span class="badge badge-success">Entrada</span>'}</td>
        <td class="text-right">${qtd(m.quantidade)} ${escapar(m.unidade || "")}</td></tr>`),
    "Nenhum movimento gerado: a correção só alterou o saldo do setor (ou não encontrou diferenças).");

export const tabelaProdutosFiltro = (produtos) => tabelaHtml([["Produto"], ["Referência"]],
    produtos.map((p) => `<tr><td>${escapar(p.produto)} - ${escapar(p.descricao || "")}</td><td>${escapar(p.referencia || "")}</td></tr>`),
    "Nenhum produto escolhido: valeram todos os produtos do setor (com o grupo e a marca escolhidos).");

async function emJanela(r, titulo, desenhar) {
    const $m = janela(`${titulo} · correção ${escapar(r.codigo)}`, `${escapar(r.tipo_texto || "")} · ${escapar(r.setor_nome || "")}`, "modal-xl");
    try {
        const d = await detalhe(r.codigo);
        $m.find(".modal-body").html(desenhar(d));
    } catch (e) {
        $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">${escapar((e && e.mensagem) || "Não foi possível carregar agora. Tente novamente.")}</div>`);
    }
}

function abrirMovimentacao(r) {
    try {
        const salvos = JSON.parse(sessionStorage.getItem("estoque_movimentacao_filtros") || "null") || {};
        sessionStorage.setItem("estoque_movimentacao_filtros", JSON.stringify({ ...salvos, setor: String(r.setor || ""), produto: "", produto_texto: "", visao: "movimentos", lote: "" }));
    } catch (erro) { /* armazenamento indisponível: abre a tela sem o filtro */ }
    location.href = `${base()}/purchase/stock_movement`;
}

/** Liga os cliques do menu (grid, prévia e visualização). registro(codigo) devolve a linha da API (ou a promessa dela). */
export function ligarAcoes({ registro }) {
    $(document).on("click", "[data-acao-corretor]", async function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-corretor");
        const codigo = String($(this).data("codigo"));
        const r = (await registro(codigo)) || { codigo };
        switch (acao) {
            case "ver": location.href = `${base()}/purchase/stock_corrector/view/${codigo}`; return;
            case "diferencas": return emJanela(r, "Diferenças apuradas", (d) => tabelaDiferencas(d.diferencas || [], { tipo: d.tipo }));
            case "movimentos": return emJanela(r, "Movimento gerado", (d) => tabelaMovimentos(d.movimentos || []));
            case "produtos-filtro": return emJanela(r, "Produtos escolhidos no filtro", (d) => tabelaProdutosFiltro(d.produtos_filtro || []));
            case "relatorio": window.open(`${base()}/purchase/stock_corrector/relatorio/${codigo}`, "_blank", "noopener"); return;
            case "movimentacao": return abrirMovimentacao(r);
            default:
        }
    });
}
