import { api_post } from "../../helpers/api/post.js";
import { api_get } from "../../helpers/api/get.js";
import { api_put } from "../../helpers/api/put.js";

let dtProdutos = null;
let produtosAdicionados = [];

function GetSetorEstoqueId() {
  $("#setor_spin").show();
  api_get("/setor/" + $("#setor_id").val(), { ativo: "S" })
    .then((response) => {
      $("#setor_spin").hide();

      if (response) {
        $("#setor").text(response.codigo + " / " + response.nome);
        $("#setor_p").text("");
      } else {
        $("#setor_id").val("");
        $("#setor").text("");
        $("#setor_p").text("Setor não encontrado");
      }
    })
    .catch((error) => {
      $("#setor_spin").hide();
    });
}

let empresas = [];

async function carregarEmpresas() {
  try {
    const response = await api_get("/empresa/", {
      situacao: "A",
      ordem: JSON.stringify([{ campo: "codigo", ordem: "asc" }]), // Ordem crescente
    });
    empresas = response.data || [];

    const select = $("#empresa_select");
    select.empty();

    if (empresas.length > 0) {
      select.append('<option value="">Selecione uma empresa</option>');

      // Ordena as empresas por código (ascendente)
      empresas
        .sort((a, b) => a.codigo - b.codigo)
        .forEach((empresa) => {
          select.append(
            `<option value="${empresa.codigo}">${empresa.codigo} / ${empresa.nome_fantasia}</option>`
          );
        });
    } else {
      select.append('<option value="">Nenhuma empresa encontrada</option>');
    }
  } catch (error) {
    console.error("Erro ao carregar empresas:", error);
    $("#empresa_select").html(
      '<option value="">Erro ao carregar empresas</option>'
    );
  }
}

function getEstoque() {
  const modal = $("#modal-setEstoque");
  const table = $("#datatable-sector");
  const modalDialog = modal.find(".modal-dialog");

  // Configuração do modal - ajusta tamanho para mobile
  if (window.matchMedia("(max-width: 767px)").matches) {
    modalDialog.removeClass("modal-xl").addClass("modal-sm"); // Alterado para modal-sm
  } else {
    modalDialog.removeClass("modal-sm").addClass("modal-lg"); // Alterado para modal-lg
  }

  modal.modal({
    show: true,
    backdrop: "static",
  });

  // Carrega as empresas em ordem crescente
  carregarEmpresas();

  // Verifica se é mobile
  const isMobile = window.matchMedia("(max-width: 767px)").matches;

  // Limpa a tabela/listagem
  table.empty();

  // Configura o evento de mudança no select de empresas
  $("#empresa_select")
    .off("change")
    .on("change", function () {
      const empresaId = $(this).val();
      $("#filial_id").val(empresaId);
      loadSetores(isMobile);
    });

  // Configuração do DataTable apenas para desktop
  if (!isMobile) {
    table.DataTable({
      responsive: true,
      destroy: true,
      lengthChange: true,
      pageLength: 10,
      language: {
        url: "//cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json",
      },
      processing: true,
      serverSide: true,
      order: [[0, "asc"]],
      columns: [
        { data: "codigo" },
        { data: "filial" },
        { data: "nome" },
        { data: "data_cadastro" },
        {
          data: "ativo",
          render: function (data) {
            return data === "S" ? "Sim" : "Não";
          },
        },
      ],
      ajax: async (data, callback) => {
        try {
          const empresaId = $("#empresa_select").val();
          const params = {
            offset: data.start,
            limit: data.length,
            texto: data.search.value,
            ativo: "S",
            ordem: JSON.stringify([{ campo: "codigo", ordem: "asc" }]), // Ordem crescente
            ...(empresaId && { filial: empresaId }),
          };

          const response = await api_get("/setor/", params);

          const dadosFormatados = response.data.map((item) => ({
            codigo: item.codigo,
            filial: item.filial?.nome_fantasia || "",
            nome: item.nome,
            data_cadastro: item.data_cadastro,
            ativo: item.ativo,
          }));

          callback({
            draw: data.draw,
            recordsTotal: response.total,
            recordsFiltered: response.total,
            data: dadosFormatados,
          });
        } catch (error) {
          console.error("Erro:", error);
          callback({
            draw: data.draw,
            recordsTotal: 0,
            recordsFiltered: 0,
            data: [],
          });
        }
      },
    });

    table.off("click").on("click", "tbody tr", function () {
      const rowData = table.DataTable().row(this).data();
      if (rowData) {
        $("#setor_id").val(rowData.codigo);
        $("#setor").text(`${rowData.codigo} / ${rowData.nome}`);
        modal.modal("hide");
      }
    });
  } else {
    // Para mobile, listagem simples sem DataTable
    table.html('<ul class="list-group" id="mobile-sector-list"></ul>');
    const list = $("#mobile-sector-list");

    // Função para carregar os setores em ordem crescente
    const loadMobileSetores = async () => {
      list
        .empty()
        .append('<li class="list-group-item text-center">Carregando...</li>');

      try {
        const empresaId = $("#empresa_select").val();
        const params = {
          limit: 20,
          ativo: "S",
          ordem: JSON.stringify([{ campo: "codigo", ordem: "asc" }]), // Ordem crescente
          ...(empresaId && { filial: empresaId }),
        };

        const response = await api_get("/setor/", params);

        list.empty();

        if (response.data && response.data.length > 0) {
          // Ordena os resultados por código (ascendente)
          const sortedData = response.data.sort((a, b) => a.codigo - b.codigo);

          sortedData.forEach((item) => {
            const li = $(`
              <li class="list-group-item" style="cursor: pointer" data-codigo="${
                item.codigo
              }">
                <b>Código:</b> <span>${item.codigo}</span><br>
                <b>Filial:</b> <span>${item.filial?.codigo || ""}</span><br>
                <b>Setor:</b> <span>${item.nome}</span><br>
              </li>
            `);
            list.append(li);
          });
        } else {
          list.append(
            '<li class="list-group-item text-center">Nenhum setor encontrado</li>'
          );
        }
      } catch (error) {
        console.error("Erro ao carregar setores:", error);
        list
          .empty()
          .append(
            '<li class="list-group-item text-center">Erro ao carregar setores</li>'
          );
      }
    };

    // Configura o clique para mobile
    list.off("click").on("click", "li", function () {
      const codigo = $(this).data("codigo");
      const nome = $(this).find("span").eq(2).text();
      $("#setor_id").val(codigo);
      $("#setor").text(`${codigo} / ${nome}`);
      modal.modal("hide");
    });

    // Carrega os setores iniciais
    loadMobileSetores();
  }
}

// Função auxiliar para carregar setores (usada no filtro)
function loadSetores(isMobile) {
  if (isMobile) {
    const list = $("#mobile-sector-list");
    list
      .empty()
      .append('<li class="list-group-item text-center">Carregando...</li>');

    const empresaId = $("#empresa_select").val();
    const params = {
      limit: 20,
      ativo: "S",
      ordem: JSON.stringify([{ campo: "codigo", ordem: "asc" }]), // Ordem crescente
      ...(empresaId && { filial: empresaId }),
    };

    api_get("/setor/", params)
      .then((response) => {
        //console.log(response);
        list.empty();

        if (response.data && response.data.length > 0) {
          // Ordena os resultados por código (ascendente)
          const sortedData = response.data.sort((a, b) => a.codigo - b.codigo);

          sortedData.forEach((item) => {
            const li = $(`
              <li class="list-group-item" style="cursor: pointer" data-codigo="${
                item.codigo
              }">
                <b>Código:</b> <span>${item.codigo}</span><br>
                <b>Filial:</b> <span>${
                  item.filial?.nome_fantasia || ""
                }</span><br>
                <b>Setor:</b> <span>${item.nome}</span><br>
              </li>
            `);
            list.append(li);
          });
        } else {
          list.append(
            '<li class="list-group-item text-center">Nenhum setor encontrado</li>'
          );
        }
      })
      .catch((error) => {
        console.error("Erro ao carregar setores:", error);
        list
          .empty()
          .append(
            '<li class="list-group-item text-center">Erro ao carregar setores</li>'
          );
      });
  } else {
    $("#datatable-sector").DataTable().ajax.reload();
  }
}

function buscarProduto() {
  const setorId = $("#setor_id").val();
  if (!setorId) {
    toastr["error"](
      "Selecione um setor de estoque antes de buscar produtos.",
      "Erro"
    );
    return;
  }

  const modal = $("#modal-busca-produto");
  const table = $("#datatable-produtos");
  const isMobile = window.matchMedia("(max-width: 767px)").matches;

  modal.off("shown.bs.modal hidden.bs.modal");
  table.find("tbody").off("click");

  if ($.fn.DataTable.isDataTable(table)) {
    table.DataTable().destroy();
  }

  table.empty(); // Limpa completamente o conteúdo

  if (isMobile) {
    // Cria a estrutura básica para mobile
    table.html(`
      <div class="input-group mb-3" id="mobile-produto-search-container">
        <input type="text" id="mobile-produto-search" class="form-control" placeholder="Buscar produto...">
        <div class="input-group-append">
          <button class="btn btn-outline-secondary" type="button" id="mobile-produto-search-btn">
            <i class="fas fa-search"></i>
          </button>
        </div>
      </div>
      <ul class="list-group" id="mobile-produtos-list"></ul>
    `);

    const list = $("#mobile-produtos-list");
    const searchContainer = $("#mobile-produto-search-container");

    modal.modal({
      show: true,
      backdrop: "static",
    });

    // Remove eventos anteriores para evitar duplicação
    $("#mobile-produto-search-btn").off("click");
    $("#mobile-produto-search").off("keypress");

    // Configura busca para mobile
    $("#mobile-produto-search-btn").on("click", function () {
      loadMobileProdutos($("#mobile-produto-search").val());
    });

    $("#mobile-produto-search").on("keypress", function (e) {
      if (e.which === 13) {
        loadMobileProdutos($(this).val());
      }
    });

    // Função para carregar produtos no formato mobile
    const loadMobileProdutos = async (searchText = "") => {
      list
        .empty()
        .append('<li class="list-group-item text-center">Carregando...</li>');

      try {
        const response = await api_get("/produto/", {
          limit: 20,
          texto: searchText,
          setor: setorId,
          tipos_prod: 7,
          ativo: "S",
        });
        //console.log(response);

        list.empty();

        if (response.data && response.data.length > 0) {
          response.data.forEach((item) => {
            const estoque = item.produto_setor?.estoque || 0;
            const li = $(`
              <li class="list-group-item" style="cursor: pointer" 
                  data-id="${item.codigo}"
                  data-descricao="${item.descricao}"
                  data-num_original="${item.num_original || ""}"
                  data-num_fabricante="${item.num_fabricante || ""}">
                <b>Código:</b> <span>${item.codigo}</span><br>
                <b>Descrição:</b> <span>${item.descricao}</span><br>
                <b>Unidade:</b> <span>${item.unid_prod?.sigla || ""}</span><br>
                <b>Estoque:</b> <span>${parseInt(estoque)}</span>
              </li>
            `);
            list.append(li);
          });
        } else {
          list.append(
            '<li class="list-group-item text-center">Nenhum produto encontrado</li>'
          );
        }
      } catch (error) {
        console.error("Erro ao carregar produtos:", error);
        list
          .empty()
          .append(
            '<li class="list-group-item text-center">Erro ao carregar produtos</li>'
          );
      }
    };

    // Configura clique para selecionar produto no mobile
    list.off("click").on("click", "li", function () {
      const produtoId = $(this).data("id");
      const produtoDescricao = $(this).data("descricao");
      const numOriginal = $(this).data("num_original");
      const numFabricante = $(this).data("num_fabricante");

      $("#produto_id")
        .val(produtoId)
        .data("num_original", numOriginal)
        .data("num_fabricante", numFabricante);
      $("#produto_codigo").val(produtoId);
      $("#produto_descricao").val(produtoDescricao).attr("title", produtoDescricao);
      $("#produto_quantidade").val(1);
      if (typeof window.selecionarQuantidadeLote === "function") {
        window.selecionarQuantidadeLote(1);
      }
      if ($("#wrapper_quantidade_select").is(":visible")) {
        $("#btn_abrir_qtd_dropdown").focus();
      } else {
        $("#produto_quantidade").focus();
      }

      modal.modal("hide");
    });

    // Carrega os produtos iniciais
    loadMobileProdutos();
  } else {
    // Configuração para desktop (mantém o código original)
    table.html(`
      <thead>
        <tr>
          <th>Código</th>
          <th>Descrição</th>
          <th>Unidade</th>
          <th>Estoque</th>
        </tr>
      </thead>
      <tbody></tbody>
    `);

    modal.modal({
      show: true,
      backdrop: "static",
    });

    // Configura evento para limpar ao fechar
    modal.on("hidden.bs.modal", function () {
      if ($.fn.DataTable.isDataTable(table)) {
        table.DataTable().destroy();
      }
      table.find("tbody").off("click");
    });

    // Inicializa o DataTable para desktop
    dtProdutos = table.DataTable({
      responsive: true,
      destroy: true,
      lengthChange: true,
      pageLength: 10,
      language: {
        url: "//cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json",
      },
      processing: true,
      serverSide: true,
      columns: [
        { data: "codigo" },
        {
          data: "descricao",
          render: function (data, type, row) {
            return type === "display"
              ? `<span style="cursor: pointer">${data}</span>`
              : data;
          },
        },
        {
          data: null,
          render: function (data) {
            return data?.unid_prod?.sigla || "";
          },
        },
        {
          data: null,
          render: function (data) {
            const estoque = data?.produto_setor?.estoque;
            return estoque ? parseInt(estoque) : "0";
          },
        },
      ],
      ajax: async (data, callback) => {
        try {
          const response = await api_get("/produto/", {
            offset: data.start,
            limit: data.length,
            texto: data.search.value,
            setor: setorId,
            tipos_prod: 7,
            ativo: "S",
          });

          const dadosFormatados = response.data.map((item) => ({
            codigo: item.codigo,
            descricao: item.descricao,
            unid_prod: item.unid_prod,
            identificao1: item.num_original,
            codigo_barras: item.num_fabricante,
            produto_setor: item.produto_setor,
          }));

          callback({
            draw: data.draw,
            recordsTotal: response.total,
            recordsFiltered: response.total,
            data: dadosFormatados,
          });
        } catch (error) {
          console.error("Erro:", error);
          callback({
            draw: data.draw,
            recordsTotal: 0,
            recordsFiltered: 0,
            data: [],
          });
        }
      },
    });

    // Configura evento de clique na linha para desktop
    table.on("click", "tbody tr", function () {
      const rowData = dtProdutos.row(this).data();
      if (rowData) {
        $("#produto_id").val(rowData.codigo);
        $("#produto_codigo").val(rowData.codigo);
        $("#produto_descricao").val(rowData.descricao).attr("title", rowData.descricao);

        $("#produto_id")
          .data("num_original", rowData.num_original || "")
          .data("num_fabricante", rowData.num_fabricante || "");

        $("#produto_quantidade").val(1);
        if (typeof window.selecionarQuantidadeLote === "function") {
          window.selecionarQuantidadeLote(1);
        }
        if ($("#wrapper_quantidade_select").is(":visible")) {
          $("#btn_abrir_qtd_dropdown").focus();
        } else {
          $("#produto_quantidade").focus();
        }
        modal.modal("hide");
      }
    });
  }
}

async function adicionarProduto() {
  const produtoId = $("#produto_id").val();
  const produtoCodigo = $("#produto_codigo").val();
  const produtoDescricao = $("#produto_descricao").val();
  const numOriginal = $("#produto_id").data("num_original") || "";
  const numFabricante = $("#produto_id").data("num_fabricante") || "";
  const quantidade = parseInt($("#produto_quantidade").val());

  if (
    !produtoId ||
    !produtoCodigo ||
    !produtoDescricao ||
    !quantidade ||
    quantidade < 1
  ) {
    toastr["error"]("Preencha todos os campos corretamente.", "Erro");
    return;
  }

  // Verifica se o produto possui engenharia
  try {
    const response = await api_get("/prod_engenharia/", {
      produto: produtoId,
      limit: 1, // Apenas precisamos saber se existe algum registro
    });

    // Verifica se há pelo menos um registro de engenharia para o produto
    if (!response.data || response.data.length === 0) {
      showAlert({
        title: "Produto sem Engenharia",
        html: `O produto ${produtoCodigo} - ${produtoDescricao} não possui engenharia.`,
        icon: "warning",
        confirmButtonText: "OK",
        customClass: {
          container: "swal2-ios-fix",
        },
      });
      return;
    }

    const produtoExistente = produtosAdicionados.find(
      (p) => p.id === produtoId
    );

    if (produtoExistente) {
      showAlert({
        title: "Produto já adicionado",
        text: `O produto ${produtoCodigo} - ${produtoDescricao} já foi adicionado. Deseja atualizar a quantidade?`,
        icon: "warning",
        showCancelButton: true,
        confirmButtonText: "Sim, atualizar",
        cancelButtonText: "Cancelar",
      }).then((result) => {
        if (result.isConfirmed) {
          produtoExistente.quantidade = quantidade;
          atualizarTabelaProdutos();
          limparCamposProduto();
        }
      });
    } else {
      produtosAdicionados.push({
        id: produtoId,
        codigo: produtoCodigo,
        num_original: numOriginal,
        num_fabricante: numFabricante,
        descricao: produtoDescricao,
        quantidade: quantidade,
      });

      atualizarTabelaProdutos();
      limparCamposProduto();
    }
  } catch (error) {
    console.error("Erro ao verificar engenharia do produto:", error);
    toastr["error"](
      "Erro ao verificar engenharia do produto. Por favor, tente novamente.",
      "Erro"
    );
  }
}

function atualizarTabelaProdutos() {
  const tbody = $("#tabela_produtos tbody");
  const mobileContainer = $("#mobile_produtos_container");

  // Limpa ambos os containers
  tbody.empty();
  mobileContainer.empty();

  produtosAdicionados.forEach((produto, index) => {
    // Versão desktop (tabela)
    const row = `
      <tr data-id="${produto.id}">
        <td>${produto.codigo}</td>
        <td>${produto.num_original || "-"}</td>
        <td>${produto.num_fabricante || "-"}</td>
        <td>${produto.descricao}</td>
        <td class="text-right">${produto.quantidade}</td>
        <td>
          <button type="button" class="btn btn-sm btn-warning btn-editar-produto" data-index="${index}">
            <i class="fas fa-edit"></i>
          </button>
          <button type="button" class="btn btn-sm btn-danger btn-remover-produto" data-index="${index}">
            <i class="fas fa-trash"></i>
          </button>
        </td>
      </tr>
    `;
    tbody.append(row);

    // Versão mobile (card)
    const card = `
      <div class="card mb-3" data-id="${produto.id}">
        <div class="card-header bg-primary text-white">
          <h6 class="card-title mb-0">${produto.descricao}</h6>
        </div>
        <div class="card-body">
          <p class="mb-1"><strong>Código:</strong> ${produto.codigo}</p>
          <p class="mb-1"><strong>Identificação:</strong> ${
            produto.num_original || "-"
          }</p>
          <p class="mb-1"><strong>Cód. Barras:</strong> ${
            produto.num_fabricante || "-"
          }</p>
          <p class="mb-1"><strong>Quantidade:</strong> ${produto.quantidade}</p>
        </div>
        <div class="card-footer text-right">
          <button type="button" class="btn btn-sm btn-warning btn-editar-produto" data-index="${index}">
            <i class="fas fa-edit"></i> Editar
          </button>
          <button type="button" class="btn btn-sm btn-danger btn-remover-produto" data-index="${index}">
            <i class="fas fa-trash"></i> Remover
          </button>
        </div>
      </div>
    `;
    mobileContainer.append(card);
  });
}

function limparCamposProduto() {
  $("#produto_id").val("");
  $("#produto_codigo").val("");
  $("#produto_descricao").val("").removeAttr("title");
  $("#produto_quantidade").val(1);
  if (typeof window.selecionarQuantidadeLote === "function") {
    window.selecionarQuantidadeLote(1);
  }
  if ($("#wrapper_quantidade_select").length) {
    $("#wrapper_quantidade_select").show();
    $("#produto_quantidade").hide();
    $("#icone_toggle_quantidade").removeClass("fa-list").addClass("fa-edit");
    $("#btn_toggle_quantidade")
      .attr("title", "Editar quantidade")
      .attr("data-original-title", "Editar quantidade");
  }
}

function removerProduto(index) {
  produtosAdicionados.splice(index, 1);
  atualizarTabelaProdutos();
}

function editarProduto(index) {
  const produto = produtosAdicionados[index];

  $("#produto_id")
    .val(produto.id)
    .data("num_original", produto.num_original)
    .data("num_fabricante", produto.num_fabricante);
  $("#produto_codigo").val(produto.codigo);
  $("#produto_descricao").val(produto.descricao).attr("title", produto.descricao);
  $("#produto_quantidade").val(produto.quantidade);

  const qtdNum = parseInt(produto.quantidade) || 1;
  if (typeof window.selecionarQuantidadeLote === "function") {
    window.selecionarQuantidadeLote(qtdNum);
  }
  if ($("#wrapper_quantidade_select").length) {
    if (qtdNum > 50) {
      $("#wrapper_quantidade_select").hide();
      $("#produto_quantidade").show().val(qtdNum);
      $("#icone_toggle_quantidade").removeClass("fa-edit").addClass("fa-list");
      $("#btn_toggle_quantidade")
        .attr("title", "Voltar para quantidades pré-definidas (1 a 50)")
        .attr("data-original-title", "Voltar para quantidades pré-definidas (1 a 50)");
    } else {
      $("#wrapper_quantidade_select").show();
      $("#produto_quantidade").hide();
      $("#icone_toggle_quantidade").removeClass("fa-list").addClass("fa-edit");
      $("#btn_toggle_quantidade")
        .attr("title", "Editar quantidade")
        .attr("data-original-title", "Editar quantidade");
    }
  }

  // Remove o produto da lista para evitar duplicação
  produtosAdicionados.splice(index, 1);
  atualizarTabelaProdutos();
}

function getDataAtualFormatada() {
  const data = new Date();
  const dia = String(data.getDate()).padStart(2, "0");
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const ano = data.getFullYear();
  return `${ano}-${mes}-${dia}`;
}

function getHoraAtualFormatada() {
  const data = new Date();
  const horas = String(data.getHours()).padStart(2, "0");
  const minutos = String(data.getMinutes()).padStart(2, "0");
  const segundos = String(data.getSeconds()).padStart(2, "0");
  return `${horas}:${minutos}:${segundos}`;
}

let dtColaboradores = null;
let colaboradoresAdicionados = [];

function buscarColaborador() {
  const modal = $("#modal-busca-colaborador");
  const table = $("#datatable-colaboradores");
  const isMobile = window.matchMedia("(max-width: 767px)").matches;

  modal.modal({
    show: true,
    backdrop: "static",
  });

  modal.on("shown.bs.modal", function () {
    modal.removeAttr("aria-hidden");
  });

  modal.on("hidden.bs.modal", function () {
    modal.attr("aria-hidden", "true");
  });

  if (dtColaboradores !== null) {
    dtColaboradores.destroy();
  }

  table.empty(); // Limpa completamente o conteúdo

  if (isMobile) {
    // Cria a estrutura básica para mobile
    table.html(`
      <div class="input-group mb-3" id="mobile-colaborador-search-container">
        <input type="text" id="mobile-colaborador-search" class="form-control" placeholder="Buscar colaborador...">
        <div class="input-group-append">
          <button class="btn btn-outline-secondary" type="button" id="mobile-colaborador-search-btn">
            <i class="fas fa-search"></i>
          </button>
        </div>
      </div>
      <ul class="list-group" id="mobile-colaboradores-list"></ul>
    `);

    const list = $("#mobile-colaboradores-list");

    // Remove eventos anteriores para evitar duplicação
    $("#mobile-colaborador-search-btn").off("click");
    $("#mobile-colaborador-search").off("keypress");

    // Configura busca para mobile
    $("#mobile-colaborador-search-btn").on("click", function () {
      loadMobileColaboradores($("#mobile-colaborador-search").val());
    });

    $("#mobile-colaborador-search").on("keypress", function (e) {
      if (e.which === 13) {
        loadMobileColaboradores($(this).val());
      }
    });

    // Função para carregar colaboradores no formato mobile
    const loadMobileColaboradores = async (searchText = "") => {
      list
        .empty()
        .append('<li class="list-group-item text-center">Carregando...</li>');

      try {
        const response = await api_get("/colaborador/", {
          limit: 20,
          texto: searchText,
        });

        list.empty();

        if (response.data && response.data.length > 0) {
          response.data.forEach((item) => {
            const li = $(`
              <li class="list-group-item" style="cursor: pointer" 
                  data-id="${item.codigo}"
                  data-nome="${item.nome}"
                  data-funcao="${item.funcao?.nome || ""}">
                <b>Código:</b> <span>${item.codigo}</span><br>
                <b>Nome:</b> <span>${item.nome}</span><br>
                <b>Função:</b> <span>${item.funcao?.nome || "-"}</span><br>
                <b>Ativo:</b> <span>${item.ativo === "S" ? "Sim" : "Não"}</span>
              </li>
            `);
            list.append(li);
          });
        } else {
          list.append(
            '<li class="list-group-item text-center">Nenhum colaborador encontrado</li>'
          );
        }
      } catch (error) {
        console.error("Erro ao carregar colaboradores:", error);
        list
          .empty()
          .append(
            '<li class="list-group-item text-center">Erro ao carregar colaboradores</li>'
          );
      }
    };

    // Configura clique para selecionar colaborador no mobile
    list.off("click").on("click", "li", function () {
      const colaboradorId = $(this).data("id");
      const colaboradorNome = $(this).data("nome");

      $("#colaborador_id").val(colaboradorId);
      $("#colaborador_codigo").val(colaboradorId);
      $("#colaborador_nome").val(colaboradorNome);

      modal.modal("hide");
    });

    // Carrega os colaboradores iniciais
    loadMobileColaboradores();
  } else {
    // Configuração para desktop (mantém o código original)
    dtColaboradores = table.DataTable({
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
      columns: [
        { data: "codigo", title: "Código" },
        { data: "nome", title: "Nome" },
        {
          data: null,
          title: "Função",
          render: function (data) {
            return data?.funcao?.nome || "";
          },
        },
        {
          data: "ativo",
          title: "Ativo",
          render: function (data) {
            return data === "S" ? "Sim" : "Não";
          },
        },
      ],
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
        if (data.order[0].column == 1) column_to_order = "nome";
        if (data.order[0].column == 2) column_to_order = "funcao";
        if (data.order[0].column == 3) column_to_order = "ativo";

        var params_get = {
          offset: data.start,
          limit: data.length,
          ordem: JSON.stringify([
            { campo: column_to_order, ordem: data.order[0].dir },
          ]),
          texto: data.search.value,
        };

        try {
          const response = await api_get("/colaborador/", params_get);

          const dadosFormatados = response.data.map((item) => {
            return {
              codigo: item.codigo || "",
              nome: item.nome || "",
              funcao: item.funcao || null,
              ativo: item.ativo || "N",
            };
          });

          callback({
            draw: data.draw,
            recordsTotal: response.total,
            recordsFiltered: response.total,
            data: dadosFormatados,
          });
        } catch (error) {
          console.error("Erro ao carregar colaboradores:", error);
          callback({
            draw: data.draw,
            recordsTotal: 0,
            recordsFiltered: 0,
            data: [],
          });
        }
      },
    });

    table.on("click", "tbody tr", function () {
      const rowData = dtColaboradores.row(this).data();
      if (rowData) {
        $("#colaborador_codigo").val(rowData.codigo);
        $("#colaborador_nome").val(rowData.nome);
        $("#colaborador_id").val(rowData.codigo);

        modal.modal("hide");
      }
    });
  }
}

function adicionarColaborador() {
  const colaboradorId = $("#colaborador_id").val();
  const colaboradorCodigo = $("#colaborador_codigo").val();
  const colaboradorNome = $("#colaborador_nome").val();

  if (!colaboradorId || !colaboradorCodigo || !colaboradorNome) {
    toastr["error"]("Selecione um colaborador válido.", "Erro");
    return;
  }

  const colaboradorExistente = colaboradoresAdicionados.find(
    (c) => c.id === colaboradorId
  );

  if (colaboradorExistente) {
    toastr["warning"]("Este colaborador já foi adicionado.", "Aviso");
    return;
  }

  colaboradoresAdicionados.push({
    id: colaboradorId,
    codigo: colaboradorCodigo,
    nome: colaboradorNome,
  });

  atualizarTabelaColaboradores();
  limparCamposColaborador();
}

function atualizarTabelaColaboradores() {
  const tbody = $("#tabela_colaboradores tbody");
  const mobileContainer = $("#mobile_colaboradores_container");

  // Limpa ambos os containers
  tbody.empty();
  mobileContainer.empty();

  colaboradoresAdicionados.forEach((colaborador, index) => {
    // Versão desktop (tabela)
    const row = `
      <tr data-id="${colaborador.id}">
        <td>${colaborador.codigo}</td>
        <td>${colaborador.nome}</td>
        <td>-</td>
        <td>
          <button type="button" class="btn btn-sm btn-danger btn-remover-colaborador" data-index="${index}">
            <i class="fas fa-trash"></i>
          </button>
        </td>
      </tr>
    `;
    tbody.append(row);

    // Versão mobile (card)
    const card = `
      <div class="card mb-3" data-id="${colaborador.id}">
        <div class="card-header bg-info text-white">
          <h6 class="card-title mb-0">${colaborador.nome}</h6>
        </div>
        <div class="card-body">
          <p class="mb-1"><strong>Código:</strong> ${colaborador.codigo}</p>
          <p class="mb-1"><strong>Função:</strong> -</p>
        </div>
        <div class="card-footer text-right">
          <button type="button" class="btn btn-sm btn-danger btn-remover-colaborador" data-index="${index}">
            <i class="fas fa-trash"></i> Remover
          </button>
        </div>
      </div>
    `;
    mobileContainer.append(card);
  });
}

function limparCamposColaborador() {
  $("#colaborador_id").val("");
  $("#colaborador_codigo").val("");
  $("#colaborador_nome").val("");
}

function removerColaborador(index) {
  colaboradoresAdicionados.splice(index, 1);
  atualizarTabelaColaboradores();
}

async function enviarProdutosLote(loteCodigo, isFinalizar = false) {
  try {
    const produtosLote = produtosAdicionados.map((produto, index) => ({
      lote: loteCodigo,
      item: index + 1,
      produto: produto.id,
      qtde: produto.quantidade,
      ...(isFinalizar && { produzido: produto.quantidade }),
    }));

    const response = await api_post(
      "/prod_lote/",
      JSON.stringify(produtosLote)
    );

    if (response && response.success) {
      return true;
    } else {
      console.error("Erro ao salvar produtos do lote:", response);
      return false;
    }
  } catch (error) {
    console.error("Erro ao enviar produtos do lote:", error);
    throw error;
  }
}

async function enviarResponsaveisLote(loteCodigo) {
  try {
    const responsaveisLote = colaboradoresAdicionados.map((colaborador) => ({
      lote: loteCodigo,
      id_responsavel: colaborador.id,
    }));

    if (responsaveisLote.length === 0) {
      return true;
    }

    const response = await api_post(
      "/resp_lote/",
      JSON.stringify(responsaveisLote)
    );

    if (response && response.success) {
      return true;
    } else {
      console.error("Erro ao salvar responsáveis do lote:", response);
      return false;
    }
  } catch (error) {
    console.error("Erro ao enviar responsáveis do lote:", error);
    throw error;
  }
}

async function verificarEngenhariasEAtualizarEstoques(
  setorId,
  isFinalizar = false
) {
  try {
    if (produtosAdicionados.length === 0) {
      return;
    }

    const updates = [];
    const dataAtual = new Date().toISOString();

    for (const produto of produtosAdicionados) {
      const response = await api_get("/prod_engenharia/", {
        produto: produto.id,
        limit: 1000,
      });

      if (!response.data || response.data.length === 0) {
        continue;
      }

      for (const itemEngenharia of response.data) {
        const subprodutoId = itemEngenharia.subproduto;
        const quantidadeParaSubtrair =
          itemEngenharia.quantidade * produto.quantidade;

        const estoqueResponse = await api_get(
          `/prod_setor/find/${subprodutoId}/${setorId}`
        );

        if (
          !estoqueResponse ||
          !estoqueResponse.success ||
          !estoqueResponse.data
        ) {
          console.warn(
            `Subproduto ${subprodutoId} não encontrado no setor ${setorId}.`
          );
          continue;
        }

        const registrosEstoque = Array.isArray(estoqueResponse.data)
          ? estoqueResponse.data
          : [estoqueResponse.data];

        for (const registroEstoque of registrosEstoque) {
          const estoqueAtual = parseFloat(registroEstoque.estoque);

          if (isNaN(estoqueAtual)) {
            console.warn(
              `Estoque atual inválido para subproduto ${subprodutoId}`
            );
            continue;
          }

          const novoEstoque = estoqueAtual - quantidadeParaSubtrair;

          updates.push({
            codigo: registroEstoque.codigo,
            produto: subprodutoId,
            setor: setorId,
            estoque: novoEstoque.toFixed(7),
            data_ultima_atualizacao: dataAtual,
          });
        }
      }

      // atualiza o estoque do produto principal (adicionar a quantidade)
      const estoqueProdutoPrincipalResponse = await api_get(
        `/prod_setor/find/${produto.id}/${setorId}`
      );

      if (
        estoqueProdutoPrincipalResponse &&
        estoqueProdutoPrincipalResponse.success &&
        estoqueProdutoPrincipalResponse.data
      ) {
        const registrosEstoquePrincipal = Array.isArray(
          estoqueProdutoPrincipalResponse.data
        )
          ? estoqueProdutoPrincipalResponse.data
          : [estoqueProdutoPrincipalResponse.data];

        for (const registroEstoquePrincipal of registrosEstoquePrincipal) {
          const estoqueAtualPrincipal = parseFloat(
            registroEstoquePrincipal.estoque
          );

          if (!isNaN(estoqueAtualPrincipal)) {
            const novoEstoquePrincipal =
              estoqueAtualPrincipal + produto.quantidade;

            updates.push({
              codigo: registroEstoquePrincipal.codigo,
              produto: produto.id,
              setor: setorId,
              estoque: novoEstoquePrincipal.toFixed(7),
              data_ultima_atualizacao: dataAtual,
            });
          }
        }
      }
    }

    if (updates.length === 0) {
      return;
    }

    const updateResponse = await api_put(
      "/prod_setor/",
      null,
      JSON.stringify(updates)
    );
    return updateResponse;
  } catch (error) {
    console.error("Erro ao verificar engenharias e atualizar estoques:", error);
    throw error;
  }
}

let composicaoEditada = [];
let produtoAtualComposicao = null;
let setorIdComposicao = null;

// Função para mostrar o seletor de produtos
async function mostrarSeletorProdutos(setorId) {
  return new Promise((resolve) => {
    // Pequeno timeout para garantir que o DOM esteja pronto no iOS
    setTimeout(async () => {
      const { value: produtoId } = await showAlert({
        title: "Selecione o Produto",
        input: "select",
        inputOptions: produtosAdicionados.reduce((options, produto) => {
          options[produto.id] = `${produto.codigo} - ${produto.descricao}`;
          return options;
        }, {}),
        inputPlaceholder: "Selecione um produto",
        showCancelButton: true,
        confirmButtonText: "Editar Composição",
        cancelButtonText: "Cancelar",
        inputValidator: (value) => {
          if (!value) {
            return "Você precisa selecionar um produto!";
          }
        },
      });
      resolve(produtoId);
    }, 100);
  });
}

// Função para carregar a composição do produto no modal
async function carregarComposicaoParaEdicao(produtoId, setorId) {
  try {
    showGlobalOverlay("Carregando composição...");

    const produto = produtosAdicionados.find((p) => p.id == produtoId);
    $("#produto-atual-nome").text(`${produto.codigo} - ${produto.descricao}`);

    const response = await api_get("/prod_engenharia/", {
      produto: produtoId,
      limit: 1000,
    });

    if (!response.data || response.data.length === 0) {
      hideGlobalOverlay();
      toastr["error"](
        "Nenhuma composição encontrada para este produto.",
        "Erro"
      );
      return false;
    }

    const tbody = $("#tabela-composicao tbody");
    tbody.empty();

    // Marca os itens como ativos inicialmente
    composicaoEditada = response.data.map((item) => ({
      ...item,
      nova_quantidade: item.quantidade,
      ativo: true // Novo campo para controlar se o item está ativo
    }));

    atualizarTabelaComposicao();

    produtoAtualComposicao = produtoId;
    setorIdComposicao = setorId;

    hideGlobalOverlay();
    $("#modal-edicao-composicao").modal("show");
    return true;
  } catch (error) {
    hideGlobalOverlay();
    console.error("Erro ao carregar composição:", error);
    toastr["error"]("Erro ao carregar composição do produto.", "Erro");
    return false;
  }
}

// Função para atualizar estoques com a composição editada
async function atualizarEstoquesComComposicaoEditada(setorId) {
  try {
    if (!composicaoEditada.length || !produtoAtualComposicao) {
      return false;
    }

    const updates = [];
    const dataAtual = new Date().toISOString();

    // Filtra apenas os itens que NÃO foram removidos
    const itensAtivos = composicaoEditada.filter(item => 
      item.removido !== true && item.ativo !== false
    );

    console.log('Itens ativos para atualização de estoque:', itensAtivos);

    // Define o produto principal antes de usar no loop
    const produtoPrincipal = produtosAdicionados.find(
      (p) => p.id == produtoAtualComposicao
    );

    if (!produtoPrincipal) return false;

    // Processa apenas os subprodutos ativos (não removidos)
    for (const item of itensAtivos) {
      const subprodutoId = item.subproduto;
      const quantidadeEditada = parseFloat(item.nova_quantidade || item.quantidade);

      if (isNaN(quantidadeEditada)) continue;

      // Busca o estoque atual do subproduto
      const estoqueResponse = await api_get(
        `/prod_setor/find/${subprodutoId}/${setorId}`
      );

      if (!estoqueResponse || !estoqueResponse.success || !estoqueResponse.data) {
        console.warn(`Subproduto ${subprodutoId} não encontrado no setor ${setorId}.`);
        continue;
      }

      const registrosEstoque = Array.isArray(estoqueResponse.data)
        ? estoqueResponse.data
        : [estoqueResponse.data];

      for (const registroEstoque of registrosEstoque) {
        const estoqueAtual = parseFloat(registroEstoque.estoque);

        if (isNaN(estoqueAtual)) {
          console.warn(`Estoque atual inválido para subproduto ${subprodutoId}`);
          continue;
        }

        // Multiplica a quantidade da engenharia pela quantidade total do produto no lote
        const quantidadeParaSubtrair = quantidadeEditada * parseFloat(produtoPrincipal.quantidade);
        const novoEstoque = estoqueAtual - quantidadeParaSubtrair;

        updates.push({
          codigo: registroEstoque.codigo,
          produto: subprodutoId,
          setor: setorId,
          estoque: novoEstoque.toFixed(7),
          data_ultima_atualizacao: dataAtual,
        });
      }
    }

    // Atualiza o estoque do produto principal (adiciona a quantidade)
    if (produtoPrincipal) {
      const estoqueProdutoPrincipalResponse = await api_get(
        `/prod_setor/find/${produtoAtualComposicao}/${setorId}`
      );

      if (estoqueProdutoPrincipalResponse &&
          estoqueProdutoPrincipalResponse.success &&
          estoqueProdutoPrincipalResponse.data) {
        
        const registrosEstoquePrincipal = Array.isArray(estoqueProdutoPrincipalResponse.data)
          ? estoqueProdutoPrincipalResponse.data
          : [estoqueProdutoPrincipalResponse.data];

        for (const registroEstoquePrincipal of registrosEstoquePrincipal) {
          const estoqueAtualPrincipal = parseFloat(registroEstoquePrincipal.estoque);

          if (!isNaN(estoqueAtualPrincipal)) {
            const novoEstoquePrincipal = estoqueAtualPrincipal + produtoPrincipal.quantidade;

            updates.push({
              codigo: registroEstoquePrincipal.codigo,
              produto: produtoAtualComposicao,
              setor: setorId,
              estoque: novoEstoquePrincipal.toFixed(7),
              data_ultima_atualizacao: dataAtual,
            });
          }
        }
      }
    }

    console.log('Updates de estoque a serem enviados:', updates);

    if (updates.length > 0) {
      const updateResponse = await api_put(
        "/prod_setor/",
        null,
        JSON.stringify(updates)
      );
      return updateResponse && updateResponse.success;
    }

    return true; // Retorna true mesmo se não houver updates (itens removidos)
  } catch (error) {
    console.error("Erro ao atualizar estoques com composição editada:", error);
    throw error;
  }
}

async function enviarMovimentacoesProdNotas(loteCodigo, setorId) {
  try {
    const movimentacoes = [];

    //console.log('Iniciando preparação de movimentações para prod_notas');

    // Processa cada produto principal
    for (const [index, produto] of produtosAdicionados.entries()) {
      //console.log('Processando produto principal:', produto.id);

      // Movimentação de ENTRADA para o produto principal
      const produtoInfo = await api_get(`/produto/${produto.id}`);

      const movimentacaoPrincipal = {
        // Campos originais
        CHAVE_MVTO: loteCodigo,
        ITEM: index + 1,
        TIPO: "P", //Produção - Produto Acabado
        ENT_SAI: "E",
        MOV_SALDO: "N",
        PRODUTO: produto.id,
        UNIDADE: produtoInfo.unid_prod?.sigla || "UN",
        FATOR_VAL: produtoInfo.unid_prod?.fator_val || 1,
        FATOR_QTDE: produtoInfo.unid_prod?.fator_qtde || 1,
        quantidade: produto.quantidade,
        data_movimento: new Date().toISOString().split("T")[0],
        hora_movimento: new Date().toTimeString().split(" ")[0],
        usuario: $('input[name="usuario_id"]').val(),
        setor: setorId,

        // Campos obrigatórios adicionais (valores fixos)
        valor_unitario: "0.00",
        valor_desconto: "0.00",
        total: "0.00",
        produto_id: produto.id,
        chave_mvto: loteCodigo,
        item: index + 1,
        tipo: "P",
        ent_sai: "E",
      };

      //console.log('Movimentação principal preparada:', movimentacaoPrincipal);
      movimentacoes.push(movimentacaoPrincipal);

      // Busca a engenharia do produto para movimentações de SAÍDA
      const responseEngenharia = await api_get("/prod_engenharia/", {
        produto: produto.id,
        limit: 1000,
      });

      if (responseEngenharia.data && responseEngenharia.data.length > 0) {
        for (const [
          engIndex,
          itemEngenharia,
        ] of responseEngenharia.data.entries()) {
          const subprodutoInfo = await api_get(
            `/produto/${itemEngenharia.subproduto}`
          );

          // Pega a quantidade unitária da engenharia e a quantidade do produto no lote
          const qEng = parseFloat(itemEngenharia.quantidade || 0);
          const qLote = parseFloat(produto.quantidade || 0);
          const qtdeTotalCalculada = qEng * qLote;

          const movimentacaoEngenharia = {
            // Campos originais
            CHAVE_MVTO: loteCodigo,
            ITEM: engIndex + 1,
            TIPO: "PU", //Produto Utilizado
            ENT_SAI: "S",
            MOV_SALDO: "N",
            PRODUTO: itemEngenharia.subproduto,
            UNIDADE: subprodutoInfo.unid_prod?.sigla || "UN",
            FATOR_VAL: subprodutoInfo.unid_prod?.fator_val || 1,
            FATOR_QTDE: subprodutoInfo.unid_prod?.fator_qtde || 1,
            quantidade: qtdeTotalCalculada,
            data_movimento: new Date().toISOString().split("T")[0],
            hora_movimento: new Date().toTimeString().split(" ")[0],
            usuario: $('input[name="usuario_id"]').val(),
            setor: setorId,

            // Campos obrigatórios adicionais (valores fixos)
            valor_unitario: "0.00",
            valor_desconto: "0.00",
            total: "0.00",
            produto_id: itemEngenharia.subproduto,
            chave_mvto: loteCodigo,
            item: engIndex + 1,
            tipo: "PU",
            ent_sai: "S",
          };

          //console.log('Movimentação de engenharia preparada:', movimentacaoEngenharia);
          movimentacoes.push(movimentacaoEngenharia);
        }
      }
    }

    //console.log('Total de movimentações preparadas:', movimentacoes.length);

    // Envia todas as movimentações para a API
    if (movimentacoes.length > 0) {
      //console.log('Enviando movimentações para API prod_notas...');

      const resultados = [];

      for (const movimentacao of movimentacoes) {
        try {
          //console.log('Enviando movimentação individual:', movimentacao);
          const response = await api_post(
            "/prod_notas/",
            JSON.stringify(movimentacao)
          );
          //console.log('Resposta da API:', response);
          resultados.push(response);
        } catch (error) {
          console.error("Erro ao enviar movimentação:", error);
          resultados.push({ error: error.message });
        }
      }

      return resultados.every((result) => !result.error);
    }

    return true;
  } catch (error) {
    console.error("Erro ao enviar movimentações:", error);
    throw error;
  }
}

const timer = 2000;

let lastClickedButton = null;

async function enviarMovimentacoesProdNotasComComposicaoEditada(loteCodigo) {
  try {
    if (!composicaoEditada.length || !produtoAtualComposicao) {
      return false;
    }

    const movimentacoes = [];
    const produtoPrincipal = produtosAdicionados.find(
      (p) => p.id == produtoAtualComposicao
    );

    if (!produtoPrincipal) return false;

    // Movimentação do produto principal (ENTRADA)
    const produtoInfo = await api_get(`/produto/${produtoPrincipal.id}`);

    movimentacoes.push({
      CHAVE_MVTO: loteCodigo,
      ITEM: 1,
      TIPO: "P",
      ENT_SAI: "E",
      MOV_SALDO: "N",
      PRODUTO: produtoPrincipal.id,
      UNIDADE: produtoInfo.unid_prod?.sigla || "",
      FATOR_VAL: produtoInfo.unid_prod?.fator_val || 1,
      FATOR_QTDE: produtoInfo.unid_prod?.fator_qtde || 1,
      quantidade: produtoPrincipal.quantidade,
      data_movimento: new Date().toISOString().split("T")[0],
      hora_movimento: new Date().toTimeString().split(" ")[0],
      usuario: $('input[name="usuario_id"]').val(),
      setor: setorIdComposicao,
      valor_unitario: "0.00",
      valor_desconto: "0.00",
      total: "0.00",
      produto_id: produtoPrincipal.id,
      chave_mvto: loteCodigo,
      item: 1,
      tipo: "P",
      ent_sai: "E",
    });

    // Movimentações apenas dos subprodutos ativos (SAÍDA)
    const itensAtivos = composicaoEditada.filter(item => item.ativo !== false);
    
    for (const [index, item] of itensAtivos.entries()) {
      const subprodutoInfo = await api_get(`/produto/${item.subproduto}`);

      movimentacoes.push({
        CHAVE_MVTO: loteCodigo,
        ITEM: index + 2, // +2 porque o item 1 é o produto principal
        TIPO: "PU",
        ENT_SAI: "S",
        MOV_SALDO: "N",
        PRODUTO: item.subproduto,
        UNIDADE: subprodutoInfo.unid_prod?.sigla || "",
        FATOR_VAL: subprodutoInfo.unid_prod?.fator_val || 1,
        // Multiplica a quantidade da engenharia (customizada ou original) pela quantidade do lote
        quantidade: parseFloat(item.nova_quantidade || item.quantidade) * parseFloat(produtoPrincipal.quantidade),
        data_movimento: new Date().toISOString().split("T")[0],
        hora_movimento: new Date().toTimeString().split(" ")[0],
        usuario: $('input[name="usuario_id"]').val(),
        setor: setorIdComposicao,
        valor_unitario: "0.00",
        valor_desconto: "0.00",
        total: "0.00",
        produto_id: item.subproduto,
        chave_mvto: loteCodigo,
        item: index + 2,
        tipo: "PU",
        ent_sai: "S",
      });
    }

    // Envia as movimentações
    if (movimentacoes.length > 0) {
      const resultados = [];

      for (const movimentacao of movimentacoes) {
        try {
          const response = await api_post(
            "/prod_notas/",
            JSON.stringify(movimentacao)
          );
          resultados.push(response);
        } catch (error) {
          console.error("Erro ao enviar movimentação:", error);
          resultados.push({ error: error.message });
        }
      }

      return resultados.every((result) => !result.error);
    }

    return true;
  } catch (error) {
    console.error("Erro ao preparar movimentações com composição editada:", error);
    throw error;
  }
}

// Função separada para finalizar o lote de montagem
async function finalizarLoteMontagem(form, setorId, isFinalizar) {
  return new Promise(async (resolve) => {
    try {
      const bodyData = {
        descricao: $('input[name="descricao"]').val(),
        data_abertura: $('input[name="data_abertura"]').val(),
        hora_abertura: $('input[name="hora_abertura"]').val(),
        origem: setorId,
        produtos: produtosAdicionados,
        usuario: $('input[name="usuario_id"]').val(),
        ...(isFinalizar && {
          data_fechamento: new Date().toISOString().split("T")[0],
          hora_fechamento: new Date().toTimeString().split(" ")[0],
          situacao: "F",
        }),
      };

      showGlobalOverlay("Criando lote...");
      const response = await api_post(
        "/lote_montagem/",
        JSON.stringify(bodyData)
      );

      if (response && response.codigo) {
        showGlobalOverlay("Registrando produtos...");
        const produtosEnviados = await enviarProdutosLote(
          response.codigo,
          isFinalizar
        );

        showGlobalOverlay("Registrando responsáveis...");
        const responsaveisEnviados = await enviarResponsaveisLote(
          response.codigo
        );

        // NOVO: Enviar composição do lote
        showGlobalOverlay("Registrando composição...");
        const composicaoEnviada = await enviarComposicaoLote(
          response.codigo,
          isFinalizar
        );

        if (produtosEnviados && responsaveisEnviados && composicaoEnviada) {
          if (isFinalizar) {
            try {
              showGlobalOverlay("Registrando movimentações...");
              await enviarMovimentacoesProdNotas(response.codigo, setorId);

              if (!composicaoEditada.length) {
                showGlobalOverlay("Atualizando estoques...");
                await verificarEngenhariasEAtualizarEstoques(setorId);
              }
            } catch (error) {
              console.error("Erro ao processar movimentações:", error);
            }
          }

          // Mensagem de sucesso baseada na ação
          if (isFinalizar) {
            toastr["success"](
              "Lote criado e finalizado com sucesso!",
              "Sucesso"
            );
          } else {
            toastr["success"]("Lote criado com sucesso!", "Sucesso");
          }

          resolve(true);
        } else {
          toastr["error"](
            "Lote criado, mas houve um erro ao registrar os produtos, responsáveis ou composição.",
            "Erro"
          );
          resolve(false);
        }
      } else {
        toastr["error"]("Erro ao criar lote de montagem.", "Erro");
        resolve(false);
      }
    } catch (error) {
      console.error("Erro ao criar lote de montagem:", error);
      toastr["error"]("Erro ao criar lote de montagem.", "Erro");
      resolve(false);
    }
  });
}

// Funções para controlar o overlay global
function showGlobalOverlay(message = "Processando, por favor aguarde...") {
  const overlay = $("#globalOverlay");
  overlay.find(".message").text(message);

  // Verifica se há modais abertos
  const modaisAbertos = $(".modal:visible");
  const sweetAlertsAbertos = $(".swal2-container").length > 0;

  // Se houver modais ou SweetAlerts, não mostra o overlay ou ajusta o z-index
  if (modaisAbertos.length > 0 || sweetAlertsAbertos) {
    overlay.hide();
    return;
  }

  overlay.css({
    display: "flex",
    "z-index": "99999",
  });

  overlay.addClass("active");
  $("body").css("overflow", "hidden");
}

function hideGlobalOverlay() {
  const overlay = $("#globalOverlay");
  overlay.hide();
  overlay.removeClass("active");
  $("body").css("overflow", "auto");
}
// Função para verificar se há modais abertos e ajustar o z-index
function adjustOverlayZIndex() {
  const overlay = $("#globalOverlay");

  // Se houver algum SweetAlert aberto, reduz o z-index do overlay
  if ($(".swal2-container").length > 0) {
    overlay.css("z-index", "9999");
  } else {
    overlay.css("z-index", "99999");
  }
}

// Adiciona um observador para SweetAlerts
const observer = new MutationObserver(function (mutations) {
  mutations.forEach(function (mutation) {
    if (mutation.addedNodes.length) {
      mutation.addedNodes.forEach(function (node) {
        if (node.classList && node.classList.contains("swal2-container")) {
          adjustOverlayZIndex();
        }
      });
    }
  });
});

observer.observe(document.body, { childList: true, subtree: true });

// Função para detectar iOS
function isIOS() {
  return (
    [
      "iPad Simulator",
      "iPhone Simulator",
      "iPod Simulator",
      "iPad",
      "iPhone",
      "iPod",
    ].includes(navigator.platform) ||
    (navigator.userAgent.includes("Mac") && "ontouchend" in document)
  );
}

// Função wrapper para SweetAlert compatível com iOS
function showAlert(options) {
  const iosOptions = isIOS()
    ? {
        customClass: {
          container: "swal2-ios-fix",
        },
        heightAuto: false,
      }
    : {};

  return Swal.fire({ ...options, ...iosOptions });
}

// Função para enviar produtos de composição para comp_lote
async function enviarComposicaoLote(loteCodigo, isFinalizar = false) {
  try {
    const composicoesLote = [];
    let itemIndex = 1;

    // Processa cada produto principal do lote
    for (const pLote of produtosAdicionados) {
      const qLote = parseFloat(pLote.quantidade || 0);

      // Verifica se estamos editando a composição deste produto específico
      const estaEditandoProdutoAtual = composicaoEditada.length > 0 && produtoAtualComposicao == pLote.id;

      if (estaEditandoProdutoAtual) {
        // Se estamos editando este produto, usa apenas os itens ativos da composicaoEditada
        const itensAtivos = composicaoEditada.filter(item => item.ativo !== false);

        if (itensAtivos.length > 0) {
          let seqIndex = 1;
          for (const itemEditado of itensAtivos) {
            const qUnitario = parseFloat(itemEditado.nova_quantidade !== undefined ? itemEditado.nova_quantidade : itemEditado.quantidade);
            const qtdeTotal = qUnitario * qLote;

            composicoesLote.push({
              lote: loteCodigo,
              item: itemIndex,
              seq: seqIndex,
              subproduto: itemEditado.subproduto,
              quantidade: qtdeTotal,
              qtde_montada: isFinalizar ? qtdeTotal : 0,
            });
            seqIndex++;
          }
        }
      } else {
        // Se não estamos editando este produto, busca a engenharia original
        const responseEngenharia = await api_get("/prod_engenharia/", {
          produto: pLote.id,
          limit: 1000,
        });

        if (responseEngenharia.data && responseEngenharia.data.length > 0) {
          let seqIndex = 1;
          for (const itemEngenharia of responseEngenharia.data) {
            const qEngenharia = parseFloat(itemEngenharia.quantidade || 0);
            const qtdeTotal = qEngenharia * qLote;

            composicoesLote.push({
              lote: loteCodigo,
              item: itemIndex,
              seq: seqIndex,
              subproduto: itemEngenharia.subproduto,
              quantidade: qtdeTotal,
              qtde_montada: isFinalizar ? qtdeTotal : 0,
            });
            seqIndex++;
          }
        }
      }
      itemIndex++;
    }

    // Se não há composições, retorna true (não é erro)
    if (composicoesLote.length === 0) {
      console.log('Nenhum item para enviar para comp_lote');
      return true;
    }

    // Log para depuração - Verifique no console do navegador (F12)
    console.log('Dados enviados para comp_lote:', composicoesLote);

    // Envia para a API
    const response = await api_post(
      "/comp_lote/",
      JSON.stringify(composicoesLote)
    );

    if (response && response.success) {
      console.log('Composição enviada com sucesso para comp_lote');
      return true;
    } else {
      console.error('Erro ao salvar composição do lote:', response);
      return false;
    }
  } catch (error) {
    console.error('Erro ao enviar composição do lote:', error);
    throw error;
  }
}


function removerItemComposicao(subprodutoId) {
  const itemIndex = composicaoEditada.findIndex(item => item.subproduto === subprodutoId);
  if (itemIndex !== -1) {
    // Remove completamente o item do array
    composicaoEditada.splice(itemIndex, 1);
    atualizarTabelaComposicao();
    
  }
}

function atualizarTabelaComposicao() {
  const tbody = $("#tabela-composicao tbody");
  tbody.empty();

  // Agora usa todos os itens, pois removemos completamente os excluídos
  composicaoEditada.forEach((item, index) => {
    const row = `
      <tr data-id="${item.subproduto}">
        <td>${item.subproduto}</td>
        <td>${item.produto_info?.descricao || "-"}</td>
        <td class="text-right">${item.quantidade}</td>
        <td>
          <input type="number" class="form-control quantidade-composicao text-right" 
                 value="${item.nova_quantidade}" min="0" step="0.0001"
                 data-id="${item.subproduto}">
        </td>
        <td>
          <button type="button" class="btn btn-sm btn-danger btn-remover-item-composicao" 
                  data-id="${item.subproduto}" title="Remover item">
            <i class="fas fa-trash"></i>
          </button>
        </td>
      </tr>
    `;
    tbody.append(row);
  });

  // Reaplica os eventos - IMPORTANTE: Use event delegation para evitar problemas
  $(document).off('change', '.quantidade-composicao').on('change', '.quantidade-composicao', function () {
    const subprodutoId = $(this).data("id");
    const novaQuantidade = parseFloat($(this).val());

    const item = composicaoEditada.find((i) => i.subproduto == subprodutoId);
    if (item) {
      item.nova_quantidade = novaQuantidade;
      toastr["info"]("Quantidade atualizada.", "Info");
    }
  });

  $(document).off('click', '.btn-remover-item-composicao').on('click', '.btn-remover-item-composicao', function () {
    const subprodutoId = $(this).data("id");
    removerItemComposicao(subprodutoId);
  });
}

// Função para carregar informações do produto quando adicionado à composição
async function carregarInfoProdutoComposicao(produtoId) {
  try {
    const response = await api_get(`/produto/${produtoId}`);
    return {
      descricao: response.descricao || "Produto não encontrado",
      unidade: response.unid_prod?.sigla || "-"
    };
  } catch (error) {
    console.error("Erro ao carregar informações do produto:", error);
    return {
      descricao: "Erro ao carregar",
      unidade: "-"
    };
  }
}

async function buscarProdutoComp() {
  const setorId = $("#setor_id").val();
  if (!setorId) {
    toastr["error"]("Selecione um setor de estoque antes de buscar produtos.", "Erro");
    return;
  }

  // Fecha o modal de composição
  $("#modal-edicao-composicao").modal("hide");

  // Aguarda o modal de composição fechar completamente
  await new Promise((resolve) => {
    $("#modal-edicao-composicao").on("hidden.bs.modal", resolve);
  });

  // Abre o modal de busca de produtos
  const modal = $("#modal-busca-produto");
  const table = $("#datatable-produtos");
  const isMobile = window.matchMedia("(max-width: 767px)").matches;

  // Limpa e destrói a tabela DataTable, se existir
  if ($.fn.DataTable.isDataTable(table)) {
    table.DataTable().destroy();
  }
  table.empty();

    if (isMobile) {
      // Código mobile (mantido igual)
      table.html(`
        <div class="input-group mb-3" id="mobile-produto-search-container">
          <input type="text" id="mobile-produto-search" class="form-control" placeholder="Buscar produto...">
          <div class="input-group-append">
            <button class="btn btn-outline-secondary" type="button" id="mobile-produto-search-btn">
              <i class="fas fa-search"></i>
            </button>
          </div>
        </div>
        <ul class="list-group" id="mobile-produtos-list"></ul>
      `);

      const list = $("#mobile-produtos-list");

      modal.modal({
        show: true,
        backdrop: "static",
      });

      // Remove eventos anteriores
      $("#mobile-produto-search-btn").off("click");
      $("#mobile-produto-search").off("keypress");

      // Configura busca para mobile
      $("#mobile-produto-search-btn").on("click", function () {
        loadMobileProdutos($("#mobile-produto-search").val());
      });

      $("#mobile-produto-search").on("keypress", function (e) {
        if (e.which === 13) {
          loadMobileProdutos($(this).val());
        }
      });

      // Função para carregar produtos no formato mobile
      const loadMobileProdutos = async (searchText = "") => {
        list.empty().append('<li class="list-group-item text-center">Carregando...</li>');

        try {
          const response = await api_get("/produto/", {
            limit: 20,
            texto: searchText,
            setor: setorId,
            tipos_prod: 7,
            ativo: "S",
          });

          list.empty();

          if (response.data && response.data.length > 0) {
            response.data.forEach((item) => {
              const estoque = item.produto_setor?.estoque || 0;
              const li = $(`
                <li class="list-group-item" style="cursor: pointer" 
                    data-id="${item.codigo}"
                    data-descricao="${item.descricao}"
                    data-num_original="${item.num_original || ""}"
                    data-num_fabricante="${item.num_fabricante || ""}">
                  <b>Código:</b> <span>${item.codigo}</span><br>
                  <b>Descrição:</b> <span>${item.descricao}</span><br>
                  <b>Unidade:</b> <span>${item.unid_prod?.sigla || ""}</span><br>
                  <b>Estoque:</b> <span>${parseInt(estoque)}</span>
                </li>
              `);
              list.append(li);
            });
          } else {
            list.append('<li class="list-group-item text-center">Nenhum produto encontrado</li>');
          }
        } catch (error) {
          console.error("Erro ao carregar produtos:", error);
          list.empty().append('<li class="list-group-item text-center">Erro ao carregar produtos</li>');
        }
      };

      // Configura clique para selecionar produto no mobile - MODIFICADO
      list.off("click").on("click", "li", function () {
        const produtoId = $(this).data("id");
        const produtoDescricao = $(this).data("descricao");
        const numOriginal = $(this).data("num_original");
        const numFabricante = $(this).data("num_fabricante");

        // Fecha o modal de busca
        modal.modal("hide");
        
        // Aguarda o fechamento do modal de busca para abrir o de composição
        modal.on('hidden.bs.modal', function() {
          // Adiciona o produto à composição
          adicionarProdutoComposicao(produtoId, produtoDescricao, numOriginal, numFabricante);
          
          // Reabre o modal de composição
          $("#modal-edicao-composicao").modal("show");
        });
      });

      loadMobileProdutos();
    } else {
      // Configuração para desktop
      table.html(`
        <thead>
          <tr>
            <th>Código</th>
            <th>Descrição</th>
            <th>Unidade</th>
            <th>Estoque</th>
          </tr>
        </thead>
        <tbody></tbody>
      `);

      modal.modal({
        show: true,
        backdrop: "static",
      });

      // Configura evento para limpar ao fechar
      modal.on("hidden.bs.modal", function () {
        if ($.fn.DataTable.isDataTable(table)) {
          table.DataTable().destroy();
        }
        table.find("tbody").off("click");
      });

      // Inicializa o DataTable para desktop
      dtProdutos = table.DataTable({
        responsive: true,
        destroy: true,
        lengthChange: true,
        pageLength: 10,
        language: {
          url: "//cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json",
        },
        processing: true,
        serverSide: true,
        columns: [
          { data: "codigo" },
          {
            data: "descricao",
            render: function (data, type, row) {
              return type === "display"
                ? `<span style="cursor: pointer">${data}</span>`
                : data;
            },
          },
          {
            data: null,
            render: function (data) {
              return data?.unid_prod?.sigla || "";
            },
          },
          {
            data: null,
            render: function (data) {
              const estoque = data?.produto_setor?.estoque;
              return estoque ? parseInt(estoque) : "0";
            },
          },
        ],
        ajax: async (data, callback) => {
          try {
            const response = await api_get("/produto/", {
              offset: data.start,
              limit: data.length,
              texto: data.search.value,
              setor: setorId,
              tipos_prod: 7,
              ativo: "S",
            });

            const dadosFormatados = response.data.map((item) => ({
              codigo: item.codigo,
              descricao: item.descricao,
              unid_prod: item.unid_prod,
              identificao1: item.num_original,
              codigo_barras: item.num_fabricante,
              produto_setor: item.produto_setor,
            }));

            callback({
              draw: data.draw,
              recordsTotal: response.total,
              recordsFiltered: response.total,
              data: dadosFormatados,
            });
          } catch (error) {
            console.error("Erro:", error);
            callback({
              draw: data.draw,
              recordsTotal: 0,
              recordsFiltered: 0,
              data: [],
            });
          }
        },
      });

      // Configura evento de clique na linha para desktop - MODIFICADO
      table.on("click", "tbody tr", function () {
        const rowData = dtProdutos.row(this).data();
        if (rowData) {
          // Fecha o modal de busca
          modal.modal("hide");
          
          // Aguarda o fechamento do modal de busca
          modal.on('hidden.bs.modal', function() {
            // Adiciona o produto à composição
            adicionarProdutoComposicao(
              rowData.codigo, 
              rowData.descricao, 
              rowData.num_original || "", 
              rowData.num_fabricante || ""
            );
            
            // Reabre o modal de composição
            $("#modal-edicao-composicao").modal("show");
          });
        }
      });
    }
}

// Função para adicionar produto à composição
function adicionarProdutoComposicao(produtoId, produtoDescricao, numOriginal, numFabricante) {
  // Preenche os campos do formulário de composição
  $("#produto_id_comp").val(produtoId);
  $("#produto_codigo_comp").val(produtoId);
  $("#produto_descricao_comp").val(produtoDescricao);
  
  // Define a quantidade padrão como 1
  $("#produto_comp_quantidade").val(1);
}

// Função para adicionar produto à tabela de composição
$("#btn_adicionar_comp_produto").on("click", async function() {
  const produtoId = $("#produto_id_comp").val();
  const produtoCodigo = $("#produto_codigo_comp").val();
  const produtoDescricao = $("#produto_descricao_comp").val();
  const quantidade = parseFloat($("#produto_comp_quantidade").val());

  if (!produtoId || !quantidade || quantidade <= 0) {
    toastr["error"]("Selecione um produto e informe uma quantidade válida.", "Erro");
    return;
  }

  // Verifica se o produto já existe na composição
  const produtoExistente = composicaoEditada.find(item => item.subproduto == produtoId);

  if (produtoExistente) {
    showAlert({
      title: "Produto já adicionado",
      text: "Este produto já está na composição. Deseja atualizar a quantidade?",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Sim, atualizar",
      cancelButtonText: "Cancelar"
    }).then((result) => {
      if (result.isConfirmed) {
        produtoExistente.nova_quantidade = quantidade;
        atualizarTabelaComposicao();
        toastr["success"]("Quantidade atualizada.", "Sucesso");
      }
    });
    return;
  }

  // Carrega informações adicionais do produto
  showGlobalOverlay("Carregando informações do produto...");
  const produtoInfo = await carregarInfoProdutoComposicao(produtoId);
  hideGlobalOverlay();

  // Adiciona o produto à composição
  composicaoEditada.push({
    subproduto: produtoId,
    produto_info: {
      codigo: produtoCodigo,
      descricao: produtoDescricao,
      ...produtoInfo
    },
    quantidade: quantidade,
    nova_quantidade: quantidade
  });

  // Atualiza a tabela
  atualizarTabelaComposicao();

  // Limpa os campos
  $("#produto_id_comp").val("");
  $("#produto_codigo_comp").val("");
  $("#produto_descricao_comp").val("");
  $("#produto_comp_quantidade").val(1);
});

//Ações

// Monitora a abertura e fechamento de modais
$(document).on("show.bs.modal", ".modal", function () {
  adjustOverlayZIndex();
});

$(document).on("hidden.bs.modal", ".modal", function () {
  adjustOverlayZIndex();
});

// Rastreia o último botão clicado
$(document).on("click", "#finalizarLM", async function (e) {
  try {
    const permResponse = await fetch(api_url + "/lote_montagem/permissao/finalizar", {
      method: "GET",
      headers: headers,
    });
    if (!permResponse.ok) {
      e.preventDefault();
      e.stopImmediatePropagation();
      const permData = await permResponse.json().catch(() => ({}));
      Swal.fire({
        icon: "error",
        title: "Acesso Negado",
        html: permData.message || "Você não tem permissão para finalizar lote de montagem (063.07).",
      });
      return false;
    }
  } catch (err) {
    console.error("Erro ao verificar permissão na API:", err);
  }
});

$("form").on("submit", async function (e) {
  e.preventDefault();

  let isFinalizar = false;

  if (e.originalEvent && e.originalEvent.submitter) {
    isFinalizar = e.originalEvent.submitter.id === "finalizarLM";
  } else {
    isFinalizar = $(document.activeElement).attr("id") === "finalizarLM";
  }

  const setorId = $("#setor_id").val();

  if (produtosAdicionados.length === 0) {
    showAlert({
      title: "Lote sem Produtos",
      text: `Por favor, adicione pelo menos um produto ao lote para salvar!`,
      icon: "warning",
      confirmButtonText: "Voltar",
    });
    return;
  }

  if (colaboradoresAdicionados.length === 0) {
    showAlert({
      title: "Lote sem Responsável",
      text: `Por favor, adicione pelo menos um responsável ao lote para salvar!`,
      icon: "warning",
      confirmButtonText: "Voltar",
    });
    return;
  }

  try {
    const form = $(this)[0];

    if (isFinalizar) {
      try {
        const permResponse = await fetch(api_url + "/lote_montagem/permissao/finalizar", {
          method: "GET",
          headers: headers,
        });
        if (!permResponse.ok) {
          const permData = await permResponse.json().catch(() => ({}));
          Swal.fire({
            icon: "error",
            title: "Acesso Negado",
            html: permData.message || "Você não tem permissão para finalizar lote de montagem (063.07).",
          });
          return;
        }
      } catch (err) {
        console.error("Erro ao verificar permissão na API:", err);
      }

      const { isConfirmed } = await showAlert({
        title: "Alterar Composição?",
        text: "Deseja alterar a composição de algum produto antes de finalizar?",
        icon: "question",
        showCancelButton: true,
        confirmButtonText: "Sim, alterar",
        cancelButtonText: "Não, finalizar sem alterar",
        reverseButtons: true,
      });

      if (isConfirmed) {
        const produtoId = await mostrarSeletorProdutos(setorId);

        if (produtoId) {
          const carregou = await carregarComposicaoParaEdicao(
            produtoId,
            setorId
          );
          if (!carregou) {
            // Se não carregou a composição, finaliza normalmente
            showGlobalOverlay("Finalizando lote...");
            await finalizarLoteMontagem(form, setorId, true);
            hideGlobalOverlay();
            window.location.href = base_url + "/purchase/assembly_batch";
          }
          // Se carregou, o modal será aberto e o usuário pode editar
          // O salvamento só ocorrerá se ele confirmar a composição
        } else {
          // Usuário cancelou a seleção, finaliza normalmente
          showGlobalOverlay("Finalizando lote...");
          await finalizarLoteMontagem(form, setorId, true);
          hideGlobalOverlay();
          window.location.href = base_url + "/purchase/assembly_batch";
        }
      } else {
        // Usuário escolheu finalizar sem alterar composição
        showGlobalOverlay("Finalizando lote...");
        await finalizarLoteMontagem(form, setorId, true);
        hideGlobalOverlay();
        window.location.href = base_url + "/purchase/assembly_batch";
      }
    } else {
      // Salvar sem finalizar
      showGlobalOverlay("Salvando lote...");
      await finalizarLoteMontagem(form, setorId, false);
      hideGlobalOverlay();
      window.location.href = base_url + "/purchase/assembly_batch";
    }
  } catch (error) {
    hideGlobalOverlay();
    console.error("Erro no processo:", error);
    toastr["error"]("Ocorreu um erro durante o processo.", "Erro");
  }
});

// Função para confirmar a composição editada e finalizar
$("#btn-confirmar-composicao").on("click", async function () {
  try {
    $("#modal-edicao-composicao .overlay").removeClass("d-none");

    // Primeiro, finaliza o lote de montagem
    const form = $("form")[0];
    const setorId = $("#setor_id").val();
    
    showGlobalOverlay("Criando lote...");
    const response = await api_post("/lote_montagem/", JSON.stringify({
      descricao: $('input[name="descricao"]').val(),
      data_abertura: $('input[name="data_abertura"]').val(),
      hora_abertura: $('input[name="hora_abertura"]').val(),
      origem: setorId,
      produtos: produtosAdicionados,
      usuario: $('input[name="usuario_id"]').val(),
      data_fechamento: new Date().toISOString().split("T")[0],
      hora_fechamento: new Date().toTimeString().split(" ")[0],
      situacao: "F",
    }));

    if (response && response.codigo) {
      const loteCodigo = response.codigo;
      
      // Envia produtos, responsáveis e composição
      showGlobalOverlay("Registrando produtos...");
      await enviarProdutosLote(loteCodigo, true);
      
      showGlobalOverlay("Registrando responsáveis...");
      await enviarResponsaveisLote(loteCodigo);
      
      showGlobalOverlay("Registrando composição...");
      await enviarComposicaoLote(loteCodigo, true);
      
      // Atualiza estoques e movimentações considerando apenas itens ativos
      showGlobalOverlay("Atualizando estoques...");
      await atualizarEstoquesComComposicaoEditada(setorId);
      
      showGlobalOverlay("Registrando movimentações...");
      await enviarMovimentacoesProdNotasComComposicaoEditada(loteCodigo);

      toastr["success"]("Lote criado e finalizado com sucesso!", "Sucesso");
      $("#modal-edicao-composicao").modal("hide");
      
      setTimeout(() => {
        window.location.href = base_url + "/purchase/assembly_batch";
      }, 1000);
    } else {
      toastr["error"]("Erro ao criar lote de montagem.", "Erro");
    }
  } catch (error) {
    console.error("Erro ao confirmar composição:", error);
    toastr["error"]("Erro ao processar composição editada.", "Erro");
  } finally {
    $("#modal-edicao-composicao .overlay").addClass("d-none");
    hideGlobalOverlay();
  }
});

$('#btn-editar-outro-produto').on('click', async function() {
  // Apenas fecha o modal temporariamente para mostrar o seletor
  $('#modal-edicao-composicao').modal('hide');
  
  const produtoId = await mostrarSeletorProdutos(setorIdComposicao);
  
  if (produtoId) {
    await carregarComposicaoParaEdicao(produtoId, setorIdComposicao);
  } else {
    // Se o usuário cancelou a seleção, reabre o modal com a composição atual
    if (produtoAtualComposicao) {
      $('#modal-edicao-composicao').modal('show');
    }
  }
});

$("#btn-cancelar-composicao").on("click", function () {
  // Limpa as variáveis de composição editada
  composicaoEditada = [];
  produtoAtualComposicao = null;
  setorIdComposicao = null;

  // Apenas fecha o modal sem fazer mais nada
  $("#modal-edicao-composicao").modal("hide");
});

// Adicione também um evento para quando o modal é fechado pelo "X"


$(document).ready(function () {
  $("#data_abertura").val(getDataAtualFormatada());
  $("#hora_abertura").val(getHoraAtualFormatada());

  $("#setor_id").on("blur", () => {
    GetSetorEstoqueId();
  });
  $("#setor_btn").on("click", () => {
    getEstoque();
  });

  $("#btn_busca_produto").on("click", buscarProduto);

  $("#btn_busca_produto_comp").on("click", buscarProdutoComp);

  $("#btn_adicionar_produto").on("click", adicionarProduto);

  $("#tabela_produtos").on("click", ".btn-remover-produto", function () {
    const index = $(this).data("index");
    removerProduto(index);
  });

  $("#tabela_produtos").on("click", ".btn-editar-produto", function () {
    const index = $(this).data("index");
    editarProduto(index);
  });

  $("#produto_quantidade").on("keypress", function (e) {
    if (e.which === 13) {
      adicionarProduto();
      return false;
    }
  });

  // O controle do dropdown dinâmico e alternância manual de quantidade é gerenciado pela view form.php / m_form.php
  $("#btn_busca_colaborador").on("click", buscarColaborador);
  $("#btn_adicionar_colaborador").on("click", adicionarColaborador);

  $("#tabela_colaboradores").on(
    "click",
    ".btn-remover-colaborador",
    function () {
      const index = $(this).data("index");
      removerColaborador(index);
    }
  );

  $(document).on("click", ".btn-remover-produto", function () {
    const index = $(this).data("index");
    removerProduto(index);
  });

  $(document).on("click", ".btn-editar-produto", function () {
    const index = $(this).data("index");
    editarProduto(index);
  });

  $(document).on("click", ".btn-remover-colaborador", function () {
    const index = $(this).data("index");
    removerColaborador(index);
  });
});