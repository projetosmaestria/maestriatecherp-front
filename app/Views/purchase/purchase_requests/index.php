<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// "Mais ações" e ações em lote (utils/acoes.js): sem a permissão o item aparece e o clique mostra o aviso; a API confere de novo
$avisosAcoes = [
    'alterar' => '343.03', 'atender' => '343.06', 'rejeitar' => '343.06', 'aguardar' => '343.06',
    'excluir' => '343.04', 'cotacao' => '029.02', 'abrir-cotacao' => '029.01', 'ver-produto' => '009.01', 'associar' => '343.03',
    'vincular' => '343.03', 'desvincular' => '343.03', 'abrir-orcamento' => '027.01', 'abrir-pedido' => '028.01', 'ver-nota' => '033.01',
];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigos) => bloqueio_permissao($codigos, 'data-aviso-' . $acao), array_keys($avisosAcoes), $avisosAcoes)));
?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Solicitações de compra</h1>
                <p>Produtos e serviços pedidos pela equipe, da solicitação ao orçamento, ao pedido e à nota de entrada</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-solicitacoes-de-compra', 'as solicitações de compra') ?>
                <div class="btn-group tn-exportar">
                    <button <?= bloqueio_permissao('343.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <div class="btn-group">
                    <button type="button" id="btnLote" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false" disabled
                        title="Ações para as solicitações marcadas na grid">
                        <i class="fas fa-check-double mr-1"></i> Marcadas <span id="qtd_lote"></span>
                    </button>
                    <div class="dropdown-menu dropdown-menu-right" id="menu_lote"></div>
                </div>
                <button type="button" id="btnRemoverSelecionados" class="btn btn-outline-danger tn-remover" <?= has_permission('343.04') ? 'disabled' : bloqueio_permissao('343.04') ?>
                    title="Exclui as solicitações marcadas na grid (só as que não estão em cotação)">
                    <i class="fas fa-trash-alt mr-1"></i> Remover <span id="qtd_remover"></span>
                </button>
                <a <?= bloqueio_permissao('343.02') ?> href="<?= base_url('purchase/purchase_requests/create') ?>" class="btn btn-primary tn-novo">
                    <i class="fas fa-plus mr-1"></i> Nova solicitação
                </a>
            </div>
        </header>
    </div>
</div>

<div class="content tela" <?= $atributosAvisos ?>>
    <div class="container-fluid">
        <section class="card tn-card-filtros" aria-label="Filtros">
            <div class="card-body">
                <form id="filtros-solicitacoes" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Número (S-12 para serviço), produto, serviço, escopo, solicitante ou cotação">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_visao" title="Lista das solicitações ou somadas por grupo do produto, com a opção de expandir cada grupo">Visualizar</label>
                        <select id="filtro_visao" class="form-control" data-segmentos>
                            <option value="lista" selected>Lista</option>
                            <option value="grupo">Por grupo</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo">Tipo do item</label>
                        <select id="filtro_tipo" class="form-control" data-segmentos>
                            <option value="" selected>Todos</option>
                            <option value="P">Produtos</option>
                            <option value="S">Serviços</option>
                            <option value="N" data-rotulo="Sem cadastro">Produtos sem cadastro</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control">
                            <option value="W,C" selected title="Aguardando e em compra">Pendentes</option>
                            <option value="W">Aguardando</option>
                            <option value="C">Em compra</option>
                            <option value="A">Atendidas</option>
                            <option value="R">Rejeitadas</option>
                            <option value="todas">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_solicitante_texto">Solicitante</label>
                        <div class="input-group">
                            <input type="hidden" id="filtro_solicitante">
                            <span id="filtro_solicitante_texto" class="form-control text-truncate" tabindex="0" role="button" aria-label="Escolher o solicitante">Todos</span>
                            <div class="input-group-append">
                                <button type="button" id="filtro_solicitante_buscar" class="btn btn-default" title="Escolher o solicitante"><i class="fa fa-search"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_em_cotacao">Em cotação</label>
                        <select id="filtro_em_cotacao" class="form-control" data-segmentos>
                            <option value="" selected>Todas</option>
                            <option value="S">Sim</option>
                            <option value="N">Não</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_urgente" title="Data esperada anterior ao prazo normal de compra">Urgência</label>
                        <select id="filtro_urgente" class="form-control" data-segmentos>
                            <option value="" selected>Todas</option>
                            <option value="S" data-rotulo="Urgentes">Somente urgentes</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicio">Solicitadas de</label>
                        <input type="date" id="filtro_data_inicio" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_fim">até</label>
                        <input type="date" id="filtro_data_fim" class="form-control">
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo da solicitação, inclusive os que não aparecem na grid">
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

        <section class="card tn-card-grid" aria-label="Solicitações de compra" id="secao_lista">
            <div class="card-body">
                <div id="datatable-list-solicitacoes"></div>
            </div>
        </section>

        <section class="card tn-card-grid d-none" aria-label="Solicitações de compra por grupo" id="secao_grupos">
            <div class="card-body">
                <div id="visao_grupos"></div>
            </div>
        </section>
    </div>
</div>

<?= $this->endSection() ?>
