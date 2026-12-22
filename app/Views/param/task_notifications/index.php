<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1><?= esc($pagetitle) ?></h1>
                <p>Os modelos do e-mail enviado aos envolvidos num lote de tarefas. O envio é feito no CRM do SAX desktop.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-notificacao-de-tarefas', 'esta tela') ?>
                <button type="button" id="btnNovo" class="btn btn-primary"><i class="fas fa-plus mr-1"></i> Novo modelo</button>
            </div>
        </header>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Descrição ou código">
                        </div>
                    </div>
                    <div class="tela-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border"><i class="fas fa-eraser mr-1"></i> Limpar</button>
                    </div>
                </form>
            </div>
            <div class="card-body pt-0">
                <div class="table-responsive">
                    <table class="table grid-padrao mb-0" id="tabela_modelos">
                        <thead><tr><th>Código</th><th>Descrição</th><th class="d-none d-sm-table-cell">Formato</th><th class="text-right">Ações</th></tr></thead>
                        <tbody></tbody>
                    </table>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="modal fade" id="modal_modelo" tabindex="-1" role="dialog" aria-labelledby="titulo_modelo" aria-hidden="true" data-backdrop="static">
    <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="titulo_modelo">Modelo de notificação</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <div class="form-group">
                    <label for="descricao" class="obrigatorio">Descrição</label>
                    <input type="text" id="descricao" class="form-control" maxlength="100" autocomplete="off">
                </div>
                <?= $this->include('param/editor_tags') ?>
                <div class="secoes-recolhiveis mt-3" id="historico_modelo">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Cancelar</button>
                <button type="button" class="btn btn-primary" id="btn_salvar"><i class="fas fa-save mr-1"></i> Salvar</button>
            </div>
        </div>
    </div>
</div>
<?= $this->endSection() ?>
