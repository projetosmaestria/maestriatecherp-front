import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, moeda, qtd, qtdUnidade, dataBr, base, itensMenu as montarItens, janela, consultar, falhou, tabela, listaPaginada, abrirTelaFiltrada, condicaoEm } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { abrirVinculoLojaIntegrada, marcarItemMenu } from "../../../helpers/lojaintegrada_vinculo.js";
import { abrirVinculoDistribuidor, marcarItemMenuDistribuidor } from "../../../helpers/distribuidor_vinculo.js";
import { abrirVinculoCommerceplus, marcarItemMenuCommerceplus } from "../../../helpers/commerceplus_vinculo.js";
import { abrirVinculoSisEcommerce, marcarItemMenuSis } from "../../../helpers/sisecommerce_vinculo.js";
import { abrirVinculoTray, marcarItemMenuTray } from "../../../helpers/tray_vinculo.js";
import { abrirVinculoWapstore, marcarItemMenuWapstore } from "../../../helpers/wapstore_vinculo.js";
import { abrirBalancasProduto, marcarItemBalanca } from "../../../helpers/balanca_vinculo.js";
import { abrirAnunciosXkey, marcarItemMenu as marcarXkey } from "../../../helpers/xkeymarketplace_catalogo.js";
import { abrirVinculoMercos, marcarItemMercos } from "../../../helpers/mercos_vinculo.js";
import { abrirVinculoAnyMarket, marcarItemMenuAnyMarket } from "../../../helpers/anymarket_vinculo.js";
import { abrirVinculoPrecode, marcarItemMenuPrecode } from "../../../helpers/precode_vinculo.js";
import { abrirEstruturaProduto, abrirOndeUsado } from "./estrutura.js";
import { abrirTrocaComponente } from "./troca_componente.js";
import { executarAcaoEstoque, apagarItensEstoque } from "./acoes_estoque.js";
import { executarAcaoComposicao } from "./composicao_inventario.js";

/*
 * Menu "Mais ações" do produto (linha da listagem e prévia), com as ações do menu de contexto da consulta de
 * produtos do SAX desktop. Sem a permissão o item aparece e o clique mostra o aviso (data-aviso-<ação> da .tela).
 * As consultas abrem numa janela (API /produto/:id/clientes, /fornecedores, /orcamentos, /regras); a movimentação
 * abre Compras > Movimentação de estoque já filtrada pelo produto; duplicar cria o produto novo e abre a edição.
 * Estrutura do produto (árvore dos componentes) e Onde é usado (produtos que o têm na estrutura): 009.08, como a aba
 * Subprodutos da consulta de produtos do desktop (utils/estrutura.js).
 * Histórico (observações do produto, ObsProduto.pas): consultar 009.27, gravar 009.28, excluir 009.29 (API
 * /produto/:id/observacoes). Distribuição em lotes e séries (LotesSeriesProd.pas, 009.23): saldo por lote e setor
 * (API /produto/:id/lotes), com o atalho para Compras > Estoque > Lotes e séries filtrada pelo produto.
 * Enviar à loja Magento 2 (433.68 - Sincronizar Dados Magento2): põe o produto, a grade dele e as fotos na fila da
 * integração (API POST /integracao/magento2/produto/:id/enviar); a marcação para a loja continua no SAX desktop.
 * Loja Integrada: vínculo do produto com a loja por empresa (integrar, prazo adicional, códigos) e "Enviar agora"
 * (helpers/lojaintegrada_vinculo.js); o item só aparece com a integração ligada em alguma empresa liberada.
 * API Distribuidor: situação do produto no distribuidor por empresa e "Enviar agora" (helpers/distribuidor_vinculo.js), idem.
 * Commerceplus: vínculo por empresa (integrar, ativo na loja, SKU) e "Enviar agora" (helpers/commerceplus_vinculo.js), idem.
 * SIS eCommerce: o mesmo vínculo para a SIS eCommerce (helpers/sisecommerce_vinculo.js), com a mesma regra de exibição.
 * Tray: vínculo por empresa (integrar, disponível, códigos, saldo fixo e margem) e "Enviar agora" (helpers/tray_vinculo.js), idem.
 * Wapstore: envio, ativo na loja, código, fotos, reserva e categorias por empresa e "Enviar agora" (helpers/wapstore_vinculo.js), idem.
 * Balanças: em quais balanças etiquetadoras o produto vai e a tabela do preço, por empresa (helpers/balanca_vinculo.js,
 * Produtos > Integrações > Balanças do desktop); o item só aparece com a integração com balanças ligada.
 * Xkey Marketplace: anúncios do produto por empresa (SKU, canais, fotos) e "Enviar agora" (helpers/xkeymarketplace_catalogo.js);
 * também só com a integração ligada em alguma empresa liberada.
 * AnyMarket: vínculo do produto com a AnyMarket por empresa (integrar, prazo adicional, controle de preço, códigos SKU/ID)
 * e "Enviar agora" (helpers/anymarket_vinculo.js); o item só aparece com a integração ligada em alguma empresa liberada.
 * Endereços do produto (1039.01): endereços do estoque com o principal destacado (ver enderecos() abaixo).
 * Atalhos a partir do estoque (comprado, vendido, montando), NCM, estatísticas, copiar descrição, distribuição por
 * unidade (009.26) e preços por cliente (009.22): utils/acoes_estoque.js.
 * Compondo outros produtos (em lotes e em pedidos), estoque inventariado (009.14) e volumes: utils/composicao_inventario.js.
 * Anexar documentos: abre o cadastro na seção Anexos (form/anexos.js). Destacar (009.44): ver destacar() abaixo.
 * Outras telas que mostram este menu (ex.: Compras > Movimentação de estoque) podem trocar o rótulo e o que um item
 * faz, sem copiar o menu: ligarAcoesProduto({ rotulos: { movimentacao: "..." }, acoes: { movimentacao: (p) => ... } }).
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
        ["historico", "fa-comment-dots", "Histórico (observações)"],
        ["lotes", "fa-layer-group", "Distribuição em lotes e séries"],
        ["enderecos", "fa-map-marked-alt", "Endereços do produto"],
        ["unidades", "fa-balance-scale-left", "Distribuição por unidade"],
        ["precos_cliente", "fa-tags", "Preços por cliente"],
        ["inventariado", "fa-clipboard-list", "Estoque inventariado"],
        ["volumes", "fa-boxes", "Volumes"],
    ]],
    ["Ver deste produto", [
        ["movimentacao", "fa-exchange-alt", "Movimentação de estoque"],
        ["comprado", "fa-truck", "Comprado (pedidos de compra)"],
        ["vendido_pedidos", "fa-shopping-cart", "Vendido (pedidos de venda)"],
        ["vendido_contratos", "fa-file-signature", "Vendido (contratos)"],
        ["montando", "fa-tools", "Montando (lotes de montagem)"],
        ["compondo_lotes", "fa-puzzle-piece", "Compondo outros produtos (lotes de montagem)"],
        ["compondo_pedidos", "fa-puzzle-piece", "Compondo outros produtos (pedidos de venda)"],
        ["estatisticas", "fa-chart-bar", "Estatísticas do produto"],
    ]],
    ["Ações", [
        ["copiar", "fa-copy", "Copiar descrição"],
        ["duplicar", "fa-clone", "Duplicar produto"],
        ["ncm", "fa-file-invoice", "Alterar o NCM dos produtos com o mesmo NCM"],
        ["troca_componente", "fa-exchange-alt", "Alterar item na engenharia"],
        ["magento2", "fa-store", "Enviar à loja Magento 2"],
        ["lojaintegrada", "fa-shopping-bag", "Loja Integrada"],
        ["distribuidor", "fa-truck-loading", "API Distribuidor"],
        ["commerceplus", "fa-shopping-bag", "Commerceplus"],
        ["sisecommerce", "fa-shopping-basket", "SIS eCommerce"],
        ["tray", "fa-shopping-cart", "Tray"],
        ["wapstore", "fa-cash-register", "Wapstore"],
        ["balancas", "fa-weight", "Balanças"],
        ["xkeymarketplace", "fa-store", "Xkey Marketplace"],
        ["mercos", "fa-handshake", "Mercos"],
        ["anymarket", "fa-store-alt", "AnyMarket"],
        ["precode", "fa-store", "Precode"],
        ["anexos", "fa-paperclip", "Anexar documentos"],
        ["destacar", "fa-star", "Destacar"],
    ]],
];

// Rótulos e ações trocados pela tela que liga o menu (ligarAcoesProduto); vazio = o padrão de Produtos
const ajustes = { rotulos: {}, acoes: {} };

export function itensMenu(p) {
    lembrar(p);
    const grupos = GRUPOS.map(([nome, itens]) => [nome, itens.map(([acao, icone, texto]) => [acao, icone, ajustes.rotulos[acao] || (acao === "destacar" && p.destacar_grid === "S" ? "Remover destaque" : texto)])]);
    const html = marcarItemMenuPrecode(marcarItemMenuAnyMarket(marcarItemMercos(marcarXkey(marcarItemBalanca(marcarItemMenuWapstore(marcarItemMenuTray(marcarItemMenuSis(marcarItemMenuDistribuidor(marcarItemMenuCommerceplus(marcarItemMenu(apagarItensEstoque(montarItens(grupos, { atributo: "acao-produto", codigo: p.codigo }), p))))))))))));
    // Produto sem controle de lote/série (quando já se sabe, ex.: na prévia): item apagado; o clique explica, como o desktop
    return p.lote_serie === "N" ? html.replace('class="dropdown-item" href="#" data-acao-produto="lotes"', `class="dropdown-item text-muted" href="#" title="${SEM_LOTE}" data-acao-produto="lotes"`) : html;
}

const SEM_LOTE = "Este produto não controla lote/série.";

const titulo = (p) => `Cód. ${escapar(p.codigo)} · ${escapar(p.descricao || "")}`;
const cadeado = '<i class="fas fa-lock text-muted" title="Sem a permissão Visualizar custos (009.11)"></i>';

function clientes(p) {
    const $m = janela("Clientes que compraram", `${titulo(p)} · notas de venda`);
    let primeira = true;
    const filtros = `
        <div class="tela-filtros filtros-janela sem-botoes mb-2">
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

// ---------- Enviar à loja Magento 2 (433.68) ----------

/** Põe o produto (e a grade dele, se marcada) com as fotos na fila da loja Magento 2 das empresas em que está marcado. */
async function enviarMagento2(p) {
    const r = await api_requisicao("POST", `/integracao/magento2/produto/${encodeURIComponent(p.codigo)}/enviar`, {});
    if (!r.ok) return avisarErroApi(r, "Não foi possível enviar o produto à loja Magento 2");
    Swal.fire({ icon: "success", title: "Enviado à fila da loja", text: r.dados.message, confirmButtonColor: "#3d5170" });
}

// ---------- Histórico (observações) do produto ----------

const LIMITE_OBS = 255;

function historico(p) {
    const $m = janela("Histórico do produto", `${titulo(p)} · observações`, "modal-lg");
    const avisoInserir = avisoPermissao("obs_inserir");
    const avisoExcluir = avisoPermissao("obs_excluir");
    const bloqueio = (aviso) => (aviso ? `data-sem-permissao="${escapar(aviso)}"` : "");
    const filtros = `
        <form class="mb-3 ac-obs-form" onsubmit="return false">
            <div class="form-group mb-1">
                <label for="ac_obs_texto" class="obrigatorio">Nova observação</label>
                <textarea id="ac_obs_texto" class="form-control" rows="3" maxlength="${LIMITE_OBS}" placeholder="Escreva a observação sobre o produto"></textarea>
                <div class="d-flex justify-content-between"><small class="ajuda mb-0">Fica registrada com a data, a hora e o seu usuário.</small><small class="text-muted ac-obs-contador">0/${LIMITE_OBS}</small></div>
                <div class="campo-alerta d-none ac-obs-alerta"></div>
            </div>
            <div class="text-right"><button type="button" class="btn btn-primary ac-obs-gravar" ${bloqueio(avisoInserir)} disabled><i class="fas fa-save mr-1"></i>Gravar</button></div>
        </form>`;
    const usuario = (x) => (x.usuario_nome ? `<div class="grid-titulo">${escapar(x.usuario_nome)}</div><div class="grid-subtitulo">Cód. ${escapar(x.usuario)}</div>` : `Cód. ${escapar(x.usuario)}`);
    let abrindo = true; // o log de consulta (como o desktop) só na abertura da janela, não a cada recarga
    const lista = listaPaginada({
        $m, filtros, url: `/produto/${encodeURIComponent(p.codigo)}/observacoes`,
        params: () => (abrindo ? ((abrindo = false), { registrar: 1 }) : {}), vazio: "Nenhuma observação registrada para este produto.",
        cabecalho: [["Data"], ["Usuário"], ["Observação"], [""]],
        resumo: (d) => `${d.total.toLocaleString("pt-BR")} observaç${d.total === 1 ? "ão" : "ões"}`,
        desenhar: (x) => `<tr><td class="text-nowrap">${dataBr(x.data)}<div class="grid-subtitulo">${escapar(String(x.hora || "").slice(0, 5))}</div></td><td>${usuario(x)}</td>
            <td style="white-space:pre-wrap;word-break:break-word">${escapar(x.observacao)}</td>
            <td class="text-right"><button type="button" class="btn btn-sm btn-outline-danger ac-obs-excluir" data-obs="${escapar(x.codigo)}" data-quando="${escapar(`${dataBr(x.data)} às ${String(x.hora || "").slice(0, 5)}`)}" ${bloqueio(avisoExcluir)} title="Excluir a observação" aria-label="Excluir a observação"><i class="fas fa-trash-alt"></i></button></td></tr>`,
    });
    const $texto = () => $m.find("#ac_obs_texto");
    $m.on("shown.bs.modal", () => $texto().trigger("focus"));
    $m.on("input", "#ac_obs_texto", () => {
        const t = $texto().val();
        $m.find(".ac-obs-contador").text(`${t.length}/${LIMITE_OBS}`);
        $m.find(".ac-obs-alerta").addClass("d-none");
        if (!avisoInserir) $m.find(".ac-obs-gravar").prop("disabled", !t.trim());
    });
    if (avisoInserir) $m.find(".ac-obs-gravar").prop("disabled", false);
    $m.on("click", ".ac-obs-gravar", async function () {
        const texto = $texto().val().trim();
        if (!texto) {
            $m.find(".ac-obs-alerta").removeClass("d-none").text("Informe a observação.");
            return $texto().trigger("focus");
        }
        const $b = $(this).prop("disabled", true);
        const r = await api_requisicao("POST", `/produto/${encodeURIComponent(p.codigo)}/observacoes`, { observacao: texto });
        if (!r.ok) {
            $b.prop("disabled", false);
            return avisarErroApi(r, "Não foi possível gravar a observação");
        }
        $texto().val("").trigger("input");
        lista.recarregar();
    });
    $m.on("click", ".ac-obs-excluir", async function () {
        const obs = $(this).data("obs");
        const linha = $(this).closest("tr");
        const confirmacao = await Swal.fire({
            icon: "question", title: "Excluir observação",
            html: `<p class="mb-2">Tem certeza que deseja excluir a observação de ${escapar($(this).data("quando"))}?</p><p class="small text-muted mb-0" style="white-space:pre-wrap">${escapar(linha.find("td").eq(2).text())}</p>`,
            showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar", confirmButtonColor: "#c0392b",
        });
        if (!confirmacao.isConfirmed) return;
        const r = await api_requisicao("DELETE", `/produto/${encodeURIComponent(p.codigo)}/observacoes/${encodeURIComponent(obs)}`);
        if (!r.ok) return avisarErroApi(r, "Não foi possível excluir a observação");
        lista.recarregar();
    });
}

// ---------- Distribuição em lotes e séries ----------

function abrirLotesSeries(p) {
    abrirTelaFiltrada({
        chave: "lotes_series", rota: "purchase/lot_series",
        condicao: condicaoEm("produto", p.codigo, `${p.codigo} - ${p.descricao || ""}`),
        filtros: { texto: "", setor: "", saldo: "com_saldo", validade: "", divergencia: "" },
    });
}

/*
 * Endereços do produto (Compras > Estoque > Endereços, 1039.01): onde o produto está guardado, por setor de estoque,
 * com mínimo, máximo e o endereço principal em destaque. API GET /vinculo_prod_enderecamento
 * ?produto_id= (só das empresas liberadas). Só consulta: vincular e marcar o principal é no cadastro do endereço.
 */
async function enderecos(p) {
    const $m = janela("Endereços do produto", `${titulo(p)} · onde o produto está guardado`, "modal-lg");
    let lista;
    try { lista = await consultar(`/vinculo_prod_enderecamento?produto_id=${encodeURIComponent(p.codigo)}`); } catch (r) { return falhou($m, r); }
    lista = Array.isArray(lista) ? lista : [];
    const q = (v) => qtd(v, 4);
    // Empresa (filial) do endereço: "1 – MATRIZ MGA"; sem filial gravada, "—"
    const empresa = (e) => e.id_filial ? [e.id_filial, e.filial_nome].filter(Boolean).join(" – ") : "—";
    const linhas = lista.map((v) => {
        const e = v.enderecamento || {};
        return `<tr${v.principal === "S" ? ' class="table-primary"' : ""}>
            <td><a href="${base()}/purchase/addressing/view/${encodeURIComponent(e.codigo)}" class="grid-titulo">${escapar(e.nome)}</a>
                ${v.principal === "S" ? ' <span class="badge badge-primary" title="Endereço principal: o mostrado na separação de pedidos e gravado como local do produto no setor de estoque">Principal</span>' : ""}
                ${e.ativo === false ? ' <span class="badge badge-secondary">Inativo</span>' : ""}
                <div class="grid-subtitulo">${escapar([e.area_descricao, e.setor_descricao].filter(Boolean).join(" / "))}</div></td>
            <td>${escapar(empresa(e))}</td>
            <td class="text-right grid-numero">${q(v.qtd_minima)}</td>
            <td class="text-right grid-numero">${q(v.qtd_maxima)}</td>
        </tr>`;
    });
    $m.find(".modal-body").html(`
        <div class="tela-resumo mb-2">${lista.length.toLocaleString("pt-BR")} endereço${lista.length === 1 ? "" : "s"}</div>
        ${tabela([["Endereço"], ["Empresa"], ["Mínimo", 1], ["Máximo", 1]], linhas, "O produto não está em nenhum endereço das empresas liberadas para você.")}
        <p class="ajuda mt-2 mb-0">Mínimo e máximo na unidade base do produto. O principal é o endereço mostrado na separação de pedidos e gravado como local do produto no setor de estoque (sem principal, vale o primeiro pelo nome); para vincular o produto ou trocar o principal, abra o endereço em Compras &gt; Estoque &gt; Endereços.</p>`);
}

async function lotes(p) {
    if (p.lote_serie === "N") return Swal.fire({ icon: "info", title: "Lotes e séries", text: SEM_LOTE, confirmButtonColor: "#3d5170" });
    const $m = janela("Distribuição em lotes e séries", `${titulo(p)} · saldo por lote/série e setor`);
    let d;
    try { d = await consultar(`/produto/${encodeURIComponent(p.codigo)}/lotes`); } catch (r) { return falhou($m, r); }
    if (d.produto && d.produto.descricao) lembrar({ codigo: p.codigo, descricao: d.produto.descricao, lote_serie: d.controla ? "S" : "N" });
    if (!d.controla) return $m.find(".modal-body").html(`<div class="alert alert-info mb-0">${SEM_LOTE}</div>`);
    const mostraLote = d.tipo_controle !== "S";
    const mostraSerie = d.tipo_controle !== "L";
    const nome = (l) => [mostraLote && l.lote && `Lote ${l.lote}`, mostraSerie && l.serie && `Série ${l.serie}`].filter(Boolean).join(" · ") || "Sem identificação";
    const validade = (l) => (l.validade ? `<span class="${l.vencido ? "text-danger" : ""}">${dataBr(l.validade)}</span>${l.vencido ? ' <span class="badge badge-danger">Vencido</span>' : ""}` : '<span class="text-muted">Sem validade</span>');
    const linhas = d.linhas.map((l) => `<tr><td><div class="grid-titulo">${escapar(nome(l))}</div><div class="grid-subtitulo">Cód. ${escapar(l.id)}${l.fornecedor_nome ? ` · ${escapar(l.fornecedor_nome)}` : ""}${l.ativo === "N" ? ' · <span class="badge badge-secondary">Inativo</span>' : ""}</div></td>
        <td class="text-nowrap">${validade(l)}${l.fabricacao ? `<div class="grid-subtitulo">Fabricação ${dataBr(l.fabricacao)}</div>` : ""}</td>
        <td>${escapar(l.setor_nome || `Setor ${l.setor}`)}<div class="grid-subtitulo">Cód. ${escapar(l.setor)}</div></td>
        <td class="text-right grid-numero">${qtd(l.saldo, 4)} ${escapar(l.unidade)}</td></tr>`);
    $m.find(".modal-body").html(`
        <div class="tela-resumo mb-2">${d.linhas.length.toLocaleString("pt-BR")} linha${d.linhas.length === 1 ? "" : "s"} com saldo · estoque ${qtd(d.total, 4)}</div>
        ${tabela([["Lote / série"], ["Validade"], ["Setor"], ["Saldo", 1]], linhas, "Nenhum lote/série com saldo nas empresas liberadas para você.")}
        <p class="ajuda mt-2 mb-0">Só os setores das empresas liberadas para você. Movimentos, rastreio e lotes sem saldo ficam em Compras &gt; Estoque &gt; Lotes e séries.</p>`);
    $m.find(".modal-footer").prepend('<button type="button" class="btn btn-primary ac-abrir-lotes"><i class="fas fa-external-link-alt mr-1"></i>Abrir em Lotes e séries</button>');
    $m.on("click", ".ac-abrir-lotes", () => abrirLotesSeries(p));
}

/**
 * Liga os cliques do menu. opcoes (opcional): rotulos { acao: "texto" } e acoes { acao: (produto) => {} } trocam o
 * texto e o que o item faz na tela atual (ex.: "Movimentações deste produto" troca a visão na Movimentação de estoque).
 */
export function ligarAcoesProduto({ rotulos = {}, acoes = {} } = {}) {
    Object.assign(ajustes.rotulos, rotulos);
    Object.assign(ajustes.acoes, acoes);
    $(document).on("click", "[data-acao-produto]", function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-produto");
        const p = produtos.get(String($(this).data("codigo"))) || { codigo: $(this).data("codigo") };
        if (ajustes.acoes[acao]) return ajustes.acoes[acao](p);
        switch (acao) {
            case "clientes": clientes(p); break;
            case "fornecedores": fornecedores(p); break;
            case "orcamentos": orcamentos(p); break;
            case "icms": case "ipi": regras(p, acao); break;
            case "movimentacao": movimentacao(p); break;
            case "duplicar": duplicar(p); break;
            case "troca_componente": abrirTrocaComponente(p); break;
            case "estrutura": abrirEstruturaProduto(p, { avisoRelatorios: avisoPermissao("relatorios") }); break;
            case "onde_usado": abrirOndeUsado(p); break;
            case "historico": historico(p); break;
            case "lotes": lotes(p); break;
            case "enderecos": enderecos(p); break;
            case "magento2": enviarMagento2(p); break;
            case "lojaintegrada": abrirVinculoLojaIntegrada("produto", p.codigo, p.descricao); break;
            case "distribuidor": abrirVinculoDistribuidor(p.codigo, p.descricao); break;
            case "commerceplus": abrirVinculoCommerceplus("produto", p.codigo, p.descricao); break;
            case "sisecommerce": abrirVinculoSisEcommerce("produto", p.codigo, p.descricao); break;
            case "tray": abrirVinculoTray("produto", p.codigo, p.descricao); break;
            case "wapstore": abrirVinculoWapstore("produto", p.codigo, p.descricao); break;
            case "balancas": abrirBalancasProduto(p.codigo, p.descricao, avisoPermissao("alterar")); break;
            case "xkeymarketplace": abrirAnunciosXkey("produto", p.codigo, p.descricao); break;
            case "mercos": abrirVinculoMercos("produto", p.codigo, p.descricao); break;
            case "anymarket": abrirVinculoAnyMarket("produto", p.codigo, p.descricao); break;
            case "precode": abrirVinculoPrecode("produto", p.codigo, p.descricao); break;
            case "anexos": location.href = `${base()}/general/products/view/${encodeURIComponent(p.codigo)}#anexos`; break;
            case "destacar": destacar(p); break;
            default: if (!executarAcaoEstoque(acao, p)) executarAcaoComposicao(acao, p); break;
        }
    });
}

/*
 * Destacar / Remover destaque (009.44, DestacarGrid1Click do desktop): alterna cad_prod.DESTACAR_GRID pela API
 * (PUT /produto/:id/destaque, com o histórico no produto). A tela que mostra o produto ouve "produto:destaque"
 * (detail: { codigo, destacado }) para redesenhar a grid e a prévia.
 */
async function destacar(p) {
    const r = await api_requisicao("PUT", `/produto/${encodeURIComponent(p.codigo)}/destaque`,
        // Situação desconhecida (menu aberto por outra tela): a API inverte a gravada
        p.destacar_grid === undefined ? {} : { destacar: p.destacar_grid !== "S" });
    if (!r.ok) return avisarErroApi(r, "Não foi possível destacar o produto");
    lembrar({ codigo: p.codigo, destacar_grid: r.dados.destacar_grid });
    toastr["success"](r.dados.message);
    document.dispatchEvent(new CustomEvent("produto:destaque", { detail: { codigo: p.codigo, destacado: r.dados.destacado } }));
}
