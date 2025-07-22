import { api_post } from "../../helpers/api/post.js";
import { api_get } from "../../helpers/api/get.js";
import { api_put } from "../../helpers/api/put.js";
import { datatable_sector as dt_setEstoque } from "../sectors/utils/datatable.js";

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
    const response = await api_get('/empresa/', { situacao: 'A' });
    empresas = response.data || [];
    
    const select = $('#empresa_select');
    select.empty();
    
    if (empresas.length > 0) {
      select.append('<option value="">Selecione uma empresa</option>');
      
      empresas.forEach(empresa => {
        select.append(`<option value="${empresa.codigo}">${empresa.codigo} / ${empresa.nome_fantasia}</option>`);
      });
    } else {
      select.append('<option value="">Nenhuma empresa encontrada</option>');
    }
  } catch (error) {
    console.error('Erro ao carregar empresas:', error);
    $('#empresa_select').html('<option value="">Erro ao carregar empresas</option>');
  }
}

function getEstoque() {
  const modal = $("#modal-setEstoque");
  
  // Configuração do modal
  modal.modal({
    show: true,
    backdrop: 'static'
  });

  carregarEmpresas();
  
  $('#empresa_select').off('change').on('change', function() {
    const empresaId = $(this).val();
    if (empresaId) {
      $('#filial_id').val(empresaId);
      
      if ($.fn.DataTable.isDataTable("#datatable-sector")) {
        $("#datatable-sector").DataTable().ajax.reload();
      }
    }
  });
  
  if ($.fn.DataTable.isDataTable("#datatable-sector")) {
    $("#datatable-sector").DataTable().destroy();
  }
  
  $("#datatable-sector tbody").off('click');
  
  dt_setEstoque(true, "#datatable-sector", function() {
    const empresaId = $('#empresa_select').val();
    return empresaId ? { empresa: empresaId } : {};
  });

  $("#datatable-sector tbody").on("click", "tr", function() {
    let setorCodigo = this.childNodes[0].innerText.trim();
    let setorNome = this.childNodes[2].innerText.trim();

    $("#setor_id").val(setorCodigo);
    $("#setor").text(setorCodigo + " / " + setorNome);
    modal.modal("hide");
  });
}

function buscarProduto() {
  const setorId = $("#setor_id").val();
  if (!setorId) {
    toastr["error"]("Selecione um setor de estoque antes de buscar produtos.", "Erro");
    return;
  }

  const modal = $("#modal-busca-produto");
  const table = $("#datatable-produtos");

  modal.off('shown.bs.modal hidden.bs.modal');
  table.find('tbody').off('click');
  
  if ($.fn.DataTable.isDataTable(table)) {
    table.DataTable().destroy();
    table.empty();
  }
  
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
    backdrop: 'static'
  });
  
  // Configura evento para limpar ao fechar
  modal.on('hidden.bs.modal', function() {
    if ($.fn.DataTable.isDataTable(table)) {
      table.DataTable().destroy();
    }
    table.find('tbody').off('click');
  });
  
  // Inicializa o DataTable
  dtProdutos = table.DataTable({
    responsive: true,
    destroy: true,
    lengthChange: true,
    pageLength: 10,
    language: {
      url: "//cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json"
    },
    processing: true,
    serverSide: true,
    columns: [
      { data: "codigo" },
      { data: "descricao",
        render: function(data, type, row) {
        return type === 'display' ? 
          `<span style="cursor: pointer">${data}</span>` : 
          data;
        }
       },
      { 
        data: null,
        render: function(data) {
          return data?.unid_prod?.sigla || '';
        }
      },
      { 
        data: null,
        render: function(data) {
          const estoque = data?.produto_setor?.estoque;
          return estoque ? parseInt(estoque) : '0';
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
          identificao1: item.num_original,
          codigo_barras: item.num_fabricante,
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
  
  // Configura evento de clique na linha
  table.on("click", "tbody tr", function() {
    const rowData = dtProdutos.row(this).data();
    if (rowData) {
      $("#produto_id").val(rowData.codigo);
      $("#produto_codigo").val(rowData.codigo); 
      $("#produto_descricao").val(rowData.descricao);
      
      $("#produto_id")
        .data("num_original", rowData.num_original || '')
        .data("num_fabricante", rowData.num_fabricante || '');
      
      $("#produto_quantidade").val(1).focus();
      modal.modal("hide");
    }
  });
}

async function adicionarProduto() {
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

  // Verifica se o produto possui engenharia
  try {
    const response = await api_get('/prod_engenharia/', { 
      produto: produtoId,
      limit: 1 // Apenas precisamos saber se existe algum registro
    });
    
    // Verifica se há pelo menos um registro de engenharia para o produto
    if (!response.data || response.data.length === 0) {
     Swal.fire({
        title: 'Produto sem Engenharia',
        text: `O produto ${produtoCodigo} - ${produtoDescricao} não possui engenharia. Por favor selecione um produto que possui engenharia`,
        icon: 'warning',
        confirmButtonText: 'OK',
      });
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

async function verificarEngenhariasEAtualizarEstoques(setorId, isFinalizar = false) {
  try {
    if (produtosAdicionados.length === 0) {
      return;
    }

    const updates = [];
    const dataAtual = new Date().toISOString();

    for (const produto of produtosAdicionados) {
      const response = await api_get('/prod_engenharia/', {
        produto: produto.id,
        limit: 1000
      });

      if (!response.data || response.data.length === 0) {
        continue;
      }

      for (const itemEngenharia of response.data) {
        const subprodutoId = itemEngenharia.subproduto;
        const quantidadeParaSubtrair = itemEngenharia.quantidade * produto.quantidade;

        // Busca o registro pelo produto e setor
        const estoqueResponse = await api_get(`/prod_setor/find/${subprodutoId}/${setorId}`);

        if (!estoqueResponse || !estoqueResponse.success || !estoqueResponse.data) {
          console.warn(`Subproduto ${subprodutoId} não encontrado no setor ${setorId}.`);
          continue;
        }

        const registrosEstoque = Array.isArray(estoqueResponse.data) ? estoqueResponse.data : [estoqueResponse.data];

        for (const registroEstoque of registrosEstoque) {
          const estoqueAtual = parseFloat(registroEstoque.estoque);

          if (isNaN(estoqueAtual)) {
            console.warn(`Estoque atual inválido para subproduto ${subprodutoId}`);
            continue;
          }

          const novoEstoque = estoqueAtual - quantidadeParaSubtrair;

          updates.push({
            codigo: registroEstoque.codigo,
            produto: subprodutoId,
            setor: setorId,
            estoque: novoEstoque.toFixed(7),
            data_ultima_atualizacao: dataAtual
          });
        }
      }
    }

    if (updates.length === 0) {
      return;
    }

    const updateResponse = await api_put('/prod_setor/', null, JSON.stringify(updates));
    return updateResponse;
  } catch (error) {
    console.error("Erro ao verificar engenharias e atualizar estoques:", error);
    throw error;
  }
}

async function enviarProdutosLote(loteCodigo, isFinalizar = false) {
  try {
    const produtosLote = produtosAdicionados.map((produto, index) => ({
      lote: loteCodigo,
      item: index + 1,
      produto: produto.id,
      qtde: produto.quantidade,
      ...(isFinalizar && { produzido: produto.quantidade })
    }));

    const response = await api_post('/prod_lote/', JSON.stringify(produtosLote));
    
    if (response && response.success) {
      return true;
    } else {
      console.error('Erro ao salvar produtos do lote:', response);
      return false;
    }
  } catch (error) {
    console.error('Erro ao enviar produtos do lote:', error);
    throw error;
  }
}

async function enviarResponsaveisLote(loteCodigo) {
  try {
    const responsaveisLote = colaboradoresAdicionados.map(colaborador => ({
      lote: loteCodigo,
      id_responsavel: colaborador.id
    }));

    if (responsaveisLote.length === 0) {
      return true;
    }

    const response = await api_post('/resp_lote/', JSON.stringify(responsaveisLote));
    
    if (response && response.success) {
      return true;
    } else {
      console.error('Erro ao salvar responsáveis do lote:', response);
      return false;
    }
  } catch (error) {
    console.error('Erro ao enviar responsáveis do lote:', error);
    throw error;
  }
}

const timer = 2000;

$('form').on('submit', async function(e) {
  e.preventDefault();
  
  const isFinalizar = $(e.originalEvent.submitter).attr('id') === 'finalizarLM';
  const setorId = $("#setor_id").val();
  
  if (produtosAdicionados.length === 0) {
    Swal.fire({
      title: 'Lote sem Produtos',
      text: `Por favor, adicione pelo menos um produto ao lote para salvar!`,
      icon: 'warning',
      confirmButtonText: 'Voltar',
    });
    return;
  }
  
  var form = $(this)[0];
  
  const bodyData = {
    descricao: $('input[name="descricao"]').val(),
    data_abertura: $('input[name="data_abertura"]').val(),
    hora_abertura: $('input[name="hora_abertura"]').val(),
    origem: setorId,
    produtos: produtosAdicionados,
    usuario: $('input[name="usuario_id"]').val(),
    ...(isFinalizar && {
      data_fechamento: new Date().toISOString().split('T')[0],
      hora_fechamento: new Date().toTimeString().split(' ')[0],
      situacao: 'F'
    })
  };
  
  try {
    const response = await api_post('/lote_montagem/', JSON.stringify(bodyData));
    
    if (response && response.codigo) {
      const produtosEnviados = await enviarProdutosLote(response.codigo, isFinalizar);
      const responsaveisEnviados = await enviarResponsaveisLote(response.codigo);
      
      if (produtosEnviados && responsaveisEnviados) {
        let mensagem = "Lote de Montagem #" + response.codigo + " criado com produtos e responsáveis registrados.";
        
        if (isFinalizar) {
          try {
            await verificarEngenhariasEAtualizarEstoques(setorId);
            mensagem += " Estoques atualizados com sucesso.";
          } catch (error) {
            console.error("Erro ao atualizar estoques:", error);
            mensagem += " Houve um erro ao atualizar estoques.";
          }
        }
        toastr["success"](mensagem, "Sucesso");
        
        form.reset();
        produtosAdicionados = [];
        colaboradoresAdicionados = [];
        atualizarTabelaProdutos();
        atualizarTabelaColaboradores();
      } else {
        toastr["error"]("Lote criado, mas houve um erro ao registrar os produtos ou responsáveis.", "Erro");
      }
      setTimeout(() => {
          window.location.href = base_url + '/purchase/assembly_batch';
        }, timer);
    } else {
      toastr["error"]("Erro ao criar lote de montagem.", "Erro");
    }
  } catch (error) {
    console.error("Erro ao criar lote de montagem:", error);
    toastr["error"]("Erro ao criar lote de montagem.", "Erro");
  }
});

$(document).ready(function () {
  $('#data_abertura').val(getDataAtualFormatada());
  $('#hora_abertura').val(getHoraAtualFormatada());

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