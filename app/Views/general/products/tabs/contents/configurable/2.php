<div class="tab-pane fade" id="tab-unidades" role="tabpanel" aria-labelledby="tab-unidades-tab">
  	<table id="datatable" class="table table-striped">
    	<thead>
          	<tr>
                <th>Descrição</th>
                <th>Sigla</th>
                <th>Fracionável?</th>
                <th>Padrão</th>
                <th>Padrão Saída</th>
                <th>Fator Valor</th>
                <th>Fator Qtde</th>
                <th>Cód. de Barras</th>
          	</tr>
    	</thead>
    	<tbody></tbody>
	</table>
	<div class="row">
	    <div class="col-lg-1 col-md-2 col-xs-3">
	      	<div class="form-group">
	        	<label for="unidade_medida">Unidade Medida</label>
		        <div class="input-group">
		          	<input type="hidden" name="unidade_medida_id" value="">
		          	<input type="search" class="form-control" id="unidade_medida" name="unidade_medida" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
		          	<div class="input-group-append">
		              	<button type="button" class="btn btn-default" id="btn-get-unidade_medida">
		                	<i class="fa fa-search"></i>
		              	</button>
		          	</div>
		        </div>
	     	</div>
		</div>
		<div class="col-lg-3 col-md-4 col-xs-3">
	      	<div class="form-group">
	        	<label for="descricao">Descrição</label>
        		<input type="text" class="form-control" name="descricao" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
	     	</div>
		</div>
		<div class="col-lg-1 col-md-2 col-xs-3">
	      	<div class="form-group">
	        	<label for="sigla">Sigla</label>
        		<input type="text" class="form-control" name="sigla" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
	     	</div>
		</div>
		<div class="col-lg-1 col-md-2 col-xs-3">
	      	<div class="form-group">
	        	<label for="fracionavel">Fracionável?</label>
	        	<select id="fracionavel" name="fracionavel" class="form-control" required>
	          		<option value="S">Sim</option>
	          		<option value="N">Não</option>
	        	</select>
	        	<div class="invalid-feedback">Por favor preencha o campo!</div>
	      	</div>
	    </div>
		<div class="col-lg-2 col-md-3 col-xs-4">
	      	<div class="form-group">
	        	<label for="fator_valor">Fator Valor</label>
	        	<input type="text" class="form-control" name="fator_valor" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
	      	</div>
	    </div>
		<div class="col-lg-2 col-md-3 col-xs-4">
	      	<div class="form-group">
	        	<label for="fator_qtde">Fator Qtde</label>
	        	<input type="text" class="form-control" name="fator_qtde" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
	      	</div>
	    </div>
		<div class="col-lg-2 col-md-3 col-xs-4">
	      	<div class="form-group">
	        	<label for="cod_barras">Cód. de Barras</label>
	        	<input type="text" class="form-control" name="cod_barras" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
	      	</div>
	    </div>
	</div>
</div>