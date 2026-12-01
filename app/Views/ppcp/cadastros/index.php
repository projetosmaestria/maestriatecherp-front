<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/** @var array $cadastro configuração de App\Controllers\Ppcp\Cadastros::CADASTROS */
$c = $cadastro;
$item = $c['item'];
$base = 'ppcp/cadastros/' . $c['chave'];
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1><?= esc($c['titulo']) ?></h1>
            <div class="tela-acoes">
                <?= isset($c['ajuda']) ? botao_ajuda($c['ajuda'], 'o cadastro de ' . mb_strtolower($c['titulo'])) : botao_ajuda(\App\Controllers\Ppcp\Cadastros::AJUDA, 'os cadastros da produção', $c['ancora']) ?>
                <button type="button" class="btn btn-outline-danger" <?= $pode_excluir ? 'data-toggle="modal" data-target="#modalDelete" id="btnAbrirRemover" disabled' : bloqueio_permissao($item . '.04') ?>>
                    <i class="fas fa-trash-alt mr-1"></i> Remover selecionados
                </button>
                <div class="btn-group">
                    <button <?= bloqueio_permissao($item . '.' . $c['relatorios']) ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao($item . '.02') ?> href="<?= base_url($base . '/create') ?>" class="btn btn-primary">
                    <i class="fas fa-plus mr-1"></i> <?= esc($c['novo']) ?>
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" id="tela_cadastro" data-cadastro="<?= esc($c['chave'], 'attr') ?>" data-pode-excluir="<?= $pode_excluir ? 1 : 0 ?>"
    <?= bloqueio_permissao($item . '.03', 'data-aviso-alterar') ?><?php foreach ($c['avisos'] ?? [] as $acao => $codigo): ?> <?= bloqueio_permissao($codigo, 'data-aviso-' . $acao) ?><?php endforeach ?>>
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="<?= esc($c['busca'], 'attr') ?>">
                        </div>
                    </div>
                    <?php foreach ($c['filtros'] as $campo => $f): ?>
                        <div class="form-group">
                            <label for="filtro_<?= $campo ?>"><?= esc($f[0]) ?></label>
                            <select id="filtro_<?= $campo ?>" class="form-control filtro-rapido" data-campo="<?= $campo ?>" data-padrao="<?= esc((string) array_key_first($f[1]), 'attr') ?>"<?= count($f[1]) <= 3 ? ' data-segmentos' : '' ?>>
                                <?php foreach ($f[1] as $valor => $texto): ?>
                                    <option value="<?= esc((string) $valor, 'attr') ?>" data-rotulo="<?= esc(trim(strtok($texto, '(')), 'attr') ?>"><?= esc($texto) ?></option>
                                <?php endforeach ?>
                            </select>
                        </div>
                    <?php endforeach ?>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do cadastro, inclusive os que não aparecem na grid">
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
        <p class="mb-2">Remover definitivamente o(s) registro(s) selecionado(s)?</p>
        <p class="text-muted small mb-0"><?= esc($c['remover']) ?> Se algum selecionado estiver em uso, nenhum é removido.</p>
    </div>
    <?= $this->endSection() ?>
    <?= $this->include('includes/modals/delete') ?>
<?php endif ?>

<?= $this->endSection() ?>
