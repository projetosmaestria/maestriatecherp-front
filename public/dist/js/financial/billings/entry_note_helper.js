import { api_get } from "../../helpers/api/get.js";
import {
  Decimal,
  getDecimal,
  DecimalInterno,
  DecimalToFloat,
} from "../../pages/sales_modules/helper.js";
import { api_post } from "../../helpers/api/post.js";
import { Transmitir } from "./transmitir.js";

// Tornar produtosSelecionados global
window.produtosSelecionados = [];
let cfopsTransacao = [];

// Variáveis para armazenar os estados
let estadoEmpresa = null;
let estadoFornecedor = null;

// Função para atualizar o estado do fornecedor a partir do entry_note.js
export function atualizarEstadoFornecedor(estado) {
  estadoFornecedor = estado;
  
  // Quando o fornecedor é atualizado, reaplica os prefixos nos produtos existentes
  if (window.produtosSelecionados && window.produtosSelecionados.length > 0) {
    aplicarPrefixoCFOPaProdutos();
  }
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

    $("#btn-confirmar-produto").off("click").on("click", function () {
      const btn = $(this);
      if (btn.prop("disabled")) return;
      btn.prop("disabled", true);

      adicionarProduto();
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
              let obj = [];
              obj.push(value.codigo);
              obj.push(value.descricao);
              obj.push(formatarMoeda(value.ult_custo));
              obj.push(value.estoque_atual || 0);
              obj.push(value.unidade || "UN");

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
        { title: "Unidade" },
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
            preco_venda: parseFloat(
              rowData[2].replace(/[^\d,]/g, "").replace(",", "."),
            ),
            estoque_atual: rowData[3],
            unidade: rowData[4],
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
    $("#produto-unidade").val(produto.unidade || "UN");
    $("#produto-preco-base").val(precoTabela);

    $("#produto-quantidade").val(1).focus();
    $("#produto-preco").val(formatarMoeda(precoTabela));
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

  function adicionarProduto() {
    // Determina o CFOP base (campo 'cfop' do objeto, não o 'codigo')
    let cfopBase = "";
    if (cfopsTransacao.length > 0) {
      cfopBase = typeof cfopsTransacao[0] === "object"
        ? cfopsTransacao[0].cfop  // Usando o campo 'cfop' (ex: "101") em vez de 'codigo'
        : cfopsTransacao[0];
    }
    
    // Aplica o prefixo baseado nos estados
    const cfopComPrefixo = getCfopComPrefixo(cfopBase);

    const produto = {
      uniqueKey: Date.now() + '_' + Math.random(), // Chave única para cada linha
      id: $("#produto-id").val(),
      codigo: $("#produto-codigo").val(),
      descricao: $("#produto-descricao").val(),
      unidade: $("#produto-unidade").val(),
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

      produto.uniqueKey = window.produtosSelecionados[indexEdicao].uniqueKey;
      window.produtosSelecionados[indexEdicao] = produto;
      $("#btn-confirmar-produto").removeData("editando-index");
    } else {
      // Modo adição: verifica duplicidade
      if (window.empresaVerRepetido === 'S') {
        const produtoExistente = window.produtosSelecionados.find(p => p.id == produto.id);
        if (produtoExistente) {
          Swal.fire("Produto Duplicado", "Este produto já foi adicionado na nota e não é permitido repeti-lo.", "error");
          return;
        }
      }

      window.produtosSelecionados.push(produto);
    }

    atualizarTabelaProdutos();
  }

  function atualizarTabelaProdutos() {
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
        cfopCell = produto.cfop || getCfopComPrefixo(cfopObj.cfop);
      } else {
        cfopCell = "-";
      }

      tr.append(`<td class="grid-numero">${produto.codigo}</td>`);
      tr.append(`<td>${produto.descricao}</td>`);
      tr.append(`<td class="text-center">${cfopCell}</td>`);
      tr.append(
        `<td class="text-right grid-numero">${formatarNumero(produto.quantidade, 2)} ${produto.unidade}</td>`,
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

      const btnRemover = $("<button>")
        .attr({ type: "button", title: "Remover item" })
        .addClass("btn btn-sm btn-light")
        .html('<i class="fas fa-trash text-danger"></i>')
        .click(() => removerProduto(index));

      tr.append($("<td>").addClass("text-right text-nowrap").append(btnEditar).append(btnRemover));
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

    $("#total_geral").val(getDecimal(totalGeral));

    // Resumo lateral e barra de ações
    $("#itens_count, #resumo_itens").text(window.produtosSelecionados.length);
    $("#resumo_bruto").text(DecimalInterno(totalBruto, 2));
    $("#resumo_desconto").text(DecimalInterno(totalDesconto, 2));
    $("#total_geral_barra").text(DecimalInterno(totalGeral, 2));
  }

  function editarProduto(index) {
    const produto = window.produtosSelecionados[index];

    $("#produto-id").val(produto.id);
    $("#produto-codigo").val(produto.codigo);
    $("#produto-descricao").val(produto.descricao);
    $("#produto-unidade").val(produto.unidade);
    $("#produto-preco-base").val(produto.preco);

    $("#produto-quantidade").val(produto.quantidade);
    $("#produto-preco").val(formatarMoeda(produto.preco));
    $("#produto-desconto-tipo").val(produto.descontoTipo);
    $("#produto-desconto-valor").val(produto.descontoValor);

    // Armazena o índice de edição para que adicionarProduto saiba que é uma edição
    $("#btn-confirmar-produto").data("editando-index", index);

    calcularTotalProduto();
    $("#modal-quantidade-preco").modal("show");
  }

  function removerProduto(index) {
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
            };

            html += `<option value="${item.codigo}" 
                     data-series='${JSON.stringify(series)}'
                     data-produtos='${dataAttributes.produtos}'
                     data-centro_custo='${JSON.stringify(dataAttributes.centro_custo)}'
                     data-depart='${JSON.stringify(dataAttributes.depart)}'
                     data-setor='${JSON.stringify(dataAttributes.setor)}'
                     data-projeto='${JSON.stringify(dataAttributes.projeto_id)}'
                     data-atividade='${JSON.stringify(dataAttributes.atividade_id)}'
                     data-tipos_prod='${dataAttributes.tipos_prod}'>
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
          html += `<option value="${serie.codigo}">${serie.nome}</option>`;
        });
    } else {
      html +=
        '<option value="" disabled>Nenhuma série disponível para esta filial</option>';
    }

    $("#serie").html(html);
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
});

$(document).off("change.configurar_bloco", "#transacao").on("change.configurar_bloco", "#transacao", function () {
  const selectedOption = $(this).find("option:selected");
  const seriesData = selectedOption.data("series");
  const permiteProdutos = selectedOption.data("produtos") === "S";

  const produtosSection = $("#campo_bloco_produtos");
  const parcelasSection = $("#campo_bloco_parcelas");
  const btnAddProduto = $("#btn-adicionar-produto");

  if (permiteProdutos) {
    produtosSection.removeClass("disabled-section");
    parcelasSection.removeClass("disabled-section");
    btnAddProduto.prop("disabled", false);
  } else {
    produtosSection.addClass("disabled-section");
    parcelasSection.addClass("disabled-section");
    btnAddProduto.prop("disabled", true);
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
    fis_jur: $("#modal-novo_fornecedor").find('input[name="tipo"]').val(),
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

function SalvarEntryNote() {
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

  if (!$("#fornecedor_id").val()) {
    toastr.error("Selecione um fornecedor");
    return;
  }

  if (!$("#plano_financeiro_id").val()) {
    toastr.error("Selecione um plano financeiro");
    return;
  }

  if (!$("#setor_id").val()) {
    toastr.error("Selecione um setor de estoque");
    return;
  }

  if (!$("#centro_custo_id").val()) {
    toastr.error("Selecione um centro de custo");
    return;
  }

  if (!$("#forma_pagamento_id").val()) {
    toastr.error("Selecione uma forma de pagamento");
    return;
  }

  const transacaoPermiteProdutos =
    $("#transacao option:selected").data("produtos") === "S";
  if (transacaoPermiteProdutos && window.produtosSelecionados.length === 0) {
    toastr.error("Adicione pelo menos um produto");
    return;
  }

  // Verifica se os estados foram carregados
  if (!estadoEmpresa) {
    toastr.error("Erro ao carregar estado da empresa. Tente novamente.");
    return;
  }

  if (!estadoFornecedor) {
    toastr.error("Erro ao carregar estado do fornecedor. Tente novamente.");
    return;
  }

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

  let parcelas_seq = $(".parcelas_seq");
  let parcelas_valor = $(".parcelas_valor");
  let parcelas_vencimento = $(".parcelas_vencimento");
  let parcelas_tipo_recebimento = $(".parcelas_tipo_recebimento");

  const dataAtual = new Date();
  const anoAtual = dataAtual.getFullYear();
  const mesAtual = String(dataAtual.getMonth() + 1).padStart(2, "0");
  const diaAtual = String(dataAtual.getDate()).padStart(2, "0");
  const hojeFormatado = `${anoAtual}-${mesAtual}-${diaAtual}`;
  const horaFormatada = `${String(dataAtual.getHours()).padStart(2, "0")}:${String(dataAtual.getMinutes()).padStart(2, "0")}:${String(dataAtual.getSeconds()).padStart(2, "0")}`;
  const competencia = `${mesAtual}/${anoAtual}`;

  let parcelas = [];
  for (let i = 0; i < parcelas_seq.length; i++) {
    parcelas.push({
      filial: $("#filial_id").val(),
      documento: $("#serie option:selected").text() + "-",
      fornecedor: $("#fornecedor_id").val(),
      comprador: $("#vendedor_id").val(),
      valor: parcelas_valor[i].value.replace(".", "").replace(",", "."),
      vencimento: parcelas_vencimento[i].value,
      centro_custo: $("#plano_financeiro_id").val(),
      serie: $("#serie").val(),
      depart: $("#centro_custo_id").val() || null,
      parcela: parcelas_seq[i].value,
      data_lancamento: hojeFormatado,
      tipo_pagamento: parcelas_tipo_recebimento[i].value,
      historico: $(".container-fluid").find("#chave_pix").val(),
      competencia: competencia,
      id_projeto: $("#projeto_id").val() || null,
    });
  }

  const notaData = {
    codigo: "",
    filial: $("#filial_id").val(),
    serie: $("#serie").val(),
    transacao: $("#transacao").val(),
    cli_for: "F",
    codigo_cli_for: $("#fornecedor_id").val(),
    dt_saida_entrada: hojeFormatado,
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
  };

  api_post("/faturamentos/", JSON.stringify(notaData))
    .then((response) => {
      if (response && response.codigo) {
        if (window.produtosSelecionados.length === 0) {
          return response;
        }

        let produtosPromiseChain = Promise.resolve();
        const resultadosProdutos = [];

        window.produtosSelecionados.forEach(
          (produto, index) => {
            const desconto =
              produto.descontoTipo === "porcentagem"
                ? produto.preco *
                  produto.quantidade *
                  (produto.descontoValor / 100)
                : produto.descontoValor;

            const produtoData = {
              codigo: "",
              chave_mvto: response.codigo,
              item: index + 1,
              ent_sai: "E",
              tipo: "F",
              produto_id: produto.id,
              quantidade: produto.quantidade,
              valor_unitario: produto.preco,
              valor_desconto: desconto || 0,
              total: produto.preco * produto.quantidade - desconto,
              setor: $("#setor_id").val(),
              transacao: response.transacao,
              data_mvto: hojeFormatado,
              hora_mvto: horaFormatada,
              cfop: produto.cfop, // Agora salva o CFOP completo com prefixo (ex: "1.101")
            };

            produtosPromiseChain = produtosPromiseChain.then(() => {
              return api_post("/prod_notas/", JSON.stringify(produtoData))
                .then(res => resultadosProdutos.push(res));
            });
          }
        );

        let tributosData = {
          fornecedor_id: $("#fornecedor_id").val(),
          filial_id: $("#filial_id").val(),
          chave_mvto: response.codigo,
          codigo_transacao: $("#transacao").val(),
          indicador_presenca: $("#indicador_presenca").val(),
          frete: $("#frete").val(),
          produtos: [],
        };

        window.produtosSelecionados.forEach((produto, index) => {
          const desconto =
            produto.descontoTipo === "porcentagem"
              ? produto.preco *
                produto.quantidade *
                (produto.descontoValor / 100)
              : produto.descontoValor;

          const produtoData = {
            desconto: desconto || 0,
            fator_quantidade: 1,
            incidencia_lei_400_ipi: 0,
            lei_400_ipi: false,
            outras_despesas: 0,
            produto_id: produto.id,
            quantidade: produto.quantidade,
            seguro: 0,
            sequencia: index + 1,
            valor_frete: 0,
            valor_total_liquido: produto.preco * produto.quantidade - desconto,
            valor_unitario: produto.preco,
            cfop: produto.cfop, // Agora salva o CFOP completo com prefixo (ex: "1.101")
          };

          tributosData.produtos.push(produtoData);
        });

        const tributosPromises = api_post(
          "/mvto_tributo/",
          JSON.stringify(tributosData),
        );

        return Promise.all([
          produtosPromiseChain,
          tributosPromises,
        ]).then(() => {
          return response;
        });
      } else {
        throw new Error("Resposta inválida da API");
      }
    })
    .then((response) => {
      toastr.success(
        `Nota de entrada #${response.numero_nf} salva com sucesso!`,
        "Sucesso",
      );
      $("#modal-transmitir").modal("show");
      $("#nota_id").val(response.codigo);
    })
    .catch((error) => {
      console.error("Erro ao salvar nota de entrada:", error);
      const mensagem = (error && error.message && !error.message.startsWith('HTTP error'))
        ? error.message
        : "Erro ao salvar nota de entrada. Por favor, tente novamente.";
      toastr.error(mensagem, "Erro");
    })
    .finally(() => {
      $("#salvar_nota").attr("disabled", false);
      $("#salvar_nota").html('<i class="fas fa-save mr-1"></i> Salvar nota');
    });
}

$("#salvar_nota").off("click").on("click", SalvarEntryNote);

$("#transmitirButton").off("click").on("click", function () {
  Transmitir($("#nota_id").val());
});

$("#modal-transmitir").off("hidden.bs.modal").on("hidden.bs.modal", function (e) {
  setTimeout(() => {
    window.location.href = `${base_url}/financial/billings`;
  }, 500);
});

export { GetTransacao, SetEmpresaDecimal };
