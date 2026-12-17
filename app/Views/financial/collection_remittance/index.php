<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Ações da tela, da grid e da prévia: sem a permissão o botão/item aparece e o clique mostra o aviso
$avisosAcoes = [
    'gerar' => '113.03', 'arquivo' => '113.03', 'descartar' => '113.03', 'retorno' => '145.01', 'retornos' => '145.01',
    'abrir-titulo' => '102.01', 'configurar' => '101.01', 'rotina' => '113.05',
];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigo) => bloqueio_permissao($codigo, 'data-aviso-' . $acao), array_keys($avisosAcoes), $avisosAcoes)));
?>

<style>
    /* Exclusivo desta tela: vários selos (movimentos, retorno do banco) na mesma célula */
    .cr-selos .badge { margin: 0 .2rem .2rem 0; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Remessas de cobrança</h1>
                <p>Boletos da cobrança registrada por arquivo (CNAB 240 e CNAB 400): remessas enviadas ao banco e retornos importados</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-remessas-de-cobranca', 'as remessas de cobrança') ?>
                <div class="btn-group tn-exportar">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Remessas com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <button type="button" class="btn btn-outline-secondary" id="btnImportarRetorno" <?= bloqueio_permissao('145.01') ?> title="Importar o arquivo de retorno (.RET) baixado do banco">
                    <i class="fas fa-file-import mr-1"></i> Importar retorno
                </button>
                <button type="button" class="btn btn-primary" id="btnGerarRemessa" <?= bloqueio_permissao('113.03') ?> title="Gerar a remessa com os boletos na fila de um tipo de recebimento">
                    <i class="fas fa-file-export mr-1"></i> Gerar remessa
                </button>
            </div>
        </header>
    </div>
</div>

<div class="content tela" <?= $atributosAvisos ?> data-historico="<?= has_permission('065.01') ? 1 : 0 ?>">
    <div class="container-fluid">
        <div id="aviso_sem_script" class="alert alert-secondary d-none" role="status"></div>
        <div class="form-group mb-3">
            <label for="visao" class="sr-only">O que ver</label>
            <select id="visao" class="form-control" data-segmentos>
                <option value="remessas" selected>Remessas</option>
                <option value="retornos">Retornos importados</option>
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
                                <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Arquivo, nº, título, documento ou nosso número">
                            </div>
                        </div>
                        <div class="form-group">
                            <label for="filtro_tipo">Tipo de recebimento</label>
                            <select id="filtro_tipo" class="form-control">
                                <option value="">Todos</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label for="filtro_situacao">Situação</label>
                            <select id="filtro_situacao" class="form-control">
                                <option value="" selected>Todas (sem as descartadas)</option>
                                <option value="GERADA">Geradas (arquivo não baixado)</option>
                                <option value="BAIXADA">Arquivo baixado</option>
                                <option value="DESCARTADA">Descartadas</option>
                                <option value="todas">Todas (inclusive descartadas)</option>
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

        <!-- Retornos importados -->
        <div id="visao_retornos" class="d-none">
            <section class="card tn-card-filtros" aria-label="Filtros dos retornos">
                <div class="card-body">
                    <form id="filtros-retornos" class="tela-filtros" onsubmit="return false" role="search">
                        <div class="form-group filtro-largo">
                            <label for="retornos_texto">Buscar</label>
                            <div class="campo-busca-icone">
                                <i class="fas fa-search" aria-hidden="true"></i>
                                <input type="search" id="retornos_texto" class="form-control" autocomplete="off" placeholder="Arquivo, nº, código do título ou nosso número">
                            </div>
                        </div>
                        <div class="form-group">
                            <label for="retornos_tipo">Tipo de recebimento</label>
                            <select id="retornos_tipo" class="form-control">
                                <option value="">Todos</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label for="retornos_com_rejeitados">Rejeitados</label>
                            <select id="retornos_com_rejeitados" class="form-control" data-segmentos>
                                <option value="" selected>Todos</option>
                                <option value="S" data-rotulo="Com rejeitados">Só com rejeitados</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label for="retornos_importado_de">Importado de</label>
                            <input type="date" id="retornos_importado_de" class="form-control">
                        </div>
                        <div class="form-group">
                            <label for="retornos_importado_ate">Importado até</label>
                            <input type="date" id="retornos_importado_ate" class="form-control">
                        </div>
                        <div class="tela-resumo tn-resumo" id="resumo_retornos" aria-live="polite"></div>
                        <div class="form-group filtro-botoes">
                            <button type="button" id="btnLimparRetornos" class="btn btn-light border" title="Limpar todos os filtros">
                                <i class="fas fa-eraser mr-1"></i> Limpar
                            </button>
                        </div>
                    </form>
                    <p class="ajuda mb-0">O retorno diz o que o banco fez com cada boleto: entrada confirmada (o boleto passa a "registrado"), rejeitada (com o motivo), pago (o título é baixado sozinho na conta do tipo de recebimento) ou baixado. O mesmo arquivo nunca é processado duas vezes.</p>
                </div>
            </section>
            <section class="card tn-card-grid" aria-label="Retornos importados">
                <div class="card-body">
                    <div id="datatable-list-retornos"></div>
                </div>
            </section>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
