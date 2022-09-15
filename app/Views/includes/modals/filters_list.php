<div class="modal fade" id="modalFiltroList" tabindex="-1" role="dialog" aria-labelledby="staticBackdrop" aria-hidden="true">
    <div class="modal-dialog modal-dialog-scrollable modal-lg" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="exampleModalLabel">Filtro</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <i aria-hidden="true" class="ki ki-close"></i>
                </button>
            </div>
            <div class="modal-body" style="height: 300px;">

              <div class="row">
                <div class="col-xl-12">
                  <div class="kt-section kt-section--first">
                    <div class="kt-section__body">
                      
                      <div class="row">
                        <div class="form-group validated col-sm-12 col-lg-12">
                          <label class="col-form-label">Buscar</label>
                          <div class="">
                            <input type="text" class="form-control" name="qtxt" value="">
                          </div>
                        </div>
                      </div>

                      <?= $this->renderSection('filters_content') ?>

                      <div class="row">

                        <div class="form-group col-sm-12 col-lg-6">
                          <label class="col-form-label">Data Inicial</label>
                          <div class="">
                            <div class="input-group">
                              <div class="input-group-prepend">
                                <span class="input-group-text"><i class="far fa-calendar-alt"></i></span>
                              </div>
                              <input type="text" id="data_inicial" name="data_inicial" class="form-control" data-inputmask-alias="datetime" data-inputmask-inputformat="dd/mm/yyyy" data-mask>
                            </div>
                          </div>
                        </div>

                        <div class="form-group col-sm-12 col-lg-6">
                          <label class="col-form-label">Data Final</label>
                          <div class="">
                            <div class="input-group">
                              <div class="input-group-prepend">
                                <span class="input-group-text"><i class="far fa-calendar-alt"></i></span>
                              </div>
                              <input type="text" id="data_final" name="data_final" class="form-control" data-inputmask-alias="datetime" data-inputmask-inputformat="dd/mm/yyyy" data-mask>
                            </div>
                          </div>
                        </div>                    

                      </div>
                      
                    </div>

                  </div>
                </div>
              </div>
            </div>
            <div class="modal-footer">
                <button type="button" id="btnLimparBusca" class="btn btn-light-primary font-weight-bold" data-dismiss="modal">Limpar</button>
                <button type="button" id="btnBuscar" class="btn btn-primary font-weight-bold" data-dismiss="modal">Buscar</button>
            </div>
        </div>
    </div>
</div>