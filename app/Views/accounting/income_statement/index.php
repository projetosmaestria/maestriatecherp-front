<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>DRE contábil</h1>
                <p>O resultado da empresa pelos lançamentos contábeis, ao lado do mesmo período do ano anterior. Clique numa linha para ver as contas dela.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-dre-contabil', 'o DRE contábil') ?>
                <a class="btn btn-outline-secondary" href="<?= base_url('accounting/income_statement_lines') ?>" <?= bloqueio_permissao('167.06') ?>>
                    <i class="fas fa-stream mr-1"></i> Configurar as linhas
                </a>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>DRE em PDF</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('166.01', 'data-aviso-razao') ?>>
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-dre" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_filial" class="obrigatorio">Empresa</label>
                        <select id="filtro_filial" class="form-control"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_periodo">Período</label>
                        <select id="filtro_periodo" class="form-control" data-segmentos>
                            <option value="mes">Mês</option>
                            <option value="acumulado">Acumulado</option>
                            <option value="anual">Ano</option>
                        </select>
                    </div>
                    <div class="form-group" id="grupo_competencia">
                        <label for="filtro_competencia" class="obrigatorio" id="rotulo_competencia">Até o mês</label>
                        <input type="month" id="filtro_competencia" class="form-control" min="1901-01" max="2099-12">
                    </div>
                    <div class="form-group d-none" id="grupo_exercicio">
                        <label for="filtro_exercicio" class="obrigatorio">Ano</label>
                        <input type="number" id="filtro_exercicio" class="form-control" min="1901" max="2099" step="1" inputmode="numeric">
                    </div>
                    <div class="form-group">
                        <label for="filtro_comparar">Ano anterior</label>
                        <select id="filtro_comparar" class="form-control" data-segmentos>
                            <option value="S">Comparar</option>
                            <option value="N">Ocultar</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_contas">Contas</label>
                        <select id="filtro_contas" class="form-control" data-segmentos title="As contas de cada linha, na tela e na exportação">
                            <option value="N">Ocultar</option>
                            <option value="S">Mostrar</option>
                        </select>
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

        <div class="alert alert-warning d-none mb-3" id="alerta_dre" role="alert"></div>
        <div class="card tn-card-grid"><div class="card-body" id="dre"></div></div>
    </div>
</div>

<?= $this->endSection() ?>
