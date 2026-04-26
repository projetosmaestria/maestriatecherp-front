import { api_get } from "../../helpers/api/get.js";
import { api_get_id } from "../../helpers/api/get_id.js";
import { api_put } from "../../helpers/api/put.js";
import { GetVendedorId, GetVendedorMobile } from "../../pages/sales_modules/vendedor.js";
import { GetFornecedorMobile } from "../../pages/sales_modules/fornecedor.js";
import { GetEmpresaId, GetEmpresaMobile } from "../../pages/sales_modules/empresa.js";
import { GetCentroCustoId, GetCentroCustoMobile } from "../../pages/sales_modules/centro_custo.js";
import { GetPlanoFinanceiroId, GetPlanoFinanceiroMobile } from "../../pages/sales_modules/plano_financeiro.js";
import { GetTipoPagamentoId, GetTipoPagamentoMobile } from "../../pages/sales_modules/tipo_pagamento.js";

// Variáveis globais para armazenar a série selecionada e a série original
let serieSelecionada = null;
let serieOriginal = null; // Nova variável para armazenar a série original carregada

function loadSeriesWithSelected() {
  if ($("#filial_id").val() != "") {
    let params_get = {
      filial: $("#filial_id").val(),
    };

    // Primeiro, mostra a série selecionada (se existir)
    if (serieSelecionada) {
      $("#serie").html(`<option value="${serieSelecionada.codigo}" selected>${serieSelecionada.nome}</option>`);
    }

    // Depois carrega todas as séries
    api_get("/serie/", params_get).then((response) => {
      let html = '<option value="">Selecione...</option>';
      let encontrouSerie = false;
      
      response.data.forEach((item) => {
        // Verifica se é a série selecionada
        const selected = serieSelecionada && 
                        (item.codigo == serieSelecionada.codigo || 
                         item.id == serieSelecionada.codigo ||
                         item.nome === serieSelecionada.nome);
        
        if (selected) encontrouSerie = true;
        
        const value = item.codigo || item.id || '';
        html += `<option value="${value}" ${selected ? 'selected' : ''}>${item.nome}</option>`;
      });
      
      // Se não encontrou na lista, mantém a opção selecionada no início
      if (serieSelecionada && !encontrouSerie) {
        html = `<option value="${serieSelecionada.codigo}" selected>${serieSelecionada.nome}</option>` + html;
      }
      
      $("#serie").html(html);
    }).catch(error => {
      console.error("Erro ao carregar séries:", error);
      // Em caso de erro, mantém a série selecionada
      if (serieSelecionada) {
        $("#serie").html(`<option value="${serieSelecionada.codigo}" selected>${serieSelecionada.nome}</option>`);
      }
    });
  } else if (serieSelecionada) {
    // Se não tiver filial mas tem série selecionada
    $("#serie").html(`<option value="${serieSelecionada.codigo}" selected>${serieSelecionada.nome}</option>`);
  }
}

// Função para obter o valor da série (considerando se foi alterada ou não)
function getSerieValue() {
  const serieSelect = $("#serie");
  const valorAtual = serieSelect.val();
  
  // Se não houver valor selecionado (vazio) e houver série original, usar a original
  if (!valorAtual && serieOriginal && serieOriginal.codigo) {
    return serieOriginal.codigo;
  }
  
  // Se houver valor selecionado e é diferente da série original, usar o novo valor
  if (valorAtual && serieOriginal && valorAtual !== serieOriginal.codigo) {
    return valorAtual;
  }
  
  // Caso contrário, usar a série original (inclui quando é igual)
  return serieOriginal ? serieOriginal.codigo : valorAtual;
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

$(function () {
  api_get_id('/contas_pagar/', $("#id").val()).then(response => {
    console.log("Dados do pagamento: ", response);
    
    // 1. Armazenar a série original (tanto em serieSelecionada quanto em serieOriginal)
    if (response.serie) {
      serieSelecionada = {
        codigo: response.serie.codigo,
        nome: response.serie.nome
      };
      
      // Armazenar também na variável de série original
      serieOriginal = {
        codigo: response.serie.codigo,
        nome: response.serie.nome
      };
    }
    
    // 2. Preencher todos os outros campos
    $("input[name=codigo]").val(response.codigo);
    
    // Formatar datas corretamente
    if (response.vencimento) {
      const vencimento = response.vencimento.split('T')[0];
      $("input[name=vencimento]").val(vencimento);
    }
    
    if (response.data_lancamento) {
      const dataLancamento = response.data_lancamento.split('T')[0];
      $("input[name=data_lancamento]").val(dataLancamento);
    }
    
    // Formatar e preencher competência
    if (response.competencia && response.competencia.length === 6) {
      const competenciaFormatada = response.competencia.substring(0, 2) + '/' + response.competencia.substring(2, 6);
      $("input[name=competencia]").val(competenciaFormatada);
    }
    
    // Preencher empresa
    if (response.filial) {
      $("input[name=filial_id]").val(response.filial.codigo);
      $("#filial").text(response.filial.codigo + " / " + response.filial.razao_social);
      
      // 3. Carregar séries
      loadSeriesWithSelected();
    }
    
    // Preencher fornecedor
    if (response.fornecedor) {
      $("input[name=fornecedor_id]").val(response.fornecedor.codigo);
      let nomeFornecedor = response.fornecedor.razao_social;
      if (response.fornecedor.nome_fantasia && response.fornecedor.nome_fantasia !== response.fornecedor.nome_fantasia) {
        nomeFornecedor = response.fornecedor.nome_fantasia + " / " + response.fornecedor.nome_fantasia;
      }
      $("#fornecedor").text(response.fornecedor.codigo + " / " + nomeFornecedor);
    }
    
    // Preencher vendedor
    if (response.vendedor) {
      $("input[name=vendedor_id]").val(response.vendedor.codigo);
      $("#vendedor").text(response.vendedor.codigo + " / " + response.vendedor.nome);
    }
    
    // Preencher documento
    $("input[name=documento]").val(response.documento || '');
    
    // Preencher valores monetários
    $("input[name=valor]").val(response.valor ? parseFloat(response.valor).toFixed(2).replace('.', ',') : '');
    
    // Preencher tipo de pagamento
    if (response.tipo_pagamento) {
      $("input[name=tipo_pagamento_id]").val(response.tipo_pagamento.codigo);
      $("#tipo_pagamento").text(response.tipo_pagamento.codigo + " / " + (response.tipo_pagamento.descricao || response.tipo_pagamento.nome));
    }
    
    // Preencher plano financeiro
    if (response.plano_financeiro) {
      $("input[name=plano_financeiro_id]").val(response.plano_financeiro.codigo);
      $("#plano_financeiro").text(response.plano_financeiro.codigo + " / " + (response.plano_financeiro.descricao || response.plano_financeiro.nome));
    }
    
    // Preencher centro de custo
    if (response.centro_custo) {
      $("input[name=centro_custo_id]").val(response.centro_custo.codigo);
      $("#centro_custo").text(response.centro_custo.codigo + " / " + (response.centro_custo.descricao || response.centro_custo.nome));
    }
    
    // Preencher projeto
    if (response.id_projeto) {
      $("input[name=projeto_id]").val(response.id_projeto.codigo);
      $("#projeto").text(response.id_projeto.id_projeto + " / " + (response.id_projeto.descricao));
    }
    
    // Preencher atividade
    if (response.atividade) {
      $("input[name=atividade_id]").val(response.atividade.codigo);
      $("#atividade").text(response.id_atividade.id_atividade + " / " + (response.atividade.descricao));
    }
    
    // Preencher histórico
    $("#historico").val(response.historico || '');
    
  });
  
  $('form').on('submit', function(e){
    e.preventDefault();
    
    // Formatar a competência
    const competenciaInput = $('input[name="competencia"]').val();
    const competenciaFormatada = competenciaInput ? competenciaInput.replace('/', '') : '';
    
    // Calcular valor total
    const valor = parseFloat($('input[name="valor"]').val().replace(',', '.')) || 0;
    
    // Obter o valor da série
    const serieValor = getSerieValue();

    // Preparar dados para envio
    var body = JSON.stringify({
        filial: parseInt($('input[name="filial_id"]').val()) || 0,
        documento: $('input[name="documento"]').val() || '',
        fornecedor: parseInt($('input[name="fornecedor_id"]').val()) || 0,
        plano_financeiro: parseInt($('input[name="plano_financeiro_id"]').val()) || 0,
        centro_custo: parseInt($('input[name="centro_custo_id"]').val()) || 0,
        parcela_id: null,
        valor: valor,
        vencimento: $('input[name="vencimento"]').val(),
        valor_pago: 0,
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
        chave_mvto: 0,
        juros: 0,
        desconto: 0
    });
    
    // Mostrar loading
    const btnSalvar = $('.btnSave');
    const originalText = btnSalvar.html();
    btnSalvar.html('<i class="fas fa-spinner fa-spin"></i> Salvando...').prop('disabled', true);
    
    // Realizar a requisição PUT para atualização
    api_put('/contas_pagar/', $("#id").val(), body)
    .then(response => {
      toastr["success"]("Pagamento #"+$("#id").val()+" editado.", "Sucesso");
      setTimeout(() => {
        window.location.href = base_url + '/financial/receipts/';
      }, 1500);
    })
    .catch(error => {
      console.error("Erro ao editar Pagamento:", error);
      console.error("Erro detalhado:", error.response?.data);
      
      let errorMessage = "Erro ao editar Pagamento";
      if (error.response && error.response.data) {
        const apiError = error.response.data;
        if (apiError.message) {
          errorMessage = apiError.message;
        } else if (apiError.error) {
          errorMessage = apiError.error;
        }
      }
      
      Swal.fire({
        icon: 'error',
        title: 'Erro!',
        text: errorMessage,
        confirmButtonText: 'OK',
        confirmButtonColor: '#d33'
      });
    })
    .finally(() => {
      btnSalvar.html(originalText).prop('disabled', false);
    });
  });
});

$(document).ready(function () {
    $("#filial_id").on("blur", () => {
        GetEmpresaId();
    });
    $("#filial_btn").on("click", () => {
        GetEmpresaMobile();
    });

    $("#fornecedor_id").on("blur", () => {
        GetFornecedorId(); // Ajuste: mudar de GetClienteId para GetFornecedorId se existir
    });
    $("#fornecedor_btn").on("click", () => {
        GetFornecedorMobile();
    });

    $("#novoForn_btn").on("click", () => {
      SalvarNF();
    });

    $("#editClie_btn").on("click", () => {
      SalvarEditForn();
    });

    $(document).on("click", ".btn-edit-cliente", function () {
      var fornecedorId = $(this).data("id");
      EdicaoFornecedor(fornecedorId);
    });

    $("#vendedor_id").on("blur", () => {
      GetVendedorId();
    });

    $("#vendedor_btn").on("click", () => {
      GetVendedorMobile();
    });

    if ($("#vendedor_id").val() != "") {
      GetVendedorId();
    }

    $("#tipo_pagamento_id").on("blur", () => {
        GetTipoPagamentoId();
    });
    $("#tipo_pagamento_btn").on("click", () => {
        GetTipoPagamentoMobile();
    });

    $("#centro_custo_id").on("blur", () => {
        GetCentroCustoId();
    });
    $("#centro_custo_btn").on("click", () => {
        GetCentroCustoMobile();
    });

    $("#plano_financeiro_id").on("blur", () => {
        GetPlanoFinanceiroId();
    });
    $("#plano_financeiro_btn").on("click", () => {
        GetPlanoFinanceiroMobile();
    });

    $("#projeto_id").on("blur", () => {
        GetProjetoId();
        // Validar atividade quando o projeto for alterado
        ValidarAtividadeComProjeto();
    });
    
    $("#projeto_btn").on("click", () => {
        getProjetos();
    });
    
    // Adicionar evento para limpar atividade quando projeto for alterado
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
    
    // Se já houver um projeto carregado, buscar seus dados
    if ($("#projeto_id").val() != "") {
        GetProjetoId();
        // Se houver atividade, validar se pertence ao projeto
        if ($("#atividade_id").val() != "") {
            ValidarAtividadeComProjeto();
        }
    }
    
    // Se já houver uma atividade carregada, buscar seus dados
    if ($("#atividade_id").val() != "") {
        GetAtividadeId();
    }
});
