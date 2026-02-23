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

  // Extrair o código da nota da URL
  const pathParts = window.location.pathname.split("/");
  const notaCodigo = pathParts[pathParts.length - 2]; // Pega o núltimo segmento da URL OBS: SE FOR LOCAL MUDAR PARA 2

  // Inicializar upload de fotos
  setupFotosUpload();

  // Carregar quantidades já separadas
  carregarQuantidadesSeparadas(expedicaoId);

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

      // Buscar produtos da nota
      return Promise.all([
        buscarProdutosNota(notaCodigo),
        Promise.resolve(notaResponse),
      ]);
    })
    .then(([produtos, dadosNota]) => {
      // Preencher produtos na interface
      preencherProdutos(produtos);
    })
    .catch((error) => {
      console.error("Erro ao carregar dados:", error);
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
      const response = await api_get_id(`/prod_notas/chave_mvto/${codigoNota}`);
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

          console.log("Volumes carregados:", window.volumesSeparados);
        } else {
          window.volumesSeparados = {};
        }
      })
      .catch((error) => {
        console.error("Erro ao carregar quantidades separadas:", error);
        window.volumesSeparados = {};
      });
  }

  // Função para salvar/atualizar volume
  function salvarVolume() {
    var quantidadeSepararAdicional = parseInt($("#quantidadeSeparar").val()); // QUANTIDADE ADICIONAL
    var index = $("#produtoIndex").val();
    var maxQuantidade = parseInt($("#quantidadeMaxima").val()); // Total do produto
    var produtoId = $("#produtoId").val();
    var expedicaoId = $("#expedicaoId").val();
    var produtoCodigo = $("#produtoCodigo").val();
    var quantidadeJaSeparada = parseInt($("#quantidadeJaSeparada").val()) || 0;

    if (isNaN(quantidadeSepararAdicional) || quantidadeSepararAdicional < 0) {
      Swal.fire({
        title: "Atenção!",
        text: "Por favor, informe uma quantidade válida.",
        icon: "warning",
        confirmButtonColor: "#3085d6",
      });
      return;
    }

    // Calcular a quantidade total que será separada (já separada + adicional)
    var quantidadeSeparadaTotal =
      quantidadeJaSeparada + quantidadeSepararAdicional;

    // Verificar se a quantidade total não excede o máximo
    if (quantidadeSeparadaTotal > maxQuantidade) {
      Swal.fire({
        title: "Atenção!",
        text: "A quantidade total não pode ser maior que " + maxQuantidade,
        icon: "warning",
        confirmButtonColor: "#3085d6",
      });
      return;
    }

    // Verificar se a quantidade adicional é válida
    var quantidadeDisponivel = maxQuantidade - quantidadeJaSeparada;
    if (quantidadeSepararAdicional > quantidadeDisponivel) {
      Swal.fire({
        title: "Atenção!",
        text:
          "A quantidade adicional não pode ser maior que " +
          quantidadeDisponivel,
        icon: "warning",
        confirmButtonColor: "#3085d6",
      });
      return;
    }

    var volumeData = {
      expedicao_id: parseInt(expedicaoId),
      produto_id: produtoId,
      quantidade_separada: quantidadeSeparadaTotal,
      volume: 0,
    };

    // Mostrar loading
    Swal.fire({
      title: "Processando...",
      text: "Salvando separação do produto",
      allowOutsideClick: false,
      didOpen: () => {
        Swal.showLoading();
      },
    });

    // Primeiro verificar se já existe um registro
    api_get(`/expedicao_volumes?expedicao_id=${expedicaoId}&produto_id=${produtoId}`,).then((response) => {

        if (response && response.data && response.data.length > 0) {
          
          var volumeCodigo = response.data[0].id || response.data[0].codigo;
          var body = JSON.stringify(volumeData);

          return api_put('/expedicao_volumes/', volumeCodigo, body).then((updateResponse) => {
            // Atualizar o objeto de volumes
            if (!window.volumesSeparados) window.volumesSeparados = {};
            window.volumesSeparados[produtoId] = quantidadeSeparadaTotal;

            // Atualizar a interface com as novas quantidades
            atualizarQuantidadesProduto(produtoCodigo, quantidadeSeparadaTotal);

            Swal.fire({
              title: "Sucesso!",
              text: `Quantidade separada atualizada com sucesso. Foram adicionadas ${quantidadeSepararAdicional} unidades.`,
              icon: "success",
              confirmButtonColor: "#3085d6",
            });

            $("#modalQuantidade").modal("hide");
          });
        } else {
          // Não existe - criar novo (POST)
          return api_post("/expedicao_volumes/", JSON.stringify(volumeData),).then((createResponse) => {
            // Atualizar o objeto de volumes
            if (!window.volumesSeparados) window.volumesSeparados = {};
            window.volumesSeparados[produtoId] = quantidadeSeparadaTotal;

            // Atualizar a interface com as novas quantidades
            atualizarQuantidadesProduto(produtoCodigo, quantidadeSeparadaTotal);

            Swal.fire({
              title: "Sucesso!",
              text: `Quantidade separada registrada com sucesso. Foram separadas ${quantidadeSeparadaTotal} unidades.`,
              icon: "success",
              confirmButtonColor: "#3085d6",
            });

            $("#modalQuantidade").modal("hide");
          });
        }
      })
      .catch((error) => {
        console.error("Erro ao verificar volume existente:", error);

        // Se der erro na verificação, tenta criar diretamente
        api_post("/expedicao_volumes/", JSON.stringify(volumeData))
          .then((createResponse) => {
            window.volumesSeparados = window.volumesSeparados || {};
            window.volumesSeparados[produtoId] = quantidadeSeparadaTotal;

            // Atualizar a interface com as novas quantidades
            atualizarQuantidadesProduto(produtoCodigo, quantidadeSeparadaTotal);

            Swal.fire({
              title: "Sucesso!",
              text: `Quantidade separada registrada com sucesso. Foram separadas ${quantidadeSeparadaTotal} unidades.`,
              icon: "success",
              confirmButtonColor: "#3085d6",
            });

            $("#modalQuantidade").modal("hide");
          })
          .catch((postError) => {
            console.error("Erro na criação:", postError);
            Swal.fire({
              title: "Erro!",
              text:
                "Erro ao registrar quantidade separada: " +
                (postError.message || "Erro desconhecido"),
              icon: "error",
              confirmButtonColor: "#d33",
            });
          });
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

  // Função para enviar foto para a API fotos_exped
  async function enviarFotoParaAPI(blob, fileName, previewCol) {
    try {
      const progressText = previewCol.querySelector(".progress-text");
      const progressBar = previewCol.querySelector(".progress-bar");

      // Atualizar status para "Convertendo imagem..."
      progressText.textContent = "Convertendo imagem...";
      progressBar.classList.remove("bg-warning", "bg-success");
      progressBar.classList.add(
        "bg-info",
        "progress-bar-striped",
        "progress-bar-animated",
      );
      progressBar.style.width = "30%";

      // Verificar se o nome original tem caracteres especiais
      let nomeArquivoFinal = fileName;
      if (temCaracteresEspeciais(fileName)) {
        // Se tiver caracteres especiais, gerar nome único seguro
        nomeArquivoFinal = gerarNomeUnicoSeguro(fileName);
      }

      // Converter blob para base64
      const base64String = await blobToBase64(blob);

      progressText.textContent = "Preparando dados...";
      progressBar.style.width = "60%";

      // Preparar dados para a API fotos_exped
      const fotoData = {
        expedicao_id: expedicaoId,
        numero_nf: codigoNotaFiscal,
        nome_arquivo: nomeArquivoFinal,
        imagem_base64: base64String,
        tipo_imagem: blob.type || "image/jpeg",
        tamanho_arquivo: blob.size,
        nome_original: fileName,
      };

      // Converter para JSON
      const jsonData = JSON.stringify(fotoData);

      progressText.textContent = "Enviando para servidor...";
      progressBar.style.width = "80%";

      // Enviar para a API fotos_exped como JSON
      const fotoResponse = await api_post("/fotos_exped/", jsonData);

      if (!fotoResponse.success) {
        throw new Error(
          fotoResponse.message || "Erro ao salvar no banco de dados",
        );
      }

      // Sucesso
      progressBar.style.width = "100%";
      progressBar.classList.remove(
        "progress-bar-animated",
        "progress-bar-striped",
        "bg-info",
      );
      progressBar.classList.add("bg-success");
      progressText.textContent = "Enviado com sucesso!";

      // Atualizar o nome exibido no preview se foi alterado
      if (fileName !== nomeArquivoFinal) {
        const fileNameElement = previewCol.querySelector(".file-name");
        fileNameElement.textContent = nomeArquivoFinal;
        fileNameElement.title = `Original: ${fileName}`;
      }

      // Armazenar o código da foto no elemento para uso futuro
      if (fotoResponse.data && fotoResponse.data.codigo) {
        previewCol.setAttribute("data-foto-codigo", fotoResponse.data.codigo);
      }
    } catch (error) {
      console.error("Erro ao enviar foto:", error);

      const progressText = previewCol.querySelector(".progress-text");
      const progressBar = previewCol.querySelector(".progress-bar");

      progressBar.style.width = "100%";
      progressBar.classList.remove(
        "progress-bar-animated",
        "progress-bar-striped",
        "bg-info",
        "bg-success",
      );
      progressBar.classList.add("bg-danger");
      progressText.textContent = "Erro no envio: " + error.message;

      // Adicionar botão para tentar novamente
      const retryButton = document.createElement("button");
      retryButton.type = "button";
      retryButton.className = "btn btn-warning btn-sm mt-2";
      retryButton.textContent = "Tentar Novamente";
      retryButton.addEventListener("click", () => {
        // Reenviar a foto
        enviarFotoParaAPI(blob, fileName, previewCol);
      });

      const cardBody = previewCol.querySelector(".card-body");
      cardBody.appendChild(retryButton);
    }
  }

  // Função para remover foto via API DELETE
  async function removerFoto(col, removeButton) {
    const fotoCodigo = col.getAttribute("data-foto-codigo");

    // Se não tem código (ainda não foi salva no banco), apenas remove do preview
    if (!fotoCodigo) {
      col.remove();
      return;
    }

    // Desabilita o botão durante a exclusão
    removeButton.disabled = true;
    removeButton.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';

    try {
      // Confirmação antes de excluir com SweetAlert2
      const result = await Swal.fire({
        title: "Remover foto?",
        text: "Esta ação não pode ser desfeita!",
        icon: "warning",
        showCancelButton: true,
        confirmButtonColor: "#d33",
        cancelButtonColor: "#3085d6",
        confirmButtonText: "Sim, remover!",
        cancelButtonText: "Cancelar",
        reverseButtons: true,
      });

      if (!result.isConfirmed) {
        removeButton.disabled = false;
        removeButton.innerHTML = '<i class="fas fa-times"></i>';
        return;
      }

      // Fazer requisição DELETE para a API
      const response = await api_delete(`/fotos_exped/${fotoCodigo}`);

      if (response && response.message) {
        // Remove o elemento do DOM
        col.remove();

        // Mostrar mensagem de sucesso
        await Swal.fire({
          title: "Removido!",
          text: "A foto foi removida com sucesso.",
          icon: "success",
          confirmButtonColor: "#3085d6",
          confirmButtonText: "OK",
        });
      } else {
        throw new Error("Resposta inválida da API");
      }
    } catch (error) {
      console.error("Erro ao remover foto:", error);

      // Reabilita o botão
      removeButton.disabled = false;
      removeButton.innerHTML = '<i class="fas fa-times"></i>';

      // Mostrar mensagem de erro com SweetAlert2
      await Swal.fire({
        title: "Erro!",
        text: "Erro ao remover foto: " + error.message,
        icon: "error",
        confirmButtonColor: "#d33",
        confirmButtonText: "OK",
      });

      // Se for erro de rede ou servidor, perguntar se quer remover apenas localmente
      const resultLocal = await Swal.fire({
        title: "Erro no servidor",
        text: "Erro ao remover do servidor. Deseja remover apenas localmente?",
        icon: "question",
        showCancelButton: true,
        confirmButtonColor: "#3085d6",
        cancelButtonColor: "#d33",
        confirmButtonText: "Sim, remover local",
        cancelButtonText: "Manter foto",
      });

      if (resultLocal.isConfirmed) {
        col.remove();
        await Swal.fire({
          title: "Removido localmente",
          text: "A foto foi removida apenas localmente.",
          icon: "info",
          confirmButtonColor: "#3085d6",
          confirmButtonText: "OK",
        });
      }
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

  // Carregar fotos existentes
  carregarFotosExistentes();
});
