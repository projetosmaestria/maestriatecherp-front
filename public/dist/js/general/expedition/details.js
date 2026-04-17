import { api_get_id } from "../../helpers/api/get_id.js";
import { api_get } from "../../helpers/api/get.js";
import { api_put } from "../../helpers/api/put.js";
import { api_post } from "../../helpers/api/post.js";
import { api_delete } from "../../helpers/api/delete.js";

$(function () {
  // Inicializar switches
  $("input[data-bootstrap-switch]").each(function () {
    $(this).bootstrapSwitch("state", $(this).prop("checked"));
  });

  const expedicaoId = $("#id").val();
  let codigoNotaFiscal = ""; // Variável para armazenar o código da nota (ID)

  // Extrair o código da nota da URL de forma robusta
  const pathParts = window.location.pathname.split("/").filter((p) => p !== "");
  // URL: /general/expedition/details/{id}/{numero_nf}
  // pathParts: ["general", "expedition", "details", "{id}", "{numero_nf}"]
  const notaCodigo = pathParts[pathParts.length - 1];

  // Cache global para armazenar dados das fotos (nome -> base64) para a timeline
  window.fotosCache = {};

  // Variáveis para rastrear alterações pendentes (Lote)
  window.p_volumes = {};        // { produto_id: quantidade_separada }
  window.p_fotos_add = [];     // [ { dados_da_foto } ]
  window.p_fotos_del = [];     // [ { codigo_da_foto, nome_arquivo } ]
  window.p_historicos = [];    // [ "texto do historico" ]

  // Inicializar upload de fotos
  setupFotosUpload();

  // Carregar quantidades já separadas
  carregarQuantidadesSeparadas(expedicaoId);

  // Carregar histórico inicial será chamado após carregar dados da nota

  // Buscar dados da expedição E da nota fiscal
  Promise.all([
    api_get_id("/expedicao/", expedicaoId),
    buscarDadosNotaFiscal(notaCodigo),
  ])
    .then(([expedicaoResponse, notaResponse]) => {
      // Preencher os dados da nota fiscal na interface
      preencherDadosNotaFiscal(notaResponse);

      // Armazenar o código da nota
      codigoNotaFiscal = notaResponse.codigo || "";

      // Agora que temos o numero_nf, carregar o histórico e fotos
      // Buscamos produtos, histórico e fotos em paralelo
      return Promise.all([
        buscarProdutosNota(notaCodigo),
        Promise.resolve(notaResponse),
        carregarHistorico(),
        carregarFotosExistentes(),
      ]);
    })
    .then(([produtos, dadosNota]) => {
      // Preencher produtos na interface
      preencherProdutos(produtos);
    })
    .catch((error) => {
      console.error("Erro ao carregar dados:", error);
    })
    .finally(() => {
      // Esconde o overlay de carregamento padronizado
      $("#loading").fadeOut(400);
    });

  // Função para buscar dados da nota fiscal
  async function buscarDadosNotaFiscal(codigoNota) {
    try {
      // Buscar usando o endpoint específico: faturamentos
      const response = await api_get_id("/faturamentos/", codigoNota);
      if (response) {
        return response;
      } else {
        throw new Error("Dados da nota não encontrados");
      }
    } catch (error) {
      console.error("Erro na busca da nota fiscal:", error);
      // Retornar objeto vazio em caso de erro
      return {};
    }
  }

  // Função para buscar produtos da nota
  async function buscarProdutosNota(codigoNota) {
    try {
      const response = await api_get_id("/prod_notas/chave_mvto/", codigoNota);
      if (response && Array.isArray(response.data)) {
        return response.data;
      } else {
        console.warn("Nenhum produto encontrado para a nota:", codigoNota);
        return [];
      }
    } catch (error) {
      console.error("Erro na busca dos produtos:", error);
      return [];
    }
  }

  // Função para carregar quantidades já separadas
  function carregarQuantidadesSeparadas(expedicaoId) {
    if (!expedicaoId) return;

    api_get(`/expedicao_volumes?expedicao_id=${expedicaoId}`)
      .then((response) => {
        if (response && Array.isArray(response.data)) {
          // Armazenar os volumes em um objeto para fácil acesso
          window.volumesSeparados = {};
          response.data.forEach((volume) => {
            window.volumesSeparados[volume.produto_id] =
              volume.quantidade_separada;
          });

          //console.log("Volumes carregados:", window.volumesSeparados);
        } else {
          window.volumesSeparados = {};
        }
      })
      .catch((error) => {
        console.error("Erro ao carregar quantidades separadas:", error);
        window.volumesSeparados = {};
      });
  }

  // Função para salvar/atualizar volume LOCALMENTE
  function salvarVolume() {
    var quantidadeSepararAdicional = parseInt($("#quantidadeSeparar").val());
    var index = $("#produtoIndex").val();
    var maxQuantidade = parseInt($("#quantidadeMaxima").val());
    var produtoId = $("#produtoId").val();
    var expedicaoId = $("#expedicaoId").val();
    var produtoCodigo = $("#produtoCodigo").val();
    var quantidadeJaSeparada = parseInt($("#quantidadeJaSeparada").val()) || 0;

    if (isNaN(quantidadeSepararAdicional) || quantidadeSepararAdicional < 0) {
      Swal.fire({ title: "Atenção!", text: "Informe uma quantidade válida.", icon: "warning" });
      return;
    }

    var quantidadeSeparadaTotal = quantidadeJaSeparada + quantidadeSepararAdicional;

    if (quantidadeSeparadaTotal > maxQuantidade) {
      Swal.fire({ title: "Atenção!", text: "A quantidade total não pode exceder " + maxQuantidade, icon: "warning" });
      return;
    }

    // Armazenar alteração pendente
    window.p_volumes[produtoId] = {
        expedicao_id: parseInt(expedicaoId),
        produto_id: produtoId,
        quantidade_separada: quantidadeSeparadaTotal,
        volume: 0
    };

    // Atualizar interface localmente
    atualizarQuantidadesProduto(produtoCodigo, quantidadeSeparadaTotal);

    // Registrar no histórico pendente
    var produtoDescStr = $("#produtoDescricao").val();
    const textoHistorico = `Separou ${quantidadeSepararAdicional} unidades do produto ${produtoCodigo} / ${produtoDescStr}.<br>Total separado: ${quantidadeSeparadaTotal} de ${maxQuantidade}.`;
    registrarHistorico(textoHistorico);

    $("#modalQuantidade").modal("hide");
    
    Swal.fire({
      title: "Alteração anotada!",
      text: "A separação foi registrada localmente. Lembre-se de clicar em 'Salvar Alterações' ao final.",
      icon: "info",
      timer: 2000,
      showConfirmButton: false
    });
  }

  // Função para atualizar as quantidades na interface
  function atualizarQuantidadesProduto(produtoId, novaQuantidadeSeparada) {
    // Encontrar a linha na tabela desktop
    $(`.table tbody tr`).each(function () {
      const codigoCelula = $(this).find("td:first").text().trim();
      if (codigoCelula === produtoId) {
        const quantidadeTotal = parseInt(
          $(this).find(".quantidade-atual").text(),
        );
        const novaQuantidadeNaoSeparada =
          quantidadeTotal - novaQuantidadeSeparada;

        // Atualizar displays
        $(this)
          .find(".quantidade-separada-display")
          .text(novaQuantidadeSeparada);
        $(this).find(".quantidade-separada").val(novaQuantidadeSeparada);
        $(this)
          .find(".quantidade-nao-separada-display")
          .text(novaQuantidadeNaoSeparada);
        $(this).find(".quantidade-nao-separada").val(novaQuantidadeNaoSeparada);

        // Atualizar dados do botão
        const btn = $(this).find(".btn-alterar-quantidade");
        btn.data("quantidade-separada", novaQuantidadeSeparada);
        btn.data("quantidade-nao-separada", novaQuantidadeNaoSeparada);

        // Atualizar a cor da linha
        atualizarCorLinhaProduto(
          produtoId,
          quantidadeTotal,
          novaQuantidadeSeparada,
        );
      }
    });

    // Atualizar nos cards mobile
    $(`.d-block.d-md-none .card`).each(function () {
      const codigoTexto = $(this).find(".col-6:first p").text().trim();
      if (codigoTexto === produtoId) {
        const quantidadeTotal = parseInt(
          $(this).find(".quantidade-atual").text(),
        );
        const novaQuantidadeNaoSeparada =
          quantidadeTotal - novaQuantidadeSeparada;

        // Atualizar displays
        $(this)
          .find(".quantidade-separada-display")
          .text(novaQuantidadeSeparada);
        $(this).find(".quantidade-separada").val(novaQuantidadeSeparada);
        $(this)
          .find(".quantidade-nao-separada-display")
          .text(novaQuantidadeNaoSeparada);
        $(this).find(".quantidade-nao-separada").val(novaQuantidadeNaoSeparada);

        // Atualizar dados do botão
        const btn = $(this).find(".btn-alterar-quantidade");
        btn.data("quantidade-separada", novaQuantidadeSeparada);
        btn.data("quantidade-nao-separada", novaQuantidadeNaoSeparada);

        // Atualizar a cor do card
        atualizarCorCardMobile(
          $(this),
          quantidadeTotal,
          novaQuantidadeSeparada,
        );
      }
    });
  }

  // Função auxiliar para atualizar a cor do card mobile
  function atualizarCorCardMobile(card, quantidadeTotal, quantidadeSeparada) {
    card.removeClass("border-warning border-info border-success");

    if (quantidadeSeparada === 0) {
      card.addClass("border-warning"); // Nada separado
    } else if (quantidadeSeparada < quantidadeTotal) {
      card.addClass("border-info"); // Parcialmente separado
    } else if (quantidadeSeparada === quantidadeTotal) {
      card.addClass("border-success"); // Totalmente separado
    }
  }

  // Função para preencher os dados da nota fiscal na interface
  function preencherDadosNotaFiscal(dadosNota) {
    if (!dadosNota) return;

    // Preencher dados do cliente
    $("#cliente").val(
      dadosNota.codigo_cli_for + " - " + (dadosNota.cliente?.nome || ""),
    );

    // Preencher endereço
    $("#endereco").val(dadosNota.endereco_cli_for || "");
    $("#bairro").val(dadosNota.bairro_cli_for || "");
    $("#cidade").val(dadosNota.cidade_cli_for || "");
    $("#estado").val(dadosNota.estado_cli_for || "");

    // Preencher observações
    $("#observacoes").val(dadosNota.observacoes || "");

    // Preencher código da NF no campo hidden
    if (dadosNota.codigo) {
      $("#numero_nf").val(dadosNota.codigo);
      codigoNotaFiscal = dadosNota.codigo; // Atualiza a variável global
      document.title = `Expedição - NF ${dadosNota.numero_nf}`;
    }
  }

  // Função para preencher a tabela de produtos
  function preencherProdutos(produtos) {
    const tbody = $(".table tbody");
    const mobileContainer = $(".d-block.d-md-none");

    // Limpar conteúdo existente
    tbody.empty();
    mobileContainer.empty();

    if (produtos.length === 0) {
      tbody.html(
        '<tr><td colspan="6" class="text-center">Nenhum produto encontrado</td></tr>',
      );
      mobileContainer.html(
        '<p class="text-center">Nenhum produto encontrado</p>',
      );
      return;
    }

    // Preencher tabela desktop
    produtos.forEach((produto, index) => {
      const produtoId =
        produto.produto_id || produto.codigo_produto || produto.codigo || "N/A";
      const quantidadeDisponivel = produto.quantidade || produto.qtde || 0;
      const quantidadeSeparada =
        (window.volumesSeparados && window.volumesSeparados[produtoId]) || 0;
      const quantidadeNaoSeparada = quantidadeDisponivel - quantidadeSeparada;

      // Determinar a classe da linha baseada na quantidade separada
      let rowClass = "";
      if (quantidadeSeparada === 0) {
        rowClass = "table-warning"; // Nada separado
      } else if (quantidadeSeparada < quantidadeDisponivel) {
        rowClass = "table-info"; // Parcialmente separado
      } else if (quantidadeSeparada === quantidadeDisponivel) {
        rowClass = "table-success"; // Totalmente separado
      }

      const row = `
        <tr class="${rowClass}">
          <td>${produtoId}</td>
          <td>${
            produto.produto?.descricao ||
            produto.descricao ||
            produto.nome_produto ||
            "Produto não possui descrição"
          }</td>
          <td>
            <span class="quantidade-atual">${quantidadeDisponivel}</span>
            <input type="hidden" name="produtos[${index}][quantidade_original]" value="${quantidadeDisponivel}">
          </td>
          <td>
            <span class="quantidade-separada-display">${quantidadeSeparada}</span>
            <input type="hidden" class="quantidade-separada" value="${quantidadeSeparada}">
          </td>
          <td>
            <span class="quantidade-nao-separada-display">${quantidadeNaoSeparada}</span>
            <input type="hidden" class="quantidade-nao-separada" value="${quantidadeNaoSeparada}">
          </td>
          <td>
            <button type="button" class="btn btn-warning btn-sm btn-alterar-quantidade" 
                    data-codigo="${produtoId}" 
                    data-descricao="${
                      produto.produto?.descricao ||
                      produto.descricao ||
                      produto.nome_produto ||
                      "Produto sem descrição"
                    }" 
                    data-quantidade="${quantidadeDisponivel}" 
                    data-produto-id="${produtoId}"
                    data-quantidade-separada="${quantidadeSeparada}"
                    data-quantidade-nao-separada="${quantidadeNaoSeparada}"
                    data-index="${index}">
              <i class="fas fa-edit"></i> Separar
            </button>
          </td>
        </tr>
      `;
      tbody.append(row);
    });

    // Preencher cards mobile
    produtos.forEach((produto, index) => {
      const produtoId =
        produto.produto_id || produto.codigo_produto || produto.codigo || "N/A";
      const quantidadeDisponivel = produto.quantidade || produto.qtde || 0;
      const quantidadeSeparada =
        (window.volumesSeparados && window.volumesSeparados[produtoId]) || 0;
      const quantidadeNaoSeparada = quantidadeDisponivel - quantidadeSeparada;

      // Determinar a classe do card baseada na quantidade separada
      let cardClass = "";
      if (quantidadeSeparada === 0) {
        cardClass = "border-warning"; // Nada separado
      } else if (quantidadeSeparada < quantidadeDisponivel) {
        cardClass = "border-info"; // Parcialmente separado
      } else if (quantidadeSeparada === quantidadeDisponivel) {
        cardClass = "border-success"; // Totalmente separado
      }

      const card = `
        <div class="card mb-3 ${cardClass}">
          <div class="card-body">
            <div class="row">
              <div class="col-6">
                <strong>Código:</strong>
                <p>${produtoId}</p>
              </div>
              <div class="col-6">
                <strong>Quantidade:</strong>
                <p class="quantidade-atual">${quantidadeDisponivel}</p>
                <input type="hidden" name="produtos[${index}][quantidade_original]" value="${quantidadeDisponivel}">
              </div>
            </div>
            <div class="row">
              <div class="col-12">
                <strong>Descrição:</strong>
                <p>${
                  produto.produto?.descricao ||
                  produto.descricao ||
                  produto.nome_produto ||
                  "N/A"
                }</p>
              </div>
            </div>
            <div class="row">
              <div class="col-4">
                <strong>Separada:</strong>
                <p class="quantidade-separada-display">${quantidadeSeparada}</p>
                <input type="hidden" class="quantidade-separada" value="${quantidadeSeparada}">
              </div>
              <div class="col-4">
                <strong>Não Separada:</strong>
                <p class="quantidade-nao-separada-display">${quantidadeNaoSeparada}</p>
                <input type="hidden" class="quantidade-nao-separada" value="${quantidadeNaoSeparada}">
              </div>
              <div class="col-4">
                <button type="button" class="btn btn-warning btn-sm btn-alterar-quantidade mt-2 w-100" 
                        data-codigo="${produtoId}" 
                        data-descricao="${
                          produto.produto?.descricao ||
                          produto.descricao ||
                          produto.nome_produto ||
                          "Produto sem descrição"
                        }" 
                        data-quantidade="${quantidadeDisponivel}" 
                        data-produto-id="${produtoId}"
                        data-quantidade-separada="${quantidadeSeparada}"
                        data-quantidade-nao-separada="${quantidadeNaoSeparada}"
                        data-index="${index}">
                  <i class="fas fa-edit"></i> Separar
                </button>
              </div>
            </div>
          </div>
        </div>
      `;
      mobileContainer.append(card);
    });

    // Reaplicar eventos dos botões de alteração
    $(".btn-alterar-quantidade")
      .off("click")
      .on("click", function () {
        const codigo = $(this).data("codigo");
        const descricao = $(this).data("descricao");
        const quantidade = $(this).data("quantidade");
        const index = $(this).data("index");
        const produtoId = $(this).data("produto-id");
        const quantidadeSeparada = $(this).data("quantidade-separada") || 0;
        const quantidadeNaoSeparada =
          $(this).data("quantidade-nao-separada") || quantidade;

        $("#produtoCodigo").val(codigo);
        $("#produtoDescricao").val(descricao);
        $("#quantidadeAtual").val(quantidade);
        $("#quantidadeJaSeparada").val(quantidadeSeparada);
        $("#quantidadeNaoSeparada").val(quantidadeNaoSeparada);
        $("#quantidadeMaxima").val(quantidade);
        $("#produtoIndex").val(index);
        $("#produtoId").val(produtoId);

        // Calcular quantidade disponível para separar (o que ainda não foi separado)
        const quantidadeDisponivelParaSeparar = quantidade - quantidadeSeparada;

        // Calcular quantidade restante (mesmo valor)
        $("#quantidadeRestante").val(quantidadeDisponivelParaSeparar);

        // Iniciar o campo com 0 ou com a quantidade que falta?
        // Melhor iniciar com 0 para o usuário digitar apenas o que quer separar agora
        $("#quantidadeSeparar").val(0);
        $("#quantidadeSeparar").attr("max", quantidadeDisponivelParaSeparar);
        $("#quantidadeSeparar").attr("min", 0);

        // Atualizar o texto informativo
        $("#quantidadeInfo").text(
          `Quantidade disponível para separar: ${quantidadeDisponivelParaSeparar}. Digite apenas a quantidade adicional.`,
        );

        $("#modalQuantidade").modal("show");
      });
  }

  // Função para atualizar a cor da linha do produto baseado na quantidade separada
  function atualizarCorLinhaProduto(
    produtoCodigo,
    quantidadeTotal,
    quantidadeSeparada,
  ) {
    // Encontrar a linha na tabela desktop
    $(".table tbody tr").each(function () {
      var codigoCelula = $(this).find("td:first").text().trim();
      if (codigoCelula === produtoCodigo) {
        // Remover classes existentes
        $(this).removeClass("table-warning table-info table-success");

        // Adicionar classe baseada na quantidade separada
        if (quantidadeSeparada === 0) {
          $(this).addClass("table-warning"); // Nada separado
        } else if (quantidadeSeparada < quantidadeTotal) {
          $(this).addClass("table-info"); // Parcialmente separado
        } else if (quantidadeSeparada === quantidadeTotal) {
          $(this).addClass("table-success"); // Totalmente separado
        }
      }
    });
  }

  // Vincular evento de confirmação do modal
  $(document).on("click", "#btn-confirmar-quantidade", function () {
    salvarVolume();
  });

  // Validação da nova quantidade no modal
  $(document).on("input", "#quantidadeSeparar", function () {
    var maxQuantidade = parseInt($("#quantidadeMaxima").val());
    var quantidadeJaSeparada = parseInt($("#quantidadeJaSeparada").val()) || 0;
    var quantidadeDisponivelParaSeparar = maxQuantidade - quantidadeJaSeparada;
    var quantidadeSeparar = parseInt($(this).val()) || 0;

    if (quantidadeSeparar > quantidadeDisponivelParaSeparar) {
      $(this).val(quantidadeDisponivelParaSeparar);
      Swal.fire({
        title: "Atenção!",
        text:
          "A quantidade não pode ser maior que " +
          quantidadeDisponivelParaSeparar,
        icon: "warning",
        confirmButtonColor: "#3085d6",
        timer: 2000,
        showConfirmButton: false,
      });
    }

    if (quantidadeSeparar < 0) {
      $(this).val(0);
    }

    // Calcular quantidade restante (total - (jaSeparada + novaSeparacao))
    var quantidadeRestante =
      maxQuantidade - (quantidadeJaSeparada + (parseInt($(this).val()) || 0));
    $("#quantidadeRestante").val(quantidadeRestante);
  });

  // Função para converter blob para base64
  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  // Função para gerar nome único seguro
  function gerarNomeUnicoSeguro(originalName) {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 8); // 6 caracteres aleatórios
    const extensao = originalName.split(".").pop().toLowerCase();

    // Lista de extensões válidas
    const extensoesValidas = ["jpg", "jpeg", "png", "gif", "bmp", "webp"];
    const extensaoFinal = extensoesValidas.includes(extensao)
      ? extensao
      : "jpg";

    return `foto_${expedicaoId}_${timestamp}_${random}.${extensaoFinal}`;
  }

  // Função para verificar se o nome tem caracteres especiais
  function temCaracteresEspeciais(nome) {
    // Regex que permite apenas letras, números, hífen, underline e ponto
    const regex = /^[a-zA-Z0-9._-]+$/;
    return !regex.test(nome);
  }

  // Função para "enviar" foto (agora apenas LOCALMENTE)
  async function enviarFotoParaAPI(blob, fileName, previewCol) {
    try {
      const progressBar = previewCol.querySelector(".progress-bar");
      const progressText = previewCol.querySelector(".progress-text");

      // Converter para base64 para armazenar localmente
      const base64String = await blobToBase64(blob);

      // Armazenar no cache para a timeline
      window.fotosCache[fileName] = base64String;

      // Adicionar à lista de fotos pendentes
      window.p_fotos_add.push({
        expedicao_id: expedicaoId,
        numero_nf: codigoNotaFiscal,
        nome_arquivo: fileName,
        imagem_base64: base64String,
        tipo_imagem: blob.type || "image/jpeg",
        tamanho_arquivo: blob.size,
        nome_original: fileName
      });

      // Sucesso visual
      progressBar.style.width = "100%";
      progressBar.classList.remove("progress-bar-animated", "progress-bar-striped", "bg-info");
      progressBar.classList.add("bg-warning"); // Amarelo indica "pendente de salvar"
      progressText.textContent = "Aguardando salvar...";

      // Registrar no histórico pendente
      registrarHistorico(`Adicionou a foto: ${fileName}`);
    } catch (error) {
      console.error("Erro no processamento da foto:", error);
    }
  }

  // Função para remover foto (agora apenas LOCALMENTE)
  async function removerFoto(col, removeButton) {
    const fotoCodigo = col.getAttribute("data-foto-codigo");
    const nomeArquivo = col.querySelector(".file-name")?.textContent || "arquivo";

    try {
      const result = await Swal.fire({
        title: "Remover foto?",
        text: "A remoção será efetivada apenas ao salvar as alterações.",
        icon: "warning",
        showCancelButton: true,
        confirmButtonColor: "#d33",
        cancelButtonColor: "#3085d6",
        confirmButtonText: "Sim, remover!",
        cancelButtonText: "Cancelar",
        reverseButtons: true,
      });

      if (!result.isConfirmed) return;

      // Se a foto já existe no servidor, adicionar à lista de exclusão
      if (fotoCodigo) {
        window.p_fotos_del.push({ codigo: fotoCodigo, nome: nomeArquivo });
      } else {
        // Se era uma foto nova que ainda não foi salva, remover da lista de adição pendente
        window.p_fotos_add = window.p_fotos_add.filter(f => f.nome_arquivo !== nomeArquivo);
      }

      // Registrar no histórico a exclusão (NOVO REQUISITO)
      registrarHistorico(`Removeu a foto: ${nomeArquivo}`);

      // Remover o elemento do DOM (interface)
      col.remove();
      
    } catch (error) {
      console.error("Erro ao marcar foto para remoção:", error);
    }
  }

  // Função auxiliar para mostrar alertas
  function showAlert(message, type = "info") {
    // Remove alertas existentes
    $(".custom-alert").remove();

    const alertClass =
      type === "success"
        ? "alert-success"
        : type === "error"
          ? "alert-danger"
          : type === "warning"
            ? "alert-warning"
            : "alert-info";

    const alertHtml = `
      <div class="custom-alert alert ${alertClass} alert-dismissible fade show" style="position: fixed; top: 20px; right: 20px; z-index: 9999; min-width: 300px;">
        ${message}
        <button type="button" class="close" data-dismiss="alert" aria-label="Close">
          <span aria-hidden="true">&times;</span>
        </button>
      </div>
    `;

    $("body").append(alertHtml);

    // Auto-remove após 5 segundos
    setTimeout(() => {
      $(".custom-alert").alert("close");
    }, 5000);
  }

  // Função para adicionar foto já existente no banco
  function adicionarFotoExistente(foto) {
    const col = document.createElement("div");
    col.className = "col-md-3 col-sm-4 col-6 mb-3";
    col.setAttribute("data-foto-codigo", foto.codigo);

    const card = document.createElement("div");
    card.className = "card foto-preview-card";

    const img = document.createElement("img");
    if (foto.imagem_base64) {
      img.src = foto.imagem_base64;
    } else {
      console.warn("Imagem base64 não disponível para:", foto.nome_arquivo);
    }

    img.className = "card-img-top";
    img.style.height = "150px";
    img.style.objectFit = "contain";
    img.style.backgroundColor = "#f8f9fa";

    const cardBody = document.createElement("div");
    cardBody.className = "card-body p-2";

    // Informações do arquivo
    const fileInfo = document.createElement("div");
    fileInfo.className = "file-info";

    const fileNameElement = document.createElement("small");
    fileNameElement.className = "file-name text-muted d-block text-truncate";
    fileNameElement.textContent = foto.nome_arquivo;
    fileNameElement.title = foto.nome_arquivo;

    const fileSizeElement = document.createElement("small");
    fileSizeElement.className = "file-size text-muted d-block";
    fileSizeElement.textContent = formatFileSize(foto.tamanho_arquivo);

    const statusElement = document.createElement("small");
    statusElement.className = "text-success d-block";
    statusElement.textContent = "✓ Carregada do servidor";

    fileInfo.appendChild(fileNameElement);
    fileInfo.appendChild(fileSizeElement);
    fileInfo.appendChild(statusElement);

    // Botão remover
    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.className = "btn btn-danger btn-sm btn-remove";
    removeButton.innerHTML = '<i class="fas fa-times"></i>';
    removeButton.addEventListener("click", async () => {
      await removerFoto(col, removeButton);
    });

    cardBody.appendChild(fileInfo);

    card.appendChild(img);
    card.appendChild(cardBody);
    card.appendChild(removeButton);

    col.appendChild(card);
    document.getElementById("fotos-preview").appendChild(col);
  }

  // Função para formatar tamanho de arquivo
  function formatFileSize(bytes) {
    if (bytes === 0 || !bytes) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  }

  async function carregarFotosExistentes() {
    try {
      if (!notaCodigo) {
        console.warn("Número da nota não disponível");
        return;
      }

      const response = await api_get(
        `/fotos_exped/expedicao/${expedicaoId}?numero_nf=${notaCodigo}`,
      );

      if (response.success && response.data && Array.isArray(response.data)) {
        response.data.forEach((foto) => {
          // Alimentar o cache para a timeline
          if (foto.nome_arquivo && foto.imagem_base64) {
            window.fotosCache[foto.nome_arquivo] = foto.imagem_base64;
          }
          adicionarFotoExistente(foto);
        });
      } else {
        console.log("Nenhuma foto existente encontrada para esta nota");
      }
    } catch (error) {
      console.error("Erro ao carregar fotos existentes:", error);
    }
  }

  // Função para lidar com o upload de fotos
  function setupFotosUpload() {
    const dropArea = document.getElementById("drop-area");
    const inputFotos = document.getElementById("input-fotos");
    const fotosPreview = document.getElementById("fotos-preview");
    const btnAdicionarFotos = document.getElementById("btn-adicionar-fotos");

    if (!dropArea || !inputFotos || !fotosPreview || !btnAdicionarFotos) {
      console.error("Elementos do upload de fotos não encontrados");
      return;
    }

    // Abre o seletor de arquivos ao clicar no botão
    btnAdicionarFotos.addEventListener("click", () => {
      inputFotos.click();
    });

    // Abre o seletor de arquivos ao clicar na área de drop
    dropArea.addEventListener("click", () => {
      inputFotos.click();
    });

    // Impede o comportamento padrão de arrastar
    ["dragenter", "dragover", "dragleave", "drop"].forEach((eventName) => {
      dropArea.addEventListener(eventName, preventDefaults, false);
      document.body.addEventListener(eventName, preventDefaults, false);
    });

    // Destaca a área de drop quando um arquivo é arrastado
    ["dragenter", "dragover"].forEach((eventName) => {
      dropArea.addEventListener(eventName, highlight, false);
    });

    // Remove o destaque quando o arquivo sai da área
    ["dragleave", "drop"].forEach((eventName) => {
      dropArea.addEventListener(eventName, unhighlight, false);
    });

    // Lida com o drop de arquivos
    dropArea.addEventListener("drop", handleDrop, false);

    // Lida com a seleção de arquivos via input
    inputFotos.addEventListener("change", handleFiles);

    function preventDefaults(e) {
      e.preventDefault();
      e.stopPropagation();
    }

    function highlight() {
      dropArea.classList.add("border-primary");
      dropArea.style.backgroundColor = "#f8f9fa";
    }

    function unhighlight() {
      dropArea.classList.remove("border-primary");
      dropArea.style.backgroundColor = "";
    }

    function handleDrop(e) {
      const dt = e.dataTransfer;
      const files = dt.files;
      handleFiles({ target: { files } });
    }

    function handleFiles(e) {
      const files = e.target.files;
      if (files.length === 0) return;

      Array.from(files).forEach((file) => {
        // Verifica se é uma imagem
        if (!file.type.match("image.*")) {
          Swal.fire({
            title: "Tipo de arquivo inválido",
            text: "Por favor, selecione apenas arquivos de imagem.",
            icon: "warning",
            confirmButtonColor: "#3085d6",
          });
          return;
        }

        // Verifica o tamanho do arquivo (máximo 10MB para compressão)
        if (file.size > 10 * 1024 * 1024) {
          Swal.fire({
            title: "Arquivo muito grande",
            text: `O arquivo ${file.name} é muito grande. Tamanho máximo: 10MB.`,
            icon: "warning",
            confirmButtonColor: "#3085d6",
          });
          return;
        }

        const reader = new FileReader();
        reader.onload = function (e) {
          const imgSrc = e.target.result;
          processImage(file, imgSrc);
        };
        reader.readAsDataURL(file);
      });
    }

    function processImage(file, originalImgSrc) {
      const maxSize = 2 * 1024 * 1024; // 2MB em bytes

      if (file.size <= maxSize) {
        // Arquivo já está dentro do limite, apenas adiciona preview e envia
        const previewCol = addPhotoPreview(
          originalImgSrc,
          file.name,
          file.size,
          false,
        );
        // Enviar arquivo original
        enviarFotoParaAPI(file, file.name, previewCol);
      } else {
        // Arquivo precisa de compressão
        compressImage(file, originalImgSrc);
      }
    }

    function compressImage(file, originalImgSrc) {
      const maxSize = 2 * 1024 * 1024; // 2MB
      const img = new Image();
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");

      img.onload = function () {
        let quality = 0.9;
        let attempts = 0;
        const maxAttempts = 10;

        // Adiciona preview mostrando que está comprimindo
        const previewCol = addPhotoPreview(
          originalImgSrc,
          file.name,
          file.size,
          true,
        );
        const progressText = previewCol.querySelector(".progress-text");

        function attemptCompression() {
          attempts++;
          progressText.textContent = `Comprimindo... tentativa ${attempts}/${maxAttempts}`;

          canvas.width = img.width;
          canvas.height = img.height;

          // Limpa o canvas e desenha a imagem
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

          // Tenta comprimir com a qualidade atual
          canvas.toBlob(
            function (blob) {
              if (!blob) {
                // Falha na compressão, usa a imagem original com qualidade mais baixa
                quality -= 0.1;
                if (quality > 0.1 && attempts < maxAttempts) {
                  attemptCompression();
                } else {
                  finalizeCompression(blob || file, previewCol, false);
                }
                return;
              }

              if (
                blob.size <= maxSize ||
                quality <= 0.1 ||
                attempts >= maxAttempts
              ) {
                finalizeCompression(blob, previewCol, true);
              } else {
                // Reduz a qualidade e tenta novamente
                quality -= 0.1;
                attemptCompression();
              }
            },
            "image/jpeg",
            quality,
          );
        }

        attemptCompression();
      };

      img.src = originalImgSrc;
    }

    function finalizeCompression(blob, previewCol, success) {
      const progressText = previewCol.querySelector(".progress-text");
      const progressBar = previewCol.querySelector(".progress-bar");
      const fileInfo = previewCol.querySelector(".file-info");
      const imgElement = previewCol.querySelector("img");
      const originalFileName =
        previewCol.querySelector(".file-name").textContent;

      if (success && blob) {
        // Atualiza a imagem preview com a versão comprimida
        const reader = new FileReader();
        reader.onload = function (e) {
          imgElement.src = e.target.result;

          progressBar.style.width = "100%";
          progressBar.classList.remove(
            "progress-bar-animated",
            "progress-bar-striped",
          );
          progressBar.classList.add("bg-success");
          progressText.textContent = `Comprimido: ${formatFileSize(blob.size)}`;

          // Atualiza informações do arquivo
          const fileNameElement = previewCol.querySelector(".file-name");
          const finalFileName =
            originalFileName.replace(/\.[^/.]+$/, "") + "_compressed.jpg";
          fileNameElement.textContent = finalFileName;

          const fileSizeElement = previewCol.querySelector(".file-size");
          fileSizeElement.textContent = formatFileSize(blob.size);

          fileInfo.style.display = "block";

          // Enviar arquivo comprimido para a API
          enviarFotoParaAPI(blob, finalFileName, previewCol);
        };
        reader.readAsDataURL(blob);
      } else {
        // Falha na compressão - tentar enviar o arquivo original mesmo sendo grande
        progressBar.style.width = "100%";
        progressBar.classList.remove(
          "progress-bar-animated",
          "progress-bar-striped",
        );
        progressBar.classList.add("bg-warning");
        progressText.textContent = "Arquivo grande - enviando original";
        fileInfo.style.display = "block";

        // Enviar arquivo original mesmo sendo grande
        const file = blob; // Neste caso, blob é o arquivo original
        enviarFotoParaAPI(file, originalFileName, previewCol);
      }
    }

    function addPhotoPreview(
      imgSrc,
      fileName,
      fileSize,
      isCompressing = false,
    ) {
      const col = document.createElement("div");
      col.className = "col-md-3 col-sm-4 col-6 mb-3";

      const card = document.createElement("div");
      card.className = "card foto-preview-card";

      const img = document.createElement("img");
      img.src = imgSrc;
      img.className = "card-img-top";
      img.style.height = "150px";
      img.style.objectFit = "contain";
      img.style.backgroundColor = "#f8f9fa";

      const cardBody = document.createElement("div");
      cardBody.className = "card-body p-2";

      // Barra de progresso
      const progressContainer = document.createElement("div");
      progressContainer.className = "mb-2";

      const progressText = document.createElement("small");
      progressText.className = "progress-text text-muted d-block";
      progressText.textContent = isCompressing
        ? "Preparando para compressão..."
        : "Preparando upload...";

      const progress = document.createElement("div");
      progress.className = "progress";
      progress.style.height = "6px";

      const progressBar = document.createElement("div");
      progressBar.className =
        "progress-bar progress-bar-striped progress-bar-animated";
      progressBar.style.width = isCompressing ? "100%" : "0%";
      progressBar.setAttribute("role", "progressbar");

      if (isCompressing) {
        progressBar.classList.add("bg-warning");
      } else {
        progressBar.classList.add("bg-primary");
      }

      progress.appendChild(progressBar);
      progressContainer.appendChild(progressText);
      progressContainer.appendChild(progress);

      // Informações do arquivo
      const fileInfo = document.createElement("div");
      fileInfo.className = "file-info";
      fileInfo.style.display = "block";

      const fileNameElement = document.createElement("small");
      fileNameElement.className = "file-name text-muted d-block text-truncate";
      fileNameElement.textContent = fileName;
      fileNameElement.title = fileName;

      const fileSizeElement = document.createElement("small");
      fileSizeElement.className = "file-size text-muted d-block";
      fileSizeElement.textContent = formatFileSize(fileSize);

      fileInfo.appendChild(fileNameElement);
      fileInfo.appendChild(fileSizeElement);

      // Botão remover
      const removeButton = document.createElement("button");
      removeButton.type = "button";
      removeButton.className = "btn btn-danger btn-sm btn-remove";
      removeButton.innerHTML = '<i class="fas fa-times"></i>';
      removeButton.addEventListener("click", async () => {
        await removerFoto(col, removeButton);
      });

      cardBody.appendChild(progressContainer);
      cardBody.appendChild(fileInfo);

      card.appendChild(img);
      card.appendChild(cardBody);
      card.appendChild(removeButton);

      col.appendChild(card);
      fotosPreview.appendChild(col);

      return col;
    }
  }

  // Função para carregar fotos existentes da API
  async function carregarFotosExistentes() {
    try {
      if (!notaCodigo) return;
      
      const response = await api_get(`/fotos_exped/expedicao/${expedicaoId}?numero_nf=${notaCodigo}`);
      const previewContainer = $("#fotos-preview");
      
      if (response.success && response.data && Array.isArray(response.data)) {
        previewContainer.empty(); // Evitar duplicidade
        response.data.forEach((foto) => {
          if (foto.nome_arquivo && foto.imagem_base64) {
             window.fotosCache[foto.nome_arquivo] = foto.imagem_base64;
          }
          adicionarFotoExistente(foto);
        });
      }
    } catch (error) {
      console.error("Erro ao carregar fotos existentes:", error);
    }
  }

  // Função para adicionar foto existente à interface
  function adicionarFotoExistente(foto) {
    const previewContainer = document.getElementById("fotos-preview");
    if (!previewContainer) return;

    const col = document.createElement("div");
    col.className = "col-md-3 col-sm-4 col-6 mb-3";
    col.setAttribute("data-foto-codigo", foto.codigo || foto.id);

    const card = document.createElement("div");
    card.className = "card foto-preview-card h-100";

    const img = document.createElement("img");
    img.src = foto.imagem_base64;
    img.className = "card-img-top";
    img.style.height = "150px";
    img.style.objectFit = "contain";
    img.style.backgroundColor = "#f8f9fa";
    img.style.cursor = "pointer";

    const cardBody = document.createElement("div");
    cardBody.className = "card-body p-2";

    const fileInfo = document.createElement("div");
    fileInfo.className = "file-info";

    const fileNameElement = document.createElement("small");
    fileNameElement.className = "file-name text-muted d-block text-truncate";
    fileNameElement.textContent = foto.nome_original || foto.nome_arquivo;
    fileNameElement.title = foto.nome_original || foto.nome_arquivo;

    fileInfo.appendChild(fileNameElement);
    cardBody.appendChild(fileInfo);

    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.className = "btn btn-danger btn-sm btn-remove";
    removeButton.innerHTML = '<i class="fas fa-times"></i>';
    removeButton.addEventListener("click", () => removerFoto(col, removeButton));

    card.appendChild(img);
    card.appendChild(cardBody);
    card.appendChild(removeButton);
    col.appendChild(card);
    previewContainer.appendChild(col);
  }

  // Lógica para visualização de fotos em tamanho original
  $(document).on('click', '#fotos-preview img', function() {
    const src = $(this).attr('src');
    $('#imgFull').attr('src', src);
    $('#imgViewer').css('display', 'flex').hide().fadeIn(200);
    $('body').css('overflow', 'hidden'); // Previne o scroll da página ao visualizar
  });

  $('#closeViewer, .img-viewer-overlay').on('click', function(e) {
    // Se clicar no overlay ou no botão de fechar, encerra a visualização
    if (e.target !== this && e.target.id !== 'closeViewer') {
      return;
    }
    
    $('#imgViewer').fadeOut(200, function() {
      $(this).css('display', 'none');
      $('body').css('overflow', 'auto'); // Restaura o scroll da página
    });
  });

  // --- Funções de Histórico ---

  // Função para carregar o histórico da expedição
  async function carregarHistorico() {
    const expedicaoId = $("#id").val();
    const numeroNf = $("#numero_nf").val();
    
    //console.log("Tentando carregar histórico:", { expedicaoId, numeroNf });
    
    if (!expedicaoId || !numeroNf) {
      console.warn("Historico não carregado: ID ou Numero NF ausentes.");
      return;
    }

    try {
      //console.log(`Buscando histórico: /expedicao_hist/${expedicaoId}/${numeroNf}/`);
      // Requisição para a API conforme solicitado (com barra no final)
      const response = await api_get(`/expedicao_hist/${expedicaoId}/${numeroNf}/`);
      const timeline = $("#historico-timeline");
      timeline.empty();

      if (response && response.data && response.data.length > 0) {
        // Ordenar do mais recente para o mais antigo
        const historicoOrdenado = response.data.sort((a, b) => {
          const dataA = new Date(`${a.data_cadastro}T${a.hora_cadastro}`);
          const dataB = new Date(`${b.data_cadastro}T${b.hora_cadastro}`);
          return dataB - dataA; // Mais recentes primeiro
        });

        historicoOrdenado.forEach(item => {
          const usuarioInfo = item.usuario?.nome || item.usuario_id || "Sistema";
          const dataBr = item.data_cadastro ? item.data_cadastro.split('-').reverse().join('/') : "N/A";
          const horaCurta = item.hora_cadastro ? item.hora_cadastro.substring(0, 5) : "N/A";
          
          let historicoHTML = item.historico;
          
          // Verificar se é uma adição de foto para mostrar a miniatura
          if (item.historico.includes("Adicionou a foto:")) {
            const regex = /Adicionou a foto: (.*)/;
            const match = item.historico.match(regex);
            if (match && match[1]) {
              const nomeFoto = match[1].trim();
              const fotoBase64 = window.fotosCache[nomeFoto];
              
              if (fotoBase64) {
                historicoHTML = `
                  <div class="d-flex flex-column">
                    <span>${item.historico}</span>
                    <img src="${fotoBase64}" class="mt-2 img-thumbnail" style="max-width: 150px; cursor: pointer;" onclick="window.visualizarFotoTimeline('${fotoBase64}')">
                  </div>
                `;
              }
            }
          }
          
          timeline.append(`
            <div class="timeline-item">
              <div class="timeline-content">
                <div class="timeline-header">
                  <strong>Ação feita por:</strong> ${usuarioInfo} / ${dataBr} / ${horaCurta}
                </div>
                <div class="timeline-body">
                  <strong>Historico:</strong> ${historicoHTML}
                </div>
              </div>
            </div>
          `);
        });
      } else {
        timeline.append('<div class="text-center p-3 text-muted">Nenhum histórico registrado.</div>');
      }
    } catch (error) {
      console.error("Erro ao carregar histórico:", error);
      $("#historico-timeline").html('<div class="text-center p-3 text-danger">Erro ao carregar histórico.</div>');
    }
  }

  // Função para registrar uma nova ação no histórico (agora LOCALMENTE)
  async function registrarHistorico(texto) {
    const expedicaoId = $("#id").val();
    const numeroNf = $("#numero_nf").val();
    const usuarioId = $("#usuario_id_sessao").val();
    
    // Obter data e hora atuais
    const agora = new Date();
    const data = agora.toISOString().split('T')[0];
    const hora = agora.toTimeString().split(' ')[0];

    // Adicionar à lista de históricos pendentes para salvar depois
    window.p_historicos.push({
      expedicao_id: parseInt(expedicaoId),
      numero_nf: numeroNf,
      usuario_id: usuarioId,
      historico: texto,
      data_cadastro: data,
      hora_cadastro: hora
    });

    // Atualizar a interface EM TEMPO REAL para o usuário ver o histórico pendente
    const timeline = $("#historico-timeline");
    
    // Se for a primeira ação, limpar a mensagem de "carregando" ou "vazio"
    if (timeline.find('.text-muted').length > 0) timeline.empty();

    const dataBr = data.split('-').reverse().join('/');
    const horaCurta = hora.substring(0, 5);
    
    let historicoHTML = texto;
    if (texto.includes("Adicionou a foto:")) {
      const match = texto.match(/Adicionou a foto: (.*)/);
      if (match && match[1]) {
        const nomeFoto = match[1].trim();
        const fotoBase64 = window.fotosCache[nomeFoto];
        if (fotoBase64) {
          historicoHTML = `<div class="d-flex flex-column"><span>${texto}</span><img src="${fotoBase64}" class="mt-2 img-thumbnail" style="max-width: 150px; opacity: 0.7;"></div>`;
        }
      }
    }

    // Inserir no topo (pois a ordem agora é decrescente)
    timeline.prepend(`
      <div class="timeline-item border-warning" style="border-left: 3px solid #ffc107;">
        <div class="timeline-content" style="background-color: #fffcf0;">
          <div class="timeline-header">
            <strong>Pendente - Ação feita por:</strong> Você / ${dataBr} / ${horaCurta}
          </div>
          <div class="timeline-body">
            <strong>Historico:</strong> ${historicoHTML}
          </div>
        </div>
      </div>
    `);
  }

  // FUNÇÃO PARA SALVAR TUDO EM LOTE (BATCH SAVE)
  async function salvarAlteracoesEmLote() {
    const totalAcoes = window.p_historicos.length;

    if (totalAcoes === 0) {
      Swal.fire({ title: "Sem alterações", text: "Não há alterações pendentes para salvar.", icon: "info" });
      return;
    }

    // Gerar lista descritiva das ações para o modal
    const listaAcoesHTML = window.p_historicos.map(h => {
        // Limpar o <br> para exibição no alerta e simplificar o texto
        let textoAcao = h.historico.replace('<br>', ' - ');
        return `<li style="margin-bottom: 5px;">${textoAcao}</li>`;
    }).join('');

    const { isConfirmed } = await Swal.fire({
      title: "Confirmar Alterações?",
      html: `
        <div class="text-left">
            <p>Deseja salvar as <b>${totalAcoes}</b> ações realizadas?</p>
            <div style="max-height: 250px; overflow-y: auto; background: #f8f9fa; padding: 10px; border-radius: 5px; border: 1px solid #dee2e6;">
                <ul style="padding-left: 20px; margin-bottom: 0; font-size: 14px;">
                    ${listaAcoesHTML}
                </ul>
            </div>
        </div>
      `,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Sim, salvar tudo",
      cancelButtonText: "Continuar editando",
      width: '500px'
    });

    if (!isConfirmed) return;

    Swal.fire({
      title: "Salvando alterações...",
      html: "Por favor, aguarde enquanto processamos os dados.",
      allowOutsideClick: false,
      didOpen: () => { Swal.showLoading(); }
    });

    try {
      // 1. Salvar Volumes (Separações)
      for (const produtoId in window.p_volumes) {
        const volumeData = window.p_volumes[produtoId];
        
        // Verificar se já existe registro via API
        const check = await api_get(`/expedicao_volumes?expedicao_id=${volumeData.expedicao_id}&produto_id=${volumeData.produto_id}`);
        if (check && check.data && check.data.length > 0) {
          const idReg = check.data[0].id || check.data[0].codigo;
          await api_put('/expedicao_volumes/', idReg, JSON.stringify(volumeData));
        } else {
          await api_post('/expedicao_volumes/', JSON.stringify(volumeData));
        }
      }

      // 2. Adicionar Novas Fotos
      for (const foto of window.p_fotos_add) {
          await api_post("/fotos_exped/", JSON.stringify(foto));
      }

      // 3. Excluir Fotos Marcadas
      for (const delObj of window.p_fotos_del) {
          await api_delete(`/fotos_exped/${delObj.codigo}`);
      }

      // 4. Salvar Históricos
      for (const hist of window.p_historicos) {
          await api_post('/expedicao_hist/', JSON.stringify(hist));
      }

      await Swal.fire({ title: "Sucesso!", text: "Todas as alterações foram salvas com sucesso.", icon: "success" });
      
      // Limpar estados pendentes e recarregar
      window.p_volumes = {};
      window.p_fotos_add = [];
      window.p_fotos_del = [];
      window.p_historicos = [];
      
      window.location.reload();

    } catch (error) {
      console.error("Erro no salvamento em lote:", error);
      Swal.fire({ title: "Erro ao salvar", text: "Ocorreu um erro ao processar uma ou mais ações. Algumas alterações podem não ter sido salvas.", icon: "error" });
    }
  }

  // Vincular evento ao botão de salvar em lote
  $(document).on("click", "#btn-salvar-batch", function() {
      salvarAlteracoesEmLote();
  });

  // Função auxiliar para formatar data e hora para exibição
  function formatarDataHora(data, hora) {
    if (!data) return "N/A";
    const [ano, mes, dia] = data.split('-');
    const horaFormatada = hora ? hora.substring(0, 5) : ""; // HH:MM
    return `${dia}/${mes}/${ano} ${horaFormatada}`;
  }

  // Função global para visualizar foto da timeline no visualizador existente
  window.visualizarFotoTimeline = function(src) {
    $('#imgFull').attr('src', src);
    $('#imgViewer').css('display', 'flex').hide().fadeIn(200);
    $('body').css('overflow', 'hidden');
  };
});
