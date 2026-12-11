<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Lançamentos contábeis</h1>
                <p>Cada lançamento dos lotes contábeis, com as contas, o valor, o histórico e o título do pagar ou receber.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-lancamentos-contabeis', 'a consulta de lançamentos contábeis') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx" <?= bloqueio_permissao('164.05') ?>><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv" <?= bloqueio_permissao('164.05') ?>><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf" <?= bloqueio_permissao('164.05') ?>><i class="fas fa-file-pdf text-danger mr-2"></i>Relação em PDF</a>
                        <div class="dropdown-divider"></div>
                        <h6 class="dropdown-header">Dos lotes dos lançamentos</h6>
                        <a class="dropdown-item" href="#" id="btnConferencia" <?= bloqueio_permissao('164.05') ?>><i class="fas fa-clipboard-check text-primary mr-2"></i>Relatório de conferência (PDF)</a>
                    </div>
                </div>
                <a href="<?= base_url('accounting/lots/create') ?>" class="btn btn-primary" <?= bloqueio_permissao('164.02') ?> title="Os lançamentos são incluídos num lote">
                    <i class="fas fa-plus mr-1"></i> Novo lote
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('164.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao(['164.03', '164.06'], 'data-aviso-integracao') ?> <?= bloqueio_permissao('164.05', 'data-aviso-relatorio') ?>>
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-lancamentos" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Histórico, conta, documento, lote, valor (1.234,56), 11/2026 ou 30/11/2026">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <option value="">Todos</option>
                            <option value="A">Abertos</option>
                            <option value="E">Encerrados</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_origem">Origem do lote</label>
                        <select id="filtro_origem" class="form-control">
                            <option value="">Todas</option>
                            <option value="M">Lotes manuais</option>
                            <option value="P">Pagar</option>
                            <option value="R">Receber</option>
                            <option value="I">Imobiliária (arquivo retorno)</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicial">Lançamento de</label>
                        <input type="date" id="filtro_data_inicial" class="form-control" min="1901-01-01" max="2099-12-31">
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_final">até</label>
                        <input type="date" id="filtro_data_final" class="form-control" min="1901-01-01" max="2099-12-31">
                    </div>
                    <div class="form-group">
                        <label for="filtro_conta_texto">Conta (débito ou crédito)</label>
                        <div class="input-group">
                            <input type="hidden" id="filtro_conta">
                            <button type="button" id="filtro_conta_texto" class="form-control text-left text-truncate" title="Escolher a conta"><span class="text-muted">Todas</span></button>
                            <div class="input-group-append">
                                <button type="button" class="btn btn-default" id="filtro_conta_buscar" title="Buscar a conta"><i class="fa fa-search"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="filtro_lote">Lote</label>
                        <input type="text" id="filtro_lote" class="form-control" inputmode="numeric" autocomplete="off" maxlength="10">
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="filtro_valor_inicial">Valor de</label>
                        <input type="text" id="filtro_valor_inicial" class="form-control text-right" inputmode="decimal" autocomplete="off" placeholder="0,00">
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="filtro_valor_final">até</label>
                        <input type="text" id="filtro_valor_final" class="form-control text-right" inputmode="decimal" autocomplete="off" placeholder="0,00">
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="filtro_titulo_pagar">Título a pagar</label>
                        <input type="text" id="filtro_titulo_pagar" class="form-control" inputmode="numeric" autocomplete="off" maxlength="10" title="Código do título no contas a pagar">
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="filtro_titulo_receber">Título a receber</label>
                        <input type="text" id="filtro_titulo_receber" class="form-control" inputmode="numeric" autocomplete="off" maxlength="10" title="Código do título no contas a receber">
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do lançamento, inclusive os que não aparecem na grid (histórico padrão, documento, exportação...)">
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
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar todos os filtros">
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
                <div id="datatable-list-entries"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
