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
// Etiquetas (pedido e caixas da separação): 322.01 Etiquetas - Pedidos ou 017.27 Orçamentos > Etiquetas
$avisoEtiquetas = has_permission('322.01') || has_permission('017.27') ? '' : bloqueio_permissao('017.27');
// Exportar: PDF com a permissão de relatórios e XLSX/CSV com a de planilha (orçamentos: 017.64, como o desktop); o menu
// só fica bloqueado sem nenhuma das duas
$permPlanilha = \App\Libraries\ListagemVendas::permissaoExportacao($t, 'xlsx');
$permPdf = \App\Libraries\ListagemVendas::permissaoExportacao($t, 'pdf');
$avisoExportar = has_permission($permPlanilha) || has_permission($permPdf) ? '' : bloqueio_permissao($permPdf);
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
                <?php if ($aberta): ?>
                    <?php /* Atualizar custos e valores dos selecionados (017.70, menu da consulta do desktop) */ ?>
                    <button type="button" class="btn btn-outline-secondary" id="btnAtualizarValores" <?= bloqueio_permissao('017.70') ?> title="Leva os itens dos selecionados ao preço e ao custo atuais (mostra o antes e o depois antes de gravar)">
                        <i class="fas fa-sync-alt mr-1"></i> Atualizar valores
                    </button>
                <?php endif ?>
                <button type="button" class="btn btn-outline-secondary" id="btnEtiquetas" <?= $tela === 'os' ? bloqueio_permissao('017.27') : $avisoEtiquetas ?> title="Imprimir etiquetas dos registros selecionados (Parâmetros &gt; Configurações de etiquetas)">
                    <i class="fas fa-tags mr-1"></i> Etiquetas
                </button>
                <div class="btn-group">
                    <button <?= $avisoExportar ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx" <?= bloqueio_permissao($permPlanilha) ?>><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv" <?= bloqueio_permissao($permPlanilha) ?>><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf" <?= bloqueio_permissao($permPdf) ?>><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                        <div class="dropdown-divider"></div>
                        <h6 class="dropdown-header">Produtos e serviços (uma linha por item)</h6>
                        <a class="dropdown-item btn-exportar-itens" href="#" data-formato="xlsx" <?= bloqueio_permissao($permPlanilha) ?>><i class="fas fa-file-excel text-success mr-2"></i>Dos selecionados ou filtrados (XLSX)</a>
                        <a class="dropdown-item btn-exportar-itens" href="#" data-formato="csv" <?= bloqueio_permissao($permPlanilha) ?>><i class="fas fa-file-csv text-secondary mr-2"></i>Dos selecionados ou filtrados (CSV)</a>
                        <?php if (in_array($tela, ['orcamentos', 'os'], true)): ?>
                            <div class="dropdown-divider"></div>
                            <a class="dropdown-item" href="#" id="btnRelatorioPersonalizado" <?= bloqueio_permissao($permPdf) ?>><i class="fas fa-print text-primary mr-2"></i>Relatório personalizado…</a>
                        <?php endif ?>
                    </div>
                </div>
                <?php if ($pedidos): ?>
                    <?php /* Faturar os selecionados (019.16): pedidos do mesmo cliente, empresa e transação numa nota só (general/sales/utils/faturar_pedido.js) */ ?>
                    <button type="button" class="btn btn-outline-primary" id="btnFaturarSelecionados" <?= bloqueio_permissao('019.16') ?> title="Marque na grid os pedidos do mesmo cliente para faturar numa nota só">
                        <i class="fas fa-file-invoice mr-1"></i> Faturar
                    </button>
                <?php endif ?>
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
    <?= bloqueio_permissao('019.16', 'data-aviso-faturar') ?>
    <?= bloqueio_permissao('019.06', 'data-aviso-estornar') ?>
    <?= bloqueio_permissao('019.25', 'data-aviso-cancelar') ?>
    <?= bloqueio_permissao('017.53', 'data-aviso-status') ?>
    <?= bloqueio_permissao('019.18', 'data-aviso-separar') ?>
    <?= bloqueio_permissao($pedidos ? '019.15' : '017.20', 'data-aviso-observacoes') ?>
    <?= bloqueio_permissao('017.12', 'data-aviso-duplicar') ?>
    <?php /* Janelas de produtos e serviços e laudo técnico, com as permissões do desktop (ORCAMENTOS.pas) */ ?>
    <?= bloqueio_permissao($pedidos ? '019.11' : '017.17', 'data-aviso-produtos') ?>
    <?= bloqueio_permissao('019.11', 'data-aviso-servicos') ?>
    <?= bloqueio_permissao('017.44', 'data-aviso-laudo') ?>
    <?php /* Imprimir e e-mail: permissão de impressão do desktop (FuncaoImprimirOrca), 019.08 em pedidos e 017.09 em orçamentos/OS */ ?>
    <?= bloqueio_permissao($pedidos ? '019.08' : '017.09', 'data-aviso-imprimir') ?>
    <?= bloqueio_permissao($pedidos ? '019.08' : '017.09', 'data-aviso-imprimir-modelo') ?>
    <?php /* Assinatura eletrônica (Mais ações > Enviar ao cliente; só com a MaestriaTech Assinatura ou a D4Sign ligada) */ ?>
    <?= bloqueio_permissao('017.86', 'data-aviso-assinatura') ?>
    <?= bloqueio_permissao($pedidos ? '019.08' : '017.09', 'data-aviso-email') ?>
    <?= bloqueio_permissao($pedidos ? '019.08' : '017.09', 'data-aviso-link-online') ?>
    <?= bloqueio_permissao('1027.07', 'data-aviso-link-pagamento') ?>
    <?= bloqueio_permissao('1027.06', 'data-aviso-cartao-link') ?>
    <?= bloqueio_permissao('019.37', 'data-aviso-vendedor') ?>
    <?= bloqueio_permissao($permPdf, 'data-aviso-relatorio-os') ?>
    <?= bloqueio_permissao('017.70', 'data-aviso-atualizar-valores') ?>
    <?= bloqueio_permissao($permPlanilha, 'data-aviso-exportar-itens') ?>
    <?php /* Mais ações do menu da consulta do desktop: permissão da fase (orçamento/OS em aberto ou pedido) */ ?>
    <?= bloqueio_permissao($pedidos ? '019.24' : '017.43', 'data-aviso-destacar') ?>
    <?= bloqueio_permissao($pedidos ? '019.13' : '017.19', 'data-aviso-pronta-entrega') ?>
    <?= bloqueio_permissao('017.26', 'data-aviso-aprovacao-cliente') ?>
    <?php /* Solicitar / Cancelar solicitação de aprovação (menu da consulta de orçamentos do desktop) */ ?>
    <?= bloqueio_permissao('017.81', 'data-aviso-solicitar-aprovacao') ?>
    <?= bloqueio_permissao('017.82', 'data-aviso-cancelar-solicitacao') ?>
    <?= bloqueio_permissao('464.11', 'data-aviso-conta-corrente') ?>
    <?= bloqueio_permissao('019.12', 'data-aviso-baixar') ?>
    <?= bloqueio_permissao('019.17', 'data-aviso-entrega') ?>
    <?= bloqueio_permissao('019.14', 'data-aviso-reabrir') ?>
    <?= bloqueio_permissao('063.02', 'data-aviso-montagem') ?>
    <?= bloqueio_permissao('696.01', 'data-aviso-comissao-marketplace') ?>
    <?= bloqueio_permissao('696.06', 'data-aviso-comissao-marketplace-pdf') ?>
    <?= bloqueio_permissao('017.27', 'data-aviso-etiquetas-os') ?>
    <?= $avisoEtiquetas !== '' ? bloqueio_permissao('017.27', 'data-aviso-etiquetas') . ' ' . bloqueio_permissao('017.27', 'data-aviso-etiquetas-caixas') : '' ?>>
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros-vendas" class="tela-filtros tela-filtros-vendas" onsubmit="return false" role="search">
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
                    <div class="form-group filtro-periodo">
                        <label for="filtro_data_tipo">Período de</label>
                        <select id="filtro_data_tipo" class="form-control">
                            <option value="cadastro">Cadastro</option>
                            <?php if ($pedidos): ?><option value="pedido">Pedido (aprovação)</option><?php endif ?>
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
                                title="Combine condições com qualquer campo do registro, inclusive os que não aparecem na grid">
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
