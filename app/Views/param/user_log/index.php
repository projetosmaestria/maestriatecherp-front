<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>Log de usuário</h1>
                <small class="text-muted">Inclusões, alterações e exclusões feitas pelo Maestria ERP nos cadastros.</small>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-log-de-usuario', 'o log de usuário') ?>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('065.03') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="content tela" id="tela-log" data-cadastros="<?= esc(json_encode($cadastros), 'attr') ?>">
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros-log" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Nome, código do registro, campo ou valor alterado">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicio">De</label>
                        <input type="date" id="filtro_data_inicio" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_fim">Até</label>
                        <input type="date" id="filtro_data_fim" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_usuario">Usuário</label>
                        <select id="filtro_usuario" class="form-control">
                            <option value="">Todos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_tabela">Cadastro</label>
                        <select id="filtro_tabela" class="form-control">
                            <option value="">Todos</option>
                            <?php foreach ($cadastros as $tabela => $cadastro): ?>
                                <option value="<?= esc($tabela, 'attr') ?>"><?= esc($cadastro['nome']) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_acao">Ação</label>
                        <select id="filtro_acao" class="form-control" data-segmentos>
                            <option value="">Todas</option>
                            <option value="I">Inclusão</option>
                            <option value="A">Alteração</option>
                            <option value="E">Exclusão</option>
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
                <div id="datatable-list-log"></div>
            </div>
        </div>
    </div>
</div>

<!-- Detalhe de uma alteração -->
<div class="modal fade" id="modal-log-detalhe" tabindex="-1" role="dialog" aria-labelledby="modal_log_titulo" aria-hidden="true">
    <div class="modal-dialog modal-lg modal-dialog-scrollable" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="modal_log_titulo">Detalhe da alteração</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <ul class="historico-lista" id="log_detalhe"></ul>
            </div>
            <div class="modal-footer">
                <a href="#" class="btn btn-outline-primary" id="log_abrir_registro" target="_blank" rel="noopener"><i class="fas fa-external-link-alt mr-1"></i> Abrir cadastro</a>
                <button type="button" class="btn btn-secondary" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
