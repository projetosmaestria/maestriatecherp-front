<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Demonstrativo anual</h1>
                <p>Movimento das contas de resultado mês a mês no ano, nas linhas que você configurou, com líquidos, subtotais, o total geral e o percentual de cada linha.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-demonstrativo-anual', 'o demonstrativo anual') ?>
                <a class="btn btn-outline-secondary" href="<?= base_url('accounting/annual_statement_lines') ?>" <?= bloqueio_permissao('169.03') ?>>
                    <i class="fas fa-list mr-1"></i> Configurar linhas
                </a>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Demonstrativo em PDF</a>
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
                <form id="filtros-demonstrativo" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_filial" class="obrigatorio">Empresa</label>
                        <select id="filtro_filial" class="form-control"></select>
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="filtro_exercicio" class="obrigatorio">Ano</label>
                        <input type="number" id="filtro_exercicio" class="form-control" min="1901" max="2099" step="1" inputmode="numeric">
                    </div>
                    <div class="form-group">
                        <label for="filtro_mes" class="obrigatorio">Até o mês</label>
                        <select id="filtro_mes" class="form-control" title="Os meses depois deste ficam em branco; o padrão é o último mês encerrado no ano"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_zeradas">Linhas zeradas</label>
                        <select id="filtro_zeradas" class="form-control" data-segmentos>
                            <option value="N" data-rotulo="Ocultar">Ocultar</option>
                            <option value="S" data-rotulo="Mostrar">Mostrar</option>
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

        <div class="alert alert-warning d-none mb-3" id="alerta_demonstrativo" role="alert"></div>

        <div class="card d-none" id="sem_linhas">
            <div class="card-body text-center py-5">
                <i class="fas fa-stream fa-2x text-muted mb-3"></i>
                <h2 class="h5">Nenhuma linha configurada</h2>
                <p class="text-muted mb-3">O demonstrativo mostra as linhas que você montar: contas (uma ou várias somadas), líquidos das linhas logo acima,<br class="d-none d-md-inline">
                    subtotais e linhas informativas fora do total (por exemplo, a receita do ano).</p>
                <a class="btn btn-primary" href="<?= base_url('accounting/annual_statement_lines') ?>" <?= bloqueio_permissao('169.03') ?>>
                    <i class="fas fa-plus mr-1"></i> Configurar as linhas
                </a>
            </div>
        </div>

        <div class="card tn-card-grid" id="card_demonstrativo">
            <div class="card-body">
                <div class="row mb-2 mx-0 px-2 pt-3">
                    <div class="col-12 col-lg-4 mb-2">
                        <div class="text-muted small">Empresa</div>
                        <div id="res_empresa">—</div>
                    </div>
                    <div class="col-6 col-lg-3 mb-2">
                        <div class="text-muted small">Período</div>
                        <div id="res_periodo">—</div>
                    </div>
                    <div class="col-6 col-lg-3 mb-2">
                        <div class="text-muted small">Total geral</div>
                        <div id="res_total" class="grid-numero font-weight-bold">—</div>
                    </div>
                    <div class="col-12 col-lg-2 mb-2">
                        <div class="text-muted small">Situação</div>
                        <div id="res_situacao">—</div>
                    </div>
                </div>
                <div id="datatable-demonstrativo"></div>
                <div class="alert alert-light border small mx-2 mt-3 d-none" id="contas_fora" role="note"></div>
                <div class="small text-muted px-2 mt-2">
                    Movimento do mês (débitos menos créditos) das contas de cada linha: despesa positiva e recuperação ou receita
                    <span class="text-danger">negativa</span>; as linhas informativas saem pelo lado natural da conta. <strong>Líquido</strong> soma as linhas de contas logo acima;
                    <strong>subtotal</strong>, todas as linhas de contas acima. O % é sobre o total geral. Meses com <i class="fas fa-lock-open text-warning"></i> não estão encerrados:
                    o valor é calculado pelos lançamentos e pode mudar. Clique numa linha de contas para abrir o Relatório razão (no valor de um mês, o razão daquele mês).
                </div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
