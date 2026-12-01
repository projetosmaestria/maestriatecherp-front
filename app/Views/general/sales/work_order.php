<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    /* Estilo do overlay */
    .upload-overlay {
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.6);
        color: #fff;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-direction: column;
        font-size: 0.875rem;
        font-weight: bold;
        z-index: 10;
    }

    /* Spinner */
    .spinner {
        width: 30px;
        height: 30px;
        border: 3px solid rgba(255, 255, 255, 0.3);
        border-top-color: #fff;
        border-radius: 50%;
        animation: spin 0.8s linear infinite;
        margin-bottom: 10px;
    }

    @keyframes spin {
        to {
            transform: rotate(360deg);
        }
    }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="row mb-2">
            <div class="col-sm-6">
                <h1 class="m-0">Ordem de Serviço</h1>
            </div><!-- /.col -->
            <div class="col-sm-6">
                <ol class="breadcrumb float-sm-right">
                    <li class="breadcrumb-item"><a href="#">Home</a></li>
                    <li class="breadcrumb-item">Ordem de Serviço</li>
                    <li class="breadcrumb-item active">
                        <?= (!isset($venda)) ? 'Criar Nova Ordem de Serviço' : 'Editar Ordem de Serviço' ?>
                    </li>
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
            <div class="col-md-12">
                <div class="card card-default">
                    <div class="card-header">
                        <h3 class="card-title">
                            <?= (!isset($venda)) ? 'Criar Nova Ordem de Serviço' : 'Editando Ordem de Serviço id ' . $venda->codigo ?>
                        </h3>

                        <div class="text-right">
                            <button id="btnEnviarDetalhes" class="btn btn-sm btn-success">Enviar detalhes ao
                                cliente</button>
                        </div>
                    </div>
                    <div class="card-body">
                        <form id="desc-form" class="needs-validation" onSubmit="return false" novalidate>
                            <div class="<?= (session()->get('user_data')['tipo'] != "T") ? '' : 'd-none' ?>">
                                <div class="row">
                                    <div class="col-md-12">
                                        <div class="bs-stepper">
                                            <div class="bs-stepper-header" role="tablist">
                                                <!-- your steps here -->
                                                <?= $this->include('general/sales/work_order/navs/1') ?>
                                                <?= $this->include('general/sales/work_order/navs/2') ?>
                                                <?= $this->include('general/sales/work_order/navs/3') ?>
                                            </div>
                                            <div class="bs-stepper-content">
                                                <!-- your steps content here -->
                                                <?= $this->include('general/sales/work_order/contents/1') ?>
                                                <?= $this->include('general/sales/work_order/contents/2') ?>
                                                <?= $this->include('general/sales/work_order/contents/3') ?>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </form>
                    </div>

                    <!-- /.card-body -->
                    <div class="overlay d-none">
                        <i class="fas fa-2x fa-sync fa-spin"></i>
                    </div>
                </div>
                <!-- /.card -->
            </div>
        </div>
    </div>
    <!-- /.container-fluid -->
</div>
<!-- /.container -->

<script>
    // BS-Stepper Init
    document.addEventListener('DOMContentLoaded', function() {
        window.stepper = new Stepper(document.querySelector('.bs-stepper'))
    })

    // DropzoneJS Code Start
    Dropzone.autoDiscover = false;

    var previewNode = document.querySelector("#template");
    previewNode.id = "";
    var previewTemplate = previewNode.parentNode.innerHTML;
    previewNode.parentNode.removeChild(previewNode);

    let imagensTemporarias = [];
    var base_url = "<?php echo base_url(); ?>";

    var myDropzone = new Dropzone(document.body, {
        url: base_url + "/upload",
        thumbnailWidth: 80,
        thumbnailHeight: 80,
        parallelUploads: 20,
        previewTemplate: previewTemplate,
        autoQueue: false,
        previewsContainer: "#previews",
        clickable: ".fileinput-button",
        acceptedFiles: "image/jpeg,image/png",
        maxFilesize: 5, // Tamanho máximo de 5MB (antes da compressão)
    });

    myDropzone.on("addedfile", function(file) {
        if (file.size > 5 * 1024 * 1024) {
            Swal.fire({
                title: "Atenção",
                text: "O arquivo " + file.name + " ultrapassa o limite de 5MB",
                icon: "warning",
            });
            myDropzone.removeFile(file);
            return;
        }

        let overlay = null; // Define a variável antes do if

        if (file.size > 2 * 1024 * 1024) {
            overlay = document.createElement("div");
            overlay.classList.add("upload-overlay");
            overlay.innerHTML = `<div class="spinner"></div><p>Comprimindo imagem...</p>`;
            file.previewElement.appendChild(overlay);

            // Compressão se a imagem for maior que 2MB
            new Compressor(file, {
                quality: 0.6, // Ajuste a qualidade conforme necessário
                maxWidth: 1920, // Largura máxima
                maxHeight: 1080, // Altura máxima
                success(result) {
                    let compressedFile = new File([result], file.name, {
                        type: file.type,
                        lastModified: Date.now(),
                    });

                    myDropzone.removeFile(file); // Remove o original
                    myDropzone.addFile(compressedFile); // Adiciona o comprimido

                    // Remove overlay após compressão se existir
                    if (overlay) {
                        setTimeout(() => {
                            overlay.remove();
                        }, 500);
                    }
                },
                error(err) {
                    console.error("Erro na compressão:", err.message);
                    if (overlay) {
                        overlay.innerHTML = `<p style="color: red;">Erro na compressão</p>`;
                    }
                },
            });
        }

        // Se o arquivo for menor que 2MB, não há overlay, então não tentar removê-lo
        file.previewElement.querySelector(".start").onclick = function() {
            myDropzone.enqueueFile(file);
        };
    });


    myDropzone.on("sending", function(file) {
        document.querySelector("#total-progress").style.opacity = "1";
        file.previewElement.querySelector(".start").setAttribute("disabled", "disabled");
    });

    myDropzone.on("queuecomplete", function() {
        document.querySelector("#total-progress").style.opacity = "0";
    });

    document.querySelector("#actions .start").onclick = function() {
        myDropzone.enqueueFiles(myDropzone.getFilesWithStatus(Dropzone.ADDED));
    };
    document.querySelector("#actions .cancel").onclick = function() {
        myDropzone.removeAllFiles(true);
    };

    myDropzone.on("success", function(file, response) {
        if (typeof response === "string") {
            try {
                response = JSON.parse(response);
            } catch (e) {
                console.error("Erro ao converter resposta em JSON:", e);
            }
        }

        if (response && response.status === "success") {
            const fileName = (response.api_response && response.api_response.file_name) 
                ? response.api_response.file_name 
                : (response.file_name || file.name);

            file.uploadedFileName = fileName;

            imagensTemporarias.push({
                name: fileName,
                size: file.size,
                type: file.type,
                dataURL: response.file_url || (response.api_response && response.api_response.file_url) || "",
            });

            // Informa visualmente na tela que a foto subiu com sucesso
            if (file.previewElement) {
                const progressCol = file.previewElement.querySelector(".progress-col") || file.previewElement.querySelector(".progress")?.parentElement;
                if (progressCol) {
                    progressCol.innerHTML = '<span class="badge badge-success p-2 shadow-sm"><i class="fas fa-check-circle mr-1"></i> Foto enviada com sucesso</span>';
                }
                const btnStart = file.previewElement.querySelector(".start");
                const btnCancel = file.previewElement.querySelector(".cancel");
                if (btnStart) btnStart.style.display = "none";
                if (btnCancel) btnCancel.style.display = "none";
            }

            if (typeof toastr !== "undefined") {
                toastr.success("Foto " + file.name + " enviada com sucesso!");
            }
        } else {
            const msgErro = (response && response.message) ? response.message : "Erro ao enviar imagem.";
            if (file.previewElement) {
                const progressCol = file.previewElement.querySelector(".progress-col") || file.previewElement.querySelector(".progress")?.parentElement;
                if (progressCol) {
                    progressCol.innerHTML = '<span class="badge badge-danger p-2 shadow-sm"><i class="fas fa-times-circle mr-1"></i> ' + msgErro + '</span>';
                }
                const errEl = file.previewElement.querySelector("[data-dz-errormessage]");
                if (errEl) errEl.textContent = msgErro;
            }
            if (typeof toastr !== "undefined") {
                toastr.error(msgErro);
            }
        }
    });

    myDropzone.on("error", function(file, errorMessage) {
        let msg = typeof errorMessage === "string" ? errorMessage : (errorMessage && errorMessage.message ? errorMessage.message : "Erro no envio");
        if (file.previewElement) {
            const progressCol = file.previewElement.querySelector(".progress-col") || file.previewElement.querySelector(".progress")?.parentElement;
            if (progressCol) {
                progressCol.innerHTML = '<span class="badge badge-danger p-2 shadow-sm"><i class="fas fa-times-circle mr-1"></i> Falha no upload</span>';
            }
        }
        if (typeof toastr !== "undefined") {
            toastr.error("Erro ao enviar " + file.name + ": " + msg);
        }
    });

    myDropzone.on("removedfile", function(file) {
        imagensTemporarias = imagensTemporarias.filter((img) => img.name !== file.name && img.name !== file.uploadedFileName);
    });

    let permitirSaida = false;

    window.addEventListener("beforeunload", function(event) {
        if (!permitirSaida) {
            event.preventDefault();
            event.returnValue = "";
        }
    });
</script>

<!-- Empresas -->
<div class="modal fade" id="modal-empresa" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Empresas</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-empresa" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Código</th>
                            <th>Razão social</th>
                            <th>Nome fantasía</th>
                            <th>CPF/CNPJ</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Modal Cliente -->
<div class="modal fade" id="modal-cliente" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Clientes</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-cliente" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Código</th>
                            <th>Tipo</th>
                            <th id="teste_nome">Nome</th>
                            <th>Documento</th>
                            <th>Telefone</th>
                            <th>Cidade</th>
                            <th>Ativo</th>
                            <th>Data Cadastro</th>
                            <th></th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Modal Novo Cliente -->
<div class="modal fade" id="modal-novo_cliente" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Cadastro de Clientes</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="row">
                    <div class="col-sm-1">
                        <div class="form-group">
                            <div class="form-check">
                                <input class="form-check-input" id="tipo_f" type="radio" name="tipo" value="F" required
                                    <?= ($method == "view") ? 'disabled' : '' ?>>
                                <label class="form-check-label" for="tipo_f">Físico</label>
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-1">
                        <div class="form-group">
                            <div class="form-check">
                                <input class="form-check-input" id="tipo_j" type="radio" name="tipo" value="J" checked
                                    required <?= ($method == "view") ? 'disabled' : '' ?>>
                                <label class="form-check-label" for="tipo_j">Jurídico</label>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="doc">Documento <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="doc" name="doc" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-5">
                        <div class="form-group">
                            <label for="nome">Nome <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="nome" name="nome" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-5">
                        <div class="form-group">
                            <label for="apelido">Apelido</label>
                            <input type="text" class="form-control" id="apelido" name="apelido" value=""
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="telefone">Telefone <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="telefone" name="telefone" value="" required
                                data-inputmask="'mask': ['(99) 9999-9999', '(99) 99999-9999']" data-mask
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="email">E-Mail <span class="text-danger font-weight-bold">*</span></label>
                            <input type="email" class="form-control" id="email" name="email" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="rg">RG</label>
                            <input type="text" class="form-control" id="rg" name="rg" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="cep">CEP <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="cep" name="cep" value=""
                                onblur="findLocation(this.value)" required data-inputmask='"mask": "99999-999"'
                                data-mask <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-6">
                        <div class="form-group">
                            <label for="logradouro">Logradouro <span
                                    class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="logradouro" name="logradouro" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="numero">Número <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="numero" name="numero" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="complemento">Complemento</label>
                            <input type="text" class="form-control" id="complemento" name="complemento" value=""
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-sm-5">
                        <div class="form-group">
                            <label for="bairro">Bairro <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="bairro" name="bairro" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-5">
                        <div class="form-group">
                            <label for="cidade">Cidade <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="cidade" name="cidade" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="estado">Estado <span class="text-danger font-weight-bold">*</span></label>
                            <select id="estado" name="estado" class="form-control" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                <option value="">Selecione</option>
                                <?php foreach ($estados as $sigla => $nome): ?>
                                    <option value="<?= $sigla ?>"><?= $nome ?></option>
                                <?php endforeach ?>
                            </select>
                        </div>
                    </div>
                    <div class="col-sm-5">
                        <div class="form-group">
                            <label for="cidade">Código IBGE</label>
                            <input type="text" class="form-control" id="cod_cidade_ibge" name="codibge" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <button type="submit" class="btn btn-primary" id="novoClie_btn">Salvar</button>
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Alterar Cliente -->
<div class="modal fade" id="modal-edit_cliente" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Alteração de Clientes </h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="row">
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="codigo">Código do Cliente</label>
                            <div class="input-group">
                                <input type="text" class="form-control" id="codigo" name="cliente_codigo" readonly>
                            </div>
                        </div>

                    </div>

                    <div class="col-sm-1">
                        <div class="form-group">
                            <label for="codigo">&nbsp;</label>
                            <div class="form-check">
                                <input class="form-check-input" id="tipo_f" type="radio" name="cliente_tipo" value="F" required
                                    <?= ($method == "view") ? 'disabled' : '' ?>>
                                <label class="form-check-label" for="tipo_f">Físico</label>
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-1">
                        <div class="form-group">
                            <label for="codigo">&nbsp;</label>
                            <div class="form-check">
                                <input class="form-check-input" id="tipo_j" type="radio" name="cliente_tipo" value="J" checked
                                    required <?= ($method == "view") ? 'disabled' : '' ?>>
                                <label class="form-check-label" for="tipo_j">Jurídico</label>
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-2">&nbsp;</div>
                    <div class="col-sm-1">
                        <div class="form-group">
                            <label for="codigo">&nbsp;</label>
                            <div class="form-check">
                                <input class="form-check-input" type="radio" name="cliente_ativo" id="ativo" value="S">
                                <label class="form-check-label" for="ativo">Ativo</label>
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-1">
                        <div class="form-group">
                            <label for="codigo">&nbsp;</label>
                            <div class="form-check">
                                <input class="form-check-input" type="radio" name="cliente_ativo" id="inativo" value="N">
                                <label class="form-check-label" for="inativo">Inativo</label>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="doc">Documento <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="doc" name="cliente_doc" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-5">
                        <div class="form-group">
                            <label for="nome">Nome <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="nome" name="cliente_nome" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-5">
                        <div class="form-group">
                            <label for="apelido">Apelido</label>
                            <input type="text" class="form-control" id="apelido" name="cliente_apelido" value=""
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="telefone">Telefone <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="telefone" name="cliente_telefone" value="" required
                                data-inputmask="'mask': ['(99) 9999-9999', '(99) 99999-9999']" data-mask
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="email">E-Mail <span class="text-danger font-weight-bold">*</span></label>
                            <input type="email" class="form-control" id="email" name="cliente_email" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="rg">RG</label>
                            <input type="text" class="form-control" id="rg" name="cliente_rg" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="cep">CEP <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="cep" name="cliente_cep" value=""
                                onblur="findLocation(this.value)" required data-inputmask='"mask": "99999-999"'
                                data-mask <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-6">
                        <div class="form-group">
                            <label for="logradouro">Logradouro <span
                                    class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="logradouro" name="cliente_endereco" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="numero">Número <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="numero" name="cliente_numero" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="complemento">Complemento</label>
                            <input type="text" class="form-control" id="complemento" name="cliente_complemento" value=""
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-sm-5">
                        <div class="form-group">
                            <label for="bairro">Bairro <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="bairro" name="cliente_bairro" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-5">
                        <div class="form-group">
                            <label for="cidade">Cidade <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="cidade" name="cliente_cidade" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="estado">Estado <span class="text-danger font-weight-bold">*</span></label>
                            <select id="estado" name="cliente_estado" class="form-control" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                <option value="">Selecione</option>
                                <?php foreach ($estados as $sigla => $nome): ?>
                                    <option value="<?= $sigla ?>"><?= $nome ?></option>
                                <?php endforeach ?>
                            </select>
                        </div>
                    </div>
                    <div class="col-sm-5" hidden>
                        <div class="form-group">
                            <label for="cidade">Código IBGE</label>
                            <input type="text" class="form-control" id="cod_cidade_ibge" name="cliente_codibge" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <button type="submit" class="btn btn-primary" id="editClie_btn">Salvar</button>
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Modal Vendedor -->
<div class="modal fade" id="modal-vendedor" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Vendedor</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-vendedor" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Nome</th>
                            <th>Apelido</th>
                            <th>Cidade</th>
                            <th>Estado</th>
                            <th>Tipo</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Modal Técnico Externo -->
<div class="modal fade" id="modal-tecnicoex" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Técnico Externo</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-tecnicoex" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Nome</th>
                            <th>Apelido</th>
                            <th>Cidade</th>
                            <th>Estado</th>
                            <th>Tipo</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Modal Técnico Orçamento -->
<div class="modal fade" id="modal-tecnicoos" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Técnico Orçamento</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-tecnicoos" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Nome</th>
                            <th>Apelido</th>
                            <th>Cidade</th>
                            <th>Estado</th>
                            <th>Tipo</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Modal Setor de estoque -->
<div class="modal fade" id="modal-setEstoque" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <input type="hidden" name="sales_id" id="sale_id" value="">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="overlay d-none">
                <i class="fas fa-3x fa-sync fa-spin"></i>
            </div>
            <div class="modal-header">
                <h5 class="modal-title"></h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-dt_setEstoque" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Filial</th>
                            <th>Descrição</th>
                            <th>Ativo</th>
                            <th>Data Cadastro</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Modal Centro de custo -->
<div class="modal fade" id="modal-centro_custo" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Centro de custo</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-centro_custo" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Descrição</th>
                            <th>Ativo</th>
                            <th>Data de cadastro</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Modal Tipo pedido -->
<div class="modal fade" id="modal-tipo_pedido" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Tipo de pedido</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-tipo_pedido" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Descricao</th>
                            <th>Ativo</th>
                            <th>Compras</th>
                            <th>Vendas</th>
                            <th>Data de cadastro</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Modal Tipo OS -->
<div class="modal fade" id="modal-tipo_os" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Tipo de Ordem de Serviço</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-tipo_os" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Descricao</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Modal Prod Clie -->
<div class="modal fade" id="modal-prod_clie" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Produto do Cliente</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-prod_clie" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Cliente</th>
                            <th>Descrição</th>
                            <th>Série</th>
                            <th>Modelo</th>
                            <th>Voltagem</th>
                            <th>Acessório</th>
                            <th>Defeito</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Modal Novo Produto Cliente -->
<div class="modal fade" id="modal-novo_pc" tabindex="0" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <div class="modal-dialog modal-lg" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Produto do Cliente</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="row">
                    <div class="col-sm-12">
                        <div class="form-group has-error">
                            <label for="pc_cliente">Cliente <span class="text-danger font-weight-bold">*</span></label>
                            <div class="row">
                                <div class="col-sm-2" hidden>
                                    <div class="input-group">
                                        <input type="text" id="pc_cliente_id" class="form-control" name="pc_cliente_id" value="" readonly>
                                        <div id="cliente_spin" class="input-group-append" style="display:none">
                                            <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                        </div>
                                    </div>
                                </div>
                                <div class="col-sm-10">
                                    <div class="input-group">
                                        <span class="form-control span_input" id="pc_cliente" style="background-color: #e9ecef;"></span>
                                    </div>
                                </div>
                            </div>
                            <p id="cliente_p" class="text-danger"></p>
                            <div class="invalid-feedback">Por favor preencha o campo!</div>
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-sm-4">
                        <div class="form-group has-error">
                            <label for="m_produto">Produto</label>
                            <div class="row">
                                <div class="col-sm-12">
                                    <div class="input-group">
                                        <input type="text" id="produto_id" class="form-control">
                                        <div class="input-group-append">
                                            <button type="button" id="produto_btn" class="btn btn-default">
                                                <i class="fa fa-search"></i>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <p id="produto_p" class="text-danger"></p>
                            <div class="invalid-feedback">Por favor preencha o campo!</div>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group has-error">
                            <label for="marca">Marca</label>
                            <div class="row">
                                <div class="col-sm-12">
                                    <div class="input-group">
                                        <input type="text" id="marca_id" class="form-control">
                                        <input type="text" id="marca" name="marca" class="form-control" hidden>
                                        <div class="input-group-append">
                                            <button type="button" id="marca_btn" class="btn btn-default">
                                                <i class="fa fa-search"></i>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <p id="produto_p" class="text-danger"></p>
                            <div class="invalid-feedback">Por favor preencha o campo!</div>
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-sm-8">
                        <div class="form-group">
                            <label for="descricao">Descrição do Produto<span
                                    class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="descricao desc_prod" name="descricao">
                            <div class="invalid-feedback">Por favor preencha o campo!</div>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="serie">Série<span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="serie" name="serie">
                            <div class="invalid-feedback">Por favor preencha o campo!</div>
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="modelo">Modelo</label>
                            <input type="text" class="form-control" id="modelo" name="modelo">
                        </div>
                    </div>
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="voltagem">Voltagem</label>
                            <input type="text" class="form-control" id="voltagem" name="voltagem">
                        </div>
                    </div>
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="cor">Cor</label>
                            <input type="text" class="form-control" id="cor" name="cor">
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="acessorio">Acessório</label>
                            <input type="text" class="form-control" id="acessorio" name="acessorio">
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-sm-6">
                        <div class="form-group has-error">
                            <label for="defeito">Defeito</label>
                            <textarea class="form-control" id="defeito"></textarea>
                        </div>
                    </div>
                    <div class="col-sm-6">
                        <div class="form-group has-error">
                            <label for="observacao_cliente">Observação do Cliente</label>
                            <textarea class="form-control" id="observacao_cliente"></textarea>
                        </div>
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <button type="submit" class="btn btn-primary" id="novoPC_btn">Salvar</button>
                <button type="button" class="btn btn-default" id="btnFecharModal" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Modal Produto -->
<div class="modal fade" id="modal-produto" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <div class="modal-dialog modal-lg" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Produto</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="row">
                    <div class="col-sm-12">
                        <div class="form-group has-error">
                            <label for="tabela_ref">Tabela de Preços</label>
                            <div class="row">
                                <div class="col-sm-2">
                                    <div class="input-group">
                                        <input type="text" id="m_tabela" class="form-control"
                                            value="<?= (isset($venda->tabela)) ? $venda->tabela->codigo : '' ?>">
                                        <div id="m_tabela_spin" class="input-group-append" style="display:none">
                                            <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                        </div>
                                    </div>
                                </div>
                                <div class="col-sm-10">
                                    <div class="input-group">
                                        <span class="form-control span_input"
                                            id="tabela_ref"><?= (isset($venda->tabela)) ? $venda->tabela->descricao : '' ?></span>
                                        <div class="input-group-append">
                                            <button type="button" id="m_tabela_btn" class="btn btn-default">
                                                <i class="fa fa-search"></i>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <p id="m_tabela_p" class="text-danger"></p>
                            <div class="invalid-feedback">Por favor preencha o campo!</div>
                        </div>
                    </div>
                </div>

                <div class="row">
                    <div class="col-sm-4">
                        <div class="form-group has-error">
                            <label for="m_produto">Produto</label>
                            <div class="row">
                                <div class="col-sm-12">
                                    <div class="input-group">
                                        <input type="text" id="produto_id" class="form-control">
                                        <div class="input-group-append">
                                            <button type="button" id="produto_btn" class="btn btn-default">
                                                <i class="fa fa-search"></i>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <p id="produto_p" class="text-danger"></p>
                            <div class="invalid-feedback">Por favor preencha o campo!</div>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="m_quantidade">Quantidade</label>
                            <input type="text" class="form-control modalProdutoInput" id="m_quantidade"
                                name="m_quantidade" placeholder="Quantidade" min="1">
                        </div>
                    </div>
                </div>

                <div class="row">
                    <div class="col-sm-3">
                        <div class="form-group">
                            <label for="m_preco">Preço</label>
                            <div class="input-group">
                                <div class="input-group-append">
                                    <span class="input-group-text">R$</span>
                                </div>
                                <input type="text" class="form-control modalProdutoInput decimalUnitVendas" id="m_preco"
                                    name="m_preco" placeholder="Preço">
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-3">
                        <div class="form-group">
                            <label for="m_per_desc">% de desc</label>
                            <div class="input-group">
                                <input type="text" class="form-control modalProdutoInput decimalUnitVendas"
                                    id="m_per_desc" name="m_per_desc" placeholder="% de desconto">
                                <div class="input-group-prepend">
                                    <span class="input-group-text">%</span>
                                </div>
                            </div>
                            <span class="per_desc_max"></span>
                        </div>
                    </div>
                    <div class="col-sm-3">
                        <div class="form-group">
                            <label for="m_desconto">Desc. Unit.</label>
                            <div class="input-group">
                                <div class="input-group-append">
                                    <span class="input-group-text">R$</span>
                                </div>
                                <input type="text" class="form-control modalProdutoInput decimalUnitVendas"
                                    id="m_desconto" name="m_desconto" placeholder="Desconto">
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-3">
                        <div class="form-group">
                            <label for="m_total">Total</label>
                            <div class="input-group">
                                <div class="input-group-append">
                                    <span class="input-group-text">R$</span>
                                </div>
                                <input type="text" class="form-control modalProdutoInput decimalUnitVendas" id="m_total"
                                    name="m_total" placeholder="Total" readonly>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="row">
                    <div class="col-sm-2">
                        <img id="produto_img" src="" width="100%">
                    </div>
                    <div class="col-sm-10">
                        <p id="produto_ref">
                        <p>
                        <p id="preco_ref">
                        <p>
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <input type="hidden" id="position">
                <button type="button" id="btnProdutoAdd" class="btn btn-primary">Adicionar</button>
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Modal Produto Impostos -->
<div class="modal fade" id="modal-impostos" tabindex="0" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Impostos</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">

                <!-- Tributos Federais -->
                <div class="card">
                    <div class="card-header">
                        Tributos Federais
                    </div>
                    <div class="card-body">
                        <div class="row">
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Base de IPI</label>
                                    <span id="m_base_ipi"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Valor de IPI</label>
                                    <span id="m_valor_ipi"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Regra PIS / CONFINS</label>
                                    <span id="m_regra_pis_cofins"></span>
                                </div>
                            </div>

                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Alíquota de PIS</label>
                                    <span id="m_aliquota_pis"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Incidência de PIS</label>
                                    <span id="m_incidencia_pis"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Base de PIS</label>
                                    <span id="m_base_pis"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Valor de PIS</label>
                                    <span id="m_valor_pis"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>CST PIS</label>
                                    <span id="m_cst_pis"></span>
                                </div>
                            </div>


                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Alíquota de COFINS</label>
                                    <span id="m_aliquota_cofins"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Incidência de COFINS</label>
                                    <span id="m_incidencia_cofins"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Base de COFINS</label>
                                    <span id="m_base_cofins"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Valor de COFINS</label>
                                    <span id="m_valor_cofins"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>CST COFINS</label>
                                    <span id="m_cst_cofins"></span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Tributos Estaduais -->
                <div class="card">
                    <div class="card-header">
                        Tributos Estaduais
                    </div>
                    <div class="card-body">
                        <div class="row">
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Regra ICMS</label>
                                    <span id="m_regra_icms"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Alíquota de ICMS</label>
                                    <span id="m_aliquota_icms"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Incidência de ICMS</label>
                                    <span id="m_incidencia_icms"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Base de ICMS</label>
                                    <span id="m_base_icms"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Valor de ICMS</label>
                                    <span id="m_valor_icms"></span>
                                </div>
                            </div>

                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Alíquota de ICMS Subtração</label>
                                    <span id="m_aliquota_icms_subtracao"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Incidência de ICMS Subtração</label>
                                    <span id="m_incidencia_icms_subtracao"></span>
                                </div>
                            </div>
                        </div>

                        <div class="row">
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Alíquota de ICMS ST</label>
                                    <span id="m_aliquota_icmsst"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Incidência de ICMS ST</label>
                                    <span id="m_incidencia_icmsst"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Margem de ICMS ST</label>
                                    <span id="m_margem_icmsst"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Pauta de ICMS ST</label>
                                    <span id="m_pauta_icmsst"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Base de ICMS ST</label>
                                    <span id="m_base_icmsst"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Valor de ICMS ST</label>
                                    <span id="m_valor_icmsst"></span>
                                </div>
                            </div>
                        </div>

                        <div class="row">
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Regra FCP</label>
                                    <span id="m_regra_fcp"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Alíquota de FCP</label>
                                    <span id="m_aliquota_fcp"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Base de FCP</label>
                                    <span id="m_base_fcp"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Valor de FCP</label>
                                    <span id="m_valor_fcp"></span>
                                </div>
                            </div>
                        </div>

                        <div class="row">
                            <div class="col-sm-3">
                                <div class="form-group">
                                    <label>Alíquota de DIFAL</label>
                                    <span id="m_aliquota_difal"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group">
                                    <label>Base de DIFAL</label>
                                    <span id="m_base_difal"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group">
                                    <label>Valor de DIFAL</label>
                                    <span id="m_valor_difal"></span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>


            </div>
            <div class="modal-footer">
                <input type="hidden" id="position">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Modal Padronizado -->
<div class="modal fade" id="modal-padronizado" tabindex="0" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <div class="modal-dialog modal-lg" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Padronizado</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <!-- <div class="row">
                    <div class="col-sm-12">
                        <div class="form-group has-error">
                            <label for="tabela_ref">Tabela de Preços</label>
                            <div class="row">
                                <div class="col-sm-2">
                                    <div class="input-group">
                                        <input type="text" id="mp_tabela" class="form-control" value="<?= (isset($venda->tabela)) ? $venda->tabela->codigo : '' ?>">
                                        <div id="mp_tabela_spin" class="input-group-append" style="display:none">
                                            <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                        </div>
                                    </div>
                                </div>
                                <div class="col-sm-10">
                                    <div class="input-group">
                                        <span class="form-control span_input" id="mp_tabela_ref"><?= (isset($venda->tabela)) ? $venda->tabela->descricao : '' ?></span>
                                        <div class="input-group-append">
                                            <button type="button" id="mp_tabela_btn" class="btn btn-default">
                                                <i class="fa fa-search"></i>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <p id="mp_tabela_p" class="text-danger"></p>
                            <div class="invalid-feedback">Por favor preencha o campo!</div>
                        </div>
                    </div>
                </div> -->

                <div class="row">
                    <div class="col-sm-4">
                        <div class="form-group has-error">
                            <label for="mp_padronizado">Padronizado</label>
                            <div class="row">
                                <div class="col-sm-12">
                                    <div class="input-group">
                                        <input type="text" id="padronizado_id" class="form-control">
                                        <div class="input-group-append">
                                            <button type="button" id="padronizado_btn" class="btn btn-default">
                                                <i class="fa fa-search"></i>
                                            </button>
                                        </div>
                                    </div>
                                    <div id="padronizado_spin" class="input-group-append" style="display:none">
                                        <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                    </div>
                                </div>
                            </div>
                            <p id="padronizado_p" class="text-danger"></p>
                            <div class="invalid-feedback">Por favor preencha o campo!</div>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="mp_quantidade">Quantidade</label>
                            <input type="text" class="form-control modalPadronizadoInput decimalQtdeVendas"
                                id="mp_quantidade" name="mp_quantidade" placeholder="Quantidade" min="1">
                        </div>
                    </div>
                </div>

                <!-- <div class="row">
                    <div class="col-sm-3">
                        <div class="form-group">
                            <label for="mp_preco">Preço</label>
                            <div class="input-group">
                                <div class="input-group-append">
                                    <span class="input-group-text">R$</span>
                                </div>
                                <input type="text" class="form-control modalPadronizadoInput decimalUnitVendas" id="mp_preco" name="mp_preco" placeholder="Preço">
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-3">
                        <div class="form-group">
                            <label for="mp_per_desc">% de desc</label>
                            <div class="input-group">
                            <input type="text" class="form-control modalPadronizadoInput decimalUnitVendas" id="mp_per_desc" name="mp_per_desc" placeholder="% de desconto">
                                <div class="input-group-prepend">
                                    <span class="input-group-text">%</span>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-3">
                        <div class="form-group">
                            <label for="mp_desconto">Desconto</label>
                            <div class="input-group">
                                <div class="input-group-append">
                                    <span class="input-group-text">R$</span>
                                </div>
                                <input type="text" class="form-control modalPadronizadoInput decimalUnitVendas" id="mp_desconto" name="mp_desconto" placeholder="Desconto">
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-3">
                        <div class="form-group">
                            <label for="mp_total">Total</label>
                            <div class="input-group">
                                <div class="input-group-append">
                                    <span class="input-group-text">R$</span>
                                </div>
                                <input type="text" class="form-control modalPadronizadoInput decimalUnitVendas" id="mp_total" name="mp_total" placeholder="Total" readonly>
                            </div>
                        </div>
                    </div>
                </div> -->

                <div class="row">
                    <div class="col-sm-12">
                        <p id="padronizado_ref">
                        <p>
                        <p id="mp_preco_ref">
                        <p>
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <input type="hidden" id="position">
                <button type="button" id="btnPadronizadoAdd" class="btn btn-primary">Adicionar</button>
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Modal Marca -->
<div class="modal fade" id="modal-brands" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true" style="z-index: 1050 !important;">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Marca</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-brands" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Descricao</th>
                            <th>Ativo</th>
                            <th>Data de Cadastro</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Modal Servico -->
<div class="modal fade" id="modal-servico" tabindex="0" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <div class="modal-dialog modal-lg" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Serviço</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="row">
                    <div class="col-sm-4">
                        <div class="form-group has-error">
                            <label for="m_servico">Serviço</label>
                            <div class="input-group">
                                <input type="text" id="servico_id" class="form-control">
                                <div class="input-group-append">
                                    <button type="button" id="servico_btn" class="btn btn-default">
                                        <i class="fa fa-search"></i>
                                    </button>
                                </div>
                            </div>
                            <p id="servico_p" class="text-danger"></p>
                            <div class="invalid-feedback">Por favor preencha o campo!</div>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="m_servico_qtd">Quantidade</label>
                            <input type="text" class="form-control modalProdutoInput decimalQtdeVendas"
                                id="m_servico_qtd" placeholder="Quantidade">
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="m_servico_preco">Preço</label>
                            <div class="input-group">
                                <div class="input-group-append">
                                    <span class="input-group-text">R$</span>
                                </div>
                                <input type="text" class="form-control modalProdutoInput decimalUnitVendas"
                                    id="m_servico_preco" placeholder="Preço">
                            </div>
                        </div>
                    </div>
                </div>

                <div class="row">
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="m_servico_per_desc">% de desc</label>
                            <div class="input-group">
                                <input type="text" class="form-control modalProdutoInput decimalUnitVendas"
                                    id="m_servico_per_desc" placeholder="% de desconto">
                                <div class="input-group-prepend">
                                    <span class="input-group-text">%</span>
                                </div>
                            </div>
                            <span class="per_desc_max"></span>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="m_servico_desconto">Desconto</label>
                            <div class="input-group">
                                <div class="input-group-append">
                                    <span class="input-group-text">R$</span>
                                </div>
                                <input type="text" class="form-control modalProdutoInput decimalUnitVendas"
                                    id="m_servico_desconto" placeholder="Desconto">
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="m_servico_total">Total</label>
                            <div class="input-group">
                                <div class="input-group-append">
                                    <span class="input-group-text">R$</span>
                                </div>
                                <input type="text" class="form-control modalProdutoInput decimalUnitVendas"
                                    id="m_servico_total" placeholder="Total" readonly>
                            </div>
                        </div>
                    </div>
                </div>

                <p id="servico_ref">
                <p>
                <p id="servico_preco_ref">
                <p>
            </div>
            <div class="modal-footer">
                <button type="button" id="btnServicoAdd" class="btn btn-primary">Adicionar</button>
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Modal Produtos/Serviços das ultimas compras -->
<div class="modal fade" id="modal-produtos_servicos" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="modal_title-produtos_servicos">Produtos comprados pelo cliente</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-produtos_servicos" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Descrição</th>
                            <th>Pedido</th>
                            <th>Data</th>
                            <th>Quantidade</th>
                        </tr>
                    </thead>
                    <tbody></tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Modal Tabela de preços -->
<div class="modal fade" id="modal-tabela_precos" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Tabela de preços</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-tabela_precos" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Descrição</th>
                            <th>Padrão</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Modal Intermediador de pagamento -->
<div class="modal fade" id="modal-inter_pagamento" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Intermediador de pagamento</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-inter_pagamento" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Código</th>
                            <th>Razão social</th>
                            <th>Nome fantasía</th>
                            <th>Tipo</th>
                            <th>Para o consumo</th>
                            <th>Contribuinte</th>
                            <th>Ativo</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Modal Transportadora -->
<div class="modal fade" id="modal-transportadora" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Transportadora</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-transportadora" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Código</th>
                            <th>Razão social</th>
                            <th>Nome fantasía</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Modal Forma de pagamento -->
<div class="modal fade" id="modal-forma_pagamento" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Forma de pagamento</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-forma_pagamento" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Código</th>
                            <th>Descrição</th>
                            <th>Prazo médio</th>
                            <th>Acréscimo</th>
                            <th>Desconto</th>
                            <th>Desc. máximo</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Modal Add Produtos -->
<div class="modal fade" id="modalAddProduct" data-bs-backdrop="false" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Produtos</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-add_product" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Descrição</th>
                            <th>Grade</th>
                            <th>Preço</th>
                            <th>Fracionável</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Modal Add Padronizados -->
<div class="modal fade" id="modalAddPadronizado" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Padronizado</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-add_padronizado" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Descrição</th>
                            <th>Preço</th>
                        </tr>
                    </thead>
                    <tbody></tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Modal Add Servicos -->
<div class="modal fade" id="modalAddServico" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Serviço</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-add_servico" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Descrição</th>
                            <th>Grade</th>
                            <th>Preço</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Modal Add Colaborador -->
<div class="modal fade" id="modal-vendedor" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Colaboradores</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-vendedor" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Nome</th>
                            <th>Apelido</th>
                            <th>Cidade</th>
                            <th>Estado</th>
                            <th>Tipo</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Empresas -->
<div class="modal fade" id="modal-empresa" tabindex="-1" role="dialog" aria-labelledby="modal-empresa">
    <div class="modal-dialog" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Empresas</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="mb-2">
                    <input type="text" id="m_busca-empresas" class="form-control form-control-sm" placeholder="Buscar">
                </div>

                <ul class="list-group" id="lista-empresas">
                    <li class="list-group-item">
                        <div class="spinner-border spinner-border-sm"></div>
                    </li>
                </ul>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<script>
    window.userId = <?= json_encode(session('user_data')['id'] ?? null) ?>;
</script>

<?= $this->endSection() ?>