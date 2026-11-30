import { escapar, moeda, qtd, base, janela, consultar, falhou, tabela } from "../../../helpers/acoes_registro.js";
import { mostrarEstoqueEngenharia } from "./estoque_engenharia.js";

/*
 * Estrutura (composição) do produto em árvore: usada na seção Estrutura do formulário (visualização e "Ver
 * estrutura" de um componente) e no "Mais ações" da listagem (Estrutura do produto, Onde é usado).
 * API: GET /produto/:id/estrutura?arvore=1 (componentes com estrutura própria abertos, até 10 níveis) e
 * GET /produto/:id/estrutura/usos (009.08). Custos só com "Visualizar custos" (009.11): a API manda null.
 */

const cadeado = '<i class="fas fa-lock text-muted" title="Sem a permissão Visualizar custos (009.11)"></i>';
const quantidade = (v, un) => `${qtd(v, 7)}${un ? ` ${escapar(un)}` : ""}`;

/** Título e linha secundária do componente (código, códigos de barras/referência e selos). */
function nomeComponente(l) {
    const selos = [
        l.ativo === "N" ? '<span class="badge badge-secondary ml-1">Inativo</span>' : "",
        l.existe === false ? '<span class="badge badge-danger ml-1">Não encontrado</span>' : "",
        l.ciclo ? '<span class="badge badge-warning ml-1" title="O componente usa este produto na estrutura dele">Estrutura circular</span>' : "",
    ].join("");
    const sub = [`Cód. ${l.subproduto}`, l.num_original ? `Ref. ${l.num_original}` : "", l.num_fabricante ? `Barras ${l.num_fabricante}` : ""].filter(Boolean).map(escapar).join(" · ");
    return `<span class="grid-titulo">${escapar(l.descricao ?? "Produto não encontrado")}</span>${selos}<div class="grid-subtitulo">${sub}</div>`;
}

/**
 * Linhas <tr> da árvore. Cada nó tem data-no="1.2"; os filhos começam escondidos e o botão ▸ abre o nível abaixo.
 * Quantidade do nível abaixo = para uma unidade do produto da raiz (quantidade_acumulada).
 */
function linhasArvore(linhas, { custos = true, prefixo = "", nivel = 0 } = {}) {
    return linhas.map((l, i) => {
        const no = `${prefixo}${i + 1}`;
        const filhos = Array.isArray(l.filhos) && l.filhos.length;
        const alternar = filhos
            ? `<button type="button" class="btn btn-link btn-sm p-0 mr-1 es-alternar" data-no="${no}" aria-expanded="false" title="Ver os componentes deste item"><i class="fas fa-caret-right fa-fw"></i></button>`
            : '<span class="d-inline-block mr-1" style="width:1.25em"></span>';
        const qtde = nivel ? l.quantidade_acumulada : l.quantidade_total;
        const perda = Number(l.perda) ? `${quantidade(l.perda)}${Number(l.perda_percentual) ? `<div class="grid-subtitulo">${qtd(l.perda_percentual, 2)}%</div>` : ""}` : "";
        const total = custos ? (l.total_custo_medio === null ? cadeado : (nivel ? `<span class="text-muted">${moeda(l.custo_medio)}/un.</span>` : moeda(l.total_custo_medio))) : "";
        const linha = `
            <tr data-no="${no}" data-nivel="${nivel}" class="${nivel ? "d-none es-filho" : ""}">
                <td style="white-space:normal"><div class="d-flex align-items-start" style="padding-left:${nivel * 1.25}rem"><span class="text-muted small mr-2 grid-numero">${no}</span>${alternar}<div style="min-width:0">${nomeComponente(l)}
                    <div class="grid-subtitulo d-sm-none">${quantidade(qtde, l.unidade)}${nivel ? " por unidade" : ""}${Number(l.perda) ? ` (perda ${qtd(l.perda, 7)})` : ""}${custos ? ` · ${total}` : ""}</div></div></div></td>
                <td class="text-right grid-numero text-nowrap d-none d-sm-table-cell">${quantidade(qtde, l.unidade)}${nivel ? '<div class="grid-subtitulo">por unidade</div>' : ""}</td>
                <td class="text-right grid-numero text-nowrap d-none d-md-table-cell">${perda}</td>
                ${custos ? `<td class="text-right grid-numero text-nowrap d-none d-sm-table-cell">${total}</td>` : ""}
            </tr>`;
        return linha + (filhos ? linhasArvore(l.filhos, { custos, prefixo: `${no}.`, nivel: nivel + 1 }) : "");
    }).join("");
}

/** Tabela da árvore com o rodapé de totais (custo médio total, último custo total e quantidade total, como o desktop). */
export function desenharArvore(d, { vazio = "Este produto não tem estrutura." } = {}) {
    const linhas = Array.isArray(d.linhas) ? d.linhas : [];
    if (!linhas.length) return `<p class="text-muted mb-0">${vazio}</p>`;
    const custos = true;
    const t = d.totais || {};
    const totais = [
        `<b>${linhas.length}</b> componente${linhas.length === 1 ? "" : "s"}`,
        `quantidade total <b>${qtd(t.quantidade, 7)}</b>`,
        d.custos_ocultos ? `custos ${cadeado}` : `custo médio total <b>${moeda(t.custo_medio)}</b> · último custo total <b>${moeda(t.ult_custo)}</b>`,
    ].join(" · ");
    return `
        <div class="table-responsive"><table class="table table-sm grid-padrao mb-0 es-arvore" style="min-width:0">
            <thead><tr><th>Componente</th><th class="text-right d-none d-sm-table-cell">Quantidade</th><th class="text-right d-none d-md-table-cell">Perda</th>${custos ? '<th class="text-right d-none d-sm-table-cell">Custo total</th>' : ""}</tr></thead>
            <tbody>${linhasArvore(linhas, { custos })}</tbody>
        </table></div>
        <div class="tela-resumo mt-2">${totais}</div>`;
}

/** Liga o ▸/▾ das árvores dentro de $raiz (uma vez por raiz). */
export function ligarArvore($raiz) {
    if ($raiz.data("es-arvore")) return;
    $raiz.data("es-arvore", true);
    $raiz.on("click", ".es-alternar", function () {
        const no = String($(this).data("no"));
        const $tabela = $(this).closest("tbody");
        const abrir = $(this).attr("aria-expanded") !== "true";
        $(this).attr("aria-expanded", abrir ? "true" : "false").find("i").toggleClass("fa-caret-right", !abrir).toggleClass("fa-caret-down", abrir);
        $tabela.find("tr").each(function () {
            const outro = String($(this).data("no"));
            if (!outro.startsWith(`${no}.`)) return;
            const direto = !outro.slice(no.length + 1).includes(".");
            if (abrir && direto) $(this).removeClass("d-none");
            if (!abrir) {
                $(this).addClass("d-none");
                $(this).find(".es-alternar").attr("aria-expanded", "false").find("i").addClass("fa-caret-right").removeClass("fa-caret-down");
            }
        });
    });
}

/** Links de exportação da estrutura (PDF e XLSX no servidor; a falta de 009.05 vem no data-sem-permissao do botão). */
export function menuExportarEstrutura(codigo, avisoRelatorios = "") {
    const link = (formato, icone, texto) => avisoRelatorios
        ? `<a class="dropdown-item" href="#" data-sem-permissao="${escapar(avisoRelatorios)}"><i class="${icone} fa-fw mr-2"></i>${texto}</a>`
        : `<a class="dropdown-item" href="${base()}/general/products/estrutura/${encodeURIComponent(codigo)}/${formato}" target="_blank" rel="noopener"><i class="${icone} fa-fw mr-2"></i>${texto}</a>`;
    return `
        <div class="btn-group">
            <button type="button" class="btn btn-sm btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-file-export mr-1"></i> Exportar estrutura</button>
            <div class="dropdown-menu dropdown-menu-right">
                ${link("pdf", "fas fa-file-pdf", "Relatório em PDF")}
                ${link("xlsx", "fas fa-file-excel", "Planilha XLSX")}
            </div>
        </div>`;
}

/** Janela "Estrutura do produto" (Mais ações da listagem e "Ver estrutura" de um componente no formulário). */
export async function abrirEstruturaProduto(p, { avisoRelatorios = "" } = {}) {
    const $m = janela("Estrutura do produto", `Cód. ${escapar(p.codigo)} · ${escapar(p.descricao || "")}`);
    let d;
    try { d = await consultar(`/produto/${encodeURIComponent(p.codigo)}/estrutura?arvore=1`); } catch (r) { return falhou($m, r); }
    if (!p.descricao && d.produto) $m.find(".grid-subtitulo").first().text(`Cód. ${d.produto.codigo} · ${d.produto.descricao || ""}`);
    $m.find(".modal-body").html(`
        <p class="ajuda mt-0">Componentes para fazer <b>uma unidade</b> do produto${d.produto && d.produto.unidade ? ` (${escapar(d.produto.unidade)})` : ""}. Os que têm estrutura própria abrem no ▸, com a quantidade para uma unidade do produto acima.</p>
        ${desenharArvore(d)}
        <div class="es-estoque-engenharia mt-4"></div>`);
    if ((d.linhas || []).length) $m.find(".modal-footer").prepend(menuExportarEstrutura(d.produto.codigo, avisoRelatorios));
    ligarArvore($m);
    // Estoque de engenharia (estoque dos componentes e quantidade possível de produção): utils/estoque_engenharia.js
    if ((d.linhas || []).length) mostrarEstoqueEngenharia($m.find(".es-estoque-engenharia"), d.produto.codigo);
}

/** Janela "Onde é usado": produtos que têm este como componente na estrutura (1º nível). */
export async function abrirOndeUsado(p) {
    const $m = janela("Onde é usado", `Cód. ${escapar(p.codigo)} · ${escapar(p.descricao || "")} · produtos que têm este como componente`, "modal-lg");
    let d;
    try { d = await consultar(`/produto/${encodeURIComponent(p.codigo)}/estrutura/usos`); } catch (r) { return falhou($m, r); }
    const linhas = d.data.map((x) => `
        <tr><td><a href="${base()}/general/products/view/${encodeURIComponent(x.produto)}" class="grid-titulo">${escapar(x.descricao || `Produto ${x.produto}`)}</a>${x.ativo === "N" ? '<span class="badge badge-secondary ml-1">Inativo</span>' : ""}
            <div class="grid-subtitulo">Cód. ${escapar(x.produto)}${x.usado_em ? ` · também é componente de ${x.usado_em} produto${x.usado_em === 1 ? "" : "s"}` : ""}</div></td>
        <td class="text-right grid-numero text-nowrap">${quantidade(x.quantidade, x.unidade)}${Number(x.perda) ? `<div class="grid-subtitulo">+ perda ${qtd(x.perda, 7)}</div>` : ""}</td></tr>`);
    $m.find(".modal-body").html(`<div class="tela-resumo mb-2">${d.total.toLocaleString("pt-BR")} produto${d.total === 1 ? "" : "s"}</div>${tabela([["Produto"], ["Quantidade na estrutura", 1]], linhas, "Nenhum produto usa este na estrutura.")}`);
}
