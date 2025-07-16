import { api_post } from "../../helpers/api/post.js";
import { api_get } from "../../helpers/api/get.js";
import { datatable_sector as dt_setEstoque } from "../sectors/utils/datatable.js";
import { datatable as dtFilial } from "../../param/companies/utils/datatable.js";

async function GetEmpresaId() {
  let filial_id = $("#filial_id").val();
  $("#filial_spin").show();

  if (!filial_id) {
    await api_get("/empresa/", { situacao: 'A' }).then((response) => {
      filial_id = response.data[0].codigo;
    });
  }
  api_get("/empresa/" + filial_id, { situacao: 'A' }).then((response) => {
    GetEmpresaIdData(response);
  });
}

function GetEmpresaIdData(response) {
  $("#filial_spin").hide();

  if (response != null) {
    $("#filial_id").val(response.codigo);
    $("#filial").text(response.codigo + " / " + response.razao_social);
    $("#empresa_p").text("");

    $(".parametro_campo").hide();
    response.parametro_campos.map((r) => {
      if (r.ativo == "S") {
        $("#campo_" + r.campo).show();
      }
    });
  } else {
    $("#filial_id").val("");
    $("#filial").text("");
    $("#empresa_p").text("Empresa não encontrada");
  }
}

function getEmpresa() {
  $("#modal-empresa").modal("show");

  $("#datatable-empresa").DataTable().destroy();
  dtFilial(true, "#datatable-empresa");

  $("#datatable-empresa tbody").on("click", "tr", function () {
    $("#filial_id").val(this.childNodes[0].innerText);
    $("#filial").text(
      this.childNodes[0].innerText + " / " + this.childNodes[1].innerText
    );
    $("#modal-empresa").modal("hide");
  });
}


// Variável para controlar a DataTable de produtos
let dtProdutos = null;
let produtosAdicionados = [];

function GetSetorEstoqueId() {
  $("#setor_spin").show();
  api_get("/setor/" + $("#setor_id").val(), { ativo: "S" })
    .then((response) => {
      console.log(response);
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

function getEstoque() {
  console.log('teste');
  const modal = $("#modal-setEstoque");
  
  // Configuração do modal
  modal.modal({
    show: true,
    backdrop: 'static'
  });
  
  // Remover aria-hidden quando aberto
  modal.on('shown.bs.modal', function() {
    modal.removeAttr('aria-hidden');
  });
  
  // Restaurar aria-hidden quando fechado
  modal.on('hidden.bs.modal', function() {
    modal.attr('aria-hidden', 'true');
  });

  // Destruir e recriar a DataTable
  if ($.fn.DataTable.isDataTable("#datatable-sector")) {
    $("#datatable-sector").DataTable().destroy();
  }
  
  // Limpar eventos anteriores para evitar duplicação
  $("#datatable-sector tbody").off('click');
  
  dt_setEstoque(true, "#datatable-sector");

  $("#datatable-sector tbody").on("click", "tr", function() {
    let setorCodigo = this.childNodes[0].innerText.trim();
    let setorNome = this.childNodes[1].innerText.trim();

    $("#setor_id").val(setorCodigo);
    $("#setor").text(setorCodigo + " / " + setorNome);
    modal.modal("hide");
  });
}

function buscarProduto() {
  // Obter o setor_id do campo no formulário
  const setorId = $("#setor_id").val();
  if (!setorId) {
    toastr["error"]("Selecione um setor de estoque antes de buscar produtos.", "Erro");
    return;
  }

  const modal = $("#modal-busca-produto");
  
  // Configuração do modal
  modal.modal({
    show: true,
    backdrop: 'static'
  });
  
  // Configuração da DataTable
  if (dtProdutos !== null) {
    dtProdutos.destroy();
  }
  
  dtProdutos = $("#datatable-produtos").DataTable({
    responsive: true,
    lengthChange: true,
    pageLength: 10,
    language: {
      url: "//cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json"
    },
    processing: true,
    serverSide: true,
    columns: [
      { data: "codigo", title: "Código" },
      { data: "descricao", title: "Descrição" },
      { 
        data: null, 
        title: "Unidade",
        render: function(data) {
          return data?.unid_prod?.sigla || '';
        }
      },
      { 
        data: null,
        title: "Estoque",
        render: function(data) {
          const estoque = data?.produto_setor?.estoque;
          return estoque ? parseInt(estoque) : '0';
        }
      },
      { 
        data: null,
        visible: false,
        render: function(data) {
          return data.num_original || '';
        }
      }
    ],
    ajax: async (data, callback) => {
      try {
        const response = await api_get('/produto/', {
          offset: data.start, 
          limit: data.length,
          texto: data.search.value,
          setor: setorId
        });
        
        const dadosFormatados = response.data.map(item => ({
          codigo: item.codigo,
          descricao: item.descricao,
          unid_prod: item.unid_prod,
          num_original: item.num_original,
          produto_setor: item.produto_setor
        }));

        callback({
          draw: data.draw,  
          recordsTotal: response.total,  
          recordsFiltered: response.total, 
          data: dadosFormatados
        });
      } catch (error) {
        console.error("Erro:", error);
        callback({
          draw: data.draw,
          recordsTotal: 0,
          recordsFiltered: 0,
          data: []
        });
      }
    }
  });
  
  $("#datatable-produtos tbody").on("click", "tr", function() {
  const rowData = dtProdutos.row(this).data();
  if (rowData) {
    // Preenche todos os campos necessários
    $("#produto_id").val(rowData.codigo);
    $("#produto_codigo").val(rowData.codigo);  // Adicionado esta linha
    $("#produto_descricao").val(rowData.descricao);
    
    // Adiciona dados extras se necessário
    $("#produto_id")
      .data("num_original", rowData.num_original || '')
      .data("num_fabricante", rowData.num_fabricante || '');
    
    // Foca no campo quantidade e fecha o modal
    $("#produto_quantidade").val(1).focus();
    modal.modal("hide");
    
    // Debug (opcional)
    console.log("Produto selecionado:", {
      id: rowData.codigo,
      codigo: rowData.codigo,
      descricao: rowData.descricao,
      estoque: rowData.produto_setor?.estoque
    });
  }
});
};

function adicionarProduto() {
  const produtoId = $("#produto_id").val();
  const produtoCodigo = $("#produto_codigo").val();
  const produtoDescricao = $("#produto_descricao").val();
  const numOriginal = $("#produto_id").data("num_original") || '';
  const numFabricante = $("#produto_id").data("num_fabricante") || '';
  const quantidade = parseInt($("#produto_quantidade").val());
  
  if (!produtoId || !produtoCodigo || !produtoDescricao || !quantidade || quantidade < 1) {
    toastr["error"]("Preencha todos os campos corretamente.", "Erro");
    return;
  }
  
  const produtoExistente = produtosAdicionados.find(p => p.id === produtoId);
  
  if (produtoExistente) {
    Swal.fire({
      title: 'Produto já adicionado',
      text: `O produto ${produtoCodigo} - ${produtoDescricao} já foi adicionado. Deseja atualizar a quantidade?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sim, atualizar',
      cancelButtonText: 'Cancelar'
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
      quantidade: quantidade
    });
    
    atualizarTabelaProdutos();
    limparCamposProduto();
  }
}

function atualizarTabelaProdutos() {
  const tbody = $("#tabela_produtos tbody");
  tbody.empty();
  
  produtosAdicionados.forEach((produto, index) => {
    const row = `
      <tr data-id="${produto.id}">
        <td>${produto.codigo}</td>
        <td>${produto.num_original || '-'}</td>
        <td>${produto.num_fabricante || '-'}</td>
        <td>${produto.descricao}</td>
        <td>${produto.quantidade}</td>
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
  });
}

function limparCamposProduto() {
  $("#produto_id").val("");
  $("#produto_codigo").val("");
  $("#produto_descricao").val("");
  $("#produto_quantidade").val(1);
}

function removerProduto(index) {
  produtosAdicionados.splice(index, 1);
  atualizarTabelaProdutos();
}

function editarProduto(index) {
  const produto = produtosAdicionados[index];
  
  $("#produto_id").val(produto.id)
    .data("num_original", produto.num_original)
    .data("num_fabricante", produto.num_fabricante);
  $("#produto_codigo").val(produto.codigo);
  $("#produto_descricao").val(produto.descricao);
  $("#produto_quantidade").val(produto.quantidade);
  
  // Remove o produto da lista para evitar duplicação
  produtosAdicionados.splice(index, 1);
  atualizarTabelaProdutos();
}

$('form').on('submit', function(e){
  e.preventDefault();
  
  if (produtosAdicionados.length === 0) {
    toastr["error"]("Adicione pelo menos um produto.", "Erro");
    return;
  }
  
  var form = $(this)[0];
  var body = JSON.stringify({
    descricao: $('input[name="descricao"]').val(),
    data_abertura: $('input[name="data_abertura"]').val(),
    hora_abertura: $('input[name="hora_abertura"]').val(),
    origem: $('#setor_id').val(),
    produtos: produtosAdicionados
  });
  
  api_post('/lote_montagem/', body).then(response => {
    toastr["success"]("Lote de Montagem #"+response.codigo+" criado.", "Sucesso");
    form.reset();
    produtosAdicionados = [];
    atualizarTabelaProdutos();
    window.history.back();
  });
});

function getDataAtualFormatada() {
  const data = new Date();
  const dia = String(data.getDate()).padStart(2, '0');
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const ano = data.getFullYear();
  return `${ano}-${mes}-${dia}`;
}

function getHoraAtualFormatada() {
  const data = new Date();
  const horas = String(data.getHours()).padStart(2, '0');
  const minutos = String(data.getMinutes()).padStart(2, '0');
  const segundos = String(data.getSeconds()).padStart(2, '0');
  return `${horas}:${minutos}:${segundos}`;
}

// Variáveis para controlar colaboradores
let dtColaboradores = null;
let colaboradoresAdicionados = [];

function buscarColaborador() {
  const modal = $("#modal-busca-colaborador");
  
  modal.modal({
    show: true,
    backdrop: 'static'
  });
  
  modal.on('shown.bs.modal', function() {
    modal.removeAttr('aria-hidden');
  });
  
  modal.on('hidden.bs.modal', function() {
    modal.attr('aria-hidden', 'true');
  });

  if (dtColaboradores !== null) {
    dtColaboradores.destroy();
  }
  
  $("#datatable-colaboradores tbody").off('click');
  
  dtColaboradores = $("#datatable-colaboradores").DataTable({
    responsive: true,
    lengthChange: true,
    pageLength: 10,
    autoWidth: false,
    ordering: true,
    language: {
      url: "//cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json"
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
        render: function(data) {
          return data?.funcao?.nome || '';
        }
      },
      { 
        data: "ativo", 
        title: "Ativo",
        render: function(data) {
          return data === 'S' ? 'Sim' : 'Não';
        }
      }
    ],
    columnDefs: [
      { responsivePriority: 1, targets: 0 },
      { responsivePriority: 2, targets: 1 },
      { responsivePriority: 3, targets: 2 },
      { responsivePriority: 4, targets: 3 }
    ],
    lengthMenu: [[10, 25, 50], [10, 25, 50]],
    aaSorting: [[0, 'desc']],
    ajax: async (data, callback) => {
      var column_to_order = "";
      if(data.order[0].column == 0) column_to_order = "codigo";
      if(data.order[0].column == 1) column_to_order = "nome";
      if(data.order[0].column == 2) column_to_order = "funcao";
      if(data.order[0].column == 3) column_to_order = "ativo";

      var params_get = { 
        offset: data.start, 
        limit: data.length, 
        ordem: JSON.stringify([{campo: column_to_order, ordem: data.order[0].dir}]),
        texto: data.search.value
      };

      try {
        const response = await api_get('/colaborador/', params_get);
        
        const dadosFormatados = response.data.map(item => {
          return {
            codigo: item.codigo || '',
            nome: item.nome || '',
            funcao: item.funcao || null,
            ativo: item.ativo || 'N'
          };
        });

        callback({
          "draw": data.draw,  
          "recordsTotal": response.total,  
          "recordsFiltered": response.total, 
          "data": dadosFormatados
        });
      } catch (error) {
        console.error("Erro ao carregar colaboradores:", error);
        callback({
          "draw": data.draw,
          "recordsTotal": 0,
          "recordsFiltered": 0,
          "data": []
        });
      }
    }
  });
  
  $("#datatable-colaboradores tbody").on("click", "tr", function() {
    const rowData = dtColaboradores.row(this).data();
    if (rowData) {
      $("#colaborador_codigo").val(rowData.codigo);
      $("#colaborador_nome").val(rowData.nome);
      $("#colaborador_id").val(rowData.codigo);
      
      modal.modal("hide");
    }
  });
}

function adicionarColaborador() {
  const colaboradorId = $("#colaborador_id").val();
  const colaboradorCodigo = $("#colaborador_codigo").val();
  const colaboradorNome = $("#colaborador_nome").val();
  
  if (!colaboradorId || !colaboradorCodigo || !colaboradorNome) {
    toastr["error"]("Selecione um colaborador válido.", "Erro");
    return;
  }
  
  const colaboradorExistente = colaboradoresAdicionados.find(c => c.id === colaboradorId);
  
  if (colaboradorExistente) {
    toastr["warning"]("Este colaborador já foi adicionado.", "Aviso");
    return;
  }
  
  colaboradoresAdicionados.push({
    id: colaboradorId,
    codigo: colaboradorCodigo,
    nome: colaboradorNome
  });
  
  atualizarTabelaColaboradores();
  limparCamposColaborador();
}

function atualizarTabelaColaboradores() {
  const tbody = $("#tabela_colaboradores tbody");
  tbody.empty();
  
  colaboradoresAdicionados.forEach((colaborador, index) => {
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

$(document).ready(function () {
  $('#data_abertura').val(getDataAtualFormatada());
  $('#hora_abertura').val(getHoraAtualFormatada());

  $("#filial_id").on("blur", () => {
    GetEmpresaId();
  });
  
  $("#filial_btn").on("click", () => {
    getEmpresa();
  });

  GetEmpresaId();

  $("#setor_id").on("blur", () => {
    GetSetorEstoqueId();
  });
  $("#setor_btn").on("click", () => {
    getEstoque();
  });
  
  $("#btn_busca_produto").on("click", buscarProduto);
  
  $("#btn_adicionar_produto").on("click", adicionarProduto);
  
  $("#tabela_produtos").on("click", ".btn-remover-produto", function() {
    const index = $(this).data("index");
    removerProduto(index);
  });
  
  $("#tabela_produtos").on("click", ".btn-editar-produto", function() {
    const index = $(this).data("index");
    editarProduto(index);
  });
  
  $("#produto_quantidade").on("keypress", function(e) {
    if (e.which === 13) {
      adicionarProduto();
      return false;
    }
  });
  $("#btn_busca_colaborador").on("click", buscarColaborador);
  $("#btn_adicionar_colaborador").on("click", adicionarColaborador);
  
  $("#tabela_colaboradores").on("click", ".btn-remover-colaborador", function() {
    const index = $(this).data("index");
    removerColaborador(index);
  });
});