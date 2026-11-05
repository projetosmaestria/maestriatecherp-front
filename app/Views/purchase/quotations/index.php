<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// "Mais ações" (utils/acoes.js): sem a permissão o item aparece e o clique mostra o aviso; a API confere de novo
$avisosAcoes = [
    'alterar' => '029.03', 'reabrir' => '029.03', 'cancelar' => '029.03', 'mapa' => '029.01', 'links' => '029.03',
    'gerar' => ['029.03', '027.02'], 'gerar-fornecedor' => ['029.03', '027.02'],
    'duplicar' => '029.02', 'excluir' => '029.04',
];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigos) => bloqueio_permissao($codigos, 'data-aviso-' . $acao), array_keys($avisosAcoes), $avisosAcoes)));
?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Cotações de compra</h1>
                <p>Preços pedidos aos fornecedores, mapa comparativo e geração dos orçamentos</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-cotacoes-de-compra', 'as cotações de compra') ?>
                <div class="btn-group tn-exportar">
                    <button <?= bloqueio_permissao('029.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <button type="button" id="btnRemoverSelecionados" class="btn btn-outline-danger tn-remover" <?= has_permission('029.04') ? 'disabled' : bloqueio_permissao('029.04') ?>
                    title="Exclui as cotações marcadas na grid (só em aberto ou canceladas e sem orçamento gerado)">
                    <i class="fas fa-trash-alt mr-1"></i> Remover <span id="qtd_remover"></span>
                </button>
                <a <?= bloqueio_permissao('029.02') ?> href="<?= base_url('purchase/quotations/create') ?>" class="btn btn-primary tn-novo">
                    <i class="fas fa-plus mr-1"></i> Nova cotação
                </a>
            </div>
        </header>
    </div>
</div>

<div class="content tela" <?= $atributosAvisos ?>>
    <div class="container-fluid">
        <section class="card tn-card-filtros" aria-label="Filtros">
            <div class="card-body">
                <form id="filtros-cotacoes" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Número, fornecedor, produto, comprador ou observação">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control">
                            <option value="EA" selected>Em aberto</option>
                            <option value="EA|aguardando">Aguardando respostas</option>
                            <option value="EA|respondidas">Todas respondidas</option>
                            <option value="AP">Aprovadas</option>
                            <option value="RE">Canceladas</option>
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicio">Cadastro de</label>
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
                                title="Combine condições com qualquer campo da cotação, inclusive os que não aparecem na grid">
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

        <section class="card tn-card-grid" aria-label="Cotações de compra">
            <div class="card-body">
                <div id="datatable-list-cotacoes"></div>
            </div>
        </section>
    </div>
</div>

<?= $this->endSection() ?>
