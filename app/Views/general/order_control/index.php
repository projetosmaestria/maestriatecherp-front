<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * Vendas > Controle de pedidos (App\Controllers\General\Order_control): quadro e lista dos pedidos de venda com a etapa
 * da entrega (Pedido, Faturado, Em trânsito, Entregue). Avisos de permissão no .tela: os mesmos do menu de pedidos de
 * Vendas > Pedidos (general/sales/listagem_vendas.php), que a prévia e o "Mais ações" reaproveitam.
 */
$avisoEtiquetas = has_permission('322.01') || has_permission('017.27') ? '' : bloqueio_permissao('017.27');
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho tn-titulo">
            <div>
                <h1>Controle de pedidos</h1>
                <p>Acompanhe cada pedido do faturamento até a entrega: pedido, faturado, em trânsito e entregue.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-controle-de-pedidos', 'o controle de pedidos') ?>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('019.07') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <a <?= has_permission('019.03') || has_permission('019.04') ? '' : bloqueio_permissao('019.03') ?> href="<?= base_url('general/sales') ?>" class="btn btn-primary">
                    <i class="fas fa-list mr-1"></i> Pedidos de venda
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" data-tela="pedidos" data-padrao="<?= esc($padrao) ?>"
    <?= bloqueio_permissao('019.05', 'data-aviso-alterar') ?>
    <?= bloqueio_permissao('017.11', 'data-aviso-aprovar') ?>
    <?= bloqueio_permissao('017.10', 'data-aviso-reprovar') ?>
    <?= bloqueio_permissao('019.06', 'data-aviso-estornar') ?>
    <?= bloqueio_permissao('019.25', 'data-aviso-cancelar') ?>
    <?= bloqueio_permissao('017.53', 'data-aviso-status') ?>
    <?= bloqueio_permissao('019.18', 'data-aviso-separar') ?>
    <?= bloqueio_permissao('019.15', 'data-aviso-observacoes') ?>
    <?= bloqueio_permissao('017.12', 'data-aviso-duplicar') ?>
    <?= bloqueio_permissao('019.11', 'data-aviso-produtos') ?>
    <?= bloqueio_permissao('019.11', 'data-aviso-servicos') ?>
    <?= bloqueio_permissao('017.44', 'data-aviso-laudo') ?>
    <?= bloqueio_permissao('019.08', 'data-aviso-imprimir') ?>
    <?= bloqueio_permissao('019.08', 'data-aviso-imprimir-modelo') ?>
    <?php /* Assinatura eletrônica (Mais ações > Enviar ao cliente; só com a MaestriaTech Assinatura ou a D4Sign ligada) */ ?>
    <?= bloqueio_permissao('017.86', 'data-aviso-assinatura') ?>
    <?= bloqueio_permissao('019.08', 'data-aviso-email') ?>
    <?= bloqueio_permissao('019.08', 'data-aviso-link-online') ?>
    <?= bloqueio_permissao('1027.07', 'data-aviso-link-pagamento') ?>
    <?= bloqueio_permissao('1027.06', 'data-aviso-cartao-link') ?>
    <?= bloqueio_permissao('019.37', 'data-aviso-vendedor') ?>
    <?= bloqueio_permissao('019.07', 'data-aviso-exportar-itens') ?>
    <?= bloqueio_permissao('019.24', 'data-aviso-destacar') ?>
    <?= bloqueio_permissao('019.13', 'data-aviso-pronta-entrega') ?>
    <?= bloqueio_permissao('464.11', 'data-aviso-conta-corrente') ?>
    <?= bloqueio_permissao('019.12', 'data-aviso-baixar') ?>
    <?= bloqueio_permissao('019.17', 'data-aviso-entrega') ?>
    <?= bloqueio_permissao('019.14', 'data-aviso-reabrir') ?>
    <?= bloqueio_permissao('063.02', 'data-aviso-montagem') ?>
    <?= bloqueio_permissao('696.01', 'data-aviso-comissao-marketplace') ?>
    <?= bloqueio_permissao('696.06', 'data-aviso-comissao-marketplace-pdf') ?>
    <?= bloqueio_permissao('019.07', 'data-aviso-exportar') ?>
    <?= $avisoEtiquetas !== '' ? bloqueio_permissao('017.27', 'data-aviso-etiquetas') . ' ' . bloqueio_permissao('017.27', 'data-aviso-etiquetas-caixas') : '' ?>>
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-controle" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Cliente, CPF/CNPJ, vendedor ou número do pedido">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_visao">Ver como</label>
                        <select id="filtro_visao" class="form-control" data-segmentos>
                            <option value="quadro">Quadro</option>
                            <option value="lista">Lista</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control">
                            <?php foreach ($situacoes as $valor => $nome): ?>
                                <option value="<?= esc($valor) ?>" <?= $valor === $padrao ? 'selected' : '' ?>><?= esc($nome) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group filtro-so-lista d-none">
                        <label for="filtro_etapa">Etapa</label>
                        <select id="filtro_etapa" class="form-control">
                            <option value="">Todas</option>
                            <option value="pedido">Pedido</option>
                            <option value="faturado">Faturado</option>
                            <option value="transito">Em trânsito</option>
                            <option value="entregue">Entregue</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_status">Status</label>
                        <select id="filtro_status" class="form-control">
                            <option value="">Todos</option>
                        </select>
                    </div>
                    <?php if (count($origens) > 1): ?>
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
                        <label for="filtro_projeto">Projeto</label>
                        <select id="filtro_projeto" class="form-control">
                            <option value="">Todos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_ecommerce">Canal</label>
                        <select id="filtro_ecommerce" class="form-control" data-segmentos>
                            <option value="">Todos</option>
                            <option value="S" data-rotulo="E-commerce">Só e-commerce</option>
                        </select>
                    </div>
                    <div class="form-group filtro-periodo">
                        <label for="filtro_data_tipo">Período de</label>
                        <select id="filtro_data_tipo" class="form-control">
                            <option value="pedido">Pedido (aprovação)</option>
                            <option value="cadastro">Cadastro</option>
                            <option value="entrega">Previsão de entrega</option>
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
                                title="Combine condições com qualquer campo do pedido, da nota e do rastreamento">
                                <i class="fas fa-sliders-h mr-1"></i> Filtro avançado <span class="badge badge-primary fa-qtd d-none"></span>
                            </button>
                            <button type="button" class="btn btn-outline-primary dropdown-toggle dropdown-toggle-split" data-toggle="dropdown" aria-expanded="false" title="Filtros salvos e prontos">
                                <span class="sr-only">Filtros salvos</span>
                            </button>
                            <div class="dropdown-menu dropdown-menu-right" id="menu_filtros_salvos"></div>
                        </div>
                        <button type="button" id="btnColunasGrid" class="btn btn-outline-secondary filtro-so-lista d-none" title="Escolher as colunas da lista (vale só para você)">
                            <i class="fas fa-columns mr-1"></i> Colunas
                        </button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar todos os filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                        <div class="custom-control custom-switch ml-1 align-self-center" title="Recarrega o quadro e a lista a cada 3 minutos">
                            <input type="checkbox" class="custom-control-input" id="filtro_atualizar">
                            <label class="custom-control-label" for="filtro_atualizar">Atualizar a cada 3 min</label>
                        </div>
                    </div>
                </form>
                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
            </div>
        </div>

        <div class="card tn-card-grid">
            <div class="card-body">
                <div id="visao_quadro">
                    <div class="cp-kanban" id="quadro" aria-label="Pedidos por etapa da entrega"></div>
                </div>
                <div id="visao_lista" class="d-none">
                    <div id="datatable-list-controle"></div>
                </div>
            </div>
        </div>
    </div>
</div>

<?= $this->include('includes/modals/separacao_pedido') ?>

<?= $this->endSection() ?>
