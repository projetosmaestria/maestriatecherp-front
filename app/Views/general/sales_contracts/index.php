<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * Vendas > Contratos (cad_orca TIPO 4): listagem no padrão de telas (App\Libraries\ListagemVendas, tela "contratos").
 * Filtros, grid, prévia e Mais ações em public/dist/js/general/sales_contracts/.
 * Permissões: consulta 017.01 (em aberto) / 019.01 (finalizados); as ações levam o aviso no .tela (a API confere).
 */
?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Contratos de venda</h1>
                <p>Contratos com vigência, parcelas, adendos, reajuste, renovação e assinatura eletrônica</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda($t['ajuda'][0], $t['ajuda'][1]) ?>
                <button type="button" class="btn btn-outline-secondary" id="btnReajustar" <?= bloqueio_permissao('017.84') ?> title="Reajustar os contratos marcados na grid">
                    <i class="fas fa-percentage mr-1"></i> Reajustar
                </button>
                <?php $semImprimir = has_permission('017.08') || has_permission('019.07') ? '' : bloqueio_permissao('017.08'); ?>
                <button type="button" class="btn btn-outline-secondary d-none" id="btnCarne" <?= $semImprimir ?: 'disabled' ?> title="Carnê de pagamento dos contratos marcados na grid (até 10)">
                    <i class="fas fa-money-check mr-1"></i> Carnê
                </button>
                <button type="button" class="btn btn-outline-danger" id="btnRemover" disabled <?= bloqueio_permissao('017.07') ?>>
                    <i class="fas fa-trash-alt mr-1"></i> Remover selecionados
                </button>
                <div class="btn-group">
                    <button <?= has_permission('017.08') || has_permission('019.07') ? '' : bloqueio_permissao('017.08') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('017.05') ?> href="<?= base_url('sales/budget?tipo=4') ?>" class="btn btn-primary">
                    <i class="fas fa-plus mr-1"></i> Novo contrato
                </a>
            </div>
        </header>
    </div>
</div>

<div class="content tela" data-tela="contratos" data-rota="<?= esc($t['rota']) ?>" data-padrao="<?= esc($t['padrao']) ?>"
    data-singular="contrato" data-plural="contratos"
    <?= bloqueio_permissao('017.06', 'data-aviso-alterar') ?>
    <?= bloqueio_permissao('017.26', 'data-aviso-aprovar') ?>
    <?= bloqueio_permissao('017.11', 'data-aviso-finalizar') ?>
    <?= bloqueio_permissao('017.10', 'data-aviso-reprovar') ?>
    <?= bloqueio_permissao('019.25', 'data-aviso-cancelar') ?>
    <?= bloqueio_permissao('019.06', 'data-aviso-estornar') ?>
    <?= bloqueio_permissao('019.18', 'data-aviso-separar') ?>
    <?= bloqueio_permissao('017.56', 'data-aviso-status') ?>
    <?= bloqueio_permissao('017.12', 'data-aviso-duplicar') ?>
    <?= bloqueio_permissao('017.84', 'data-aviso-reajustar') ?>
    <?= bloqueio_permissao('017.85', 'data-aviso-renovar') ?>
    <?= bloqueio_permissao('017.86', 'data-aviso-assinatura') ?>
    <?= has_permission('017.08') || has_permission('019.07') ? '' : bloqueio_permissao('017.08', 'data-aviso-imprimir') ?>
    <?= has_permission('017.20') || has_permission('019.15') ? '' : bloqueio_permissao('017.20', 'data-aviso-observacoes') ?>
    <?= has_permission('102.01') ? '' : bloqueio_permissao('102.01', 'data-aviso-titulos') ?>
    <?= bloqueio_permissao('001.10', 'data-aviso-historico-cliente') ?>
    <?= bloqueio_permissao('1059.01', 'data-aviso-frequencia') ?>
    <?= bloqueio_permissao('1062.02', 'data-aviso-transferir') ?>>
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-contratos" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Cliente, CPF/CNPJ, vendedor ou número">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <?php $curtos = ['EA,AI,AP,FP' => 'Ativos', 'EA' => 'Abertos', 'AI,AP,FP' => 'Pedidos', 'CA' => 'Cancelados', 'todas' => 'Todas']; ?>
                            <?php foreach ($t['situacoes'] as $valor => $nome): ?>
                                <option value="<?= esc($valor) ?>" data-rotulo="<?= esc($curtos[$valor] ?? $nome) ?>" <?= $valor === $t['padrao'] ? 'selected' : '' ?>><?= esc($nome) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_vencimento">Vigência</label>
                        <select id="filtro_vencimento" class="form-control" data-segmentos>
                            <option value="" data-rotulo="Todas">Todas</option>
                            <option value="vencendo" data-rotulo="Vencendo">Vencendo no prazo de aviso</option>
                            <option value="vencidos" data-rotulo="Vencidos">Vencidos</option>
                            <option value="vigentes" data-rotulo="Vigentes">Vigentes hoje</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control"><option value="">Todas</option></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_vendedor">Vendedor</label>
                        <select id="filtro_vendedor" class="form-control"><option value="">Todos</option></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_cliente_texto">Cliente</label>
                        <div class="input-group">
                            <input type="text" id="filtro_cliente_texto" class="form-control" readonly placeholder="Todos" style="cursor:pointer">
                            <input type="hidden" id="filtro_cliente">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary" id="btnFiltroCliente" title="Escolher o cliente"><i class="fas fa-search"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group filtro-periodo">
                        <label for="filtro_data_tipo">Período de</label>
                        <select id="filtro_data_tipo" class="form-control">
                            <option value="cadastro">Cadastro</option>
                            <option value="inicio_vigencia">Início da vigência</option>
                            <option value="fim_vigencia">Fim da vigência</option>
                        </select>
                    </div>
                    <div class="form-group filtro-de">
                        <label for="filtro_data_inicio">De</label>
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
                                title="Combine condições com qualquer campo do contrato, inclusive os que não aparecem na grid">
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
                <div id="datatable-list-contratos"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->include('includes/modals/separacao_pedido') ?>

<?= $this->endSection() ?>
