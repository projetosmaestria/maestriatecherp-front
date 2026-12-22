<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Pagamentos de CBS</h1>
                <p>Os DARFs pagos e os recolhimentos da CBS segundo a Receita, ligados ao DARF e ao título do Maestria ERP</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-pagamentos-de-cbs', 'os pagamentos de CBS') ?>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('1063.04') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <button type="button" class="btn btn-outline-secondary" id="btnBuscas"><i class="fas fa-history mr-1"></i> Buscas</button>
                <button <?= bloqueio_permissao('1063.02') ?> type="button" class="btn btn-primary" id="btnBuscarReceita"><i class="fas fa-cloud-download-alt mr-1"></i> Buscar na Receita</button>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('1063.02', 'data-aviso-buscar') ?> <?= bloqueio_permissao('1063.03', 'data-aviso-ligar') ?> <?= bloqueio_permissao('1063.04', 'data-aviso-exportar') ?> <?= bloqueio_permissao('1052.06', 'data-aviso-configurar') ?> <?= bloqueio_permissao('115.01', 'data-aviso-titulo_pagar') ?> <?= bloqueio_permissao('1060.01', 'data-aviso-debitos') ?> <?= bloqueio_permissao('1052.01', 'data-aviso-creditos') ?>>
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
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Número do DARF, chave de acesso, nome ou CNPJ">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_origem">Origem</label>
                        <select id="filtro_origem" class="form-control" data-segmentos>
                            <?php foreach ($origens as $valor => $rotulo): ?>
                                <option value="<?= esc($valor) ?>"><?= esc($rotulo) ?></option>
                            <?php endforeach; ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_de">Arrecadação de</label>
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
                                title="Combine condições: valores, períodos, título, DARF do Maestria ERP, ligação...">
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
                <p class="small text-muted px-3 pt-2 mb-2"><i class="fas fa-info-circle mr-1"></i>Valores segundo a Receita: confira com o contador.</p>
                <div id="grid-lista"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
