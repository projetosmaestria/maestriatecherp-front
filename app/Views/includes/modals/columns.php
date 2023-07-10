<div class="modal fade" id="modalColumns" tabindex="-1" role="dialog" aria-labelledby="staticBackdrop" aria-hidden="true">
    <div class="modal-dialog modal-dialog-scrollable modal-lg" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="exampleModalLabel">Colunas</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <i aria-hidden="true" class="ki ki-close"></i>
                </button>
            </div>
            <div class="modal-body">

              <div class="row">
                <div class="col-xl-12">
                  <div class="kt-section kt-section--first">
                    <div class="kt-section__body">
                      
                      <?= $this->renderSection('columns_content') ?>

                    </div>
                  </div>
                </div>
              </div>
              <div class="modal-footer">
                  <button type="button" class="btn btn-primary font-weight-bold" data-dismiss="modal">Fechar</button>
              </div>
            </div>
        </div>
    </div>
</div>