<div id="imagens-part" class="bs-stepper-pane content" role="tabpanel" aria-labelledby="imagens-part-trigger">
  <div class="mb-3">
    <div class="file-loading">
        <input id="imagens" name="imagens[]" type="file" accept="image/*" multiple>
    </div>
  </div>
  <button class="btn btn-primary" onclick="stepper.previous()"><i class="fas fa-arrow-alt-circle-left"></i> Voltar</button>
  <button class="btn btn-primary btn-next-form" onclick="saveProduct(2)"><i class="fas fa-arrow-alt-circle-right"></i> Próximo</button>
</div>