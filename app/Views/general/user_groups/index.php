<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Grupos de usuários</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-cadastro-de-grupos-de-usuarios', 'o cadastro de grupos de usuários') ?>
                <button type="button" class="btn btn-outline-danger" <?= $permissoes['pode_excluir'] ? 'data-toggle="modal" data-target="#modalDelete" id="btnAbrirRemover" disabled' : bloqueio_permissao('407.04') ?>>
                    <i class="fas fa-trash-alt mr-1"></i> Remover selecionados
                </button>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('407.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('407.02') ?> href="<?= base_url('general/user_groups/create') ?>" class="btn btn-primary">
                    <i class="fas fa-plus mr-1"></i> Novo grupo
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('407.03', 'data-aviso-alterar') ?> data-pode-excluir="<?= $permissoes['pode_excluir'] ? 1 : 0 ?>" <?= bloqueio_permissao(['407.02', '407.06'], 'data-aviso-duplicar') ?>>
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros-grupos" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Descrição ou código">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_ativo">Situação</label>
                        <select id="filtro_ativo" class="form-control" data-segmentos>
                            <option value="S" selected>Ativos</option>
                            <option value="N">Inativos</option>
                            <option value="">Todos</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
            </div>
            <div class="card-body pt-0">
                <div id="datatable-list-user_groups"></div>
            </div>
        </div>
    </div>
</div>

<?php if ($permissoes['pode_excluir']): ?>
    <?= $this->section('delete_content') ?>
    <div class="row col-sm-12">
        <p class="mb-2">Remover definitivamente o(s) grupo(s) selecionado(s) e as permissões dele(s)?</p>
        <p class="text-muted small mb-0">Grupos com colaboradores não podem ser removidos; nesses casos, inative o cadastro. As permissões já copiadas para os colaboradores não são alteradas.</p>
    </div>
    <?= $this->endSection() ?>
    <?= $this->include('includes/modals/delete') ?>
<?php endif ?>

<?= $this->endSection() ?>
