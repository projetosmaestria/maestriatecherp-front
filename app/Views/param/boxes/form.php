<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
    <div class="container-fluid">
        <div class="row mb-2">
            <div class="col-sm-6">
                <h1 class="m-0" id="tituloPagina">
                    <i class="fas fa-box mr-2 text-primary"></i><?= $id > 0 ? 'Editar Caixa / Carrinho' : 'Novo Caixa / Carrinho' ?>
                </h1>
            </div><!-- /.col -->
            <div class="col-sm-6">
                <ol class="breadcrumb float-sm-right">
                    <li class="breadcrumb-item"><a href="<?= base_url('dashboard') ?>">Home</a></li>
                    <li class="breadcrumb-item"><a href="<?= base_url('param/boxes') ?>">Caixas / Carrinhos</a></li>
                    <li class="breadcrumb-item active"><?= $id > 0 ? 'Editar' : 'Novo' ?></li>
                </ol>
            </div><!-- /.col -->
        </div><!-- /.row -->
    </div><!-- /.container-fluid -->
</div>
<!-- /.content-header -->

<!-- Main content -->
<div class="content">
    <div class="container-fluid">
        <div class="row">
            <div class="col-md-8 col-12">
                <div class="card card-outline card-primary shadow-sm">
                    <div class="card-header">
                        <h3 class="card-title font-weight-bold">Dados do Caixa / Carrinho</h3>
                    </div>
                    <!-- /.card-header -->
                    <form id="formCaixa">
                        <input type="hidden" id="id" name="id" value="<?= $id ?>">
                        <div class="card-body">
                            <div class="row">
                                <div class="col-md-6 col-12 form-group">
                                    <label for="empresa_id">Empresa <span class="text-danger">*</span></label>
                                    <select class="form-control" id="empresa_id" name="empresa_id" required>
                                        <option value="">Selecione a empresa...</option>
                                    </select>
                                </div>
                                <div class="col-md-6 col-12 form-group">
                                    <label for="codigo">Código / QR Code <span class="text-danger">*</span></label>
                                    <div class="input-group">
                                        <input type="text" class="form-control font-weight-bold" id="codigo" name="codigo" placeholder="Ex: CX-001, CR-01" required>
                                        <div class="input-group-append">
                                            <span class="input-group-text"><i class="fas fa-qrcode"></i></span>
                                        </div>
                                    </div>
                                    <small class="text-muted">Identificador único lido pelo leitor de QR Code no aplicativo.</small>
                                </div>
                            </div>

                            <div class="row">
                                <div class="col-md-6 col-12 form-group">
                                    <label for="nome">Nomenclatura / Nome <span class="text-danger">*</span></label>
                                    <input type="text" class="form-control" id="nome" name="nome" placeholder="Ex: Carrinho de Separação 01" required>
                                    <small class="text-muted">Nome exibido para identificação do carrinho.</small>
                                </div>

                                <div class="col-md-3 col-6 form-group">
                                    <label for="situacao">Situação</label>
                                    <select class="form-control" id="situacao" name="situacao">
                                        <option value="LIVRE">LIVRE</option>
                                        <option value="EM_USO">EM USO</option>
                                        <option value="MANUTENCAO">MANUTENÇÃO</option>
                                    </select>
                                </div>

                                <div class="col-md-3 col-6 form-group">
                                    <label for="ativo">Ativo</label>
                                    <select class="form-control" id="ativo" name="ativo">
                                        <option value="S">Sim</option>
                                        <option value="N">Não</option>
                                    </select>
                                </div>
                            </div>

                            <div id="blocoInfoUso" class="alert alert-light border mt-3 d-none">
                                <h6 class="font-weight-bold text-dark mb-1">
                                    <i class="fas fa-info-circle text-info mr-1"></i> Status de Uso Atual
                                </h6>
                                <p class="mb-0 text-muted small" id="textoInfoUso"></p>
                            </div>
                        </div>
                        <!-- /.card-body -->
                        <div class="card-footer bg-white d-flex justify-content-between align-items-center">
                            <a href="<?= base_url('param/boxes') ?>" class="btn btn-default">
                                <i class="fas fa-arrow-left mr-1"></i> Voltar
                            </a>
                            <button type="submit" id="btnSalvarCaixa" class="btn btn-primary px-4 font-weight-bold">
                                <i class="fas fa-save mr-1"></i> Salvar
                            </button>
                        </div>
                    </form>
                </div>
                <!-- /.card -->
            </div>
            <!-- /.col -->

            <div class="col-md-4 col-12">
                <div class="card card-outline card-secondary shadow-sm">
                    <div class="card-header">
                        <h3 class="card-title font-weight-bold"><i class="fas fa-lightbulb mr-1 text-warning"></i> Dicas de Uso</h3>
                    </div>
                    <div class="card-body small text-muted">
                        <p>
                            <b>• Código / QR Code:</b> Pode ser gerado e impresso em etiqueta colada no carrinho ou caixa. O operador aponta a câmera do aplicativo para escanear.
                        </p>
                        <p>
                            <b>• Vínculo Automático:</b> Quando o operador faz a leitura do QR Code no aplicativo, o caixa passa automaticamente para a situação <b>EM USO</b> e se vincula ao usuário logado.
                        </p>
                        <p>
                            <b>• Liberação Automática:</b> Ao finalizar a separação do pedido no aplicativo, o caixa é desvinculado e seu status retorna para <b>LIVRE</b>.
                        </p>
                    </div>
                </div>
            </div>
        </div>
        <!-- /.row -->
    </div>
    <!-- /.container-fluid -->
</div>
<!-- /.content -->

<?= $this->endSection() ?>
