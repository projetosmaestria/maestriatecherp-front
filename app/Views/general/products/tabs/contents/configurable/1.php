<div class="tab-pane fade show active" id="tab-dados" role="tabpanel" aria-labelledby="tab-dados-tab">
  <br>
  <div class="row">
    <div class="col-sm-12">
      <div class="form-group">
        <input type="checkbox" name="ativo" checked data-bootstrap-switch data-on-text="Ativo" data-off-text="Inativo" <?= ($method == "view") ? 'disabled' : '' ?>>
      </div>
    </div>
  </div>
  <div class="row">
    <div class="col-sm-6">
      <div class="form-group">
        <label for="descricao">Descrição <span class="text-danger font-weight-bold">*</span></label>
        <input type="descricao" class="form-control" name="descricao" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
      </div>
    </div>
    <div class="col-sm-6">
      <div class="form-group">
        <label for="tipo">Tipo <span class="text-danger font-weight-bold">*</span></label>
        <select id="tipo" name="tipo" class="form-control" required>
          <option value="">Selecione o tipo</option>
          <option value="1">Produto para revenda</option>
        </select>
        <div class="invalid-feedback">Por favor preencha o campo!</div>
      </div>
    </div>
  </div>
  <div class="row">
    <div class="col-sm-4">
      <div class="form-group">
        <label for="cod_barras">Cód. Barras <span class="text-danger font-weight-bold">*</span></label>
        <input type="text" class="form-control" name="cod_barras" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
      </div>
    </div>
    <div class="col-sm-4">
      <div class="form-group">
        <label for="ident_1">Identificação 1 <span class="text-danger font-weight-bold">*</span></label>
        <input type="text" class="form-control" name="ident_1" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
      </div>
    </div>
    <div class="col-sm-4">
      <div class="form-group">
        <label for="ident_2">Identificação 2</label>
        <input type="text" class="form-control" name="ident_2" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
      </div>
    </div>
  </div>
  <div class="row">
    <div class="col-sm-6">
      <div class="form-group">
        <label for="grupo">Grupo <span class="text-danger font-weight-bold">*</span></label>
        <div class="input-group">
          <input type="hidden" name="grupo_id" value="">
          <input type="search" class="form-control" id="grupo" name="grupo" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
          <div class="input-group-append">
              <button type="button" class="btn btn-default" onclick="getGrupo()">
                <i class="fa fa-search"></i>
              </button>
          </div>
        </div>
      </div>
    </div>
    <div class="col-sm-6">
      <div class="form-group">
        <label for="subgrupo">Subgrupo <span class="text-danger font-weight-bold">*</span></label>
        <div class="input-group">
          <input type="hidden" name="subgrupo_id" value="">
          <input type="search" class="form-control" id="subgrupo" name="subgrupo" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
          <div class="input-group-append">
              <button type="button" class="btn btn-default" onclick="getSubgrupo()">
                <i class="fa fa-search"></i>
              </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</div>
