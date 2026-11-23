import { api_get } from "../helpers/api/get.js";

function GetEmpresa() {
  api_get("/empresa/", { ativo: "S" }).then((response) => {
    const filialSelect = document.getElementById("filial");

    if (filialSelect) {
      filialSelect._defaultHTML = '<option value="">Todas as filiais</option>';
      filialSelect.innerHTML = filialSelect._defaultHTML;

      response.data.forEach((empresa) => {
        const option = document.createElement("option");
        option.value = empresa.codigo;
        option.textContent = empresa.nome_reduz || empresa.razao_social;
        filialSelect.appendChild(option);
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

function loadContasReceber(filial = "", dataDe = "", dataAte = "") {
  $("#contasReceberTable tbody").html(`
        <tr>
            <td colspan="4" class="text-center">
                <div class="spinner-border text-primary" role="status">
                    <span class="sr-only">Carregando...</span>
                </div>
            </td>
        </tr>
    `);

  const params = {};
  if (filial) params.filial = filial;
  if (dataDe) params.data_inicial = dataDe;
  if (dataAte) params.data_final = dataAte;

  api_get("/contas_receber/")
    .then((response) => {
      const tbody = $("#contasReceberTable tbody");
      const footerTotal = $("#contasReceberTable tfoot .valor-receber");

      tbody.empty();

      let total = 0;

      if (response.data && response.data.length > 0) {
        // Ordenar por vencimento (do mais recente para o mais antigo)
        const contasOrdenadas = response.data.sort((a, b) => {
          const dateA = a.vencimento ? new Date(a.vencimento) : new Date(0);
          const dateB = b.vencimento ? new Date(b.vencimento) : new Date(0);
          return dateB - dateA;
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
        footerTotal.text("R$ 0,00");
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

function loadContasPagar() {
  // Obter valores dos filtros
  const filial = $("#filial").val();
  const dataDe = $("#data-de").val();
  const dataAte = $("#data-ate").val();

  $("#contasPagarTable tbody").html(`
        <tr>
            <td colspan="4" class="text-center">
                <div class="spinner-border text-primary" role="status">
                    <span class="sr-only">Carregando...</span>
                </div>
            </td>
        </tr>
    `);

  const params = {};
  if (filial) params.filial = filial;
  if (dataDe) params.data_inicial = dataDe;
  if (dataAte) params.data_final = dataAte;

  api_get("/contas_pagar/")
    .then((response) => {
      const tbody = $("#contasPagarTable tbody");
      const footerTotal = $("#contasPagarTable tfoot .valor-pagar");
      // GET /contas_pagar exige 115.01 (403): aviso no lugar da lista vazia
      if (response === "HTTP error: 403") {
        tbody.html('<tr><td colspan="4" class="text-center text-muted"><i class="fas fa-lock mr-1"></i> Sem permissão para ver o contas a pagar (Pagamentos &gt; Consultar, 115.01)</td></tr>');
        footerTotal.text("—");
        return;
      }

      tbody.empty();

      let total = 0;

      if (response.data && response.data.length > 0) {
        // Ordenar por vencimento (do mais recente para o mais antigo)
        const contasOrdenadas = response.data.sort((a, b) => {
          const dateA = a.vencimento ? new Date(a.vencimento) : new Date(0);
          const dateB = b.vencimento ? new Date(b.vencimento) : new Date(0);
          return dateB - dateA;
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
                        <td>${conta.fornecedor.razao_social || "--"}</td>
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

function loadContasBancarias() {
  // Obter valores dos filtros
  const filial = $("#filial").val();
  const dataDe = $("#data-de").val();
  const dataAte = $("#data-ate").val();

  $("#contasMvtoTable tbody").html(`
        <tr>
            <td colspan="6" class="text-center">
                <div class="spinner-border text-primary" role="status">
                    <span class="sr-only">Carregando...</span>
                </div>
            </td>
        </tr>
    `);

  const params = {};
  if (filial) params.filial = filial;
  if (dataDe) params.data_inicial = dataDe;
  if (dataAte) params.data_final = dataAte;

  api_get("/contas_movimento/")
    .then((response) => {
      const tbody = $("#contasMvtoTable tbody");
      const footerTotal = $("#contasMvtoTable tfoot .saldo-total");

      tbody.empty();

      let saldoTotal = 0;

      if (response.data && response.data.length > 0) {
        // Ordenar contas - a conta 1 primeiro, depois as demais por código
        const contasOrdenadas = response.data.sort((a, b) => {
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

          tbody.append(`
                    <tr>
                        <td>${conta.codigo || "--"}</td>
                        <td>${conta.nome || "Sem nome"}</td>
                        <td class="text-end">R$ ${formatarValor(
                          saldoAnterior
                        )}</td>
                        <td class="text-end">R$ ${formatarValor(entradas)}</td>
                        <td class="text-end">R$ ${formatarValor(saidas)}</td>
                        <td class="text-end saldo-conta">R$ ${formatarValor(
                          saldo
                        )}</td>
                    </tr>
                `);
        });

        footerTotal.text(`R$ ${formatarValor(saldoTotal)}`);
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

function loadCardsData() {
  // Obter valores dos filtros
  const filial = $("#filial").val();
  const dataDe = $("#data-de").val();
  const dataAte = $("#data-ate").val();

  // Mostrar loading nos cards
  $(".card-value").html(
    '<div class="spinner-border spinner-border-sm" role="status"></div>'
  );

  // Construir parâmetros da API
  const params = {
    data_inicial: dataDe,
    data_final: dataAte,
    filial: filial,
  };

  api_get("/contas_movimento/", params)
    .then((response) => {
      if (response.data && response.data.length > 0) {
        let totalSaldo = 0;
        let totalEntradas = 0;
        let totalSaidas = 0;
        let totalFluxo = 0;

        // Calcular totais
        response.data.forEach((conta) => {
          totalSaldo += parseFloat(conta.saldo_sistema || 0);
          totalEntradas += parseFloat(conta.movimentos?.entradas || 0);
          totalSaidas += parseFloat(conta.movimentos?.saidas || 0);
          totalFluxo += parseFloat(conta.movimentos?.saldo || 0);
        });

        // Atualizar cards
        $(".total-card .card-value").text(`R$ ${formatarValor(totalSaldo)}`);
        $(".receita-card .card-value").text(
          `R$ ${formatarValor(totalEntradas)}`
        );
        $(".despesa-card .card-value").text(`R$ ${formatarValor(totalSaidas)}`);
        $(".fluxo-card .card-value").text(`R$ ${formatarValor(totalFluxo)}`);

        // Atualizar datas no card de receitas/despesas
        $(".receita-card .card-text").text(
          `${formatarData(dataDe)} a ${formatarData(dataAte)}`
        );
        $(".despesa-card .card-text").text(
          `${formatarData(dataDe)} a ${formatarData(dataAte)}`
        );

        // Atualizar footer do fluxo de caixa
        const diferenca = totalEntradas - totalSaidas;
        const percentual =
          totalSaidas > 0 ? ((diferenca / totalSaidas) * 100).toFixed(1) : 100;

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
      }
    })
    .catch((error) => {
      console.error("Erro ao carregar dados dos cards:", error);
      $(".card-value").text("R$ --");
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
    if (window[chartVarName] && typeof window[chartVarName].destroy === 'function') {
        window[chartVarName].destroy();
    }
    window[chartVarName] = null;
}

// Fluxo de Caixa Real
function loadRealCashFlowChart(filial = '', dataDe = '', dataAte = '') {
    const params = {};
    if (filial) params.filial = filial;
    if (dataDe) params.data_inicial = dataDe;
    if (dataAte) params.data_final = dataAte;

    // Mostrar loading
    const canvas = document.getElementById('realCashFlowChart');
    const loading = document.createElement('div');
    loading.className = 'text-center p-4';
    loading.innerHTML = '<div class="spinner-border text-primary" role="status"></div>';
    canvas.parentNode.insertBefore(loading, canvas);
    canvas.style.display = 'none';

    api_get('/contas_movimento/', params)
        .then(response => {
            // Remover loading
            canvas.style.display = 'block';
            if (loading.parentNode) loading.parentNode.removeChild(loading);

            // Destruir gráfico anterior com segurança
            destroyChart('realCashFlowChart');

            const ctx = canvas.getContext('2d');
            
            // Preparar dados
            const contas = response.data || [];
            const labels = contas.map(conta => conta.nome || `Conta ${conta.codigo}`);
            const saldos = contas.map(conta => parseFloat(conta.movimentos?.saldo || 0));

            window.realCashFlowChart = new Chart(ctx, {
                type: 'line',
                data: {
                    labels: labels,
                    datasets: [{
                        label: 'Saldo Real',
                        data: saldos,
                        backgroundColor: 'rgba(52, 152, 219, 0.2)',
                        borderColor: 'rgba(52, 152, 219, 1)',
                        borderWidth: 2,
                        tension: 0.4,
                        fill: true
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            position: 'top',
                        },
                        tooltip: {
                            callbacks: {
                                label: function(context) {
                                    return `Saldo: R$ ${formatarValor(context.raw)}`;
                                }
                            }
                        }
                    },
                    scales: {
                        y: {
                            beginAtZero: false,
                            ticks: {
                                callback: function(value) {
                                    return 'R$ ' + formatarValor(value);
                                }
                            }
                        }
                    }
                }
            });
        })
        .catch(error => {
            console.error('Erro ao carregar fluxo de caixa real:', error);
            if (loading.parentNode) loading.parentNode.removeChild(loading);
            canvas.innerHTML = '<div class="text-center text-danger p-4">Erro ao carregar dados do gráfico</div>';
        });
}

// Fluxo de Caixa Previsto
function loadProjectedCashFlowChart(filial = '', dataDe = '', dataAte = '') {
    const params = {};
    if (filial) params.filial = filial;
    if (dataDe) params.data_inicial = dataDe;
    if (dataAte) params.data_final = dataAte;

    const canvas = document.getElementById('projectedCashFlowChart');
    const loading = document.createElement('div');
    loading.className = 'text-center p-4';
    loading.innerHTML = '<div class="spinner-border text-primary" role="status"></div>';
    canvas.parentNode.insertBefore(loading, canvas);
    canvas.style.display = 'none';

    api_get('/contas_movimento/', params)
        .then(response => {
            canvas.style.display = 'block';
            if (loading.parentNode) loading.parentNode.removeChild(loading);

            destroyChart('projectedCashFlowChart');

            const ctx = canvas.getContext('2d');
            const contas = response.data || [];
            const labels = contas.map(conta => conta.nome || `Conta ${conta.codigo}`);
            const saldosAtuais = contas.map(conta => parseFloat(conta.movimentos?.saldo || 0));
            const saldosPrevistos = contas.map(conta => {
                const saldoAnterior = parseFloat(conta.movimentos?.saldo_anterior || 0);
                const entradas = parseFloat(conta.movimentos?.entradas || 0);
                const saidas = parseFloat(conta.movimentos?.saidas || 0);
                return saldoAnterior + entradas - saidas;
            });

            window.projectedCashFlowChart = new Chart(ctx, {
                type: 'line',
                data: {
                    labels: labels,
                    datasets: [
                        {
                            label: 'Saldo Real',
                            data: saldosAtuais,
                            backgroundColor: 'rgba(46, 204, 113, 0.2)',
                            borderColor: 'rgba(46, 204, 113, 1)',
                            borderWidth: 2,
                            tension: 0.4
                        },
                        {
                            label: 'Saldo Previsto',
                            data: saldosPrevistos,
                            backgroundColor: 'rgba(241, 196, 15, 0.2)',
                            borderColor: 'rgba(241, 196, 15, 1)',
                            borderWidth: 2,
                            borderDash: [5, 5],
                            tension: 0.4
                        }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            position: 'top',
                        },
                        tooltip: {
                            callbacks: {
                                label: function(context) {
                                    return `${context.dataset.label}: R$ ${formatarValor(context.raw)}`;
                                }
                            }
                        }
                    },
                    scales: {
                        y: {
                            beginAtZero: false,
                            ticks: {
                                callback: function(value) {
                                    return 'R$ ' + formatarValor(value);
                                }
                            }
                        }
                    }
                }
            });
        })
        .catch(error => {
            console.error('Erro ao carregar fluxo de caixa previsto:', error);
            if (loading.parentNode) loading.parentNode.removeChild(loading);
            canvas.innerHTML = '<div class="text-center text-danger p-4">Erro ao carregar dados do gráfico</div>';
        });
}

// Receita vs Despesa
function loadIncomeExpenseChart(filial = '', dataDe = '', dataAte = '') {
    const params = {};
    if (filial) params.filial = filial;
    if (dataDe) params.data_inicial = dataDe;
    if (dataAte) params.data_final = dataAte;

    const canvas = document.getElementById('incomeExpenseChart');
    const loading = document.createElement('div');
    loading.className = 'text-center p-4';
    loading.innerHTML = '<div class="spinner-border text-primary" role="status"></div>';
    canvas.parentNode.insertBefore(loading, canvas);
    canvas.style.display = 'none';

    api_get('/contas_movimento/', params)
        .then(response => {
            canvas.style.display = 'block';
            if (loading.parentNode) loading.parentNode.removeChild(loading);

            destroyChart('incomeExpenseChart');

            const ctx = canvas.getContext('2d');
            const contas = response.data || [];
            const labels = contas.map(conta => conta.nome || `Conta ${conta.codigo}`);
            const entradas = contas.map(conta => parseFloat(conta.movimentos?.entradas || 0));
            const saidas = contas.map(conta => parseFloat(conta.movimentos?.saidas || 0));

            window.incomeExpenseChart = new Chart(ctx, {
                type: 'bar',
                data: {
                    labels: labels,
                    datasets: [
                        {
                            label: 'Receitas',
                            data: entradas,
                            backgroundColor: 'rgba(46, 204, 113, 0.7)',
                            borderColor: 'rgba(46, 204, 113, 1)',
                            borderWidth: 1
                        },
                        {
                            label: 'Despesas',
                            data: saidas,
                            backgroundColor: 'rgba(231, 76, 60, 0.7)',
                            borderColor: 'rgba(231, 76, 60, 1)',
                            borderWidth: 1
                        }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            position: 'top',
                        },
                        tooltip: {
                            callbacks: {
                                label: function(context) {
                                    return `${context.dataset.label}: R$ ${formatarValor(context.raw)}`;
                                }
                            }
                        }
                    },
                    scales: {
                        y: {
                            beginAtZero: true,
                            ticks: {
                                callback: function(value) {
                                    return 'R$ ' + formatarValor(value);
                                }
                            }
                        }
                    }
                }
            });
        })
        .catch(error => {
            console.error('Erro ao carregar receitas vs despesas:', error);
            if (loading.parentNode) loading.parentNode.removeChild(loading);
            canvas.innerHTML = '<div class="text-center text-danger p-4">Erro ao carregar dados do gráfico</div>';
        });
}

// Composição das Despesas
function loadExpensePieChart(filial = '', dataDe = '', dataAte = '') {
    const params = {};
    if (filial) params.filial = filial;
    if (dataDe) params.data_inicial = dataDe;
    if (dataAte) params.data_final = dataAte;

    const canvas = document.getElementById('expensePieChart');
    const loading = document.createElement('div');
    loading.className = 'text-center p-4';
    loading.innerHTML = '<div class="spinner-border text-primary" role="status"></div>';
    canvas.parentNode.insertBefore(loading, canvas);
    canvas.style.display = 'none';

    api_get('/contas_movimento/', params)
        .then(response => {
            canvas.style.display = 'block';
            if (loading.parentNode) loading.parentNode.removeChild(loading);

            destroyChart('expensePieChart');

            const ctx = canvas.getContext('2d');
            const contas = response.data || [];
            const labels = contas.map(conta => conta.nome || `Conta ${conta.codigo}`);
            const saidas = contas.map(conta => parseFloat(conta.movimentos?.saidas || 0));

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
                type: 'pie',
                data: {
                    labels: filteredLabels,
                    datasets: [{
                        data: filteredSaidas,
                        backgroundColor: [
                            'rgba(231, 76, 60, 0.7)',
                            'rgba(155, 89, 182, 0.7)',
                            'rgba(52, 152, 219, 0.7)',
                            'rgba(26, 188, 156, 0.7)',
                            'rgba(241, 196, 15, 0.7)',
                            'rgba(230, 126, 34, 0.7)'
                        ],
                        borderColor: [
                            'rgba(231, 76, 60, 1)',
                            'rgba(155, 89, 182, 1)',
                            'rgba(52, 152, 219, 1)',
                            'rgba(26, 188, 156, 1)',
                            'rgba(241, 196, 15, 1)',
                            'rgba(230, 126, 34, 1)'
                        ],
                        borderWidth: 1
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            position: 'right',
                        },
                        tooltip: {
                            callbacks: {
                                label: function(context) {
                                    const label = context.label || '';
                                    const value = context.raw || 0;
                                    const total = context.dataset.data.reduce((acc, data) => acc + data, 0);
                                    const percentage = Math.round((value / total) * 100);
                                    return `${label}: R$ ${formatarValor(value)} (${percentage}%)`;
                                }
                            }
                        }
                    }
                }
            });
        })
        .catch(error => {
            console.error('Erro ao carregar composição das despesas:', error);
            if (loading.parentNode) loading.parentNode.removeChild(loading);
            canvas.innerHTML = '<div class="text-center text-danger p-4">Erro ao carregar dados do gráfico</div>';
        });
}

$(document).ready(function () {
    // Carregar dados iniciais com filtros vazios
    const initialFilial = $('#filial').val();
    const initialDataDe = $('#data-de').val();
    const initialDataAte = $('#data-ate').val();
    
    loadCardsData(initialFilial, initialDataDe, initialDataAte);
    loadContasBancarias(initialFilial, initialDataDe, initialDataAte);
    loadContasReceber(initialFilial, initialDataDe, initialDataAte);
    loadContasPagar(initialFilial, initialDataDe, initialDataAte);
    loadRealCashFlowChart(initialFilial, initialDataDe, initialDataAte);
    loadProjectedCashFlowChart(initialFilial, initialDataDe, initialDataAte);
    loadIncomeExpenseChart(initialFilial, initialDataDe, initialDataAte);
    loadExpensePieChart(initialFilial, initialDataDe, initialDataAte);
    
    GetEmpresa();
});

// Adicionar listeners para os filtros
$('#filial, #data-de, #data-ate').change(function() {
    const filial = $('#filial').val();
    const dataDe = $('#data-de').val();
    const dataAte = $('#data-ate').val();
    
    loadCardsData(filial, dataDe, dataAte);
    loadContasBancarias(filial, dataDe, dataAte);
    loadContasReceber(filial, dataDe, dataAte);
    loadContasPagar(filial, dataDe, dataAte);
    loadRealCashFlowChart(filial, dataDe, dataAte);
    loadProjectedCashFlowChart(filial, dataDe, dataAte);
    loadIncomeExpenseChart(filial, dataDe, dataAte);
    loadExpensePieChart(filial, dataDe, dataAte);
});