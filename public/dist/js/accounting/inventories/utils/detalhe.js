import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, moeda, qtd, dataBr, base } from "../../../helpers/acoes_registro.js";
import { itensMenu, numeroInventario } from "./acoes.js";
import { registros, seloSituacao, textoTipoCusto, textoPeriodo, linkEditar, motivoBloqueio } from "./listagem.js";

/* Prévia do inventário na listagem (GET /contabil_inventario/:id/resumo): período, totais, o anterior e os maiores itens. */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const numero = (n) => (Number(n) || 0).toLocaleString("pt-BR");

function maiorItem(m) {
    return `
        <div class="d-flex justify-content-between border-bottom py-1" style="gap:.5rem">
            <div class="text-truncate">
                <div class="text-truncate" title="${escapar(m.descricao)}">${escapar(`${m.produto} - ${String(m.descricao || "").trim()}`)}</div>
                <div class="grid-subtitulo">${qtd(m.quantidade, 3)}${m.unidade ? " " + escapar(m.unidade) : ""} × ${moeda(m.custo_digit ?? m.custo)}</div>
            </div>
            <div class="text-nowrap font-weight-bold">${moeda(m.total)}</div>
        </div>`;
}

function desenhar(d) {
    registros.set(String(d.id), { ...(registros.get(String(d.id)) || {}), ...d });
    const maiores = Array.isArray(d.maiores) ? d.maiores : [];
    const negativos = Number(d.negativos) || 0;
    const anterior = d.anterior && (d.anterior.codigo || d.anterior.id)
        ? `Inventário ${escapar(numeroInventario(d.anterior))}${d.anterior.data_final ? ` · estoques em ${dataBr(d.anterior.data_final)}` : ""}`
        : "Nenhum (primeiro inventário da empresa)";
    return {
        titulo: `Inventário ${escapar(numeroInventario(d))}`,
        subtitulo: `${escapar(d.empresa || (d.filial ? "Empresa " + d.filial : ""))} · ${seloSituacao(d)}`,
        corpo: [
            motivoBloqueio(d) && d.situacao === "X" ? `<div class="alert alert-danger py-2 small mb-2"><i class="fas fa-exclamation-triangle mr-1"></i>${escapar(motivoBloqueio(d))}</div>` : "",
            negativos && d.situacao === "A"
                ? `<div class="alert alert-warning py-2 small mb-2"><i class="fas fa-exclamation-triangle mr-1"></i>${numero(negativos)} item(ns) com quantidade negativa: o inventário só é encerrado depois de corrigi-los.</div>` : "",
            bloco("Inventário", [
                linha("Empresa", d.filial ? escapar(`${d.filial} - ${d.empresa || ""}`) : ""),
                linha("Período", escapar(textoPeriodo(d))),
                linha("Gerado em", dataBr(d.data_cadastro)),
                linha("Custo base", escapar(textoTipoCusto(d))),
                linha("Inventário anterior", anterior),
            ].join("")),
            bloco("Totais", [
                linha("Valor do inventário", `<b>${moeda(d.valor_total)}</b>`),
                linha("Itens", numero(d.itens)),
                linha("Com quantidade negativa", negativos ? `<span class="text-danger">${numero(negativos)}</span>` : "Nenhum"),
                linha("Com quantidade zero", numero(d.zerados)),
                d.situacao === "E" ? linha("Diferenças do bloco K280", Number(d.diferencas_k280) ? numero(d.diferencas_k280) : "Não geradas") : "",
            ].join("")),
            bloco("Maiores itens em valor", maiores.length
                ? maiores.map(maiorItem).join("") + (Number(d.itens) > maiores.length ? `<p class="small text-muted mb-0 mt-1">Abra o inventário para ver os ${numero(d.itens)} itens.</p>` : "")
                : '<p class="small text-muted mb-0">Inventário sem itens.</p>'),
        ].join(""),
        rodape: rodapePrevia({
            abrir: `${base()}/accounting/inventories/view/${encodeURIComponent(d.id)}`, rotuloAbrir: "Abrir inventário",
            editar: d.situacao === "A" ? linkEditar(d) : "", menu: itensMenu(d),
        }),
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "contabil_inventario",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/contabil_inventario/${encodeURIComponent(id)}/resumo`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar,
    });
}
