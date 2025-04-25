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
                  <div class="form-row">
                    <div class="form-group col-md-6">
                      <label for="first-name">Nome</label>
                      <input type="text" class="form-control" id="first-name" placeholder="Digite seu nome">
                    </div>
                    <div class="form-group col-md-6">
                      <label for="last-name">Sobrenome</label>
                      <input type="text" class="form-control" id="last-name" placeholder="Digite seu sobrenome">
                    </div>
                  </div>

                  <div class="form-row">
                    <div class="form-group col-md-6">
                      <label for="nickname">Apelido</label>
                      <input type="text" class="form-control" id="nickname" placeholder="Como prefere ser chamado">
                    </div>
                    <div class="form-group col-md-6">
                      <label for="cpf">CPF</label>
                      <input type="text" class="form-control" id="cpf" placeholder="000.000.000-00" data-inputmask="'mask': '999.999.999-99'">
                    </div>
                  </div>

                  <div class="form-row">
                    <div class="form-group col-md-6">
                      <label for="birth-date">Data de Nascimento</label>
                      <input type="date" class="form-control" id="birth-date" placeholder="dd/mm/aaaa" data-inputmask="'alias': 'datetime', 'inputFormat': 'dd/mm/yyyy'">
                    </div>
                    <div class="form-group col-md-6">
                      <label for="phone">Telefone</label>
                      <input type="text" class="form-control" id="phone" placeholder="(00) 00000-0000" data-inputmask="'mask': ['(99) 9999-9999', '(99) 99999-9999']">
                    </div>
                  </div>

                  <div class="form-row">
                    <div class="form-group col-md-6">
                      <label for="user-type">Tipo de Usuário</label>
                      <select id="user-type" class="form-control">
                        <option value="seller">Vendedor</option>
                        <option value="employee">Funcionário</option>
                      </select>
                    </div>
                  </div>
                  <div class="form-row">
                    <div class="form-group col-md-6 d-flex align-items-end">
                      <div class="form-check">
                        <input type="checkbox" class="form-check-input" id="is-supervisor">
                        <label class="form-check-label" for="is-supervisor">Supervisor</label>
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
                        <label for="logradouro">Logradouro <span class="text-danger font-weight-bold">*</span></label>
                        <input type="text" class="form-control" id="logradouro" name="logradouro" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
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
            <button type="button" class="btn btn-primary float-right" id="save-btn">Salvar Alterações</button>
          </div>
        </div>
        <!-- /.card -->
      </div>
      <!-- /.col -->
    </div>
    <!-- /.row -->
  </div><!-- /.container-fluid -->
</div>

<script>
  document.addEventListener('DOMContentLoaded', function() {
    const fileInput = document.getElementById('userPhoto');
    const previewImg = document.getElementById('photoPreview');
    const btnChangePhoto = document.getElementById('btnChangePhoto');

    btnChangePhoto.addEventListener('click', function() {
      fileInput.click();
    });

    fileInput.addEventListener('change', function() {
      const file = this.files[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = function(e) {
          previewImg.src = e.target.result;
        }
        reader.readAsDataURL(file);
      }
    });
  });
</script>

<?= $this->endSection() ?>