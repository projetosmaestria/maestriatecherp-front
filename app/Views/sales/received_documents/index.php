<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Documentos fiscais recebidos</h1>
                <p>NF-e e CT-e emitidos contra as empresas: busca na SEFAZ, manifestação do destinatário, XML e DANFE</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-documentos-fiscais-recebidos', 'os documentos fiscais recebidos') ?>
                <a <?= bloqueio_permissao('1043.06') ?> href="<?= base_url('sales/received_documents/configuracao') ?>" class="btn btn-outline-secondary">
                    <i class="fas fa-certificate mr-1"></i> Certificado digital
                </a>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('1043.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <button <?= bloqueio_permissao('1043.02') ?> type="button" class="btn btn-primary" id="btnBuscarSefaz">
                    <i class="fas fa-cloud-download-alt mr-1"></i> Buscar na SEFAZ
                </button>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('1043.03', 'data-aviso-manifestar') ?> <?= bloqueio_permissao('1043.02', 'data-aviso-buscar') ?> <?= bloqueio_permissao('1043.05', 'data-aviso-relatorios') ?> <?= bloqueio_permissao($permissao_lancar, 'data-aviso-lancar') ?>>
    <div class="container-fluid">
        <div id="aviso_empresas" class="alert alert-light border d-none" role="status"></div>
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Emitente, CNPJ, chave de acesso ou número">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_empresa">Empresa</label>
                        <select id="filtro_empresa" class="form-control"><option value="">Todas</option></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo">Tipo</label>
                        <select id="filtro_tipo" class="form-control" data-segmentos>
                            <option value="">Todos</option>
                            <option value="NFE">NF-e</option>
                            <option value="CTE">CT-e</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_manifesto">Manifestação</label>
                        <select id="filtro_manifesto" class="form-control">
                            <?php foreach ($manifestacoes as $valor => $rotulo): ?>
                                <option value="<?= esc($valor) ?>" <?= $valor === 'pendentes' ? 'selected' : '' ?>><?= esc($rotulo) ?></option>
                            <?php endforeach; ?>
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
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições: emitente, valor, situação, fornecedor cadastrado, XML, lançamento, dados do CT-e...">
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
                <div class="d-flex flex-wrap align-items-center mb-2" style="gap:.5rem">
                    <div class="btn-group">
                        <button type="button" class="btn btn-outline-primary dropdown-toggle" id="btnManifestarSelecionados" data-toggle="dropdown" aria-expanded="false" disabled>
                            <i class="fas fa-stamp mr-1"></i> <span>Manifestar selecionados</span>
                        </button>
                        <div class="dropdown-menu" id="menu_manifestar_lote"></div>
                    </div>
                    <button <?= bloqueio_permissao($permissao_lancar) ?> type="button" class="btn btn-outline-primary" id="btnLancarCte" disabled title="Lançar o frete dos CT-e selecionados">
                        <i class="fas fa-file-import mr-1"></i> <span>Lançar CT-e</span>
                    </button>
                    <small class="text-muted">Marque os documentos na primeira coluna para manifestar vários ou lançar vários CT-e de uma vez (uma empresa por vez).</small>
                </div>
                <div id="grid-lista"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
