<div id="fotos-part" class="content" role="tabpanel" aria-labelledby="fotos-part-trigger">
    <!-- Inserção de Fotos -->
    <div class="row">
        <div class="col-md-12">
            <label for="fotos">Inserção de Fotos</label>
            <div id="actions" class="row">
                <div class="col-lg-6">
                    <div class="btn-group w-100">
                        <span class="btn btn-success col fileinput-button">
                            <i class="fas fa-plus"></i>
                            <span>Adicionar Fotos</span>
                        </span>
                        <button type="submit" class="btn btn-primary col start">
                            <i class="fas fa-upload"></i>
                            <span>Upload</span>
                        </button>
                        <button type="reset" class="btn btn-warning col cancel">
                            <i class="fas fa-times-circle"></i>
                            <span>Cancelar Upload</span>
                        </button>
                    </div>
                </div>
                <div class="col-lg-6 d-flex align-items-center">
                    <div class="fileupload-process w-100">
                        <div id="total-progress" class="progress progress-striped active" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
                            <div class="progress-bar progress-bar-success" style="width:0%;" data-dz-uploadprogress></div>
                        </div>
                    </div>
                </div>
            </div>
            <div class="table table-striped files" id="previews">
                <div id="template" class="row mt-2 align-items-center">
                    <div class="col-auto">
                        <span class="preview"><img src="data:," alt="" data-dz-thumbnail /></span>
                    </div>
                    <div class="col d-flex align-items-center">
                        <p class="mb-0">
                            <span class="lead font-weight-bold" data-dz-name></span>
                            (<span data-dz-size></span>)
                        </p>
                        <strong class="error text-danger ml-2" data-dz-errormessage></strong>
                    </div>
                    <div class="col-4 d-flex align-items-center progress-col">
                        <div class="progress progress-striped active w-100" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
                            <div class="progress-bar progress-bar-success" style="width:0%;" data-dz-uploadprogress></div>
                        </div>
                    </div>
                    <div class="col-auto d-flex align-items-center">
                        <div class="btn-group">
                            <button class="btn btn-primary start">
                                <i class="fas fa-upload"></i>
                                <span>Iniciar</span>
                            </button>
                            <button data-dz-remove class="btn btn-warning cancel">
                                <i class="fas fa-times-circle"></i>
                                <span>Cancelar</span>
                            </button>
                            <button data-dz-remove class="btn btn-danger delete">
                                <i class="fas fa-trash"></i>
                                <span>Remover</span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
    <div class="row">
        <button class="btn btn-secondary mr-2" onclick="stepper.previous()">Voltar</button>
        <?php if (session()->get('user_data')['tipo'] == "T" && isset($venda)): ?>
                <div class="form-check mr-3">
                    <input class="form-check-input" type="checkbox" name="imprimir" id="imprimir" checked>
                    <label for="imprimir" class="form-check-label mb-2">Imprimir via</label>
                </div>
            <?php endif ?>

        <button type="button" id="salvar_os_btn" class="btn btn-primary ">Salvar</button>
    </div>
</div>