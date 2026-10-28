import { api_get_id } from "../../helpers/api/get_id.js";
import { api_get } from "../../helpers/api/get.js";

$(function () {
  const expedicaoId = $("#id").val();
  
  // Primeiro, buscar a expedição e suas notas
  api_get_id("/expedicao/", expedicaoId)
    .then(async (response) => {
      // Buscar lista de espera da expedição para calcular quantidades pendentes de liberação
      let waitList = [];
      let volumesList = [];
      try {
        const [waitResp, volumesResp] = await Promise.all([
          api_get(`/expedicao_separacao/wait-list?expedicao_id=${expedicaoId}`),
          api_get(`/expedicao_volumes?expedicao_id=${expedicaoId}`)
        ]);
        waitList = Array.isArray(waitResp) ? waitResp : [];
        volumesList = (volumesResp && Array.isArray(volumesResp.data)) ? volumesResp.data : [];
      } catch (e) {
        console.error("Erro ao buscar dados complementares:", e);
      }

      // Para cada nota, buscar a contagem de fotos e quantidades em espera/separadas
      const notasComInfo = await Promise.all(
        (response.notas || []).map(async (nota) => {
          // Calcular quantidade em espera para ESTA nota
          const quantidadeEmEspera = waitList
            .filter(item => String(item.numero_nf) === String(nota.codigo))
            .reduce((sum, item) => sum + parseFloat(item.quantidade_separar), 0);

          // Calcular quantidade JÁ SEPARADA (liberada) para ESTA nota
          // Filtramos os volumes da expedição que correspondem aos produtos desta nota
          let listaProdutosNota = [];
          if (Array.isArray(nota.produtos)) {
            listaProdutosNota = nota.produtos;
          } else if (nota.produtos) {
            listaProdutosNota = [nota.produtos];
          }
          
          const quantidadeSeparada = volumesList
            .filter(vol => listaProdutosNota.some(p => {
              const pid = p.produto_id || p.PRODUTO || p.codigo;
              return String(pid) === String(vol.produto_id);
            }))
            .reduce((sum, vol) => sum + parseFloat(vol.quantidade_separada), 0);

          try {
            // Buscar fotos da nota - filtrando por numero_nf E expedicao_id
            const fotosResponse = await api_get(`/fotos_exped?numero_nf=${nota.codigo}&expedicao_id=${expedicaoId}`);
            
            // Filtrar para garantir que fotos desta nota específica (expedição ou separação) sejam contadas
            let quantidadeFotos = 0;
            if (fotosResponse && fotosResponse.data && Array.isArray(fotosResponse.data)) {
              const fotosDaNota = fotosResponse.data.filter(foto => 
                String(foto.numero_nf) === String(nota.codigo) && (String(foto.expedicao_id) === String(expedicaoId) || foto.origem === 'separacao' || !foto.expedicao_id)
              );
              quantidadeFotos = fotosDaNota.length;
            }
            
            return {
              ...nota,
              quantidade_fotos: quantidadeFotos,
              quantidade_em_espera: quantidadeEmEspera,
              quantidade_separada: quantidadeSeparada
            };
          } catch (error) {
            console.error(`Erro ao buscar fotos da nota ${nota.codigo}:`, error);
            return {
              ...nota,
              quantidade_fotos: 0,
              quantidade_em_espera: quantidadeEmEspera,
              quantidade_separada: quantidadeSeparada
            };
          }
        })
      );
      
      carregarNotasFiscais(notasComInfo);
    })
    .catch((error) => {
      console.error("Erro ao carregar expedição:", error);
    });

  function carregarNotasFiscais(notas) {
    const container = $("#notas-container");
    container.empty();
    if (notas.length === 0) {
      container.html(
        '<div class="alert alert-info text-center">Nenhuma nota fiscal encontrada</div>',
      );
      return;
    }
    notas.forEach((nota, index) => {
      const card = criarCardNota(nota, index === 0);
      container.append(card);
    });

    // Adicionar evento de clique aos cards após serem criados
    adicionarEventoCliqueCards();
  }

  function criarCardNota(nota, isFirst = false) {
    // Função para formatar número da nota
    function formatarNumeroNF(numero) {
      if (!numero) return "N/A";
      return parseInt(numero).toString();
    }

    // Função para formatar quantidade de produtos
    function formatarQuantidade(quantidade) {
      if (!quantidade) return "0";
      const num = parseFloat(quantidade);
      if (Number.isInteger(num)) {
        return num.toString();
      }
      return num.toFixed(2).replace(".", ",");
    }

    // Função para traduzir situação da nota
    function traduzirSituacao(situacao) {
      if (!situacao) return "";

      const situacoes = {
        N: "Normal",
        T: "Em Digitação",
        R: "Regular",
        P: "Processando",
        A: "Autorizada",
        D: "Denegada",
        C: "Cancelada",
      };

      return situacoes[situacao] || situacao;
    }

    // Função para determinar a classe CSS do badge de situação
    function getSituacaoClass(situacao) {
      const classes = {
        N: "success",
        T: "warning",
        R: "info",
        P: "primary",
        A: "success",
        D: "danger",
        C: "danger",
      };
      return classes[situacao] || "secondary";
    }

    // Função para traduzir o tipo de frete
    function traduzirFrete(tipo) {
      if (!tipo) return "Não informado";
      const tipos = {
        S: "Sem frete",
        F: "Por conta do Destinatário (F.O.B.)",
        C: "Por conta do Emitente (C.I.F.)",
        T: "Por conta de Terceiros",
        R: "Pelo Próprio Remetente",
        D: "Pelo Próprio Destinatário",
      };
      return tipos[tipo.trim()] || tipo;
    }

    // Formatar data
    const dataEmissao = nota.data_emissao
      ? new Date(nota.data_emissao).toLocaleDateString("pt-BR", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
        })
      : "N/A";

    // Formatar valor total
    const totalNF = nota.total_nf
      ? parseFloat(nota.total_nf).toLocaleString("pt-BR", {
          style: "currency",
          currency: "BRL",
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })
      : "R$ 0,00";

    // Formatar código e nome do cliente
    let clienteInfo = "N/A";
    if (nota.cliente) {
      const codigo = nota.cliente.codigo || "";
      const nome = nota.cliente.nome || "";
      clienteInfo = `${codigo} - ${nome}`;
    } else if (nota.codigo_cli_for) {
      clienteInfo = `Código: ${nota.codigo_cli_for}`;
    }

    // Processar observações
    const observacoes = (nota.observacoes || "Nenhuma observação")
      .replace(/\n/g, "<br>")
      .replace(/(Observação\s*\d+[:]?)/gi, "<strong>$1</strong>")
      .replace(/(MOTORISTA:)/gi, '<strong class="text-primary">$1</strong>');

    // Processar quantidade de produtos
    let quantidadeProdutos = "0";
    if (Array.isArray(nota.produtos)) {
      const total = nota.produtos.reduce((sum, p) => sum + parseFloat(p.quantidade || p.QTDE || 0), 0);
      quantidadeProdutos = formatarQuantidade(total);
    } else if (nota.produtos && typeof nota.produtos === "object") {
      quantidadeProdutos = formatarQuantidade(
        nota.produtos.quantidade || nota.produtos.QTDE || 0,
      );
    }

    const numeroNF = formatarNumeroNF(nota.numero_nf);

    // Situação da nota por extenso
    const situacaoTexto = traduzirSituacao(nota.situacao_nfe);
    const situacaoClass = getSituacaoClass(nota.situacao_nfe);

    // Contagem de fotos
    const quantidadeFotos = nota.quantidade_fotos || 0;
    const fotosBadge = quantidadeFotos > 0 
      ? `<span class="badge badge-info ml-2"><i class="fas fa-camera mr-1"></i>${quantidadeFotos}</span>`
      : '<span class="badge badge-secondary ml-2"><i class="fas fa-camera mr-1"></i>0</span>';

    // Quantidade em espera
    const quantidadeEmEspera = nota.quantidade_em_espera || 0;
    const esperaBadge = quantidadeEmEspera > 0
      ? `<span class="badge badge-warning ml-2"><i class="fas fa-clock mr-1"></i>Aguardando Separação: ${formatarQuantidade(quantidadeEmEspera)}</span>`
      : '';

    const collapsedClass = isFirst ? "" : "collapsed-card";
    const iconClass = isFirst ? "fa-minus" : "fa-plus";

    return `
        <div class="card card-outline card-primary mb-3 card-nota ${collapsedClass}" 
             data-nota-codigo="${nota.codigo}" 
             data-nota-id="${nota.id || ""}" 
             style="cursor: pointer;">
            <div class="card-header">
                <h3 class="card-title">
                    <i class="fas fa-file-invoice mr-1"></i>
                    Nota Fiscal: ${numeroNF}
                    ${fotosBadge}
                    ${esperaBadge}
                </h3>
                <div class="card-tools">
                    <span class="badge badge-${situacaoClass} mr-2">${situacaoTexto}</span>
                    <button type="button" class="btn btn-tool" data-card-widget="collapse">
                        <i class="fas ${iconClass}"></i>
                    </button>
                </div>
            </div>
            <div class="card-body">
                <!-- Linha com Cliente e Data -->
                <div class="row">
                    <div class="col-md-8">
                        <p class="mb-1">
                            <strong><i class="fas fa-user mr-1"></i>Cliente/Fornecedor:</strong>
                        </p>
                        <p class="text-muted">${clienteInfo}</p>
                    </div>
                    <div class="col-md-4">
                        <p class="mb-1">
                            <strong><i class="fas fa-calendar mr-1"></i>Data Emissão:</strong>
                        </p>
                        <p class="text-muted">${dataEmissao}</p>
                    </div>
                </div>

                <!-- Linha com Transportadora e Frete -->
                <div class="row mt-2">
                    <div class="col-md-8">
                        <p class="mb-1">
                            <strong><i class="fas fa-truck mr-1"></i>Transportadora:</strong>
                        </p>
                        <p class="text-muted">${nota.transportadora ? (nota.transportadora.codigo + ' - ' + (nota.transportadora.nome_fantasia || nota.transportadora.nome || '')) : (nota.transportador_id || 'Não informada')}</p>
                    </div>
                    <div class="col-md-4">
                        <p class="mb-1">
                            <strong><i class="fas fa-shipping-fast mr-1"></i>Tipo de Frete:</strong>
                        </p>
                        <p class="text-muted">${traduzirFrete(nota.frete)}</p>
                    </div>
                </div>

                <!-- Observações -->
                <div class="row mt-3">
                    <div class="col-12">
                        <p class="mb-1">
                            <strong><i class="fas fa-comment mr-1"></i>Observações:</strong>
                        </p>
                        <p class="text-muted" style="white-space: pre-wrap;">${observacoes}</p>
                    </div>
                </div>
                <hr class="my-3">

                <!-- Quantidade de Produtos -->
                <div class="row">
                    <div class="col-md-6">
                        <p class="mb-0">
                            <strong><i class="fas fa-box mr-1"></i>Quantidade de Produtos:</strong>
                            <span class="text-muted ml-2">${quantidadeProdutos} itens</span>
                        </p>
                    </div>
                    <div class="col-md-6">
                        <p class="mb-0">
                            <strong><i class="fas fa-check-double mr-1"></i>Qtd. Prod. Separados:</strong>
                            <span class="text-success font-weight-bold ml-2">${formatarQuantidade(nota.quantidade_separada || 0)} itens</span>
                        </p>
                    </div>
                </div>
                
                <!-- Fotos da Nota -->
                <div class="row mt-2">
                    <div class="col-md-6">
                        <p class="mb-0">
                            <strong><i class="fas fa-camera mr-1"></i>Fotos:</strong>
                            <span class="text-muted ml-2">
                                <i class="fas fa-images mr-1"></i>${quantidadeFotos} foto(s)
                            </span>
                        </p>
                    </div>
                    <div class="col-md-6">
                        <p class="mb-0">
                            <strong><i class="fas fa-clock mr-1"></i>Separação em Espera:</strong>
                            <span class="${quantidadeEmEspera > 0 ? 'text-warning font-weight-bold' : 'text-muted'} ml-2">
                                <i class="fas fa-hourglass-half mr-1"></i>${formatarQuantidade(quantidadeEmEspera)} itens
                            </span>
                        </p>
                    </div>
                </div>
            </div>
        </div>
    `;
  }

  function adicionarEventoCliqueCards() {
    $(".card-nota").on("click", async function (e) {
      // Evitar redirecionamento se clicar nos botões de collapse
      if (
        $(e.target).closest(".card-tools").length === 0 &&
        $(e.target).closest(".btn-tool").length === 0
      ) {
        const expedicaoId = $("#id").val();
        const notaCodigo = $(this).data("nota-codigo");

        if (expedicaoId && notaCodigo) {
          try {
            // Redirecionar para a página de detalhes com os dados
            // Usando base_url que já vem do template e contém a subpasta
            window.location.href = base_url + `/general/expedition/details/${expedicaoId}/${notaCodigo}/`;
          } catch (error) {
            console.error("Erro ao buscar dados da nota:", error);
            // Fallback: redirecionar mesmo sem os dados
            window.location.href = base_url + `/general/expedition/details/${expedicaoId}/${notaCodigo}/`;
          }
        }
      }
    });
  }
});