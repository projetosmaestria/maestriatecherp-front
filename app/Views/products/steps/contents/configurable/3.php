<form id="imagens-form" class="needs-validation" onSubmit="return false" novalidate enctype="multipart/form-data">
  <div id="imagens-part" class="bs-stepper-pane content" role="tabpanel" aria-labelledby="imagens-part-trigger">
    <div class="mb-3 imagens-html">
      <?php if(isset($produto->variacoes)) { ?>
        <?php foreach($produto->variacoes as $var) { ?>
          <div class="form-group">
            <strong>Produto ID:</strong> <?= $var->produto_id ?>
            <p class="text-muted">
            <?php foreach($var->variacoes as $atr) { ?>
              <?= "<strong>Atributo ".$atr->caracteristica_id.":</strong>" ?> <?= $atr->valor_variacao ?><br>
            <?php } ?>
            </p>
            <div class="custom-file">
              <input type="file" class="custom-file-input" id="imagens-<?= $var->produto_id ?>" name="imagens_<?= $var->produto_id ?>[]" accept="image/png, image/jpeg" multiple>
              <label class="custom-file-label" for="customFile">Escolha as imagens</label>
            </div>
          </div>
          <hr>
        <?php } ?>
      <?php } ?>
    </div>
    <button class="btn btn-primary" onclick="stepper.previous()"><i class="fas fa-arrow-alt-circle-left"></i> Voltar</button>
    <button class="btn btn-primary btn-next-form" onclick="saveProduct(3)"><i class="fas fa-arrow-alt-circle-right"></i> Próximo</button>
  </div>
</form>