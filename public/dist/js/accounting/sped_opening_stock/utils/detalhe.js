import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { escapar, moeda, qtd, dataBr } from "../../../helpers/acoes_registro.js";
import { API, itensMenu, seloSituacao } from "./acoes.js";
import { registros } from "./listagem.js";

/* Prévia do item do estoque de abertura (GET /contabil_sped_estoque_abertura/:id): os valores e as notas de compra usadas. */

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
const secao = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const taxa = (v) => `${Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 4 })}%`;

const compra = (c) => `
    <div class="border rounded p-2 mb-2">
        <div class="d-flex justify-content-between" style="gap:.5rem"><b>Nota ${escapar(c.numero)}</b><span>${dataBr(c.data)}</span></div>
        <div class="grid-subtitulo">${escapar(c.fornecedor_nome || "Fornecedor não encontrado")}</div>
        <div class="grid-subtitulo">CFOP ${escapar(c.cfop)} · ${c.cst_xml ? `CST ${escapar(c.cst_xml)} no XML` : c.cst_entrada ? `CST ${escapar(c.cst_entrada)} na entrada, sem XML` : "sem CST"} · empresa ${escapar(c.filial)}</div>
        <div class="d-flex justify-content-between mt-1" style="gap:.5rem"><span>${qtd(c.quantidade)} un.</span><span class="grid-numero">${moeda(c.valor)}</span></div>
        <div class="small ${c.motivo ? "text-danger" : "text-success"}">${c.motivo ? escapar(c.motivo_nome) : "Com direito"}</div>
    </div>`;

function desenhar(d) {
    registros.set(String(d.codigo), d);
    const compras = d.compras || [];
    return {
        titulo: escapar(d.produto_nome), subtitulo: `Cód. ${escapar(d.produto)} · ${escapar(d.empresa)}`,
        corpo: [
            `<div class="mb-2">${seloSituacao(d)}${d.origem_compra === "IMPORTACAO" ? ' <span class="badge badge-light border">Importado</span>' : ""}</div>`,
            secao("Crédito", [linha("Descrição do estoque", escapar(d.descricao_nome)), linha("Base", `<b>${moeda(d.valor_base)}</b>`), linha(`PIS (${taxa(d.aliquota_pis)})`, moeda(d.valor_pis)), linha(`COFINS (${taxa(d.aliquota_cofins)})`, moeda(d.valor_cofins)), linha("Total em 12 meses", `<b>${moeda(d.credito)}</b>`)].join("")),
            secao("Estoque em 31/12/2026", [linha("Quantidade", qtd(d.quantidade)), linha("Custo do inventário", moeda(d.custo)), linha("Matéria-prima e embalagem", d.custo_insumos === null ? "" : `${moeda(d.custo_insumos)} por unidade`), linha("Valor no inventário", moeda(d.valor_inventario)),
                d.valor_estoque !== d.valor_inventario ? linha("Valor considerado", moeda(d.valor_estoque)) : "", linha("Sem direito", d.valor_sem_direito ? moeda(d.valor_sem_direito) : ""), linha("Motivo", escapar(d.motivo_nome)), linha("Devolvido em 2027", d.valor_devolvido ? moeda(d.valor_devolvido) : "")].join("")),
            secao("Produto", [linha("NCM", escapar(d.ncm)), linha("Tipo", escapar(d.tipo_nome))].join("")),
            secao(compras.length > 1 ? `Notas de compra (${compras.length})` : "Nota de compra", compras.length ? compras.map(compra).join("") : '<p class="text-muted mb-0">Nenhuma compra cobre este estoque.</p>'),
            secao("Conferência", [linha("Conferido por", d.conferido_por ? `${escapar(d.conferido_por)} em ${dataBr(d.conferido_em)}` : ""), linha("Observação", escapar(d.observacao || ""))].join("")),
        ].join(""),
        rodape: `<button type="button" class="btn btn-primary" data-acao-estoque-abertura="conferir" data-codigo="${escapar(d.codigo)}"${d.estoque_fechado ? ' disabled title="O estoque de abertura está fechado"' : ""}><i class="fas fa-check mr-1"></i>Conferir</button>
            <div class="btn-group dropup w-100"><button type="button" class="btn btn-light border dropdown-toggle w-100" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i>Mais ações</button>
            <div class="dropdown-menu w-100 menu-acoes-registro">${itensMenu(d, d.estoque_fechado)}</div></div>`,
    };
}

export const criarPrevia = () => criarPainelDetalhe({
    chave: "contabil_sped_estoque_abertura",
    carregar: async (codigo) => {
        const r = await api_requisicao("GET", `${API}/${encodeURIComponent(codigo)}`, null, { silencioso: true });
        if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
        return r.dados;
    },
    desenhar,
});
