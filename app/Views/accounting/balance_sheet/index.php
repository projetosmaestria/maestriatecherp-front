<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Balanço patrimonial</h1>
                <p>Ativo, passivo e patrimônio líquido no fim do mês, ao lado do fim do exercício anterior. Clique numa conta analítica para ver o razão dela.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-balanco-patrimonial', 'o balanço patrimonial') ?>
                <button type="button" class="btn btn-outline-secondary" id="btnConferencia">
                    <i class="fas fa-tasks mr-1"></i> Conferir o plano <span class="badge badge-warning d-none" id="total_conferencia"></span>
                </button>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Balanço em PDF</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('166.01', 'data-aviso-razao') ?> <?= bloqueio_permissao('064.01', 'data-aviso-plano') ?>>
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-balanco" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_filial" class="obrigatorio">Empresa</label>
                        <select id="filtro_filial" class="form-control"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_competencia" class="obrigatorio">Posição no fim de</label>
                        <input type="month" id="filtro_competencia" class="form-control" min="1901-01" max="2099-12">
                    </div>
                    <div class="form-group">
                        <label for="filtro_nivel">Detalhe</label>
                        <select id="filtro_nivel" class="form-control" title="Até que nível do plano contábil as contas aparecem; os totais não mudam"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_comparar">Exercício anterior</label>
                        <select id="filtro_comparar" class="form-control" data-segmentos>
                            <option value="S">Comparar</option>
                            <option value="N">Ocultar</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_zeradas">Contas zeradas</label>
                        <select id="filtro_zeradas" class="form-control" data-segmentos title="Contas sem saldo nas duas datas">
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

        <div class="alert alert-warning d-none mb-3" id="alerta_balanco" role="alert"></div>

        <div class="row" id="balanco">
            <div class="col-12 col-xl-6"><div class="card tn-card-grid"><div class="card-body" id="lado_ativo"></div></div></div>
            <div class="col-12 col-xl-6"><div class="card tn-card-grid"><div class="card-body" id="lado_passivo"></div></div></div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
