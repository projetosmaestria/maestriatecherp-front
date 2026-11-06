import { abrirBusca } from "../../../helpers/modal_busca.js";

/*
 * Modais de busca do cadastro de roteiro. Produto pela busca de produtos; grupo, setor, célula, recurso, ferramenta e
 * roteiros (para copiar as etapas) por GET /operacoes/buscas/<tipo>. O texto gravado no campo tem o mesmo formato
 * usado ao carregar o roteiro salvo (textos.* abaixo).
 */

export const textos = {
    produto: (p) => `${p.codigo} - ${String(p.descricao || "").trim()}`,
    grupo: (g) => `${g.codigo} - ${String(g.nome || "").trim()}`,
    simples: (r) => `${r.codigo} - ${String(r.nome || "").trim()}`,
};

const TIPOS_RECURSO = { M: "Máquina", O: "Operador" };

/** Produto fabricado (cabeçalho). */
export function buscarProduto(aoSelecionar) {
    abrirBusca({
        titulo: "Selecionar produto",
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

/** Grupo de produtos do roteiro de grupo (só os ativos, como todo vínculo novo). */
export function buscarGrupo({ aoSelecionar, aoLimpar, temValor }) {
    abrirBusca({
        titulo: "Selecionar grupo de produtos",
        endpoint: "/operacoes/buscas/grupos",
        placeholder: "Nome, nome reduzido ou código do grupo",
        ordem: { campo: "nome", ordem: "asc" },
        item: (g) => ({
            codigo: g.codigo, titulo: g.nome, subtitulo: g.nome_reduzido || "",
            detalhes: [
                { icone: "fa-box", texto: `${Number(g.produtos).toLocaleString("pt-BR")} produto${Number(g.produtos) === 1 ? "" : "s"} ativo${Number(g.produtos) === 1 ? "" : "s"}` },
                { icone: "fa-route", texto: Number(g.roteiros) ? `${g.roteiros} roteiro${Number(g.roteiros) === 1 ? "" : "s"} do grupo` : "" },
            ],
        }),
        aoSelecionar, aoLimpar, temValor,
    });
}

/** Setor de estoque (só os ativos). */
export function buscarSetor({ aoSelecionar, aoLimpar, temValor }) {
    abrirBusca({
        titulo: "Selecionar setor de estoque",
        endpoint: "/operacoes/buscas/setores",
        placeholder: "Nome ou código do setor",
        ordem: { campo: "nome", ordem: "asc" },
        item: (s) => ({ codigo: s.codigo, titulo: s.nome, subtitulo: `Cód. ${s.codigo}`, detalhes: [] }),
        aoSelecionar, aoLimpar, temValor,
    });
}

/** Célula de trabalho da etapa. */
export function buscarCelula({ aoSelecionar, aoLimpar, temValor }) {
    abrirBusca({
        titulo: "Selecionar célula de trabalho",
        endpoint: "/operacoes/buscas/celulas",
        placeholder: "Nome ou código da célula",
        ordem: { campo: "nome", ordem: "asc" },
        item: (c) => ({
            codigo: c.codigo, titulo: c.nome, subtitulo: `Cód. ${c.codigo}`,
            detalhes: [{ icone: "fa-cogs", texto: Number(c.maquinas) ? `${c.maquinas} máquina${Number(c.maquinas) > 1 ? "s" : ""}` : "" }],
            selo: c.tipo === "E" ? { texto: "Externa (terceirizada)", cor: "info" } : null,
        }),
        aoSelecionar, aoLimpar, temValor,
    });
}

/** Recurso (máquina ou operador) da etapa. */
export function buscarRecurso({ aoSelecionar, aoLimpar, temValor }) {
    abrirBusca({
        titulo: "Selecionar recurso",
        endpoint: "/operacoes/buscas/recursos",
        placeholder: "Nome ou código do recurso",
        ordem: { campo: "nome", ordem: "asc" },
        item: (r) => ({
            codigo: r.codigo, titulo: r.nome, subtitulo: `${TIPOS_RECURSO[r.tipo] || "Recurso"} · Cód. ${r.codigo}`,
            detalhes: [{ icone: "fa-cog", texto: r.maquina || "" }],
        }),
        aoSelecionar, aoLimpar, temValor,
    });
}

/**
 * Ferramenta OU conjunto da etapa (opcional), como no desktop: os botões no topo trocam a lista
 * (tipo=F ferramentas, tipo=C conjuntos); o registro escolhido traz tipo_item ("F" ou "C").
 */
export function buscarFerramenta({ aoSelecionar, aoLimpar, temValor, tipoAtual = "F" }) {
    abrirBusca({
        titulo: "Selecionar ferramenta ou conjunto",
        endpoint: "/operacoes/buscas/ferramentas",
        placeholder: "Nome, referência ou código",
        ordem: { campo: "nome", ordem: "asc" },
        filtros: [{
            nome: "tipo", rotulo: "Tipo", padrao: tipoAtual === "C" ? "C" : "F",
            opcoes: [{ valor: "F", texto: "Ferramentas" }, { valor: "C", texto: "Conjuntos" }],
        }],
        item: (f) => ({
            codigo: f.codigo, titulo: f.nome, subtitulo: `${f.tipo_item === "C" ? "Conjunto" : "Ferramenta"} · Cód. ${f.codigo}`,
            detalhes: [
                { icone: "fa-tag", texto: f.referencia ? `Ref. ${f.referencia}` : "" },
                { icone: "fa-hourglass-half", texto: Number(f.vida_util) ? `Vida útil ${Number(f.vida_util).toLocaleString("pt-BR")} ${String(f.tipo_vida || "").toLowerCase()}` : "" },
                { icone: "fa-boxes", texto: f.tipo_item === "C" && Number(f.itens) ? `${f.itens} ite${Number(f.itens) > 1 ? "ns" : "m"}` : "" },
            ],
        }),
        aoSelecionar, aoLimpar, temValor,
    });
}

/** Roteiro de origem para copiar as etapas. */
export function buscarRoteiro(aoSelecionar) {
    abrirBusca({
        titulo: "Copiar etapas de outro roteiro",
        endpoint: "/operacoes/buscas/roteiros",
        placeholder: "Produto, grupo, referência ou código do produto",
        ordem: { campo: "produto", ordem: "asc" },
        item: (r) => ({
            codigo: r.codigo,
            titulo: r.tipo === "G" ? `Grupo ${r.grupo || ""}` : r.produto || `Produto ${r.produto_id}`,
            subtitulo: r.tipo === "G" ? `Roteiro ${r.roteiro} do grupo de produtos` : `Roteiro ${r.roteiro} · Cód. produto ${r.produto_id}${r.referencia ? ` · Ref. ${r.referencia}` : ""}`,
            detalhes: [{ icone: "fa-list-ol", texto: `${r.etapas} etapa${Number(r.etapas) === 1 ? "" : "s"}` }, { icone: "fa-warehouse", texto: r.setor || "" }],
        }),
        aoSelecionar,
    });
}
