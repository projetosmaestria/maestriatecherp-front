<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Produtos</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-cadastro-de-produtos', 'o cadastro de produtos') ?>
                <button type="button" class="btn btn-outline-danger" <?= $pode_excluir ? 'data-toggle="modal" data-target="#modalDelete" id="btnAbrirRemover" disabled' : bloqueio_permissao('009.04') ?>>
                    <i class="fas fa-trash-alt mr-1"></i> Remover selecionados
                </button>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('009.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('009.02') ?> href="<?= base_url('general/products/create') ?>" class="btn btn-primary">
                    <i class="fas fa-plus mr-1"></i> Novo produto
                </a>
            </div>
        </div>
    </div>
</div>

<?php
// Ações do menu "Mais ações" (linha e prévia): sem a permissão o item aparece e o clique mostra o aviso
$avisosAcoes = [
    'alterar' => '009.03', 'clientes' => '009.07', 'fornecedores' => '009.12', 'orcamentos' => '009.45', 'icms' => '009.20',
    'ipi' => '009.30', 'movimentacao' => '009.34', 'duplicar' => ['009.21', '009.02'],
    'estrutura' => '009.08', 'onde_usado' => '009.08', 'troca_componente' => '009.43', 'relatorios' => '009.05',
    'lotes' => '009.23', 'historico' => '009.27', 'obs_inserir' => '009.28', 'obs_excluir' => '009.29',
    'magento2' => '433.68', 'enderecos' => '1039.01', 'destacar' => '009.44',
];
// Atalhos e consultas a partir do estoque (decisões de 28/11/2026): permissão da tela de destino ou da consulta
$avisosAcoes += [
    'comprado' => '028.01', 'montando' => '063.01', 'ncm' => '363.01', 'estatisticas' => '394.01',
    'unidades' => '009.26', 'precos_cliente' => '009.22', 'inventariado' => '009.14',
];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigos) => bloqueio_permissao($codigos, 'data-aviso-' . $acao), array_keys($avisosAcoes), $avisosAcoes)));
// Pedidos de venda (019.03 ou 019.04) e contratos (017.01 ou 019.01): basta uma das consultas, como as telas de vendas
if (!has_permission('019.03') && !has_permission('019.04')) {
    $atributosAvisos .= ' ' . bloqueio_permissao('019.03', 'data-aviso-vendido_pedidos');
}
if (!has_permission('017.01') && !has_permission('019.01')) {
    $atributosAvisos .= ' ' . bloqueio_permissao('017.01', 'data-aviso-vendido_contratos');
}
?>
<div class="content tela" <?= $atributosAvisos ?> data-pode-excluir="<?= $pode_excluir ? 1 : 0 ?>" data-ver-inativos="<?= $ver_inativos ? 1 : 0 ?>">
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Descrição, código, código de barras, referência ou marca">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_grupo">Grupo</label>
                        <select id="filtro_grupo" class="form-control">
                            <option value="">Todos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_subgrupo">Subgrupo</label>
                        <select id="filtro_subgrupo" class="form-control" disabled>
                            <option value="">Todos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_marca">Marca</label>
                        <select id="filtro_marca" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo">Tipo</label>
                        <select id="filtro_tipo" class="form-control">
                            <option value="">Todos</option>
                            <?php foreach ($tipos as $valor => $nome): ?>
                                <option value="<?= $valor ?>"><?= esc($nome) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_ativo">Situação</label>
                        <select id="filtro_ativo" class="form-control" data-segmentos <?= $ver_inativos ? '' : 'disabled title="Ver produtos inativos exige a permissão 009.10"' ?>>
                            <option value="S" selected>Ativos</option>
                            <option value="N">Inativos</option>
                            <option value="">Todos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_unidade">Estoque na unidade</label>
                        <select id="filtro_unidade" class="form-control" data-segmentos title="Unidade em que a coluna Estoque é exibida">
                            <option value="saida" data-rotulo="Saída" selected>De saída (venda)</option>
                            <option value="entrada" data-rotulo="Entrada">De entrada (compra)</option>
                            <option value="base" data-rotulo="Base">Base (fator 1)</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do produto, inclusive os que não aparecem na grid">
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
                <div id="grid-lista"></div>
            </div>
        </div>
    </div>
</div>

<?php if ($pode_excluir): ?>
    <?= $this->section('delete_content') ?>
    <div class="row col-sm-12">
        <p class="mb-2">Remover definitivamente o(s) produto(s) selecionado(s)?</p>
        <p class="text-muted small mb-0">Produtos com movimento (pedidos, compras, notas, estoque, produção) ou integração não podem ser removidos; nesses casos, inative o cadastro.</p>
    </div>
    <?= $this->endSection() ?>
    <?= $this->include('includes/modals/delete') ?>
<?php endif ?>

<?= $this->endSection() ?>
