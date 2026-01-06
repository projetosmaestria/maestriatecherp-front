import { api_get } from "../../helpers/api/get.js";
import { api_post } from "../../helpers/api/post.js";
import { api_put } from "../../helpers/api/put.js";
import { GetVendedorId } from "../../pages/sales_modules/vendedor.js";
import { datatable as dtFornecedor } from "../../general/providers/utils/datatable.js";
import { datatable as dtFilial } from "../../param/companies/utils/datatable.js";
import { datatable as dtVendedor } from "../../general/collaborators/utils/datatable.js";
import { datatable as dtCentroCusto } from "../../financial/costs_center/utils/datatable.js";
import { datatable as dtTipoReceb } from "../../financial/receipt_type/utils/datatable.js";
import { datatable as dtPlanoFin } from "../../financial/financial_plan/utils/datatable.js";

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

function GetFornecedorId() {
  $("#fornecedor_spin").show();
  api_get("/fornecedor/" + $("#fornecedor_id").val(), { ativo: "S" }).then(
    (response) => {
      $("#fornecedor_spin").hide();

      if (response != null) {
        $("#fornecedor").text(response.codigo + " / " + response.nome_fantasia);
        $("#fornecedor_p").text("");

        if (response.chave_pix) {
          $("#chave_pix").val(response.chave_pix);
          $("#chave_pix").attr("placeholder", "");
        } else {
          $("#chave_pix").val("");
          $("#chave_pix").attr(
            "placeholder",
            "O Fornecedor não possui Chave Pix Cadastrada"
          );
        }
      } else {
        $("#fornecedor_id").val("");
        $("#fornecedor").text("");
        $("#fornecedor_p").text("Fornecedor não encontrado");
        $("#chave_pix").val("");
        $("#chave_pix").attr(
          "placeholder",
          "O Fornecedor não possui Chave Pix Cadastrada"
        );
      }
    }
  );
}

function GetFornecedor() {
  $("#modal-fornecedor").modal("show");
  $("#datatable").DataTable().destroy();
  dtFornecedor(true, "#datatable");

  $("#datatable tbody").on("click", "td", function () {
    var columnIndex = $(this).index();

    if (columnIndex === 1 || columnIndex === 2 || columnIndex === 3) {
      var row = $(this).closest("tr");
      var rowNodes = row[0].childNodes;

      SetFornecedor(rowNodes);

      $("#modal-fornecedor").modal("hide");
    }
  });
}

function SetFornecedor(data) {
  $("#fornecedor_id").val(data[0].innerText);
  $("#fornecedor").text(data[0].innerText + " / " + data[2].innerText);

  GetFornecedorId();
}

function EdicaoFornecedor(fornecedorId) {
  if (!fornecedorId) {
    Swal.fire({
      title: "Atenção",
      text: "Código do fornecedor não encontrado",
      icon: "warning",
    });
    return;
  }
  $("#modal-edit_fornecedor").modal("show");

  api_get(`/fornecedor/${fornecedorId}`)
    .then((response) => {
      if (response && response.codigo) {
        $('[name="fornecedor_codigo"]').val(response.codigo);
        $('input[name="fornecedor_tipo"][value="' + response.tipo + '"]').prop(
          "checked",
          true
        );
        $('input[name="fornecedor_ativo"][value="' + response.ativo + '"]').prop(
          "checked",
          true
        );
        $('input[name="fornecedor_contribuinte"][value="' + response.contrib + '"]').prop(
          "checked",
          true
        );
        $('[name="fornecedor_ativ_empr"]').val(response.ativ_empr);
        $('[name="fornecedor_cnpj"]').val(response.cnpj);
        $('[name="fornecedor_razao_social"]').val(response.razao_social);
        $('[name="fornecedor_nome_fantasia"]').val(response.nome_fantasia);
        $('[name="fornecedor_telefone"]').val(response.telefone);
        $('[name="fornecedor_email"]').val(response.email);
        $('[name="fornecedor_inscricao"]').val(response.inscricao);
        $('[name="fornecedor_cep"]').val(response.cep);
        $('[name="fornecedor_endereco"]').val(response.endereco);
        $('[name="fornecedor_numero"]').val(response.numero);
        $('[name="fornecedor_complemento"]').val(response.complemento);
        $('[name="fornecedor_bairro"]').val(response.bairro);
        $('[name="fornecedor_cidade"]').val(response.cidade);
        $('[name="fornecedor_estado"]').val(response.estado);
        $('[name="fornecedor_codibge"]').val(response.cod_cidade_ibge);
        $('[name="fornecedor_data_cadastro"]').val(
          moment(response.data_cadastro).isValid()
            ? moment(response.data_cadastro).format("DD/MM/YYYY")
            : ""
        );
      } else {
        Swal.fire({
          title: "Atenção",
          text: "Erro ao carregar os dados do fornecedor.",
          icon: "warning",
        });
      }
    })
    .catch((error) => {
      console.error("Erro ao buscar detalhes do fornecedor:", error);
    });
}

function SalvarEditForn() {
  let codigo = $('input[name="fornecedor_codigo"]').val();

  if (!codigo) {
    Swal.fire({
      title: "Atenção",
      text: "Código do fornecedor não encontrado",
      icon: "warning",
    });
    return;
  }

  var body = {
    codigo: codigo,
    tipo: $('input[name="fornecedor_tipo"]:checked').val(),
    ativo: $('input[name="fornecedor_ativo"]:checked').val(),
    contrib: $('input[name="fornecedor_contribuinte"]:checked').val(),
    cnpj: $('input[name="fornecedor_cnpj"]').val(),
    razao_social: $('input[name="fornecedor_razao_social"]').val(),
    nome_fantasia: $('input[name="fornecedor_nome_fantasia"]').val(),
    telefone: $('input[name="fornecedor_telefone"]').val(),
    email: $('input[name="fornecedor_email"]').val() || "",
    inscricao: $('input[name="fornecedor_inscricao"]').val() || "",
    cep: $('input[name="fornecedor_cep"]').val() || "",
    endereco: $('input[name="fornecedor_endereco"]').val() || "",
    numero: $('input[name="fornecedor_numero"]').val() || "",
    complemento: $('input[name="fornecedor_complemento"]').val() || "",
    bairro: $('input[name="fornecedor_bairro"]').val(),
    cidade: $('input[name="fornecedor_cidade"]').val(),
    estado: $('input[name="fornecedor_estado"]').val(),
    cod_cidade_ibge: $('input[name="fornecedor_codibge"]').val(),
  };

  api_put(`/fornecedor/`, codigo, JSON.stringify(body))
    .then((response) => {
      toastr["success"]("fornecedor #" + codigo + " salvo.", "Sucesso");
      $("#modal-edit_fornecedor").modal("hide");
    })
    .catch((error) => {
      toastr["danger"]("Erro na comunicação com a API.");
    });
}

function SalvarNF() {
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
    razao_social: $('input[name="razao_social"]').val(),
    nome_fantasia: $('input[name="nome_fantasia"]').val(),
    fis_jur: $('input[name="tipo"]').val(),
    cnpj: $('input[name="cnpj"]').val(),
    regime_tribut: "N",
    ativ_empr: $('input[name="ativ_empr"]').val(),
    data_cadastro: new Date(),
    ativo: "S",
    contrib: $('input[name="contribuinte"]').val(),
    inscricao: $('input[name="inscricao"]').val(),
    suframa: "",
    telefone: $('input[name="telefone"]').val(),
    fax: "",
    toll_free: "",
    email: $('input[name="email"]').val(),
    celular: "",
    para_consumo: "N",
    
    // ENDEREÇO
    endereco: $('input[name="logradouro"]').val(),
    numero: $('input[name="numero"]').val(),
    complemento: $('input[name="complemento"]').val(),
    bairro: $('input[name="bairro"]').val(),
    cidade: $('input[name="cidade"]').val(),
    estado: $('select[name="estado"]').val(),
    pais: "1058",
    cep: $('input[name="cep"]').val(),
    cod_cidade_ibge: $('input[name="codibge"]').val(),
    
    // OUTROS DADOS
    observacoes: "",
    observacoes2: "",
    transportadora_id: 0,
    projeto_id: 0,
    cnae: 0,
    atividade_id: 0,
    centro_custo_id: 0,
    depart_id: 0,
    rede_grupo_id: 0,
    qtde_copia_imprimir_faturamento: null,
    prazo_previsao_entrega_dias: null,
    cliente_copia_id: null,
    
    email_compra_automatica: null,
    prev_entrega_compra_automatica: null,
    forma_pgto_compra_automatica_id: null,
    tipo_pgto_compra_automatica_id: null,

    banco: "000-0",
    agencia: "",
    conta: "",
    titular: null,
    chave_pix: null,
    
    taf: null,
    regestadual: null,
    
    percentual_split: null,
    tipo_pagamento_split_id: null,
    plano_financeiro_split_id: null,
    centro_custo_split_id: null,
    projetoatividade_ct_receb_split: "N",
    projeto_split_id: null,
    atividade_split_id: null
  };

  api_get("/fornecedor/")
    .then((response) => {
      let fornecedores = response.data || [];

      let docExiste = fornecedores.some((fornecedor) => fornecedor.doc === body.doc);

      if (docExiste) {
        toastr["error"]("Este CPF/CNPJ já está cadastrado.");
        return;
      }

      api_post("/fornecedor/", JSON.stringify(body))
        .then(() => {
          toastr["success"](
            "fornecedor #" + $("#id").val() + " salvo.",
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

function GetTipoPag() {
  $("#modal-tipo_pagamento").modal("show");
  
  if ($.fn.DataTable.isDataTable('#datatable-tipo_pagamento')) {
    $('#datatable-tipo_pagamento').DataTable().destroy();
  }
  
  dtTipoReceb(true, "#datatable-tipo_pagamento");
  
  $('#datatable-tipo_pagamento tbody').off('click');
  $('#datatable-tipo_pagamento tbody').on('click', 'tr', function() {
    SetTipoPag(this.childNodes);
    $("#modal-tipo_pagamento").modal("hide");
  });
}

function SetTipoPag(data) {
  $("#tipo_pagamento_id").val(data[0].innerText);
  $("#tipo_pagamento").text(
    data[0].innerText + " / " + data[2].innerText
  );
  GetTipoPagId();
}

function GetTipoPagId() {
  let tipoPagId = $("#tipo_pagamento_id").val();
  
  if (!tipoPagId) {
    console.log("Nenhum ID de tipo de recebimento definido");
    return;
  }
  
  $("#tipo_pagamento_spin").show();
  api_get("/tipo_recebimento/" + tipoPagId, { ativo: "S" })
    .then((response) => {
      $("#tipo_pagamento_spin").hide();

      if (response != null) {
        $("#tipo_pagamento").text(response.codigo + " / " + response.nome);
      } else {
        $("#tipo_pagamento_id").val("");
        $("#tipo_pagamento").text("");
      }
    })
    .catch((error) => {
      $("#tipo_pagamento_spin").hide();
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

function salvarPagamento(e) {
    e.preventDefault();
    
    // Formatar a competência
    const competenciaInput = $('input[name="competencia"]').val();
    const competenciaFormatada = competenciaInput ? competenciaInput.replace('/', '') : '';
    
    // Calcular valor total
    const valor = parseFloat($('input[name="valor"]').val().replace(',', '.')) || 0;
    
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
    
    // Coletar todos os valores dos campos
    const formData = {
        filial: parseInt($('input[name="filial_id"]').val()) || 0,
        documento: $('input[name="documento"]').val() || '',
        fornecedor: parseInt($('input[name="fornecedor_id"]').val()) || 0,
        plano_financeiro: parseInt($('input[name="plano_financeiro_id"]').val()) || 0,
        centro_custo: parseInt($('input[name="centro_custo_id"]').val()) || 0,
        parcela_id: null,
        valor: valor,
        vencimento: $('input[name="vencimento"]').val(),
        valor_pago: 0,
        data_pagamento: null,
        tipo_pagamento: parseInt($('input[name="tipo_pagamento_id"]').val()) || 0,
        competencia: competenciaFormatada,
        impres_duplic: "N",
        impresso: "N",
        em_remessa: "N",
        parcial: "N",
        data_lancamento: $('input[name="data_lancamento"]').val(),
        parcela: 1,
        id_projeto: parseInt($('input[name="projeto_id"]').val()) || 0,
        id_atividade: parseInt($('input[name="atividade_id"]').val()) || 0,
        agrup_destino: 0,
        vendedor: $('input[name="vendedor_id"]').val() || '',
        serie: serieValor || '',
        historico: $('#historico').val() || null,
        chave_mvto: null,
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
    
    if (!formData.fornecedor || formData.fornecedor <= 0) {
        errorMessages.push("Fornecedor é obrigatório!");
        if (isValid && $('#fornecedor_btn').length) $('#fornecedor_btn').focus();
        isValid = false;
    }
    
    if (!formData.vendedor || formData.vendedor === '') {
        errorMessages.push("Vendedor é obrigatório!");
        if (isValid && $('#vendedor_btn').length) $('#vendedor_btn').focus();
        isValid = false;
    }
    
    if (!formData.tipo_pagamento || formData.tipo_pagamento <= 0) {
        errorMessages.push("Tipo de Pagamento é obrigatório!");
        if (isValid && $('#tipo_pagamento_btn').length) $('#tipo_pagamento_btn').focus();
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
              window.location.href = '/financial/receipts/';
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
    $('form').on('submit', salvarPagamento);

    GetEmpresaId();

    $("#filial_id").on("blur", () => {
        GetEmpresaId();
    });
    $("#filial_btn").on("click", () => {
        getEmpresa();
    });

    $("#fornecedor_id").on("blur", () => {
        GetFornecedoId();
    });
    $("#fornecedor_btn").on("click", () => {
        GetFornecedor();
    });

    $("#novoForn_btn").on("click", () => {
      SalvarNF();
    });

    $("#editForn_btn").on("click", () => {
      SalvarEditForn();
    });

    $(document).on("click", ".btn-edit-fornecedor", function () {
      var fornecedorId = $(this).data("id");
      EdicaoFornecedor(fornecedorId);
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

    $("#tipo_pagamento_id").on("blur", () => {
        GetTipoPagId();
    });
    $("#tipo_pagamento_btn").on("click", () => {
        GetTipoPag();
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