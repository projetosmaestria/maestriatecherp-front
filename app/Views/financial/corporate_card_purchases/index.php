<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Ações do menu "Mais ações" (linha e prévia): sem a permissão o item aparece e o clique mostra o aviso
$avisosAcoes = ['alterar' => '1035.06', 'comprovante' => '1035.06', 'fatura' => '1035.01', 'excluir' => '1035.04'];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigo) => bloqueio_permissao($codigo, 'data-aviso-' . $acao), array_keys($avisosAcoes), $avisosAcoes)));
?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Compras no cartão corporativo</h1>
                <p>Compras à vista e parceladas nos cartões da empresa, com a fatura de cada parcela e os comprovantes</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-compras-cartao-corporativo', 'as compras no cartão corporativo') ?>
                <div class="btn-group tn-exportar">
                    <button <?= bloqueio_permissao('1035.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <button type="button" class="btn btn-outline-danger tn-remover" <?= $pode_excluir ? 'data-toggle="modal" data-target="#modalDelete" id="btnAbrirRemover" disabled' : bloqueio_permissao('1035.04') ?>>
                    <i class="fas fa-trash-alt mr-1"></i> Remover selecionadas
                </button>
                <a <?= bloqueio_permissao('1035.06') ?> href="<?= base_url('financial/corporate_card_purchases/create') ?>" class="btn btn-primary tn-novo">
                    <i class="fas fa-plus mr-1"></i> Lançar compra
                </a>
            </div>
        </header>
    </div>
</div>

<div class="content tela" <?= $atributosAvisos ?>>
    <div class="container-fluid">
        <section class="card tn-card-filtros" aria-label="Filtros">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Descrição, loja, portador, documento, valor ou código">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_cartao">Cartão</label>
                        <select id="filtro_cartao" class="form-control">
                            <option value="" selected>Todos os cartões</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicial">Compras de</label>
                        <input type="date" id="filtro_data_inicial" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_final">até</label>
                        <input type="date" id="filtro_data_final" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <option value="" selected>Todas</option>
                            <option value="aberta" data-rotulo="Abertas">Em fatura aberta</option>
                            <option value="fechada" data-rotulo="Fechadas">Em fatura fechada</option>
                            <option value="paga" data-rotulo="Pagas">Pagas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_comprovante">Comprovante</label>
                        <select id="filtro_comprovante" class="form-control" data-segmentos>
                            <option value="" selected>Todos</option>
                            <option value="S">Com</option>
                            <option value="N">Sem</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo da compra, do cartão, do portador ou da loja, inclusive os que não aparecem na grid">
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
                <div class="alert alert-light border small d-none mt-2 mb-0" id="aviso_restrito" role="status">
                    <i class="fas fa-user-lock mr-1"></i> Você vê só as compras em que é o portador. Ver as compras de todos os portadores exige a permissão
                    <b>Ver compras de todos os portadores (1035.10)</b>.
                </div>
            </div>
        </section>

        <section class="card tn-card-grid" aria-label="Compras">
            <div class="card-body">
                <div id="grid-lista"></div>
            </div>
        </section>
    </div>
</div>

<?php if ($pode_excluir): ?>
    <?= $this->section('delete_content') ?>
    <div class="row col-sm-12">
        <p class="mb-2">Excluir definitivamente a(s) compra(s) selecionada(s)? As parcelas saem junto do contas a pagar.</p>
        <p class="text-muted small mb-0">Só sai compra com todas as parcelas em faturas abertas. Compra vinda de nota de entrada sai pela nota; para compra de fatura fechada, lance um estorno/crédito na fatura aberta. Se alguma selecionada não puder sair, nenhuma é excluída.</p>
    </div>
    <?= $this->endSection() ?>
    <?= $this->include('includes/modals/delete') ?>
<?php endif ?>

<?= $this->endSection() ?>
