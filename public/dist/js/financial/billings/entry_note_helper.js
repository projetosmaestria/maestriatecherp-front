import { api_get } from "../../helpers/api/get.js";
import { Decimal, getDecimal, DecimalInterno, DecimalToFloat } from "../../pages/sales_modules/helper.js"
import { api_post } from "../../helpers/api/post.js";
import { Transmitir } from "./transmitir.js";

let produtosSelecionados = [];

$(document).ready(function () {
  let tabelasPreco = [];
  let tabelaPrecoSelecionada = null;

  function init() {
    let produtosSelecionados = [];
    //carregarTabelasPreco();
    configurarEventos();
  }

  function carregarTabelasPreco() {
    api_get("/tabela_precos/", { ativo: "S" })
      .then((response) => {
        tabelasPreco = response.data || [];
        const select = $("#filtro-tabela-preco");
        select.empty();
        select.append('<option value="">Selecione uma tabela</option>');

        tabelasPreco.forEach((tabela) => {
          select.append(
            `<option value="${tabela.codigo}">${tabela.descricao}</option>`
          );
        });
      })
      .catch((error) => {
        console.error("Erro ao carregar tabelas de preço:", error);
      });
  }

  function configurarEventos() {
    $("#btn-adicionar-produto").click(abrirModalProdutos);

    // $("#filtro-tabela-preco").change(function () {
    //   tabelaPrecoSelecionada = $(this).val();

    //   if (tabelaPrecoSelecionada) {
    //     $("#filtro-pesquisa").prop("disabled", false);
    //     $("#btn-pesquisar").prop("disabled", false);
    //     $("#alerta-tabela-preco").hide();
    //     filtrarProdutos();
    //   } else {
    //     $("#filtro-pesquisa").prop("disabled", true);
    //     $("#btn-pesquisar").prop("disabled", true);
    //     $("#lista-selecao-produtos").html(
    //       '<tr><td colspan="5" class="text-center">Selecione uma tabela de preço para carregar os produtos</td></tr>'
    //     );
    //     $("#alerta-tabela-preco").show();
    //   }
    // });

    $("#filtro-pesquisa").on("keyup", function (e) {
      if (e.key === "Enter") {
        filtrarProdutos();
      }
    });

    $("#btn-pesquisar").click(filtrarProdutos);

    $(
      "#produto-quantidade, #produto-preco, #produto-desconto-tipo, #produto-desconto-valor"
    ).on("input", calcularTotalProduto);

    $("#btn-confirmar-produto").click(function () {
      adicionarProduto();
      $("#modal-quantidade-preco").modal("hide");
    });

    $(".modal").on("show.bs.modal", function () {
      $(".modal").not($(this)).modal("hide");
    });
  }

  function abrirModalProdutos() {
    $("#modal-produtos").modal("show");
    // $("#filtro-pesquisa").val("").prop("disabled", true);
    // $("#btn-pesquisar").prop("disabled", true);

    // if (!tabelaPrecoSelecionada) {
    //   $("#lista-selecao-produtos").html(
    //     '<tr><td colspan="5" class="text-center">Selecione uma tabela de preço para carregar os produtos</td></tr>'
    //   );
    //   $("#alerta-tabela-preco").show();
    // } else {
    //   $("#filtro-tabela-preco").val(tabelaPrecoSelecionada);
    //   $("#filtro-pesquisa").prop("disabled", false);
    //   $("#btn-pesquisar").prop("disabled", false);
    //   $("#alerta-tabela-preco").hide();
    //   filtrarProdutos();
    // }
    filtrarProdutos();
  }

  function filtrarProdutos() {
    // if (!tabelaPrecoSelecionada) {
    //   toastr.warning("Selecione uma tabela de preço primeiro");
    //   return;
    // }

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
        let charArray = transacaoData.tipos_prod.split('');
        let tipos_prod = [];
        $.each(charArray, function(index, char) {
            if(char == "S")
                tipos_prod.push(index);
        });

        var params_get = {
          offset: data.start,
          limit: data.length,
          ordem: JSON.stringify([
            { campo: column_to_order, ordem: data.order[0].dir },
          ]),
          texto: data.search.value,
          ativo: "S",
          tipos_prod: tipos_prod
          // "tabela.codigo": tabelaPrecoSelecionada,
          // include: "tabela",
        };

        try {
          const response = await api_get("/produto/", params_get);

          const objs = [];

          $.each(response.data, function (index, value) {
            // const precoTabela =
            //   value.tabela && value.tabela.produto && value.tabela.produto.preco
            //     ? value.tabela.produto.preco
            //     : value.preco_venda;

            let obj = [];
            obj.push(value.codigo);
            obj.push(value.descricao);
            obj.push(formatarMoeda(value.ult_custo));
            obj.push(value.estoque_atual || 0);
            obj.push(value.unidade || "UN");

            objs.push(obj);
          });

          var json_data = {
            draw: data.draw,
            recordsTotal: response.total,
            recordsFiltered: response.total,
            data: objs,
          };

          callback(json_data);
        } catch (error) {
          console.error("Erro ao carregar produtos:", error);
          toastr.error("Erro ao carregar produtos");

          // Retornar dados vazios em caso de erro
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
        // Adiciona estilo de cursor pointer a todas as linhas
        $(row).css("cursor", "pointer");

        // Adiciona hover effect
        $(row).hover(
          function () {
            $(this).addClass("bg-light");
          },
          function () {
            $(this).removeClass("bg-light");
          }
        );
      },
      initComplete: function () {
        // Adicionar evento de clique nas linhas da tabela
        $("#tabela-selecao-produtos tbody").on("click", "tr", function () {
          const rowData = $("#tabela-selecao-produtos")
            .DataTable()
            .row(this)
            .data();

          const produto = {
            id: rowData[0], // assumindo que o ID está na primeira coluna
            codigo: rowData[0],
            descricao: rowData[1],
            preco_venda: parseFloat(
              rowData[2].replace(/[^\d,]/g, "").replace(",", ".")
            ),
            estoque_atual: rowData[3],
            unidade: rowData[4],
          };

          abrirModalQuantidadePreco(produto, produto.preco_venda);
        });
      },
    };

    // Inicializar o DataTable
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
          .replace(",", ".")
      ) || 0;
    const tipoDesconto = $("#produto-desconto-tipo").val();
    const valorDesconto =
      parseFloat(
        $("#produto-desconto-valor")
          .val()
          .replace(/[^\d,]/g, "")
          .replace(",", ".")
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
    const produto = {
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
            .replace(",", ".")
        ) || 0,
      descontoTipo: $("#produto-desconto-tipo").val(),
      descontoValor:
        parseFloat(
          $("#produto-desconto-valor")
            .val()
            .replace(/[^\d,]/g, "")
            .replace(",", ".")
        ) || 0,
      total:
        parseFloat(
          $("#produto-total")
            .val()
            .replace(/[^\d,]/g, "")
            .replace(",", ".")
        ) || 0,
    };

    const index = produtosSelecionados.findIndex((p) => p.id === produto.id);

    if (index >= 0) {
      produtosSelecionados[index] = produto;
    } else {
      produtosSelecionados.push(produto);
    }

    atualizarTabelaProdutos();
  }

  function atualizarTabelaProdutos() {
    const tbody = $("#lista-produtos");
    tbody.empty();

    let totalGeral = 0;

    produtosSelecionados.forEach((produto, index) => {
      const tr = $("<tr>").attr("data-index", index);

      const desconto =
        produto.descontoTipo === "porcentagem"
          ? produto.preco * produto.quantidade * (produto.descontoValor / 100)
          : produto.descontoValor;

      const total = produto.preco * produto.quantidade - desconto;
      totalGeral += total;

      tr.append(`<td>${produto.codigo}</td>`);
      tr.append(`<td>${produto.descricao}</td>`);
      tr.append(
        `<td>${formatarNumero(produto.quantidade, 2)} ${produto.unidade}</td>`
      );
      tr.append(`<td>${formatarMoeda(produto.preco)}</td>`);
      tr.append(
        `<td>${
          produto.descontoTipo === "porcentagem"
            ? produto.descontoValor + "%"
            : "-"
        }</td>`
      );
      tr.append(`<td>${formatarMoeda(desconto)}</td>`);
      tr.append(`<td>${formatarMoeda(total)}</td>`);

      const btnEditar = $("<button>")
        .addClass("btn btn-sm btn-primary mr-1")
        .html('<i class="fas fa-edit"></i>')
        .click(() => editarProduto(index));

      const btnRemover = $("<button>")
        .addClass("btn btn-sm btn-danger")
        .html('<i class="fas fa-trash"></i>')
        .click(() => removerProduto(index));

      tr.append($("<td>").append(btnEditar).append(btnRemover));
      tbody.append(tr);
    });

    $("#total_geral").val(getDecimal(totalGeral));
  }

  function editarProduto(index) {
    const produto = produtosSelecionados[index];

    $("#produto-id").val(produto.id);
    $("#produto-codigo").val(produto.codigo);
    $("#produto-descricao").val(produto.descricao);
    $("#produto-unidade").val(produto.unidade);
    $("#produto-preco-base").val(produto.preco);

    $("#produto-quantidade").val(produto.quantidade);
    $("#produto-preco").val(formatarMoeda(produto.preco));
    $("#produto-desconto-tipo").val(produto.descontoTipo);
    $("#produto-desconto-valor").val(produto.descontoValor);

    calcularTotalProduto();
    $("#modal-quantidade-preco").modal("show");
  }

  function removerProduto(index) {
    produtosSelecionados.splice(index, 1);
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

  init();
});

function GetTransacao() {
  const filialId = $("#filial_id").val();

  if (!filialId) {
    $("#transacao").html(
      '<option value="">Selecione uma empresa primeiro</option>'
    );
    return;
  }

  const params = {
    filial: filialId,
    ativo: "S",
    ordem: JSON.stringify([{ campo: "nome", ordem: "asc" }]),
    ent_sai: "E"
  };

  api_get("/transacao/", params)
    .then((response) => {
      let html = '<option value="">Selecione...</option>';

      if (response.data && response.data.length > 0) {
        const transacoesEntrada = response.data.filter(
          (item) => item.ent_sai === "E"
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
                     data-centro_custo='${JSON.stringify(
                       dataAttributes.centro_custo
                     )}'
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
    })
    .catch((error) => {
      console.error("Erro ao carregar transações:", error);
      $("#transacao").html(
        '<option value="" disabled>Erro ao carregar transações</option>'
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
    }
  });
}

async function carregarSeries(transacaoId) {
  const filialId = $("#filial_id").val(); // Obtém a filial do mesmo select
  
  if (!transacaoId || !filialId) {
    $("#serie").html('<option value="">Selecione uma transação e filial</option>');
    return;
  }

  try {
    // Adiciona a filial como parâmetro na chamada
    const response = await api_get(`/transacao/${transacaoId}/series`, { filial: filialId });

    let html = '<option value="">Selecione uma série...</option>';

    if (response.data && response.data.length > 0) {
      response.data
        .sort((a, b) => a.nome.localeCompare(b.nome))
        .forEach((serie) => {
          html += `<option value="${serie.codigo}">${serie.nome}</option>`;
        });
    } else {
      html += '<option value="" disabled>Nenhuma série disponível para esta filial</option>';
    }

    $("#serie").html(html);
  } catch (error) {
    console.error("Erro ao carregar séries:", error);
    $("#serie").html(
      '<option value="" disabled>Erro ao carregar séries</option>'
    );
  }
}

$("#transacao").on("change", function () {
  const transacaoId = $(this).val();
  carregarSeries(transacaoId);
  atualizarCamposTransacao(transacaoId);
});

$(document).on("change", "#transacao", function () {
  const selectedOption = $(this).find("option:selected");
  const seriesData = selectedOption.data("series");
  const permiteProdutos = selectedOption.data("produtos") === "S";

  const produtosSection = $("#campo_bloco_produtos");
  const parcelasSection = $("#campo_bloco_parcelas");
  const btnAddProduto = $("#btnModalProduto");
  const btnAddPadronizado = $("#btnModalPadronizado");

  if (permiteProdutos) {
    produtosSection.removeClass("disabled-section");
    parcelasSection.removeClass("disabled-section");
    btnAddProduto.prop("disabled", false);
    btnAddPadronizado.prop("disabled", false);
  } else {
    produtosSection.addClass("disabled-section");
    parcelasSection.addClass("disabled-section");
    btnAddProduto.prop("disabled", true);
    btnAddPadronizado.prop("disabled", true);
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
        }`
      );
    } else {
      $("#plano_financeiro_id").val("");
      $("#plano_financeiro").text("");
    }

    if (transacaoData.depart && transacaoData.depart.codigo) {
      $("#centro_custo_id").val(transacaoData.depart.codigo);
      $("#centro_custo").text(
        `${transacaoData.depart.codigo} / ${transacaoData.depart.nome || ""}`
      );
    } else {
      $("#centro_custo_id").val("");
      $("#centro_custo").text("");
    }

    if (transacaoData.setor && transacaoData.setor.codigo) {
      $("#setor_id").val(transacaoData.setor.codigo);
      $("#setor").text(
        `${transacaoData.setor.codigo} / ${transacaoData.setor.nome || ""}`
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
            $("#projeto").text(response.id_projeto + " / " + response.descricao);
          } else {
            $("#projeto_id").val("");
            $("#projeto").text("");
            $("#projeto_p").text("Projeto não encontrado");
          }
        }
      );
    } else {
      $("#projeto_id").val("");
      $("#projeto").text("");
    }

    if (transacaoData.projeto && transacaoData.atividade) {
      api_get("/projeto_atividade/" + transacaoData.atividade, { }).then(
        (response) => {
          $("#atividade_spin").hide();

          if (response != null) {
            $("#atividade_id").val(response.id_atividade);
            $("#atividade").text(response.id_atividade + " / " + response.descricao);
          } else {
            $("#atividade_id").val("");
            $("#atividade").text("");
            $("#atividade_p").text("Atividade não encontrada");
          }
        }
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
    if (!$('#modal-novo_fornecedor').find('input[name="razao_social"]').val()) {
        toastr.error("Preencha o campo Razão Social");
        return;
    }
    if (!$('#modal-novo_fornecedor').find('input[name="telefone"]').val()) {
        toastr.error("Preencha o campo Telefone");
        return;
    }
    if (!$('#modal-novo_fornecedor').find('input[name="email"]').val()) {
        toastr.error("Preencha o campo e-mail");
        return;
    }
    if (!$('#modal-novo_fornecedor').find('input[name="cep"]').val()) {
        toastr.error("Preencha o campo CEP");
        return;
    }
    if (!$('#modal-novo_fornecedor').find('input[name="logradouro"]').val()) {
        toastr.error("Preencha o campo Logradouro");
        return;
    }
    if (!$('#modal-novo_fornecedor').find('input[name="numero"]').val()) {
        toastr.error("Preencha o campo Número");
        return;
    }
    if (!$('#modal-novo_fornecedor').find('input[name="bairro"]').val()) {
        toastr.error("Preencha o campo Bairro");
        return;
    }
    if (!$('#modal-novo_fornecedor').find('input[name="cidade"]').val()) {
        toastr.error("Preencha o campo Cidade");
        return;
    }
    if (!$('#modal-novo_fornecedor').find('select[name="estado"]').val()) {
        toastr.error("Preencha o campo Estado");
        return;
    }

    var body = {
        fis_jur: $('#modal-novo_fornecedor').find('input[name="tipo"]').val(),
        razao_social: $('#modal-novo_fornecedor').find('input[name="razao_social"]').val(),
        nome_fantasia: $('#modal-novo_fornecedor').find('input[name="nome_fantasia"]').val(),
        cnpj: $('#modal-novo_fornecedor').find('input[name="doc"]').val(),
        inscricao: $('#modal-novo_fornecedor').find('input[name="inscricao"]').val(),
        ativo: "S",
        telefone: $('#modal-novo_fornecedor').find('input[name="telefone"]').val(),
        email: $('#modal-novo_fornecedor').find('input[name="email"]').val(),
        cep: $('#modal-novo_fornecedor').find('input[name="cep"]').val(),
        endereco: $('#modal-novo_fornecedor').find('input[name="logradouro"]').val(),
        numero: $('#modal-novo_fornecedor').find('input[name="numero"]').val(),
        bairro: $('#modal-novo_fornecedor').find('input[name="bairro"]').val(),
        complemento: $('#modal-novo_fornecedor').find('input[name="complemento"]').val(),
        cidade: $('#modal-novo_fornecedor').find('input[name="cidade"]').val(),
        estado: $('#modal-novo_fornecedor').find('select[name="estado"]').val(),
        codigo_ibge: $('#modal-novo_fornecedor').find('input[name="codibge"]').val(),
        chave_pix: $('#modal-novo_fornecedor').find('input[name="chave_pix"').val(),
        pais: 1058,
        regime_tribut: 'N',
        ativ_empr: 'U',
        contrib: 'S',
        suframa: '',
        para_consumo: 'N',
        transportadora_id: '0',
        projeto_id: '0',
        cnae: '0',
        atividade_id: '0',
        centro_custo_id: '0',
        depart_id: '0',
        banco: '',
        agencia: '',
        conta: '',
        projetoatividade_ct_receb_split: 'N',
    };

    /*api_get("/fornecedor/")
        .then((response) => {
        let fornecedores = response.data || [];

        let docExiste = fornecedores.some(
            (fornecedor) => fornecedor.cnpj === body.cnpj
        );

        if (docExiste) {
            toastr["error"]("Este CPF/CNPJ já está cadastrado.");
            return;
        }*/

        api_post("/fornecedor/", JSON.stringify(body))
            .then((response) => {
              toastr["success"](
                "Fornecedor #" + response.codigo + " salvo.",
                "Sucesso"
              );
              
              $('#fornecedor_id').val(response.codigo);
              $('#fornecedor').html(response.codigo + ' / ' + response.nome_fantasia);
              $('#chave_pix').html(response.chave_pix);

              $("#modal-novo_fornecedor").modal("hide");

              resetFormFornecedor();
        })
        .catch((error) => {
            toastr["error"]("Erro na comunicação com a API.");
        });

    /*})
    .catch((error) => {
      toastr["error"]("Erro ao verificar documento.");
    });*/
}

function resetFormFornecedor() {
    $('#modal-novo_fornecedor').find('input[name="razao_social"]').val('');
    $('#modal-novo_fornecedor').find('input[name="nome_fantasia"]').val('');
    $('#modal-novo_fornecedor').find('input[name="doc"]').val('');
    $('#modal-novo_fornecedor').find('input[name="inscricao"]').val('');
    $('#modal-novo_fornecedor').find('input[name="telefone"]').val('');
    $('#modal-novo_fornecedor').find('input[name="email"]').val('');
    $('#modal-novo_fornecedor').find('input[name="cep"]').val('');
    $('#modal-novo_fornecedor').find('input[name="logradouro"]').val('');
    $('#modal-novo_fornecedor').find('input[name="numero"]').val('');
    $('#modal-novo_fornecedor').find('input[name="bairro"]').val('');
    $('#modal-novo_fornecedor').find('input[name="complemento"]').val('');
    $('#modal-novo_fornecedor').find('input[name="cidade"]').val('');
    $('#modal-novo_fornecedor').find('select[name="estado"]').val('');
    $('#modal-novo_fornecedor').find('input[name="codibge"]').val('');
    $('#modal-novo_fornecedor').find('input[name="chave_pix"').val('');

    $('#modal-novo_fornecedor').find('#tipo_j').click();
}

$("#novoFornecedor_btn").click(SalvarFornecedor);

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

    // Verifica se há produtos quando a transação permite produtos
    const transacaoPermiteProdutos = $("#transacao option:selected").data("produtos") === "S";
    if (transacaoPermiteProdutos && produtosSelecionados.length === 0) {
        toastr.error("Adicione pelo menos um produto");
        return;
    }

    $("#salvar_nota").attr("disabled", true);
    $("#salvar_nota").html(
        '<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Salvando...'
    );

    // Calcular totais dos produtos
    let totalProdutos = 0;
    let totalDescontos = 0;
    let totalNF = 0;

    produtosSelecionados.forEach(produto => {
        const desconto = produto.descontoTipo === "porcentagem" 
            ? (produto.preco * produto.quantidade) * (produto.descontoValor / 100)
            : produto.descontoValor;
        
        const totalItem = (produto.preco * produto.quantidade) - desconto;
        
        totalProdutos += produto.preco * produto.quantidade;
        totalDescontos += desconto;
        totalNF += totalItem;
    });

    let parcelas_seq = $(".parcelas_seq");
    let parcelas_valor = $(".parcelas_valor");
    let parcelas_vencimento = $(".parcelas_vencimento");
    let parcelas_tipo_recebimento = $(".parcelas_tipo_recebimento");

    let parcelas = [];
    for (let i = 0; i < parcelas_seq.length; i++) {
      const dataAtual = new Date();
      // Formatar como MM/YYYY
      const competencia = `${String(dataAtual.getMonth() + 1).padStart(2, '0')}/${dataAtual.getFullYear()}`;

      parcelas.push({
        filial: $("#filial_id").val(),
        documento: $( "#serie option:selected" ).text() + "-",
        fornecedor: $("#fornecedor_id").val(),
        comprador: $("#vendedor_id").val(),
        valor: parcelas_valor[i].value.replace(".", "").replace(",", "."),
        vencimento: parcelas_vencimento[i].value,
        centro_custo: $("#plano_financeiro_id").val(),
        serie: $("#serie").val(),
        depart: $("#centro_custo_id").val() || null,
        parcela: parcelas_seq[i].value,
        data_lancamento: new Date().toISOString().split('T')[0],
        tipo_pagamento: parcelas_tipo_recebimento[i].value,
        historico: $('.container-fluid').find("#chave_pix").val(),
        competencia: competencia,
        id_projeto: $("#projeto_id").val()
      });
    }

    const notaData = {
        codigo: "",
        filial: $("#filial_id").val(),
        serie: $("#serie").val(),
        transacao: $("#transacao").val(),
        cli_for: "F",
        codigo_cli_for: $("#fornecedor_id").val(),
        dt_saida_entrada: new Date().toISOString().split('T')[0],
        depart: $("#centro_custo_id").val() || null,
        centro_custo: $("#plano_financeiro_id").val(),
        setor_id: $("#setor_id").val(),
        vendedor_id: $("#vendedor_id").val(),
        usuario_faturamento_id: $("#vendedor_id").val(),
        observacoes: $("#observacoes").val(),
        data_cadastro: new Date().toISOString().split('T')[0],
        total_produtos: totalProdutos,
        total_nf: totalNF,
        desc_prod: totalDescontos,
        contas_pagar: parcelas,
        val_prod_manip: totalProdutos - totalDescontos
    };

    api_post("/faturamentos/", JSON.stringify(notaData))
        .then((response) => {
            if (response && response.codigo) {
                // Se não houver produtos, já retorna como sucesso
                if (produtosSelecionados.length === 0) {
                    return response;
                }

                // Se a nota foi salva com sucesso, agora prepara os produtos
                const produtosPromises = produtosSelecionados.map((produto, index) => {
                    const desconto = produto.descontoTipo === "porcentagem" 
                        ? (produto.preco * produto.quantidade) * (produto.descontoValor / 100)
                        : produto.descontoValor;
                    
                    const produtoData = {
                        codigo: '',
                        chave_mvto: response.codigo,
                        item: index + 1,
                        ent_sai: "E",
                        tipo: "F",
                        produto_id: produto.id,
                        quantidade: produto.quantidade,
                        valor_unitario: produto.preco,
                        valor_desconto: desconto || 0,
                        total: (produto.preco * produto.quantidade) - desconto,
                        setor: $("#setor_id").val(),
                        transacao: response.transacao,
                        data_mvto: new Date().toISOString().split('T')[0],
                        hora_mvto: new Date().toTimeString().split(' ')[0]
                    };

                    return api_post("/prod_notas/", JSON.stringify(produtoData));
                });

                // salvar mvto_tributos
                let tributosData = {
                    fornecedor_id: $('#fornecedor_id').val(),
                    filial_id: $('#filial_id').val(),
                    chave_mvto: response.codigo,
                    codigo_transacao: $("#transacao").val(),
                    indicador_presenca: $("#indicador_presenca").val(),
                    frete: $("#frete").val(),
                    produtos: []
                }
                const tributosPromisesData = produtosSelecionados.map((produto, index) => {
                    const desconto = produto.descontoTipo === "porcentagem" 
                        ? (produto.preco * produto.quantidade) * (produto.descontoValor / 100)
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
                        valor_total_liquido: (produto.preco * produto.quantidade) - desconto,
                        valor_unitario: produto.preco
                    };

                    tributosData.produtos.push(produtoData);
                });

                const tributosPromises = api_post("/mvto_tributo/", JSON.stringify(tributosData));

                return Promise.all([produtosPromises, tributosPromises])
                    .then(() => {
                        return response;
                    });
            } else {
                throw new Error("Resposta inválida da API");
            }
        })
        .then((response) => {

            toastr.success(`Nota de entrada #${response.numero_nf} salva com sucesso!`, "Sucesso");

            $('#modal-transmitir').modal('show');
            $('#nota_id').val(response.codigo);
            
            // Redireciona para a página de visualização
            // setTimeout(() => {
            //     window.location.href = `/financial/billings`;
            // }, 1500);
        })
        .catch((error) => {
            console.error("Erro ao salvar nota de entrada:", error);
            toastr.error("Erro ao salvar nota de entrada. Por favor, tente novamente.");
        })
        .finally(() => {
            // Reabilita o botão de salvar
            $("#salvar_nota").attr("disabled", false);
            $("#salvar_nota").html('<i class="fa fa-save"></i> Salvar Nota');
        });
}

$("#salvar_nota").click(SalvarEntryNote);

$("#transmitirButton").click(function () {
  Transmitir($('#nota_id').val());
});

$('#modal-transmitir').on('hidden.bs.modal', function (e) {
    setTimeout(() => {
        window.location.href = `/financial/billings`;
    }, 500);
});

export { GetTransacao, SetEmpresaDecimal }