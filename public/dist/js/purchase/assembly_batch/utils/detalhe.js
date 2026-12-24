import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { menuAcoes, carregarLote } from "./acoes.js";
import { registros, qtd, dataBr, seloSituacao, seloAutomatico } from "./listagem.js";

/*
 * Prévia do lote na listagem (GET /lote_montagem/:codigo/resumo): situação, datas, setor/empresa, usuário,
 * responsáveis, produtos (quantidade × produzido), componentes, movimentos de estoque gerados e pedidos.
 * "Abrir lote" (duplo clique ou Enter) abre a visualização; "Editar" só em lote aberto.
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");

export async function carregarResumo(codigo) {
    let d;
    try { d = await carregarLote(codigo); } catch (r) { throw { status: r.status, mensagem: r.mensagem }; }
    registros.set(String(d.codigo), { ...(registros.get(String(d.codigo)) || {}), ...d, qtde_produzida: (d.produtos || []).reduce((t, p) => t + p.produzido, 0) });
    return d;
}

function produtoHtml(p) {
    const parcial = p.produzido > 0 && p.produzido < p.quantidade;
    return `<div class="border-bottom py-1">
        <div class="d-flex justify-content-between" style="gap:.5rem"><span>${escapar(p.produto)} - ${escapar(p.descricao)}${p.ativo === "N" ? ' <span class="badge badge-light border">inativo</span>' : ""}</span>
            <b class="text-nowrap">${qtd(p.quantidade)} ${escapar(p.unidade)}</b></div>
        <div class="small text-muted">Produzido ${qtd(p.produzido)} de ${qtd(p.quantidade)}${parcial ? ' <span class="badge badge-warning">parcial</span>' : ""}${p.criar_montagem ? ' <span class="badge badge-info">Criar Montagem</span>' : ""}${p.pedido ? ` · pedido ${escapar(p.pedido)}` : ""}</div>
        ${p.composicao.length ? `<div class="small text-muted">${p.composicao.map((c) => `${escapar(c.descricao)} (${qtd(c.quantidade)} ${escapar(c.unidade)})`).join("; ")}</div>` : '<div class="small text-warning">Sem composição</div>'}
    </div>`;
}

function desenhar(d) {
    const entradas = (d.movimentos || []).filter((m) => m.ent_sai === "E").length;
    const saidas = (d.movimentos || []).length - entradas;
    const corpo = [
        `<div class="mb-2">${seloSituacao(d.situacao)}${seloAutomatico(d)}${!Number(d.origem) ? ' <span class="badge badge-light border">automático do faturamento</span>' : ""}</div>`,
        d.automatico ? `<div class="ajuda mb-2">Gerado automaticamente (${escapar(d.automatico_origem || "rotina automática")}): pela tela ele pode ser consultado e impresso; quem altera, finaliza e estorna é a rotina que o criou.</div>` : "",
        bloco("Lote", [
            linha("Abertura", `${dataBr(d.data_abertura)} ${escapar(d.hora_abertura || "")}`),
            d.data_fechamento ? linha("Finalização", `${dataBr(d.data_fechamento)} ${escapar(d.hora_fechamento || "")}`) : "",
            linha("Setor", Number(d.origem) ? `${escapar(d.setor_nome || "")}${d.filial ? ` <span class="text-muted">· empresa ${escapar(d.filial)}</span>` : ""}` : "Sem setor"),
            linha("Usuário", escapar(d.usuario_nome || "")),
            linha("Responsáveis", escapar((d.responsaveis || []).map((r) => r.nome).join(", "))),
            d.fatur_entrada || d.fatur_saida ? linha("Faturamentos", [d.fatur_entrada ? `entrada ${d.fatur_entrada}` : "", d.fatur_saida ? `saída ${d.fatur_saida}` : ""].filter(Boolean).join(" · ")) : "",
        ].join("")),
        bloco(`Produtos (${(d.produtos || []).length})`, (d.produtos || []).map(produtoHtml).join("") || '<p class="text-muted mb-0">Sem produtos.</p>'),
        bloco("Movimentos de estoque", (d.movimentos || []).length ? `<p class="mb-0">${entradas} entrada(s) do produto montado e ${saidas} saída(s) de componentes.</p>` : `<p class="text-muted mb-0">${d.situacao === "A" ? "Gerados ao finalizar o lote." : "Nenhum movimento encontrado."}</p>`),
        bloco("Pedidos", (d.pedidos || []).map((p) => `<div><a ${linkPermitido(`${base()}/sales/details_view/${p.codigo}`, "pedido")} target="_blank" rel="noopener">Pedido ${escapar(p.codigo)}</a> <span class="text-muted">· ${escapar(p.cliente_nome)}</span></div>`).join("")),
    ].join("");
    return {
        titulo: `Lote de montagem ${escapar(d.codigo)}`,
        subtitulo: Number(d.origem) ? escapar(d.setor_nome || "") : "Sem setor (automático do faturamento)",
        corpo,
        rodape: rodapePrevia({
            abrir: `${base()}/purchase/assembly_batch/view/${encodeURIComponent(d.codigo)}`, rotuloAbrir: "Abrir lote",
            editar: d.situacao === "A" ? linkPermitido(`${base()}/purchase/assembly_batch/edit/${encodeURIComponent(d.codigo)}`, "alterar") : "",
            menu: menuAcoes({ ...d, qtde_produzida: (d.produtos || []).reduce((t, p) => t + p.produzido, 0) }),
        }),
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({ chave: "lotes_montagem", carregar: carregarResumo, desenhar });
}
