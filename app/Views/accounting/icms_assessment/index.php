<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Apuração do ICMS</h1>
                <p>Registro de apuração do ICMS do mês, a partir do espelho fiscal: valores das notas por CFOP, em entradas e saídas, com os créditos, os débitos e o saldo.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-apuracao-do-icms', 'a apuração do ICMS') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF (livro)</a>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-icms" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group">
                        <label for="filtro_filial" class="obrigatorio">Empresa</label>
                        <select id="filtro_filial" class="form-control"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_competencia" class="obrigatorio">Competência</label>
                        <input type="month" id="filtro_competencia" class="form-control" min="1990-01" max="2099-12">
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="filtro_livro">Livro nº</label>
                        <input type="number" id="filtro_livro" class="form-control" min="0" max="999999" step="1" inputmode="numeric" placeholder="—">
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="CFOP ou natureza da operação">
                        </div>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar aos filtros padrão">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
            </div>
        </div>

        <div class="alert alert-warning d-none mb-3" id="alerta_icms" role="alert"></div>
        <div class="alert alert-warning d-none mb-3" id="aviso_espelho" role="status"></div>
        <div class="alert alert-info d-none mb-3" id="aviso_rateio" role="status"></div>

        <div class="card tn-card-grid">
            <div class="card-body">
                <div class="row mb-3 mx-0 px-2 pt-3" id="cabecalho_icms">
                    <div class="col-6 col-lg-3">
                        <div class="text-muted small">Créditos (entradas)</div>
                        <div id="icms_creditos" class="grid-numero">—</div>
                    </div>
                    <div class="col-6 col-lg-3">
                        <div class="text-muted small">Débitos (saídas)</div>
                        <div id="icms_debitos" class="grid-numero">—</div>
                    </div>
                    <div class="col-6 col-lg-3">
                        <div class="text-muted small" id="icms_saldo_rotulo">Saldo</div>
                        <div id="icms_saldo" class="grid-numero">—</div>
                    </div>
                    <div class="col-6 col-lg-3">
                        <div class="text-muted small">Notas na competência</div>
                        <div id="icms_notas" class="grid-numero">—</div>
                    </div>
                </div>
                <h2 class="h6 text-uppercase text-muted px-2 mb-2">Entradas</h2>
                <div id="grid_entradas" class="mb-4"></div>
                <h2 class="h6 text-uppercase text-muted px-2 mb-2">Saídas</h2>
                <div id="grid_saidas" class="mb-2"></div>
                <div id="bloco_outros" class="d-none mt-4">
                    <h2 class="h6 text-uppercase text-muted px-2 mb-2">CFOP não identificado</h2>
                    <p class="ajuda px-2">Notas com CFOP vazio ou que não começa por 1, 2, 3, 5, 6 ou 7: não entram nos créditos nem nos débitos. Confira o CFOP dessas notas.</p>
                    <div id="grid_outros"></div>
                </div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
