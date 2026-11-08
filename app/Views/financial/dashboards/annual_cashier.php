<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<style>
    :root {
        --primary-color: #375265;
        --secondary-color: #1f8a4c;
        --danger-color: #c2412d;
        --warning-color: #b7791f;
        --dark-color: #2b3a4a;
        --light-color: #e8eef4;
        --info-color: #4a6a82;
        --purple-color: #6b5b95;
    }

    /* Filtros */
    .filter-bar {
        background-color: white;
        border-radius: 12px;
        padding: 15px;
        margin-bottom: 20px;
        box-shadow: 0 1px 2px rgba(16, 24, 40, .06), 0 1px 3px rgba(16, 24, 40, .04);
    }

    .align-filter-items {
        display: flex;
    }

    .card-header {
        background-color: white;
        border-bottom: 1px solid rgba(0, 0, 0, 0.1);
        font-weight: 600;
        padding: 15px 20px;
        border-radius: 12px 12px 0 0 !important;
    }

    /* Tabela de Contas - Estilo Minimalista */
    .contas-card {
        background-color: white;
        border-radius: 12px;
        box-shadow: 0 1px 2px rgba(16, 24, 40, .06), 0 1px 3px rgba(16, 24, 40, .04);
        margin-bottom: 20px;
        overflow: hidden;
        position: relative;
    }

    .contas-header {
        padding: 15px 20px;
        border-bottom: 1px solid #e3e8ee;
        font-weight: 600;
        font-size: 1.1rem;
        background-color: white;
        display: flex;
        justify-content: space-between;
        align-items: center;
    }

    .ano-header {
        font-size: 0.9rem;
        font-weight: 500;
        color: #8796a5;
        background-color: #f4f6f8;
        padding: 4px 10px;
        border-radius: 4px;
        border: 1px solid #e3e8ee;
    }

    .contas-body {
        padding: 0;
        position: relative;
        overflow-x: auto;
    }

    .table-contas {
        width: 100%;
        border-collapse: collapse;
        margin: 0;
        font-family: inherit;
        min-width: 800px;
        font-size: 0.85rem;
    }

    .table-contas thead th {
        background-color: #f4f6f8;
        padding: 10px 12px;
        text-align: left;
        font-weight: 600;
        color: #5b6b7c;
        border-bottom: 1px solid #e3e8ee;
        white-space: nowrap;
        font-size: 0.85rem;
    }

    .table-contas tbody td {
        padding: 8px 12px;
        border-bottom: 1px solid #e3e8ee;
        vertical-align: top;
        font-size: 0.85rem;
    }

    .table-contas tbody tr:last-child td {
        border-bottom: none;
    }

    .toggle-btn {
        cursor: pointer;
        margin-right: 6px;
        display: inline-block;
        width: 16px;
        text-align: center;
        color: #8796a5;
        font-family: inherit;
        font-weight: bold;
        font-size: 0.8rem;
    }

    .valor-mes {
        font-weight: 500;
        text-align: right;
        white-space: nowrap;
    }

    .badge {
        text-align: center;
    }

    .badge-tipo {
        font-size: 0.7rem;
        padding: 0.3em 0.5em;
        font-weight: 600;
    }

    .hidden-row {
        display: none;
    }

    .conta-nome {
        display: flex;
        align-items: center;
    }

    .conta-codigo {
        font-variant-numeric: tabular-nums;
        margin-right: 6px;
        color: #8796a5;
        font-weight: 500;
        font-size: 0.8rem;
    }

    .table-contas tbody tr:hover {
        background-color: #f4f6f8;
    }

    .loading-overlay {
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.8);
        z-index: 9999;
        display: flex;
        justify-content: center;
        align-items: center;
        overflow: auto;
    }

    .loading-content {
        text-align: center;
        color: white;
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
    }

    .spinner-white {
        border: 4px solid rgba(255, 255, 255, 0.3);
        border-top: 4px solid #ffffff;
        border-radius: 50%;
        width: 50px;
        height: 50px;
        animation: spin 1s linear infinite;
        margin: 0 auto 20px auto;
    }

    .loading-text {
        font-size: 1.1rem;
        font-weight: 500;
        
    }

    @keyframes spin {
        0% {
            transform: rotate(0deg);
        }

        100% {
            transform: rotate(360deg);
        }
    }

    .badge-tipo {
        font-size: 0.7rem;
        padding: 0.3em 0.5em;
        font-weight: 600;
        border-radius: 0.25rem;
    }

    .badge-success {
        background-color: var(--secondary-color);
        color: white;
    }

    .badge-danger {
        background-color: var(--danger-color);
        color: white;
    }

    .conta-operacional {
        display: table-row;
    }

    .conta-operacional[style*="display: none"] {
        display: none !important;
    }

    /* Estilos para hierarquia */
    .nivel-1 {
        padding-left: 0px;
    }

    .nivel-2 {
        padding-left: 20px;
    }

    .nivel-3 {
        padding-left: 40px;
    }

    .nivel-4 {
        padding-left: 60px;
    }

    .nivel-5 {
        padding-left: 80px;
    }

    /* Fontes em negrito apenas para totalizadores */
    .conta-totalizadora {
        font-weight: 600 !important;
    }

    .conta-normal {
        font-weight: 400 !important;
    }

    .valor-positivo {
        color: var(--secondary-color);
    }

    .valor-negativo {
        color: var(--danger-color);
    }

    .sinal-conta {
        font-variant-numeric: tabular-nums;
        font-weight: bold;
        margin-left: 5px;
    }

    .sinal-credito {
        color: var(--secondary-color);
    }

    .sinal-debito {
        color: var(--danger-color);
    }

    .toggle-btn {
        cursor: pointer;
        margin-right: 6px;
        display: inline-block;
        width: 16px;
        text-align: center;
        color: #8796a5;
        font-family: inherit;
        font-weight: bold;
        flex-shrink: 0;
        font-size: 0.8rem;
    }

    .conta-codigo {
        font-variant-numeric: tabular-nums;
        margin-right: 6px;
        color: #8796a5;
        font-weight: 500;
        flex-shrink: 0;
        font-size: 0.8rem;
    }

    .conta-operacional {
        display: table-row;
    }

    .conta-operacional[style*="display: none"] {
        display: none !important;
    }

    .hidden-row {
        display: none;
    }

    /* Estilos para os meses na tabela */
    .mes-header {
        min-width: 90px;
        text-align: right;
    }

    .mes-total {
        font-weight: 600;
        background-color: #f4f6f8;
    }

    /* Estilo para a coluna de Total Anual */
    .mes-header:last-child {
        background-color: #e3e8ee !important;
        border-left: 2px solid #e3e8ee;
        font-weight: 600;
    }

    /* Destaque para a coluna de total anual */
    .valor-mes:last-child {
        font-weight: 500;
        border-left: 1px solid #e3e8ee;
    }

    /* ========== MELHORIAS PARA MOBILE ========== */
    .mobile-scroll-indicator {
        display: none;
        position: sticky;
        left: 0;
        bottom: 0;
        width: 100%;
        background: linear-gradient(to right, var(--primary-color), #2e4556);
        color: white;
        padding: 6px 12px;
        text-align: center;
        font-size: 0.8rem;
        z-index: 10;
        box-shadow: 0 -2px 10px rgba(0, 0, 0, 0.1);
    }

    .mobile-scroll-indicator i {
        margin-left: 5px;
        animation: bounce-horizontal 2s infinite;
    }

    @keyframes bounce-horizontal {

        0%,
        20%,
        50%,
        80%,
        100% {
            transform: translateX(0);
        }

        40% {
            transform: translateX(-5px);
        }

        60% {
            transform: translateX(-3px);
        }
    }

    /* Container para filial + checkbox */
    .filial-container {
        position: relative;
        display: flex;
        flex-direction: column;
        height: 100%;
    }

    .checkbox-container {
        margin-top: 10px;
        flex-shrink: 0;
        font-size: 0.8125rem;
    }

    /* Ajuste para alinhar os selects */
    .form-group {
        margin-bottom: 0;
    }

    .filter-select {
        height: 38px;
    }

    @media (max-width: 768px) {
        .mobile-scroll-indicator {
            display: block;
        }

        .nivel-1 {
            padding-left: 5px;
        }

        .nivel-2 {
            padding-left: 15px;
        }

        .nivel-3 {
            padding-left: 25px;
        }

        .nivel-4 {
            padding-left: 35px;
        }

        .nivel-5 {
            padding-left: 45px;
        }

        .conta-codigo {
            font-size: 0.75rem;
            margin-right: 4px;
        }

        .toggle-btn {
            width: 14px;
            font-size: 0.75rem;
        }

        .valor-mes {
            font-size: 0.8rem;
        }

        .table-contas thead th {
            padding: 8px 10px;
            font-size: 0.8rem;
        }

        .table-contas tbody td {
            padding: 6px 10px;
            font-size: 0.8rem;
        }

        .badge-tipo {
            font-size: 0.65rem;
            padding: 0.25em 0.4em;
        }

        .filter-bar {
            padding: 10px;
        }

        .align-filter-items {
            flex-direction: column;
            gap: 10px;
        }

        .align-filter-items .col,
        .align-filter-items .col-auto {
            width: 100%;
            margin-bottom: 0;
        }

        #btn-limpar {
            width: 100%;
        }

        .mes-header {
            min-width: 70px;
        }

        .contas-header {
            flex-direction: column;
            align-items: flex-start;
            gap: 8px;
            font-size: 1rem;
            padding: 12px 15px;
        }

        .ano-header {
            align-self: flex-end;
            margin-top: -35px;
            font-size: 0.8rem;
        }

        .switch-container {
            justify-content: flex-start;
        }

        .switch {
            width: 30px;
            /* MAIS REDUZIDO PARA MOBILE */
            height: 14px;
            /* MAIS REDUZIDO PARA MOBILE */
        }

        .slider:before {
            height: 10px;
            /* MAIS REDUZIDO PARA MOBILE */
            width: 10px;
            /* MAIS REDUZIDO PARA MOBILE */
        }

        input:checked+.slider:before {
            transform: translateX(16px);
            /* AJUSTADO */
        }

        .switch-label {
            font-size: 0.72rem;
            /* MAIS REDUZIDO PARA MOBILE */
        }

        .checkbox-container {
            margin-top: 4px;
        }
    }

    @media (max-width: 576px) {
        .contas-header {
            padding: 10px 12px;
            font-size: 0.95rem;
        }

        .mes-header {
            min-width: 60px;
            font-size: 0.75rem;
        }

        .ano-header {
            font-size: 0.75rem;
            margin-top: -30px;
        }
    }

    /* Estilo para o texto clicável */
    .conta-texto {
        flex-grow: 1;
        font-size: 0.85rem;
    }

    .conta-texto:hover {
        color: var(--primary-color);
        text-decoration: underline;
    }

    @media (max-width: 768px) {
        .conta-texto {
            padding: 6px 0;
            font-size: 0.8rem;
        }

        .toggle-btn {
            min-width: 20px;
            min-height: 20px;
            display: flex;
            align-items: center;
            justify-content: center;
        }
    }

    .conta-nome {
        display: flex;
        align-items: center;
        cursor: default;
    }

    .conta-nome .conta-texto[style*="cursor: pointer"] {
        transition: color 0.2s ease;
    }

    .conta-nome .conta-texto[style*="cursor: pointer"]:hover {
        color: var(--primary-color);
    }

    /* Destaque para totais */
    .total-row {
        background-color: #f4f6f8 !important;
        font-weight: 600;
        border-top: 2px solid #e3e8ee;
    }

    .total-row td {
        font-weight: 600;
    }

    #btn-exportar-excel {
        background-color: #1d6f42;
        border-color: #1d6f42;
        font-size: 0.85rem;
        padding: 6px 12px;
    }

    #btn-exportar-excel:hover {
        background-color: #155d35;
        border-color: #155d35;
    }

    @media (max-width: 768px) {
        #btn-exportar-excel {
            font-size: 0.8rem;
            padding: 5px 10px;
        }

        .contas-header {
            flex-direction: column;
            align-items: flex-start;
            gap: 10px;
        }

        .contas-header>div:last-child {
            align-self: flex-end;
            margin-top: -35px;
        }
    }
</style>

<div id="loading" class="loading-overlay" style="display: none;">
    <div class="loading-content">
        <div class="spinner-white"></div>
        <div class="loading-text">Carregando dados...</div>
    </div>
</div>

<div class="content-header">
    <div class="container-fluid">
        <div class="row mb-2">
            <div class="col-sm-6">
                <h1 class="m-0">Caixa Anual</h1>
            </div>
            <div class="col-sm-6">
                <ol class="breadcrumb float-sm-right">
                    <li class="breadcrumb-item"><a href="#">Home</a></li>
                    <li class="breadcrumb-item active">Caixa Anual</li>
                </ol>
            </div>
        </div>
    </div>
</div>

<div class="content">
    <div class="container-fluid">
        <div class="row mb-3">
            <div class="col-md-12">
                <!-- Barra de Filtros -->
                <div class="filter-bar">
                    <div class="row align-filter-items">
                        <!-- Container para Filial + Checkbox -->
                        <div class="col">
                            <div class="filial-container">
                                <div class="form-group mb-0">
                                    <label for="filial">Filial</label>
                                    <select class="form-control filter-select select2" id="filial" name="filiais">
                                        <option value="">Todas as filiais</option>
                                    </select>
                                </div>
                                <div class="checkbox-container">
                                    <div class="switch-container">
                                        <label class="switch">
                                            <input type="checkbox" id="todos_planos">
                                            <span class="slider"></span>
                                        </label>
                                        <span class="switch-label">Trazer todos os Planos Financeiros Ativos</span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div class="col">
                            <div class="form-group mb-0">
                                <label for="projeto">Projeto</label>
                                <select class="form-control filter-select select2" id="projeto" name="projetos">
                                    <option value="">Todos os Projetos</option>
                                </select>
                            </div>
                        </div>
                        <div class="col">
                            <div class="form-group has-error mb-0">
                                <label for="ano">Ano</label>
                                <select class="form-control filter-select" id="ano">
                                    <?php
                                    $anoAtual = date('Y');
                                    for ($i = $anoAtual - 4; $i <= $anoAtual + 2; $i++) {
                                        $selected = $i == $anoAtual ? 'selected' : '';
                                        echo "<option value='$i' $selected>$i</option>";
                                    }
                                    ?>
                                </select>
                            </div>
                        </div>
                        <div class="col-auto">
                            <div class="form-group mb-0">
                                <label for="btn-filtrar" style="opacity: 0;">&nbsp;</label>
                                <div class="d-flex align-items-end" style="height: 38px; gap: 5px;">
                                    <button class="btn btn-primary" id="btn-filtrar">
                                        <i class="fas fa-filter mr-1"></i> Filtrar
                                    </button>
                                    <button class="btn btn-secondary" id="btn-limpar">
                                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16">
                                            <path d="M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14zm0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16z" />
                                            <path d="M4.646 4.646a.5.5 0 0 1 .708 0L8 7.293l2.646-2.647a.5.5 0 0 1 .708.708L8.707 8l2.647 2.646a.5.5 0 0 1-.708.708L8 8.707l-2.646 2.647a.5.5 0 0 1-.708-.708L7.293 8 4.646 5.354a.5.5 0 0 1 0-.708z" />
                                        </svg>
                                        Limpar Filtros
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- Tabela de Planos Financeiros Anual -->
        <div class="row">
            <div class="col-12">
                <div class="contas-card">
                    <div class="contas-header">
                        <span>Planos Financeiros - Visão Anual</span>
                        <div class="ano-header" id="ano-header">
                            Ano: <?= date('Y') ?>
                        </div>
                        <button class="btn btn-success btn-sm" id="btn-exportar-excel" style="white-space: nowrap;">
                            <i class="fas fa-file-excel"></i> Exportar Excel
                        </button>
                    </div>
                    <div class="contas-body">
                        <div class="mobile-scroll-indicator">
                            <span>Arraste para o lado para ver mais meses</span>
                            <i class="fas fa-arrow-right"></i>
                        </div>
                        <table class="table-contas" id="tabela-anual">
                            <thead>
                                <tr>
                                    <th style="width: 30%">Plano Financeiro</th>
                                    <!-- Meses serão adicionados dinamicamente via JavaScript -->
                                </tr>
                            </thead>
                            <tbody>
                                <!-- Dados serão carregados dinamicamente -->
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<!-- Adicione esta linha antes do fechamento do body -->
<script src="https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js"></script>

<script>
    // Função para atualizar o header do ano
    function atualizarHeaderAno(ano) {
        const anoHeader = document.getElementById('ano-header');
        if (anoHeader) {
            const anoAtual = new Date().getFullYear();
            const mesAtual = new Date().getMonth() + 1;

            if (parseInt(ano) === anoAtual) {
                const mesesAbreviados = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
                const mesesExibidos = mesesAbreviados.slice(0, mesAtual);
                const ultimoMes = mesesExibidos[mesesExibidos.length - 1];
                anoHeader.textContent = `Ano: ${ano} (Jan-${ultimoMes})`;
            } else {
                anoHeader.textContent = `Ano: ${ano} (Jan-Dez)`;
            }
        }
    }

    // Atualizar header do ano quando a página carregar
    document.addEventListener('DOMContentLoaded', function() {
        const anoSelect = document.getElementById('ano');
        if (anoSelect) {
            atualizarHeaderAno(anoSelect.value);
        }
    });

    // Adicionar efeito de scroll na tabela para mobile
    document.addEventListener('DOMContentLoaded', function() {
        const tableContainer = document.querySelector('.contas-body');

        if (tableContainer) {
            // Adicionar listener para detectar toque na tabela (mobile)
            let touchStartX = 0;
            tableContainer.addEventListener('touchstart', function(e) {
                touchStartX = e.changedTouches[0].screenX;
            }, false);

            tableContainer.addEventListener('touchend', function(e) {
                const touchEndX = e.changedTouches[0].screenX;
                // Se o usuário deslizar horizontalmente, esconder o indicador
                if (Math.abs(touchEndX - touchStartX) > 30) {
                    const mobileIndicator = document.querySelector('.mobile-scroll-indicator');
                    if (mobileIndicator) {
                        mobileIndicator.style.opacity = '0';
                        setTimeout(() => {
                            mobileIndicator.style.display = 'none';
                        }, 300);
                    }
                }
            }, false);
        }

        // Verificar se é um dispositivo móvel
        function isMobileDevice() {
            return (typeof window.orientation !== "undefined") || (navigator.userAgent.indexOf('IEMobile') !== -1);
        }

        // Adicionar indicador de scroll para mobile
        if (isMobileDevice()) {
            const contasBody = document.querySelector('.contas-body');
            if (contasBody) {
                const scrollIndicator = document.createElement('div');
                scrollIndicator.className = 'mobile-scroll-indicator';
                scrollIndicator.innerHTML = '<span>Arraste para o lado para ver mais meses</span> <i class="fas fa-arrow-right"></i>';
                contasBody.appendChild(scrollIndicator);

                // Esconder o indicador após alguns segundos
                setTimeout(() => {
                    scrollIndicator.style.opacity = '0';
                    setTimeout(() => {
                        scrollIndicator.style.display = 'none';
                    }, 1000);
                }, 5000);
            }
        }
    });

    // Função global para o toggle (caso precise ser acessada do HTML)
    window.toggleContasAnual = function(codigoPai, btn) {
        if (event) {
            event.stopPropagation();
        }

        const todasLinhas = document.querySelectorAll(".table-contas tbody tr");
        const estaExpandido = btn.textContent === '-';

        // Encontrar todas as linhas filhas diretas
        let algumFilhoEncontrado = false;

        for (let i = 0; i < todasLinhas.length; i++) {
            const tr = todasLinhas[i];
            const codigo = tr.getAttribute("data-codigo");
            const nivelAttr = tr.getAttribute("data-nivel");

            // Verificação robusta dos atributos
            if (!codigo || !nivelAttr) {
                continue;
            }

            const nivel = parseInt(nivelAttr);
            if (isNaN(nivel)) {
                continue;
            }

            const nivelPai = codigoPai.split(".").length;

            // Verificar se é um filho direto (exatamente um nível abaixo)
            const isFilhoDireto =
                typeof codigo === 'string' &&
                codigo.startsWith(codigoPai + ".") &&
                nivel === nivelPai + 1 &&
                codigo.split(".").length === nivelPai + 1;

            if (isFilhoDireto) {
                algumFilhoEncontrado = true;

                if (estaExpandido) {
                    // Recolher: esconder esta linha e todos os seus filhos
                    tr.style.display = "none";
                    recolherFilhosRecursivamente(codigo);
                } else {
                    // Expandir: mostrar apenas os filhos diretos
                    tr.style.display = "";
                }
            }
        }

        // Atualizar o texto do botão
        if (algumFilhoEncontrado) {
            btn.textContent = estaExpandido ? "+" : "-";
        }
    };

    function recolherFilhosRecursivamente(codigoPai) {
        const todasLinhas = document.querySelectorAll(".table-contas tbody tr");

        for (let i = 0; i < todasLinhas.length; i++) {
            const tr = todasLinhas[i];
            const codigo = tr.getAttribute("data-codigo");
            const nivelAttr = tr.getAttribute("data-nivel");

            if (!codigo || !nivelAttr) {
                continue;
            }

            const nivel = parseInt(nivelAttr);
            if (isNaN(nivel)) {
                continue;
            }

            const nivelPai = codigoPai.split(".").length;

            if (typeof codigo === 'string' && codigo.startsWith(codigoPai + ".") && nivel > nivelPai) {
                tr.style.display = "none";

                const toggleBtn = tr.querySelector(".toggle-btn");
                if (toggleBtn && toggleBtn.style.visibility !== "hidden") {
                    toggleBtn.textContent = "+";
                }

                recolherFilhosRecursivamente(codigo);
            }
        }
    }
</script>

<?= $this->endSection() ?>