<div id="transporte-part" class="bs-stepper-pane content" role="tabpanel" aria-labelledby="transporte-part-trigger">
  <form id="transporte-form" onSubmit="return false">
    
    <div class="card" style="width: 40%;">
      <div class="card-header">
        <div class="row">
          <div class="col-sm-6">
            <div class="form-group has-error">
              <label for="vlrunit">Modalidade do Frete</label>
                <div class="input-group">
                  <select class="form-control" required="">
                    <option value="">Selecione a Modalidade</option>
                    <option value="">Por Conta do Emitete (C.I.F.)</option>          
                    <option value="">Por Conta do Destinatário (F.O.B.)</option>          
                    <option value="">Por Conta de Terceiros</option>          
                    <option value="">Pelo Prório Remetente</option>          
                    <option value="">Pelo Prório Destinatário</option>          
                    <option value="">(SEM FRETE)</option>
                  </select>
                </div>
                <div class="invalid-feedback">Por favor preencha o campo!</div>
            </div>
          </div>
          <div class="col-sm-6">
            <div class="form-group has-error">
                <label for="produto"> Transportador <span class="text-danger font-weight-bold">*</span></label>
                  <div class="input-group">
                    <input type="hidden" id="servico_id" value="">
                    <input type="hidden" id="servico_desc" value="">
                    <input type="search" class="form-control" id="servico" name="produto" placeholder="Busque um Transportador" value="<?= (isset($venda)) ? $venda->servico : '' ?>" required>
                    <div class="input-group-append">
                      <button type="button" class="btn btn-default" onclick="getServico()"><i class="fa fa-search"></i></button>
                    </div>
                  </div>
              <div class="invalid-feedback">Por favor preencha o campo!</div>
            </div>
          </div>
        </div>
      </div>
    </div><br>

    <div class="card">
      <div class="card-header">
        Volumes <small>(utilizado para cálculo de frete para transporte)</small>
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
              <input type="text" class="form-control decimal" id="emb_peso" name="emb_peso" placeholder="Peso (kg)" value="<?= (isset($produto->peso)) ? str_replace(".",",",$produto->peso) : '' ?>">
            </div>
          </div>
          <div class="col-md-3">
            <div class="form-group">
              <label for="cubagem">Cubagem <span class="text-danger font-weight-bold">*</span></label>
              <input type="text" class="form-control decimal" id="emb_cubagem" name="emb_cubagem" placeholder="Cubagem" value="<?= (isset($emb_cubagem)) ? $emb_cubagem : '' ?>">
            </div>
          </div>
        </div>
      </div>
      <div class="card-header">
        Despesas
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
      </div>
    </div>

    <hr>

    <div class="card" style="width: 60%;">
      <div class="card-header">
        Veículo
      </div>
      <div class="card-body">
        <div class="row">
          <div class="col-sm-4">
            <div class="form-group">
              <label for="altura">Placas</label>
              <input type="text" class="form-control" id="placa" name="placa" placeholder="AAA-0000">
            </div>
          </div>
          <div class="col-sm-1">
            <div class="form-group">
              <label for="largura">Estado</label>
              <select class="form-control" required="">
                <option value="">AC</option>
                <option value="">AL</option>          
                <option value="">AP</option>          
                <option value="">BA</option>          
                <option value="">CE</option>          
                <option value="">DF</option>          
                <option value="">ES</option>
                <option value="">EX</option>
                <option value="">GO</option>
                <option value="">MA</option>
                <option value="">MG</option>
                <option value="">MS</option>
                <option value="">MT</option>
                <option value="">PA</option>
                <option value="">PB</option>
                <option value="">PE</option>
                <option value="">PI</option>
                <option value="">PR</option>
                <option value="">RJ</option>
                <option value="">RN</option>
                <option value="">RO</option>
                <option value="">RR</option>
                <option value="">RS</option>
                <option value="">SC</option>
                <option value="">SE</option>
                <option value="">SP</option>
                <option value="">TO</option>
              </select>
            </div>
          </div>
          <div class="col-sm-6">
            <div class="form-group">
              <label for="profundidade">R.N.T.C (A.N.T.T.)</label>
              <input type="text" class="form-control decimal" id="profundidade" name="profundidade" placeholder="Profundidade (cm)">
            </div>
          </div>
        </div>
      </div>
      <div class="card-header">
        Reboque
      </div>
      <div class="card-body">
        <div class="row">
          <div class="col-sm-4">
            <div class="form-group">
              <label for="altura">Placas</label>
              <input type="text" class="form-control decimal" id="altura" name="altura" placeholder="Altura (cm)">
            </div>
          </div>
          <div class="col-sm-1">
            <div class="form-group">
              <label for="largura">Estado</label>
              <select class="form-control" required="">
                <option value="">AC</option>
                <option value="">AL</option>          
                <option value="">AP</option>          
                <option value="">BA</option>          
                <option value="">CE</option>          
                <option value="">DF</option>          
                <option value="">ES</option>
                <option value="">EX</option>
                <option value="">GO</option>
                <option value="">MA</option>
                <option value="">MG</option>
                <option value="">MS</option>
                <option value="">MT</option>
                <option value="">PA</option>
                <option value="">PB</option>
                <option value="">PE</option>
                <option value="">PI</option>
                <option value="">PR</option>
                <option value="">RJ</option>
                <option value="">RN</option>
                <option value="">RO</option>
                <option value="">RR</option>
                <option value="">RS</option>
                <option value="">SC</option>
                <option value="">SE</option>
                <option value="">SP</option>
                <option value="">TO</option>
              </select>
            </div>
          </div>
          <div class="col-sm-6">
            <div class="form-group">
              <label for="profundidade">R.N.T.C (A.N.T.T.)</label>
              <input type="text" class="form-control decimal" id="profundidade" name="profundidade" placeholder="Profundidade (cm)">
            </div>
          </div>
        </div>
      </div>
      <div class="card-header">
        Reboque
      </div>
      <div class="card-body">
        <div class="row">
          <div class="col-sm-4">
            <div class="form-group">
              <label for="placa">Placas</label>
              <input type="text" class="form-control decimal" id="altura" name="altura" placeholder="Altura (cm)">
            </div>
          </div>
          <div class="col-sm-1">
            <div class="form-group">
              <label for="largura">Estado</label>
              <select class="form-control" required="">
                <option value="">AC</option>
                <option value="">AL</option>          
                <option value="">AP</option>          
                <option value="">BA</option>          
                <option value="">CE</option>          
                <option value="">DF</option>          
                <option value="">ES</option>
                <option value="">EX</option>
                <option value="">GO</option>
                <option value="">MA</option>
                <option value="">MG</option>
                <option value="">MS</option>
                <option value="">MT</option>
                <option value="">PA</option>
                <option value="">PB</option>
                <option value="">PE</option>
                <option value="">PI</option>
                <option value="">PR</option>
                <option value="">RJ</option>
                <option value="">RN</option>
                <option value="">RO</option>
                <option value="">RR</option>
                <option value="">RS</option>
                <option value="">SC</option>
                <option value="">SE</option>
                <option value="">SP</option>
                <option value="">TO</option>
              </select>
            </div>
          </div>
          <div class="col-sm-6">
            <div class="form-group">
              <label for="profundidade">R.N.T.C (A.N.T.T.)</label>
              <input type="text" class="form-control decimal" id="profundidade" name="profundidade" placeholder="Profundidade (cm)">
            </div>
          </div>
        </div>
      </div>
    </div>

  </form>
  
  <button class="btn btn-primary" onclick="stepper.previous()"><i class="fas fa-arrow-alt-circle-left"></i> Voltar</button>
  <button class="btn btn-primary btn-next-form" onclick="saveSale(1)"><i class="fas fa-arrow-alt-circle-right"></i> Próximo</button>
</div>