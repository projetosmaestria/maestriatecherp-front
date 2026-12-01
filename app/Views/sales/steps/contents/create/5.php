<div id="totaisorca-part" class="bs-stepper-pane content" role="tabpanel" aria-labelledby="totaisorca-part-trigger">
  <form id="totaisorca-form" onSubmit="return false">
    <div class="card">
      <div class="card-header">
        Tributos Federais
      </div>
      <div class="card-body">
        <div class="row">
          <div class="col-sm-2">
            <div class="form-group">
              <label for="altura">Base de IPI </label>
              <input type="text" class="form-control decimal" id="emb_altura" name="emb_altura" placeholder="Altura (cm)" value="<?= (isset($emb_altura)) ? $emb_altura : '' ?>">
            </div>
          </div>
          <div class="col-sm-2">
            <div class="form-group">
              <label for="largura">Valor de IPI</label>
              <input type="text" class="form-control decimal" id="emb_largura" name="emb_largura" placeholder="Largura (cm)" value="<?= (isset($emb_largura)) ? $emb_largura : '' ?>">
            </div>
          </div>
          <div class="col-sm-2">
            <div class="form-group">
              <label for="profundidade">Total de IRRF <span class="text-danger font-weight-bold">*</span> <small>(cm)</small></label>
              <input type="text" class="form-control decimal" id="emb_profundidade" name="emb_profundidade" placeholder="Profundidade (cm)" value="<?= (isset($emb_profundidade)) ? $emb_profundidade : '' ?>">
            </div>
          </div>
          <div class="col-sm-2">
            <div class="form-group">
              <label for="peso">Total de INSS</label>
              <input type="text" class="form-control decimal" id="emb_peso" name="emb_peso" placeholder="Peso (kg)" value="<?= (isset($produto->peso)) ? str_replace(".",",",$produto->peso) : '' ?>">
            </div>
          </div>
          <div class="col-md-2">
            <div class="form-group">
              <label for="cubagem">Valor de COFINS</label>
              <input type="text" class="form-control decimal" id="emb_cubagem" name="emb_cubagem" placeholder="Cubagem" value="<?= (isset($emb_cubagem)) ? $emb_cubagem : '' ?>">
            </div>
          </div>
          <div class="col-md-2">
            <div class="form-group">
              <label for="cubagem">Valor de PIS/PASEP</label>
              <input type="text" class="form-control decimal" id="emb_cubagem" name="emb_cubagem" placeholder="Cubagem" value="<?= (isset($emb_cubagem)) ? $emb_cubagem : '' ?>">
            </div>
          </div>
          <div class="col-md-2">
            <div class="form-group">
              <label for="cubagem">Total de CSLL</label>
              <input type="text" class="form-control decimal" id="emb_cubagem" name="emb_cubagem" placeholder="Cubagem" value="<?= (isset($emb_cubagem)) ? $emb_cubagem : '' ?>">
            </div>
          </div>
        </div>
      </div>
    </div>

    <hr>

    <div class="card">
      <div class="card-header">
        Tributos Estaduais
      </div>
      <div class="card-body">
        <div class="row">
          <div class="col-sm-2">
            <div class="form-group">
              <label for="altura">Base e ICMS</label>
              <input type="text" class="form-control decimal" id="altura" name="altura" placeholder="Altura (cm)">
            </div>
          </div>
          <div class="col-sm-2">
            <div class="form-group">
              <label for="largura">Valor de ICMS</label>
              <input type="text" class="form-control decimal" id="largura" name="largura" placeholder="Largura (cm)">
            </div>
          </div>
          <div class="col-sm-2">
            <div class="form-group">
              <label for="profundidade">Base de ICMS/ST</label>
              <input type="text" class="form-control decimal" id="profundidade" name="profundidade" placeholder="Profundidade (cm)">
            </div>
          </div>
          <div class="col-sm-2">
            <div class="form-group">
              <label for="peso">Valor de ICMS/ST</label>
              <input type="text" class="form-control decimal" id="peso" name="peso" placeholder="Peso (kg)">
            </div>
          </div>
          <div class="col-md-2">
            <div class="form-group">
              <label for="">Valor ICMS Recolh.</label>
              <input type="text" class="form-control integer" id="empilhamento_maximo" name="empilhamento_maximo" placeholder="Empilhamento Máx.">
            </div>
          </div>
          <div class="col-md-2">
            <div class="form-group">
              <label for="">Base de FCP</label>
              <input type="text" class="form-control integer" id="empilhamento_maximo" name="empilhamento_maximo" placeholder="Empilhamento Máx.">
            </div>
          </div>
          <div class="col-md-2">
            <div class="form-group">
              <label for="">FCP</label>
              <input type="text" class="form-control integer" id="empilhamento_maximo" name="empilhamento_maximo" placeholder="Empilhamento Máx.">
            </div>
          </div>
          <div class="col-md-2">
            <div class="form-group">
              <label for="">DIFAL</label>
              <input type="text" class="form-control integer" id="empilhamento_maximo" name="empilhamento_maximo" placeholder="Empilhamento Máx.">
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        Tributos Municipais
      </div>
      <div class="card-body">
        <div class="row">
          <div class="col-sm-2">
            <div class="form-group">
              <label for="altura">Base cálcul. ISSQN</label>
              <input type="text" class="form-control decimal" id="altura" name="altura" placeholder="Altura (cm)">
            </div>
          </div>
          <div class="col-sm-2">
            <div class="form-group">
              <label for="largura">Valor de ISSQN</label>
              <input type="text" class="form-control decimal" id="largura" name="largura" placeholder="Largura (cm)">
            </div>
          </div>
          <div class="col-sm-3">
            <div class="form-group">
              <label for="profundidade">Total ISSQN</label>
              <input type="text" class="form-control decimal" id="profundidade" name="profundidade" placeholder="Profundidade (cm)">
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        Despesas
      </div>
      <div class="card-body">
        <div class="row">
          <div class="col-sm-2">
            <div class="form-group">
              <label for="altura">Frete+Seguro</label>
              <input type="text" class="form-control decimal" id="altura" name="altura" placeholder="Altura (cm)">
            </div>
          </div>
          <div class="col-sm-2">
            <div class="form-group">
              <label for="largura">Outras Despesas</label>
              <input type="text" class="form-control decimal" id="largura" name="largura" placeholder="Largura (cm)">
            </div>
          </div>
        </div>
      </div>
    </div>
  </form>
  
  <button class="btn btn-primary" onclick="stepper.previous()"><i class="fas fa-arrow-alt-circle-left"></i> Voltar</button>
  <button class="btn btn-primary btn-next-form" onclick="saveProduct(4)"><i class="fas fa-arrow-alt-circle-right"></i> Próximo</button>
</div>