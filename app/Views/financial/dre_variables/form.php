<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>Variável do DRE<?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
                <small class="text-muted">Visualização dos parâmetros e identificador contábil da variável</small>
            </div>
            <div class="custom-control custom-switch">
                <input type="checkbox" class="custom-control-input" id="ativo" name="ativo" checked disabled>
                <label class="custom-control-label" for="ativo">Cadastro ativo</label>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-dre-variavel" novalidate onsubmit="return false">
            <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">

            <div class="card">
                <div class="card-header"><h2 class="card-title">Dados da Variável</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-3 col-xl-2">
                            <div class="form-group">
                                <label for="codigo">Código</label>
                                <input type="text" class="form-control" id="codigo" value="<?= esc($id) ?>" readonly disabled>
                            </div>
                        </div>

                        <div class="col-12 col-md-5 col-xl-5">
                            <div class="form-group">
                                <label for="nome">Nome da Variável</label>
                                <input type="text" class="form-control" id="nome" name="nome" readonly disabled>
                            </div>
                        </div>

                        <div class="col-12 col-md-4 col-xl-5">
                            <div class="form-group">
                                <label for="identificador">Identificador nas Fórmulas</label>
                                <div class="input-group">
                                    <div class="input-group-prepend">
                                        <span class="input-group-text"><i class="fas fa-code"></i></span>
                                    </div>
                                    <input type="text" class="form-control font-weight-bold" id="identificador" name="identificador" readonly disabled>
                                </div>
                                <div class="ajuda">Identificador utilizado nos blocos de fórmula (ex: cmv).</div>
                            </div>
                        </div>

                        <div class="col-12">
                            <div class="form-group">
                                <label for="descricao">Descrição / Finalidade</label>
                                <textarea class="form-control" id="descricao" name="descricao" rows="4" readonly disabled></textarea>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="secoes-recolhiveis mt-3">
                <?= $this->include('includes/historico_alteracoes') ?>
            </div>

            <!-- Barra de ações: fixa no rodapé -->
            <div class="barra-acoes">
                <a href="<?= base_url('financial/dre_variables') ?>" class="btn btn-outline-secondary">
                    <i class="fas fa-arrow-left mr-1"></i> Voltar
                </a>
            </div>
        </form>
    </div>
</div>

<?= $this->endSection() ?>
