<div class="tab-pane fade show active" id="tab-dados" role="tabpanel" aria-labelledby="tab-dados-tab">
  <div class="row">
    <div class="form-group">
      <input type="checkbox" name="ativo" checked data-bootstrap-switch data-on-text="Ativo" data-off-text="Inativo" <?= ($method == "view") ? 'disabled' : '' ?>>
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
</div>
