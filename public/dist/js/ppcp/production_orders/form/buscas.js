import { abrirBusca } from "../../../helpers/modal_busca.js";
import { escapar } from "./estado.js";

/*
 * Modais de busca do formulário da ordem de produção. Célula, recurso, ferramenta e setor reaproveitam os do cadastro
 * de roteiros (ppcp/routings/form/buscas.js, GET /operacoes/buscas/<tipo>); produto, responsável, etapas e pedidos
 * estão aqui. O texto gravado no campo tem o mesmo formato usado ao carregar a ordem salva (textos.*).
 */
export { buscarCelula, buscarRecurso, buscarFerramenta, buscarSetor } from "../../routings/form/buscas.js";

export const textos = {
    produto: (p) => `${p.codigo} - ${String(p.descricao || "").trim()}`,
    simples: (r) => `${r.codigo} - ${String(r.nome || "").trim()}`,
};

/** Produto a produzir ou componente (produtos ativos). */
export function buscarProduto(aoSelecionar, titulo = "Selecionar produto") {
    abrirBusca({
        titulo,
        endpoint: "/produto/cadastro",
        params: { ativo: "S" },
        placeholder: "Nome, referência, código de barras ou código (177* = código exato)",
        ordem: { campo: "descricao", ordem: "asc" },
        item: (p) => ({
            codigo: p.codigo,
            titulo: `${p.codigo} - ${String(p.descricao || "").trim()}`,
            subtitulo: [p.grupo_nome, p.marca_nome].filter(Boolean).join(" · "),
            detalhes: [{ icone: "fa-tag", texto: p.num_original ? `Ref. ${p.num_original}` : "" }, { icone: "fa-barcode", texto: p.num_fabricante }],
        }),
        aoSelecionar,
    });
}

/** Responsável pela produção (colaboradores ativos). */
export function buscarResponsavel(aoSelecionar) {
    abrirBusca({
        titulo: "Selecionar responsável pela produção",
        endpoint: "/colaborador/",
        params: { ativo: "S" },
        placeholder: "Nome, apelido ou código",
        ordem: { campo: "nome", ordem: "asc" },
        item: (c) => ({ codigo: c.codigo, titulo: c.apelido ? `${c.apelido}` : c.nome, subtitulo: `${c.nome || ""} · Cód. ${c.codigo}`, detalhes: [{ icone: "fa-envelope", texto: c.email || "" }] }),
        aoSelecionar,
    });
}

const origemRoteiro = (e) => (e.roteiro_origem === "grupo" ? `roteiro ${e.roteiro_numero} do grupo ${e.roteiro_grupo || ""}` : `roteiro ${e.roteiro_numero} do produto`);

/** Etapa de um roteiro do produto ou do grupo do produto ("Incluir etapa"). */
export function buscarEtapa(produto, aoSelecionar) {
    abrirBusca({
        titulo: "Incluir etapa na ordem",
        endpoint: "/ordens_producao/busca_etapas",
        params: { produto },
        placeholder: "Descrição, recurso ou célula da etapa",
        item: (e) => ({
            codigo: e.etapa,
            titulo: e.descricao,
            subtitulo: `Etapa ${e.sequencia} do ${origemRoteiro(e)}`,
            detalhes: [{ icone: "fa-clock", texto: `${e.tempo}${e.setup !== "00:00:00" ? ` + setup ${e.setup}` : ""}` }, { icone: "fa-cog", texto: e.recurso_nome }, { icone: "fa-th-large", texto: e.celula_nome }],
        }),
        aoSelecionar,
    });
}

const SITUACOES = { AI: "Aprovado integral", AP: "Aprovado parcial", FI: "Faturado", FP: "Faturado parcial", BM: "Baixa manual", EA: "Em andamento" };

/** Pedido de venda ou ordem de serviço com o produto (situação aceita, empresa da ordem). */
export function buscarPedido({ produto, filial, codigo }, aoSelecionar) {
    abrirBusca({
        titulo: "Incluir pedido de venda",
        endpoint: "/ordens_producao/busca_pedidos",
        params: { produto, filial, codigo },
        placeholder: "Nº do pedido, identificação ou cliente",
        item: (p) => ({
            codigo: p.pedido,
            titulo: `${String(p.tipo) === "3" ? "Ordem de serviço" : "Pedido"} ${p.numero || p.pedido}${p.numero ? ` (cód. ${p.pedido})` : ""}`,
            subtitulo: p.cliente_razao && p.cliente_razao !== p.cliente ? `${p.cliente} · ${p.cliente_razao}` : p.cliente || "",
            detalhes: [
                { icone: "fa-calendar", texto: p.data ? `Pedido em ${p.data.split("-").reverse().join("/")}` : "" },
                { icone: "fa-truck", texto: p.previsao_entrega ? `Entrega ${p.previsao_entrega.split("-").reverse().join("/")}` : "" },
                { icone: "fa-box", texto: `${p.itens.length} item(ns) do produto` },
            ],
            selo: { texto: SITUACOES[p.situacao] || p.situacao, cor: "light" },
        }),
        aoSelecionar,
    });
}

export const nomeSituacao = (s) => SITUACOES[s] || s || "";
export { escapar };
