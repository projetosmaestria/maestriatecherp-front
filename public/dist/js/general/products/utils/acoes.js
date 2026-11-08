import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, moeda, qtd, qtdUnidade, dataBr, base, itensMenu as montarItens, janela, consultar, falhou, tabela, listaPaginada } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { abrirEstruturaProduto, abrirOndeUsado } from "./estrutura.js";

/*
 * Menu "Mais ações" do produto (linha da listagem e prévia), com as ações do menu de contexto da consulta de
 * produtos do SAX desktop. Sem a permissão o item aparece e o clique mostra o aviso (data-aviso-<ação> da .tela).
 * As consultas abrem numa janela (API /produto/:id/clientes, /fornecedores, /orcamentos, /regras); a movimentação
 * abre Compras > Movimentação de estoque já filtrada pelo produto; duplicar cria o produto novo e abre a edição.
 * Estrutura do produto (árvore dos componentes) e Onde é usado (produtos que o têm na estrutura): 009.08, como a aba
 * Subprodutos da consulta de produtos do desktop (utils/estrutura.js).
 */

const produtos = new Map();
export function lembrar(p) {
    if (!p || p.codigo === undefined) return;
    produtos.set(String(p.codigo), { ...(produtos.get(String(p.codigo)) || {}), ...p });
}

const GRUPOS = [
    ["Consultar", [
        ["clientes", "fa-users", "Clientes que compraram"],
        ["fornecedores", "fa-truck-loading", "Fornecedores do produto"],
        ["orcamentos", "fa-file-alt", "Orçamentos em aberto"],
        ["icms", "fa-balance-scale", "Regras de ICMS"],
        ["ipi", "fa-balance-scale-right", "Regras de IPI e II"],
        ["estrutura", "fa-sitemap", "Estrutura do produto"],
        ["onde_usado", "fa-project-diagram", "Onde é usado (estruturas)"],
    ]],
    ["Ver deste produto", [
        ["movimentacao", "fa-exchange-alt", "Movimentação de estoque"],
    ]],
    ["Ações", [
        ["duplicar", "fa-clone", "Duplicar produto"],
    ]],
];

export function itensMenu(p) {
    lembrar(p);
    return montarItens(GRUPOS, { atributo: "acao-produto", codigo: p.codigo });
}

const titulo = (p) => `Cód. ${escapar(p.codigo)} · ${escapar(p.descricao || "")}`;
const cadeado = '<i class="fas fa-lock text-muted" title="Sem a permissão Visualizar custos (009.11)"></i>';

function clientes(p) {
    const $m = janela("Clientes que compraram", `${titulo(p)} · notas de venda`);
    let primeira = true;
    const filtros = `
        <div class="tela-filtros mb-2" style="grid-template-columns: 2fr 1fr 1fr">
            <div class="form-group mb-0"><label for="ac_texto">Buscar cliente</label><input type="search" id="ac_texto" class="form-control ac-filtro-texto" placeholder="Nome, fantasia ou CPF/CNPJ" autocomplete="off"></div>
            <div class="form-group mb-0"><label for="ac_inicial">De</label><input type="date" id="ac_inicial" class="form-control ac-filtro"></div>
            <div class="form-group mb-0"><label for="ac_final">Até</label><input type="date" id="ac_final" class="form-control ac-filtro"></div>
        </div>`;
    listaPaginada({
        $m, filtros, url: `/produto/${encodeURIComponent(p.codigo)}/clientes`, vazio: "Nenhum cliente comprou o produto nestes filtros.",
        // Na primeira consulta a API aplica o período padrão do parâmetro (meses para trás) e devolve a data inicial
        params: () => (primeira ? { texto: "" } : { texto: $m.find("#ac_texto").val() || "", data_inicial: $m.find("#ac_inicial").val() || "", data_final: $m.find("#ac_final").val() || "" }),
        cabecalho: [["Cliente"], ["Compras", 1], ["Quantidade", 1], ["Último preço", 1], ["Total", 1], ["Última compra"]],
        resumo: (d) => {
            if (primeira && d.data_inicial) $m.find("#ac_inicial").val(d.data_inicial);
            primeira = false;
            return `${d.total.toLocaleString("pt-BR")} cliente${d.total === 1 ? "" : "s"}`;
        },
        desenhar: (x) => `<tr><td><div class="grid-titulo">${escapar(x.apelido || x.nome)}</div><div class="grid-subtitulo">Cód. ${escapar(x.cliente)}${x.apelido && x.nome !== x.apelido ? ` · ${escapar(x.nome)}` : ""}${x.cidade ? ` · ${escapar(x.cidade)}/${escapar(x.estado)}` : ""}</div></td>
            <td class="text-right grid-numero">${x.compras}</td><td class="text-right grid-numero">${qtd(x.quantidade)} ${escapar(x.unidade || "")}</td><td class="text-right grid-numero">${moeda(x.ultimo_preco)}${x.unidade ? `<div class="grid-subtitulo">por ${escapar(x.unidade)}</div>` : ""}</td>
            <td class="text-right grid-numero">${moeda(x.valor)}</td><td class="text-nowrap">${dataBr(x.ultima)}</td></tr>`,
    });
}

async function fornecedores(p) {
    const $m = janela("Fornecedores do produto", `${titulo(p)} · vínculos e últimas compras`);
    let d;
    try { d = await consultar(`/produto/${encodeURIComponent(p.codigo)}/fornecedores`); } catch (r) { return falhou($m, r); }
    const vinculos = tabela([["Fornecedor"], ["Código no fornecedor"], ["Última compra"], ["Último custo", 1]], d.vinculados.map((v) => `
        <tr><td><div class="grid-titulo">${escapar(v.nome)}</div><div class="grid-subtitulo">Cód. ${escapar(v.fornecedor)}</div></td>
        <td class="grid-numero">${escapar(v.codigo_fornecedor)}</td><td class="text-nowrap">${dataBr(v.ultima_compra) || "—"}</td>
        <td class="text-right grid-numero">${v.ultimo_custo === null ? cadeado : moeda(v.ultimo_custo)}</td></tr>`), "Nenhum fornecedor vinculado ao produto.");
    const compras = tabela([["Data"], ["Fornecedor"], ["Quantidade", 1], ["Unitário", 1], ["Nota"]], d.compras.map((c) => `
        <tr><td class="text-nowrap">${dataBr(c.data)}</td><td><div class="grid-titulo">${escapar(c.nome)}</div><div class="grid-subtitulo">Cód. ${escapar(c.fornecedor)}</div></td>
        <td class="text-right grid-numero">${qtdUnidade(c)}</td><td class="text-right grid-numero">${c.unitario === null ? cadeado : moeda(c.unitario)}</td>
        <td class="text-nowrap"><a href="${base()}/financial/billings/view/${c.nota_codigo}" target="_blank" rel="noopener">NF ${escapar(c.nota)}</a></td></tr>`), "Nenhuma compra registrada.");
    $m.find(".modal-body").html(`<h6 class="font-weight-bold">Fornecedores vinculados</h6>${vinculos}<h6 class="font-weight-bold mt-4">Últimas compras <small class="text-muted">· até 50</small></h6>${compras}`);
}

function orcamentos(p) {
    const tipos = { 1: "Orçamento", 2: "Orçamento", 3: "Ordem de serviço", 4: "Contrato", 5: "Devolução" };
    listaPaginada({
        titulo: "Orçamentos em aberto", subtitulo: `${titulo(p)} · quantidade ainda não atendida`, url: `/produto/${encodeURIComponent(p.codigo)}/orcamentos`,
        vazio: "Nenhum orçamento em aberto com o produto.",
        cabecalho: [["Orçamento"], ["Cliente"], ["Vendedor"], ["Quantidade", 1], ["Unitário", 1]],
        resumo: (d) => `${d.total.toLocaleString("pt-BR")} orçamento${d.total === 1 ? "" : "s"} · ${qtd(d.quantidade)} no total`,
        desenhar: (x) => `<tr><td><div class="grid-titulo">${tipos[x.tipo] || "Orçamento"} ${escapar(x.orcamento)}</div><div class="grid-subtitulo">${dataBr(x.data)}${x.validade ? ` · válido até ${dataBr(x.validade)}` : ""}</div></td>
            <td>${escapar(x.cliente)}</td><td>${escapar(x.vendedor)}</td><td class="text-right grid-numero">${qtd(x.quantidade)} ${escapar(x.unidade)}</td>
            <td class="text-right grid-numero">${x.unitario === null ? "" : moeda(x.unitario)}</td></tr>`,
    });
}

// Rótulos dos campos das regras de tributação mostrados na janela
const ROTULOS_REGRA = {
    UF_EMIT: "UF do emitente", UF_DEST: "UF do destino", CST: "CST", CST_IPI: "CST do IPI", ORIGEM_CST: "Origem", ALIQ_ICMS: "Alíquota do ICMS (%)",
    ALIQ_SUBST: "Alíquota da ST (%)", MARG_SUBST: "MVA (%)", REDU_BASE: "Redução da base (%)", ALIQ_VAL_IPI: "Alíquota do IPI", CFOP: "CFOP",
    ALIQUOTA_DIFAL: "Alíquota do DIFAL (%)", ENQUADRAMENTO_LEGAL_IPI: "Enquadramento do IPI",
};

async function regras(p, tipo) {
    const $m = janela(tipo === "ipi" ? "Regras de IPI e II" : "Regras de ICMS", `${titulo(p)} · regras que se aplicam ao produto (consulta)`);
    let d;
    try { d = await consultar(`/produto/${encodeURIComponent(p.codigo)}/regras?tipo=${tipo}`); } catch (r) { return falhou($m, r); }
    const linhas = d.data.map((r) => {
        const detalhes = Object.entries(r.detalhes).filter(([k, v]) => ROTULOS_REGRA[k] && String(v) !== "*" && String(v) !== "-1")
            .map(([k, v]) => `<span class="badge badge-light border mr-1">${ROTULOS_REGRA[k]}: ${escapar(v)}</span>`).join("");
        return `<tr><td><div class="grid-titulo">${escapar(r.descricao)}</div><div class="grid-subtitulo">Regra ${escapar(r.codigo)} · ${escapar(r.aplicacao)}</div></td><td>${detalhes}</td></tr>`;
    });
    $m.find(".modal-body").html(`<p class="ajuda mt-0">As regras são escolhidas na venda conforme a operação, o destino e a prioridade de cada uma. Para alterar, use a tela de regras de tributação do SAX desktop.</p>${tabela([["Regra"], ["Principais dados"]], linhas, "Nenhuma regra se aplica a este produto.")}`);
}

function movimentacao(p) {
    try {
        const salvos = JSON.parse(sessionStorage.getItem("estoque_movimentacao_filtros") || "null") || {};
        sessionStorage.setItem("estoque_movimentacao_filtros", JSON.stringify({ ...salvos, produto: String(p.codigo), produto_texto: `${p.codigo} - ${p.descricao || ""}`, visao: "movimentos" }));
    } catch (e) { /* armazenamento indisponível: abre a tela sem o filtro */ }
    location.href = `${base()}/purchase/stock_movement`;
}

async function duplicar(p) {
    const confirmacao = await Swal.fire({
        icon: "question", title: "Duplicar produto",
        html: `<p class="mb-2">${titulo(p)}</p><p class="small text-muted mb-0">O produto novo recebe os dados do cadastro, as unidades, os preços e os setores, com o estoque zerado. Fornecedores, referências e estoque não são copiados.</p>`,
        showCancelButton: true, confirmButtonText: "Duplicar", cancelButtonText: "Cancelar", confirmButtonColor: "#3d5170",
    });
    if (!confirmacao.isConfirmed) return;
    const r = await api_requisicao("POST", `/produto/${encodeURIComponent(p.codigo)}/duplicar`, {});
    if (!r.ok) return avisarErroApi(r, "Não foi possível duplicar o produto");
    await Swal.fire({ icon: "success", title: "Produto duplicado", text: `${r.dados.message} Revise o cadastro do produto novo.`, confirmButtonColor: "#3d5170" });
    location.href = `${base()}/general/products/edit/${encodeURIComponent(r.dados.codigo)}`;
}

export function ligarAcoesProduto() {
    $(document).on("click", "[data-acao-produto]", function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-produto");
        const p = produtos.get(String($(this).data("codigo"))) || { codigo: $(this).data("codigo") };
        switch (acao) {
            case "clientes": clientes(p); break;
            case "fornecedores": fornecedores(p); break;
            case "orcamentos": orcamentos(p); break;
            case "icms": case "ipi": regras(p, acao); break;
            case "movimentacao": movimentacao(p); break;
            case "duplicar": duplicar(p); break;
            case "estrutura": abrirEstruturaProduto(p, { avisoRelatorios: avisoPermissao("relatorios") }); break;
            case "onde_usado": abrirOndeUsado(p); break;
            default: break;
        }
    });
}
