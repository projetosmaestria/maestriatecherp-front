<div class="tab-pane fade" id="tab-legislacoes" role="tabpanel" aria-labelledby="tab-legislacoes-tab">
  	<br>
	  <div class="row">
	    <div class="col-sm-12">
	      <div class="form-group">
	        <label for="class_fiscal">Classificação Fiscal <span class="text-danger font-weight-bold">*</span></label>
	        <div class="input-group">
	          <input type="hidden" name="class_fiscal_id" value="">
	          <input type="search" class="form-control" id="class_fiscal" name="class_fiscal" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
	          <div class="input-group-append">
	              <button type="button" class="btn btn-default" id="btn-get-class_fiscal">
	                <i class="fa fa-search"></i>
	              </button>
	          </div>
	        </div>
	      </div>
	    </div>
    </div>
</div>