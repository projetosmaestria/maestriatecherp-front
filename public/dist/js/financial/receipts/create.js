import { api_get } from "../../helpers/api/get.js";
import { api_post } from "../../helpers/api/post.js";
import { api_put } from "../../helpers/api/put.js";
import { GetVendedorId } from "../../pages/sales_modules/vendedor.js";
import { datatable as dtCliente } from "../../general/clients/utils/datatable.js";
import { datatable as dtFilial } from "../../param/companies/utils/datatable.js";
import { datatable as dtVendedor } from "../../general/collaborators/utils/datatable.js";
import { datatable as dtCentroCusto } from "../../financial/costs_center/utils/datatable.js";
import { datatable as dtTipoReceb } from "../../financial/receipt_type/utils/datatable.js";
import { datatable as dtPlanoFin } from "../../financial/financial_plan/utils/datatable.js";
import { datatable_faturamentos as dtFaturamento } from "../../financial/billings/utils/datatable.js";

async function GetEmpresaId() {
  let filial_id = $("#filial_id").val();
  $("#filial_spin").show();

  if (!filial_id) {
    await api_get("/empresa/", { situacao: "A" }).then((response) => {
      filial_id = response.data[0].codigo;
    });
  }
  api_get("/empresa/" + filial_id, { situacao: "A" }).then((response) => {
    GetEmpresaIdData(response);
  });
}

function GetEmpresaIdData(response) {
  $("#filial_spin").hide();

  if (response != null) {
    $("#filial_id").val(response.codigo);
    $("#filial").text(response.codigo + " / " + response.razao_social);
    $("#empresa_p").text("");

    // Carregar séries da empresa
    GetSerie();
    
    // Ocultar/mostrar campos conforme parâmetros
    $(".parametro_campo").hide();
    if (response.parametro_campos) {
      response.parametro_campos.map((r) => {
        if (r.ativo == "S") {
          $("#campo_" + r.campo).show();
        }
      });
    }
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
    GetSerie();
  });
}

function GetSerie() {
  if ($("#filial_id").val() != "") {
    let params_get = {
      filial: $("#filial_id").val(),
    };

    api_get("/serie/", params_get).then((response) => {
      let html = '<option value="">Selecione...</option>';
      
      // Verifique se há dados
      if (response && response.data && response.data.length > 0) {
        response.data.forEach((item) => {
          // Use item.codigo se existir, caso contrário use item.id
          const valor = item.codigo || item.id;
          const texto = item.nome || item.descricao || `Série ${valor}`;
          html += `<option value='${valor}'>${texto}</option>`;
        });
      } else {
        html = '<option value="">Nenhuma série encontrada</option>';
      }
      
      $("#serie").html(html);
      
      // Se estiver em modo de edição, selecione a série correta
      const serieSelecionada = $("#serie_selecionada").val();
      if (serieSelecionada) {
        $("#serie").val(serieSelecionada);
      }
    }).catch((error) => {
      console.error("Erro ao carregar séries:", error);
      $("#serie").html('<option value="">Erro ao carregar séries</option>');
    });
  } else {
    $("#serie").html('<option value="">Selecione uma empresa primeiro</option>');
  }
}

function GetClienteId() {
  $("#cliente_spin").show();
  api_get("/cliente/" + $("#cliente_id").val(), { ativo: "S" }).then(
    (response) => {
      $("#cliente_spin").hide();

      if (response != null) {
        let nome = response.nome;
        if (response.apelido && response.apelido !== response.nome) {
          nome = response.apelido + " / " + response.nome;
        }
        $("#cliente").text(response.codigo + " / " + nome);
        $("#cliente_p").text("");
        // vendedor
        if (response.vendedor != null) {
          $("#vendedor_id").val(response.vendedor.codigo);
          $("#vendedor").text(
            response.vendedor.codigo + " / " + response.vendedor.nome
          );

          GetVendedorId();
        }

        // tipo de recebimento
        if (response.tipo_recebimento_padrao != null) {
          $("#tipo_recebimento").val(
            response.tipo_recebimento_padrao.codigo
          );
        }

      } else {
        $("#cliente_id").val("");
        $("#cliente").text("");
        $("#cliente_p").text("Cliente não encontrado");
      }
    }
  );
}

function getCliente() {
  $("#modal-cliente").modal("show");
  $("#datatable-cliente").DataTable().destroy();
  dtCliente(true, "#datatable-cliente");

  $("#datatable-cliente tbody").on("click", "td", function () {
    var columnIndex = $(this).index();

    if (columnIndex === 1 || columnIndex === 2 || columnIndex === 3) {
      var row = $(this).closest("tr");
      var rowNodes = row[0].childNodes;

      SetCliente(rowNodes);

      $("#modal-cliente").modal("hide");
    }
  });
}

function SetCliente(data) {
  $("#cliente_id").val(data[0].innerText);
  $("#cliente").text(
    data[0].innerText + " / " + data[3].innerText + " / " + data[2].innerText
  );
  $("#pc_cliente_id").val(data[0].innerText);
  $("#pc_cliente").text(
    data[0].innerText + " / " + data[3].innerText + " / " + data[2].innerText
  );

  GetClienteId();
}

function EdicaoCliente(clienteId) {
  if (!clienteId) {
    Swal.fire({
      title: "Atenção",
      text: "Código do cliente não encontrado",
      icon: "warning",
    });
    return;
  }
  $("#modal-edit_cliente").modal("show");

  api_get(`/cliente/${clienteId}`)
    .then((response) => {
      if (response && response.codigo) {
        $('[name="cliente_codigo"]').val(response.codigo);
        $('input[name="cliente_tipo"][value="' + response.tipo + '"]').prop(
          "checked",
          true
        );
        $('input[name="cliente_ativo"][value="' + response.ativo + '"]').prop(
          "checked",
          true
        );
        $('[name="cliente_doc"]').val(response.doc);
        $('[name="cliente_nome"]').val(response.nome);
        $('[name="cliente_apelido"]').val(response.apelido);
        $('[name="cliente_telefone"]').val(response.telefone);
        $('[name="cliente_email"]').val(response.email);
        $('[name="cliente_rg"]').val(response.rg);
        $('[name="cliente_cep"]').val(response.cep);
        $('[name="cliente_endereco"]').val(response.endereco);
        $('[name="cliente_numero"]').val(response.numero);
        $('[name="cliente_complemento"]').val(response.complemento);
        $('[name="cliente_bairro"]').val(response.bairro);
        $('[name="cliente_cidade"]').val(response.cidade);
        $('[name="cliente_estado"]').val(response.estado);
        $('[name="cliente_codibge"]').val(response.codigo_ibge);
        $('[name="cliente_data_cadastro"]').val(
          moment(response.data_cadastro).isValid()
            ? moment(response.data_cadastro).format("DD/MM/YYYY")
            : ""
        );
      } else {
        Swal.fire({
          title: "Atenção",
          text: "Erro ao carregar os dados do cliente.",
          icon: "warning",
        });
      }
    })
    .catch((error) => {
      console.error("Erro ao buscar detalhes do cliente:", error);
    });
}

function SalvarEditClie() {
  let codigo = $('input[name="cliente_codigo"]').val();

  if (!codigo) {
    Swal.fire({
      title: "Atenção",
      text: "Código do cliente não encontrado",
      icon: "warning",
    });
    return;
  }

  var body = {
    codigo: codigo,
    tipo: $('input[name="cliente_tipo"]:checked').val(),
    ativo: $('input[name="cliente_ativo"]:checked').val(),
    doc: $('input[name="cliente_doc"]').val(),
    nome: $('input[name="cliente_nome"]').val(),
    apelido: $('input[name="cliente_apelido"]').val(),
    telefone: $('input[name="cliente_telefone"]').val(),
    email: $('input[name="cliente_email"]').val() || "",
    rg: $('input[name="cliente_rg"]').val() || "",
    cep: $('input[name="cliente_cep"]').val() || "",
    endereco: $('input[name="cliente_endereco"]').val() || "",
    numero: $('input[name="cliente_numero"]').val() || "",
    complemento: $('input[name="cliente_complemento"]').val() || "",
    bairro: $('input[name="cliente_bairro"]').val(),
    cidade: $('input[name="cliente_cidade"]').val(),
    estado: $('input[name="cliente_estado"]').val(),
    codigo_ibge: $('input[name="cliente_codibge"]').val(),
  };

  api_put(`/cliente/`, codigo, JSON.stringify(body))
    .then((response) => {
      toastr["success"]("Cliente #" + codigo + " salvo.", "Sucesso");
      $("#modal-edit_cliente").modal("hide");
    })
    .catch((error) => {
      toastr["danger"]("Erro na comunicação com a API.");
    });
}

function SalvarNC() {
  let subregioes = [];
  if ($("#subregiao_id").val() != "")
    subregioes.push({ subregiao_id: $("#subregiao_id").val() });

  let contatos = [];
  let tb_codigo = $(".tb_codigo");
  let tb_nome = $(".tb_nome");
  let tb_telefone = $(".tb_telefone");
  let tb_email = $(".tb_email");
  let tb_observacoes = $(".tb_observacoes");

  for (let i = 0; i < tb_nome.length; i++) {
    contatos.push({
      codigo: tb_codigo[i].innerText,
      nome: tb_nome[i].innerText,
      telefone: tb_telefone[i].innerText,
      email: tb_email[i].innerText,
      observacoes: tb_observacoes[i].innerText,
    });
  }

  var body = {
    codigo: $('input[name="id"]').val(),
    tipo: $('input[name="tipo"]').val(),
    nome: $('input[name="nome"]').val(),
    apelido: $('input[name="apelido"]').val(),
    doc: $('input[name="doc"]').val(),
    rg: $('input[name="rg"]').val(),
    ativo: "S",
    telefone: $('input[name="telefone"]').val(),
    email: $('input[name="email"]').val(),
    cep: $('input[name="cep"]').val(),
    endereco: $('input[name="logradouro"]').val(),
    numero: $('input[name="numero"]').val(),
    bairro: $('input[name="bairro"]').val(),
    complemento: $('input[name="complemento"]').val(),
    cidade: $('input[name="cidade"]').val(),
    estado: $('select[name="estado"]').val(),
    codigo_ibge: $('input[name="codibge"]').val(),
    subregioes,
    contatos,

    vendedor_id: 0,
    pais: 1058,
    observacoes: "",
    obs_bancaria: "",
    obs_comercial1: "",
    obs_comercial2: "",
    obs_comercial3: "",
    obs_pessoal: "",
    indicador_presenca: 0,
    rede_grupo_id: 0,
    transportadora_id: 0,
    forma_pagamento_id: 0,
    tipo_recebimento_id: 0,
  };

  api_get("/cliente/")
    .then((response) => {
      let clientes = response.data || [];

      let docExiste = clientes.some((cliente) => cliente.doc === body.doc);

      if (docExiste) {
        toastr["error"]("Este CPF/CNPJ já está cadastrado.");
        return;
      }

      api_post("/cliente/", JSON.stringify(body))
        .then(() => {
          toastr["success"](
            "Cliente #" + $("#id").val() + " salvo.",
            "Sucesso"
          );
          location.href = "/general/sales/work_order";
        })
        .catch((error) => {
          toastr["error"]("Erro na comunicação com a API.");
        });
    })
    .catch((error) => {
      toastr["error"]("Erro ao verificar documento.");
    });
}

function getVendedor() {
  $("#modal-vendedor").modal("show");
  $("#datatable-vendedor").DataTable().destroy();
  dtVendedor(true, "#datatable-vendedor");

  $("#datatable-vendedor tbody").on("click", "tr", function () {
    SetVendedor(this.childNodes);
    $("#modal-vendedor").modal("hide");
  });
}

function SetVendedor(data) {
  $("#vendedor_id").val(data[0].innerText);
  $("#vendedor").text(data[0].innerText + " / " + data[1].innerText);
  GetVendedorId();
}

function GetTipoReceb() {
  $("#modal-tipo_recebimento").modal("show");
  
  if ($.fn.DataTable.isDataTable('#datatable-tipo_recebimento')) {
    $('#datatable-tipo_recebimento').DataTable().destroy();
  }
  
  dtTipoReceb(true, "#datatable-tipo_recebimento");
  
  $('#datatable-tipo_recebimento tbody').off('click');
  $('#datatable-tipo_recebimento tbody').on('click', 'tr', function() {
    SetTipoReceb(this.childNodes);
    $("#modal-tipo_recebimento").modal("hide");
  });
}

function SetTipoReceb(data) {
  $("#tipo_recebimento_id").val(data[0].innerText);
  $("#tipo_recebimento").text(
    data[0].innerText + " / " + data[2].innerText
  );
  GetTipoRecebId();
}

function GetTipoRecebId() {
  let tipoRecebId = $("#tipo_recebimento_id").val();
  
  if (!tipoRecebId) {
    console.log("Nenhum ID de tipo de recebimento definido");
    return;
  }
  
  $("#tipo_recebimento_spin").show();
  api_get("/tipo_recebimento/" + tipoRecebId, { ativo: "S" })
    .then((response) => {
      $("#tipo_recebimento_spin").hide();

      if (response != null) {
        $("#tipo_recebimento").text(response.codigo + " / " + response.nome);
      } else {
        $("#tipo_recebimento_id").val("");
        $("#tipo_recebimento").text("");
      }
    })
    .catch((error) => {
      $("#tipo_recebimento_spin").hide();
      console.error("Erro ao buscar tipo de recebimento:", error);
    });
}

function GetCentroCusto() {
  $("#modal-centro_custo").modal("show");
  
  if ($.fn.DataTable.isDataTable('#datatable-centrocusto')) {
    $('#datatable-centrocusto').DataTable().destroy();
  }
  
  dtCentroCusto(true, "#datatable-centrocusto");
  
  $('#datatable-centrocusto tbody').off('click');
  $('#datatable-centrocusto tbody').on('click', 'tr', function() {
    SetCentroCusto(this.childNodes);
    $("#modal-centro_custo").modal("hide");
  });
}

function SetCentroCusto(data) {
  $("#centro_custo_id").val(data[0].innerText);
  $("#centro_custo").text(
    data[0].innerText + " / " + data[2].innerText
  );
  GetCentroCustoId();
}

function GetCentroCustoId() {
  let CentroCustoId = $("#centro_custo_id").val();
  
  if (!CentroCustoId) {
    console.log("Nenhum ID de centro de custo definido");
    return;
  }
  
  $("#centro_custo_spin").show();
  api_get("/centro_custo/" + CentroCustoId, { ativo: "S" })
    .then((response) => {
      $("#centro_custo_spin").hide();

      if (response != null) {
        $("#centro_custo").text(response.codigo + " / " + response.nome);
      } else {
        $("#centro_custo_id").val("");
        $("#centro_custo").text("");
      }
    })
    .catch((error) => {
      $("#centro_custo_spin").hide();
      console.error("Erro ao buscar centro de custo:", error);
    });
}

function GetPlanoFin() {
  $("#modal-plano_financeiro").modal("show");
  
  if ($.fn.DataTable.isDataTable('#datatable-plano_financeiro')) {
    $('#datatable-plano_financeiro').DataTable().destroy();
  }
  
  dtPlanoFin(true, "#datatable-plano_financeiro");
  
  $('#datatable-plano_financeiro tbody').off('click');
  $('#datatable-plano_financeiro tbody').on('click', 'tr', function() {
    SetPlanoFin(this.childNodes);
    $("#modal-plano_financeiro").modal("hide");
  });
}

function SetPlanoFin(data) {
  $("#plano_financeiro_id").val(data[0].innerText);
  $("#plano_financeiro").text(
    data[0].innerText + " / " + data[2].innerText
  );
  GetPlanoFinId();
}

function GetPlanoFinId() {
  let PlanoFinId = $("#plano_financeiro_id").val();
  
  if (!PlanoFinId) {
    console.log("Nenhum ID de Plano Financeiro definido");
    return;
  }
  
  $("#plano_financeiro_spin").show();
  api_get("/plano_financeiro/" + PlanoFinId, { ativo: "S" })
    .then((response) => {
      $("#plano_financeiro_spin").hide();

      if (response != null) {
        $("#plano_financeiro").text(response.codigo + " / " + response.nome);
      } else {
        $("#plano_financeiro_id").val("");
        $("#plano_financeiro").text("");
      }
    })
    .catch((error) => {
      $("#plano_financeiro_spin").hide();
      console.error("Erro ao buscar Plano Financeiro:", error);
    });
}

function GetFaturamento() {
  $("#modal-faturamentos").modal("show");
  
  if ($.fn.DataTable.isDataTable('#datatable-faturamentos')) {
    $('#datatable-faturamentos').DataTable().destroy();
  }
  
  dtFaturamento(true, "#datatable-faturamentos");
  
  $('#datatable-faturamentos tbody').off('click');
  $('#datatable-faturamentos tbody').on('click', 'tr', function() {
    SetFaturamento(this.childNodes);
    $("#modal-faturamentos").modal("hide");
  });
}

function SetFaturamento(data) {
  $("#faturamento_id").val(data[0].innerText);
  $("#faturamento").text(
    data[0].innerText + " / " + data[2].innerText
  );
  GetFaturamentoId();
}

function GetFaturamentoId() {
  let FaturamentoId = $("#faturamento_id").val();
  
  if (!FaturamentoId) {
    console.log("Nenhum ID de Plano Financeiro definido");
    return;
  }
  
  $("#faturamento_spin").show();
  api_get("/faturamentos/" + FaturamentoId)
    .then((response) => {
      $("#faturamento_spin").hide();

      if (response != null) {
        $("#faturamento").text(response.serie.nome + " / " + response.numero_nf);
      } else {
        $("#faturamento_id").val("");
        $("#faturamento").text("");
      }
    })
    .catch((error) => {
      $("#faturamento_spin").hide();
      console.error("Erro ao buscar Plano Financeiro:", error);
    });
}

function getProjetos() {
  $("#modal-projetos").modal("show");
  
  // Mostrar loading
  const $tableBody = $('#datatable-projetos tbody');
  $tableBody.html('<tr><td class="text-center"><div class="spinner-border" role="status"><span class="sr-only">Carregando...</span></div></td></tr>');
  
  // Destruir DataTable existente se houver
  if ($.fn.DataTable.isDataTable('#datatable-projetos')) {
    $('#datatable-projetos').DataTable().destroy();
  }
  
  // Buscar projetos ativos
  api_get('/projeto/', { ativo: 'S' })
    .then((response) => {
      $tableBody.empty();
      
      if (!response || !response.data || response.data.length === 0) {
        $tableBody.html('<tr><td class="text-center">Nenhum projeto encontrado</td></tr>');
        return;
      }
      
      // Adicionar cada projeto na tabela
      response.data.forEach(projeto => {
        const id = projeto.id_projeto || projeto.codigo || projeto.id;
        const descricao = projeto.descricao || '';
        const ativo = projeto.ativo === 'S' ? 'SIM' : 'NÃO';
        
        const row = `
          <tr data-id="${id}" data-descricao="${descricao}">
            <td>${id}</td>
            <td>${descricao}</td>
            <td>${ativo}</td>
          </tr>
        `;
        $tableBody.append(row);
      });
      
      // Inicializar DataTable
      const dataTable = $('#datatable-projetos').DataTable({
        pageLength: 10,
        language: {
          url: '//cdn.datatables.net/plug-ins/1.13.4/i18n/pt-BR.json'
        },
        order: [[0, 'asc']],
        columnDefs: [
          { targets: 0 },
          { targets: 1 },
          { targets: 2 },
          { className: "text-center", targets: 2 }
        ]
      });
      
      // Configurar evento de clique
      $('#datatable-projetos tbody').off('click');
      $('#datatable-projetos tbody').on('click', 'tr', function() {
        const data = dataTable.row(this).data();
        if (data) {
          const id = data[0];
          const descricao = data[1];
          SetProjeto(id, descricao);
          $("#modal-projetos").modal("hide");
        }
      });
    })
    .catch((error) => {
      console.error("Erro ao carregar projetos:", error);
      $tableBody.html('<tr><td colspan="3" class="text-center text-danger">Erro ao carregar projetos</td></tr>');
    });
}

// Função auxiliar para definir o projeto
function SetProjeto(id, descricao) {
  $("#projeto_id").val(id);
  $("#projeto").text(`${id} / ${descricao}`);
}

// Função para buscar detalhes do projeto pelo ID
function GetProjetoId() {
  const projetoId = $("#projeto_id").val();
  
  if (!projetoId) {
    return;
  }
  
  $("#projeto_spin").show();
  api_get(`/projeto/${projetoId}`, { ativo: "S" })
    .then((response) => {
      $("#projeto_spin").hide();

      if (response != null) {
        const id = response.id_projeto || response.codigo || response.id;
        $("#projeto").text(`${id} / ${response.descricao}`);
      } else {
        $("#projeto_id").val("");
        $("#projeto").text("");
      }
    })
    .catch((error) => {
      $("#projeto_spin").hide();
      console.error("Erro ao buscar projeto:", error);
    });
}

function getAtividades() {
  // Verificar se há um projeto selecionado
  const projetoId = $("#projeto_id").val();
  
  if (!projetoId || projetoId === "") {
    Swal.fire({
      icon: 'warning',
      title: 'Atenção',
      text: 'Selecione um projeto antes de buscar atividades.',
      confirmButtonText: 'OK'
    });
    return;
  }
  
  $("#modal-atividades").modal("show");
  
  // Mostrar loading
  const $tableBody = $('#datatable-atividades tbody');
  $tableBody.html('<tr><td colspan="3" class="text-center"><div class="spinner-border" role="status"><span class="sr-only">Carregando...</span></div></td></tr>');
  
  // Destruir DataTable existente se houver
  if ($.fn.DataTable.isDataTable('#datatable-atividades')) {
    $('#datatable-atividades').DataTable().destroy();
  }
  
  // Buscar atividades do projeto selecionado
  api_get('/projeto_atividade/', { lig_id_projeto: projetoId, ativo: 'S' })
    .then((response) => {
      $tableBody.empty();
      
      if (!response || !response.data || response.data.length === 0) {
        $tableBody.html('<tr><td colspan="3" class="text-center">Nenhuma atividade encontrada para este projeto</td></tr>');
        return;
      }
      
      // Adicionar cada atividade na tabela
      response.data.forEach(atividade => {
        const id = atividade.id_atividade || atividade.codigo || atividade.id;
        const descricao = atividade.descricao || '';
        const ativo = atividade.ativo === 'S' ? 'SIM' : 'NÃO';
        
        const row = `
          <tr data-id="${id}" data-descricao="${descricao}">
            <td>${id}</td>
            <td>${descricao}</td>
            <td class="text-center">${ativo}</td>
          </tr>
        `;
        $tableBody.append(row);
      });
      
      // Inicializar DataTable
      const dataTable = $('#datatable-atividades').DataTable({
        pageLength: 10,
        language: {
          url: '//cdn.datatables.net/plug-ins/1.13.4/i18n/pt-BR.json'
        },
        order: [[0, 'asc']],
        columnDefs: [
          { width: "20%", targets: 0 },
          { width: "60%", targets: 1 },
          { width: "20%", targets: 2 },
          { className: "text-center", targets: 2 }
        ]
      });
      
      // Configurar evento de clique
      $('#datatable-atividades tbody').off('click');
      $('#datatable-atividades tbody').on('click', 'tr', function() {
        const data = dataTable.row(this).data();
        if (data) {
          const id = data[0];
          const descricao = data[1];
          SetAtividade(id, descricao);
          $("#modal-atividades").modal("hide");
        }
      });
    })
    .catch((error) => {
      console.error("Erro ao carregar atividades:", error);
      $tableBody.html('<tr><td colspan="3" class="text-center text-danger">Erro ao carregar atividades</td></tr>');
    });
}

// Função auxiliar para definir a atividade
function SetAtividade(id, descricao) {
  $("#atividade_id").val(id);
  $("#atividade").text(`${id} / ${descricao}`);
}

// Função para buscar detalhes da atividade pelo ID
function GetAtividadeId() {
  const atividadeId = $("#atividade_id").val();
  
  if (!atividadeId) {
    return;
  }
  
  $("#atividade_spin").show();
  api_get(`/projeto_atividade/${atividadeId}`, { ativo: "S" })
    .then((response) => {
      $("#atividade_spin").hide();

      if (response != null) {
        const id = response.id_atividade || response.codigo || response.id;
        $("#atividade").text(`${id} / ${response.descricao}`);
      } else {
        $("#atividade_id").val("");
        $("#atividade").text("");
      }
    })
    .catch((error) => {
      $("#atividade_spin").hide();
      console.error("Erro ao buscar atividade:", error);
    });
}

// Função para limpar atividade quando o projeto for alterado
function LimparAtividadeSeProjetoAlterado() {
  const projetoAtual = $("#projeto_id").val();
  const projetoAnterior = $("#atividade_id").data("projeto-relacionado") || "";
  
  // Se o projeto foi alterado e havia uma atividade selecionada, limpar a atividade
  if (projetoAtual !== projetoAnterior && $("#atividade_id").val()) {
    // Perguntar se deseja limpar a atividade
    Swal.fire({
      title: 'Projeto Alterado',
      text: 'O projeto foi alterado. Deseja limpar a atividade selecionada?',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sim, limpar',
      cancelButtonText: 'Manter'
    }).then((result) => {
      if (result.isConfirmed) {
        $("#atividade_id").val("");
        $("#atividade").text("");
      }
    });
  }
  
  // Atualizar referência do projeto relacionado
  $("#atividade_id").data("projeto-relacionado", projetoAtual);
}

// Função para validar se a atividade pertence ao projeto selecionado
function ValidarAtividadeComProjeto() {
  const projetoId = $("#projeto_id").val();
  const atividadeId = $("#atividade_id").val();
  
  if (!projetoId || !atividadeId) {
    return true; // Se um dos campos estiver vazio, não há o que validar
  }
  
  // Buscar a atividade para verificar se pertence ao projeto
  api_get(`/projeto_atividade/${atividadeId}`, { ativo: "S" })
    .then((response) => {
      if (response && response.lig_id_projeto != projetoId) {
        Swal.fire({
          icon: 'warning',
          title: 'Atividade não pertence ao projeto',
          text: 'A atividade selecionada não pertence ao projeto atual. Deseja limpar a atividade?',
          showCancelButton: true,
          confirmButtonText: 'Sim, limpar',
          cancelButtonText: 'Manter'
        }).then((result) => {
          if (result.isConfirmed) {
            $("#atividade_id").val("");
            $("#atividade").text("");
          }
        });
      }
    })
    .catch((error) => {
      console.error("Erro ao validar atividade:", error);
    });
}

function salvarRecebimento(e) {
    e.preventDefault();
    
    // Formatar a competência
    const competenciaInput = $('input[name="competencia"]').val();
    const competenciaFormatada = competenciaInput ? competenciaInput.replace('/', '') : '';
    
    // Calcular valor total
    const valor = parseFloat($('input[name="valor"]').val().replace(',', '.')) || 0;
    const acrescimo = parseFloat($('input[name="acrescimo"]').val().replace(',', '.')) || 0;
    const juros = parseFloat($('input[name="juros"]').val().replace(',', '.')) || 0;
    const desconto = parseFloat($('input[name="desconto"]').val().replace(',', '.')) || 0;
    const valorTotal = valor + acrescimo + juros - desconto;
    
    // Obter o valor da série - múltiplas tentativas
    const serieSelect = $('#serie').val();
    const serieHidden = $('#serie_codigo').val();
    let serieValor = 0;
    
    // Tenta pegar do select primeiro, depois do hidden
    if (serieSelect && serieSelect !== "") {
        serieValor = parseInt(serieSelect);
    } else if (serieHidden && serieHidden !== "") {
        serieValor = parseInt(serieHidden);
    }
    
    // Obter faturamento_id
    const faturamentoId = $('input[name="faturamento_id"]').val();
    
    // Obter num_bloqueto
    const numBloqueto = $('input[name="numero_bloqueto"]').val();
    
    // Coletar todos os valores dos campos
    const formData = {
        filial: parseInt($('input[name="filial_id"]').val()) || 0,
        documento: $('input[name="documento"]').val() || '',
        cliente: parseInt($('input[name="cliente_id"]').val()) || 0,
        plano_financeiro: parseInt($('input[name="plano_financeiro_id"]').val()) || 0,
        centro_custo: parseInt($('input[name="centro_custo_id"]').val()) || 0,
        parcela_id: null,
        valor: valor,
        vencimento: $('input[name="vencimento"]').val(),
        valor_pago: 0,
        data_pagamento: null,
        tipo_recebimento: parseInt($('input[name="tipo_recebimento_id"]').val()) || 0,
        competencia: competenciaFormatada,
        impres_duplic: "N",
        impresso: "N",
        em_remessa: "N",
        parcial: "N",
        data_lancamento: $('input[name="data_lancamento"]').val(),
        desconto: desconto,
        juros: juros,
        multa: 0,
        acrescimo: acrescimo,
        parcela: 1,
        id_projeto: parseInt($('input[name="projeto_id"]').val()) || 0,
        id_atividade: parseInt($('input[name="atividade_id"]').val()) || 0,
        agrup_destino: 0,
        num_bloqueto: numBloqueto || '',
        vendedor: $('input[name="vendedor_id"]').val() || '',
        serie: serieValor, // Usa o valor obtido
        historico: $('#historico').val() || null,
        chave_mvto: faturamentoId || null,
        desconto_pontualidade: parseFloat($('input[name="desconto_pontualidade"]').val().replace(',', '.')) || 0,
        prazo_pontualidade: parseInt($('input[name="prazo_pontualidade"]').val()) || 0
    };

      const projetoId = parseInt($('input[name="projeto_id"]').val()) || null;
      const atividadeId = parseInt($('input[name="atividade_id"]').val()) || null;

      // Validar se há atividade sem projeto
      if (atividadeId && !projetoId) {
          errorMessages.push("Selecione um projeto para a atividade!");
          isValid = false;
      }
    
    // Validação dos campos obrigatórios
    let isValid = true;
    const errorMessages = [];
    
    if (!formData.vencimento) {
        errorMessages.push("Data de vencimento é obrigatória!");
        if (isValid) $('input[name="vencimento"]').focus();
        isValid = false;
    }
    
    if (!formData.filial || formData.filial <= 0) {
        errorMessages.push("Empresa é obrigatória!");
        if (isValid && $('#filial_btn').length) $('#filial_btn').focus();
        isValid = false;
    }
    
    if (!formData.cliente || formData.cliente <= 0) {
        errorMessages.push("Cliente é obrigatório!");
        if (isValid && $('#cliente_btn').length) $('#cliente_btn').focus();
        isValid = false;
    }
    
    if (!formData.vendedor || formData.vendedor === '') {
        errorMessages.push("Vendedor é obrigatório!");
        if (isValid && $('#vendedor_btn').length) $('#vendedor_btn').focus();
        isValid = false;
    }
    
    if (!formData.tipo_recebimento || formData.tipo_recebimento <= 0) {
        errorMessages.push("Tipo de recebimento é obrigatório!");
        if (isValid && $('#tipo_recebimento_btn').length) $('#tipo_recebimento_btn').focus();
        isValid = false;
    }
    
    if (!formData.plano_financeiro || formData.plano_financeiro <= 0) {
        errorMessages.push("Plano financeiro é obrigatório!");
        if (isValid && $('#plano_financeiro_btn').length) $('#plano_financeiro_btn').focus();
        isValid = false;
    }
    
    if (!formData.centro_custo || formData.centro_custo <= 0) {
        errorMessages.push("Centro de custo é obrigatório!");
        if (isValid && $('#centro_custo_btn').length) $('#centro_custo_btn').focus();
        isValid = false;
    }
    
    if (!formData.valor || formData.valor <= 0) {
        errorMessages.push("Valor deve ser maior que zero!");
        if (isValid) $('input[name="valor"]').focus();
        isValid = false;
    }
    
    if (!formData.competencia || formData.competencia.length !== 6) {
        errorMessages.push("Competência deve estar no formato MM/YYYY!");
        if (isValid) $('input[name="competencia"]').focus();
        isValid = false;
    }
    
    if (!serieValor || serieValor <= 0) {
        errorMessages.push("Série é obrigatória!");
        if (isValid) $('#serie').focus();
        isValid = false;
    }
    
    if (!isValid) {
        Swal.fire({
            icon: 'error',
            title: 'Erro de Validação',
            html: errorMessages.join('<br>'),
            confirmButtonText: 'Corrigir',
            confirmButtonColor: '#d33'
        });
        return;
    }
    
    // Mostrar loading
    const btnSalvar = $('.btnSave');
    const originalText = btnSalvar.html();
    btnSalvar.html('<i class="fas fa-spinner fa-spin"></i> Salvando...').prop('disabled', true);
    
    // Realizar a requisição POST
    api_post('/contas_receber', JSON.stringify(formData))
        .then((response) => {
            Swal.fire({
                icon: 'success',
                title: 'Sucesso!',
                text: 'Recebimento salvo com sucesso!',
                showConfirmButton: false,
                timer: 1500
            }).then(() => {
              window.location.href = base_url + '/financial/receipts/';
            });
        })
        .catch((error) => {
            console.error("Erro ao salvar recebimento:", error);
            
            let errorMessage = "Erro ao salvar recebimento";
            if (error.response && error.response.data) {
                const apiError = error.response.data;
                if (apiError.message) {
                    errorMessage = apiError.message;
                } else if (apiError.error) {
                    errorMessage = apiError.error;
                } else if (typeof apiError === 'string') {
                    errorMessage = apiError;
                }
            } else if (error.message) {
                errorMessage = error.message;
            }
            
            errorMessage += "<br><br><strong>Por favor entre em contato com o suporte.</strong>";
            
            Swal.fire({
                icon: 'error',
                title: 'Erro!',
                html: errorMessage,
                confirmButtonText: 'Entendi',
                confirmButtonColor: '#d33'
            });
        })
        .finally(() => {
            btnSalvar.html(originalText).prop('disabled', false);
        });
}

$(document).ready(function () {
    $('form').on('submit', salvarRecebimento);

    GetEmpresaId();

    $("#filial_id").on("blur", () => {
        GetEmpresaId();
    });
    $("#filial_btn").on("click", () => {
        getEmpresa();
    });

    $("#cliente_id").on("blur", () => {
        GetClienteId();
    });
    $("#cliente_btn").on("click", () => {
        getCliente();
    });

    $("#novoClie_btn").on("click", () => {
      SalvarNC();
    });

    $("#editClie_btn").on("click", () => {
      SalvarEditClie();
    });

    $(document).on("click", ".btn-edit-cliente", function () {
      var clienteId = $(this).data("id");
      EdicaoCliente(clienteId);
    });

    $("#vendedor_id").on("blur", () => {
      GetVendedorId();
    });

    $("#vendedor_btn").on("click", () => {
      getVendedor();
    });

    if ($("#vendedor_id").val() != "") {
      GetVendedorId();
    }

    $("#tipo_recebimento_id").on("blur", () => {
        GetTipoRecebId();
    });
    $("#tipo_recebimento_btn").on("click", () => {
        GetTipoReceb();
    });

    $("#centro_custo_id").on("blur", () => {
        GetCentroCustoId();
    });
    $("#centro_custo_btn").on("click", () => {
        GetCentroCusto();
    });

    $("#plano_financeiro_id").on("blur", () => {
        GetPlanoFinId();
    });
    $("#plano_financeiro_btn").on("click", () => {
        GetPlanoFin();
    });

    $("#faturamento_id").on("blur", () => {
        GetFaturamentoId();
    });
    $("#faturamento_btn").on("click", () => {
        GetFaturamento();
    });

    $("#projeto_id").on("blur", () => {
        GetProjetoId();
        ValidarAtividadeComProjeto();
    });
    $("#projeto_btn").on("click", () => {
        getProjetos();
    });
    
    $("#projeto_id").on("change", () => {
        LimparAtividadeSeProjetoAlterado();
    });
    
    // Eventos para atividade
    $("#atividade_id").on("blur", () => {
        GetAtividadeId();
    });
    
    $("#atividade_btn").on("click", () => {
        getAtividades();
    });

    $("#serie").on("change", function() {
        $("#serie_codigo").val($(this).val());
    });
    
    // Inicializa o campo oculto com o valor atual
    $("#serie_codigo").val($("#serie").val());
});
