<div id="volumes-part" class="bs-stepper-pane content" role="tabpanel" aria-labelledby="volumes-part-trigger">
  <div class="alert alert-info" role="alert" style="">
    <h5 class="alert-heading"><i class="icon fas fa-info"></i> Atenção</h5>
    <p>As alterações registradas nessa etapa se extenderão a todos produtos da grade.<br>
    Para não alterar os dados já cadastrados, mantenha os campos vazios.</p>
  </div>
  <form id="volumes-form" onSubmit="return false" enctype="multipart/form-data">
    <?php if(isset($produto->variacoes)) : ?>
        <?php foreach($produto->variacoes as $var) : ?>
          <input type="hidden" name="prodvar[]" value="<?= $var->produto_id ?>">
        <?php endforeach ?>
    <?php endif ?>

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
          <label for="garantia">Garantia <span class="text-danger font-weight-bold">*</span> <small>(meses)</small></label>
          <input type="number" class="form-control" id="garantia" name="garantia" value="" required>
          <div class="invalid-feedback">Por favor preencha o campo!</div>
        </div>
      </div>
    </div>
    <div class="row">
      <div class="col-sm-12">
        <div class="form-group">
          <label for="fornecedor">Fornecedor <span class="text-danger font-weight-bold">*</span></label>
          <select id="fornecedor" name="fornecedor" class="form-control" required>
            <option value="">Selecione um fornecedor</option>
            <?php
              foreach(session()->get('user_data')['fornecedores'] as $forn) {
                echo '<option value="'.$forn->id.'">'.$forn->razao_social.'</option>';
              }
            ?>
          </select>
          <div class="invalid-feedback">Por favor preencha o campo!</div>
        </div>
      </div>
    </div>
    <hr>
    <div class="card">
      <div class="card-header">
        Volumes Totais <small>(utilizado para cálculo de frete para transporte)</small>
      </div>
      <?php
        if(isset($produto->caracteristicas)) {
          foreach($produto->caracteristicas as $carac) {
            if($carac->id == 2) {
              //$emb_altura = str_replace(".", ",", $carac->valor);
              $emb_altura = $carac->valor;
            } elseif($carac->id == 3) {
              //$emb_largura = str_replace(".", ",", $carac->valor);
              $emb_largura = $carac->valor;
            } elseif($carac->id == 4) {
              //$emb_profundidade = str_replace(".", ",", $carac->valor);
              $emb_profundidade = $carac->valor;
            } elseif($carac->id == 5) {
              //$emb_cubagem = str_replace(".", ",", $carac->valor);
              $emb_cubagem = $carac->valor;
            } elseif($carac->id == 10) {
              //$emb_peso = str_replace(".", ",", $carac->valor);
              $emb_peso = $carac->valor;
            }
          }
        }
      ?>
      <div class="card-body">
        <div class="row">
          <div class="col-sm-2">
            <div class="form-group">
              <label for="altura">Altura <span class="text-danger font-weight-bold">*</span> <small>(cm)</small></label>
              <input type="text" class="form-control decimal" id="emb_altura" name="emb_altura" placeholder="Altura (cm)" value="<?= (isset($emb_altura)) ? $emb_altura : '' ?>">
            </div>
          </div>
          <div class="col-sm-2">
            <div class="form-group">
              <label for="largura">Largura <span class="text-danger font-weight-bold">*</span> <small>(cm)</small></label>
              <input type="text" class="form-control decimal" id="emb_largura" name="emb_largura" placeholder="Largura (cm)" value="<?= (isset($emb_largura)) ? $emb_largura : '' ?>">
            </div>
          </div>
          <div class="col-sm-3">
            <div class="form-group">
              <label for="profundidade">Profundidade <span class="text-danger font-weight-bold">*</span> <small>(cm)</small></label>
              <input type="text" class="form-control decimal" id="emb_profundidade" name="emb_profundidade" placeholder="Profundidade (cm)" value="<?= (isset($emb_profundidade)) ? $emb_profundidade : '' ?>">
            </div>
          </div>
          <div class="col-sm-2">
            <div class="form-group">
              <label for="peso">Peso <span class="text-danger font-weight-bold">*</span> <small>(kg)</small></label>
              <input type="text" class="form-control decimal" id="emb_peso" name="emb_peso" placeholder="Peso (kg)" value="<?= (isset($emb_peso)) ? $emb_peso : '' ?>">
            </div>
          </div>
          <div class="col-sm-3">
            <div class="form-group">
              <label for="cubagem">Cubagem <span class="text-danger font-weight-bold">*</span></label>
              <input type="text" class="form-control decimal" id="emb_cubagem" name="emb_cubagem" placeholder="Cubagem" value="<?= (isset($emb_cubagem)) ? $emb_cubagem : '' ?>">
            </div>
          </div>
        </div>
      </div>
    </div>

    <hr>

    <div class="card">
      <div class="card-header">
        Volumes Individuais
      </div>
      <div class="card-body">
        <div class="row">
          <div class="col-sm-2">
            <div class="form-group">
              <label for="altura">Altura <small>(cm)</small></label>
              <input type="text" class="form-control decimal" id="altura" name="altura" placeholder="Altura (cm)">
            </div>
          </div>
          <div class="col-sm-2">
            <div class="form-group">
              <label for="largura">Largura <small>(cm)</small></label>
              <input type="text" class="form-control decimal" id="largura" name="largura" placeholder="Largura (cm)">
            </div>
          </div>
          <div class="col-sm-3">
            <div class="form-group">
              <label for="profundidade">Profundidade <small>(cm)</small></label>
              <input type="text" class="form-control decimal" id="profundidade" name="profundidade" placeholder="Profundidade (cm)">
            </div>
          </div>
          <div class="col-sm-2">
            <div class="form-group">
              <label for="peso">Peso <small>(kg)</small></label>
              <input type="text" class="form-control decimal" id="peso" name="peso" placeholder="Peso (kg)">
            </div>
          </div>
          <div class="col-md-3">
            <div class="form-group">
              <label for="empilhamento_maximo">Empilhamento Máx.</label>
              <input type="text" class="form-control integer" id="empilhamento_maximo" name="empilhamento_maximo" placeholder="Empilhamento Máx.">
            </div>
          </div>
        </div>
        <button class="btn btn-primary btnAddVolume"><i class="fas fa-plus-circle"></i> Adicionar</button>
      </div>
      <div class="card-footer">
        <div class="table-responsive">
          <table id="tabelaVolumes" class="table">
            <thead>
              <tr>
                <th scope="col">Descrição</th>
                <th scope="col">Altura (cm)</th>
                <th scope="col">Largura (cm)</th>
                <th scope="col">Profundidade (cm)</th>
                <th scope="col">Peso (kg)</th>
                <th scope="col">Empilhamento Máx.</th>
                <th scope="col"></th>
              </tr>
            </thead>
            <tbody>

            </tbody>
          </table>
        </div>
      </div>
    </div>
  </form>

  <button class="btn btn-primary" onclick="stepper.previous()"><i class="fas fa-arrow-alt-circle-left"></i> Voltar</button>
  <button class="btn btn-primary btn-next-form" onclick="saveProduct(4)"><i class="fas fa-arrow-alt-circle-right"></i> Próximo</button>
</div>