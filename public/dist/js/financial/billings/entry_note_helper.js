import { api_get } from "../../helpers/api/get.js";
import {
  Decimal,
  getDecimal,
  DecimalInterno,
  DecimalToFloat,
} from "../../pages/sales_modules/helper.js";
import { api_post } from "../../helpers/api/post.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { Transmitir } from "./transmitir.js";
import { distribuirLotes, lotesConferem, resumoLotes } from "../../helpers/buscas/lote_serie.js";
import { SetParcelas } from "../../pages/sales_modules/helper_form_sale.js";
import { iniciarOutrasDespesas, valorOutrasDespesas, dadosOutrasDespesas, definirOutrasDespesas } from "./utils/composicao_nota.js";
import { montarEntrada, calcular as calcularImpostos, desenharResumo, resumoDigitado, abrirTributosItem } from "./utils/tributos_nota.js";
import { iniciarPedidoCompra, conferirContexto, linhaPedido, exigePedido, temPedido, perguntarSituacao, ligarPedidoDoXml } from "./utils/pedido_compra_nota.js";
import {
  iniciarImportarXml, conferirContextoXml, impedirRemocao, tributosDoXml, linhaXml, freteSeguroXml, previaSemCalculo, itemParaSalvar, notaParaSalvar, manterParcelas, temXml,
} from "./utils/importar_xml_nota.js";
import { temNfse, problemaDaNfse, desenharFaixa as conferirNfse } from "./utils/importar_nfse_nota.js";
import {
  iniciarCliente, conferirParceiro, ehCliente, rotuloParceiro, notaDeOrigem, exigeOrigem, linhaOrigem, geraParcelas, avisoSemParcelas, clienteParaSalvar,
} from "./utils/cliente_nota.js";
import { iniciarServicos, conferirServicos, aceitaServicos, totaisServicos, servicosParaCalculo, servicosParaSalvar, problemaServicos, mostrarCalculo } from "./utils/servicos_nota.js";
import { linhaIbsCbs } from "./utils/ibscbs_nota.js";
import { linhaCodigo, carregarCodigos, somarRepetido, dataEntradaParaSalvar, problemaDataEntrada } from "./utils/parametros_nota.js";
import { iniciarTextos, linhaTextos, abrirTextosItem, historicoDaParcela } from "./utils/textos_nota.js";
import { iniciarAcoesLote, digitarIbsCbs, atualizarLote, caixaItem, linhaOrdem, podeDigitarTributos, rateioDaParcela, limparRateio, lerValor } from "./utils/acoes_lote_nota.js";

/*
 * Total da nota = o do cálculo de impostos da API (produtos − descontos + outras despesas + IPI, ST, FCP...), o mesmo
 * que a API grava ao salvar; enquanto o cálculo não volta (ou sem os dados para calcular), itens + outras despesas.
 * Ao mudar o total, as parcelas já sugeridas são refeitas.
 */
let totalItensNota = 0;
let totalComImpostos = null;
function atualizarTotalNota() {
  const { frete = 0, seguro = 0 } = freteSeguroXml();
  const servicos = totaisServicos();
  const total = totalComImpostos !== null ? totalComImpostos : totalItensNota + servicos.liquido + valorOutrasDespesas() + frete + seguro;
  $("#total_geral").val(getDecimal(total));
  $("#total_geral_barra").text(DecimalInterno(total, 2));
  // "Total da nota" da transação: as parcelas podem levar só os produtos (P) ou só os serviços (S)
  const parte = servicos.quantidade ? $("#transacao option:selected").attr("data-total_nf") : "";
  const daParcela = parte === "P" ? total - servicos.liquido : parte === "S" ? total - totalItensNota : null;
  if (daParcela === null) $("#total_geral").removeAttr("data-total-parcelas");
  else $("#total_geral").attr("data-total-parcelas", Math.max(0, daParcela).toFixed(2));
}

const descontoDoItem = (p) => (p.descontoTipo === "porcentagem" ? p.preco * p.quantidade * (p.descontoValor / 100) : p.descontoValor) || 0;

/** Itens no formato da API (o mesmo do salvar e do cálculo). */
function itensParaApi() {
  return window.produtosSelecionados.map((p) => ({
    produto_id: p.id, quantidade: p.quantidade, valor_unitario: p.preco, valor_desconto: descontoDoItem(p),
    tributos: p.tributos || tributosDoXml(p, descontoDoItem(p)),
    item_origem: p.origem ? p.origem.item : undefined, ibscbs: p.ibscbs,
  }));
}

/** Corpo do cálculo dos impostos com o que está na tela; null quando ainda falta algo. */
const entradaDoCalculo = () => montarEntrada({
  filial: $("#filial_id").val(), fornecedor: $("#fornecedor_id").val(), cliente: ehCliente(), nota_origem: notaDeOrigem(), transacao: $("#transacao").val(),
  presenca: $("#indicador_presenca").val(), frete: $("#frete").val(), outras: valorOutrasDespesas(),
  valor_frete: freteSeguroXml().frete, valor_seguro: freteSeguroXml().seguro, itens: itensParaApi(), servicos: servicosParaCalculo(),
  emissao: $("#data_emissao").val(),
});

/** Total mudou: refaz as parcelas já sugeridas (as do XML ficam enquanto somarem o total da nota). */
function refazerParcelas() {
  if ($("#forma_pagamento_id").val() && $(".parcelas_valor").length && !manterParcelas()) SetParcelas();
}

/* Cálculo dos impostos (POST /fiscal/impostos) a cada alteração, com espera; só vale a resposta do último pedido. */
let esperaImpostos = null;
let pedidoImpostos = 0;
let calculoPorItem = new Map(); // uniqueKey do item -> impostos do último cálculo (ações em lote)
function recalcularImpostos() {
  clearTimeout(esperaImpostos);
  esperaImpostos = setTimeout(async () => {
    const chaves = window.produtosSelecionados.map((p) => p.uniqueKey);
    const entrada = entradaDoCalculo();
    const numero = ++pedidoImpostos;
    if (!entrada) {
      totalComImpostos = null;
      mostrarCalculo(null);
      desenharResumo("#resumo_impostos", null);
      atualizarTotalNota();
      return;
    }
    const previa = previaSemCalculo(itensParaApi(), valorOutrasDespesas());
    if (previa) {
      // Produto novo do XML ainda não tem código para calcular: os serviços são calculados à parte e somados
      const s = entrada.servicos ? await calcularImpostos({ ...entrada, produtos: [], cabecalho: {} }) : null;
      if (numero !== pedidoImpostos) return;
      const doServico = s && s.ok && s.dados && s.dados.total ? s.dados : null;
      totalComImpostos = previa.total.total + (doServico ? Number(doServico.total.total) || 0 : totaisServicos().liquido);
      mostrarCalculo(doServico && doServico.servicos);
      desenharResumo("#resumo_impostos", { ...previa, ...(doServico ? { servicos: doServico.servicos, total: doServico.total } : {}), doXml: true });
      atualizarTotalNota();
      refazerParcelas();
      return;
    }
    desenharResumo("#resumo_impostos", { carregando: true });
    const r = await calcularImpostos(entrada);
    if (numero !== pedidoImpostos) return;
    if (r.ok && r.dados && r.dados.total) {
      totalComImpostos = Number(r.dados.total.total) || 0;
      calculoPorItem = new Map(((r.dados.produtos && r.dados.produtos.itens) || []).map((i) => [chaves[i.sequencia - 1], i]));
      mostrarCalculo(r.dados.servicos);
      desenharResumo("#resumo_impostos", { ...r.dados, doXml: temXml() });
    } else {
      totalComImpostos = null;
      mostrarCalculo(null);
      const erros = (r.dados && Array.isArray(r.dados.erros) && r.dados.erros.length) ? r.dados.erros : [r.mensagem || "Não foi possível calcular os impostos agora."];
      desenharResumo("#resumo_impostos", { erro: erros.map((e) => $("<div>").text(e).html()).join("<br>") });
    }
    atualizarTotalNota();
    refazerParcelas();
  }, 500);
}

/** Impostos digitados do item: transação de impostos digitados ou permissão 033.19 (senão, o aviso "Acesso Negado"). */
function editarTributosDoItem(index, aoMudar) {
  const produto = window.produtosSelecionados[index];
  if (!produto) return;
  if (!podeDigitarTributos()) return;
  abrirTributosItem({ produto, aoSalvar: (tributos) => { produto.tributos = tributos || undefined; aoMudar(); } });
}

// Tornar produtosSelecionados global
window.produtosSelecionados = [];
let cfopsTransacao = [];

/*
 * Unidade do item (como a nota do desktop): o usuário escolhe entre as unidades do produto, com a padrão de entrada
 * já marcada, e vê o fator e quanto entra no estoque na unidade base (a de fator 1). A API recebe unidade_id e confere
 * a unidade, o fracionável e as casas decimais da quantidade. O custo da listagem é por unidade base: o preço sugerido
 * é o custo × fator da unidade escolhida.
 */
const unidadesDosProdutos = new Map(); // código do produto -> unidades da listagem /produto (padrão de entrada primeiro)
const custoDosProdutos = new Map(); // código do produto -> último custo por unidade base (sem o arredondamento da grid)
const loteDosProdutos = new Map(); // código do produto -> controla lote/série (cad_prod.CONTR_LOTE_SERIE = 'S')

/** Abre a distribuição em lotes/séries do item (modal compartilhado helpers/buscas/lote_serie.js). */
async function distribuirLotesDoItem(index) {
  const item = window.produtosSelecionados[index];
  if (!item || !item.contr_lote_serie) return;
  const lotes = await distribuirLotes({
    produto: { codigo: item.codigo, descricao: item.descricao }, quantidade: item.quantidade, unidade: item.unidade,
    setor: $("#setor_id").val() || 0, entSai: "E", lotes: item.lotes || [],
  });
  if (lotes) {
    item.lotes = lotes;
    if (typeof window.atualizarTabelaProdutosHelper === "function") window.atualizarTabelaProdutosHelper();
  }
}

const qtdTexto = (v) => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 6 });
const escaparHtml = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function unidadeBase(unidades) {
  return (unidades || []).find((u) => Math.abs(Number(u.fator_qtde) - 1) < 1e-7) || null;
}

/** Texto da unidade para a listagem e a grid: "UND (×6,25 M2)". */
function rotuloUnidade(u, unidades) {
  if (!u) return "";
  const base = unidadeBase(unidades);
  const fator = Number(u.fator_qtde) || 1;
  return fator !== 1 && base ? `${u.sigla} (×${qtdTexto(fator)} ${base.sigla})` : u.sigla;
}

function unidadeEscolhida() {
  const opcao = $("#produto-unidade option:selected");
  if (!opcao.length || !opcao.val()) return null;
  return { id: opcao.val() === "nova" ? "nova" : Number(opcao.val()), sigla: String(opcao.data("sigla") || ""), fator_qtde: Number(opcao.data("fator")) || 1, fracionavel: String(opcao.data("fracionavel") || "S") };
}

/** Preenche o seletor de unidade do modal (padrão de entrada marcada, ou a gravada no item ao editar). */
function prepararUnidades(unidades, selecionada) {
  const lista = unidades || [];
  const $sel = $("#produto-unidade");
  $sel.empty();
  if (!lista.length) {
    $sel.append('<option value="">Sem unidade cadastrada</option>').prop("disabled", true);
  } else {
    lista.forEach((u) => {
      const marcas = [u.padr_ent === "S" ? "entrada" : "", u.padr_sai === "S" ? "saída" : ""].filter(Boolean).join(" e ");
      $sel.append($("<option>").val(u.id).text(`${rotuloUnidade(u, lista)}${marcas ? ` · padrão de ${marcas}` : ""}`)
        .attr({ "data-sigla": u.sigla, "data-fator": u.fator_qtde, "data-fracionavel": u.fracionavel }));
    });
    const padrao = lista.find((u) => String(u.id) === String(selecionada)) || lista.find((u) => u.padr_ent === "S") || lista[0];
    $sel.val(String(padrao.id)).prop("disabled", lista.length === 1);
  }
  $sel.data("unidades", lista);
}

/** Fator, conversão para a unidade base e regra de fracionável abaixo do seletor. */
function mostrarConversao() {
  const u = unidadeEscolhida();
  const lista = $("#produto-unidade").data("unidades") || [];
  const base = unidadeBase(lista);
  const quantidade = parseFloat($("#produto-quantidade").val()) || 0;
  const partes = [];
  if (u && base && u.fator_qtde !== 1) {
    partes.push(`1 ${escaparHtml(u.sigla)} = ${qtdTexto(u.fator_qtde)} ${escaparHtml(base.sigla)}.`);
    if (quantidade > 0) partes.push(`Entram no estoque <b>${qtdTexto(quantidade * u.fator_qtde)} ${escaparHtml(base.sigla)}</b> (${qtdTexto(quantidade)} ${escaparHtml(u.sigla)}).`);
  }
  if (u && u.fracionavel === "N") partes.push("Unidade não fracionável: só quantidade inteira.");
  $("#produto-unidade-info").html(partes.join(" ")).prop("hidden", !partes.length);
  $("#produto-quantidade").attr({ step: u && u.fracionavel === "N" ? "1" : "any", min: u && u.fracionavel === "N" ? "1" : "0" });
}

/** Troca de unidade: o preço sugerido acompanha o fator (custo da listagem por unidade base × fator). */
function aoTrocarUnidade() {
  const u = unidadeEscolhida();
  const base = parseFloat($("#produto-preco-base").val()) || 0;
  if (u && base > 0) $("#produto-preco").val(formatarMoedaUnidade(base * u.fator_qtde));
  mostrarConversao();
  calcularTotalProdutoGlobal();
}

function formatarMoedaUnidade(valor) {
  return "R$ " + parseFloat(valor).toFixed(2).replace(".", ",");
}

let calcularTotalProdutoGlobal = () => {};

// Variáveis para armazenar os estados
let estadoEmpresa = null;
let estadoFornecedor = null;

// Função para atualizar o estado do fornecedor a partir do entry_note.js
export function atualizarEstadoFornecedor(estado) {
  estadoFornecedor = estado;
  recalcularImpostos();
  conferirPedidoCompra();
  
  // Quando o fornecedor é atualizado, reaplica os prefixos nos produtos existentes
  if (window.produtosSelecionados && window.produtosSelecionados.length > 0) {
    aplicarPrefixoCFOPaProdutos();
  }
}

/** Fornecedor, empresa ou transação mudou: confere se o XML e o pedido de compra continuam valendo para os itens. */
const conferirPedidoCompra = () => {
  conferirParceiro();
  conferirContextoXml();
  conferirContexto(() => window.atualizarTabelaProdutosHelper());
};

/** Fornecedor do XML: nome, chave Pix e estado, como na escolha pela busca. */
async function definirFornecedor(codigo) {
  const f = await api_get("/fornecedor/" + codigo, {});
  $("#fornecedor_id").val(codigo);
  $("#fornecedor").text(`${codigo} / ${f ? f.nome_fantasia || f.razao_social : ""}`);
  $("#fornecedor_p").text("");
  if (f) {
    $("#chave_pix").val(f.chave_pix);
    atualizarEstadoFornecedor(f.estado);
  }
}

/** Nota do fornecedor: a primeira série de terceiros (modelo 55, se houver), quando a escolhida não é uma delas. */
function escolherSerieDeTerceiros(modelo = "55") {
  const daTela = $("#serie option").map((_, o) => o.value).get().map((c) => numeracaoSeries.get(c)).filter(Boolean);
  const deTerceiros = (s) => String(s.origem || "").trim().toUpperCase() === "T";
  const atual = numeracaoSeries.get(String($("#serie").val() || ""));
  if (atual && deTerceiros(atual)) return;
  const serie = daTela.find((s) => deTerceiros(s) && String(s.modelo) === modelo) || daTela.find(deTerceiros);
  if (serie) $("#serie").val(String(serie.codigo)).trigger("change");
  else toastr.warning("A transação não tem série de terceiros: confira a série da nota.");
}

// Função para buscar o estado da empresa
async function buscarEstadoEmpresa(filialId) {
  try {
    const response = await api_get("/empresa/" + filialId, {});
    if (response && response.estado) {
      estadoEmpresa = response.estado;
      
      // Quando a empresa é atualizada, reaplica os prefixos nos produtos existentes
      if (window.produtosSelecionados && window.produtosSelecionados.length > 0) {
        aplicarPrefixoCFOPaProdutos();
      }
    }
  } catch (error) {
    console.error("Erro ao buscar estado da empresa:", error);
  }
}

// Função para determinar o prefixo do CFOP baseado nos estados
function determinarPrefixoCFOP() {
  if (!estadoEmpresa || !estadoFornecedor) {
    return "";
  }
  
  if (estadoEmpresa === estadoFornecedor) {
    return "1."; // Mesmo estado
  } else if (estadoEmpresa === "EX" || estadoFornecedor === "EX") {
    return "3."; // Estado EX
  } else {
    return "2."; // Estados diferentes
  }
}

// Função para obter o CFOP com prefixo baseado nos estados
function getCfopComPrefixo(cfopNumero) {
  if (!cfopNumero) return "";
  
  const prefixo = determinarPrefixoCFOP();
  if (!prefixo) return cfopNumero.toString();
  
  // Remove qualquer prefixo existente
  const cfopLimpo = cfopNumero.toString().replace(/^[123]\./, "");
  return prefixo + cfopLimpo;
}

// Função para aplicar o prefixo aos CFOPs dos produtos
function aplicarPrefixoCFOPaProdutos() {
  const prefixo = determinarPrefixoCFOP();
  
  if (!prefixo) {
    return;
  }
  
  let modificados = 0;
  
  window.produtosSelecionados.forEach(produto => {
    if (produto.cfop && produto.cfop.toString().trim() !== "") {
      // Remove qualquer prefixo existente e aplica o novo
      const cfopLimpo = produto.cfop.toString().replace(/^[123]\./, "");
      const novoCfop = prefixo + cfopLimpo;
      
      if (produto.cfop !== novoCfop) {
        produto.cfop = novoCfop;
        modificados++;
      }
    }
  });
  
  if (modificados > 0) {
    // Atualiza a tabela para mostrar os CFOPs com prefixo
    atualizarTabelaProdutos();
  }
}

$(document).ready(function () {
  window.produtosSelecionados = [];
  let tabelasPreco = [];
  let tabelaPrecoSelecionada = null;

  function init() {
    window.produtosSelecionados = [];
    configurarEventos();
    const cfops = () => cfopsTransacao.map((c) => ({ valor: getCfopComPrefixo(c.cfop), texto: [getCfopComPrefixo(c.cfop), c.descricao || c.nome].filter(Boolean).join(" - ") }));
    iniciarServicos({ aoMudar: atualizarTabelaProdutos, cfops });
    iniciarCliente({ cfop: cfopPadrao, aoMudar: atualizarTabelaProdutos, aoTrocarEstado: (uf) => { limparRateio(); atualizarEstadoFornecedor(uf); } });
    iniciarAcoesLote({
      aoMudar: atualizarTabelaProdutos, cliente: ehCliente, calculo: (p) => calculoPorItem.get(p.uniqueKey),
      cfops, geraParcelas,
    });
    iniciarTextos({ cliente: ehCliente });
    iniciarPedidoCompra({ cfop: cfopPadrao, aoMudar: atualizarTabelaProdutos, SetParcelas });
    iniciarImportarXml({
      definirFornecedor, escolherSerie: escolherSerieDeTerceiros, definirOutras: definirOutrasDespesas, aoMudar: atualizarTabelaProdutos, SetParcelas,
      ligarPedido: (cabecalho, contexto) => ligarPedidoDoXml(cabecalho, contexto, SetParcelas),
      entrada: entradaDoCalculo,
    });
    // Outras despesas (digitadas ou pela composição): refaz o total e, com a forma de pagamento escolhida, as parcelas
    let espera = null;
    iniciarOutrasDespesas({
      aoMudar: () => {
        atualizarTotalNota();
        recalcularImpostos();
        clearTimeout(espera);
        espera = setTimeout(() => {
          refazerParcelas();
        }, 600);
      },
    });
  }

  function configurarEventos() {
    $("#btn-adicionar-produto").off("click").on("click", abrirModalProdutos);

    $("#filtro-pesquisa").off("keyup").on("keyup", function (e) {
      if (e.key === "Enter") {
        filtrarProdutos();
      }
    });

    $("#btn-pesquisar").off("click").on("click", filtrarProdutos);

    $(
      "#produto-quantidade, #produto-preco, #produto-desconto-tipo, #produto-desconto-valor",
    ).off("input").on("input", calcularTotalProduto);
    $("#produto-quantidade").on("input", mostrarConversao);
    $("#produto-unidade").off("change").on("change", aoTrocarUnidade);
    calcularTotalProdutoGlobal = calcularTotalProduto;

    $("#btn-confirmar-produto").off("click").on("click", function () {
      const btn = $(this);
      if (btn.prop("disabled")) return;
      btn.prop("disabled", true);

      if (adicionarProduto() === false) {
        btn.prop("disabled", false);
        return;
      }
      $("#modal-quantidade-preco").modal("hide");

      setTimeout(() => {
        btn.prop("disabled", false);
      }, 500);
    });

    // Limpa o índice de edição ao fechar o modal sem confirmar
    $("#modal-quantidade-preco").off("hidden.bs.modal").on("hidden.bs.modal", function () {
      $("#btn-confirmar-produto").removeData("editando-index");
      $("#btn-confirmar-produto").prop("disabled", false);
    });

    $(".modal").off("show.bs.modal").on("show.bs.modal", function () {
      $(".modal").not($(this)).modal("hide");
    });
  }

  function abrirModalProdutos() {
    $("#modal-produtos").modal("show");
    filtrarProdutos();
  }

  function filtrarProdutos() {
    // Destruir a tabela existente se já foi inicializada
    if ($.fn.DataTable.isDataTable("#tabela-selecao-produtos")) {
      $("#tabela-selecao-produtos").DataTable().destroy();
    }

    // Configuração do DataTable
    var params = {
      responsive: true,
      lengthChange: true,
      pageLength: 10,
      autoWidth: false,
      ordering: true,
      language: {
        url: "//cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json",
      },
      searching: true,
      processing: true,
      serverSide: true,
      columnDefs: [
        { responsivePriority: 1, targets: 0 },
        { responsivePriority: 2, targets: 1 },
        { responsivePriority: 3, targets: 2 },
        { responsivePriority: 4, targets: 3 },
      ],
      lengthMenu: [
        [10, 25, 50],
        [10, 25, 50],
      ],
      aaSorting: [[0, "desc"]],
      ajax: async (data, callback) => {
        var column_to_order = "";
        if (data.order[0].column == 0) column_to_order = "codigo";
        if (data.order[0].column == 1) column_to_order = "descricao";
        if (data.order[0].column == 2) column_to_order = "preco_venda";
        if (data.order[0].column == 3) column_to_order = "estoque_atual";

        const selectedOption = $("#transacao option:selected");
        const transacaoData = selectedOption.data();
        let charArray = transacaoData.tipos_prod
          ? transacaoData.tipos_prod.split("")
          : [];
        let tipos_prod = [];
        $.each(charArray, function (index, char) {
          if (char == "S") tipos_prod.push(index);
        });

        var params_get = {
          offset: data.start,
          limit: data.length,
          ordem: JSON.stringify([
            { campo: column_to_order, ordem: data.order[0].dir },
          ]),
          texto: data.search.value,
          ativo: "S",
          tipos_prod: tipos_prod,
        };

        try {
          const response = await api_get("/produto/", params_get);

          const objs = [];

          if (response && Array.isArray(response.data)) {
            $.each(response.data, function (index, value) {
              // Unidades do produto (padrão de entrada primeiro), usadas no modal de quantidade
              unidadesDosProdutos.set(String(value.codigo), Array.isArray(value.unidades) ? value.unidades : []);
              custoDosProdutos.set(String(value.codigo), Number(value.ult_custo) || 0);
              loteDosProdutos.set(String(value.codigo), String(value.contr_lote_serie || "").toUpperCase() === "S");
              const entrada = value.unidade_entrada || (value.unidades || [])[0];
              let obj = [];
              obj.push(value.codigo);
              obj.push(value.descricao);
              obj.push(formatarMoeda(value.ult_custo));
              obj.push(value.estoque_atual ?? value.estoque ?? 0);
              obj.push(entrada ? rotuloUnidade(entrada, value.unidades) : (value.unidade || "UN"));

              objs.push(obj);
            });
          }

          var json_data = {
            draw: data.draw,
            recordsTotal: response.total,
            recordsFiltered: response.total,
            data: objs,
          };

          callback(json_data);
        } catch (error) {
          console.error("[ENTRY_NOTE FRONT] Erro ao carregar produtos:", error);
          toastr.error("Erro ao carregar produtos");

          callback({
            draw: data.draw,
            recordsTotal: 0,
            recordsFiltered: 0,
            data: [],
          });
        }
      },
      columns: [
        { title: "Código" },
        { title: "Descrição" },
        { title: "Custo" },
        { title: "Estoque" },
        { title: "Unidade de entrada" },
      ],
      createdRow: function (row, data, dataIndex) {
        $(row).css("cursor", "pointer");
        $(row).hover(
          function () {
            $(this).addClass("bg-light");
          },
          function () {
            $(this).removeClass("bg-light");
          },
        );
      },
      initComplete: function () {
        $("#tabela-selecao-produtos tbody").off("click", "tr").on("click", "tr", function () {
          const rowData = $("#tabela-selecao-produtos")
            .DataTable()
            .row(this)
            .data();

          if (!rowData) return;

          const produto = {
            id: rowData[0],
            codigo: rowData[0],
            descricao: rowData[1],
            preco_venda: custoDosProdutos.has(String(rowData[0])) ? custoDosProdutos.get(String(rowData[0])) : parseFloat(
              rowData[2].replace(/[^\d,]/g, "").replace(",", "."),
            ),
            estoque_atual: rowData[3],
            unidades: unidadesDosProdutos.get(String(rowData[0])) || [],
          };

          abrirModalQuantidadePreco(produto, produto.preco_venda);
        });
      },
    };

    $("#tabela-selecao-produtos").DataTable(params);
  }

  function abrirModalQuantidadePreco(produto, precoTabela) {
    $("#modal-produtos").modal("hide");

    $("#produto-id").val(produto.id);
    $("#produto-codigo").val(produto.codigo);
    $("#produto-descricao").val(produto.descricao);
    prepararUnidades(produto.unidades, null);
    $("#produto-preco, #produto-unidade").prop("readonly", false);
    // Custo da listagem por unidade base; o preço sugerido é na unidade escolhida (× fator)
    $("#produto-preco-base").val(precoTabela);
    const unidade = unidadeEscolhida();

    $("#produto-quantidade").val(1).focus();
    $("#produto-preco").val(formatarMoeda(precoTabela * (unidade ? unidade.fator_qtde : 1)));
    mostrarConversao();
    $("#produto-desconto-tipo").val("porcentagem");
    $("#produto-desconto-valor").val("0");

    calcularTotalProduto();
    $("#modal-quantidade-preco").modal("show");
  }

  function calcularTotalProduto() {
    const quantidade = parseFloat($("#produto-quantidade").val()) || 0;
    const preco =
      parseFloat(
        $("#produto-preco")
          .val()
          .replace(/[^\d,]/g, "")
          .replace(",", "."),
      ) || 0;
    const tipoDesconto = $("#produto-desconto-tipo").val();
    const valorDesconto =
      parseFloat(
        $("#produto-desconto-valor")
          .val()
          .replace(/[^\d,]/g, "")
          .replace(",", "."),
      ) || 0;

    let desconto = 0;
    let total = quantidade * preco;

    if (tipoDesconto === "porcentagem") {
      desconto = total * (valorDesconto / 100);
    } else {
      desconto = valorDesconto;
    }

    total -= desconto;

    $("#produto-total").val(formatarMoeda(total));
  }

  /** CFOP do item novo: o primeiro da transação (campo "cfop", ex.: "101"), com o prefixo dos estados. */
  function cfopPadrao() {
    const [primeiro] = cfopsTransacao;
    return getCfopComPrefixo(primeiro && typeof primeiro === "object" ? primeiro.cfop : primeiro || "");
  }

  function adicionarProduto() {
    // Unidade não fracionável só aceita quantidade inteira (a API confere também as casas decimais da transação/empresa)
    const unidadeItem = unidadeEscolhida();
    const qtdDigitada = parseFloat($("#produto-quantidade").val()) || 0;
    if (unidadeItem && unidadeItem.fracionavel === "N" && !Number.isInteger(qtdDigitada)) {
      Swal.fire("Quantidade inválida", `A unidade ${escaparHtml(unidadeItem.sigla)} não é fracionável: informe uma quantidade inteira.`, "warning");
      return false;
    }
    const cfopComPrefixo = cfopPadrao();

    const produto = {
      uniqueKey: Date.now() + '_' + Math.random(), // Chave única para cada linha
      id: $("#produto-id").val(),
      codigo: $("#produto-codigo").val(),
      descricao: $("#produto-descricao").val(),
      unidades: $("#produto-unidade").data("unidades") || [],
      unidade_id: (unidadeEscolhida() || {}).id || null,
      unidade: (unidadeEscolhida() || {}).sigla || "",
      fator_qtde: (unidadeEscolhida() || {}).fator_qtde || 1,
      quantidade: parseFloat($("#produto-quantidade").val()) || 0,
      preco:
        parseFloat(
          $("#produto-preco")
            .val()
            .replace(/[^\d,]/g, "")
            .replace(",", "."),
        ) || 0,
      descontoTipo: $("#produto-desconto-tipo").val(),
      descontoValor:
        parseFloat(
          $("#produto-desconto-valor")
            .val()
            .replace(/[^\d,]/g, "")
            .replace(",", "."),
        ) || 0,
      total:
        parseFloat(
          $("#produto-total")
            .val()
            .replace(/[^\d,]/g, "")
            .replace(",", "."),
        ) || 0,
      cfop: cfopComPrefixo, // CFOP completo com prefixo (ex: "1.101")
      contr_lote_serie: loteDosProdutos.get(String($("#produto-id").val())) === true,
      lotes: [],
    };

    // Sempre adiciona como nova linha, permitindo o mesmo produto com qtde/preço diferentes
    // A validação de duplicidade (ver_repetido) é feita pela API ao salvar e também aqui na interface
    const indexEdicao = $("#btn-confirmar-produto").data("editando-index");
    if (typeof indexEdicao !== 'undefined' && indexEdicao !== null && indexEdicao !== '') {
      // Modo edição: substitui o item pelo índice
      
      // Validação: ao editar, não pode escolher um produto que já exista em OUTRA linha
      if (window.empresaVerRepetido === 'S') {
        const indexExistente = window.produtosSelecionados.findIndex(p => p.id == produto.id);
        if (indexExistente !== -1 && indexExistente !== indexEdicao) {
          Swal.fire("Produto Duplicado", "Este produto já foi adicionado na nota e não é permitido repeti-lo.", "error");
          return;
        }
      }

      const anterior = window.produtosSelecionados[indexEdicao];
      produto.uniqueKey = anterior.uniqueKey;
      // Lotes já distribuídos continuam no item (mesmo produto); se a quantidade mudou, a grid pede para revisar
      if (anterior.id == produto.id) {
        produto.contr_lote_serie = produto.contr_lote_serie || !!anterior.contr_lote_serie;
        produto.lotes = anterior.lotes || [];
        // Preço com mais de duas casas (o do pedido, por exemplo) só muda se o campo foi alterado
        if (produto.unidade_id === anterior.unidade_id && produto.preco === Number(Number(anterior.preco).toFixed(2))) produto.preco = anterior.preco;
        if (anterior.xml) {
          produto.xml = anterior.xml;
          produto.cfop = anterior.cfop;
        }
        for (const campo of ["tributos", "ordem_compra", "item_ordem_compra", "marcado", "complemento", "observacoes", "ibscbs"]) if (anterior[campo] !== undefined) produto[campo] = anterior[campo];
        if (anterior.pedido || anterior.origem) {
          if (anterior.pedido) produto.pedido = anterior.pedido;
          if (anterior.origem) {
            produto.origem = anterior.origem;
            produto.cfop = anterior.cfop;
          }
          // Desconto do pedido ou da nota de origem acompanha a quantidade, se não foi alterado
          if (produto.descontoTipo === "valor" && anterior.descontoTipo === "valor" && produto.descontoValor === anterior.descontoValor && anterior.quantidade > 0) {
            produto.descontoValor = Math.round((anterior.descontoValor / anterior.quantidade) * produto.quantidade * 100) / 100;
          }
        }
      }
      window.produtosSelecionados[indexEdicao] = produto;
      $("#btn-confirmar-produto").removeData("editando-index");
    } else {
      // Modo adição: verifica duplicidade
      if (window.empresaVerRepetido === 'S') {
        const produtoExistente = window.produtosSelecionados.find(p => p.id == produto.id);
        if (produtoExistente && somarRepetido(produtoExistente, produto)) {
          toastr.info(`Quantidade somada ao item que já estava na nota: ${qtdTexto(produtoExistente.quantidade)} ${escaparHtml(produtoExistente.unidade)}.`);
          atualizarTabelaProdutos();
          const indiceSomado = window.produtosSelecionados.indexOf(produtoExistente);
          if (produtoExistente.contr_lote_serie && !lotesConferem(produtoExistente.lotes, produtoExistente.quantidade)) {
            $("#modal-quantidade-preco").one("hidden.bs.modal", () => distribuirLotesDoItem(indiceSomado));
          }
          return;
        }
        if (produtoExistente) {
          Swal.fire("Produto Duplicado", "Este produto já foi adicionado na nota e não é permitido repeti-lo.", "error");
          return;
        }
      }

      window.produtosSelecionados.push(produto);
    }

    atualizarTabelaProdutos();

    // Produto com lote/série: abre a distribuição assim que o modal da quantidade fechar
    const indice = typeof indexEdicao !== "undefined" && indexEdicao !== null && indexEdicao !== "" ? indexEdicao : window.produtosSelecionados.length - 1;
    if (produto.contr_lote_serie && !lotesConferem(produto.lotes, produto.quantidade)) {
      $("#modal-quantidade-preco").one("hidden.bs.modal", () => distribuirLotesDoItem(indice));
    }
  }

  function atualizarTabelaProdutos() {
    conferirNfse();
    const tbody = $("#lista-produtos");
    tbody.empty();

    let totalGeral = 0;
    let totalBruto = 0;
    let totalDesconto = 0;

    window.produtosSelecionados.forEach((produto, index) => {
      const tr = $("<tr>").attr("data-index", index);

      const desconto =
        produto.descontoTipo === "porcentagem"
          ? produto.preco * produto.quantidade * (produto.descontoValor / 100)
          : produto.descontoValor;

      const total = produto.preco * produto.quantidade - desconto;
      totalGeral += total;
      totalBruto += produto.preco * produto.quantidade;
      totalDesconto += desconto;

      // Criar select de CFOP se houver mais de um CFOP disponível
      let cfopCell;
      if (cfopsTransacao.length > 1) {
        let selectHtml = `<select class="form-control form-control-sm cfop-select" data-index="${index}">`;
        // CFOP do XML fora da lista da transação (ou deixado para a regra fiscal): aparece como está no item
        const cfopDoItem = String(produto.cfop || "").replace(/^[123]\./, "");
        if (produto.xml && !cfopsTransacao.some((c) => String(c.cfop) === cfopDoItem)) {
          selectHtml += `<option value="${escaparHtml(produto.cfop || "")}" selected>${escaparHtml(produto.cfop || "Pela regra")}</option>`;
        }
        cfopsTransacao.forEach((cfopObj) => {
          const cfopNumero = cfopObj.cfop; // Valor do CFOP (ex: "101")
          
          // Aplica o prefixo ao CFOP para exibição no select
          const cfopComPrefixo = getCfopComPrefixo(cfopNumero);
          
          // Para comparação, usa o cfop do produto (já com prefixo) mas remove o prefixo para comparar com o número base
          const cfopAtualSemPrefixo = produto.cfop ? produto.cfop.toString().replace(/^[123]\./, "") : "";
          const selected = cfopAtualSemPrefixo === cfopNumero.toString() ? "selected" : "";
          
          selectHtml += `<option value="${cfopComPrefixo}" ${selected}>${cfopComPrefixo}</option>`;
        });
        selectHtml += "</select>";
        cfopCell = selectHtml;
      } else if (cfopsTransacao.length === 1) {
        const cfopObj = cfopsTransacao[0];
        // Mostra o CFOP com o prefixo aplicado
        cfopCell = produto.cfop || (produto.xml ? "Pela regra" : getCfopComPrefixo(cfopObj.cfop));
      } else {
        cfopCell = (produto.xml && escaparHtml(produto.cfop)) || "-";
      }

      tr.append(`<td class="grid-numero">${caixaItem(produto, index)}${produto.codigo}</td>`);
      const tdDescricao = $("<td>").text(produto.descricao).append(linhaCodigo(produto)).append(linhaTextos(produto)).append(linhaXml(produto)).append(linhaPedido(produto)).append(linhaOrigem(produto)).append(linhaOrdem(produto));
      if (produto.contr_lote_serie) {
        const ok = lotesConferem(produto.lotes, produto.quantidade);
        $("<div>").addClass("mt-1").append(
          $("<button>").attr({ type: "button", title: "Lotes e séries do item" })
            .addClass(`btn btn-sm ${ok ? "btn-outline-secondary" : "btn-outline-danger"}`)
            .html(`<i class="fas fa-layer-group mr-1"></i>${ok ? "Lotes" : "Distribuir em lotes"}`)
            .on("click", () => distribuirLotesDoItem(index)),
          ok ? $("<span>").addClass("grid-subtitulo ml-2").text(resumoLotes(produto.lotes))
            : $("<span>").addClass("text-danger small ml-2").text(produto.lotes && produto.lotes.length ? "a soma dos lotes não confere com a quantidade" : "obrigatório: o produto controla lote/série"),
        ).appendTo(tdDescricao);
      }
      if (produto.tributos) {
        $("<div>").addClass("grid-subtitulo").append(
          $("<span>").addClass("badge badge-light border mr-1").text("Impostos digitados"),
          $("<span>").text(resumoDigitado(produto.tributos)),
        ).appendTo(tdDescricao);
      }
      if (produto.ibscbs) $("<div>").html(linhaIbsCbs(produto.ibscbs)).appendTo(tdDescricao);
      tr.append(tdDescricao);
      tr.append(`<td class="text-center">${cfopCell}</td>`);
      const base = unidadeBase(produto.unidades);
      const conversao = Number(produto.fator_qtde) !== 1 && base
        ? `<div class="grid-subtitulo">${qtdTexto(produto.quantidade * produto.fator_qtde)} ${escaparHtml(base.sigla)} no estoque</div>` : "";
      tr.append(
        `<td class="text-right grid-numero">${qtdTexto(produto.quantidade)} ${escaparHtml(produto.unidade)}${conversao}</td>`,
      );
      tr.append(`<td class="text-right grid-numero">${formatarMoeda(produto.preco)}</td>`);
      tr.append(
        `<td class="text-right grid-numero">${
          produto.descontoTipo === "porcentagem"
            ? produto.descontoValor + "%"
            : "-"
        }</td>`,
      );
      tr.append(`<td class="text-right grid-numero">${formatarMoeda(desconto)}</td>`);
      tr.append(`<td class="text-right grid-numero font-weight-bold">${formatarMoeda(total)}</td>`);

      const btnEditar = $("<button>")
        .attr({ type: "button", title: "Editar item" })
        .addClass("btn btn-sm btn-light mr-1")
        .html('<i class="fas fa-pen text-primary"></i>')
        .click(() => editarProduto(index));

      const btnTributos = $("<button>")
        .attr({ type: "button", title: "Impostos digitados do item" })
        .addClass("btn btn-sm btn-light mr-1")
        .html(`<i class="fas fa-percent ${produto.tributos ? "text-warning" : "text-secondary"}"></i>`)
        .click(() => editarTributosDoItem(index, atualizarTabelaProdutos));

      const btnRemover = $("<button>")
        .attr({ type: "button", title: "Remover item" })
        .addClass("btn btn-sm btn-light")
        .html('<i class="fas fa-trash text-danger"></i>')
        .click(() => removerProduto(index));

      const maisAcoes = $(`<div class="btn-group"><button type="button" class="btn btn-sm btn-light dropdown-toggle" data-toggle="dropdown" data-boundary="window" aria-haspopup="true" aria-expanded="false" title="Mais ações" aria-label="Mais ações do item"></button>
        <div class="dropdown-menu dropdown-menu-right"><a class="dropdown-item" href="#" data-item-acao="textos">Complemento e observações</a><a class="dropdown-item" href="#" data-item-acao="ibscbs">IBS/CBS</a></div></div>`)
        .on("click", "[data-item-acao]", function (e) {
          e.preventDefault();
          if (this.dataset.itemAcao === "textos") abrirTextosItem(produto, atualizarTabelaProdutos);
          else digitarIbsCbs([produto], { titulo: "IBS/CBS do item", descricao: `${produto.codigo} - ${produto.descricao}` });
        });

      tr.append($("<td>").addClass("text-right text-nowrap").append(btnEditar).append(btnTributos).append(btnRemover).append(maisAcoes));
      tbody.append(tr);
    });

    // Adicionar evento de change nos selects de CFOP
    $(".cfop-select").on("change", function () {
      const index = $(this).data("index");
      const novoCfop = $(this).val(); // Já vem com o prefixo (ex: "1.101")
      if (window.produtosSelecionados[index]) {
        window.produtosSelecionados[index].cfop = novoCfop;
      }
    });

    atualizarLote();
    carregarCodigos(window.produtosSelecionados, atualizarTabelaProdutos);
    totalItensNota = totalGeral;
    atualizarTotalNota();
    recalcularImpostos();

    // Resumo lateral e barra de ações
    const servicos = totaisServicos();
    $("#itens_count").text(window.produtosSelecionados.length);
    $("#resumo_itens").text(window.produtosSelecionados.length + servicos.quantidade);
    $("#resumo_bruto").text(DecimalInterno(totalBruto + servicos.bruto, 2));
    $("#resumo_desconto").text(DecimalInterno(totalDesconto + servicos.desconto, 2));
  }

  function editarProduto(index) {
    const produto = window.produtosSelecionados[index];

    $("#produto-id").val(produto.id);
    $("#produto-codigo").val(produto.codigo);
    $("#produto-descricao").val(produto.descricao);
    prepararUnidades(produto.unidades, produto.unidade_id);
    // Base do preço sugerido ao trocar a unidade: o preço digitado dividido pelo fator da unidade do item
    $("#produto-preco-base").val(produto.preco / (Number(produto.fator_qtde) || 1));

    $("#produto-quantidade").val(produto.quantidade);
    $("#produto-preco").val(formatarMoeda(produto.preco));
    $("#produto-desconto-tipo").val(produto.descontoTipo);
    $("#produto-desconto-valor").val(String(produto.descontoValor).replace(".", ","));

    // Devolução em que a transação não deixa mudar o preço: a API recusa outro valor
    const travado = !!(produto.origem && produto.origem.travado);
    $("#produto-preco").prop("readonly", travado).attr("title", travado ? "A transação não permite mudar o preço na devolução" : "");
    if (travado) $("#produto-unidade").prop("disabled", true);

    // Armazena o índice de edição para que adicionarProduto saiba que é uma edição
    $("#btn-confirmar-produto").data("editando-index", index);
    mostrarConversao();

    calcularTotalProduto();
    $("#modal-quantidade-preco").modal("show");
  }

  function removerProduto(index) {
    if (impedirRemocao(window.produtosSelecionados[index])) return;
    window.produtosSelecionados.splice(index, 1);
    atualizarTabelaProdutos();
  }

  function formatarNumero(valor, decimais = 2) {
    return parseFloat(valor).toFixed(decimais).replace(".", ",");
  }

  function formatarMoeda(valor) {
    return (
      "R$ " +
      parseFloat(valor)
        .toFixed(2)
        .replace(".", ",")
        .replace(/(\d)(?=(\d{3})+\,)/g, "$1.")
    );
  }

  window.verificarProdutosDuplicadosPorEmpresa = function() {
    if (window.empresaVerRepetido === 'S' && window.produtosSelecionados && window.produtosSelecionados.length > 0) {
      let unicos = [];
      let temDuplicado = false;
      window.produtosSelecionados.forEach(p => {
         if (!unicos.find(u => u.id == p.id)) {
            unicos.push(p);
         } else {
            temDuplicado = true;
         }
      });
      if (temDuplicado) {
         window.produtosSelecionados = unicos;
         Swal.fire("Produtos Duplicados Removidos", "A nova empresa selecionada não permite itens repetidos. Os produtos duplicados foram removidos da nota.", "warning");
         atualizarTabelaProdutos();
      }
    }
  };

  // Função pública que será chamada pelo window.atualizarTabelaProdutos
  window.atualizarTabelaProdutosHelper = atualizarTabelaProdutos;

  init();
});

function GetTransacao() {
  const filialId = $("#filial_id").val();

  if (!filialId) {
    $("#transacao").html(
      '<option value="">Selecione uma empresa primeiro</option>',
    );
    return;
  }

  // Busca o estado da empresa quando a filial é selecionada
  buscarEstadoEmpresa(filialId);

  const params = {
    filial: filialId,
    ativo: "S",
    ordem: JSON.stringify([{ campo: "nome", ordem: "asc" }]),
    ent_sai: "E",
  };

  api_get("/transacoes/", params)
    .then((response) => {
      let html = '<option value="">Selecione...</option>';

      if (response.data && response.data.length > 0) {
        const transacoesEntrada = response.data.filter(
          (item) => item.ent_sai === "E",
        );

        if (transacoesEntrada.length > 0) {
          transacoesEntrada.forEach((item) => {
            const series =
              item.series && Array.isArray(item.series) ? item.series : [];

            const dataAttributes = {
              series: series,
              produtos: item.produtos || "S",
              centro_custo: item.centro_custo || null,
              depart: item.depart || null,
              setor: item.setor || null,
              projeto_id: item.projeto_id || null,
              atividade_id: item.atividade_id || null,
              tipos_prod: item.tipos_prod || null,
              gera_financeiro: item.gera_financeiro === "N" ? "N" : "S",
            };

            html += `<option value="${item.codigo}" 
                     data-series='${JSON.stringify(series)}'
                     data-produtos='${dataAttributes.produtos}'
                     data-servicos='${item.servicos === "S" ? "S" : "N"}'
                     data-total_nf='${item.total_nf || "A"}'
                     data-informar_natureza='${item.informar_natu_base_credito_sped === "S" ? "S" : "N"}'
                     data-natureza='${item.natureza_base_credito_sped || ""}'
                     data-centro_custo='${JSON.stringify(dataAttributes.centro_custo)}'
                     data-depart='${JSON.stringify(dataAttributes.depart)}'
                     data-setor='${JSON.stringify(dataAttributes.setor)}'
                     data-projeto='${JSON.stringify(dataAttributes.projeto_id)}'
                     data-atividade='${JSON.stringify(dataAttributes.atividade_id)}'
                     data-tipos_prod='${dataAttributes.tipos_prod}'
                     data-gera_financeiro='${dataAttributes.gera_financeiro}'
                     data-integracao='${item.integracao || "P"}'
                     data-tipo='${item.tipo || ""}'
                     data-cli_for='${item.cli_for || "F"}'
                     data-referenciar='${item.referenciar === "S" ? "S" : "N"}'
                     data-digitar_chave_nf='${item.digitar_chave_nf === "S" ? "S" : "N"}'
                     data-gera_credito='${item.gera_credito || "NAO_GERAR"}'
                     data-situacao_pedido='${item.situacao_pedio || ""}'
                     data-pergunta_custo='${item.tipo === "C" && ["A", "E", "I", "P"].includes(item.custo) && item.perguntar_atualizar_custo_medio === "S" ? "S" : "N"}'
                     data-transf_impostos='${item.transf_impostos === "S" ? "S" : "N"}'>
                     ${item.nome}</option>`;
          });
        } else {
          html +=
            '<option value="" disabled>Nenhuma transação de entrada disponível para esta filial</option>';
        }
      } else {
        html +=
          '<option value="" disabled>Nenhuma transação disponível para esta filial</option>';
      }

      $("#transacao").html(html);
      $("#transacao").trigger("change");
    })
    .catch((error) => {
      console.error("Erro ao carregar transações:", error);
      $("#transacao").html(
        '<option value="" disabled>Erro ao carregar transações</option>',
      );
    });
}

function SetEmpresaDecimal(id) {
  api_get("/empresa/" + id, {}).then((response) => {
    if (response != null) {
      $("#decimal_prod_unit").val(response.decimal_prod_unit);
      $("#decimal_prod_qtde").val(response.decimal_prod_qtde);
      $("#decimal_prod_unit_compras").val(response.decimal_prod_unit_compras);
      $("#decimal_prod_qtde_compras").val(response.decimal_prod_qtde_compras);
      $("#decimal_prod_unit_vendas").val(response.decimal_prod_unit_vendas);
      $("#decimal_prod_qtde_vendas").val(response.decimal_prod_qtde_vendas);
      $("#cobranca_frete").val(response.cobranca_frete);
      $("#indicador_presenca").val(response.indicador_presenca);
      
      // Atualiza o estado da empresa
      if (response.estado) {
        estadoEmpresa = response.estado;
        
        // Reaplica os prefixos nos produtos existentes
        if (window.produtosSelecionados && window.produtosSelecionados.length > 0) {
          aplicarPrefixoCFOPaProdutos();
        }
      }
    }
  });
}

/*
 * Número da nota conforme a numeração da série (NUM_AUTO do desktop, devolvido por GET /transacoes/:id/series):
 * 0 automático (só leitura, definido ao salvar), 2 sugerido e editável, 3 digitado e obrigatório (série de
 * terceiros: o número é o da nota do fornecedor; a API recusa com 422 sem ele e 409 se repetir para o mesmo
 * fornecedor na série). O número vai como numero_nf; a API confere de novo.
 */
const numeracaoSeries = new Map();

function aplicarNumeroSerie() {
  const serie = numeracaoSeries.get(String($("#serie").val() || ""));
  const $campo = $("#campo_numero_nf");
  const $n = $("#numero_nf");
  // Chave da NF-e: só na nota do fornecedor (série de terceiros); na série própria ela sai na transmissão
  const deTerceiros = !!serie && String(serie.origem || "").trim().toUpperCase() === "T";
  $("#campo_chave_nfe").toggleClass("d-none", !deTerceiros);
  if (!deTerceiros) $("#chave_nfe").val("");
  $("#chave_nfe_p").text("");
  if (!serie) {
    $campo.addClass("d-none");
    $n.val("");
    return;
  }
  $campo.removeClass("d-none");
  $("#rotulo_numero_nf").toggleClass("obrigatorio", !!serie.numero_obrigatorio);
  if (!serie.numero_editavel) {
    $n.prop("readonly", true).val("").attr("placeholder", "Automático ao salvar");
    $("#ajuda_numero_nf").text("A série numera sozinha: o número sai ao salvar.");
  } else if (serie.numero_obrigatorio) {
    $n.prop("readonly", false).val("").attr("placeholder", `Número da nota do ${rotuloParceiro()}`);
    $("#ajuda_numero_nf").text("Série de numeração digitada: informe o número da nota.");
  } else {
    $n.prop("readonly", false).val(serie.numero || "").attr("placeholder", "");
    $("#ajuda_numero_nf").text("Número sugerido pela série: pode ser trocado.");
  }
}

$(document).off("change.numero_nf", "#serie").on("change.numero_nf", "#serie", aplicarNumeroSerie);
$(document).off("input.numero_nf", "#numero_nf").on("input.numero_nf", "#numero_nf", function () {
  const limpo = this.value.replace(/\D/g, "");
  if (limpo !== this.value) this.value = limpo;
});

/** Chave de acesso com 44 dígitos e o dígito verificador certo (módulo 11); a API confere de novo. */
function chaveValida(chave) {
  if (!/^\d{44}$/.test(chave)) return false;
  let soma = 0;
  for (let i = 42, peso = 2; i >= 0; i--, peso = peso === 9 ? 2 : peso + 1) soma += Number(chave[i]) * peso;
  const resto = soma % 11;
  return (resto < 2 ? 0 : 11 - resto) === Number(chave[43]);
}

$(document).off("input.chave_nfe", "#chave_nfe").on("input.chave_nfe", "#chave_nfe", function () {
  const chave = this.value.replace(/\D/g, "").slice(0, 44);
  if (chave !== this.value) this.value = chave;
  const completa = chave.length === 44;
  $("#chave_nfe_p").text(completa && !chaveValida(chave) ? "Chave inválida: confira os números." : "");
  // O número da nota está na chave (posições 26 a 34)
  if (completa && chaveValida(chave) && !$("#numero_nf").prop("readonly")) $("#numero_nf").val(Number(chave.slice(25, 34)));
});

async function carregarSeries(transacaoId) {
  const filialId = $("#filial_id").val();

  if (!transacaoId || !filialId) {
    $("#serie").html(
      '<option value="">Selecione uma transação e filial</option>',
    );
    return;
  }

  try {
    const response = await api_get(`/transacoes/${transacaoId}/series`, {
      filial: filialId,
    });

    let html = '<option value="">Selecione uma série...</option>';

    if (response.data && response.data.length > 0) {
      response.data
        .sort((a, b) => a.nome.localeCompare(b.nome))
        .forEach((serie) => {
          numeracaoSeries.set(String(serie.codigo), serie);
          html += `<option value="${serie.codigo}">${serie.nome}</option>`;
        });
    } else {
      html +=
        '<option value="" disabled>Nenhuma série disponível para esta filial</option>';
    }

    $("#serie").html(html);
    aplicarNumeroSerie();
  } catch (error) {
    console.error("Erro ao carregar séries:", error);
    $("#serie").html(
      '<option value="" disabled>Erro ao carregar séries</option>',
    );
  }
}

async function carregarCfopsTransacao(transacaoId) {
  if (!transacaoId) {
    cfopsTransacao = [];
    return;
  }

  try {
    const response = await api_get(`/transacoes/${transacaoId}/cfops`, {});

    if (response.data && Array.isArray(response.data)) {
      cfopsTransacao = response.data;
    } else {
      cfopsTransacao = [];
    }

    // Atualizar a tabela de produtos se já existir
    if (window.produtosSelecionados && window.produtosSelecionados.length > 0) {
      // Reaplica os prefixos com os novos CFOPs
      aplicarPrefixoCFOPaProdutos();
    }
  } catch (error) {
    console.error("Erro ao carregar CFOPs da transação:", error);
    cfopsTransacao = [];
  }
}

$("#transacao").off("change.carregar_dados").on("change.carregar_dados", function () {
  const transacaoId = $(this).val();
  carregarSeries(transacaoId);
  carregarCfopsTransacao(transacaoId);
  atualizarCamposTransacao(transacaoId);
  conferirPedidoCompra();
});

$(document).off("change.configurar_bloco", "#transacao").on("change.configurar_bloco", "#transacao", function () {
  const selectedOption = $(this).find("option:selected");
  const seriesData = selectedOption.data("series");
  const permiteProdutos = selectedOption.data("produtos") === "S";
  // Parcelas (contas a pagar) só quando a transação gera financeiro (transacoes.GERA_FINANCEIRO)
  conferirParceiro();
  conferirServicos();
  const geraFinanceiro = geraParcelas();

  const produtosSection = $("#campo_bloco_produtos");
  const parcelasSection = $("#campo_bloco_parcelas");
  const btnAddProduto = $("#btn-adicionar-produto");

  if (permiteProdutos) {
    produtosSection.removeClass("disabled-section");
    btnAddProduto.prop("disabled", false);
  } else {
    produtosSection.addClass("disabled-section");
    btnAddProduto.prop("disabled", true);
    // Transação só de serviços: os produtos que estavam na nota saem (com XML, o quadro fica à mostra e a nota não salva)
    if (aceitaServicos() && window.produtosSelecionados.length && !temXml()) {
      window.produtosSelecionados = [];
      window.atualizarTabelaProdutosHelper();
      toastr.warning("Os produtos saíram da nota porque a transação escolhida só aceita serviços.");
    }
  }
  produtosSection.toggleClass("d-none", !permiteProdutos && aceitaServicos() && !window.produtosSelecionados.length);
  parcelasSection.toggleClass("disabled-section", !((permiteProdutos || aceitaServicos()) && geraFinanceiro));
  parcelasSection.find(".aviso-sem-financeiro").remove();
  if (selectedOption.val() && !geraFinanceiro) {
    parcelasSection.find(".card-body").prepend(
      `<div class="alert alert-light border aviso-sem-financeiro" style="pointer-events:auto;opacity:1"><i class="fas fa-info-circle mr-1"></i>${avisoSemParcelas()}</div>`,
    );
  }

  let html = '<option value="">Selecione...</option>';

  if (seriesData && Array.isArray(seriesData)) {
    seriesData
      .sort((a, b) => a.nome.localeCompare(b.nome))
      .forEach((serie) => {
        html += `<option value="${serie.codigo}">${serie.nome}</option>`;
      });
  } else {
    html += '<option value="" disabled>Nenhuma série disponível</option>';
  }

  $("#serie").html(html);
});

async function atualizarCamposTransacao(transacaoId) {
  if (!transacaoId) {
    $("#plano_financeiro_id").val("");
    $("#plano_financeiro").text("");
    $("#centro_custo_id").val("");
    $("#centro_custo").text("");
    $("#setor_id").val("");
    $("#setor").text("");
    $("#projeto_id").val("");
    $("#projeto").text("");
    $("#atividade_id").val("");
    $("#atividade").text("");
    return;
  }

  try {
    const selectedOption = $("#transacao option:selected");
    const transacaoData = selectedOption.data();

    if (transacaoData.centro_custo && transacaoData.centro_custo.codigo) {
      $("#plano_financeiro_id").val(transacaoData.centro_custo.codigo);
      $("#plano_financeiro").text(
        `${transacaoData.centro_custo.codigo} / ${
          transacaoData.centro_custo.nome || ""
        }`,
      );
    } else {
      $("#plano_financeiro_id").val("");
      $("#plano_financeiro").text("");
    }

    if (transacaoData.depart && transacaoData.depart.codigo) {
      $("#centro_custo_id").val(transacaoData.depart.codigo);
      $("#centro_custo").text(
        `${transacaoData.depart.codigo} / ${transacaoData.depart.nome || ""}`,
      );
    } else {
      $("#centro_custo_id").val("");
      $("#centro_custo").text("");
    }

    if (transacaoData.setor && transacaoData.setor.codigo) {
      $("#setor_id").val(transacaoData.setor.codigo);
      $("#setor").text(
        `${transacaoData.setor.codigo} / ${transacaoData.setor.nome || ""}`,
      );
    } else {
      $("#setor_id").val("");
      $("#setor").text("");
    }

    if (transacaoData.projeto) {
      api_get("/projeto/" + transacaoData.projeto, { ativo: "S" }).then(
        (response) => {
          $("#projeto_spin").hide();

          if (response != null) {
            $("#projeto_id").val(response.id_projeto);
            $("#projeto").text(
              response.id_projeto + " / " + response.descricao,
            );
          } else {
            $("#projeto_id").val("");
            $("#projeto").text("");
            $("#projeto_p").text("Projeto não encontrado");
          }
        },
      );
    } else {
      $("#projeto_id").val("");
      $("#projeto").text("");
    }

    if (transacaoData.projeto && transacaoData.atividade) {
      api_get("/projeto_atividade/" + transacaoData.atividade, {}).then(
        (response) => {
          $("#atividade_spin").hide();

          if (response != null) {
            $("#atividade_id").val(response.id_atividade);
            $("#atividade").text(
              response.id_atividade + " / " + response.descricao,
            );
          } else {
            $("#atividade_id").val("");
            $("#atividade").text("");
            $("#atividade_p").text("Atividade não encontrada");
          }
        },
      );
    } else {
      $("#atividade_id").val("");
      $("#atividade").text("");
    }
  } catch (error) {
    console.error("Erro ao processar dados da transação:", error);
    $("#plano_financeiro_id").val("");
    $("#plano_financeiro").text("");
    $("#centro_custo_id").val("");
    $("#centro_custo").text("");
    $("#setor_id").val("");
    $("#setor").text("");
  }
}

function SalvarFornecedor() {
  if (!$("#modal-novo_fornecedor").find('input[name="razao_social"]').val()) {
    toastr.error("Preencha o campo Razão Social");
    return;
  }
  if (!$("#modal-novo_fornecedor").find('input[name="telefone"]').val()) {
    toastr.error("Preencha o campo Telefone");
    return;
  }
  if (!$("#modal-novo_fornecedor").find('input[name="email"]').val()) {
    toastr.error("Preencha o campo e-mail");
    return;
  }
  if (!$("#modal-novo_fornecedor").find('input[name="cep"]').val()) {
    toastr.error("Preencha o campo CEP");
    return;
  }
  if (!$("#modal-novo_fornecedor").find('input[name="logradouro"]').val()) {
    toastr.error("Preencha o campo Logradouro");
    return;
  }
  if (!$("#modal-novo_fornecedor").find('input[name="numero"]').val()) {
    toastr.error("Preencha o campo Número");
    return;
  }
  if (!$("#modal-novo_fornecedor").find('input[name="bairro"]').val()) {
    toastr.error("Preencha o campo Bairro");
    return;
  }
  if (!$("#modal-novo_fornecedor").find('input[name="cidade"]').val()) {
    toastr.error("Preencha o campo Cidade");
    return;
  }
  if (!$("#modal-novo_fornecedor").find('select[name="estado"]').val()) {
    toastr.error("Preencha o campo Estado");
    return;
  }

  var body = {
    fis_jur: $("#modal-novo_fornecedor").find('input[name="tipo"]:checked').val(),
    razao_social: $("#modal-novo_fornecedor")
      .find('input[name="razao_social"]')
      .val(),
    nome_fantasia: $("#modal-novo_fornecedor")
      .find('input[name="nome_fantasia"]')
      .val(),
    cnpj: $("#modal-novo_fornecedor").find('input[name="doc"]').val(),
    inscricao: $("#modal-novo_fornecedor")
      .find('input[name="inscricao"]')
      .val(),
    ativo: "S",
    telefone: $("#modal-novo_fornecedor").find('input[name="telefone"]').val(),
    email: $("#modal-novo_fornecedor").find('input[name="email"]').val(),
    cep: $("#modal-novo_fornecedor").find('input[name="cep"]').val(),
    endereco: $("#modal-novo_fornecedor")
      .find('input[name="logradouro"]')
      .val(),
    numero: $("#modal-novo_fornecedor").find('input[name="numero"]').val(),
    bairro: $("#modal-novo_fornecedor").find('input[name="bairro"]').val(),
    complemento: $("#modal-novo_fornecedor")
      .find('input[name="complemento"]')
      .val(),
    cidade: $("#modal-novo_fornecedor").find('input[name="cidade"]').val(),
    estado: $("#modal-novo_fornecedor").find('select[name="estado"]').val(),
    codigo_ibge: $("#modal-novo_fornecedor")
      .find('input[name="codibge"]')
      .val(),
    chave_pix: $("#modal-novo_fornecedor")
      .find('input[name="chave_pix"]')
      .val(),
    pais: 1058,
    regime_tribut: "N",
    ativ_empr: "U",
    contrib: "S",
    suframa: "",
    para_consumo: "N",
    transportadora_id: "0",
    projeto_id: "0",
    cnae: "0",
    atividade_id: "0",
    centro_custo_id: "0",
    depart_id: "0",
    banco: "",
    agencia: "",
    conta: "",
    projetoatividade_ct_receb_split: "N",
  };

  api_post("/fornecedor/", JSON.stringify(body))
    .then((response) => {
      toastr["success"](
        "Fornecedor #" + response.codigo + " salvo.",
        "Sucesso",
      );

      $("#fornecedor_id").val(response.codigo);
      $("#fornecedor").html(response.codigo + " / " + response.nome_fantasia);
      $("#chave_pix").val(response.chave_pix);
      
      // Atualiza o estado do novo fornecedor
      if (response.estado) {
        estadoFornecedor = response.estado;
        
        // Reaplica os prefixos nos produtos existentes
        if (window.produtosSelecionados && window.produtosSelecionados.length > 0) {
          aplicarPrefixoCFOPaProdutos();
        }
      }

      $("#modal-novo_fornecedor").modal("hide");

      resetFormFornecedor();
    })
    .catch((error) => {
      toastr["error"]("Erro na comunicação com a API.");
    });
}

function resetFormFornecedor() {
  $("#modal-novo_fornecedor").find('input[name="razao_social"]').val("");
  $("#modal-novo_fornecedor").find('input[name="nome_fantasia"]').val("");
  $("#modal-novo_fornecedor").find('input[name="doc"]').val("");
  $("#modal-novo_fornecedor").find('input[name="inscricao"]').val("");
  $("#modal-novo_fornecedor").find('input[name="telefone"]').val("");
  $("#modal-novo_fornecedor").find('input[name="email"]').val("");
  $("#modal-novo_fornecedor").find('input[name="cep"]').val("");
  $("#modal-novo_fornecedor").find('input[name="logradouro"]').val("");
  $("#modal-novo_fornecedor").find('input[name="numero"]').val("");
  $("#modal-novo_fornecedor").find('input[name="bairro"]').val("");
  $("#modal-novo_fornecedor").find('input[name="complemento"]').val("");
  $("#modal-novo_fornecedor").find('input[name="cidade"]').val("");
  $("#modal-novo_fornecedor").find('select[name="estado"]').val("");
  $("#modal-novo_fornecedor").find('input[name="codibge"]').val("");
  $("#modal-novo_fornecedor").find('input[name="chave_pix"]').val("");

  $("#modal-novo_fornecedor").find("#tipo_j").click();
}

$("#novoFornecedor_btn").off("click").on("click", SalvarFornecedor);

async function SalvarEntryNote() {
  if ($("#salvar_nota").prop("disabled")) return;
  if (!$("#filial_id").val()) {
    toastr.error("Selecione uma empresa");
    return;
  }

  if (!$("#transacao").val()) {
    toastr.error("Selecione uma transação");
    return;
  }

  if (!$("#serie").val()) {
    toastr.error("Selecione uma série");
    return;
  }

  const numeracao = numeracaoSeries.get(String($("#serie").val() || ""));
  if ((temXml() || temNfse()) && numeracao && String(numeracao.origem || "").trim().toUpperCase() !== "T") {
    toastr.error("A nota veio do XML do fornecedor: escolha uma série de terceiros");
    return;
  }
  if (numeracao && numeracao.numero_obrigatorio && !(Number($("#numero_nf").val()) > 0)) {
    toastr.error("Informe o número da nota (a série é de numeração digitada)");
    $("#numero_nf").trigger("focus");
    return;
  }

  if (!$("#fornecedor_id").val()) {
    toastr.error(`Selecione um ${rotuloParceiro()}`);
    return;
  }

  if (exigeOrigem() && !notaDeOrigem()) {
    toastr.error("Esta transação exige a nota de origem: busque a nota que está sendo devolvida");
    return;
  }

  if (!$("#plano_financeiro_id").val()) {
    toastr.error("Selecione um plano financeiro");
    return;
  }

  if (!$("#setor_id").val() && (window.produtosSelecionados.length || !aceitaServicos())) {
    toastr.error("Selecione um setor de estoque");
    return;
  }

  if (!$("#centro_custo_id").val()) {
    toastr.error("Selecione um centro de custo");
    return;
  }

  const geraFinanceiro = geraParcelas();
  if (geraFinanceiro && !$("#forma_pagamento_id").val()) {
    toastr.error("Selecione uma forma de pagamento");
    return;
  }

  const transacaoPermiteProdutos =
    $("#transacao option:selected").data("produtos") === "S";
  const quantosServicos = totaisServicos().quantidade;
  if (aceitaServicos() && !transacaoPermiteProdutos && window.produtosSelecionados.length) {
    toastr.error("Esta transação só aceita serviços: escolha outra transação para lançar os produtos");
    return;
  }
  if (transacaoPermiteProdutos && window.produtosSelecionados.length === 0 && !quantosServicos) {
    toastr.error(aceitaServicos() ? "Adicione pelo menos um produto ou serviço" : "Adicione pelo menos um produto");
    return;
  }
  if (!transacaoPermiteProdutos && aceitaServicos() && !quantosServicos) {
    toastr.error("Adicione pelo menos um serviço");
    return;
  }
  if (problemaServicos() || problemaDaNfse()) {
    toastr.error(problemaServicos() || problemaDaNfse());
    return;
  }

  conferirPedidoCompra();
  if (exigePedido() && !temPedido()) {
    toastr.error("Esta transação exige um pedido de compra: use Pedido de compra para trazer os itens");
    return;
  }

  // Verifica se os estados foram carregados
  if (!estadoEmpresa) {
    toastr.error("Erro ao carregar estado da empresa. Tente novamente.");
    return;
  }

  if (!estadoFornecedor) {
    toastr.error(`Erro ao carregar o estado do ${rotuloParceiro()}: confira a UF no cadastro e tente novamente.`);
    return;
  }

  // Produtos com lote/série: a soma dos lotes tem de bater com a quantidade (a API confere de novo)
  const semLotes = window.produtosSelecionados.filter((p) => p.contr_lote_serie && !lotesConferem(p.lotes, p.quantidade));
  if (semLotes.length) {
    Swal.fire({
      icon: "warning", title: "Distribua os lotes",
      html: `Os produtos abaixo controlam lote/série: use o botão <b>Distribuir em lotes</b> de cada item.<ul class="text-left mt-2 mb-0">${semLotes.map((p) => `<li>${escaparHtml(p.codigo)} - ${escaparHtml(p.descricao)}</li>`).join("")}</ul>`,
    });
    return;
  }

  if (!$("#data_emissao").val()) {
    toastr.error("Informe a data de emissão");
    $("#data_emissao").trigger("focus");
    return;
  }

  const problemaEntrada = problemaDataEntrada();
  if (problemaEntrada) {
    toastr.error(problemaEntrada);
    $("#data_entrada").trigger("focus");
    return;
  }

  const chaveNfe = $("#chave_nfe").val();
  if (chaveNfe && !chaveValida(chaveNfe)) {
    toastr.error("Chave da NF-e inválida: confira os 44 dígitos");
    $("#chave_nfe").trigger("focus");
    return;
  }

  // Transação com "Perguntar se atualiza o custo médio": a resposta vai com a nota (só serviços não tem custo médio)
  let atualizarCusto;
  if (window.produtosSelecionados.length && $("#transacao option:selected").data("pergunta_custo") === "S") {
    const r = await Swal.fire({
      icon: "question", title: "Atualizar o custo médio?",
      text: "O custo médio dos produtos desta nota, e dos produtos que os usam na composição, será recalculado.",
      showDenyButton: true, showCancelButton: true, confirmButtonText: "Atualizar", denyButtonText: "Não atualizar", cancelButtonText: "Voltar",
    });
    if (!r.isConfirmed && !r.isDenied) return;
    atualizarCusto = r.isConfirmed ? "S" : "N";
  }

  const atualizarPedido = await perguntarSituacao();
  if (atualizarPedido === null) return;

  // Aplica o prefixo aos CFOPs dos produtos antes de salvar (garantia)
  aplicarPrefixoCFOPaProdutos();

  $("#salvar_nota").attr("disabled", true);
  $("#salvar_nota").html(
    '<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Salvando...',
  );

  let totalProdutos = 0;
  let totalDescontos = 0;
  let totalNF = 0;

  window.produtosSelecionados.forEach((produto) => {
    const desconto =
      produto.descontoTipo === "porcentagem"
        ? produto.preco * produto.quantidade * (produto.descontoValor / 100)
        : produto.descontoValor;

    const totalItem = produto.preco * produto.quantidade - desconto;

    totalProdutos += produto.preco * produto.quantidade;
    totalDescontos += desconto;
    totalNF += totalItem;
  });
  // Outras despesas somam no total da nota (a API reparte entre os itens e grava a composição)
  const outrasDespesas = dadosOutrasDespesas();
  totalNF += outrasDespesas.valor_outras_despesas;
  const { frete: freteXml = 0, seguro: seguroXml = 0 } = freteSeguroXml();
  totalNF += freteXml + seguroXml + totaisServicos().liquido;

  let parcelas_seq = $(".parcelas_seq");
  let parcelas_valor = $(".parcelas_valor");
  let parcelas_vencimento = $(".parcelas_vencimento");
  let parcelas_tipo_recebimento = $(".parcelas_tipo_recebimento");

  const dataAtual = new Date();
  const anoAtual = dataAtual.getFullYear();
  const mesAtual = String(dataAtual.getMonth() + 1).padStart(2, "0");
  const diaAtual = String(dataAtual.getDate()).padStart(2, "0");
  const hojeFormatado = `${anoAtual}-${mesAtual}-${diaAtual}`;
  const competencia = `${mesAtual}/${anoAtual}`;

  let parcelas = [];
  for (let i = 0; geraFinanceiro && i < parcelas_seq.length; i++) {
    parcelas.push({
      filial: $("#filial_id").val(),
      documento: $("#serie option:selected").text() + "-",
      fornecedor: $("#fornecedor_id").val(),
      comprador: $("#vendedor_id").val(),
      valor: lerValor(parcelas_valor[i].value),
      rateio: rateioDaParcela(lerValor(parcelas_valor[i].value)),
      vencimento: parcelas_vencimento[i].value,
      centro_custo: $("#plano_financeiro_id").val(),
      serie: $("#serie").val(),
      depart: $("#centro_custo_id").val() || null,
      parcela: parcelas_seq[i].value,
      data_lancamento: hojeFormatado,
      tipo_pagamento: parcelas_tipo_recebimento[i].value,
      historico: historicoDaParcela(parcelas_seq[i].value),
      competencia: competencia,
      id_projeto: $("#projeto_id").val() || null,
    });
  }

  const notaData = {
    codigo: "",
    filial: $("#filial_id").val(),
    serie: $("#serie").val(),
    transacao: $("#transacao").val(),
    ...clienteParaSalvar(),
    codigo_cli_for: $("#fornecedor_id").val(),
    dt_saida_entrada: dataEntradaParaSalvar(),
    data_emissao: $("#data_emissao").val(),
    chave_nfe: chaveNfe || undefined,
    atualizar_custo_medio: atualizarCusto,
    atualizar_situacao_pedido: atualizarPedido,
    depart: $("#centro_custo_id").val() || null,
    centro_custo: $("#plano_financeiro_id").val(),
    setor_id: $("#setor_id").val(),
    vendedor_id: $("#vendedor_id").val(),
    usuario_faturamento_id: $("#vendedor_id").val(),
    observacoes: $("#observacoes").val(),
    data_cadastro: hojeFormatado,
    total_produtos: totalProdutos,
    total_nf: totalNF,
    desc_prod: totalDescontos,
    contas_pagar: parcelas,
    val_prod_manip: totalProdutos - totalDescontos,
    ...outrasDespesas,
    ...notaParaSalvar(),
    ...servicosParaSalvar(),
  };
  // Número da nota: só quando a série deixa digitar (NUM_AUTO 2 ou 3); no automático a API numera
  if (numeracao && numeracao.numero_editavel && Number($("#numero_nf").val()) > 0) notaData.numero_nf = Number($("#numero_nf").val());

  // Corpo único (api/docs/faturamento_app_whatsapp.md): cabeçalho, itens, tributos e contas a pagar gravados
  // numa só transação pela API. Não chamar /prod_notas nem /mvto_tributo depois (duplicaria itens e estoque).
  notaData.itens = window.produtosSelecionados.map((produto) => {
    const desconto =
      produto.descontoTipo === "porcentagem"
        ? produto.preco * produto.quantidade * (produto.descontoValor / 100)
        : produto.descontoValor;
    return {
      produto_id: String(produto.id).startsWith("novo:") ? undefined : produto.id,
      // Item do XML do fornecedor: a API tira dele os impostos e cadastra o produto ou a unidade nova
      ...itemParaSalvar(produto),
      quantidade: produto.quantidade,
      valor_unitario: produto.preco,
      valor_desconto: desconto || 0,
      total: produto.preco * produto.quantidade - (desconto || 0),
      cfop: produto.cfop, // CFOP completo com prefixo (ex: "1.101")
      // Item do pedido de compra: a API confere o saldo e dá baixa
      pedido: produto.pedido ? { codigo: produto.pedido.codigo, item: produto.pedido.item } : undefined,
      // Nota de origem (cliente) e ordem de compra do item
      item_origem: produto.origem ? produto.origem.item : undefined,
      ordem_compra: produto.ordem_compra || undefined,
      item_ordem_compra: produto.item_ordem_compra || undefined,
      // Impostos digitados (033.19 ou transação de impostos digitados); sem eles, a API calcula pela regra
      tributos: produto.tributos || undefined,
      ibscbs: produto.ibscbs || undefined,
      complemento: produto.complemento || undefined,
      observacoes: produto.observacoes || undefined,
      // Unidade escolhida (a API confere se é do produto, o fracionável e as casas decimais)
      unidade_id: produto.unidade_id === "nova" ? undefined : produto.unidade_id || undefined,
      unidade: produto.unidade || undefined,
      // Lotes/séries (produto com controle): a rotina de estoque da API valida, cria o lote novo e grava
      lotes: produto.contr_lote_serie ? (produto.lotes || []).map((l) => ({
        lote_serie_id: l.lote_serie_id || undefined, lote: l.lote, serie: l.serie, validade: l.validade || undefined,
        fabricacao: l.fabricacao || undefined, quantidade: l.quantidade,
      })) : undefined,
    };
  });
  notaData.tributos = {
    indicador_presenca: $("#indicador_presenca").val(),
    frete: $("#frete").val(),
  };
  if (!geraFinanceiro) delete notaData.contas_pagar;

  api_requisicao("POST", "/faturamentos/", notaData)
    .then((resultado) => {
      // 403 com o caminho da permissão (032.01); 422 com a lista do que corrigir. Os dados continuam na tela.
      if (!resultado.ok || !resultado.dados || !resultado.dados.codigo) {
        if (resultado.status === 409 && resultado.dados && resultado.dados.campo === "chave_nfe") {
          Swal.fire({ icon: "warning", title: "Nota já lançada", text: resultado.dados.message }).then(() => $("#chave_nfe").trigger("focus").trigger("select"));
        } else if (resultado.status === 409 && numeracao && numeracao.numero_editavel) {
          const d = resultado.dados || {};
          const lista = Array.isArray(d.erros) && d.erros.length ? `<ul class="text-left mb-0">${d.erros.map((e) => `<li>${escaparHtml(e)}</li>`).join("")}</ul>` : escaparHtml(d.message || resultado.mensagem || "");
          Swal.fire({ icon: "warning", title: "Número já usado", html: lista || "Este número já existe na série." })
            .then(() => $("#numero_nf").trigger("focus").trigger("select"));
        } else if (resultado.status === 422) {
          Swal.fire({ icon: "warning", title: "Não foi possível salvar a nota", html: resultado.mensagem || "Revise os dados e tente novamente." });
        } else {
          avisarErroApi(resultado, "Não foi possível salvar a nota");
        }
        return;
      }
      const response = resultado.dados;
      const credito = response.credito_cliente;
      const semFinanceiro = credito
        ? ` ${credito.tipo === "C" ? "Crédito" : "Débito"} de R$ ${getDecimal(credito.valor)} lançado para o cliente.`
        : response.financeiro_gerado === false ? " A transação não gera financeiro: nenhuma parcela foi lançada." : "";
      const criados = (response.produtos_criados || []).length;
      const cadastrados = criados ? ` ${criados} ${criados === 1 ? "produto cadastrado" : "produtos cadastrados"}.` : "";
      toastr.success(
        `Nota de entrada #${response.numero_nf} salva com sucesso!${cadastrados}${semFinanceiro}`,
        "Sucesso",
      );
      $("#nota_id").val(response.codigo);
      // Avisos que não impedem a gravação (cálculo dos impostos, parcelas diferentes do total, lotes...)
      const avisos = Array.isArray(response.avisos) ? response.avisos : [];
      if (avisos.length) {
        Swal.fire({
          icon: "info", title: "Nota salva com avisos",
          html: `<ul class="text-left mb-0">${avisos.map((a) => `<li>${escaparHtml(a)}</li>`).join("")}</ul>`,
        }).then(() => $("#modal-transmitir").modal("show"));
      } else {
        $("#modal-transmitir").modal("show");
      }
    })
    .finally(() => {
      $("#salvar_nota").attr("disabled", false);
      $("#salvar_nota").html('<i class="fas fa-save mr-1"></i> Salvar nota');
    });
}

$("#salvar_nota").off("click").on("click", SalvarEntryNote);

// Dados que mudam o cálculo dos impostos
$(document).on("change", "#filial_id, #transacao, #indicador_presenca, #frete, #data_emissao", recalcularImpostos);

$("#transmitirButton").off("click").on("click", function () {
  Transmitir($("#nota_id").val());
});

$("#modal-transmitir").off("hidden.bs.modal").on("hidden.bs.modal", function (e) {
  setTimeout(() => {
    window.location.href = `${base_url}/financial/billings`;
  }, 500);
});

export { GetTransacao, SetEmpresaDecimal };
