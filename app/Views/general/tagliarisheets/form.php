<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
    <div class="content-header">
        <div class="container-fluid">
            <div class="row mb-2">
                <div class="col-sm-6">
                    <h1 class="m-0">Vendas</h1>
                </div><!-- /.col -->
                <div class="col-sm-6">
                    <ol class="breadcrumb float-sm-right">
                        <li class="breadcrumb-item"><a href="#">Home</a></li>
                        <li class="breadcrumb-item">Vendas</li>
                        <li class="breadcrumb-item active">Editar Vendas</li>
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
                <div class="col-12">
                    <div class="card">
                        <div class="card-header">Venda</div>

                        <?php if($method == "create" || $method == "edit"): ?>
                            <form method="post">
                        <?php endif ?>
                        <?php if($method == "view" || $method == "edit"): ?>
                            <input type="hidden" name="id" id="id" value="<?= $id ?>">
                        <?php endif ?>

                        <div class="card-body">

                            <!-- Produto -->
                            <div class="card">
                                <div class="card-header" style="background: #eee">Produto</div>
                                <div class="card-body">
                                    <div class="row">
                                        <div class="col-sm-2 form-group">
                                            <label>Fabricante: </label><br>
                                            <span id="fabricante"></span>
                                        </div>
                                        <div class="col-sm-2 form-group">
                                            <label>Produto: </label><br>
                                            <span id="produto"></span>
                                        </div>
                                        <div class="col-sm-2 form-group">
                                            <label>Família de produtos: </label><br>
                                            <span id="familia_produtos"></span>
                                        </div>
                                        <div class="col-sm-2 form-group">
                                            <label>Tipo de veículo: </label><br>
                                            <span id="tipo_veiculo"></span>
                                        </div>
                                        <div class="col-sm-2 form-group">
                                            <label>Marca/Modelo: </label><br>
                                            <span id="marca_modelo"></span>
                                        </div>
                                        <div class="col-sm-2 form-group">
                                            <label>Distribuidores: </label><br>
                                            <span id="distribuidores"></span>
                                        </div>
                                    </div>
                                    <div class="row">
                                        <div class="col-sm-2 form-group">
                                            <label>Chassi: </label><br>
                                            <span id="chassi"></span>
                                        </div>
                                        <div class="col-sm-2 form-group">
                                            <label>Placa: </label><br>
                                            <span id="placa"></span>
                                        </div>
                                        <!-- <div class="col-sm-2 form-group">
                                            <label>Quantidade: </label><br>
                                            <span id="quant"></span>
                                        </div> -->
                                        <div class="col-sm-2 form-group">
                                            <label>Documento: </label><br>
                                            <span id="documento"></span>
                                        </div>
                                    
                                        <div class="col-sm-1 form-group">
                                            <label>Mês: </label><br>
                                            <span id="mes_emplacamentos"></span>
                                        </div>
                                        <div class="col-sm-1 form-group">
                                            <label>Região: </label><br>
                                            <span id="regiao"></span>
                                        </div>
                                        <div class="col-sm-2 form-group">
                                            <label>Município: </label><br>
                                            <span id="codigo_municipio"></span> - 
                                            <span id="municipio"></span>
                                        </div>
                                        <div class="col-sm-1 form-group">
                                            <label>Estado: </label><br>
                                            <span id="regiao_estado"></span>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <!-- Proprietário -->
                            <div class="card">
                                <div class="card-header" style="background: #eee">Proprietário</div>
                                <div class="card-body">
                                    <div class="row">
                                        <div class="col-sm-4 form-group">
                                            <label>Proprietário: </label><br>
                                            <span id="proprietario"></span>
                                        </div>
                                        <div class="col-sm-8 form-group">
                                            <label>Atividade econômica: </label><br>
                                            <span id="atividade_economica"></span>
                                        </div>
                                    </div>

                                    <div class="row">
                                        <div class="col-sm-5 form-group">
                                            <label>Endereço: </label><br>
                                            <span id="endereco"></span>
                                        </div>
                                        <div class="col-sm-1 form-group">
                                            <label>CEP:</label><br>
                                            <span id="cep"></span>
                                        </div>
                                        <div class="col-sm-3 form-group">
                                            <label>Bairro: </label><br>
                                            <span id="bairro"></span>
                                        </div>
                                        <div class="col-sm-2 form-group">
                                            <label>Cidade: </label><br>
                                            <span id="cidade"></span>
                                        </div>
                                        <div class="col-sm-1 form-group">
                                            <label>Estado: </label><br>
                                            <span id="estado"></span>
                                        </div>
                                    </div>

                                    <div class="row">
                                        <div class="col-sm-2 form-group">
                                            <label>Cel 1: </label><br>
                                            <span id="cel_1"></span>
                                        </div>
                                        <div class="col-sm-2 form-group">
                                            <label>Cel 2: </label><br>
                                            <span id="cel_2"></span>
                                        </div>
                                        <div class="col-sm-2 form-group">
                                            <label>Cel 3: </label><br>
                                            <span id="cel_3"></span>
                                        </div>
                                        <div class="col-sm-3 form-group">
                                            <label>E-mail 1: </label><br>
                                            <span id="email_1"></span>
                                        </div>
                                        <div class="col-sm-3 form-group">
                                            <label>E-mail 2: </label><br>
                                            <span id="email_2"></span>
                                        </div>
                                    </div>

                                    <div class="row">
                                        <div class="col-sm-2 form-group">
                                            <label>Tel 1: </label><br>
                                            <span id="tel_1"></span>
                                        </div>
                                        <div class="col-sm-2 form-group">
                                            <label>Tel 2: </label><br>
                                            <span id="tel_2"></span>
                                        </div>
                                        <div class="col-sm-2 form-group">
                                            <label>Tel 3: </label><br>
                                            <span id="tel_3"></span>
                                        </div>
                                        <div class="col-sm-2 form-group">
                                            <label>Tel 4: </label><br>
                                            <span id="tel_4"></span>
                                        </div>
                                        <div class="col-sm-2 form-group">
                                            <label>Tel 5: </label><br>
                                            <span id="tel_5"></span>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <!-- Subregião -->
                            <div class="card">
                                <div class="card-header" style="background: #eee">Subregião</div>
                                <div class="card-body">
                                    <div class="row">
                                        <div class="col-sm-6 form-group">
                                            <label>Região: </label>
                                            <select id="slc_regiao" class="form-control"></select>
                                        </div>
                                        <div class="col-sm-6 form-group">
                                            <label>Subregião: </label>
                                            <select id="slc_subregiao" class="form-control"></select>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <!-- Motivo da perdida -->
                            <div class="card">
                                <div class="card-header" style="background: #eee">Motivo da perdida</div>
                                <div class="card-body">
                                    <div class="row">
                                        <div class="col-sm-6">
                                            <div class="form-group">
                                                <label for="situacao">Situação</label>
                                                <select id="situacao" class="form-control">
                                                    <option value='0'>Pendente</option>
                                                    <option value='1'>Vendido</option>
                                                    <option value='2'>Perdido</option>
                                                </select>
                                            </div>
                                        </div>
                                        <div class="col-sm-6">
                                            <div class="form-group">
                                                <label for="motivo_vendas_perdidas">Motivo</label>
                                                <select id="motivo_vendas_perdidas" class="form-control">
                                                    <option></option>
                                                    <option>Projeto/Portfólio</option>
                                                    <option>Cliente desconhecido</option>
                                                    <option>Não cotou/participou</option>
                                                    <option>Preço</option>
                                                    <option>Condição de pagamento</option>
                                                    <option>Produto usado</option>
                                                    <option>Outro - Descreva</option>
                                                </select>
                                            </div>
                                        </div>
                                    </div>
                                    <div class="form-group">
                                        <label for="observacoes">Observações</label>
                                        <textarea id="observacoes" placeholder="Observações" class="form-control"></textarea>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div class="card-footer">
                            <?php if($method == "create" || $method == "edit"): ?>
                                <button type="submit" class="btn btn-primary btnSave">Salvar</button>
                            <?php endif ?>
                            <a href="javascript:window.history.go(-1);" class="btn btn-default">Voltar</a>
                        </div>

                        <?php if($method == "create" || $method == "edit"): ?>
                            </form>
                        <?php endif ?>
                    </div>
                    <!-- /.card -->
                </div>
                <!-- /.col -->
            </div>
            <!-- /.row -->
        </div>
        <!-- /.container-fluid -->
    </div>
    <!-- /.container -->

    
<!-- Vendedor -->
<div class="modal fade" id="modal-vendedor" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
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

<?= $this->endSection() ?>