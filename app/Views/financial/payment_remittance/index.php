<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Ações da tela, da grid e da prévia: sem a permissão o botão/item aparece e o clique mostra o aviso
$avisosAcoes = [
    'gerar' => '1024.02', 'descartar' => '1024.02', 'liberar' => '1024.03', 'arquivo' => '1024.03', 'retorno' => '1024.04',
    'cancelar' => '1024.05', 'convenios' => '1024.06', 'abrir-pagamento' => '115.01', 'retornos' => '1024.01',
    'enviar' => '1024.03', 'consultar-banco' => '1024.04', 'conferir' => '1024.04',
];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigo) => bloqueio_permissao($codigo, 'data-aviso-' . $acao), array_keys($avisosAcoes), $avisosAcoes)));
?>

<style>
    /* Exclusivo desta tela: pendências do título (uma por linha) e a barra das ações em lote dos títulos */
    .pr-pendencias { list-style: none; margin: 0; padding: 0; font-size: .8125rem; }
    .pr-pendencias li { position: relative; padding-left: 1rem; line-height: 1.35; margin-bottom: .2rem; }
    .pr-pendencias li::before { content: "\2022"; position: absolute; left: .25rem; color: var(--tn-erro, #b42318); }
    #datatable-titulos td.pr-col-pendencias { min-width: 180px; max-width: 320px; white-space: normal; }
    .pr-acoes-lote { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; margin-bottom: .75rem; }
    .pr-acoes-lote .custom-control { margin-right: auto; }
    .pr-retorno .badge { margin: 0 .2rem .2rem 0; }
    @media (max-width: 575.98px) {
        .pr-acoes-lote .btn { flex: 1 1 100%; }
        .pr-acoes-lote .custom-control { flex: 1 1 100%; }
    }
</style>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Pagamentos por remessa</h1>
                <p>Pagamentos a fornecedores pelo banco, por arquivo (Sicredi) ou direto pela API (Sicoob): títulos a enviar, remessas e situação</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-pagamentos-por-remessa', 'os pagamentos por remessa') ?>
                <div class="btn-group tn-exportar">
                    <button <?= bloqueio_permissao('1024.07') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Remessas com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <button type="button" class="btn btn-outline-secondary" id="btnImportarRetorno" <?= bloqueio_permissao('1024.04') ?> title="Importar o arquivo de retorno (.RET) baixado do banco">
                    <i class="fas fa-file-import mr-1"></i> Importar retorno
                </button>
                <button type="button" class="btn btn-outline-secondary" id="btnConvenios" <?= bloqueio_permissao('1024.01') ?> title="Contas, convênios e tipos de pagamento que vão ao banco; feriados bancários locais">
                    <i class="fas fa-cog mr-1"></i> Convênios
                </button>
                <button type="button" class="btn btn-primary" id="btnGerarRemessa" <?= bloqueio_permissao('1024.02') ?> title="Gerar a remessa com todos os títulos prontos de um convênio">
                    <i class="fas fa-file-export mr-1"></i> Gerar remessa
                </button>
            </div>
        </header>
    </div>
</div>

<div class="content tela" <?= $atributosAvisos ?> data-historico="<?= has_permission('065.01') ? 1 : 0 ?>">
    <div class="container-fluid">
        <div class="form-group mb-3">
            <label for="visao" class="sr-only">O que ver</label>
            <select id="visao" class="form-control" data-segmentos>
                <option value="remessas" selected>Remessas</option>
                <option value="titulos">Títulos a enviar</option>
            </select>
        </div>

        <!-- Remessas -->
        <div id="visao_remessas">
            <section class="card tn-card-filtros" aria-label="Filtros das remessas">
                <div class="card-body">
                    <form id="filtros-remessas" class="tela-filtros" onsubmit="return false" role="search">
                        <div class="form-group filtro-largo">
                            <label for="filtro_texto">Buscar</label>
                            <div class="campo-busca-icone">
                                <i class="fas fa-search" aria-hidden="true"></i>
                                <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Arquivo, nº, conta, título ou favorecido">
                            </div>
                        </div>
                        <div class="form-group">
                            <label for="filtro_situacao">Situação</label>
                            <select id="filtro_situacao" class="form-control">
                                <option value="" selected>Todas (sem as descartadas)</option>
                                <option value="G">Aguardando liberação</option>
                                <option value="L">Liberadas para envio</option>
                                <option value="E">Enviadas ao banco</option>
                                <option value="R">Com retorno</option>
                                <option value="D">Descartadas</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label for="filtro_tipo">Tipo</label>
                            <select id="filtro_tipo" class="form-control">
                                <option value="">Todos</option>
                                <option value="I">Pagamentos</option>
                                <option value="C">Cancelamento</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label for="filtro_convenio">Conta / convênio</label>
                            <select id="filtro_convenio" class="form-control">
                                <option value="">Todos</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label for="filtro_gerada_de">Gerada de</label>
                            <input type="date" id="filtro_gerada_de" class="form-control">
                        </div>
                        <div class="form-group">
                            <label for="filtro_gerada_ate">Gerada até</label>
                            <input type="date" id="filtro_gerada_ate" class="form-control">
                        </div>
                        <div class="tela-resumo tn-resumo" id="resumo_remessas" aria-live="polite"></div>
                        <div class="form-group filtro-botoes">
                            <div class="btn-group">
                                <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                    title="Combine condições com qualquer campo da remessa, inclusive os que não aparecem na grid">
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
            </section>
            <section class="card tn-card-grid" aria-label="Remessas">
                <div class="card-body">
                    <div id="datatable-list-remessas"></div>
                </div>
            </section>
        </div>

        <!-- Títulos a enviar -->
        <div id="visao_titulos" class="d-none">
            <section class="card tn-card-filtros" aria-label="Filtros dos títulos">
                <div class="card-body">
                    <form id="filtros-titulos" class="tela-filtros" onsubmit="return false" role="search">
                        <div class="form-group filtro-largo">
                            <label for="titulos_texto">Buscar</label>
                            <div class="campo-busca-icone">
                                <i class="fas fa-search" aria-hidden="true"></i>
                                <input type="search" id="titulos_texto" class="form-control" autocomplete="off" placeholder="Fornecedor, documento ou código do título">
                            </div>
                        </div>
                        <div class="form-group">
                            <label for="titulos_situacao">Situação</label>
                            <select id="titulos_situacao" class="form-control" data-segmentos>
                                <option value="enviar" selected data-rotulo="A enviar">A enviar (prontos e com pendência)</option>
                                <option value="prontos" data-rotulo="Prontos">Prontos para enviar</option>
                                <option value="pendentes" data-rotulo="Pendentes">Com pendência</option>
                                <option value="enviados" data-rotulo="Enviados">Enviados ou agendados no banco</option>
                                <option value="todos" data-rotulo="Todos">Todos</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label for="titulos_convenio">Conta / convênio</label>
                            <select id="titulos_convenio" class="form-control">
                                <option value="">Todos</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label for="titulos_vencimento_de">Vencimento de</label>
                            <input type="date" id="titulos_vencimento_de" class="form-control">
                        </div>
                        <div class="form-group">
                            <label for="titulos_vencimento_ate">Vencimento até</label>
                            <input type="date" id="titulos_vencimento_ate" class="form-control">
                        </div>
                        <div class="tela-resumo tn-resumo" id="resumo_titulos" aria-live="polite"></div>
                        <div class="form-group filtro-botoes">
                            <button type="button" id="btnLimparTitulos" class="btn btn-light border" title="Limpar todos os filtros">
                                <i class="fas fa-eraser mr-1"></i> Limpar
                            </button>
                        </div>
                    </form>
                    <p class="ajuda mb-0">Vão ao banco os títulos a pagar em aberto cujo tipo de pagamento está ligado a um convênio, já autorizados (aprovação por alçada ou "liberado para pagamento"), agendados para o vencimento. Títulos vencidos só entram escolhidos aqui, com pagamento hoje.</p>
                </div>
            </section>
            <section class="card tn-card-grid" aria-label="Títulos a enviar">
                <div class="card-body">
                    <div class="pr-acoes-lote">
                        <div class="custom-control custom-checkbox">
                            <input type="checkbox" class="custom-control-input" id="pagar_hoje">
                            <label class="custom-control-label" for="pagar_hoje">Pagar hoje os vencidos selecionados</label>
                        </div>
                        <button type="button" class="btn btn-outline-danger" id="btnCancelarEnvio" <?= has_permission('1024.05') ? 'disabled' : bloqueio_permissao('1024.05') ?>
                            title="Cancela os pagamentos já enviados ou agendados no banco (no Sicredi, por uma remessa de cancelamento)">
                            <i class="fas fa-ban mr-1"></i> Cancelar envio
                        </button>
                        <button type="button" class="btn btn-primary" id="btnEnviarSelecionados" <?= has_permission('1024.02') ? 'disabled' : bloqueio_permissao('1024.02') ?>
                            title="Gera a remessa com os títulos selecionados (todos precisam estar prontos)">
                            <i class="fas fa-paper-plane mr-1"></i> Enviar selecionados
                        </button>
                    </div>
                    <div id="datatable-list-titulos"></div>
                </div>
            </section>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
