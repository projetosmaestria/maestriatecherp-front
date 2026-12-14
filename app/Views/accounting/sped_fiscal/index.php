<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Gerar SPED Fiscal</h1>
                <p>Arquivo da EFD ICMS/IPI de cada empresa e mês, a partir do espelho fiscal: valide, gere (o aviso chega pelo sino), baixe e marque como transmitido.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-gerar-sped-fiscal', 'a geração do SPED Fiscal') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <button type="button" class="btn btn-primary" id="btnGerar" <?= bloqueio_permissao('383.01') ?>>
                    <i class="fas fa-file-export mr-1"></i> Gerar arquivo
                </button>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('383.03', 'data-aviso-transmitida') ?> <?= bloqueio_permissao('381.01', 'data-aviso-espelho') ?> data-historico="<?= has_permission('065.01') ? 'S' : 'N' ?>">
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-sped" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Período (11/2026), arquivo, recibo ou usuário">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_inicio">Período de</label>
                        <input type="month" id="filtro_inicio" class="form-control" min="2000-01" max="2099-12">
                    </div>
                    <div class="form-group">
                        <label for="filtro_fim">Até</label>
                        <input type="month" id="filtro_fim" class="form-control" min="2000-01" max="2099-12">
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <option value="">Todas</option>
                            <option value="C" data-rotulo="Concluídas">Concluídas</option>
                            <option value="T" data-rotulo="Transmitidas">Transmitidas</option>
                            <option value="E" data-rotulo="Erro">Com erro</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_finalidade">Finalidade</label>
                        <select id="filtro_finalidade" class="form-control" data-segmentos>
                            <option value="">Todas</option>
                            <option value="0">Original</option>
                            <option value="1">Substituto</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo da geração, inclusive os que não aparecem na grid (perfil, leiaute, último arquivo do período...)">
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
        <div class="card" id="faixa_periodos" aria-live="polite">
            <div class="card-body py-2 text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando os períodos…</div>
        </div>
        <div class="card tn-card-grid">
            <div class="card-body">
                <div id="datatable-list-sped"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
