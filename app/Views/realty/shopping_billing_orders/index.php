<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Ordens de faturamento</h1>
                <p>Cobrança mensal do condomínio e da publicidade: prévia por box, notas e títulos.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-ordens-de-faturamento-do-shopping', 'as ordens de faturamento do Shopping') ?>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('707.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('707.02') ?> href="<?= base_url('realty/shopping_billing_orders/create') ?>" class="btn btn-primary">
                    <i class="fas fa-plus mr-1"></i> Nova ordem
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('707.03', 'data-aviso-alterar') ?> <?= $avisos_acoes ?> data-pode-excluir="<?= $pode_excluir ? 1 : 0 ?>">
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-ordens" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Descrição, número, transação ou plano financeiro">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <option value="">Todas</option>
                            <option value="A">Sem prévia</option>
                            <option value="P">Com prévia</option>
                            <option value="F" data-rotulo="Faturadas">Faturada</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_servico">Tipo</label>
                        <select id="filtro_servico" class="form-control" data-segmentos>
                            <option value="">Todos</option>
                            <option value="C">Condomínio</option>
                            <option value="P">Publicidade</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_vencimento_inicio">Vencimento de</label>
                        <input type="date" id="filtro_vencimento_inicio" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_vencimento_fim">até</label>
                        <input type="date" id="filtro_vencimento_fim" class="form-control">
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo da ordem, inclusive os que não aparecem na grid">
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
                    <div id="totais_ordens" class="small px-3" aria-live="polite"></div>
                    <button type="button" class="btn btn-outline-danger btn-sm ml-auto" <?= $pode_excluir ? 'id="btnAbrirRemover" disabled' : bloqueio_permissao('707.04') ?>>
                        <i class="fas fa-trash-alt mr-1"></i> Remover selecionados
                    </button>
                </div>
                <div id="datatable-list-ordens"></div>
            </div>
        </div>
    </div>
</div>

<?php if ($pode_excluir): ?>
    <?= $this->section('delete_content') ?>
    <div class="row col-sm-12">
        <p class="mb-2">Remover definitivamente a(s) ordem(ns) selecionada(s)?</p>
        <p class="text-muted small mb-0">Ordem já faturada não pode ser removida; nesse caso nenhuma é removida. Estorne antes. Os extras que estavam na prévia voltam a ficar em aberto.</p>
    </div>
    <?= $this->endSection() ?>
    <?= $this->include('includes/modals/delete') ?>
<?php endif ?>

<?= $this->endSection() ?>
