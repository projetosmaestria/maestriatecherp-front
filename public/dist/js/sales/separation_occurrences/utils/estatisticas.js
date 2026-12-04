import { api_get } from "../../../helpers/api/get.js";
import { escapar, seloTipo, dataHoraBr } from "./listagem.js";

/*
 * Painel de estatísticas (GET /separacao_ocorrencia/resumo) com os mesmos filtros da grid: indicadores, ocorrências
 * por tipo e os rankings de produtos e colaboradores. Clicar num item do ranking chama aoEscolher({ produto | usuario }).
 * Visual: indicadores .kpi (telas.css) e barras de proporção de uma só cor (azul petróleo do Maestria ERP); o número
 * aparece sempre escrito ao lado da barra.
 */

const num = (v, casas = 0) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
const pct = (v) => `${num(v, Number(v) % 1 ? 2 : 0)}%`;
let ultimaChamada = 0;

function barra(valor, maximo) {
    const largura = maximo > 0 ? Math.max(2, Math.round((valor / maximo) * 100)) : 0;
    return `<span class="so-barra" aria-hidden="true"><span style="width:${largura}%"></span></span>`;
}

function desenharProdutos(lista, produtoAtual) {
    if (!lista.length) return '<li class="so-vazio">Nenhum produto com ocorrência nos filtros aplicados.</li>';
    const maximo = Math.max(...lista.map((p) => p.ocorrencias));
    return lista.map((p, i) => {
        const tipos = p.tipos.slice(0, 3).map((t) => `${t.rotulo} ${num(t.qtd)}`).join(" · ");
        const pessoas = `${num(p.colaboradores)} ${p.colaboradores === 1 ? "colaborador" : "colaboradores"}, ${num(p.pedidos)} ${p.pedidos === 1 ? "pedido" : "pedidos"}`;
        const titulo = `${p.produto} - ${p.descricao}: ${num(p.ocorrencias)} ocorrências (${num(p.percentual, 1)}% do total). ${tipos}. ${pessoas}. Última em ${dataHoraBr(p.ultima)}.`;
        return `<li><button type="button" class="so-item${String(produtoAtual) === String(p.produto) ? " ativo" : ""}" data-produto="${p.produto}" data-nome="${escapar(p.produto + " - " + p.descricao)}" title="${escapar(titulo)}">
            <span class="so-linha"><span class="so-pos">${i + 1}º</span><span class="so-nome">${escapar(p.descricao || "Produto " + p.produto)}</span><span class="so-valor">${num(p.ocorrencias)}</span></span>
            <span class="so-detalhe">Cód. ${escapar(p.produto)} · ${escapar(tipos)} · ${escapar(pessoas)}</span>
            ${barra(p.ocorrencias, maximo)}
        </button></li>`;
    }).join("");
}

function desenharColaboradores(lista, usuarioAtual) {
    if (!lista.length) return '<li class="so-vazio">Nenhuma separação nos filtros aplicados.</li>';
    const maximo = Math.max(...lista.map((c) => c.ocorrencias), 1);
    return lista.map((c, i) => {
        const nome = c.nome || c.apelido || `Colaborador ${c.usuario}`;
        const detalhe = `Taxa de erro ${pct(c.taxa_erro)} · ${num(c.leituras)} leituras aceitas em ${num(c.sessoes)} ${c.sessoes === 1 ? "separação" : "separações"}`;
        return `<li><button type="button" class="so-item${String(usuarioAtual) === String(c.usuario) ? " ativo" : ""}" data-usuario="${c.usuario}" title="${escapar(`${nome}: ${num(c.ocorrencias)} ocorrências. ${detalhe}.`)}">
            <span class="so-linha"><span class="so-pos">${i + 1}º</span><span class="so-nome">${escapar(nome)}</span><span class="so-valor">${num(c.ocorrencias)}</span></span>
            <span class="so-detalhe">${escapar(detalhe)}</span>
            ${barra(c.ocorrencias, maximo)}
        </button></li>`;
    }).join("");
}

/** Carrega e desenha o painel. filtros: os mesmos parâmetros da grid. */
export async function atualizarEstatisticas(filtros) {
    const chamada = ++ultimaChamada;
    $("#estatisticas").addClass("so-carregando");
    const params = {};
    Object.entries(filtros).forEach(([k, v]) => { if (v !== "" && v !== undefined && v !== null) params[k] = v; });
    const r = await api_get("/separacao_ocorrencia/resumo", params).catch(() => null);
    if (chamada !== ultimaChamada) return; // filtros mudaram enquanto carregava
    $("#estatisticas").removeClass("so-carregando");
    if (!r || !r.totais) {
        $("#rank_produtos, #rank_colaboradores").html('<li class="so-vazio">Não foi possível carregar as estatísticas.</li>');
        return;
    }
    const t = r.totais;
    $("#kpi_sessoes").text(num(t.sessoes));
    $("#kpi_sessoes_det").text(t.sessoes ? `${num(t.media_por_sessao, 2)} ocorrência(s) por separação` : "nenhuma no período");
    $("#kpi_leituras").text(num(t.leituras));
    $("#kpi_leituras_det").text(`${num(t.tentativas)} leituras feitas`);
    $("#kpi_ocorrencias").text(num(t.ocorrencias));
    $("#kpi_ocorrencias_det").text(r.filtros_so_ocorrencia ? "com os filtros da ocorrência" : "leituras recusadas");
    $("#kpi_taxa").text(pct(t.taxa_erro));
    $("#por_tipo").html(r.por_tipo.map((x) => `<span title="${escapar(`${num(x.percentual, 1)}% das ocorrências`)}">${seloTipo(x.tipo, `${x.rotulo}: ${num(x.qtd)}`)}</span>`).join(""));
    $("#rank_produtos").html(desenharProdutos(r.produtos, params.produto));
    $("#rank_colaboradores").html(desenharColaboradores(r.colaboradores, params.usuario));
}
