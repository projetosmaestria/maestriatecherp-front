import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";

/*
 * Listagem do Plano financeiro em duas formas (utils/datatable.js segue como modal de outras telas):
 *  - lista: pai seguido dos filhos, com recuo pelo nível, com as colunas escolhidas pelo usuário e a caixa de seleção;
 *  - árvore: cada plano abre os filhos em cascata.
 * A ordem é sempre a da hierarquia (sem ordenação por coluna).
 * A hierarquia vem do código contábil (01.01.001 fica abaixo de 01.01): a coluna SUPERIOR guarda o nível, não o pai.
 */

const TIPOS = { T: "Titular", O: "Operacional" };
const TIPOS_CONTA = { A: "Ativo", P: "Passivo", R: "Resultado" };
const RECEITA_DESPESA = { R: "Receita", D: "Despesa" };

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function semAcento(texto) {
    return String(texto ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

// Destaca o termo buscado no texto já escapado
function destacar(texto, termo) {
    const html = escapar(texto);
    if (!termo) return html;
    const alvo = semAcento(texto);
    const i = alvo.indexOf(semAcento(termo));
    if (i < 0) return html;
    return escapar(texto.slice(0, i)) + "<mark>" + escapar(texto.slice(i, i + termo.length)) + "</mark>" + escapar(texto.slice(i + termo.length));
}

function codigoPai(cod) {
    const partes = String(cod).split(".");
    return partes.length > 1 ? partes.slice(0, -1).join(".") : "";
}

// 01.02 antes de 01.10: compara segmento a segmento como número
function compararCodigos(a, b) {
    const pa = String(a).split(".");
    const pb = String(b).split(".");
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
        if (pa[i] === undefined) return -1;
        if (pb[i] === undefined) return 1;
        const diff = (parseInt(pa[i], 10) || 0) - (parseInt(pb[i], 10) || 0);
        if (diff) return diff;
    }
    return 0;
}

/** Organiza os planos em hierarquia: ordem pai -> filho, nível e filhos de cada código. */
function montarHierarquia(planos) {
    const lista = planos
        .map((p) => ({ ...p, cod_contabil: String(p.cod_contabil || "").trim(), nome: String(p.nome || "").trim() }))
        .sort((a, b) => compararCodigos(a.cod_contabil, b.cod_contabil));
    const porCodigo = new Map(lista.map((p) => [p.cod_contabil, p]));
    const filhos = new Map();
    const raizes = [];

    for (const p of lista) {
        p.nivel = p.cod_contabil.split(".").length;
        // Pai = código existente mais próximo (se faltar um nível intermediário, sobe até achar)
        let pai = codigoPai(p.cod_contabil);
        while (pai && !porCodigo.has(pai)) pai = codigoPai(pai);
        p.pai = pai;
        if (pai) {
            if (!filhos.has(pai)) filhos.set(pai, []);
            filhos.get(pai).push(p);
        } else {
            raizes.push(p);
        }
    }
    return { lista, porCodigo, filhos, raizes };
}

/**
 * Planos que atendem aos filtros e o conjunto a exibir na árvore (resultados + superiores para situá-los).
 * avancados: IDs que atendem ao filtro avançado (null = sem filtro avançado).
 */
function aplicarFiltros(hierarquia, filtros, avancados = null) {
    const termo = semAcento(filtros.texto);
    const atende = (p) =>
        (!filtros.tipo || p.tipo === filtros.tipo) &&
        (!filtros.tipo_conta || p.tipo_conta === filtros.tipo_conta) &&
        (!filtros.ativo || (p.ativo || "S") === filtros.ativo) &&
        (!avancados || avancados.has(String(p.codigo))) &&
        (!termo || p.cod_contabil.startsWith(filtros.texto.trim()) || semAcento(p.nome).includes(termo) || String(p.codigo) === filtros.texto.trim());

    const resultados = new Set(hierarquia.lista.filter(atende).map((p) => p.cod_contabil));
    const visiveis = new Set(resultados);
    for (const cod of resultados) {
        let pai = hierarquia.porCodigo.get(cod).pai;
        while (pai && !visiveis.has(pai)) {
            visiveis.add(pai);
            pai = hierarquia.porCodigo.get(pai).pai;
        }
    }
    return { resultados, visiveis };
}

function selos(p) {
    const itens = [];
    if (p.tipo === "T") itens.push('<span class="badge badge-light border">Titular</span>');
    if ((p.ativo || "S") === "N") itens.push('<span class="badge badge-secondary">Inativo</span>');
    return itens.join(" ");
}

function detalhes(p) {
    return [TIPOS[p.tipo] || p.tipo, TIPOS_CONTA[p.tipo_conta] || p.tipo_conta, RECEITA_DESPESA[p.receita_despesa]].filter(Boolean).join(" · ");
}

// Ver, Editar e "Novo plano abaixo"; sem a permissão o clique mostra o aviso
function botoesAcao(p) {
    const base = window.base_url || "";
    const subplano = `<a ${linkPermitido(`${base}/financial/financial_plan/create?pai=${encodeURIComponent(p.cod_contabil)}`, "novo")} class="btn btn-sm btn-light border" title="Novo plano abaixo de ${escapar(p.cod_contabil)}"><i class="fas fa-plus"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${base}/financial/financial_plan/view/${p.codigo}" class="btn btn-sm btn-light border">Ver</a>
            <a ${linkPermitido(`${base}/financial/financial_plan/edit/${p.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>
            ${subplano}
        </div>`;
}

// ---------- Lista ----------

function celulaCodigo(p, termo) {
    return `<span class="grid-numero">${destacar(p.cod_contabil, termo && p.cod_contabil.startsWith(termo) ? termo : "")}</span>`;
}

function celulaPlano(p, hierarquia, filtrados, termo) {
    const recuo = (p.nivel - 1) * 1.25;
    const pai = p.pai ? hierarquia.porCodigo.get(p.pai) : null;
    // Com filtro, a linha pode aparecer sem o superior: o caminho mostra onde ela fica
    const caminho = pai && !filtrados.resultados.has(pai.cod_contabil) ? `<div class="plano-caminho">em ${escapar(pai.cod_contabil)} · ${escapar(pai.nome)}</div>` : "";
    const qtdFilhos = (hierarquia.filhos.get(p.cod_contabil) || []).length;
    return `<div class="plano-celula ${p.tipo === "T" ? "titular" : ""}" style="--recuo:${recuo}rem">
            <div class="grid-titulo">${destacar(p.nome, termo)} ${selos(p)}</div>
            <div class="grid-subtitulo">${escapar(TIPOS[p.tipo] || p.tipo)}${qtdFilhos ? ` · ${qtdFilhos} ${qtdFilhos === 1 ? "subplano" : "subplanos"}` : ""}</div>
            ${caminho}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    natureza: (p) => escapar([TIPOS_CONTA[p.tipo_conta] || p.tipo_conta, RECEITA_DESPESA[p.receita_despesa]].filter(Boolean).join(" · ")),
    situacao: (p) => ((p.ativo || "S") === "N" ? '<span class="badge badge-secondary">Inativo</span>' : '<span class="badge badge-success">Ativo</span>'),
    tipo_plano: (p) => escapar(TIPOS[p.tipo] || p.tipo),
    receita_despesa: (p) => (RECEITA_DESPESA[p.receita_despesa] ? escapar(RECEITA_DESPESA[p.receita_despesa]) : '<span class="grid-subtitulo">—</span>'),
    plano_contas: (p) => (p.plano_contas === "A" ? "Alternativo" : "Padrão"),
};
// O plano é a principal (última a ir para o "+"); as demais seguem a ordem escolhida
const PRIORIDADE = { plano: 1, cod_contabil: 4 };
const DIREITA = new Set(["moeda", "quantidade", "numero"]);

/** Cria a lista com as colunas escolhidas (metadados de GET /grid_preferencia/planos_financeiros, na ordem). */
function criarLista(seletor, colunas) {
    $(seletor).html(`
        <table id="datatable-plano-lista" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    ${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`);

    const ultima = colunas.length + 1;
    // Sem ordenação por coluna: a ordem é sempre a da hierarquia (pai seguido dos filhos).
    // Caixa de seleção sempre visível (padrão de telas); sem a permissão o botão Remover mostra o aviso.
    const tabela = $("#datatable-plano-lista").DataTable({
        responsive: true,
        autoWidth: false,
        ordering: false,
        searching: false,
        pageLength: 50,
        lengthMenu: [[25, 50, 100, -1], [25, 50, 100, "Todos"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, checkboxes: { selectRow: true }, responsivePriority: 3, className: "dt-checkboxes-cell" },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["data", "codigo_plano"].includes(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: ultima, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        data: [],
    });
    // As linhas entram depois da criação da grid: recalcula as colunas que cabem (no celular esconde as demais)
    let ajustando = false;
    tabela.on("draw", () => {
        if (ajustando) return;
        ajustando = true;
        tabela.columns.adjust().responsive.recalc();
        ajustando = false;
    });
    return tabela;
}

function desenharCelula(c, p, hierarquia, filtrados, termo) {
    if (c.coluna === "cod_contabil") return celulaCodigo(p, termo);
    if (c.coluna === "plano") return celulaPlano(p, hierarquia, filtrados, termo);
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](p);
    return formatarValor(c, p[c.dado]);
}

/** Preenche a lista (a seleção é desfeita: nunca fica marcado um plano que saiu da tela pelo filtro). */
function preencherLista(tabela, hierarquia, filtrados, termo, colunas) {
    const linhas = hierarquia.lista
        .filter((p) => filtrados.resultados.has(p.cod_contabil))
        .map((p) => [String(p.codigo), ...colunas.map((c) => desenharCelula(c, p, hierarquia, filtrados, termo)), botoesAcao(p)]);
    if (tabela.column(0).checkboxes) tabela.column(0).checkboxes.deselectAll();
    tabela.clear().rows.add(linhas).draw();
}

// ---------- Árvore ----------

function htmlNo(p, hierarquia, filtrados, abertos, termo) {
    const filhos = (hierarquia.filhos.get(p.cod_contabil) || []).filter((f) => filtrados.visiveis.has(f.cod_contabil));
    const qtdTotal = (hierarquia.filhos.get(p.cod_contabil) || []).length;
    const classes = ["plano-no"];
    if (p.tipo === "T") classes.push("titular");
    if (!filtrados.resultados.has(p.cod_contabil)) classes.push("contexto");
    if (filhos.length && abertos.has(p.cod_contabil)) classes.push("aberto");

    return `
        <li class="${classes.join(" ")}" data-cod="${escapar(p.cod_contabil)}" role="treeitem" aria-expanded="${filhos.length ? abertos.has(p.cod_contabil) : ""}">
            <div class="plano-no-linha">
                <button type="button" class="plano-no-seta ${filhos.length ? "" : "vazio"}" tabindex="-1" aria-hidden="true"><i class="fas fa-chevron-right"></i></button>
                <span class="plano-no-codigo grid-numero">${destacar(p.cod_contabil, termo && p.cod_contabil.startsWith(termo) ? termo : "")}</span>
                <span class="plano-no-nome">${destacar(p.nome, termo)} ${selos(p)}<span class="grid-subtitulo d-block">${escapar(detalhes(p))}</span></span>
                ${qtdTotal ? `<span class="plano-no-qtd">${qtdTotal} ${qtdTotal === 1 ? "subplano" : "subplanos"}</span>` : ""}
                <span class="plano-no-acoes">${botoesAcao(p)}</span>
            </div>
            ${filhos.length ? `<ul role="group">${filhos.map((f) => htmlNo(f, hierarquia, filtrados, abertos, termo)).join("")}</ul>` : ""}
        </li>`;
}

function preencherArvore(seletor, hierarquia, filtrados, abertos, termo) {
    const raizes = hierarquia.raizes.filter((p) => filtrados.visiveis.has(p.cod_contabil));
    $(seletor).html(raizes.length ? `<ul>${raizes.map((p) => htmlNo(p, hierarquia, filtrados, abertos, termo)).join("")}</ul>` : "");
}

export { montarHierarquia, aplicarFiltros, criarLista, preencherLista, preencherArvore, compararCodigos, codigoPai, escapar };
