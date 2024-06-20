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
        <input type="text" class="form-control" id="descricao" name="descricao" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
      </div>
    </div>
    <div class="col-sm-6">
      <div class="form-group">
        <label for="tipo">Tipo <span class="text-danger font-weight-bold">*</span></label>
        <select id="tipo" name="tipo" class="form-control" required>
          <option value="">Selecione o tipo</option>
          <option value="1">Produto para revenda</option>
          <option value="7">Produto acabado</option>
        </select>
        <div class="invalid-feedback">Por favor preencha o campo!</div>
      </div>
    </div>
  </div>
  <div class="row">
    <div class="col-sm-4">
      <div class="form-group">
        <label for="num_fabricante">Cód. Barras</label>
        <input type="text" class="form-control" id="num_fabricante" name="num_fabricante" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
      </div>
    </div>
    <div class="col-sm-4">
      <div class="form-group">
        <label for="num_original">Identificação 1 <span class="text-danger font-weight-bold">*</span></label>
        <input type="text" class="form-control" id="num_original" name="num_original" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
      </div>
    </div>
    <div class="col-sm-4">
      <div class="form-group">
        <label for="outro_cod">Identificação 2</label>
        <input type="text" class="form-control" name="outro_cod" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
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
              <button type="button" class="btn btn-default" id="btn-get-grupo">
                <i class="fa fa-search"></i>
              </button>
          </div>
        </div>
      </div>
    </div>
    <div class="col-sm-6">
      <div class="form-group">
        <label for="subgrupo">Subgrupo</label>
        <div class="input-group">
          <input type="hidden" name="subgrupo_id" value="">
          <input type="search" class="form-control" id="subgrupo" name="subgrupo" value="" disabled>
          <div class="input-group-append">
              <button type="button" class="btn btn-default" id="btn-get-subgrupo" disabled>
                <i class="fa fa-search"></i>
              </button>
          </div>
        </div>
      </div>
    </div>
  </div>
  <div class="row">
    <div class="col-sm-6">
      <div class="form-group">
        <label for="marca">Marca</label>
        <div class="input-group">
          <input type="hidden" name="marca_id" value="">
          <input type="search" class="form-control" id="marca" name="marca" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
          <div class="input-group-append">
              <button type="button" class="btn btn-default" id="btn-get-marca">
                <i class="fa fa-search"></i>
              </button>
          </div>
        </div>
      </div>
    </div>
    <div class="col-sm-6">
      <div class="form-group">
        <label for="categoria">Categoria</label>
        <div class="input-group">
          <input type="hidden" name="categoria_id" value="">
          <input type="search" class="form-control" id="categoria" name="categoria" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
          <div class="input-group-append">
              <button type="button" class="btn btn-default" id="btn-get-categoria">
                <i class="fa fa-search"></i>
              </button>
          </div>
        </div>
      </div>
    </div>
  </div>
  <div class="row">
    <div class="col-sm-6">
      <div class="form-group">
        <label for="projeto">Projeto</label>
        <div class="input-group">
          <input type="hidden" name="id_projeto" value="">
          <input type="search" class="form-control" id="projeto" name="projeto" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
          <div class="input-group-append">
              <button type="button" class="btn btn-default" id="btn-get-projeto">
                <i class="fa fa-search"></i>
              </button>
          </div>
        </div>
      </div>
    </div>
    <div class="col-sm-6">
      <div class="form-group">
        <label for="atividade">Atividade</label>
        <div class="input-group">
          <input type="hidden" name="id_atividade" value="">
          <input type="search" class="form-control" id="atividade" name="atividade" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
          <div class="input-group-append">
              <button type="button" class="btn btn-default" id="btn-get-atividade">
                <i class="fa fa-search"></i>
              </button>
          </div>
        </div>
      </div>
    </div>
  </div>
  <div class="row">
    <div class="col-sm-2">
      <div class="form-group">
        <label for="peso">Peso</label>
        <input type="text" class="form-control decimal4" id="peso" name="peso" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
      </div>
    </div>
  </div>
  <div class="row">
    <div class="col-sm-6">
      <div class="form-group">
        <label for="descricao_ecommerce">Descrição E-commerce</label>
        <input type="text" class="form-control" name="descricao_ecommerce" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
      </div>
    </div>
  </div>
  <div class="row">
    <div class="col-sm-12">
      <div class="form-group">
        <label for="informacao_html">Informação HTML</label>
        <textarea class="form-control" name="informacao_html" <?= ($method == "view") ? 'disabled' : '' ?>></textarea>
      </div>
    </div>
  </div>
</div>
