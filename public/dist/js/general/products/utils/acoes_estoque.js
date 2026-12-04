import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { escapar, moeda, qtd, dataBr, base, janela, consultar, falhou, tabela, abrirTelaFiltrada, condicaoEm } from "../../../helpers/acoes_registro.js";
import { buscarCliente, textoCliente } from "../../../helpers/buscas/cliente.js";

/*
 * Itens do "Mais ações" do produto vindos do menu de contexto e da grade de estoques da consulta de produtos do Maestria ERP
 * desktop (_Shared/Produtos.pas), decisões de 28/11/2026. Ligados em acoes.js (GRUPOS e executarAcaoEstoque).
 *
 * Atalhos (abrem a tela de destino já filtrada pelo produto no filtro avançado; permissão = consultar a tela de destino):
 *   comprado           Compras > Pedidos de compra a receber (028.01)        "Comprado" da grade de estoques
 *   vendido_pedidos    Vendas > Pedidos (019.03 ou 019.04)                    "Vendido" da grade de estoques
 *   vendido_contratos  Vendas > Contratos (017.01 ou 019.01)
 *   montando           Compras > Lotes de montagem em aberto (063.01)        "Montando" da grade de estoques
 *   ncm                Alteração dinâmica de produtos com o mesmo NCM (363.01) "Alteração de todos os itens com o NCM"
 *   estatisticas       CRM e BI > Segmentação de produtos com o produto (394.01)  "Estatísticas detalhada"
 * Consultas (janela):
 *   unidades           Distribuição por unidade (009.26, PrecoEstqUnid.pas): API GET /produto/:id/unidades_distribuicao
 *   precos_cliente     Preços por cliente (009.22, TabPrecosProd.pas): API GET /produto/:id/precos?cliente=
 * Sem permissão:
 *   copiar             Copiar descrição (CopiarDescricao1Click)
 */

export const SEM_NCM = "Este produto não tem classificação fiscal (NCM).";

const titulo = (p) => `Cód. ${escapar(p.codigo)} · ${escapar(p.descricao || "")}`;
const rotuloProduto = (p) => `${p.codigo} - ${p.descricao || ""}`;

/** Produto sem NCM (quando já se sabe, ex.: na prévia): item apagado; o clique explica. */
export function apagarItensEstoque(html, p) {
    if (p.ncm === undefined || String(p.ncm || "").trim()) return html;
    return html.replace('class="dropdown-item" href="#" data-acao-produto="ncm"', `class="dropdown-item text-muted" href="#" title="${SEM_NCM}" data-acao-produto="ncm"`);
}

// ---------- Atalhos ----------

function atalho(p, destino) {
    const condicao = condicaoEm("produto", p.codigo, rotuloProduto(p));
    const telas = {
        // Pedidos a receber (a situação padrão da tela), como a coluna "Comprado" da grade de estoques
        comprado: { chave: "pedidos_compra", rota: "purchase/purchase_orders", filtros: { texto: "", situacao: "AI,AP,FP", filial: "", data_inicio: "", data_fim: "" } },
        // Situação padrão da tela de vendas (sem situação nos filtros) e sem período
        vendido_pedidos: { chave: "vendas_pedidos", rota: "general/sales", filtros: { texto: "", status: "", origem: "", filial: "", data_tipo: "cadastro", data_inicio: "", data_fim: "" } },
        vendido_contratos: { chave: "vendas_contratos", rota: "general/sales_contracts", filtros: { texto: "", vencimento: "", filial: "", vendedor: "", cliente: "", data_tipo: "cadastro", data_inicio: "", data_fim: "" } },
        // Lotes em aberto (situação A), como a coluna "Montando"
        montando: {
            chave: "lotes_montagem", rota: "purchase/assembly_batch",
            filtros: { texto: "", situacao: "A", automaticos: "", setor: "", produto: "", produto_texto: "", responsavel: "", tipo_data: "abertura", data_inicial: "", data_final: "" },
        },
    };
    abrirTelaFiltrada({ ...telas[destino], condicao });
}

/** Produto com a descrição e o NCM (a linha da listagem pode não trazer o NCM; a prévia traz). */
async function completar(p) {
    if (p.ncm !== undefined && p.descricao) return p;
    try {
        const r = await consultar(`/produto/${encodeURIComponent(p.codigo)}/resumo`);
        return { ...p, descricao: p.descricao || r.descricao, ncm: r.ncm ?? "" };
    } catch (e) {
        return p;
    }
}

/** Alteração dinâmica de produtos já filtrada pelos produtos com o mesmo NCM (ativos e inativos, como o desktop). */
async function alterarNcm(p) {
    const c = await completar(p);
    const ncm = String(c.ncm || "").trim();
    if (!ncm) return Swal.fire({ icon: "info", title: "Classificação fiscal", text: SEM_NCM, confirmButtonColor: "#3d5170" });
    abrirTelaFiltrada({
        chave: "produtos_alteracao", rota: "general/products_bulk",
        condicao: { op: "E", itens: [{ campo: "ncm", operador: "igual", valor: ncm }] },
        filtros: { texto: "", grupo: "", subgrupo: "", marca: "", grade: "", ativo: "" },
    });
}

/** CRM e BI > Segmentação de produtos com o produto escolhido (mantém os demais filtros que o usuário já usava lá). */
function estatisticas(p) {
    try {
        const salvos = JSON.parse(sessionStorage.getItem("segmentacao_produtos_filtros") || "null") || {};
        const codigo = /^\d+$/.test(String(p.codigo)) ? Number(p.codigo) : p.codigo;
        sessionStorage.setItem("segmentacao_produtos_filtros", JSON.stringify({ ...salvos, classe: "", texto: "", produto: { codigo, nome: p.descricao || `Produto ${p.codigo}` } }));
    } catch (e) { /* armazenamento indisponível: abre a tela sem o produto */ }
    location.href = `${base()}/crm/products`;
}

// ---------- Copiar descrição ----------

async function copiarDescricao(p) {
    const c = p.descricao ? p : await completar(p);
    const texto = String(c.descricao || "").trim();
    if (!texto) return toastr["warning"]("O produto não tem descrição para copiar.");
    let copiou = false;
    try {
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(texto);
            copiou = true;
        }
    } catch (e) { copiou = false; }
    if (!copiou) {
        // Sem a área de transferência moderna (HTTP ou navegador antigo): seleção num campo temporário
        const $t = $("<textarea readonly>").val(texto).css({ position: "fixed", top: 0, left: 0, opacity: 0 }).appendTo("body");
        $t[0].select();
        try { copiou = document.execCommand("copy"); } catch (e) { copiou = false; }
        $t.remove();
    }
    if (copiou) toastr["success"](`Descrição copiada: ${texto}`);
    else Swal.fire({ icon: "info", title: "Copiar descrição", html: `<p class="mb-2">Não foi possível copiar automaticamente. Selecione e copie:</p><input class="form-control" value="${escapar(texto)}" readonly onfocus="this.select()">`, confirmButtonColor: "#3d5170" });
}

// ---------- Distribuição por unidade (009.26) ----------

async function unidades(p, tabelaEscolhida = "") {
    const $m = $("#modal-acao-registro.ac-unidades").length ? $("#modal-acao-registro") : janela("Distribuição por unidade", `${titulo(p)} · estoque e preço em cada unidade`, "modal-lg").addClass("ac-unidades");
    if (tabelaEscolhida) $m.find(".ac-unid-conteudo").html('<div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando…</div>');
    let d;
    try { d = await consultar(`/produto/${encodeURIComponent(p.codigo)}/unidades_distribuicao${tabelaEscolhida ? `?tabela=${encodeURIComponent(tabelaEscolhida)}` : ""}`); } catch (r) { return falhou($m, r); }
    const selos = (u) => [u.saida ? '<span class="badge badge-light border ml-1" title="Unidade padrão de saída (venda)">Saída</span>' : "", u.entrada ? '<span class="badge badge-light border ml-1" title="Unidade padrão de entrada (compra)">Entrada</span>' : ""].join("");
    const preco = (u) => (u.sem_preco ? '<span class="text-muted">Sem preço</span>'
        : `${moeda(u.preco)}${u.promocao !== null ? `<div class="grid-subtitulo text-success">Promoção ${moeda(u.promocao)}${u.validade_promocao ? ` até ${dataBr(u.validade_promocao)}` : ""}</div>` : ""}`);
    const linhas = d.unidades.map((u) => `
        <tr><td><div class="grid-titulo">${escapar(u.sigla)}${selos(u)}</div><div class="grid-subtitulo">${escapar(u.descricao || "")}<span class="d-sm-none"> · fator ${qtd(u.fator_qtde, 6)}</span></div></td>
            <td class="text-right grid-numero d-none d-sm-table-cell">${qtd(u.fator_qtde, 6)}</td>
            <td class="text-right grid-numero d-none d-md-table-cell">${qtd(u.fator_val, 6)}</td>
            <td class="text-right grid-numero text-nowrap">${qtd(u.estoque, 3)}</td>
            <td class="text-right grid-numero text-nowrap">${preco(u)}</td></tr>`);
    const opcoes = d.tabelas.map((t) => `<option value="${t.codigo}" ${d.tabela && t.codigo === d.tabela.codigo ? "selected" : ""}>${escapar(t.nome)}${t.padrao ? " (padrão)" : ""}</option>`).join("");
    const conteudo = `
        <div class="tela-resumo mb-2">Estoque atual ${qtd(d.estoque_base, 3)} ${escapar(d.unidade_base)} · ${d.unidades.length} unidade${d.unidades.length === 1 ? "" : "s"}</div>
        ${tabela([["Unidade"], ["Fator qtde.", 1], ["Fator valor", 1], ["Estoque", 1], ["Preço", 1]], linhas, "O produto não tem unidades cadastradas.")
            .replace(/<th class="text-right">Fator qtde\.<\/th>/, '<th class="text-right d-none d-sm-table-cell">Fator qtde.</th>').replace(/<th class="text-right">Fator valor<\/th>/, '<th class="text-right d-none d-md-table-cell">Fator valor</th>')}
        <p class="ajuda mt-2 mb-0">Estoque dos setores de estoque atual das empresas liberadas para você, convertido para cada unidade (estoque na unidade base ÷ fator de quantidade). Preço da tabela escolhida × fator de valor da unidade${d.tabela ? "" : " (nenhuma tabela de preço liberada para você)"}.</p>`;
    if ($m.find(".ac-unid-conteudo").length) return $m.find(".ac-unid-conteudo").html(conteudo);
    $m.find(".modal-body").html(`
        ${d.tabelas.length ? `<div class="form-group mb-2" style="max-width:420px"><label for="ac_unid_tabela">Tabela de preço</label><select id="ac_unid_tabela" class="form-control">${opcoes}</select></div>` : ""}
        <div class="ac-unid-conteudo">${conteudo}</div>`);
    $m.on("change", "#ac_unid_tabela", function () { unidades(p, $(this).val()); });
}

// ---------- Preços por cliente (009.22) ----------

function precosCliente(p) {
    const $m = janela("Preços por cliente", `${titulo(p)} · preço em cada tabela e para o cliente escolhido`);
    let cliente = null;
    let pedido = 0;
    $m.find(".modal-body").html(`
        <div class="tela-filtros mb-2">
            <div class="form-group mb-0 filtro-largo"><label for="ac_pc_cliente">Cliente</label>
                <div class="input-group"><input type="text" id="ac_pc_cliente" class="form-control" readonly placeholder="Escolha o cliente para ver o preço dele">
                    <div class="input-group-append"><button type="button" class="btn btn-outline-secondary ac-pc-buscar" title="Escolher cliente" aria-label="Escolher cliente"><i class="fas fa-search"></i></button></div></div></div>
            <div class="form-group mb-0 filtro-largo"><label for="ac_pc_texto">Buscar tabela</label><input type="search" id="ac_pc_texto" class="form-control" placeholder="Nome ou código" autocomplete="off"></div>
        </div>
        <div class="tela-resumo mb-2 ac-pc-resumo"></div><div class="ac-pc-lista"></div>`);

    async function carregar() {
        const meu = ++pedido;
        const q = new URLSearchParams({ limit: 100, texto: $m.find("#ac_pc_texto").val() || "" });
        if (cliente) q.set("cliente", cliente.codigo);
        const r = await api_requisicao("GET", `/produto/${encodeURIComponent(p.codigo)}/precos?${q}`);
        if (meu !== pedido) return;
        if (!r.ok) return $m.find(".ac-pc-lista").html(`<div class="alert alert-warning mb-0">${r.status === 403 ? r.mensagem : escapar(r.mensagem || "Não foi possível carregar agora. Tente novamente.")}</div>`);
        const d = r.dados;
        const c = d.cliente || null;
        const ordem = c ? [...d.data].sort((a, b) => Number(b.tabela === c.tabela_padrao) - Number(a.tabela === c.tabela_padrao) || Number(b.tabela_do_cliente) - Number(a.tabela_do_cliente)) : d.data;
        const linhas = ordem.map((t) => {
            const selos = [
                t.padrao ? '<span class="badge badge-light border ml-1">Padrão</span>' : "",
                c && t.tabela === c.tabela_padrao ? '<span class="badge badge-primary ml-1" title="Tabela padrão do cliente">Tabela do cliente</span>'
                    : (t.tabela_do_cliente ? '<span class="badge badge-light border ml-1" title="Liberada para o cliente">Do cliente</span>' : ""),
            ].join("");
            const promo = t.promocao_ativa ? `<div class="grid-subtitulo text-success">Promoção ${moeda(t.promocao)}${t.validade_promocao ? ` até ${dataBr(t.validade_promocao)}` : ""}</div>` : "";
            const pc = t.preco_cliente;
            const doCliente = !c ? "" : `<td class="text-right grid-numero text-nowrap">${!pc || pc.sem_preco ? '<span class="text-muted">Sem preço</span>'
                : `<b>${moeda(pc.final)}</b>${pc.desconto_perc ? `<div class="grid-subtitulo">${moeda(pc.unitario)} − ${qtd(pc.desconto_perc, 2)}%</div>` : ""}
                   <div class="grid-subtitulo text-wrap" style="max-width:260px;margin-left:auto;white-space:normal">${pc.origem.slice(1).map(escapar).join("<br>") || "Sem acréscimos ou descontos do cliente"}</div>`}</td>`;
            const precoTabela = t.tem_preco ? moeda(t.preco) : '<span class="text-muted">Sem preço</span>';
            // No celular, com o cliente escolhido, o preço da tabela vai para baixo do nome (a tabela não rola de lado)
            return `<tr><td style="white-space:normal"><div class="grid-titulo">${escapar(t.nome)}${selos}</div><div class="grid-subtitulo">Cód. ${escapar(t.tabela)}${t.dependente ? " · calculada de outra tabela" : ""}</div>
                    ${c ? `<div class="grid-subtitulo d-sm-none">Preço da tabela ${precoTabela}</div>` : ""}</td>
                <td class="text-right grid-numero text-nowrap${c ? " d-none d-sm-table-cell" : ""}">${precoTabela}${promo}</td>${doCliente}</tr>`;
        });
        $m.find(".ac-pc-resumo").html(`${d.total.toLocaleString("pt-BR")} tabela${d.total === 1 ? "" : "s"}${d.total > d.data.length ? ` · mostrando ${d.data.length}` : ""}${c ? ` · preços para <b>${escapar(c.apelido || c.nome)}</b>` : ""}`);
        $m.find(".ac-pc-lista").html(`${tabela(c ? [["Tabela"], ["Preço da tabela", 1], ["Preço para o cliente", 1]] : [["Tabela"], ["Preço", 1]], linhas, "Nenhuma tabela de preço liberada para você.")
            .replace('<th class="text-right">Preço da tabela</th>', '<th class="text-right d-none d-sm-table-cell">Preço da tabela</th>')}
            <p class="ajuda mt-2 mb-0">${c ? "Preço do cliente pelo cálculo das vendas: tabela (ou promoção), índice, fator, acréscimo e desconto do cliente e o desconto do produto para ele, sem a forma de pagamento. " : "Escolha um cliente para ver o preço calculado para ele. "}Valores por unidade base do produto; só as tabelas liberadas para você.</p>`);
    }

    $m.on("click", ".ac-pc-buscar, #ac_pc_cliente", () => buscarCliente({
        titulo: "Preço para o cliente",
        aoSelecionar: (r) => { cliente = r; $m.find("#ac_pc_cliente").val(textoCliente(r)); carregar(); },
        aoLimpar: () => { cliente = null; $m.find("#ac_pc_cliente").val(""); carregar(); },
        temValor: () => !!cliente,
    }));
    let temporizador = null;
    $m.on("input", "#ac_pc_texto", () => { clearTimeout(temporizador); temporizador = setTimeout(carregar, 350); });
    carregar();
}

/** Executa a ação; devolve false quando ela não é deste módulo. */
export function executarAcaoEstoque(acao, p) {
    switch (acao) {
        case "comprado": case "vendido_pedidos": case "vendido_contratos": case "montando": atalho(p, acao); break;
        case "ncm": alterarNcm(p); break;
        case "estatisticas": estatisticas(p); break;
        case "copiar": copiarDescricao(p); break;
        case "unidades": unidades(p); break;
        case "precos_cliente": precosCliente(p); break;
        default: return false;
    }
    return true;
}
