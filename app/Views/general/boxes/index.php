<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Caixas / carrinhos</h1>
            <div class="tela-acoes">
                <?php if ($permissoes['pode_excluir']): ?>
                    <button type="button" class="btn btn-outline-danger" data-toggle="modal" data-target="#modalDelete" id="btnAbrirRemover" disabled>
                        <i class="fas fa-ban mr-1"></i> Inativar selecionados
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
                    <a href="<?= base_url('general/boxes/create') ?>" class="btn btn-primary">
                        <i class="fas fa-plus mr-1"></i> Novo caixa / carrinho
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
                <form id="filtros-caixas" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Código / QR Code ou nome">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_empresa">Empresa</label>
                        <select id="filtro_empresa" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control">
                            <option value="">Todas</option>
                            <?php foreach ($situacoes as $valor => $nome): ?>
                                <option value="<?= $valor ?>"><?= esc($nome) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_ativo">Cadastro</label>
                        <select id="filtro_ativo" class="form-control">
                            <option value="S" selected>Ativos</option>
                            <option value="N">Inativos</option>
                            <option value="">Todos</option>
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
                <div id="datatable-list-boxes"></div>
            </div>
        </div>
    </div>
</div>

<?php if ($permissoes['pode_excluir']): ?>
    <?= $this->section('delete_content') ?>
    <div class="row col-sm-12">
        <p class="mb-2">Inativar o(s) caixa(s)/carrinho(s) selecionado(s)?</p>
        <p class="text-muted small mb-0">O cadastro e o histórico de uso são mantidos; caixas em uso ou aguardando conferência não podem ser inativados.</p>
    </div>
    <?= $this->endSection() ?>
    <?= $this->include('includes/modals/delete') ?>
<?php endif ?>

<?= $this->endSection() ?>
