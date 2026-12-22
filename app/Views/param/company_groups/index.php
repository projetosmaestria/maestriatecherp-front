<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1><?= esc($pagetitle) ?></h1>
                <p>Os grupos que o relatório Estoque e entrega futura oferece marcar quando a empresa é escolhida.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-grupos-de-produtos-por-empresa', 'esta tela') ?>
            </div>
        </header>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-grupos" novalidate onsubmit="return false">
            <div class="card">
                <div class="card-header"><h2 class="card-title">Empresa</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="form-group col-md-6">
                            <label for="filial" class="obrigatorio">Empresa</label>
                            <select id="filial" class="form-control"><option value="">Escolha a empresa</option></select>
                            <small class="ajuda">Só aparecem as empresas liberadas para você.</small>
                        </div>
                    </div>
                </div>
            </div>

            <div id="conteudo_grupos" class="d-none">
                <div class="card">
                    <div class="card-header d-flex flex-wrap align-items-center justify-content-between">
                        <h2 class="card-title">Grupos da empresa <small class="text-muted" id="resumo_grupos" aria-live="polite"></small></h2>
                        <button type="button" id="btnAdicionar" class="btn btn-sm btn-outline-primary ml-auto"><i class="fas fa-plus mr-1"></i> Adicionar grupo</button>
                    </div>
                    <div class="card-body">
                        <div class="table-responsive">
                            <table class="table table-sm grid-padrao mb-0" id="tabela_grupos">
                                <thead><tr><th>Código</th><th>Grupo</th><th class="text-right"></th></tr></thead>
                                <tbody></tbody>
                            </table>
                        </div>
                    </div>
                </div>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            </div>

            <div class="barra-acoes">
                <button type="button" id="btn_cancelar" class="btn btn-outline-secondary" disabled>Cancelar</button>
                <button type="button" id="btn_salvar" class="btn btn-primary" disabled><i class="fas fa-save mr-1"></i> Salvar</button>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
