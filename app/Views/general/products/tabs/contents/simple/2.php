<div class="tab-pane fade" id="tab-unidades" role="tabpanel" aria-labelledby="tab-unidades-tab">
  	<br>
  	<table id="datatable" class="table table-striped dt-unidades-medida-add">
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
                <th></th>
          	</tr>
    	</thead>
    	<tbody></tbody>
	</table>
	<div class="row row-unidade-medida">
	    <div class="col-lg-1 col-md-2 col-xs-3">
	      	<div class="form-group">
	        	<label for="unidade_medida">Unidade Medida</label>
		        <div class="input-group">
		          	<input type="hidden" name="hidden_unidade_medida_id" value="">
		          	<input type="search" class="form-control" id="unidade_medida" name="hidden_unidade_medida" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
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
	        	<label for="descricao_unidade_medida">Descrição</label>
        		<input type="text" class="form-control" name="hidden_descricao_unidade_medida" value="" disabled>
	     	</div>
		</div>
		<div class="col-lg-1 col-md-2 col-xs-3">
	      	<div class="form-group">
	        	<label for="sigla_unidade_medida">Sigla</label>
        		<input type="text" class="form-control" name="hidden_sigla_unidade_medida" value="" disabled>
	     	</div>
		</div>
		<div class="col-lg-1 col-md-2 col-xs-3">
	      	<div class="form-group">
	        	<label for="fracionavel_unidade_medida">Fracionável?</label>
	        	<select name="hidden_fracionavel_unidade_medida" class="form-control">
	          		<option value="S">Sim</option>
	          		<option value="N">Não</option>
	        	</select>
	        	<div class="invalid-feedback">Por favor preencha o campo!</div>
	      	</div>
	    </div>
		<div class="col-lg-2 col-md-3 col-xs-4">
	      	<div class="form-group">
	        	<label for="fator_valor_unidade_medida">Fator Valor</label>
	        	<input type="text" class="form-control decimal" name="hidden_fator_valor_unidade_medida" value="1" <?= ($method == "view") ? 'disabled' : '' ?>>
	      	</div>
	    </div>
		<div class="col-lg-2 col-md-3 col-xs-4">
	      	<div class="form-group">
	        	<label for="fator_qtde_unidade_medida">Fator Qtde</label>
	        	<input type="text" class="form-control decimal" name="hidden_fator_qtde_unidade_medida" value="1" <?= ($method == "view") ? 'disabled' : '' ?>>
	      	</div>
	    </div>
		<div class="col-lg-2 col-md-3 col-xs-4">
	      	<div class="form-group">
	        	<label for="cod_barras_unidade_medida">Cód. de Barras</label>
	        	<input type="text" class="form-control" name="hidden_cod_barras_unidade_medida" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
	      	</div>
	    </div>
	</div>
	<button type="button" class="btn btn-secondary addUnidadeMedida">Adicionar</button>
</div>