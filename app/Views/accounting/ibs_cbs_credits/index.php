<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Créditos de CBS/IBS</h1>
                <p>O imposto destacado nas compras, comparado com o crédito que a Receita e o Comitê Gestor informam</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-creditos-de-cbs-ibs', 'os créditos de CBS/IBS') ?>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('1052.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('1052.06') ?> href="<?= base_url('accounting/ibs_cbs_credits/configuracao') ?>" class="btn btn-outline-secondary">
                    <i class="fas fa-key mr-1"></i> Credencial
                </a>
                <button type="button" class="btn btn-outline-secondary" id="btnBuscas"><i class="fas fa-history mr-1"></i> Buscas</button>
                <button type="button" class="btn btn-outline-secondary so-cbs" id="btnDarfs" title="DARFs das notas do fornecedor gerados pela Receita"><i class="fas fa-file-invoice-dollar mr-1"></i> DARFs</button>
                <button <?= bloqueio_permissao('1052.02') ?> type="button" class="btn btn-primary so-cbs" id="btnBuscarReceita"><i class="fas fa-cloud-download-alt mr-1"></i> Buscar na Receita</button>
                <button <?= bloqueio_permissao('1052.03') ?> type="button" class="btn btn-primary so-ibs d-none" id="btnImportarIbs"><i class="fas fa-file-upload mr-1"></i> Importar arquivo do IBS</button>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('1052.04', 'data-aviso-marcar') ?> <?= bloqueio_permissao('1052.06', 'data-aviso-configurar') ?> <?= bloqueio_permissao('1052.07', 'data-aviso-gerar_darf') ?> <?= bloqueio_permissao('1052.05', 'data-aviso-exportar_darf') ?> <?= bloqueio_permissao('115.01', 'data-aviso-titulo_pagar') ?> <?= bloqueio_permissao('1063.01', 'data-aviso-pagamentos') ?>>
    <div class="container-fluid">
        <div id="avisos_tela" aria-live="polite"></div>
        <div class="painel-indicadores" id="indicadores"></div>
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Fornecedor, CNPJ, número ou chave de acesso">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_tributo">Tributo</label>
                        <select id="filtro_tributo" class="form-control" data-segmentos>
                            <option value="CBS">CBS</option>
                            <option value="IBS">IBS</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_de">Emissão de</label>
                        <input type="date" id="filtro_de" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_ate">até</label>
                        <input type="date" id="filtro_ate" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control">
                            <?php foreach ($situacoes as $valor => $rotulo): ?>
                                <option value="<?= esc($valor) ?>"><?= esc($rotulo) ?></option>
                            <?php endforeach; ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_empresa">Empresa</label>
                        <select id="filtro_empresa" class="form-control"><option value="">Todas</option></select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições: valores, regime do fornecedor, CST, classificação, uso pessoal...">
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
                <div class="d-flex flex-wrap align-items-center px-3 pt-2 mb-2" style="gap:.5rem">
                    <button type="button" class="btn btn-outline-secondary" id="btnMarcarSelecionados" disabled><i class="fas fa-ban mr-1"></i> <span>Marcar sem direito</span></button>
                    <button type="button" class="btn btn-outline-primary so-cbs" id="btnGerarDarf" disabled title="DARF da CBS das notas marcadas em &quot;Aguardando o fornecedor&quot;"><i class="fas fa-file-invoice-dollar mr-1"></i> <span>Gerar DARF</span></button>
                </div>
                <div id="grid-lista"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
