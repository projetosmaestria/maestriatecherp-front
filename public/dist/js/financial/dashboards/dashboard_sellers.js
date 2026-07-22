import { api_get } from "../../helpers/api/get.js";

let chartGaugeInstance = null;
let chartSparklineInstance = null;
let chartEvolucaoMensalInstance = null;

// Exibe a tela de carregamento com animacao de transicao
function showLoading() {
    const loading = document.getElementById("loading");
    if (loading) {
        $(loading).fadeIn(200);
    }
    document.body.classList.add("loading");
}

// Oculta a tela de carregamento
function hideLoading() {
    const loading = document.getElementById("loading");
    if (loading) {
        $(loading).fadeOut(200);
    }
    document.body.classList.remove("loading");
}

// Renderiza o medidor semiderivado tipo Termometro de Meta
function renderGaugeMeta(percent) {
    const ctx = document.getElementById('chartGaugeMeta');
    if (!ctx) return;

    if (chartGaugeInstance) {
        chartGaugeInstance.destroy();
    }

    const cappedPercent = Math.min(Math.max(percent, 0), 100);
    const remaining = 100 - cappedPercent;

    chartGaugeInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
            datasets: [{
                data: [cappedPercent, remaining],
                backgroundColor: ['#00c853', '#e9ecef'],
                borderWidth: 0,
                borderRadius: 4
            }]
        },
        options: {
            rotation: -90,
            circumference: 180,
            cutout: '78%',
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: { enabled: false }
            }
        }
    });
}

// Renderiza o grafico sparkline continuo no rodape do card identico a imagem de referencia
function renderSparklineTrend(labels, dataMeta, dataFaturamento) {
    const ctx = document.getElementById('chartSparklineTrend');
    if (!ctx) return;

    if (chartSparklineInstance) {
        chartSparklineInstance.destroy();
    }

    const mesesExtenso = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

    chartSparklineInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'Meta',
                    data: dataMeta,
                    borderColor: '#00d27a', // Linha Verde viva continua = Meta
                    borderWidth: 2.5,
                    pointRadius: 0,
                    pointHoverRadius: 5,
                    pointHoverBackgroundColor: '#00d27a',
                    pointHoverBorderColor: '#ffffff',
                    pointHoverBorderWidth: 2,
                    tension: 0.15,
                    fill: false
                },
                {
                    label: 'Faturamento',
                    data: dataFaturamento,
                    borderColor: '#2c3e50', // Linha Azul/Cinza Escura continua = Faturamento Realizado
                    borderWidth: 2.5,
                    pointRadius: 0,
                    pointHoverRadius: 5,
                    pointHoverBackgroundColor: '#2c3e50',
                    pointHoverBorderColor: '#ffffff',
                    pointHoverBorderWidth: 2,
                    tension: 0.15,
                    fill: false
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            layout: {
                padding: {
                    left: 14,
                    right: 14,
                    top: 10,
                    bottom: 10
                }
            },
            interaction: {
                mode: 'index',
                intersect: false
            },
            plugins: {
                legend: { display: false },
                tooltip: {
                    enabled: true,
                    mode: 'index',
                    intersect: false,
                    backgroundColor: '#ffffff',
                    titleColor: '#1a252f',
                    bodyColor: '#333333',
                    borderColor: '#e2e8f0',
                    borderWidth: 1,
                    padding: 12,
                    boxPadding: 6,
                    usePointStyle: true,
                    titleFont: { weight: 'bold', size: 13 },
                    bodyFont: { size: 12 },
                    callbacks: {
                        title: function(context) {
                            if (!context || !context.length) return '';
                            const idx = context[0].dataIndex;
                            return mesesExtenso[idx] || context[0].label;
                        },
                        label: function(context) {
                            let label = context.dataset.label || '';
                            const val = context.parsed.y || 0;
                            const valStr = val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
                            return ` ${label}:  ${valStr}`;
                        }
                    }
                }
            },
            scales: {
                x: {
                    display: false,
                    grid: { display: false, drawBorder: false }
                },
                y: {
                    display: false,
                    grid: { display: false, drawBorder: false }
                }
            }
        }
    });
}

// Renderiza o grafico de evolucao mensal (Faturamento Realizado, Faltante para Meta e Teto da Meta)
function renderChartEvolucaoMensal(labels, faturamentos, metas, faltantes) {
    const ctx = document.getElementById('chartEvolucaoMensal');
    if (!ctx) return;

    if (chartEvolucaoMensalInstance) {
        chartEvolucaoMensalInstance.destroy();
    }

    chartEvolucaoMensalInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'Faturamento Realizado',
                    data: faturamentos,
                    backgroundColor: '#00c853',
                    stack: 'Stack 0',
                    borderRadius: 4
                },
                {
                    label: 'Faltante para Meta',
                    data: faltantes,
                    backgroundColor: 'rgba(255, 112, 67, 0.45)',
                    borderColor: '#ff7043',
                    borderWidth: 1,
                    stack: 'Stack 0',
                    borderRadius: 4
                },
                {
                    label: 'Teto da Meta',
                    data: metas,
                    type: 'line',
                    borderColor: '#34495e',
                    borderWidth: 3,
                    borderDash: [6, 6],
                    pointBackgroundColor: '#34495e',
                    pointRadius: 4,
                    fill: false
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: {
                mode: 'index',
                intersect: false
            },
            plugins: {
                legend: {
                    display: true,
                    position: 'top',
                    labels: {
                        usePointStyle: true,
                        font: { weight: 'bold' }
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            let label = context.dataset.label || '';
                            if (label) {
                                label += ': ';
                            }
                            if (context.parsed.y !== null) {
                                label += context.parsed.y.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
                            }
                            return label;
                        }
                    }
                }
            },
            scales: {
                x: {
                    stacked: true,
                    grid: { display: false }
                },
                y: {
                    stacked: true,
                    ticks: {
                        callback: function(value) {
                            return (value / 1000).toLocaleString('pt-BR') + 'k';
                        }
                    }
                }
            }
        }
    });
}

// Carrega as filiais no filtro
function GetEmpresa() {
    api_get("/empresa/", { situacao: "A" }).then((response) => {
        const filialSelect = document.getElementById("filial");
        if (filialSelect) {
            filialSelect._defaultHTML = '<option value="">Todas as filiais</option>';
            filialSelect.innerHTML = filialSelect._defaultHTML;

            const empresasOrdenadas = response.data.sort((a, b) => a.codigo - b.codigo);
            empresasOrdenadas.forEach((empresa) => {
                const option = new Option(empresa.nome_fantasia || empresa.razao_social, empresa.codigo, false, false);
                $(filialSelect).append(option);
            });
            $(filialSelect).trigger('change.select2');
        }
    });
}

// Carrega os departamentos no filtro
function GetDepartamento() {
    api_get("/geral/departamento/").then((response) => {
        const departamentoSelect = document.getElementById("departamento");
        if (departamentoSelect) {
            departamentoSelect._defaultHTML = '<option value="">Todos os departamentos</option>';
            departamentoSelect.innerHTML = departamentoSelect._defaultHTML;

            if (response.data) {
                response.data.forEach((depto) => {
                    const id = depto.id || depto.codigo;
                    const option = new Option(depto.descricao, id, false, false);
                    $(departamentoSelect).append(option);
                });
                $(departamentoSelect).trigger('change.select2');
            }
        }
    });
}

// Carrega os vendedores no filtro
function GetVendedor() {
    api_get("/colaborador/", { limit: -1, ativo: "S" }).then((response) => {
        const vendedorSelect = document.getElementById("vendedor");
        if (vendedorSelect) {
            vendedorSelect._defaultHTML = '<option value="">Todos os vendedores</option>';
            vendedorSelect.innerHTML = vendedorSelect._defaultHTML;

            if (response.data) {
                response.data.forEach((vend) => {
                    const id = vend.id || vend.codigo;
                    const option = new Option(vend.nome || vend.razao_social, id, false, false);
                    $(vendedorSelect).append(option);
                });
                $(vendedorSelect).trigger('change.select2');
            }
        }
    });
}

// Busca os faturamentos e metas e atualiza os cards e graficos do dashboard
function carregarDashboard() {
    showLoading();

    const filial = $("#filial").val();
    const vendedor = $("#vendedor").val();
    const mes = $("#mes").val() || String(new Date().getMonth() + 1).padStart(2, '0');
    const ano = $("#ano").val() || String(new Date().getFullYear());

    $("#label-ano-grafico").text(`Ano ${ano}`);

    const mesFormatado = String(mes).padStart(2, '0');
    const dataInicial = `${ano}-${mesFormatado}-01`;
    const ultimoDia = new Date(parseInt(ano, 10), parseInt(mes, 10), 0).getDate();
    const dataFinal = `${ano}-${mesFormatado}-${String(ultimoDia).padStart(2, '0')}`;

    const anoAnterior = parseInt(ano, 10) - 1;
    const dataInicialAnoAnterior = `${anoAnterior}-${mesFormatado}-01`;
    const ultimoDiaAnoAnterior = new Date(anoAnterior, parseInt(mes, 10), 0).getDate();
    const dataFinalAnoAnterior = `${anoAnterior}-${mesFormatado}-${String(ultimoDiaAnoAnterior).padStart(2, '0')}`;

    // Parâmetros otimizados para requisições em lote à API (dashboard: 'S' ignora joins pesados no backend)
    const paramsYearFaturamento = { limit: -1, data_inicial: `${ano}-01-01`, data_final: `${ano}-12-31`, gerar_bi: 'S', dashboard: 'S' };
    if (filial) paramsYearFaturamento.filial = filial;
    if (vendedor) { paramsYearFaturamento.vend1 = vendedor; paramsYearFaturamento.vendedor = vendedor; }

    const paramsYearMeta = { data_inicial: `${ano}-01-01`, data_final: `${ano}-12-31` };
    if (filial) paramsYearMeta.filial = filial;
    if (vendedor) paramsYearMeta.vendedor = vendedor;

    const paramsPrevYear = { limit: -1, data_inicial: dataInicialAnoAnterior, data_final: dataFinalAnoAnterior, gerar_bi: 'S', dashboard: 'S' };
    if (filial) paramsPrevYear.filial = filial;
    if (vendedor) { paramsPrevYear.vend1 = vendedor; paramsPrevYear.vendedor = vendedor; }

    // Executa apenas 3 chamadas otimizadas em paralelo
    Promise.all([
        api_get('/faturamentos/', paramsYearFaturamento).catch(() => ({ data: [] })),
        api_get('/metas/', paramsYearMeta).catch(() => ({ data: [], total_meta: 0 })),
        api_get('/faturamentos/', paramsPrevYear).catch(() => ({ data: [] }))
    ]).then(([resYearFat, resYearMeta, resPrevYear]) => {
        let faturamentosYear = Array.isArray(resYearFat) ? resYearFat : (resYearFat.data || []);
        let metasYear = Array.isArray(resYearMeta) ? resYearMeta : (resYearMeta.data || []);
        let faturamentosPrevYear = Array.isArray(resPrevYear) ? resPrevYear : (resPrevYear.data || []);

        // 1. Processamento do Mês Atual
        let somaTotalNfActual = 0;
        faturamentosYear.forEach((item) => {
            const rawDate = item.DATA_SAIDA_ENTRADA || item.dt_saida_entrada || item.data_saida_entrada || item.data_entrada_saida || item.data_cadastro;
            if (rawDate) {
                const itemDateStr = String(rawDate).substring(0, 10);
                if (itemDateStr < dataInicial || itemDateStr > dataFinal) return;
            }
            if (filial && String(item.filial ?? item.FILIAL ?? '') !== String(filial)) return;
            if (vendedor && String(item.vendedor_id ?? item.vend1 ?? item.VEND1 ?? item.vendedor ?? '') !== String(vendedor)) return;
            somaTotalNfActual += parseFloat(item.total_nf ?? item.TOTAL_NF ?? 0) || 0;
        });

        // Calcula a Meta Total do Mês Selecionado (soma todos os vendedores se nenhum for selecionado, ou filtra pelo vendedor escolhido)
        let valorMeta = 0;
        metasYear.forEach((meta) => {
            if (meta.data_inicial <= dataFinal && meta.data_final >= dataInicial) {
                if (meta.vendedores && meta.vendedores.length > 0) {
                    meta.vendedores.forEach(v => {
                        if (!vendedor || String(v.lig_id_vendedor) === String(vendedor)) {
                            valorMeta += parseFloat(v.valor_meta || 0);
                        }
                    });
                }
            }
        });

        // 2. Processamento do Ano Anterior
        let somaTotalNfPrevYear = 0;
        faturamentosPrevYear.forEach((item) => {
            const rawDate = item.DATA_SAIDA_ENTRADA || item.dt_saida_entrada || item.data_saida_entrada || item.data_entrada_saida || item.data_cadastro;
            if (rawDate) {
                const itemDateStr = String(rawDate).substring(0, 10);
                if (itemDateStr < dataInicialAnoAnterior || itemDateStr > dataFinalAnoAnterior) return;
            }
            if (filial && String(item.filial ?? item.FILIAL ?? '') !== String(filial)) return;
            if (vendedor && String(item.vendedor_id ?? item.vend1 ?? item.VEND1 ?? item.vendedor ?? '') !== String(vendedor)) return;
            somaTotalNfPrevYear += parseFloat(item.total_nf ?? item.TOTAL_NF ?? 0) || 0;
        });

        // Atualiza textos do card principal
        const formatBRL = (val) => val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
        $("#card-faturamento-total").text(formatBRL(somaTotalNfActual));
        $("#card-meta-valor").text(formatBRL(valorMeta));

        const percentMeta = valorMeta > 0 ? (somaTotalNfActual / valorMeta) * 100 : 0;
        $("#card-meta-percent").text(`${percentMeta.toFixed(2)}%`);

        let percentVsPrev = 0;
        if (somaTotalNfPrevYear > 0) {
            percentVsPrev = ((somaTotalNfActual - somaTotalNfPrevYear) / somaTotalNfPrevYear) * 100;
        } else if (somaTotalNfActual > 0) {
            percentVsPrev = 100;
        }
        
        const textVsPrev = `${percentVsPrev >= 0 ? '+' : ''}${percentVsPrev.toFixed(2)}%`;
        $("#card-meta-vs-ano")
            .text(textVsPrev)
            .removeClass("text-success text-danger")
            .addClass(percentVsPrev >= 0 ? "text-success" : "text-danger");

        renderGaugeMeta(percentMeta);

        const sparkActual = [somaTotalNfActual * 0.2, somaTotalNfActual * 0.45, somaTotalNfActual * 0.75, somaTotalNfActual];
        const sparkPrev = [somaTotalNfPrevYear * 0.2, somaTotalNfPrevYear * 0.4, somaTotalNfPrevYear * 0.7, somaTotalNfPrevYear];
        renderSparklineTrend(sparkActual, sparkPrev);

        // 3. Processamento dos meses do Ano para o Gráfico Mês a Mês
        const allNomesMeses = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
        let monthlyFat = Array(12).fill(0);
        let monthlyMeta = Array(12).fill(0);
        let monthlyFaltante = Array(12).fill(0);

        // Agrupa faturamento por mês sem distorção de fuso horário
        faturamentosYear.forEach((item) => {
            const rawDate = item.DATA_SAIDA_ENTRADA || item.dt_saida_entrada || item.data_saida_entrada || item.data_entrada_saida || item.data_cadastro;
            if (!rawDate) return;
            const dateStr = String(rawDate).substring(0, 10);
            const m = parseInt(dateStr.substring(5, 7), 10) - 1;
            if (m >= 0 && m < 12) {
                if (filial && String(item.filial ?? item.FILIAL ?? '') !== String(filial)) return;
                if (vendedor && String(item.vendedor_id ?? item.vend1 ?? item.VEND1 ?? item.vendedor ?? '') !== String(vendedor)) return;
                monthlyFat[m] += parseFloat(item.total_nf ?? item.TOTAL_NF ?? 0) || 0;
            }
        });

        // Agrupa metas por mês somando todas as metas de vendedores (ou filtrando pelo selecionado)
        metasYear.forEach((meta) => {
            if (meta.vendedores && meta.vendedores.length > 0) {
                const monthStr = String(meta.data_inicial).substring(5, 7);
                const m = parseInt(monthStr, 10) - 1;
                if (m >= 0 && m < 12) {
                    meta.vendedores.forEach(v => {
                        if (!vendedor || String(v.lig_id_vendedor) === String(vendedor)) {
                            monthlyMeta[m] += parseFloat(v.valor_meta || 0);
                        }
                    });
                }
            }
        });

        // Calcula a barra do faltante para o teto da meta
        for (let i = 0; i < 12; i++) {
            if (monthlyMeta[i] > monthlyFat[i]) {
                monthlyFaltante[i] = monthlyMeta[i] - monthlyFat[i];
            } else {
                monthlyFaltante[i] = 0;
            }
        }

        // Limita os meses exibidos até o mês atual caso o ano selecionado seja o ano vigente
        const now = new Date();
        const currentYear = now.getFullYear();
        const currentMonthIndex = now.getMonth();

        let maxMonthIndex = 11;
        if (parseInt(ano, 10) === currentYear) {
            maxMonthIndex = currentMonthIndex;
        } else if (parseInt(ano, 10) > currentYear) {
            maxMonthIndex = 0;
        }

        const labelsExibidos = allNomesMeses.slice(0, maxMonthIndex + 1);
        const fatExibidos = monthlyFat.slice(0, maxMonthIndex + 1);
        const metaExibidos = monthlyMeta.slice(0, maxMonthIndex + 1);
        const faltantesExibidos = monthlyFaltante.slice(0, maxMonthIndex + 1);

        // Renderiza a sparkline do card (Linha Verde = Meta, Linha Azul/Escura = Faturamento Realizado de Janeiro até o mês atual)
        renderSparklineTrend(labelsExibidos, metaExibidos, fatExibidos);

        // Renderiza o gráfico principal de evolução mensal
        renderChartEvolucaoMensal(labelsExibidos, fatExibidos, metaExibidos, faltantesExibidos);

    }).catch((err) => {
        console.error("Erro ao carregar dashboard de vendedores:", err);
    }).finally(() => {
        hideLoading();
    });
}

function initDashboard() {
    $('.select2').select2({
        theme: 'bootstrap4',
        width: '100%'
    });

    GetEmpresa();
    GetDepartamento();
    GetVendedor();
    
    // Listeners para filtros
    $("#filial, #departamento, #vendedor, #mes, #ano").on("change", function () {
        carregarDashboard();
    });

    $("#btn-limpar").on("click", function () {
        $("#filial").val("").trigger('change.select2');
        $("#departamento").val("").trigger('change.select2');
        $("#vendedor").val("").trigger('change.select2');
        
        const now = new Date();
        const mesAtual = String(now.getMonth() + 1).padStart(2, '0');
        const anoAtual = now.getFullYear();
        
        $("#mes").val(mesAtual);
        $("#ano").val(anoAtual);
        
        carregarDashboard();
    });

    carregarDashboard();
}

document.addEventListener("DOMContentLoaded", function () {
    initDashboard();
});
