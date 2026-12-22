import { api_requisicao } from "../../helpers/api/requisicao.js";
import { escapar, base, qtd, rodapePrevia } from "../../helpers/acoes_registro.js";
import { dataHora } from "../events/listagem.js";

/*
 * Prévia do evento de custos e preços (GET /eventos_custos/:id): os valores ao lado do evento anterior do mesmo produto e
 * tabela (o rodapé da tela do desktop) e, nas compras e produções, os "Detalhes de Custo Médio".
 */

const dataBr = (iso) => (iso ? String(iso).slice(0, 10).split("-").reverse().join("/") : "");
export const decimal = (v, casas = 2) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: Math.max(casas, 2) });

export async function carregarEvento(codigo) {
    const r = await api_requisicao("GET", `/eventos_custos/${encodeURIComponent(codigo)}`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar o evento agora. Tente novamente." };
    return r.dados;
}

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span class="text-right">${valor}</span></div>` : "");

const VALORES = [["custo_medio", "Custo médio"], ["ult_custo", "Último custo"], ["comp_margem", "Comp. da margem %"], ["lbv", "LBV %"], ["margem", "Margem %"], ["preco", "Preço"], ["promocao", "Promoção"]];

function comparacao(evento, casas) {
    const antes = evento.anterior;
    const seta = (atual, anterior) => {
        if (!antes || Math.abs(atual - anterior) < 0.000001) return "";
        return atual > anterior ? ' <i class="fas fa-arrow-up small" title="Aumentou"></i>' : ' <i class="fas fa-arrow-down small" title="Diminuiu"></i>';
    };
    const linhas = VALORES.map(([campo, rotulo]) => {
        const casasDoCampo = ["custo_medio", "ult_custo", "preco", "promocao"].includes(campo) ? casas : 3;
        return `<tr><td>${rotulo}</td><td class="text-right">${antes ? decimal(antes[campo], casasDoCampo) : "—"}</td>
            <td class="text-right font-weight-bold text-nowrap">${decimal(evento[campo], casasDoCampo)}${seta(Number(evento[campo]), Number(antes && antes[campo]))}</td></tr>`;
    });
    const origemAnterior = antes
        ? `<p class="grid-subtitulo mb-0">Anterior: ${escapar(dataHora(antes.data))} · ${escapar(antes.usuario_nome)} · ${escapar(antes.origem_nome)}</p>`
        : '<p class="grid-subtitulo mb-0">Primeiro evento deste produto nesta tabela.</p>';
    return `<table class="table table-sm mb-1"><thead><tr><th></th><th class="text-right">Anterior</th><th class="text-right">Neste evento</th></tr></thead><tbody>${linhas.join("")}</tbody></table>${origemAnterior}`;
}

function detalhesDoCusto(c) {
    if (!c) return "";
    const parcelas = c.parcelas.filter((p) => p.valor).map((p) => `<div class="pd-linha"><span>${p.sinal < 0 ? "(−)" : "(+)"} ${escapar(p.rotulo)}</span>
        <span class="text-right">${decimal(p.valor)} <small class="text-muted">${decimal(p.percentual)}%</small></span></div>`).join("");
    return `
        <section class="pd-secao">
            <h3>Detalhes do custo médio</h3>
            ${linha("Empresa", c.filial ? escapar(`${c.filial} - ${c.empresa}`) : "")}
            ${linha("Transação", c.transacao ? escapar(`${c.transacao} - ${c.transacao_nome}`) : "")}
            ${linha("Data", dataBr(c.data))}
            ${linha("Quantidade", qtd(c.quantidade))}
            ${linha("Valor unitário", decimal(c.unitario))}
            ${parcelas}
            ${linha("Custo líquido", decimal(c.custo_liquido))}
            ${linha("Custo de aquisição", `<b>${decimal(c.custo_aquisicao)}</b>`)}
            ${linha("Custo médio anterior", decimal(c.custo_medio_anterior))}
            ${linha("Custo médio novo", `<b>${decimal(c.custo_medio_novo)}</b>`)}
            ${c.ipi_no_icms_st === "S" ? '<p class="grid-subtitulo mb-0">O IPI entrou no cálculo do ICMS/ST.</p>' : ""}
        </section>`;
}

export const enderecoDoProduto = (produto) => `${base()}/general/products/view/${encodeURIComponent(produto)}`;

export function desenharEvento(evento, casas) {
    const corpo = `
        <section class="pd-secao">
            <h3>Evento ${escapar(evento.codigo)}</h3>
            ${linha("Data/hora", escapar(dataHora(evento.data)))}
            ${linha("Usuário", escapar(evento.usuario_nome))}
            ${linha("Origem", escapar(evento.origem_nome))}
            ${linha("Documento", escapar(evento.documento || ""))}
            ${linha("Tabela de preços", escapar(`${evento.tabela} - ${evento.tabela_nome}`))}
            ${linha("Promoção válida até", dataBr(evento.valid_prom))}
        </section>
        <section class="pd-secao"><h3>Antes e depois</h3>${comparacao(evento, casas)}</section>
        ${detalhesDoCusto(evento.custo)}`;
    return {
        titulo: escapar(evento.produto_nome || "Produto não encontrado"),
        subtitulo: `Código ${escapar(evento.produto)}`,
        corpo,
        rodape: rodapePrevia({ abrir: enderecoDoProduto(evento.produto), rotuloAbrir: "Abrir produto" }),
    };
}
