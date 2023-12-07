<div class="tab-pane fade" id="tab-precos" role="tabpanel" aria-labelledby="tab-precos-tab">
  	<br>
  	<?php //echo "<pre>".print_r(session()->get('user_data'),true)."</pre>" ?>
  	<input type="hidden" name="vendedor_id" value="<?= session()->get('user_data')['id'] ?>">
  	<div class="row">
	    <div class="col-lg-2 col-sm-3 col-xs-6">
	      <div class="form-group">
	        <label for="ultimo_custo">Último Custo</label>
        	<input type="text" class="form-control decimal" name="ultimo_custo" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
	      </div>
	    </div>
	    <div class="col-lg-2 col-sm-3 col-xs-6">
	      <div class="form-group">
	        <label for="custom_medio">Custo Médio <span class="text-danger font-weight-bold">*</span></label>
        	<input type="text" class="form-control decimal" name="custom_medio" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
	      </div>
	    </div>
    </div>
  	<!--<div class="row">
	    <div class="col-sm-12">
	      <div class="form-group">
	        <label for="tabela_preco">Selecione uma tabela de preço</label>
	        <div class="input-group">
	          <input type="search" class="form-control" id="tabela_preco" name="tabela_preco" value="">
	          <div class="input-group-append">
	              <button type="button" class="btn btn-default" id="btn-get-tabela_preco">
	                <i class="fa fa-search"></i>
	              </button>
	          </div>
	        </div>
	      </div>
	    </div>
    </div>-->
    <div class="row">
	    <div class="col-sm-12">
	      <div class="form-group">
	        <label for="tabela_preco">Tabelas de preço</label>
	        <ul class="list-group overflow-auto"></ul>
	      </div>
	    </div>
    </div>
</div>

<div class="modal fade" id="modal-dt-config-prices" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
      <div class="modal-content">
        <form id="form-add_product" name="form-add_product">
          <div class="modal-header">
            <h5 class="modal-title"></h5>
            <button type="button" class="close" data-dismiss="modal" aria-label="Close">
              <span aria-hidden="true">&times;</span>
            </button>
          </div>
          <div class="modal-body">
		    <div class="row">
			    <div class="col-lg-2 col-sm-3 col-xs-6">
			      <div class="form-group">
			        <label for="preco_venda">Preço Venda</label>
		        	<input type="text" class="form-control decimal" name="preco_venda" value="">
			      </div>
			    </div>
		    </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-dark addPrecoVenda">Adicionar</button>
          </div>
        </form>
      </div>
    </div>
</div>