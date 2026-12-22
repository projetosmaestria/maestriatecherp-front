<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Movimento de aluguel por período</h1>
                <p>Lançamentos das ordens de faturamento de aluguel no período, por proprietário, locação e imóvel: aluguel bruto, desconto, locação, I.R., outros e taxa de administração.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-movimento-de-aluguel-por-periodo', 'o relatório de movimento de aluguel por período') ?>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('457.01') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                        <div class="px-4 pb-1 small opcoes-pdf">
                            <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="pdf_exibir_taxa"><label class="custom-control-label" for="pdf_exibir_taxa">Exibir taxa de administração</label></div>
                            <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="pdf_total_proprietario"><label class="custom-control-label" for="pdf_total_proprietario">Total por proprietário</label></div>
                        </div>
                        <div class="dropdown-divider"></div>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="anual" title="Os 12 meses do ano por locação: aluguel, desconto, outros e líquido"><i class="fas fa-calendar-alt text-success mr-2"></i>Planilha anual (XLSX)</a>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('455.01', 'data-aviso-ordem') ?> <?= bloqueio_permissao('001.01', 'data-aviso-locatario') ?>
    <?= bloqueio_permissao('002.01', 'data-aviso-proprietario') ?> <?= bloqueio_permissao('445.01|704.01', 'data-aviso-imovel') ?>
    <?= bloqueio_permissao('102.01', 'data-aviso-titulos') ?>>
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-movimento" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Ordem, locatário, proprietário, imóvel ou locação">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicio" class="obrigatorio" title="Vencimento inicial da ordem de aluguel">Vencimento de</label>
                        <input type="date" id="filtro_data_inicio" class="form-control" required>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_fim" class="obrigatorio">Até</label>
                        <input type="date" id="filtro_data_fim" class="form-control" required>
                    </div>
                    <div class="form-group">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <?php foreach (['proprietario' => ['Proprietário', 'Todos os proprietários', 'Proprietario'], 'locatario' => ['Locatário', 'Todos os locatários', 'Locatario'],
                        'imovel' => ['Imóvel', 'Todos os imóveis', 'Imovel'], 'servico' => ['Serviço', 'Todos os serviços', 'Servico']] as $campo => [$rotulo, $vazio, $sufixo]): ?>
                        <div class="form-group">
                            <label for="filtro_<?= $campo ?>_texto"><?= $rotulo ?></label>
                            <div class="input-group">
                                <input type="text" id="filtro_<?= $campo ?>_texto" class="form-control" readonly placeholder="<?= $vazio ?>">
                                <input type="hidden" id="filtro_<?= $campo ?>">
                                <div class="input-group-append">
                                    <button type="button" class="btn btn-outline-secondary" id="btnBuscar<?= $sufixo ?>" title="Escolher"><i class="fas fa-search"></i></button>
                                    <button type="button" class="btn btn-outline-secondary d-none" id="btnLimpar<?= $sufixo ?>" title="<?= $vazio ?>"><i class="fas fa-times"></i></button>
                                </div>
                            </div>
                        </div>
                    <?php endforeach ?>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo da ordem, da locação e dos valores, inclusive os que não aparecem na grid">
                                <i class="fas fa-sliders-h mr-1"></i> Filtro avançado <span class="badge badge-primary fa-qtd d-none"></span>
                            </button>
                            <button type="button" class="btn btn-outline-primary dropdown-toggle dropdown-toggle-split" data-toggle="dropdown" aria-expanded="false" title="Filtros salvos e prontos">
                                <span class="sr-only">Filtros salvos</span>
                            </button>
                            <div class="dropdown-menu dropdown-menu-right" id="menu_filtros_salvos"></div>
                        </div>
                        <button type="button" id="btnColunasGrid" class="btn btn-outline-secondary" title="Escolher as colunas da grid (vale só para você)">
                            <i class="fas fa-columns mr-1"></i> Colunas
                        </button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar aos filtros padrão">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
            </div>
        </div>
        <div class="card tn-card-grid">
            <div class="card-body">
                <div id="totais_movimento" class="small mb-2" aria-live="polite"></div>
                <div id="datatable-list-movimento"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
