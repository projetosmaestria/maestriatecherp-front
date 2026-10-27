<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Veículos</h1>
            <div class="tela-acoes">
                <?php if ($permissoes['pode_excluir']): ?>
                    <button type="button" class="btn btn-outline-danger" data-toggle="modal" data-target="#modalDelete" id="btnAbrirRemover" disabled>
                        <i class="fas fa-trash-alt mr-1"></i> Remover selecionados
                    </button>
                <?php endif ?>
                <?php if ($permissoes['pode_relatorio']): ?>
                    <div class="btn-group">
                        <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                            <i class="fas fa-file-export mr-1"></i> Exportar
                        </button>
                        <div class="dropdown-menu dropdown-menu-right">
                            <h6 class="dropdown-header">Com os filtros aplicados</h6>
                            <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                            <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                            <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                        </div>
                    </div>
                <?php endif ?>
                <?php if ($permissoes['pode_novo']): ?>
                    <a href="<?= base_url('general/vehicles/create') ?>" class="btn btn-primary">
                        <i class="fas fa-plus mr-1"></i> Novo veículo
                    </a>
                <?php endif ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela" data-pode-alterar="<?= $permissoes['pode_alterar'] ? 1 : 0 ?>" data-pode-excluir="<?= $permissoes['pode_excluir'] ? 1 : 0 ?>">
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros-veiculos" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Placa, modelo, cliente, frota ou código">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_marca">Marca</label>
                        <select id="filtro_marca" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_combustivel">Combustível</label>
                        <select id="filtro_combustivel" class="form-control">
                            <option value="">Todos</option>
                            <?php foreach ($combustiveis as $combustivel): ?>
                                <option value="<?= esc($combustivel, 'attr') ?>"><?= esc(mb_convert_case($combustivel, MB_CASE_TITLE, 'UTF-8')) ?></option>
                            <?php endforeach ?>
                        </select>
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
                <div id="datatable-list-vehicles"></div>
            </div>
        </div>
    </div>
</div>

<?php if ($permissoes['pode_excluir']): ?>
    <?= $this->section('delete_content') ?>
    <div class="row col-sm-12">
        <p class="mb-2">Remover definitivamente o(s) veículo(s) selecionado(s)?</p>
        <p class="text-muted small mb-0">Veículos usados em pedidos, notas, CT-e, expedições, pesagens ou com observações não podem ser removidos. Os vínculos com motoristas saem junto.</p>
    </div>
    <?= $this->endSection() ?>
    <?= $this->include('includes/modals/delete') ?>
<?php endif ?>

<?= $this->endSection() ?>
