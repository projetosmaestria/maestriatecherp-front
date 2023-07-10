<form id="carac-form" class="needs-validation" onSubmit="return false" novalidate enctype="multipart/form-data">
  <div id="carac-part" class="bs-stepper-pane content" role="tabpanel" aria-labelledby="carac-part-trigger">
    <div class="row">
      <div class="col-sm-6">
        <div class="form-group">
          <label for="manual_file">Manual <span class="text-danger font-weight-bold">*</span></label>
          <div class="custom-file">
            <input type="file" class="custom-file-input" id="manual_file" name="manual_file" accept="application/pdf" required>
            <label class="custom-file-label" for="customFile">Escolha um arquivo</label>
          </div>
          <div class="invalid-feedback">Por favor preencha o campo!</div>
        </div>
      </div>
      <div class="col-sm-6">
        <div class="form-group">
          <label for="video">Vídeo</label>
          <input type="text" class="form-control" id="video" name="video" placeholder="Insira a URL do vídeo do produto no Youtube">
        </div>
      </div>
    </div>
    <div class="row">
      <div class="col-sm-6">
        <div class="form-group">
          <label for="garantia">Garantia <span class="text-danger font-weight-bold">*</span> <small>(meses)</small></label>
          <input type="number" class="form-control" id="garantia" name="garantia" value="<?= (isset($produto)) ? $produto->garantia : '' ?>" required>
          <div class="invalid-feedback">Por favor preencha o campo!</div>
        </div>
      </div>
    </div>

    <!-- 
    <div class="row">
      <div class="col-sm-6">
        <div class="form-group">
          <label for="cor">Cor <span class="text-danger font-weight-bold">*</span></label>
          <select id="cor" name="cor" class="form-control" required>
            <option value="">Selecione uma cor</option>
            <option value="1">Branco</option>
            <option value="2">Preto</option>
          </select>
          <div class="invalid-feedback">Por favor preencha o campo!</div>
        </div>
      </div>
      <div class="col-sm-6">
        <div class="form-group">
          <label for="escala_brilho">Escala de brilho <span class="text-danger font-weight-bold">*</span></label>
          <select id="escala_brilho" name="escala_brilho" class="form-control" required>
            <option value="">Selecione uma escala de brilho</option>
            <option value="1">Brilhante</option>
            <option value="2">Fosco</option>
          </select>
          <div class="invalid-feedback">Por favor preencha o campo!</div>
        </div>
      </div>
    </div>
    <div class="row">
      <div class="col-sm-6">
        <div class="form-group">
          <label for="ambiente">Ambiente <span class="text-danger font-weight-bold">*</span></label>
          <select id="ambiente" name="ambiente" class="form-control" required>
            <option value="">Selecione um ambiente</option>
            <option value="1">Banheiro</option>
            <option value="2">Cozinha</option>
          </select>
          <div class="invalid-feedback">Por favor preencha o campo!</div>
        </div>
      </div>
      <div class="col-sm-6">
        <div class="form-group">
          <label for="estilo">Estilo <span class="text-danger font-weight-bold">*</span></label>
          <select id="estilo" name="estilo" class="form-control" required>
            <option value="">Selecione um estilo</option>
            <option value="1">Antigo</option>
            <option value="2">Clássico</option>
          </select>
          <div class="invalid-feedback">Por favor preencha o campo!</div>
        </div>
      </div> 
    </div>
      -->
    <button class="btn btn-primary" onclick="stepper.previous()"><i class="fas fa-arrow-alt-circle-left"></i> Voltar</button>
    <button class="btn btn-primary btn-next-form" onclick="saveProduct(3)"><i class="fas fa-arrow-alt-circle-right"></i> Próximo</button>
  </div>
</form>