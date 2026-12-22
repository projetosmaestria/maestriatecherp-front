<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1><?= esc($pagetitle) ?></h1>
                <p><?= esc($descricao) ?></p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda($ajuda, 'esta tela') ?>
            </div>
        </header>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-texto" data-documento="<?= esc($documento, 'attr') ?>" novalidate onsubmit="return false">
            <div class="card">
                <div class="card-header"><h2 class="card-title">Empresa</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="form-group col-md-6">
                            <label for="filial" class="obrigatorio">Empresa</label>
                            <select id="filial" class="form-control"><option value="">Escolha a empresa</option></select>
                            <small class="ajuda">Só aparecem as empresas liberadas para você.</small>
                        </div>
                        <div class="col-md-6"><p class="ajuda mt-md-4"><?= esc($uso) ?></p></div>
                    </div>
                </div>
            </div>

            <div id="conteudo_texto" class="d-none">
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Texto <small class="text-muted" id="situacao_texto" aria-live="polite"></small></h2></div>
                    <div class="card-body">
                        <?= $this->include('param/editor_tags') ?>
                        <?php if ($formulario_razao): ?>
                            <div class="custom-control custom-checkbox mt-2 d-none" id="grupo_razao">
                                <input type="checkbox" class="custom-control-input" id="formulario_razao">
                                <label class="custom-control-label" for="formulario_razao">Formulário razão (vale na impressora matricial do SAX desktop)</label>
                            </div>
                        <?php endif ?>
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
