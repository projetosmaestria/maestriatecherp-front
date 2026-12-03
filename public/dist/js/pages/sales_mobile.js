import { api_get } from "../helpers/api/get.js";
import { api_post } from "../helpers/api/post.js";
import { api_requisicao, avisarErroApi } from "../helpers/api/requisicao.js";
import { api_put } from "../helpers/api/put.js";
import { Impostos, definirTotal, modalImpostosProduto, ativarCalculo } from "./sales_modules/impostos.js";
import { iniciarCamposFiscais, carregarTransacoes } from "./sales_modules/campos_fiscais.js";

// Impostos pela API (POST /fiscal/impostos) nesta tela
ativarCalculo();
import { GetEmpresaId, GetEmpresaMobile } from "./sales_modules/empresa.js";
import { GetClienteMobile } from "./sales_modules/cliente.js";
import { GetVendedorId, GetVendedorMobile } from "./sales_modules/vendedor.js";
import { GetTecnicoExId, GetTecnicoExMobile,} from "./sales_modules/tecnicoex.js";
import { GetTecnicoOsId, GetTecnicoOsMobile,} from "./sales_modules/tecnicoos.js";
import { GetSetorEstoqueMobile } from "./sales_modules/setor_estoque.js";
import { GetCentroCustoMobile } from "./sales_modules/centro_custo.js";
import { GetTipoPedidoMobile } from "./sales_modules/tipo_pedido.js";
import { GetTipoOSMobile } from "./sales_modules/tipos_os.js";
import { GetTabelaPrecoMobile } from "./sales_modules/tabela_preco.js";
import { GetAddProdutoMobile, ModalProduto, CalculaValoresProdutos, ProdutoRemover, ProdutoTotais, ModalProdutoSalvar, TotalGeral,} from "./sales_modules/produto.js";
import { GetMarketplace } from "./sales_modules/marketplace.js";
import { GetInterPagamento } from "./sales_modules/inter_pagamento.js";
import { GetTransportadora } from "./sales_modules/transportadora.js";
import { GetFormaPagamento } from "./sales_modules/forma_pagamento.js";
import { GetBrandsMobile } from "./sales_modules/brands.js";
import { GetProdClieMobile } from "./sales_modules/prod_clie.js";
import { Salvar } from "./sales_modules/salvar.js";
import { camposProjeto } from "./sales_modules/projeto.js";
import { SetProduto, CalculaValoresProduto, ligarDescontoGeral } from "./sales_modules/helper_form_sale.js";
import { getSalesRedirectUrl } from "./sales_modules/helper.js";

function GetSerie() {
  if ($("#filial_id").val() != "") {
    let params_get = {
      filial: $("#filial_id").val(),
    };

    api_get("/serie/", params_get).then((response) => {
      let html = '<option value="">Qualquer</option>';
      response.data.forEach((item) => {
        html += "<option value='" + item.id + "'>" + item.nome + "</option>";
      });
      $("#serie").html(html);
    });
  }
}

function GetParametros() {
  api_get("/parametros/", {}).then((response) => {
    // 100 = sem limite global: o limite é de cada item (POST /pedidos_venda/precos, mostrado no modal do produto)
    if (parseFloat(response.desconto_maximo) > 0 && parseFloat(response.desconto_maximo) < 100) {
      localStorage.setItem(
        "desconto_maximo",
        parseFloat(response.desconto_maximo)
      );
      let txt = "Máximo de " + response.desconto_maximo + "%";
      $(".per_desc_max").text(txt.replace(".", ","));
    } else {
      localStorage.setItem("desconto_maximo", 100);
    }
  });
}

let filial_id = "";
let cliente_id = "";
let vendedor_id = "";

async function Background() {
  while (true) {
    // Empresa: séries e transações da empresa (o fim da carga recalcula os impostos)
    if (filial_id != $("#filial_id").val()) {
      filial_id = $("#filial_id").val();
      GetSerie();
      carregarTransacoes();
    }

    // Cliente
    if (cliente_id != $("#cliente_id").val()) {
      cliente_id = $("#cliente_id").val();
      Impostos();
    }

    // Vendedor
    if (vendedor_id != $("#vendedor_id").val()) {
      vendedor_id = $("#vendedor_id").val();
      GetVendedorId();
      //GetTabelaPrecoId()
    }

    TotalGeral();

    await new Promise((resolve) => setTimeout(resolve, 500));
  }
}

async function NextBtn() {
  // Desabilita o botão e exibe o texto de carregamento apenas após a validação
  $("#next_btn").attr("disabled", true);

  let erro = await SalvarOSValidaCampos();

  if (erro) {
    // Se houver erro, reabilita o botão e retorna sem avançar
    $("#next_btn").attr("disabled", false);
    $("#next_btn").html("Avançar");
    return;
  }

  // Caso não haja erro, prossegue para a próxima etapa
  $("#next_btn").html(
    '<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Avançando...'
  );
  setTimeout(() => {
    stepper.next();
    $("#next_btn").html("Avançar").attr("disabled", false);
  }, 500);
}

function SalvarOSValidaCampos() {
  let erro = false;

  $(".form-control").removeClass("is-invalid");

  if ($("#filial_id").val() == "") {
    $("#filial_id").addClass("is-invalid");
    erro = true;
    Swal.fire({
      title: "Atenção",
      text: "Selecione a filial!",
      icon: "warning",
    });
  }
  if ($("#cliente_id").val() == "") {
    erro = true;
    Swal.fire({
      title: "Atenção",
      text: "Selecione o cliente!",
      icon: "warning",
    });
  }
  if ($("#vendedor_id").val() == "") {
    erro = true;
    Swal.fire({
      title: "Atenção",
      text: "Selecione o vendedor!",
      icon: "warning",
    });
  }
  if ($("#setor_id").val() == "") {
    erro = true;
    Swal.fire({
      title: "Atenção",
      text: "Selecione o setor!",
      icon: "warning",
    });
  }

  return erro;
}

async function SalvarOS(situacao = "EA", tipo = "3") {
  permitirSaida = true;
  // Verifica se há arquivos na fila de espera ou sendo enviados
  let imagensNaFila = myDropzone.getFilesWithStatus(Dropzone.ADDED).length;
  let imagensEnviando = myDropzone.getUploadingFiles().length;

  if (imagensNaFila > 0 || imagensEnviando > 0) {
    Swal.fire({
      title: "Atenção",
      text: "Existem imagens na fila que ainda não foram enviadas. Envie ou remova as imagens antes de salvar.",
      icon: "warning",
    });
    return;
  }

  let erro = SalvarOSValidaCampos();
  if (erro) {
    return;
  }

  const confirmacao = await Swal.fire({
    title: "Deseja realmente gravar a Ordem de Serviço?",
    text: "Os dados da ordem de serviço serão salvos.",
    icon: "question",
    showCancelButton: true,
    confirmButtonColor: "#3085d6",
    cancelButtonColor: "#d33",
    confirmButtonText: "Sim, salvar",
    cancelButtonText: "Cancelar",
  });

  if (!confirmacao.isConfirmed) {
    return;
  }

  $("#salvar_os_btn").attr("disabled", true);
  $("#salvar_os_btn").html(
    '<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Salvando Ordem de Serviço...'
  );

  if (!erro) {
    let pedido = {
      codigo: $("#codigo").val(),
      id_interna: $("#id_interna").val(),
      cod_externo: 0,
      filial_id: $("#filial_id").val(),
      data_cadastro: $("#data_cadastro").val(),
      hora_cadastro: $("#hora_cadastro").val(),
      data_inicio: $("#data_inicio").val(),
      hora_inicio: $("#hora_inicio").val(),
      data_termino: $("#data_termino").val() || "",
      hora_termino: $("#hora_termino").val(),
      cliente_id: $("#cliente_id").val(),
      vendedor_id: $("#vendedor_id").val(),
      previsao_entrega: $("#previsao_entrega").val(),
      contato: $("#contato").val(),
      setor_id: $("#setor_id").val(),
      centro_custo_id: $("#centro_custo_id").val(),
      tipo_pedido_id: $("#tipo_pedido_id").val() || 0,
      ...camposProjeto(),
      tabela_id: 0,
      forma_pagamento_id: 0,
      lig_id_usuario: 1,
      tipos_os: $("#tipo_os").val(),
      tecnico_execucao_os_id: $("#tecnicoex_id").val() || 0,
      tecnico_orcamento_os_id: $("#tecnicoos_id").val() || 0,
      cod_prod_os: $("#prod_clie_id").val(),
      caminho_fotos: JSON.stringify(imagensTemporarias),

      // OBSERVAÇÕES
      observacoes: $("#observacoes").val(),
      observacoes2: $("#observacoes2").val(),
      complemento: "",
      serie_id: $("#serie_id").val(),
      indicador_presenca: $("#indicador_presenca").val(),
      intermediador_marketplace_id: $("#intermediador_marketplace_id").val(),
      intermediador_pagamento_id: $("#intermediador_pagamento_id").val(),

      // FRETE
      frete: "S",
      transportadora_id: "",
      quantidade: "",
      quantidade_fiscal: "",
      especie: "",
      marca: "",
      numero: 0,
      valor_frete: 0,
      valor_seguro: 0,

      // VEÍCULO
      placa_veiculo: "",
      estado_veiculo: "",
      rntc_veiculo: "",
      placa_reboque_1: "",
      estado_reboque_1: "",
      rntc_reboque_1: "",
      placa_reboque_2: "",
      estado_reboque_2: "",
      rntc_reboque_2: "",

      // TOTAIS
      tributos: "S",
      base_ipi: 0,
      total_ipi: 0,
      subtr_irff: "N",
      irrf: 0,
      subtr_inss: "N",
      inss: 0,
      confins_dest: 0,
      pis_dest: 0,
      csll_dest: 0,
      base_icms_sub: 0,
      valor_icms_sub: 0,
      valor_icms_rec: 0,
      base_fcp: 0,
      valor_fcp: 0,
      //valor_difal: $('#valor_difal').val().replace('.','').replace(',','.'),
      base_issqn: 0,
      issqn: 0,
      issqn_retido: 0,

      frete_seguro: "",
      outras_despesas: 0,
      qtde_produtos: "",
      total_produtos: 0,
      per_desconto_produto: null,
      desconto_produto: 0,
      qtde_servicos: "",
      per_desconto_servico: null,
      desconto_servico: 0,
      adic_financeiro: 0,
      total_geral: 0,
      data_cancelamento: null,

      destacar: "N",
      data_inicio_separacao: null,
      peso_bruto: 0,
      peso_liquido: 0,
      //data_pedido: $('#data_cadastro').val(),
      //hora_pedido: $('#hora_cadastro').val(),
      //data_aprov: $('#data_cadastro').val(),
      //hora_aprov: $('#hora_cadastro').val(),
      data_prazo_faturamento: "1870-01-01",
      ultima_atualizacao:
        $("#data_cadastro").val() + " " + $("#hora_cadastro").val(),
      data_atualizacao_integracao: "1899-12-30 00:00:00",
      situacao: situacao,
      tipo: tipo,

      produtos: [],
      servicos: [],
      parcelas: [],
    };
    if ($("#status").val() != undefined) pedido.status = $("#status").val();
    if ($("#tecnico_id").val() != undefined)
      pedido.tecnico_orcamento_os_id = $("#tecnico_id").val();

    // Grava pela API nova (/pedidos_venda: transação, permissões, usuário logado e auditoria), só com o que esta
    // tela edita. Sem as listas de produtos, serviços e parcelas (ausentes = ficam como estão; vazias apagariam) e
    // sem frete e impostos (que esta tela não mostra e zeraria).
    const EDITADOS = [
      "id_interna", "filial_id", "cliente_id", "vendedor_id", "previsao_entrega", "contato", "setor_id", "centro_custo_id",
      "tipo_pedido_id", "data_inicio", "hora_inicio", "data_termino", "hora_termino", "tecnico_execucao_os_id",
      "tecnico_orcamento_os_id", "cod_prod_os", "caminho_fotos", "observacoes", "observacoes2", "serie_id", "indicador_presenca",
      "intermediador_marketplace_id", "intermediador_pagamento_id", "projeto_id", "atividade_id",
    ];
    const corpo = Object.fromEntries(EDITADOS.filter((c) => pedido[c] !== undefined).map((c) => [c, pedido[c]]));
    corpo.tipo_os = pedido.tipos_os || 0;
    if (!corpo.data_termino) delete corpo.data_termino;
    let result = null;
    const resposta = pedido.codigo == ""
      ? await api_requisicao("POST", "/pedidos_venda", { ...corpo, tipo })
      : await api_requisicao("PUT", `/pedidos_venda/${pedido.codigo}`, corpo);
    if (!resposta.ok) {
      $("#salvar_os_btn").removeAttr("disabled");
      $("#salvar_os_btn").html("Salvar");
      return avisarErroApi(resposta, "Não foi possível salvar a Ordem de Serviço");
    }
    result = { codigo: resposta.dados.codigo || pedido.codigo };
    // Status (campo da tela, como o código antigo gravava a cada salvamento): endpoint próprio, que registra o
    // histórico de status e não muda nada quando já é o mesmo
    if (pedido.status !== undefined && pedido.status !== "") {
      const st = await api_requisicao("PUT", `/pedidos_venda/${result.codigo}/status`, { status: pedido.status });
      if (!st.ok) await avisarErroApi(st, "A OS foi salva, mas o status não foi alterado");
    }

    if (result && result.codigo) {
      toastr["success"](
        "Ordem de Serviço #" + (result.codigo || $("#codigo").val()) + " salva.",
        "Sucesso"
      );
      if (
        $("#tecnico_id").val() != undefined &&
        $("#imprimir")[0]?.checked &&
        result.codigo
      ) {
        window.open("../print_tec/" + result.codigo, "_blank");
      }

      setTimeout(() => {
        $("#salvar_os_btn").html("Salvar");
        $("#salvar_os_btn").removeAttr("disabled");
        location.href = getSalesRedirectUrl("general/sales");
      }, 500);
    } else {
      $("#salvar_os_btn").removeAttr("disabled");
      $("#salvar_os_btn").html("Salvar");
      Swal.fire({
        title: "Atenção",
        text: "O Sax não conseguiu salvar sua Ordem de Serviço, entre em contato com suporte",
        icon: "warning",
      });
    }
  }
  $("#salvar_os_btn").removeAttr("disabled");
  $("#salvar_os_btn").html("Salvar");
  permitirSaida = true;
}

function SalvarEditClie() {
  let codigo = $('input[name="cliente_codigo"]').val();

  if (!codigo) {
    alert("Código do cliente não encontrado.");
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

function EdicaoCliente(clienteId) {
  if (!clienteId) {
    alert("ID do cliente não encontrado.");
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
        alert("Erro ao carregar os dados do cliente.");
      }
    })
    .catch((error) => {
      console.error("Erro ao buscar detalhes do cliente:", error);
    });
}

async function BuscarFotos() {
  let codigoPedido = $("#codigo").val();

  try {
    // Leitura nova (GET /pedidos_venda/:id?formulario=1): tipo no registro, fotos em formulario.caminho_fotos
    const registro = await api_get("/pedidos_venda/" + codigoPedido, { formulario: 1 });
    const response = { tipo: String(registro.tipo), caminho_fotos: (registro.formulario && registro.formulario.caminho_fotos) || "" };

    if (response.tipo !== "3") {
      $("#caminho_fotos").html(
        "<p>Este pedido não possui fotos associadas, pois não é uma Ordem de Serviço.</p>"
      );
      $("#div_fotos").hide();
      return;
    }

    if (!response.caminho_fotos || response.caminho_fotos.trim() === "") {
      $("#caminho_fotos").html(
        "<p>Não há fotos vinculadas a esta Ordem de Serviço.</p>"
      );
      return;
    }

    let fotos = JSON.parse(response.caminho_fotos);

    if (!Array.isArray(fotos)) {
      $("#caminho_fotos").html("<p>Erro: dados de fotos inválidos.</p>");
      return;
    }

    let grid = $("#caminho_fotos");
    grid.empty();

    if (fotos.length === 0) {
      grid.append("<p>Nenhuma foto encontrada.</p>");
      return;
    }

    // Enviar nomes dos arquivos como JSON na query string
    const fileNames = fotos.map((foto) => foto.name);
    const fotoResponse = await fetch(
      `${api_url}/searchFotos?files=${encodeURIComponent(
        JSON.stringify(fileNames)
      )}`,
      { headers }
    );
    const fotosData = await fotoResponse.json();

    for (const fotoData of fotosData) {
      if (fotoData.status === "success") {
        let imgElement = `<div class="grid-item">
            <img src="${fotoData.image}" alt="${fotoData.file_name}" class="img-thumbnail img-click" style="cursor: pointer;" data-src="${fotoData.image}">
          </div>`;
        grid.append(imgElement);
      } else {
        grid.append(`<p>Erro ao carregar a imagem ${fotoData.file_name}.</p>`);
      }
    }

    // Adiciona evento de clique para exibir a imagem grande
    $(".img-click").on("click", function () {
      let imgSrc = $(this).data("src");
      $("#lightbox-img").attr("src", imgSrc);
      $("#lightbox").css("display", "flex").fadeIn(); // Exibir a imagem grande
    });

    // Fechar imagem ao clicar fora
    $("#lightbox").on("click", function () {
      $(this).fadeOut(); // Oculta a imagem grande
    });
  } catch (error) {
    $("#caminho_fotos").html("<p>Erro ao carregar as fotos.</p>");
  }
}

$(document).ready(() => {
  // Total do celular (depois de todos os módulos: o helper_form_sale.js carregado à parte também define um)
  definirTotal(TotalGeral);
  // Desconto geral (% ou valor): refaz o total, os impostos e as parcelas (antes não refazia e a gravação dava 422)
  ligarDescontoGeral(TotalGeral);
  // Impostos calculados pela API: os campos de tributos são só para conferência
  $("#dvTributos input[type=text]").prop("readonly", true);
  iniciarCamposFiscais();

  GetEmpresaId();
  GetSerie();
  GetParametros();

  ProdutoTotais();
  Impostos();
  //ServicoTotais(false)
  BuscarFotos();
  Background();

  $(document).on("click", ".btn-edit-cliente", function () {
    var clienteId = $(this).data("id");
    EdicaoCliente(clienteId);
  });

  document.querySelector('#modal-setEstoque .close').addEventListener('click', function() {
        $('#modal-setEstoque').modal('hide');
    });

    document.querySelector('#modal-setEstoque .btn-default').addEventListener('click', function() {
        $('#modal-setEstoque').modal('hide');
    });


  $("#editClie_btn").on("click", () => {
    SalvarEditClie();
    GetClienteMobile();
  });

  $("#filial_btn").on("click", () => {
    GetEmpresaMobile();
  });

  $("#cliente_btn").on("click", () => {
    GetClienteMobile();
  });

  $("#vendedor_btn").on("click", () => {
    GetVendedorMobile();
  });

  $("#tecnicoex_btn").on("click", () => {
    GetTecnicoExMobile();
  });

  $("#tecnicoos_btn").on("click", () => {
    GetTecnicoOsMobile();
  });

  $("#marca_btn").on("click", () => {
    GetBrandsMobile();
  });

  $("#setor_btn").on("click", () => {
    GetSetorEstoqueMobile();
  });

  $("#centro_custo_btn").on("click", () => {
    GetCentroCustoMobile();
  });

  $("#tipo_pedido_btn").on("click", () => {
    GetTipoPedidoMobile();
  });

  $("#tipos_os_btn").on("click", () => {
    GetTipoOSMobile();
  });

  $("#tabela_btn").on("click", () => {
    GetTabelaPrecoMobile(false);
  });

  $("#m_tabela_btn").on("click", () => {
    GetTabelaPrecoMobile(true);
  });

  $("#btnProdutoAdd").on("click", () => {
    ModalProdutoSalvar();
  });

  $("#produto_btn").on("click", () => {
    GetAddProdutoMobile();
  });

  $(".modalProdutoInput").on("change", (e) => {
    CalculaValoresProdutos(e.currentTarget.id);
  });

  // Ações do item pela linha (o mesmo produto pode estar em mais de uma); impostos pela sequência
  $("#lista-produtos").on("click", (e) => {
    let target = e.target.closest ? e.target.closest("a") : (e.target.nodeName == "A" ? e.target : null);
    if (target && target.id) {
      let strct = target.id.split("-");
      const linha = $(target).closest(".produto_tr");
      switch (strct[0]) {
        case "editar_produto":
          ModalProduto(strct[1], $(".produto_tr").index(linha));
          break;
        case "remover_produto":
          ProdutoRemover(linha[0] || strct[1]);
          break;
        case "impostos_produto":
          modalImpostosProduto(linha.find(".produtos_seq").val());
          break;
      }
    }
  });

  $(".decimalUnitVendas").on("change", () => {
    TotalGeral();
  });

  $("#intermediador_marketplace_btn").on("click", () => {
    GetMarketplace();
  });

  $("#tipo_os_btn").on("click", () => {
    GetTipoOSMobile();
  });

  $("#intermediador_pagamento_btn").on("click", () => {
    GetInterPagamento();
  });

  $("#transportadora_btn").on("click", () => {
    GetTransportadora();
  });

  $("#forma_pagamento_btn").on("click", () => {
    GetFormaPagamento();
  });

  $("#salvar_btn").on("click", () => {
    Salvar();
  });
  $("#salvar_finalizar_btn").on("click", () => {
    Salvar("AI");
  });

  $("#next_btn").on("click", function () {
    NextBtn();
  });
  $("#salvar_os_btn").on("click", () => {
    SalvarOS();
  });

  $("#prod_clie_btn").on("click", () => {
    GetProdClieMobile();
  });
    
  const video = document.getElementById('video');
  const canvasProcessed = document.getElementById('canvasProcessed');
  // O leitor de código de barras só existe no orçamento do celular (m_budget); na OS os elementos não existem
  const ctxProcessed = canvasProcessed ? canvasProcessed.getContext('2d') : null;
  const overlayCanvas = document.getElementById('overlayCanvas');

  let codeReader = null;
  let selectedDeviceId = null;
  let videoStream = null;
  let scannerActive = false;

  function resizeOverlay() {
    if (!overlayCanvas || !video) return;
    overlayCanvas.width = video.clientWidth;
    overlayCanvas.height = video.clientHeight;
  }
  window.addEventListener('resize', resizeOverlay);

  async function startCamera() {
    try {
      document.getElementById("video").style.display = "block";
      document.getElementById("close_camera").style.display = "inline-block";
      document.getElementById("send_to_backend").style.display = "inline-block";
      $("#produto_btn_codbarras").attr("disabled", true);

      if (codeReader) {
        codeReader.reset();
        codeReader = null;
      }

      codeReader = new ZXing.BrowserMultiFormatReader();

      //const devices = await BrowserMultiFormatReader.listVideoInputDevices();
      //selectedDeviceId = devices.find(d => d.label.toLowerCase().includes('back'))?.deviceId || devices[0].deviceId;

      resizeOverlay();

      const constraints = {
        //video: { facingMode: { exact: "environment" } }
        video: {  }
      };

      videoStream = await navigator.mediaDevices.getUserMedia(constraints);
      video.srcObject = videoStream;

      scannerActive = true;

      await codeReader.decodeFromVideoDevice(null, video, (result, err) => {
        if (!scannerActive) return;
        if (result) {
          //const code = result.getText();
          //GetProdutoCodbarras(code);
        }
      });
    } catch (e) {
      alert('Erro ao acessar câmera: ' + e.message);
    }
  }

  async function stopCamera() {
    scannerActive = false;
    
    if (codeReader) {
      codeReader.reset();
      codeReader = null;
    }

    if (videoStream) {
      videoStream.getTracks().forEach(track => track.stop());
      videoStream = null;
    }

    video.srcObject = null;

    document.getElementById("video").style.display = "none";
    document.getElementById("close_camera").style.display = "none";
    document.getElementById("send_to_backend").style.display = "none";
    $("#produto_btn_codbarras").attr("disabled", false);
  }

  document.getElementById('produto_btn_codbarras')?.addEventListener('click', startCamera);
  document.getElementById('close_camera')?.addEventListener('click', stopCamera);
  document.getElementById('send_to_backend')?.addEventListener('click', captureAndSendToBackend);

  function canvasToBlob(canvas, type = 'image/jpeg', quality = 0.92) {
    return new Promise(resolve => {
      canvas.toBlob(blob => resolve(blob), type, quality);
    });
  }

  async function captureAndSendToBackend() {
    const width = video.videoWidth;
    const height = video.videoHeight;
    if (!width || !height) {
      alert('Câmera não carregada.');
      return;
    }

    canvasProcessed.width = width;
    canvasProcessed.height = height;
    ctxProcessed.drawImage(video, 0, 0, width, height);

    const blob = await canvasToBlob(canvasProcessed, 'image/jpeg');

    const formData = new FormData();
    
    formData.append('image', blob, 'captura.jpg');

    try {
      const result = await api_post("/lerCodigoBarras", formData, true);
      
      if(!result.error) {
        alert(result.code)
        GetProdutoCodbarras(result.code);
      } else {
        alert('Código não encontrado.');
      }
      
    } catch (err) {
      console.error(err);
      alert('Erro ao enviar imagem ao backend.');
    }
  }

  function GetProdutoCodbarras(codbarras, override = true){
    let params = {
        tabela: $('#tabela_id').val(),
        ativo: 'S'
    }
    
    $('#produto_spin').show()
    api_get('/produto/get_by_codbarras/'+codbarras, params).then(response => {
        $('#produto_spin').hide()
        
        if(response != null && response.codigo){
          $('#produto_p').text('');
          $("#produto_id").val(response.codigo);
          $("#produto").text(response.descricao || response.nome);
          $('#produto_ref').text(response.codigo + ' / ' + (response.descricao || response.nome));
          $('[id*="descricao"][id*="desc_prod"]').val(response.descricao || response.nome);
          let preco = 0;
          if (response.tabela && response.tabela.produto) {
              preco = response.tabela.produto.preco;
          }
          const decimalsUnit = $('#decimal_prod_unit_vendas').val() || 2;
          const precoFormatado = parseFloat(preco || 0).toFixed(decimalsUnit).replace('.',',');
          $("#m_preco").val(precoFormatado);

          const baseUrlApi = (typeof api_url !== 'undefined' && api_url ? api_url : (window.api_url || ''));
          $('#produto_img').attr('src', baseUrlApi + '/produto/foto/' + response.codigo).show();

          const marcaNome = (response.marca && response.marca.descricao) ? response.marca.descricao : (response.marca_nome || '');
          if (marcaNome && marcaNome !== '-') {
              $('#marca_ref').text('Marca: ' + marcaNome).show();
          } else {
              $('#marca_ref').hide();
          }

          let estqVal = (response.estoque_real !== undefined && response.estoque_real !== null && response.estoque_real !== '-') ? response.estoque_real : (response.estoque !== undefined ? response.estoque : '0');
          if (Array.isArray(estqVal)) {
              estqVal = estqVal.reduce((acc, curr) => acc + (curr.item ? (parseFloat(curr.item.estoque) || 0) : (parseFloat(curr.estoque) || 0)), 0);
          }
          const decimalsQtd = $('#decimal_prod_qtde_vendas').val() || 2;
          const estqFormatado = (typeof estqVal === 'number') ? estqVal.toFixed(decimalsQtd).replace('.', ',') : String(estqVal);
          $('#estoque_ref').text('Estoque: ' + estqFormatado).show();
          $('#preco_ref').text('Preço sugerido: R$ ' + precoFormatado).show();

          CalculaValoresProduto();

          stopCamera();
        } /*else{
            $('#produto_id').val('')
            $('#produto_ref').text('')
            $('#m_preco').val('')
            $('#m_per_desc').val('')
            $('#m_desconto').val('')
            $('#m_total').val('')
            $('#produto_p').text('Produto não encontrado')
        }*/
    })
  }

});

