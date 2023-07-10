

<div id="variac-part" class="bs-stepper-pane content" role="tabpanel" aria-labelledby="variac-part-trigger">
  <form id="variac-form" onSubmit="return false">
    <div class="row">
      <div class="col-sm-6">
        <div class="form-group">
          <label for="cod_barra">Cód. de Barra</label>
          <input type="text" class="form-control" id="cod_barra" name="cod_barra" placeholder="Cód. de Barra">
        </div>
      </div>
      <div class="col-sm-6">
        <div class="form-group">
          <label for="peso">Peso <small>(kg)</small></label>
          <input type="text" class="form-control decimal" id="peso_var" name="peso_var" placeholder="Peso (kg)">
        </div>
      </div>

      <div id="atributos_campos" class="col-sm-12"></div>
    </div>
    <button class="btn btn-primary btnAddVariacao"><i class="fas fa-plus-circle"></i> Adicionar</button>
  </form>
  <hr>
  <div class="table-responsive">
    <div id="variacoes-inputs"></div>
    <table id="tabelaVariacoes" class="table">
      <thead>
        <tr>
          <th scope="col">Descrição</th>
          <th scope="col">Cod. Barra</th>
        </tr>
      </thead>
      <?php
        if(@count($produto->variacoes) > 0) {
          foreach($produto->variacoes as $var) {
            $i=0;
            echo '<input type="hidden" name="var['.$var->produto_id.'][numero_fabricante]" value="'.$var->numero_fabricante.'">';
            foreach($var->variacoes as $_var) {
              echo '<input type="hidden" name="var['.$var->produto_id.']['.$i.'][caracteristica_id]" value="'.$_var->caracteristica_id.'">';
              echo '<input type="hidden" name="var['.$var->produto_id.']['.$i.'][valor_variacao]" value="'.$_var->valor_variacao.'">';
              $i++;
            }
          }
        }
      ?>
      <tbody>
        
      </tbody>
    </table>
  </div>
  <button class="btn btn-primary" onclick="stepper.previous()"><i class="fas fa-arrow-alt-circle-left"></i> Voltar</button>
  <button class="btn btn-primary btn-next-form" onclick="saveProduct(2)"><i class="fas fa-arrow-alt-circle-right"></i> Próximo</button>
</div>