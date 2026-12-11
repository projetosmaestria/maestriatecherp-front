<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$avisos = ['novo' => '088.02', 'encerrar' => '088.03', 'cancelar' => '088.04', 'relatorios' => '088.05', 'contagem' => '089.01', 'recontagem' => '090.01',
    'formulario' => '091.01', 'final' => '094.01', 'diferenca' => '095.01', 'inventario' => '096.02'];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigo) => bloqueio_permissao($codigo, 'data-aviso-' . $acao), array_keys($avisos), $avisos)));
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Balanços</h1>
                <p>Contagem do estoque de um setor: abra o balanço, conte, confira as diferenças e encerre para acertar o estoque</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-balancos', 'os balanços de estoque') ?>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('088.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                        <div class="dropdown-divider"></div>
                        <h6 class="dropdown-header">Por setor</h6>
                        <a class="dropdown-item" href="#" id="btn_faltantes"><i class="fas fa-clipboard-list text-secondary mr-2"></i>Produtos faltantes para contagem</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('088.02') ?> href="<?= base_url('purchase/inventory_counts/create') ?>" class="btn btn-primary">
                    <i class="fas fa-plus mr-1"></i> Novo balanço
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= $atributosAvisos ?>>
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Nº do balanço, setor, grupo, marca ou código de um produto">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_setor">Setor</label>
                        <select id="filtro_setor" class="form-control">
                            <option value="" selected>Todos os setores</option>
                            <?php foreach ($setores as $codigo => $nome): ?>
                                <option value="<?= esc($codigo) ?>"><?= esc($codigo . ' - ' . $nome) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <option value="" selected>Todos</option>
                            <option value="A" data-rotulo="Abertos">Abertos</option>
                            <option value="E" data-rotulo="Encerrados">Encerrados</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicial">Aberto de</label>
                        <input type="date" id="filtro_data_inicial" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_final">Até</label>
                        <input type="date" id="filtro_data_final" class="form-control">
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do balanço, inclusive os que não aparecem na grid">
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
                <div id="grid-lista"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
