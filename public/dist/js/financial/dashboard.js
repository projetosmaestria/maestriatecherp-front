import { api_get } from "../helpers/api/get.js";

function GetEmpresa() {
  api_get("/empresa/", { situacao: "A" }).then((response) => {
    const filialSelect = document.getElementById("filial");

    if (filialSelect) {
      filialSelect._defaultHTML = '<option value="">Todas as filiais</option>';
      filialSelect.innerHTML = filialSelect._defaultHTML;

      const empresasOrdenadas = response.data.sort(
        (a, b) => a.codigo - b.codigo
      );

      empresasOrdenadas.forEach((empresa) => {
        const option = document.createElement("option");
        option.value = empresa.codigo;
        option.textContent = empresa.nome_reduz || empresa.razao_social;
        filialSelect.appendChild(option);
      });
    }
  });
}

function GetProjeto() {
  api_get("/projeto/", { ativo: "S" }).then((response) => {
    const projetoSelect = document.getElementById("projeto");

    if (projetoSelect) {
      projetoSelect._defaultHTML =
        '<option value="">Todos os Projetos</option>';
      projetoSelect.innerHTML = projetoSelect._defaultHTML;

      const projetoOrdenados = response.data.sort(
        (a, b) => a.id_projeto - b.id_projeto
      );

      projetoOrdenados.forEach((projeto) => {
        const option = document.createElement("option");
        option.value = projeto.id_projeto;
        option.textContent = projeto.descricao;
        projetoSelect.appendChild(option);
      });
    }
  });
}

function formatarValor(valor) {
  const numero = parseFloat(valor) || 0;

  return numero.toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function loadContasReceber(
  filial = "",
  dataDe = "",
  dataAte = "",
  projeto = ""
) {
  $("#contasReceberTable tbody").html(`
        <tr>
            <td colspan="4" class="text-center">
                <div class="spinner-border text-primary" role="status">
                    <span class="sr-only">Carregando...</span>
                </div>
            </td>
        </tr>
    `);

  const params = {
    data_pgto: "0000-00-00",
    valor_pago: 0,
    limit: -1,
    caucao: "0000-00-00",
    cartorio: "0000-00-00",
    agrup_destino: 0,
  };

  if (filial) params.filial = filial;
  if (projeto) params.projeto = projeto;

  // Validar e formatar datas
  if (dataDe) {
    const dataDeObj = new Date(dataDe);
    if (!isNaN(dataDeObj.getTime())) {
      params.data_inicial = dataDeObj.toISOString().split("T")[0];
    }
  }

  if (dataAte) {
    const dataAteObj = new Date(dataAte);
    if (!isNaN(dataAteObj.getTime())) {
      params.data_final = dataAteObj.toISOString().split("T")[0];
    }
  }

  api_get("/contas_receber/", params)
    .then((response) => {
      console.log(response);
      const tbody = $("#contasReceberTable tbody");
      const footerTotal = $(".table-footer .valor-receber");

      tbody.empty();

      let total = 0;

      if (response.data && response.data.length > 0) {
        // Ordenar por vencimento (do mais recente para o mais antigo)
        const contasOrdenadas = response.data.sort((a, b) => {
          const dateA = a.vencimento ? new Date(a.vencimento) : new Date(0);
          const dateB = b.vencimento ? new Date(b.vencimento) : new Date(0);
          return dateA - dateB;
        });

        contasOrdenadas.forEach((conta) => {
          const vencimento = conta.vencimento
            ? moment(conta.vencimento).format("DD/MM/YYYY")
            : "--/--/----";

          const valor = parseFloat(conta.valor || 0);
          total += valor;

          tbody.append(`
                    <tr>
                        <td>${
                          conta.descricao || conta.documento || "Sem descrição"
                        }</td>
                        <td>${conta.cliente.nome || "--"}</td>
                        <td class="text-end">${vencimento}</td>
                        <td class="text-end valor-receber">R$ ${formatarValor(
                          valor
                        )}</td>
                    </tr>
                `);
        });

        footerTotal.text(`R$ ${formatarValor(total)}`);
      } else {
        tbody.html(`
                <tr>
                    <td colspan="4" class="text-center">Nenhuma conta a receber encontrada</td>
                </tr>
            `);
        $(".table-footer .valor-receber").text("R$ 0,00");
      }
    })
    .catch((error) => {
      console.error("Erro ao carregar contas a receber:", error);
      $("#contasReceberTable tbody").html(`
            <tr>
                <td colspan="4" class="text-center text-danger">Erro ao carregar dados</td>
            </tr>
        `);
    });
}

function loadContasPagar(filial = "", dataDe = "", dataAte = "", projeto = "") {
  $("#contasPagarTable tbody").html(`
        <tr>
            <td colspan="4" class="text-center">
                <div class="spinner-border text-primary" role="status">
                    <span class="sr-only">Carregando...</span>
                </div>
            </td>
        </tr>
    `);

  const params = {
    data_pgto: "0000-00-00,1899-12-30", 
    valor_pago: 0,
    limit: -1,
    agrup_destino: 0,
  };

  if (filial) params.filial = filial;
  if (projeto) params.projeto = projeto;

  // Validar e formatar datas
  if (dataDe) {
    const dataDeObj = new Date(dataDe);
    if (!isNaN(dataDeObj.getTime())) {
      params.data_inicial = dataDeObj.toISOString().split("T")[0];
    }
  }

  if (dataAte) {
    const dataAteObj = new Date(dataAte);
    if (!isNaN(dataAteObj.getTime())) {
      params.data_final = dataAteObj.toISOString().split("T")[0];
    }
  }

  api_get("/contas_pagar/", params)
    .then((response) => {
      const tbody = $("#contasPagarTable tbody");
      const footerTotal = $(".table-footer .valor-pagar");

      tbody.empty();

      let total = 0;

      if (response.data && response.data.length > 0) {
        // Ordenar por vencimento (do mais recente para o mais antigo)
        const contasOrdenadas = response.data.sort((a, b) => {
          const dateA = a.vencimento ? new Date(a.vencimento) : new Date(0);
          const dateB = b.vencimento ? new Date(b.vencimento) : new Date(0);
          return dateA - dateB;
        });

        contasOrdenadas.forEach((conta) => {
          const vencimento = conta.vencimento
            ? moment(conta.vencimento).format("DD/MM/YYYY")
            : "--/--/----";

          const valor = parseFloat(conta.valor || 0);
          total += valor;

          tbody.append(`
                    <tr>
                        <td>${
                          conta.descricao || conta.documento || "Sem descrição"
                        }</td>
                        <td>${conta.fornecedor?.razao_social || "--"}</td>
                        <td class="text-end">${vencimento}</td>
                        <td class="text-end valor-pagar">R$ ${formatarValor(
                          valor
                        )}</td>
                    </tr>
                `);
        });

        footerTotal.text(`R$ ${formatarValor(total)}`);
      } else {
        tbody.html(`
                <tr>
                    <td colspan="4" class="text-center">Nenhuma conta a pagar encontrada</td>
                </tr>
            `);
        footerTotal.text("R$ 0,00");
      }
    })
    .catch((error) => {
      console.error("Erro ao carregar contas a pagar:", error);
      $("#contasPagarTable tbody").html(`
            <tr>
                <td colspan="4" class="text-center text-danger">Erro ao carregar dados</td>
            </tr>
        `);
    });
}

function loadContasBancarias(filial = "", dataDe = "", dataAte = "", projeto = "") {
  // Verificar se há projeto selecionado
  const projetoSelecionado = projeto && projeto !== "";

  // Adicionar ou remover mensagem de aviso
  const contasBancariasCard = document.querySelector(
    '.card-header span[class="flex-grow-1"]'
  );
  if (contasBancariasCard) {
    if (projetoSelecionado) {
      // Adiciona ícone de alerta e mensagem
      if (!contasBancariasCard.querySelector(".projeto-warning")) {
        const warningSpan = document.createElement("span");
        warningSpan.className = "projeto-warning text-warning ms-2 pl-2";
        warningSpan.innerHTML =
          '<i class="fas fa-exclamation-triangle"></i> O Filtro de projetos não é aplicado para estas informações';
        contasBancariasCard.appendChild(warningSpan);
      }
    } else {
      // Remove a mensagem se existir
      const warningElement =
        contasBancariasCard.querySelector(".projeto-warning");
      if (warningElement) {
        warningElement.remove();
      }
    }
  }

  // Carregar dados normais
  loadContasNormais(filial, dataDe, dataAte);

  // Carregar dados conciliados
  loadContasConciliadas(filial, dataDe, dataAte);
}

function loadContasNormais(filial = "", dataDe = "", dataAte = "") {
  $("#contasMvtoTable tbody").html(`
        <tr>
            <td colspan="6" class="text-center">
                <div class="spinner-border text-primary" role="status">
                    <span class="sr-only">Carregando...</span>
                </div>
            </td>
        </tr>
    `);

  const params = {
    tipo_conta__ne: "C",
    ativa: "S",
    tipo_consulta: "normal",
  };

  if (filial) params.filial = filial;

  if (dataDe) {
    const dataDeObj = new Date(dataDe);
    if (!isNaN(dataDeObj.getTime())) {
      params.data_inicial = dataDeObj.toISOString().split("T")[0];
    }
  }

  if (dataAte) {
    const dataAteObj = new Date(dataAte);
    if (!isNaN(dataAteObj.getTime())) {
      params.data_final = dataAteObj.toISOString().split("T")[0];
    }
  }

  api_get("/contas_movimento/", params)
    .then((response) => {
      const tbody = $("#contasMvtoTable tbody");
      const footerTotal = $("#contasMvtoTable tfoot .saldo-total");

      tbody.empty();

      let saldoTotal = 0;

      if (response.data && response.data.length > 0) {
        const contasFiltradas = filial
          ? response.data.filter((conta) => conta.filial == filial)
          : response.data;

        const contasOrdenadas = contasFiltradas.sort((a, b) => {
          if (a.codigo === 1) return -1;
          if (b.codigo === 1) return 1;
          return a.codigo - b.codigo;
        });

        contasOrdenadas.forEach((conta) => {
          const saldoAnterior = parseFloat(
            conta.movimentos?.saldo_anterior || 0
          );
          const entradas = parseFloat(conta.movimentos?.entradas || 0);
          const saidas = parseFloat(conta.movimentos?.saidas || 0);
          const saldo = parseFloat(conta.saldo_sistema || 0);

          saldoTotal += saldo;

          const saldoAnteriorClass = saldoAnterior >= 0 ? "" : "text-danger";
          const entradasClass = entradas >= 0 ? "text-info" : "text-danger";
          const saidasClass = saidas >= 0 ? "text-danger" : "text-danger";
          const saldoClass = saldo >= 0 ? "text-success" : "text-danger";

          tbody.append(`
                        <tr>
                            <td>${conta.codigo || "--"}</td>
                            <td>${conta.nome || "Sem nome"}</td>
                            <td class="text-end ${saldoAnteriorClass}">R$ ${formatarValor(
            saldoAnterior
          )}</td>
                            <td class="text-end ${entradasClass}">R$ ${formatarValor(
            entradas
          )}</td>
                            <td class="text-end ${saidasClass}">R$ ${formatarValor(
            saidas
          )}</td>
                            <td class="text-end saldo-conta ${saldoClass}">R$ ${formatarValor(
            saldo
          )}</td>
                        </tr>
                    `);
        });
        const saldoTotalClass =
          saldoTotal >= 0 ? "text-success" : "text-danger";
        footerTotal
          .text(`R$ ${formatarValor(saldoTotal)}`)
          .addClass(saldoTotalClass);
      } else {
        tbody.html(`
                    <tr>
                        <td colspan="6" class="text-center">Nenhuma conta bancária encontrada</td>
                    </tr>
                `);
        footerTotal.text("R$ 0,00");
      }
    })
    .catch((error) => {
      console.error("Erro ao carregar contas bancárias:", error);
      $("#contasMvtoTable tbody").html(`
                <tr>
                    <td colspan="6" class="text-center text-danger">Erro ao carregar dados</td>
                </tr>
            `);
    });
}

function loadContasConciliadas(filial = "", dataDe = "", dataAte = "") {
  $("#contasConciliadoTable tbody").html(`
        <tr>
            <td colspan="6" class="text-center">
                <div class="spinner-border text-primary" role="status">
                    <span class="sr-only">Carregando...</span>
                </div>
            </td>
        </tr>
    `);

  const params = {
    tipo_conta__ne: "C",
    ativa: "S",
    tipo_consulta: "conciliado",
  };

  if (filial) params.filial = filial;

  if (dataDe) {
    const dataDeObj = new Date(dataDe);
    if (!isNaN(dataDeObj.getTime())) {
      params.data_inicial = dataDeObj.toISOString().split("T")[0];
    }
  }

  if (dataAte) {
    const dataAteObj = new Date(dataAte);
    if (!isNaN(dataAteObj.getTime())) {
      params.data_final = dataAteObj.toISOString().split("T")[0];
    }
  }

  api_get("/contas_movimento/", params)
    .then((response) => {
      const tbody = $("#contasConciliadoTable tbody");
      const footerTotal = $(
        "#contasConciliadoTable tfoot .saldo-total-conciliado"
      );

      tbody.empty();

      let saldoTotalConciliado = 0;

      if (response.data && response.data.length > 0) {
        const contasFiltradas = filial
          ? response.data.filter((conta) => conta.filial == filial)
          : response.data;

        const contasOrdenadas = contasFiltradas.sort((a, b) => {
          if (a.codigo === 1) return -1;
          if (b.codigo === 1) return 1;
          return a.codigo - b.codigo;
        });

        contasOrdenadas.forEach((conta) => {
          const saldoAnterior = parseFloat(
            conta.movimentos?.saldo_anterior || 0
          );
          const entradas = parseFloat(conta.movimentos?.entradas || 0);
          const saidas = parseFloat(conta.movimentos?.saidas || 0);
          const saldoConciliado = parseFloat(conta.saldo_conciliado || 0);

          saldoTotalConciliado += saldoConciliado;

          const saldoAnteriorClass = saldoAnterior >= 0 ? "" : "text-danger";
          const entradasClass = entradas >= 0 ? "text-info" : "text-danger";
          const saidasClass = saidas >= 0 ? "text-danger" : "text-danger";
          const saldoClass =
            saldoConciliado >= 0 ? "text-sucess" : "text-danger";

          tbody.append(`
                        <tr>
                            <td>${conta.codigo || "--"}</td>
                            <td>${conta.nome || "Sem nome"}</td>
                            <td class="text-end ${saldoAnteriorClass}">R$ ${formatarValor(
            saldoAnterior
          )}</td>
                            <td class="text-end ${entradasClass}">R$ ${formatarValor(
            entradas
          )}</td>
                            <td class="text-end ${saidasClass}">R$ ${formatarValor(
            saidas
          )}</td>
                            <td class="text-end saldo-conciliado ${saldoClass}">R$ ${formatarValor(
            saldoConciliado
          )}</td>
                        </tr>
                    `);
        });

        const saldoTotalConciliadoClass =
          saldoTotalConciliado >= 0 ? "text-success" : "text-danger";

        footerTotal
          .text(`R$ ${formatarValor(saldoTotalConciliado)}`)
          .addClass(saldoTotalConciliadoClass);
      } else {
        tbody.html(`
                    <tr>
                        <td colspan="6" class="text-center">Nenhuma conta bancária encontrada</td>
                    </tr>
                `);
        footerTotal.text("R$ 0,00");
      }
    })
    .catch((error) => {
      console.error("Erro ao carregar contas bancárias conciliadas:", error);
      $("#contasConciliadoTable tbody").html(`
                <tr>
                    <td colspan="6" class="text-center text-danger">Erro ao carregar dados</td>
                </tr>
            `);
    });
}

function loadCardsData() {
  // Obter valores dos filtros
  const filial = $("#filial").val();
  const dataDe = $("#data-de").val();
  const dataAte = $("#data-ate").val();

  // Mostrar loading nos cards
  $(".card-value").html(
    '<div class="spinner-border spinner-border-sm" role="status"></div>'
  );

  const params = {
    data_inicial: dataDe,
    data_final: dataAte,
    filial: filial,
  };

  api_get("/contas_movimento/", params)
    .then((response) => {
      if (response.data && response.data.length > 0) {
        let totalSaldoAnterior = 0;
        let totalEntradas = 0;
        let totalSaidas = 0;
        let totalFluxo = 0;
        let hasMovements = false;

        response.data.forEach((conta) => {
          // Verifica se há movimentações nesta conta
          if (
            conta.movimentos &&
            (parseFloat(conta.movimentos.saldo_anterior || 0) !== 0 ||
              parseFloat(conta.movimentos.entradas || 0) !== 0 ||
              parseFloat(conta.movimentos.saidas || 0) !== 0)
          ) {
            hasMovements = true;
          }

          totalSaldoAnterior += parseFloat(
            conta.movimentos?.saldo_anterior || 0
          );
          totalEntradas += parseFloat(conta.movimentos?.entradas || 0);
          totalSaidas += parseFloat(conta.movimentos?.saidas || 0);
          totalFluxo += parseFloat(conta.movimentos?.saldo || 0);
        });

        if (hasMovements) {
          // Atualiza os cards com os valores calculados
          $(".total-card .card-value").text(
            `R$ ${formatarValor(totalSaldoAnterior)}`
          );
          $(".receita-card .card-value").text(
            `R$ ${formatarValor(totalEntradas)}`
          );
          $(".despesa-card .card-value").text(
            `R$ ${formatarValor(totalSaidas)}`
          );
          $(".fluxo-card .card-value").text(`R$ ${formatarValor(totalFluxo)}`);

          $(".receita-card .card-text").text(
            `${formatarData(dataDe)} a ${formatarData(dataAte)}`
          );
          $(".despesa-card .card-text").text(
            `${formatarData(dataDe)} a ${formatarData(dataAte)}`
          );

          const diferenca = totalEntradas - totalSaidas;
          const percentual =
            totalSaidas > 0
              ? ((diferenca / totalSaidas) * 100).toFixed(1)
              : 100;

          if (diferenca >= 0) {
            $(".fluxo-card .card-footer").html(
              `<i class="fas fa-arrow-up positive"></i> ${percentual}% positivo no período`
            );
          } else {
            $(".fluxo-card .card-footer").html(
              `<i class="fas fa-arrow-down negative"></i> ${Math.abs(
                percentual
              )}% negativo no período`
            );
          }
        } else {
          // Mostra mensagem de nenhuma movimentação
          $(".total-card .card-value")
            .text("Nenhuma movimentação")
            .addClass("empty");
          $(".receita-card .card-value")
            .text("Nenhuma movimentação")
            .addClass("empty");
          $(".despesa-card .card-value")
            .text("Nenhuma movimentação")
            .addClass("empty");
          $(".fluxo-card .card-value")
            .text("Nenhuma movimentação")
            .addClass("empty");

          $(".receita-card .card-text, .despesa-card .card-text").text(
            "Sem dados no período"
          );
          $(".fluxo-card .card-footer").html(
            '<i class="fas fa-info-circle"></i> Sem dados para comparação'
          );
        }
      } else {
        // Caso não haja contas
        $(".total-card .card-value")
          .text("Nenhuma movimentação")
          .addClass("empty");
        $(".receita-card .card-value")
          .text("Nenhuma movimentação")
          .addClass("empty");
        $(".despesa-card .card-value")
          .text("Nenhuma movimentação")
          .addClass("empty");
        $(".fluxo-card .card-value")
          .text("Nenhuma movimentação")
          .addClass("empty");

        $(".receita-card .card-text, .despesa-card .card-text").text(
          "Sem dados no período"
        );
        $(".fluxo-card .card-footer").html(
          '<i class="fas fa-info-circle"></i> Sem dados para comparação'
        );
      }
    })
    .catch((error) => {
      console.error("Erro ao carregar dados dos cards:", error);
      $(".card-value").text("Erro ao carregar").addClass("empty");
      $(".card-text").text("Erro ao carregar dados");
    });
}

// Função auxiliar para formatar data (DD/MM)
function formatarData(dataString) {
  if (!dataString) return "--/--";
  const [ano, mes, dia] = dataString.split("-");
  return `${dia}/${mes}`;
}

// Função auxiliar para destruir gráficos de forma segura
function destroyChart(chartVarName) {
  if (
    window[chartVarName] &&
    typeof window[chartVarName].destroy === "function"
  ) {
    window[chartVarName].destroy();
  }
  window[chartVarName] = null;
}

// Fluxo de Caixa Real
function loadRealCashFlowChart(filial = "", dataDe = "", dataAte = "") {
  const params = {};
  if (filial) params.filial = filial;
  if (dataDe) params.data_inicial = dataDe;
  if (dataAte) params.data_final = dataAte;

  // Mostrar loading
  const canvas = document.getElementById("realCashFlowChart");
  const loading = document.createElement("div");
  loading.className = "text-center p-4";
  loading.innerHTML =
    '<div class="spinner-border text-primary" role="status"></div>';
  canvas.parentNode.insertBefore(loading, canvas);
  canvas.style.display = "none";

  api_get("/contas_movimento/", params)
    .then((response) => {
      // Remover loading
      canvas.style.display = "block";
      if (loading.parentNode) loading.parentNode.removeChild(loading);

      // Destruir gráfico anterior com segurança
      destroyChart("realCashFlowChart");

      const ctx = canvas.getContext("2d");

      // Preparar dados
      const contas = response.data || [];
      const labels = contas.map(
        (conta) => conta.nome || `Conta ${conta.codigo}`
      );
      const saldos = contas.map((conta) =>
        parseFloat(conta.movimentos?.saldo || 0)
      );

      window.realCashFlowChart = new Chart(ctx, {
        type: "line",
        data: {
          labels: labels,
          datasets: [
            {
              label: "Saldo Real",
              data: saldos,
              backgroundColor: "rgba(52, 152, 219, 0.2)",
              borderColor: "rgba(52, 152, 219, 1)",
              borderWidth: 2,
              tension: 0.4,
              fill: true,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: "top",
            },
            tooltip: {
              callbacks: {
                label: function (context) {
                  return `Saldo: R$ ${formatarValor(context.raw)}`;
                },
              },
            },
          },
          scales: {
            y: {
              beginAtZero: false,
              ticks: {
                callback: function (value) {
                  return "R$ " + formatarValor(value);
                },
              },
            },
          },
        },
      });
    })
    .catch((error) => {
      console.error("Erro ao carregar fluxo de caixa real:", error);
      if (loading.parentNode) loading.parentNode.removeChild(loading);
      canvas.innerHTML =
        '<div class="text-center text-danger p-4">Erro ao carregar dados do gráfico</div>';
    });
}

// Fluxo de Caixa Previsto
function loadProjectedCashFlowChart(filial = "", dataDe = "", dataAte = "") {
  const params = {};
  if (filial) params.filial = filial;
  if (dataDe) params.data_inicial = dataDe;
  if (dataAte) params.data_final = dataAte;

  const canvas = document.getElementById("projectedCashFlowChart");
  const loading = document.createElement("div");
  loading.className = "text-center p-4";
  loading.innerHTML =
    '<div class="spinner-border text-primary" role="status"></div>';
  canvas.parentNode.insertBefore(loading, canvas);
  canvas.style.display = "none";

  api_get("/contas_movimento/", params)
    .then((response) => {
      canvas.style.display = "block";
      if (loading.parentNode) loading.parentNode.removeChild(loading);

      destroyChart("projectedCashFlowChart");

      const ctx = canvas.getContext("2d");
      const contas = response.data || [];
      const labels = contas.map(
        (conta) => conta.nome || `Conta ${conta.codigo}`
      );
      const saldosAtuais = contas.map((conta) =>
        parseFloat(conta.movimentos?.saldo || 0)
      );
      const saldosPrevistos = contas.map((conta) => {
        const saldoAnterior = parseFloat(conta.movimentos?.saldo_anterior || 0);
        const entradas = parseFloat(conta.movimentos?.entradas || 0);
        const saidas = parseFloat(conta.movimentos?.saidas || 0);
        return saldoAnterior + entradas - saidas;
      });

      window.projectedCashFlowChart = new Chart(ctx, {
        type: "line",
        data: {
          labels: labels,
          datasets: [
            {
              label: "Saldo Real",
              data: saldosAtuais,
              backgroundColor: "rgba(46, 204, 113, 0.2)",
              borderColor: "rgba(46, 204, 113, 1)",
              borderWidth: 2,
              tension: 0.4,
            },
            {
              label: "Saldo Previsto",
              data: saldosPrevistos,
              backgroundColor: "rgba(241, 196, 15, 0.2)",
              borderColor: "rgba(241, 196, 15, 1)",
              borderWidth: 2,
              borderDash: [5, 5],
              tension: 0.4,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: "top",
            },
            tooltip: {
              callbacks: {
                label: function (context) {
                  return `${context.dataset.label}: R$ ${formatarValor(
                    context.raw
                  )}`;
                },
              },
            },
          },
          scales: {
            y: {
              beginAtZero: false,
              ticks: {
                callback: function (value) {
                  return "R$ " + formatarValor(value);
                },
              },
            },
          },
        },
      });
    })
    .catch((error) => {
      console.error("Erro ao carregar fluxo de caixa previsto:", error);
      if (loading.parentNode) loading.parentNode.removeChild(loading);
      canvas.innerHTML =
        '<div class="text-center text-danger p-4">Erro ao carregar dados do gráfico</div>';
    });
}

// Receita vs Despesa
function loadIncomeExpenseChart(filial = "", dataDe = "", dataAte = "") {
  const params = {};
  if (filial) params.filial = filial;
  if (dataDe) params.data_inicial = dataDe;
  if (dataAte) params.data_final = dataAte;

  const canvas = document.getElementById("incomeExpenseChart");
  const loading = document.createElement("div");
  loading.className = "text-center p-4";
  loading.innerHTML =
    '<div class="spinner-border text-primary" role="status"></div>';
  canvas.parentNode.insertBefore(loading, canvas);
  canvas.style.display = "none";

  api_get("/contas_movimento/", params)
    .then((response) => {
      canvas.style.display = "block";
      if (loading.parentNode) loading.parentNode.removeChild(loading);

      destroyChart("incomeExpenseChart");

      const ctx = canvas.getContext("2d");
      const contas = response.data || [];
      const labels = contas.map(
        (conta) => conta.nome || `Conta ${conta.codigo}`
      );
      const entradas = contas.map((conta) =>
        parseFloat(conta.movimentos?.entradas || 0)
      );
      const saidas = contas.map((conta) =>
        parseFloat(conta.movimentos?.saidas || 0)
      );

      window.incomeExpenseChart = new Chart(ctx, {
        type: "bar",
        data: {
          labels: labels,
          datasets: [
            {
              label: "Receitas",
              data: entradas,
              backgroundColor: "rgba(46, 204, 113, 0.7)",
              borderColor: "rgba(46, 204, 113, 1)",
              borderWidth: 1,
            },
            {
              label: "Despesas",
              data: saidas,
              backgroundColor: "rgba(231, 76, 60, 0.7)",
              borderColor: "rgba(231, 76, 60, 1)",
              borderWidth: 1,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: "top",
            },
            tooltip: {
              callbacks: {
                label: function (context) {
                  return `${context.dataset.label}: R$ ${formatarValor(
                    context.raw
                  )}`;
                },
              },
            },
          },
          scales: {
            y: {
              beginAtZero: true,
              ticks: {
                callback: function (value) {
                  return "R$ " + formatarValor(value);
                },
              },
            },
          },
        },
      });
    })
    .catch((error) => {
      console.error("Erro ao carregar receitas vs despesas:", error);
      if (loading.parentNode) loading.parentNode.removeChild(loading);
      canvas.innerHTML =
        '<div class="text-center text-danger p-4">Erro ao carregar dados do gráfico</div>';
    });
}

// Composição das Despesas
function loadExpensePieChart(filial = "", dataDe = "", dataAte = "") {
  const params = {};
  if (filial) params.filial = filial;
  if (dataDe) params.data_inicial = dataDe;
  if (dataAte) params.data_final = dataAte;

  const canvas = document.getElementById("expensePieChart");
  const loading = document.createElement("div");
  loading.className = "text-center p-4";
  loading.innerHTML =
    '<div class="spinner-border text-primary" role="status"></div>';
  canvas.parentNode.insertBefore(loading, canvas);
  canvas.style.display = "none";

  api_get("/contas_movimento/", params)
    .then((response) => {
      canvas.style.display = "block";
      if (loading.parentNode) loading.parentNode.removeChild(loading);

      destroyChart("expensePieChart");

      const ctx = canvas.getContext("2d");
      const contas = response.data || [];
      const labels = contas.map(
        (conta) => conta.nome || `Conta ${conta.codigo}`
      );
      const saidas = contas.map((conta) =>
        parseFloat(conta.movimentos?.saidas || 0)
      );

      // Filtrar apenas contas com despesas > 0
      const filteredLabels = [];
      const filteredSaidas = [];
      labels.forEach((label, index) => {
        if (saidas[index] > 0) {
          filteredLabels.push(label);
          filteredSaidas.push(saidas[index]);
        }
      });

      window.expensePieChart = new Chart(ctx, {
        type: "pie",
        data: {
          labels: filteredLabels,
          datasets: [
            {
              data: filteredSaidas,
              backgroundColor: [
                "rgba(231, 76, 60, 0.7)",
                "rgba(155, 89, 182, 0.7)",
                "rgba(52, 152, 219, 0.7)",
                "rgba(26, 188, 156, 0.7)",
                "rgba(241, 196, 15, 0.7)",
                "rgba(230, 126, 34, 0.7)",
              ],
              borderColor: [
                "rgba(231, 76, 60, 1)",
                "rgba(155, 89, 182, 1)",
                "rgba(52, 152, 219, 1)",
                "rgba(26, 188, 156, 1)",
                "rgba(241, 196, 15, 1)",
                "rgba(230, 126, 34, 1)",
              ],
              borderWidth: 1,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: "right",
            },
            tooltip: {
              callbacks: {
                label: function (context) {
                  const label = context.label || "";
                  const value = context.raw || 0;
                  const total = context.dataset.data.reduce(
                    (acc, data) => acc + data,
                    0
                  );
                  const percentage = Math.round((value / total) * 100);
                  return `${label}: R$ ${formatarValor(
                    value
                  )} (${percentage}%)`;
                },
              },
            },
          },
        },
      });
    })
    .catch((error) => {
      console.error("Erro ao carregar composição das despesas:", error);
      if (loading.parentNode) loading.parentNode.removeChild(loading);
      canvas.innerHTML =
        '<div class="text-center text-danger p-4">Erro ao carregar dados do gráfico</div>';
    });
}

$(document).ready(function () {
  updateDatesFromMonthYear();
  // Carregar dados iniciais com filtros vazios
  const initialFilial = $("#filial").val();
  const initialDataDe = $("#data-de").val();
  const initialDataAte = $("#data-ate").val();
  const initialProjeto = $("#projeto").val();

  loadCardsData(initialFilial, initialDataDe, initialDataAte);
  loadContasBancarias(initialFilial, initialDataDe, initialDataAte);
  loadContasReceber(
    initialFilial,
    initialDataDe,
    initialDataAte,
    initialProjeto
  );
  loadContasPagar(initialFilial, initialDataDe, initialDataAte, initialProjeto);
  loadRealCashFlowChart(initialFilial, initialDataDe, initialDataAte);
  loadProjectedCashFlowChart(initialFilial, initialDataDe, initialDataAte);
  loadIncomeExpenseChart(initialFilial, initialDataDe, initialDataAte);
  loadExpensePieChart(initialFilial, initialDataDe, initialDataAte);

  GetEmpresa();
  GetProjeto();
});

$("#filial, #data-de, #data-ate, #projeto").change(function () {
  const filial = $("#filial").val();
  const dataDe = $("#data-de").val();
  const dataAte = $("#data-ate").val();
  const projeto = $("#projeto").val();

  console.log(projeto);

  loadCardsData(filial, dataDe, dataAte);
  loadContasBancarias(filial, dataDe, dataAte, projeto);
  loadContasReceber(filial, dataDe, dataAte, projeto);
  loadContasPagar(filial, dataDe, dataAte, projeto);
  loadRealCashFlowChart(filial, dataDe, dataAte);
  loadProjectedCashFlowChart(filial, dataDe, dataAte);
  loadIncomeExpenseChart(filial, dataDe, dataAte);
  loadExpensePieChart(filial, dataDe, dataAte);
});

function getLastDayOfMonth(year, month) {
  return new Date(year, month, 0).getDate();
}

function formatDate(date) {
  const d = new Date(date);
  let month = "" + (d.getMonth() + 1);
  let day = "" + d.getDate();
  const year = d.getFullYear();

  if (month.length < 2) month = "0" + month;
  if (day.length < 2) day = "0" + day;

  return [year, month, day].join("-");
}

function updateDatesFromMonthYear() {
  const month = $("#mes").val();
  const year = $("#ano").val();

  if (month && year) {
    const monthFormatted = month.padStart(2, "0");
    const firstDay = `${year}-${monthFormatted}-01`;

    const lastDay = new Date(year, month, 0);
    const lastDayFormatted = `${year}-${monthFormatted}-${lastDay
      .getDate()
      .toString()
      .padStart(2, "0")}`;

    const currentDataDe = $("#data-de").val();
    const currentDataAte = $("#data-ate").val();

    if (currentDataDe !== firstDay || currentDataAte !== lastDayFormatted) {
      $("#data-de").val(firstDay);
      $("#data-ate").val(lastDayFormatted);

      // Dispara o evento de change para atualizar os dados
      $("#data-de, #data-ate").trigger("change");
    }
  }
}

$("#mes, #ano").change(updateDatesFromMonthYear);

$("#data-de, #data-ate").change(function () {
  const dataDe = $("#data-de").val();
  const dataAte = $("#data-ate").val();

  if (dataDe && dataAte) {
    const deDate = new Date(dataDe);
    const ateDate = new Date(dataAte);

    if (
      deDate.getFullYear() === ateDate.getFullYear() &&
      deDate.getMonth() === ateDate.getMonth()
    ) {
      const firstDay = new Date(deDate.getFullYear(), deDate.getMonth(), 1);
      const lastDay = new Date(deDate.getFullYear(), deDate.getMonth() + 1, 0);

      if (
        formatDate(deDate) === formatDate(firstDay) &&
        formatDate(dataAte) === formatDate(lastDay)
      ) {
        const currentMes = $("#mes").val();
        const currentAno = $("#ano").val();
        const expectedMes = ("0" + (deDate.getMonth() + 1)).slice(-2);
        const expectedAno = deDate.getFullYear();

        if (currentMes !== expectedMes || currentAno !== expectedAno) {
          $("#mes").val(expectedMes);
          $("#ano").val(expectedAno);
        }
      }
    }
  }
});

// Botão limpar filtros
$("#btn-limpar").click(function () {
  const today = new Date();
  const firstDay = formatDate(
    new Date(today.getFullYear(), today.getMonth(), 1)
  );
  const lastDay = formatDate(new Date(today.getMonth() + 1, 0));

  $("#data-de").val(firstDay);
  $("#data-ate").val(lastDay);
  $("#mes").val(("0" + (today.getMonth() + 1)).slice(-2));
  $("#ano").val(today.getFullYear());
  $("#projeto").val("");
  $("#filial").val("");

  $("#data-de, #data-ate").trigger("change");
});

$(document).ready(function () {
  const today = new Date();
  const firstDay = formatDate(
    new Date(today.getFullYear(), today.getMonth(), 1)
  );
  const lastDay = formatDate(
    new Date(today.getFullYear(), today.getMonth() + 1, 0)
  );

  $("#data-de").val(firstDay);
  $("#data-ate").val(lastDay);
});
