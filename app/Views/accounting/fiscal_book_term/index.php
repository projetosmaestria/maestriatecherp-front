<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Termo de abertura/encerramento</h1>
                <p>Termo de abertura ou de encerramento do livro de registro de entradas ou de saídas, para imprimir e assinar.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-livro-fiscal', 'o livro fiscal e o termo') ?>
                <a class="btn btn-outline-secondary" href="<?= base_url('param/document_models') ?>" <?= bloqueio_permissao('1034.01') ?>
                    title="O texto do termo é um modelo de documento do tipo &quot;Termo de abertura/encerramento do livro fiscal&quot;">
                    <i class="fas fa-file-alt mr-1"></i> Modelos de documentos
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <div class="row">
            <div class="col-lg-5">
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Dados do termo</h2></div>
                    <div class="card-body">
                        <form id="form-termo" onsubmit="return false" novalidate>
                            <div class="form-group">
                                <label for="termo_filial" class="obrigatorio">Empresa</label>
                                <select id="termo_filial" class="form-control"></select>
                            </div>
                            <div class="form-row">
                                <div class="form-group col-sm-6">
                                    <label for="termo_livro" class="obrigatorio">Livro</label>
                                    <select id="termo_livro" class="form-control" data-segmentos>
                                        <option value="E">Entradas</option>
                                        <option value="S">Saídas</option>
                                    </select>
                                </div>
                                <div class="form-group col-sm-6">
                                    <label for="termo_tipo" class="obrigatorio">Termo de</label>
                                    <select id="termo_tipo" class="form-control" data-segmentos>
                                        <option value="A">Abertura</option>
                                        <option value="E">Encerramento</option>
                                    </select>
                                </div>
                            </div>
                            <div class="form-row">
                                <div class="form-group col-sm-4">
                                    <label for="termo_numero" class="obrigatorio">Livro nº</label>
                                    <input type="number" id="termo_numero" class="form-control" min="1" max="999999" step="1" inputmode="numeric">
                                </div>
                                <div class="form-group col-sm-4">
                                    <label for="termo_folhas" class="obrigatorio">Folhas</label>
                                    <input type="number" id="termo_folhas" class="form-control" min="1" max="99999" step="1" inputmode="numeric">
                                </div>
                                <div class="form-group col-sm-4">
                                    <label for="termo_data">Data do termo</label>
                                    <input type="date" id="termo_data" class="form-control" min="1990-01-01" max="2099-12-31">
                                </div>
                            </div>
                            <div class="form-group">
                                <label for="termo_modelo">Modelo do livro</label>
                                <input type="text" id="termo_modelo" class="form-control" maxlength="20" autocomplete="off" placeholder="Ex.: P1, P2">
                                <div class="ajuda">Como aparece no termo (até 20 caracteres). Opcional.</div>
                            </div>
                            <div class="form-group mb-0">
                                <label for="termo_documento">Texto do termo</label>
                                <select id="termo_documento" class="form-control"></select>
                                <div class="ajuda" id="termo_origem"></div>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
            <div class="col-lg-7">
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Prévia</h2></div>
                    <div class="card-body p-2">
                        <div class="alert alert-warning d-none mb-2" id="alerta_termo" role="alert"></div>
                        <iframe id="previa_termo" title="Prévia do termo" sandbox="" class="w-100 border rounded bg-white" style="height: 70vh"></iframe>
                    </div>
                </div>
            </div>
        </div>

        <div class="barra-acoes">
            <a href="<?= base_url('modulos') ?>" class="btn btn-outline-secondary" id="btn_voltar"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
            <button type="button" id="btn_gerar" class="btn btn-primary"><i class="fas fa-file-pdf mr-1"></i> Gerar PDF</button>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
