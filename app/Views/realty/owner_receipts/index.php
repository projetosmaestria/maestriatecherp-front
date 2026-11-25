<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Recibos do proprietário</h1>
                <p>Títulos a pagar gerados no faturamento das ordens de repasse: emita o recibo de cada proprietário, sozinho ou em lote, e envie por e-mail.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-recibos-do-proprietario', 'os recibos do proprietário') ?>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('457.01') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('457.01', 'data-aviso-recibo') ?> <?= bloqueio_permissao('456.01', 'data-aviso-ordem') ?>
    <?= bloqueio_permissao('115.01', 'data-aviso-titulo') ?> <?= bloqueio_permissao('002.01', 'data-aviso-proprietario') ?>>
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-recibos" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Proprietário, CPF/CNPJ, documento, nº da ordem ou usuário">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Recibo</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <option value="nao_emitidos">Não emitidos</option>
                            <option value="emitidos">Emitidos</option>
                            <option value="">Todos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_email">E-mail</label>
                        <select id="filtro_email" class="form-control" data-segmentos>
                            <option value="">Todos</option>
                            <option value="S">Enviado</option>
                            <option value="N" data-rotulo="Não enviado">Não enviado</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_proprietario_texto">Proprietário</label>
                        <div class="input-group">
                            <input type="text" id="filtro_proprietario_texto" class="form-control" readonly placeholder="Todos os proprietários">
                            <input type="hidden" id="filtro_proprietario">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary" id="btnBuscarProprietario" title="Escolher o proprietário"><i class="fas fa-search"></i></button>
                                <button type="button" class="btn btn-outline-secondary d-none" id="btnLimparProprietario" title="Todos os proprietários"><i class="fas fa-times"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_referencia_inicio">Mês da ordem de</label>
                        <input type="month" id="filtro_referencia_inicio" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_referencia_fim">até</label>
                        <input type="month" id="filtro_referencia_fim" class="form-control">
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do recibo, inclusive os que não aparecem na grid">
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
                <div class="d-flex flex-wrap justify-content-between align-items-center mb-2" style="gap:.5rem">
                    <div id="totais_recibos" class="small" aria-live="polite"></div>
                    <div class="d-flex flex-wrap" style="gap:.5rem">
                        <button type="button" class="btn btn-outline-primary btn-sm" id="btnImprimirLote" disabled title="Um PDF com os recibos dos selecionados (até 100)">
                            <i class="fas fa-print mr-1"></i> Imprimir recibos
                        </button>
                        <button type="button" class="btn btn-outline-secondary btn-sm" id="btnEnviarLote" disabled title="Um e-mail por proprietário e ordem selecionados (até 50)">
                            <i class="fas fa-envelope mr-1"></i> Enviar por e-mail
                        </button>
                    </div>
                </div>
                <div id="datatable-list-recibos"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
