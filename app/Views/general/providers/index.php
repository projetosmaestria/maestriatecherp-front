<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
$atividades = [
    'D' => 'Distribuidora',
    'I' => 'Indústria',
    'R' => 'Revendedora',
    'P' => 'Prestadora de serviços',
    'O' => 'O.N.G.',
    'M' => 'Órgão público municipal',
    'E' => 'Órgão público estadual',
    'F' => 'Órgão público federal',
    'U' => 'Outro',
];
// Só os tipos que o colaborador pode visualizar (permissões 002.12 a 002.18)
$atividades = array_intersect_key($atividades, array_flip($permissoes['tipos_visiveis']));
?>


<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Fornecedores</h1>
            <div class="tela-acoes">
                <?php if ($permissoes['pode_excluir']): ?>
                    <button type="button" class="btn btn-outline-danger" data-toggle="modal" data-target="#modalDelete" id="btnAbrirRemover" disabled>
                        <i class="fas fa-trash-alt mr-1"></i> Remover selecionados
                    </button>
                <?php endif ?>
                <?php if ($permissoes['pode_exportar'] || $permissoes['pode_relatorio']): ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <?php if ($permissoes['pode_exportar']): ?>
                            <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                            <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <?php endif ?>
                        <?php if ($permissoes['pode_relatorio']): ?>
                            <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                        <?php endif ?>
                    </div>
                </div>
                <?php endif ?>
                <?php if ($permissoes['pode_novo']): ?>
                    <a href="<?= base_url('general/providers/create') ?>" class="btn btn-primary">
                        <i class="fas fa-plus mr-1"></i> Novo fornecedor
                    </a>
                <?php endif ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela" data-pode-alterar="<?= $permissoes['pode_alterar'] ? 1 : 0 ?>">
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros-fornecedor" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Nome, fantasia, CNPJ/CPF, cidade ou código">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_ativo">Situação</label>
                        <select id="filtro_ativo" class="form-control">
                            <option value="S" selected>Ativos</option>
                            <option value="N">Inativos</option>
                            <option value="">Todos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_ativ_empr">Atividade</label>
                        <select id="filtro_ativ_empr" class="form-control">
                            <option value="">Todas</option>
                            <?php foreach ($atividades as $codigo => $descricao): ?>
                                <option value="<?= $codigo ?>"><?= $descricao ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_estado">UF</label>
                        <select id="filtro_estado" class="form-control">
                            <option value="">Todas</option>
                            <?php foreach (get_uf() as $sigla => $nome): ?>
                                <option value="<?= $sigla ?>"><?= $sigla ?> - <?= $nome ?></option>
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
                <div id="datatable-list-providers"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->section('delete_content') ?>
<div class="row col-sm-12">
    <p class="mb-2">Remover definitivamente o(s) fornecedor(es) selecionado(s)?</p>
    <p class="text-muted small mb-0">A remoção não pode ser desfeita. Para fornecedores com compras, notas ou contas a pagar, prefira inativar o cadastro.</p>
</div>
<?= $this->endSection() ?>
<?= $this->include('includes/modals/delete') ?>

<?= $this->endSection() ?>
