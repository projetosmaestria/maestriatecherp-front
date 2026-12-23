import { escapar, numero, plural } from "../utils/etapas.js";

/*
 * Importador de estruturas: revisão do que a importação vai fazer, com a resposta de POST /prod_engenharia/importar/analisar
 * (nada foi gravado ainda): problemas que impedem, avisos, permissões que faltam, produtos novos, o que será substituído
 * e a estrutura lida da planilha.
 */
const lista = (itens) => `<ul class="mb-0 pl-3">${itens.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>`;

function secao(id, titulo, resumo, corpo, aberta = false) {
    return `<div class="card">
        <div class="card-header"><a data-toggle="collapse" href="#${id}" role="button" aria-expanded="${aberta}" aria-controls="${id}"><span>${titulo} <small>${resumo}</small></span><i class="fas fa-angle-down"></i></a></div>
        <div id="${id}" class="collapse${aberta ? " show" : ""}"><div class="card-body">${corpo}</div></div>
    </div>`;
}

/** O que muda em cada produto: os atuais e os da planilha lado a lado. */
function comparacao(itens, texto, semAntes) {
    const coluna = (titulo, linhas, vazio) => `<div><div class="tn-compara-titulo">${titulo}</div>${linhas.length ? `<ul class="mb-0 pl-3">${linhas.map((l) => `<li>${texto(l)}</li>`).join("")}</ul>` : `<span class="text-muted">${vazio}</span>`}</div>`;
    return itens.map((i) => `<div class="tn-compara">
        <div class="grid-titulo">${escapar(i.descricao)} <span class="badge ${i.situacao === "substituir" ? "badge-warning" : "badge-success"}">${i.situacao === "substituir" ? "Será substituído" : "Novo"}</span></div>
        <div class="tn-compara-colunas">${coluna("Hoje", i.antes, semAntes)}${coluna("Depois da importação", i.depois, "Nenhum")}</div>
    </div>`).join("");
}

/** Códigos do produto novo com os nomes dos parâmetros (Identificação 1 e 2). */
function codigosDoNovo(n, nomes) {
    const codigos = [[nomes.identificacao_1, n.num_original], ["Código de barras", n.num_fabricante], [nomes.identificacao_2, n.outro_cod]].filter(([, v]) => v);
    return codigos.length ? codigos.map(([nome, v]) => ` · ${escapar(nome)} ${escapar(v)}`).join("") : " · sem código";
}

export function resumoDaAnalise(a) {
    const mudam = (l) => l.filter((x) => x.situacao !== "igual");
    const trocados = (l) => l.filter((x) => x.situacao === "substituir").length;
    return { novos: a.novos.length, estruturas: mudam(a.estruturas), roteiros: mudam(a.roteiros), substituidos: trocados(a.estruturas) + trocados(a.roteiros) };
}

export function desenharRevisao(container, a, avisosPlanilha) {
    const r = resumoDaAnalise(a);
    const avisos = [...avisosPlanilha, ...a.avisos];
    const existentes = a.linhas.filter((l) => !l.novo).length;
    const quantidadeSubstituidos = (l) => { const n = l.filter((x) => x.situacao === "substituir").length; return n ? `, ${plural(n, "substituído", "substituídos")}` : ""; };
    const nomes = { identificacao_1: "Referência", identificacao_2: "Outro código", peso_unidade: "", ...a.rotulos };
    const html = [];
    if (a.problemas.length) html.push(`<div class="alert alert-danger" role="alert"><strong>Corrija a planilha ou o cadastro antes de importar</strong>${lista(a.problemas)}</div>`);
    for (const p of a.permissoes) html.push(`<div class="alert alert-danger" role="alert">${p.mensagem}</div>`);
    if (avisos.length) html.push(`<div class="alert alert-warning"><strong>Confira antes de importar</strong>${lista(avisos)}</div>`);

    if (!a.problemas.length && !r.novos && !r.estruturas.length && !r.roteiros.length) {
        html.push('<div class="alert alert-info">A estrutura e os roteiros da planilha já são iguais aos do cadastro. Não há nada para importar.</div>');
    }
    const secoes = [];
    if (r.novos) {
        secoes.push(secao("rev_novos", "Produtos que serão criados", String(r.novos), `<p class="ajuda">Nascem com o primeiro grupo, subgrupo, categoria e classificação fiscal ativos e sem custo. Complete o cadastro depois.</p>
            <ul class="tn-resultados">${a.novos.map((n) => `<li class="tn-resultado"><div><div class="grid-titulo">${escapar(n.descricao)}</div><div class="grid-subtitulo">Posição ${n.code}${codigosDoNovo(n, nomes)} · ${escapar(n.unidade)}${n.peso ? ` · Peso ${numero(n.peso, 4)}${nomes.peso_unidade ? ` ${escapar(nomes.peso_unidade)}` : ""}` : ""}</div>
                <div class="grid-subtitulo">${escapar(n.tipo)}${n.nivel ? ` · Nível ${escapar(n.nivel)}` : " · sem nível"}</div></div></li>`).join("")}</ul>`, true));
    }
    if (r.estruturas.length) secoes.push(secao("rev_estruturas", "Estruturas", `${r.estruturas.length}${quantidadeSubstituidos(r.estruturas)}`, comparacao(r.estruturas, (l) => `${numero(l.quantidade, 7)}${l.unidade ? ` ${escapar(l.unidade)}` : ""} · ${escapar(l.descricao)}`, "Sem estrutura"), r.substituidos > 0));
    if (r.roteiros.length) secoes.push(secao("rev_roteiros", "Roteiros", `${r.roteiros.length}${quantidadeSubstituidos(r.roteiros)}`, comparacao(r.roteiros, (l) => `<span class="grid-numero">${escapar(l.tempo)}</span> · ${escapar(l.descricao)}`, "Sem roteiro"), r.substituidos > 0));
    if (a.linhas.length) {
        secoes.push(secao("rev_linhas", "Estrutura lida da planilha", `${plural(a.linhas.length, "linha", "linhas")}, ${plural(existentes, "produto já cadastrado", "produtos já cadastrados")}`, `<ul class="tn-arvore">${a.linhas.map((l) => `
            <li class="tn-no tn-no-insumo${l.code === "1" ? " tn-no-raiz" : ""}" style="--nivel:${l.code.split(".").length - 1}"><div class="tn-no-linha">
                <div class="tn-no-texto"><div class="grid-titulo">${escapar(l.descricao)}${l.novo ? ' <span class="badge badge-success">Novo</span>' : ""}</div>
                    <div class="grid-subtitulo"><span class="grid-numero">${l.code}</span>${l.codigo ? ` · Cód. ${escapar(l.codigo)}` : ""}${l.num_original ? ` · ${escapar(nomes.identificacao_1)} ${escapar(l.num_original)}` : ""}</div>
                    ${l.operacoes.map((o) => `<div class="grid-subtitulo">Operação: ${escapar(o.descricao)} · <span class="grid-numero">${escapar(o.tempo)}</span>${o.sem_tempo ? " (sem tempo na planilha)" : ""}</div>`).join("")}</div>
                ${l.code === "1" ? "" : `<div class="grid-numero text-nowrap">${numero(l.quantidade, 7)} ${escapar(l.unidade)}</div>`}
            </div></li>`).join("")}</ul>`, !r.novos && !r.substituidos));
    }
    container.html(`${html.join("")}<div class="secoes-recolhiveis">${secoes.join("")}</div>`);
}
