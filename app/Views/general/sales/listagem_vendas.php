<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * Listagem comum de Vendas > Pedidos, Orçamentos e Ordens de serviço (App\Libraries\ListagemVendas).
 * $tela: pedidos | orcamentos | os; $t: configuração da tela.
 */
$pedidos = $tela === 'pedidos';
$aberta = !$pedidos;
// Pedidos: sem 019.03 nem 019.04 a tela nem abre; sem uma delas a origem fica fixa
$alterar = $pedidos ? '019.05' : '017.06';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1><?= esc($t['titulo']) ?></h1>
            <div class="tela-acoes">
                <?= botao_ajuda($t['ajuda'][0], $t['ajuda'][1]) ?>
                <?php if ($aberta): ?>
                    <button type="button" class="btn btn-outline-danger" id="btnRemover" disabled <?= bloqueio_permissao('017.07') ?>>
                        <i class="fas fa-trash-alt mr-1"></i> Remover selecionados
                    </button>
                <?php endif ?>
                <div class="btn-group">
                    <button <?= bloqueio_permissao($t['relatorios']) ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao($t['novo'][2]) ?> href="<?= base_url($t['novo'][0]) ?>" class="btn btn-primary">
                    <i class="fas fa-plus mr-1"></i> <?= esc($t['novo'][1]) ?>
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" data-tela="<?= esc($tela) ?>" data-rota="<?= esc($t['rota']) ?>" data-padrao="<?= esc($t['padrao']) ?>"
    data-singular="<?= esc($t['singular']) ?>" data-plural="<?= esc($t['plural']) ?>"
    <?= bloqueio_permissao($alterar, 'data-aviso-alterar') ?>
    <?= bloqueio_permissao('017.11', 'data-aviso-aprovar') ?>
    <?= bloqueio_permissao('017.10', 'data-aviso-reprovar') ?>
    <?= bloqueio_permissao('019.06', 'data-aviso-estornar') ?>
    <?= bloqueio_permissao('019.25', 'data-aviso-cancelar') ?>
    <?= bloqueio_permissao('017.53', 'data-aviso-status') ?>
    <?= bloqueio_permissao('019.18', 'data-aviso-separar') ?>>
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros-vendas" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Cliente, CPF/CNPJ, vendedor ou número">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control">
                            <?php foreach ($t['situacoes'] as $valor => $nome): ?>
                                <option value="<?= esc($valor) ?>" <?= $valor === $t['padrao'] ? 'selected' : '' ?>><?= esc($nome) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_status">Status</label>
                        <select id="filtro_status" class="form-control">
                            <option value="">Todos</option>
                        </select>
                    </div>
                    <?php if ($pedidos && count($origens) > 1): ?>
                        <div class="form-group">
                            <label for="filtro_origem">Origem</label>
                            <select id="filtro_origem" class="form-control">
                                <option value="">Orçamentos e OS</option>
                                <option value="orcamento">Orçamentos</option>
                                <option value="os">Ordens de serviço</option>
                            </select>
                        </div>
                    <?php endif ?>
                    <div class="form-group">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_tipo">Período de</label>
                        <select id="filtro_data_tipo" class="form-control">
                            <option value="cadastro">Cadastro</option>
                            <?php if ($pedidos): ?><option value="pedido">Pedido (aprovação)</option><?php endif ?>
                            <option value="entrega">Previsão de entrega</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicio">De</label>
                        <input type="date" id="filtro_data_inicio" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_fim">até</label>
                        <input type="date" id="filtro_data_fim" class="form-control">
                    </div>
                    <div class="form-group">
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
                <div class="tela-resumo" id="resumo_filtros" aria-live="polite"></div>
            </div>
            <div class="card-body pt-0">
                <div id="datatable-list-vendas"></div>
            </div>
        </div>
    </div>
</div>

<?php if ($pedidos): ?>
    <?= $this->include('includes/modals/separacao_pedido') ?>
<?php endif ?>

<?= $this->endSection() ?>
