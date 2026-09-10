import { api_get } from "../../helpers/api/get.js";

document.addEventListener("DOMContentLoaded", function () {
    if (!sessionStorage.getItem('dashboard_recarregado')) {
        sessionStorage.setItem('dashboard_recarregado', 'true');
        window.location.reload();
    } else {
        sessionStorage.removeItem('dashboard_recarregado');
    }
});

let chartGaugeInstance = null;
let chartSparklineInstance = null;
let chartEvolucaoMensalInstance = null;
let chartFatDepartamentoInstance = null;
let chartFatVendedorInstance = null;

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

// Renderiza o grafico de barras para faturamento por departamento (horizontal se todos, vertical se um especifico)
function renderChartFatDepartamento(labels, dataValues) {
    const ctx = document.getElementById('chartFatDepartamento');
    if (!ctx) return;

    if (chartFatDepartamentoInstance) {
        chartFatDepartamentoInstance.destroy();
    }

    const isSingleDepartment = labels.length === 1;

    const backgroundColors = [
        '#516480', '#2ecc71', '#9b59b6', '#f39c12',
        '#e67e22', '#3498db', '#1abc9c', '#e74c3c'
    ];

    chartFatDepartamentoInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: 'Faturamento',
                data: dataValues,
                backgroundColor: backgroundColors.slice(0, Math.max(labels.length, 1)),
                borderRadius: 6,
                borderWidth: 0
            }]
        },
        options: {
            indexAxis: isSingleDepartment ? 'x' : 'y',
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const val = isSingleDepartment ? (context.parsed.y || 0) : (context.parsed.x || 0);
                            return ' Faturamento: ' + val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
                        }
                    }
                }
            },
            scales: isSingleDepartment ? {
                x: {
                    grid: { display: false },
                    ticks: { font: { size: 11, weight: '600' } }
                },
                y: {
                    grid: { color: 'rgba(0, 0, 0, 0.05)' },
                    ticks: {
                        callback: function(value) {
                            return (value / 1000).toLocaleString('pt-BR') + 'k';
                        }
                    }
                }
            } : {
                x: {
                    grid: { color: 'rgba(0, 0, 0, 0.05)' },
                    ticks: {
                        callback: function(value) {
                            return (value / 1000).toLocaleString('pt-BR') + 'k';
                        }
                    }
                },
                y: {
                    grid: { display: false },
                    ticks: { font: { size: 11, weight: '600' } }
                }
            }
        }
    });
}

// Renderiza o gráfico de barras verticais para faturamento por vendedor
function renderChartFatVendedor(labels, dataValues, isVendorSelected = false) {
    const ctx = document.getElementById('chartFatVendedor');
    if (!ctx) return;

    const wrapper = document.getElementById('wrapperFatVendedor');
    if (wrapper) {
        // Define a largura mínima do container para rolagem horizontal caso existam múltiplos vendedores
        if (!isVendorSelected && labels.length > 5) {
            wrapper.style.width = (labels.length * 40) + 'px';
        } else {
            wrapper.style.width = '100%';
        }
    }

    if (chartFatVendedorInstance) {
        chartFatVendedorInstance.destroy();
    }

    chartFatVendedorInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: 'Faturamento',
                data: dataValues,
                backgroundColor: '#2ecc71',
                borderRadius: 6,
                borderWidth: 0
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        title: function(context) {
                            if (!context || !context.length) return '';
                            return context[0].label || '';
                        },
                        label: function(context) {
                            const val = context.parsed.y || 0;
                            return ' Faturamento: ' + val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
                        }
                    }
                }
            },
            scales: {
                x: {
                    grid: { display: false },
                    ticks: {
                        display: isVendorSelected,
                        font: { size: 10, weight: '600' },
                        maxRotation: 45,
                        minRotation: 0
                    }
                },
                y: {
                    grid: { color: 'rgba(0, 0, 0, 0.05)' },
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
        if (filialSelect && response && Array.isArray(response.data)) {
            filialSelect._defaultHTML = '<option value="">Todas as filiais</option>';
            filialSelect.innerHTML = filialSelect._defaultHTML;

            const empresasOrdenadas = [...response.data].sort((a, b) => (a.codigo || 0) - (b.codigo || 0));
            empresasOrdenadas.forEach((empresa) => {
                const option = new Option(empresa.nome_fantasia || empresa.razao_social, empresa.codigo, false, false);
                $(filialSelect).append(option);
            });
            $(filialSelect).trigger('change.select2');
        }
    }).catch(err => console.error("Erro ao buscar empresas:", err));
}

// Carrega os departamentos no filtro em ordem alfabética
function GetDepartamento() {
    api_get("/geral/departamento/").then((response) => {
        const departamentoSelect = document.getElementById("departamento");
        if (departamentoSelect && response && Array.isArray(response.data)) {
            const user = window.currentUser || {};
            const isSupervisor = user.isSupervisor === true || String(user.supervisor || '').toUpperCase() === 'S';
            const canViewOther = isSupervisor || user.canViewOtherSellers !== false;

            if (!canViewOther) {
                departamentoSelect._defaultHTML = '';
            } else {
                departamentoSelect._defaultHTML = '<option value="">Todos os departamentos</option>';
            }
            departamentoSelect.innerHTML = departamentoSelect._defaultHTML;

            const deptosOrdenados = [...response.data].sort((a, b) =>
                (a.descricao || '').localeCompare(b.descricao || '', 'pt-BR', { sensitivity: 'base' })
            );

            deptosOrdenados.forEach((depto) => {
                const id = depto.id || depto.codigo;
                const option = new Option(depto.descricao, id, false, false);
                $(departamentoSelect).append(option);
            });
            
            if (window._meuDeptoTravado) {
                $(departamentoSelect).val(window._meuDeptoTravado);
                $(departamentoSelect).prop("disabled", true);
            }
            
            $(departamentoSelect).trigger('change.select2');
        }
    }).catch(err => console.error("Erro ao buscar departamentos:", err));
}

// Carrega os vendedores no filtro filtrando por departamento e ordenados alfabeticamente
function GetVendedor(departamentoId = "") {
    const user = window.currentUser || {};
    const isSupervisor = user.isSupervisor === true || String(user.supervisor || '').toUpperCase() === 'S';
    const canViewOther = isSupervisor || user.canViewOtherSellers !== false;
    const currentUserId = user.id ? String(user.id) : null;

    const params = { limit: -1, ativo: "S" };
    if (departamentoId) {
        params.departamento_id = departamentoId;
    }

    api_get("/colaborador/", params).then((response) => {
        const vendedorSelect = document.getElementById("vendedor");
        if (!vendedorSelect) return;

        // Se for vendedor comum sem permissão de supervisor ou ver outros vendedores, restringe o filtro apenas a ele
        if (!canViewOther && currentUserId) {
            vendedorSelect.innerHTML = '';
            let vNome = "Meu Faturamento";
            let meuDepto = null;
            if (response && Array.isArray(response.data)) {
                const me = response.data.find(v => String(v.id || v.codigo) === currentUserId);
                if (me) {
                    vNome = me.apelido || me.nome || me.razao_social || vNome;
                    meuDepto = me.departamento_id || me.depart || me.centro_custo || me.setor;
                }
            }
            const option = new Option(vNome, currentUserId, true, true);
            $(vendedorSelect).append(option);
            $(vendedorSelect).prop("disabled", true);
            $(vendedorSelect).trigger('change.select2');
            
            if (meuDepto) {
                window._meuDeptoTravado = meuDepto;
                const depSelect = document.getElementById("departamento");
                if (depSelect) {
                    const currentVal = $(depSelect).val();
                    if (currentVal != meuDepto) {
                        $(depSelect).val(meuDepto).trigger('change.select2');
                    }
                    $(depSelect).prop("disabled", true);
                }
            }
            
            return;
        }

        // Se for supervisor = S ou tiver permissão completa, libera todos os vendedores no filtro
        if (response && Array.isArray(response.data)) {
            const valorAtual = $(vendedorSelect).val();
            vendedorSelect._defaultHTML = '<option value="">Todos os vendedores</option>';
            vendedorSelect.innerHTML = vendedorSelect._defaultHTML;

            const vendedoresOrdenados = [...response.data].sort((a, b) => {
                const nomeA = a.apelido || a.nome || a.razao_social || '';
                const nomeB = b.apelido || b.nome || b.razao_social || '';
                return nomeA.localeCompare(nomeB, 'pt-BR', { sensitivity: 'base' });
            });

            vendedoresOrdenados.forEach((vend) => {
                const id = vend.id || vend.codigo;
                const option = new Option(vend.apelido || vend.nome || vend.razao_social, id, false, false);
                $(vendedorSelect).append(option);
            });
            $(vendedorSelect).val(valorAtual || "");
            $(vendedorSelect).trigger('change.select2');
        }
    }).catch(err => console.error("Erro ao buscar vendedores:", err));
}

// Busca os faturamentos e metas e atualiza os cards e graficos do dashboard
function carregarDashboard() {
    showLoading();

    const user = window.currentUser || {};
    const isSupervisor = user.isSupervisor === true || String(user.supervisor || '').toUpperCase() === 'S';
    const canViewOther = isSupervisor || user.canViewOtherSellers !== false;
    const currentUserId = user.id ? String(user.id) : null;

    const filial = $("#filial").val();
    const departamento = $("#departamento").val();
    let vendedor = $("#vendedor").val();

    // Se o usuário for vendedor e NÃO for supervisor nem tiver permissão, força os dados ao seu ID
    if (!canViewOther && currentUserId) {
        vendedor = currentUserId;
    }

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

    // Obtem a lista de IDs dos vendedores a considerar no filtro
    let getVendedoresPromise;
    if (!canViewOther && currentUserId) {
        getVendedoresPromise = Promise.resolve([currentUserId]);
    } else if (vendedor) {
        getVendedoresPromise = Promise.resolve([String(vendedor)]);
    } else if (departamento) {
        getVendedoresPromise = api_get("/colaborador/", { departamento_id: departamento, ativo: "S", limit: -1 })
            .then(res => (res && Array.isArray(res.data) ? res.data : []).map(v => String(v.id || v.codigo)))
            .catch(() => []);
    } else {
        getVendedoresPromise = Promise.resolve(null);
    }

    return getVendedoresPromise.then((vendedoresIds) => {
        // Parâmetros otimizados utilizando agregação direta no banco de dados
        const paramsYearFaturamento = { data_inicial: `${ano}-01-01`, data_final: `${ano}-12-31`, gerar_bi: 'S', resumo_mensal: 'S', cli_for: 'C' };
        if (filial) paramsYearFaturamento.filial = filial;
        if (vendedoresIds !== null) {
            const vendVal = vendedoresIds.length > 0 ? vendedoresIds.join(',') : '-1';
            paramsYearFaturamento.vend1 = vendVal;
            paramsYearFaturamento.vendedor = vendVal;
        }

        const paramsYearMeta = { data_inicial: `${ano}-01-01`, data_final: `${ano}-12-31` };
        if (filial) paramsYearMeta.filial = filial;
        if (vendedoresIds !== null) {
            paramsYearMeta.vendedor = vendedoresIds.length > 0 ? vendedoresIds.join(',') : '-1';
        }

        const paramsPrevYear = { data_inicial: `${anoAnterior}-01-01`, data_final: `${anoAnterior}-12-31`, gerar_bi: 'S', resumo_mensal: 'S', cli_for: 'C' };
        if (filial) paramsPrevYear.filial = filial;
        if (vendedoresIds !== null) {
            const vendVal = vendedoresIds.length > 0 ? vendedoresIds.join(',') : '-1';
            paramsPrevYear.vend1 = vendVal;
            paramsPrevYear.vendedor = vendVal;
        }

        const paramsMonthVendFat = { data_inicial: dataInicial, data_final: dataFinal, gerar_bi: 'S', resumo_vendedor: 'S', cli_for: 'C' };
        if (filial) paramsMonthVendFat.filial = filial;
        if (vendedoresIds !== null) {
            const vendVal = vendedoresIds.length > 0 ? vendedoresIds.join(',') : '-1';
            paramsMonthVendFat.vend1 = vendVal;
            paramsMonthVendFat.vendedor = vendVal;
        }

        const paramsMonthClientFat = { data_inicial: dataInicial, data_final: dataFinal, gerar_bi: 'S', resumo_cliente: 'S', cli_for: 'C' };
        if (filial) paramsMonthClientFat.filial = filial;
        if (vendedoresIds !== null) {
            const vendVal = vendedoresIds.length > 0 ? vendedoresIds.join(',') : '-1';
            paramsMonthClientFat.vend1 = vendVal;
            paramsMonthClientFat.vendedor = vendVal;
        }

        // Executa as chamadas otimizadas em paralelo
        return Promise.all([
            api_get('/faturamentos/', paramsYearFaturamento).catch(() => ({ data: [] })),
            api_get('/metas/', paramsYearMeta).catch(() => ({ data: [], total_meta: 0 })),
            api_get('/faturamentos/', paramsPrevYear).catch(() => ({ data: [] })),
            api_get('/geral/departamento/').catch(() => ({ data: [] })),
            api_get('/colaborador/', { limit: -1, ativo: 'S' }).catch(() => ({ data: [] })),
            api_get('/faturamentos/', paramsMonthVendFat).catch(() => ({ data: [] })),
            api_get('/faturamentos/', paramsMonthClientFat).catch(() => ({ data: [] }))
        ]).then(([resYearFat, resYearMeta, resPrevYear, resDeptos, resColabs, resMonthVendFat, resMonthClientFat]) => {
            try {
                const getDataArray = (res) => (res && Array.isArray(res.data) ? res.data : (Array.isArray(res) ? res : []));

                const faturamentosYear = getDataArray(resYearFat);
                const metasYear = getDataArray(resYearMeta);
                const faturamentosPrevYear = getDataArray(resPrevYear);
                const deptosList = getDataArray(resDeptos);
                const colabsList = getDataArray(resColabs);
                const vendFatList = getDataArray(resMonthVendFat);
                const clientFatList = getDataArray(resMonthClientFat);

                // 1. Processamento do Mês Atual obtido da busca sumarizada
                let somaTotalNfActual = 0;
                const mesChaveAtual = `${ano}-${mesFormatado}`;
                const itemMesAtual = faturamentosYear.find(item => item.mes === mesChaveAtual);
                if (itemMesAtual) {
                    somaTotalNfActual = parseFloat(itemMesAtual.total_nf || 0) || 0;
                }

                // Calcula a Meta Total do Mês Selecionado (soma os vendedores filtrados ou todos caso nenhum seja filtrado)
                let valorMeta = 0;
                metasYear.forEach((meta) => {
                    if (meta.data_inicial <= dataFinal && meta.data_final >= dataInicial) {
                        if (meta.vendedores && meta.vendedores.length > 0) {
                            meta.vendedores.forEach(v => {
                                if (vendedoresIds === null || vendedoresIds.includes(String(v.lig_id_vendedor))) {
                                    valorMeta += parseFloat(v.valor_meta || 0);
                                }
                            });
                        }
                    }
                });

                // 2. Processamento do Ano Anterior para o mesmo mês selecionado
                let somaTotalNfPrevYear = 0;
                const mesChavePrevYear = `${anoAnterior}-${mesFormatado}`;
                const itemMesPrevYear = faturamentosPrevYear.find(item => item.mes === mesChavePrevYear);
                if (itemMesPrevYear) {
                    somaTotalNfPrevYear = parseFloat(itemMesPrevYear.total_nf || 0) || 0;
                }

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

                // 3. Processamento do Card Clientes Atendidos (Contagem única de clientes)
                let countClientesAtual = itemMesAtual ? (parseInt(itemMesAtual.total_clientes || itemMesAtual.TOTAL_CLIENTES || 0, 10) || 0) : 0;
                if (countClientesAtual === 0 && clientFatList.length > 0) {
                    countClientesAtual = clientFatList.length;
                }
                $("#card-clientes-total").text(countClientesAtual.toLocaleString('pt-BR'));

                // Comparativo de Clientes vs. Mês Anterior
                const mesInt = parseInt(mes, 10);
                let itemMesAnterior = null;
                if (mesInt > 1) {
                    const mesAntNum = String(mesInt - 1).padStart(2, '0');
                    itemMesAnterior = faturamentosYear.find(item => item.mes === `${ano}-${mesAntNum}`);
                } else {
                    itemMesAnterior = faturamentosPrevYear.find(item => item.mes === `${anoAnterior}-12`);
                }
                const countClientesMesAnterior = itemMesAnterior ? (parseInt(itemMesAnterior.total_clientes || itemMesAnterior.TOTAL_CLIENTES || 0, 10) || 0) : 0;

                let percentClientesVsMes = 0;
                if (countClientesMesAnterior > 0) {
                    percentClientesVsMes = ((countClientesAtual - countClientesMesAnterior) / countClientesMesAnterior) * 100;
                } else if (countClientesAtual > 0) {
                    percentClientesVsMes = 100;
                }
                $("#card-clientes-vs-mes")
                    .text(`${percentClientesVsMes >= 0 ? '+' : ''}${percentClientesVsMes.toFixed(2)}%`)
                    .removeClass("text-success text-danger")
                    .addClass(percentClientesVsMes >= 0 ? "text-success" : "text-danger");

                // Comparativo de Clientes vs. Ano Anterior (Mesmo Mês)
                const countClientesAnoAnterior = itemMesPrevYear ? (parseInt(itemMesPrevYear.total_clientes || itemMesPrevYear.TOTAL_CLIENTES || 0, 10) || 0) : 0;
                let percentClientesVsAno = 0;
                if (countClientesAnoAnterior > 0) {
                    percentClientesVsAno = ((countClientesAtual - countClientesAnoAnterior) / countClientesAnoAnterior) * 100;
                } else if (countClientesAtual > 0) {
                    percentClientesVsAno = 100;
                }
                $("#card-clientes-vs-ano")
                    .text(`${percentClientesVsAno >= 0 ? '+' : ''}${percentClientesVsAno.toFixed(2)}%`)
                    .removeClass("text-success text-danger")
                    .addClass(percentClientesVsAno >= 0 ? "text-success" : "text-danger");

                renderGaugeMeta(percentMeta);

                // 4. Processamento dos meses do Ano para o Gráfico Mês a Mês
                const allNomesMeses = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
                let monthlyFat = Array(12).fill(0);
                let monthlyMeta = Array(12).fill(0);
                let monthlyFaltante = Array(12).fill(0);

                // Agrupa faturamento por mês diretamente dos dados sumarizados pela API
                faturamentosYear.forEach((item) => {
                    if (item.mes) {
                        const m = parseInt(item.mes.substring(5, 7), 10) - 1;
                        if (m >= 0 && m < 12) {
                            monthlyFat[m] = parseFloat(item.total_nf || 0) || 0;
                        }
                    }
                });

                // Agrupa metas por mês somando todas as metas dos vendedores filtrados
                metasYear.forEach((meta) => {
                    if (meta.vendedores && meta.vendedores.length > 0) {
                        const monthStr = String(meta.data_inicial).substring(5, 7);
                        const m = parseInt(monthStr, 10) - 1;
                        if (m >= 0 && m < 12) {
                            meta.vendedores.forEach(v => {
                                if (vendedoresIds === null || vendedoresIds.includes(String(v.lig_id_vendedor))) {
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

                renderSparklineTrend(labelsExibidos, metaExibidos, fatExibidos);
                renderChartEvolucaoMensal(labelsExibidos, fatExibidos, metaExibidos, faltantesExibidos);

                // 5. Processamento de Faturamento por Departamento e por Vendedor
                const colabDeptMap = {};
                const colabNomeMap = {};
                if (Array.isArray(colabsList)) {
                    colabsList.forEach(c => {
                        const id = String(c.id || c.codigo || '');
                        if (id) {
                            const dept = c.departamento_id || c.depart || c.centro_custo || c.setor;
                            colabDeptMap[id] = (dept && String(dept) !== '0') ? String(dept) : null;
                            colabNomeMap[id] = c.nome || c.apelido || c.razao_social || `Vendedor ${id}`;
                        }
                    });
                }

                const deptNomeMap = {};
                if (Array.isArray(deptosList)) {
                    deptosList.forEach(d => {
                        const id = String(d.id || d.codigo || '');
                        if (id) {
                            deptNomeMap[id] = d.descricao;
                        }
                    });
                }

                const fatByDept = {};
                const fatByVend = {};

                if (Array.isArray(vendFatList)) {
                    vendFatList.forEach(item => {
                        const vendId = String(item.vendedor_id || item.VEND1 || item.vendedor || item.VENDEDOR || '');
                        const total = parseFloat(item.total_nf || item.TOTAL_NF || 0) || 0;
                        if (vendId && vendId !== '0' && total > 0) {
                            fatByVend[vendId] = (fatByVend[vendId] || 0) + total;
                            const deptId = colabDeptMap[vendId];
                            if (deptId) {
                                fatByDept[deptId] = (fatByDept[deptId] || 0) + total;
                            }
                        }
                    });
                }

                let labelsDept = [];
                let valuesDept = [];

                let deptoFiltro = departamento;
                if (!canViewOther && currentUserId) {
                    const userDept = colabDeptMap[currentUserId];
                    if (userDept) {
                        deptoFiltro = userDept;
                    }
                }

                if (deptoFiltro && deptNomeMap[String(deptoFiltro)]) {
                    const deptIdStr = String(deptoFiltro);
                    labelsDept.push(deptNomeMap[deptIdStr]);
                    valuesDept.push(fatByDept[deptIdStr] || 0);
                } else {
                    deptosList.forEach(d => {
                        const deptIdStr = String(d.id || d.codigo || '');
                        labelsDept.push(d.descricao);
                        valuesDept.push(fatByDept[deptIdStr] || 0);
                    });
                }
                renderChartFatDepartamento(labelsDept, valuesDept);

                let labelsVend = [];
                let valuesVend = [];
                Object.keys(fatByVend).forEach(vId => {
                    labelsVend.push(colabNomeMap[vId] || `Vend ${vId}`);
                    valuesVend.push(fatByVend[vId]);
                });
                renderChartFatVendedor(labelsVend, valuesVend, !!vendedor);

                // Renderiza a Tabela de Curva ABC por Cliente
                renderTabelaCurvaABC(clientFatList);
            } catch (renderErr) {
                console.error("Erro durante a renderização do dashboard:", renderErr);
            }
        });
    }).catch((err) => {
        console.error("Erro ao carregar dashboard de vendedores:", err);
    }).finally(() => {
        hideLoading();
    });
}

// Guarda os dados processados da curva ABC e estado da paginação
let abcClientesProcessados = [];
let abcCurrentPage = 1;
let abcPageSize = 15;

// Renderiza a página atual da tabela da Curva ABC
function renderPaginaCurvaABC() {
    const tbody = $("#table-curva-abc tbody");
    if (!tbody.length) return;

    const total = abcClientesProcessados.length;
    abcPageSize = parseInt($("#select-abc-limit").val() || abcPageSize, 10);
    const totalPages = Math.ceil(total / abcPageSize) || 1;

    if (abcCurrentPage > totalPages) abcCurrentPage = totalPages;
    if (abcCurrentPage < 1) abcCurrentPage = 1;

    const start = (abcCurrentPage - 1) * abcPageSize;
    const end = Math.min(start + abcPageSize, total);
    const pageItems = abcClientesProcessados.slice(start, end);

    if (total === 0) {
        tbody.html('<tr><td colspan="6" class="text-center text-muted py-4">Nenhum registro encontrado para o período.</td></tr>');
        $("#info-paginacao-abc").text("Mostrando 0 a 0 de 0 registros");
        $("#paginacao-abc").html('');
        return;
    }

    let htmlRows = '';
    pageItems.forEach((item) => {
        htmlRows += `
            <tr>
                <td class="text-center font-weight-bold text-muted">${item.rank}º</td>
                <td><span class="badge badge-light border">${item.codigo}</span></td>
                <td class="font-weight-bold text-dark">${item.nome}</td>
                <td class="text-right font-weight-bold text-dark">${item.fatFormatado}</td>
                <td class="text-right text-muted">${item.pctFormatado}</td>
                <td class="text-center">
                    <span class="badge ${item.badgeClass} px-3 py-1 font-weight-bold" style="font-size: 0.85rem;">${item.classeABC}</span>
                </td>
            </tr>
        `;
    });

    tbody.html(htmlRows);

    // Atualiza texto informativo de paginação
    $("#info-paginacao-abc").text(`Mostrando ${start + 1} a ${end} de ${total} registros`);

    // Monta botões da paginação
    let paginationHtml = '';

    paginationHtml += `
        <li class="page-item ${abcCurrentPage === 1 ? 'disabled' : ''}">
            <a class="page-link btn-paginacao-abc" href="javascript:void(0);" data-page="${abcCurrentPage - 1}">Anterior</a>
        </li>
    `;

    const maxVisiblePages = 5;
    let startPage = Math.max(1, abcCurrentPage - 2);
    let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);
    if (endPage - startPage < maxVisiblePages - 1) {
        startPage = Math.max(1, endPage - maxVisiblePages + 1);
    }

    if (startPage > 1) {
        paginationHtml += `<li class="page-item"><a class="page-link btn-paginacao-abc" href="javascript:void(0);" data-page="1">1</a></li>`;
        if (startPage > 2) {
            paginationHtml += `<li class="page-item disabled"><span class="page-link">...</span></li>`;
        }
    }

    for (let p = startPage; p <= endPage; p++) {
        paginationHtml += `
            <li class="page-item ${p === abcCurrentPage ? 'active' : ''}">
                <a class="page-link btn-paginacao-abc" href="javascript:void(0);" data-page="${p}">${p}</a>
            </li>
        `;
    }

    if (endPage < totalPages) {
        if (endPage < totalPages - 1) {
            paginationHtml += `<li class="page-item disabled"><span class="page-link">...</span></li>`;
        }
        paginationHtml += `<li class="page-item"><a class="page-link btn-paginacao-abc" href="javascript:void(0);" data-page="${totalPages}">${totalPages}</a></li>`;
    }

    paginationHtml += `
        <li class="page-item ${abcCurrentPage === totalPages ? 'disabled' : ''}">
            <a class="page-link btn-paginacao-abc" href="javascript:void(0);" data-page="${abcCurrentPage + 1}">Próximo</a>
        </li>
    `;

    $("#paginacao-abc").html(paginationHtml);
}

// Prepara e calcula os dados da Curva ABC de Faturamento por Cliente
function renderTabelaCurvaABC(clientesData) {
    if (!clientesData || clientesData.length === 0) {
        abcClientesProcessados = [];
        abcCurrentPage = 1;
        $("#total-abc-faturamento").text("R$ 0,00");
        $("#total-abc-porcentagem").text("0,00%");
        renderPaginaCurvaABC();
        return;
    }

    // Ordena do maior faturamento para o menor
    const ordenados = [...clientesData].sort((a, b) => (parseFloat(b.total_nf || b.TOTAL_NF || 0) - parseFloat(a.total_nf || a.TOTAL_NF || 0)));

    // Calcula o faturamento total acumulado para definir as faixas ABC
    const totalFaturamento = ordenados.reduce((acc, curr) => acc + (parseFloat(curr.total_nf || curr.TOTAL_NF || 0) || 0), 0);
    const fatTotalFormatado = totalFaturamento.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    
    $("#total-abc-faturamento").text(fatTotalFormatado);
    $("#total-abc-porcentagem").text(totalFaturamento > 0 ? "100,00%" : "0,00%");

    let acumulado = 0;
    abcClientesProcessados = ordenados.map((item, index) => {
        const rank = index + 1;
        const totalNf = parseFloat(item.total_nf || item.TOTAL_NF || 0) || 0;
        const percentual = totalFaturamento > 0 ? (totalNf / totalFaturamento) * 100 : 0;
        
        acumulado += percentual;

        // Classificação Curva ABC (A: até 80%, B: de 80.01% a 95%, C: acima de 95%)
        let classeABC = 'C';
        let badgeClass = 'badge-secondary';

        if (acumulado <= 80.001 || (index === 0 && percentual > 0)) {
            classeABC = 'A';
            badgeClass = 'badge-success';
        } else if (acumulado <= 95.001) {
            classeABC = 'B';
            badgeClass = 'badge-warning';
        } else {
            classeABC = 'C';
            badgeClass = 'badge-secondary';
        }

        const codigo = item.codigo_cliente || item.CODIGO_CLI_FOR || item.codigo || '-';
        const nome = item.nome_cliente || item.NOME_CLIENTE || item.NOME || item.nome || `Cliente ${codigo}`;
        const fatFormatado = totalNf.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
        const pctFormatado = percentual.toFixed(2) + '%';

        return {
            rank,
            codigo,
            nome,
            totalNf,
            fatFormatado,
            pctFormatado,
            classeABC,
            badgeClass
        };
    });

    abcCurrentPage = 1;
    renderPaginaCurvaABC();
}

function initDashboard() {
    $('.select2').select2({
        theme: 'bootstrap4',
        width: '100%'
    });

    GetEmpresa();
    GetDepartamento();
    GetVendedor();
    
    // Listener para o filtro de departamento para atualizar a lista de vendedores (sem recarga automática)
    $("#departamento").on("change", function () {
        const departamentoId = $(this).val();
        GetVendedor(departamentoId);
    });

    // Botão Filtrar
    $("#btn-filtrar").on("click", function () {
        carregarDashboard();
    });

    // Permite filtrar ao pressionar Enter nos filtros
    $("#filial, #departamento, #vendedor, #mes, #ano").on("keydown", function (e) {
        if (e.key === "Enter" || e.keyCode === 13) {
            e.preventDefault();
            carregarDashboard();
        }
    });

    // Listeners para alteração da quantidade por página e cliques da paginação da Curva ABC
    $("#select-abc-limit").on("change", function () {
        abcPageSize = parseInt($(this).val(), 10) || 15;
        abcCurrentPage = 1;
        renderPaginaCurvaABC();
    });

    $(document).on("click", ".btn-paginacao-abc", function (e) {
        e.preventDefault();
        const page = parseInt($(this).attr("data-page"), 10);
        if (!isNaN(page) && page !== abcCurrentPage) {
            abcCurrentPage = page;
            renderPaginaCurvaABC();
        }
    });

    $("#btn-limpar").on("click", function () {
        const user = window.currentUser || {};
        const isSupervisor = user.isSupervisor === true || String(user.supervisor || '').toUpperCase() === 'S';
        const canViewOther = isSupervisor || user.canViewOtherSellers !== false;
        const currentUserId = user.id ? String(user.id) : null;

        $("#filial").val("").trigger('change.select2');
        $("#departamento").val("").trigger('change.select2');
        
        if (canViewOther) {
            GetVendedor("");
            $("#vendedor").val("").trigger('change.select2');
        } else if (currentUserId) {
            $("#vendedor").val(currentUserId).trigger('change.select2');
        }
        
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
    Swal.fire({
        title: 'Verificando...',
        text: 'Aguarde enquanto verificamos sua permissão.',
        allowOutsideClick: false,
        didOpen: () => { Swal.showLoading(); }
    });

    fetch(api_url + '/dashboard_permissoes/vendedores', { method: 'GET', headers: headers })
    .then(async (response) => {
        if (!response.ok) {
            const data = await response.json();
            throw new Error(data.message || 'Sem permissão');
        }
        return response.json();
    })
    .then(() => {
        Swal.close();
        initDashboard();
    })
    .catch((error) => {
        Swal.fire({ icon: 'error', title: 'Acesso Negado', html: error.message, allowOutsideClick: false })
        .then(() => { location.href = base_url + 'sales/dashboard'; });
    });
});