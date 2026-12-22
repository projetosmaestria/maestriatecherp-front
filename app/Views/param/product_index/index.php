<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1><?= esc($pagetitle) ?></h1>
                <p>O número que multiplica os custos e os preços dos produtos marcados como indexados no cadastro.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-indice-dos-produtos-indexados', 'esta tela') ?>
            </div>
        </header>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-indice" novalidate onsubmit="return false">
            <div class="card">
                <div class="card-header"><h2 class="card-title">Índice</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="form-group col-sm-6 col-md-3">
                            <label for="indice" class="obrigatorio">Valor do índice</label>
                            <input type="text" id="indice" class="form-control text-right" inputmode="decimal" placeholder="1,000" autocomplete="off" disabled>
                            <small class="ajuda">Maior que zero, com até três casas. 1,000 não altera nada.</small>
                        </div>
                        <div class="col-sm-6 col-md-9">
                            <p class="mt-md-4 mb-1" id="produtos_indexados" aria-live="polite"></p>
                            <p class="ajuda">Vale para todas as empresas. Não é o cadastro de Financeiro &gt; Índice financeiro, que corrige títulos em atraso.</p>
                        </div>
                    </div>
                </div>
            </div>
            <div class="secoes-recolhiveis">
                <?= $this->include('includes/historico_alteracoes') ?>
            </div>
            <div class="barra-acoes">
                <button type="button" id="btn_cancelar" class="btn btn-outline-secondary" disabled>Cancelar</button>
                <button type="button" id="btn_salvar" class="btn btn-primary" disabled><i class="fas fa-save mr-1"></i> Salvar</button>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
