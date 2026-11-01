<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
  <div class="container-fluid">
    <div class="row mb-2">
      <div class="col-sm-6">
        <h1 class="m-0">Usuário</h1>
      </div><!-- /.col -->
      <div class="col-sm-6">
        <ol class="breadcrumb float-sm-right">
          <li class="breadcrumb-item"><a href="#">Home</a></li>
          <li class="breadcrumb-item">Usuário</li>
          <li class="breadcrumb-item active">Profile</li>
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
      <div class="col-md-3">
        <!-- Profile Image -->

        <div class="card card-primary card-outline">
          <div class="card-body box-profile text-center">
            <div class="mb-3">
              <img id="photoPreview" class="profile-user-img img-fluid img-circle"
                src="<?= base_url('imgs/boy.png') ?>"
                alt="Foto de Perfil" style="width: 150px; height: 150px; object-fit: cover;">
            </div>
            <div class="form-group">
              <input type="file" class="d-none" id="userPhoto" name="userPhoto" accept="image/*">
              <button type="button" class="btn btn-sm btn-primary" id="btnChangePhoto">
                <i class="fas fa-camera"></i> Alterar Foto
              </button>
            </div>
          </div>
          <!-- /.card-body -->
        </div>
        <!-- /.card -->
      </div>
      <!-- /.col -->
      <div class="col-md-9">
        <div class="card">
          <div class="card-header p-2">
            <ul class="nav nav-pills">
              <li class="nav-item"><a class="nav-link active" href="#personal-data" data-toggle="tab">Dados Pessoais</a></li>
              <li class="nav-item"><a class="nav-link" href="#address" data-toggle="tab">Endereço</a></li>
            </ul>
          </div><!-- /.card-header -->
          <div class="card-body">
            <div class="tab-content">
              <div class="active tab-pane" id="personal-data">
                <form id="profile-form">
                  <div class="row">
                    <div class="col-sm-10">
                      <div class="form-group">
                        <input type="checkbox" name="ativo" checked data-bootstrap-switch data-on-text="Ativo" data-off-text="Inativo" disabled>
                      </div>
                    </div>
                  </div>
                  <div class="form-row">
                    <div class="form-group col-md-2">
                      <label for="codigo">Código</label>
                      <input type="text" class="form-control" name="codigo" id="id" value="<?= session('user_data.id') ?? '' ?>" readonly>
                    </div>
                    <div class="form-group col-md-10">
                      <label for="nome">Nome</label>
                      <input type="text" class="form-control" id="nome" name="nome" readonly title="Alterado em Parâmetros > Colaboradores">
                    </div>
                  </div>

                  <div class="form-row">
                    <div class="form-group col-md-2">
                      <label for="cpf">CPF</label>
                      <input type="text" class="form-control" id="cpf" name="cpf" readonly title="Alterado em Parâmetros > Colaboradores">
                    </div>
                    <div class="form-group col-md-6">
                      <label for="apelido">Apelido</label>
                      <input type="text" class="form-control" id="apelido" name="apelido" readonly title="Usuário de entrada no sistema: alterado em Parâmetros > Colaboradores">
                    </div>
                    <div class="form-group col-md-4">
                      <label for="data_nasc">Data de Nascimento</label>
                      <input type="date" class="form-control" id="data_nasc" name="data_nasc">
                    </div>
                  </div>

                  <div class="form-row">
                    <div class="form-group col-md-4">
                      <label for="celular">Celular</label>
                      <input type="text" class="form-control" id="celular" name="celular">
                    </div>
                    <div class="form-group col-md-4">
                      <label for="telefone">Telefone</label>
                      <input type="text" class="form-control" id="telefone" name="telefone">
                    </div>
                    <div class="form-group col-md-4">
                      <label for="tipo">Tipo de Usuário</label>
                      <select id="tipo" class="form-control" name="tipo" disabled>
                        <option value="V">Vendedor</option>
                        <option value="F">Funcionário</option>
                        <option value="P">Professor</option>
                        <option value="T">Técnico</option>
                        <option value="I">Indicação</option>
                      </select>
                    </div>
                  </div>

                  <div class="form-row">
                    <div class="form-group col-md-6 d-flex align-items-end">
                      <div class="form-check">
                        <input type="checkbox" class="form-check-input" id="supervisor" name="supervisor" disabled>
                        <label class="form-check-label" for="supervisor">Supervisor</label>
                      </div>
                    </div>
                  </div>
                </form>
              </div>
              <!-- /.tab-pane -->

              <div class="tab-pane" id="address">
                <form>
                  <div class="row">
                    <div class="col-sm-2">
                      <div class="form-group">
                        <label for="cep">CEP <span class="text-danger font-weight-bold">*</span></label>
                        <input type="text" class="form-control" id="cep" name="cep" value="" onblur="findLocation(this.value)" required data-inputmask='"mask": "99999-999"' data-mask <?= ($method == "view") ? 'disabled' : '' ?>>
                      </div>
                    </div>
                    <div class="col-sm-6">
                      <div class="form-group">
                        <label for="endereco">Endereço <span class="text-danger font-weight-bold">*</span></label>
                        <input type="text" class="form-control" id="endereco" name="endereco" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                      </div>
                    </div>
                    <div class="col-sm-2">
                      <div class="form-group">
                        <label for="numero">Número <span class="text-danger font-weight-bold">*</span></label>
                        <input type="text" class="form-control" id="numero" name="numero" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                      </div>
                    </div>
                    <div class="col-sm-2">
                      <div class="form-group">
                        <label for="complemento">Complemento</label>
                        <input type="text" class="form-control" id="complemento" name="complemento" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                      </div>
                    </div>
                  </div>
                  <div class="row">
                    <div class="col-sm-5">
                      <div class="form-group">
                        <label for="bairro">Bairro <span class="text-danger font-weight-bold">*</span></label>
                        <input type="text" class="form-control" id="bairro" name="bairro" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                      </div>
                    </div>
                    <div class="col-sm-5">
                      <div class="form-group">
                        <label for="cidade">Cidade <span class="text-danger font-weight-bold">*</span></label>
                        <input type="text" class="form-control" id="cidade" name="cidade" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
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
                  </div>
                </form>
              </div>
              <!-- /.tab-pane -->
            </div>
            <!-- /.tab-content -->
          </div><!-- /.card-body -->
          <div class="card-footer">
            <div class="form-group col-12 d-flex justify-content-end">
              <button type="button" class="btn btn-warning float-right mr-3" data-toggle="modal" data-target="#modalAltSenha">Alterar Senha</a>
                <button type="button" class="btn btn-primary float-right" id="save-btn">Salvar Alterações</button>
            </div>
          </div>
        </div>
        <!-- /.card -->
      </div>
      <!-- /.col -->
    </div>
    <!-- /.row -->
  </div><!-- /.container-fluid -->
</div>


<?= $this->endSection() ?>