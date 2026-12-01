<form id="servicos-form" class="needs-validation" onSubmit="return false" novalidate enctype="multipart/form-data">
  <div id="service-part" class="bs-stepper-pane content" role="tabpanel" aria-labelledby="carac-part-trigger">
    <div class="row">
      <div class="col-12">
          <div class="card">
            <div class="overlay d-none">
                <i class="fas fa-3x fa-sync fa-spin"></i>
            </div>
            <!-- /.card-header -->
            <div class="card-body">
              <div class="row">
                <div class="col-sm-4">
                  <div class="form-group has-error">
                      <label for="produto">
                        Serviço <span class="text-danger font-weight-bold">*</span>
                      </label>
                      <div class="input-group">
                        <input type="hidden" id="servico_id" value="">
                        <input type="hidden" id="servico_ref" value="">
                        <input type="hidden" id="servico_desc" value="">
                        <input type="search" class="form-control" id="servico" name="produto" placeholder="Busque um Serviço" value="<?= (isset($venda)) ? $venda->servico : '' ?>" required>
                        <div class="input-group-append">
                            <button type="button" class="btn btn-default" onclick="getServico()">
                                <i class="fa fa-search"></i>
                            </button>
                        </div>
                      </div>
                      <div class="invalid-feedback">Por favor preencha o campo!</div>
                  </div>
                </div>

                <div class="col-sm-12"></div>

                <div class="col-sm-2">
                  <div class="form-group has-error">
                    <label for="quantidade">Quantidade</label>
                      <div class="input-group">
                        <input type="number" class="form-control" id="quantidade" name="quantidade" placeholder="0.00" value="" required>
                      </div>
                      <div class="invalid-feedback">Por favor preencha o campo!</div>
                  </div>
                </div>

                <div class="col-sm-2">
                  <div class="form-group has-error">
                    <label for="vlrunit">Valor Unitário</label>
                    <div class="input-group">
                        <input type="number" class="form-control" id="vlrunit" name="vlrunit" placeholder="0.00" value="" required>
                      </div>
                    <div class="invalid-feedback">Por favor preencha o campo!</div>
                  </div>
                </div>

                <div class="col-sm-1">
                  <div class="form-group has-error">
                    <label for="percdesconto">% de Desc.</label>
                    <div class="input-group">
                        <input type="number" class="form-control" id="percdesconto" name="percdesconto" placeholder="0%" value="" required>
                        
                      </div>
                    <div class="invalid-feedback">Por favor preencha o campo!</div>
                  </div>
                </div>

                <div class="col-sm-2">
                  <div class="form-group has-error">
                    <label for="vlrdesconto">Vlr. Desconto</label>
                    <div class="input-group">
                        <input type="number" class="form-control" id="vlrdesconto" name="vlrdesconto" placeholder="0.00" value="" required>
                      </div>
                    <div class="invalid-feedback">Por favor preencha o campo!</div>
                  </div>
                </div>

                <div class="col-sm-2"></div>

                <div class="col-sm-2">
                  <div class="form-group has-error">
                    <label for="total">Total</label>
                    <div class="input-group">
                        <input type="number" class="form-control" id="total" name="total" placeholder="0.00" value="" required>
                      </div>
                    <div class="invalid-feedback">Por favor preencha o campo!</div>
                  </div>
                </div>

              </div>

              <div class="row">
                <div class="col-sm-1">
                  <button type="button" onclick="addTabServico()" class="btn btn-dark">Adicionar</button>
                </div>
              </div>
                            
              <input type="hidden" name="id" id="id" value="<?= (@$venda) ? $venda->id : '' ?>">
              <table id="datatable-lista_produto" class="table table-striped">
                <thead>
                  <tr>
                    <th>Cód.</th>
                    <th>Referência</th>
                    <th>Descrição</th>
                    <th>Quantidade</th>
                    <th>Valor Unitário</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  <?php 
                    if(!empty(session()->getFlashdata('data'))) :
                      foreach(session()->getFlashdata('data') as $row) :
                        echo '<tr>
                          <td>'.$row[0].'</td>
                          <td>'.$row[1].'</td>
                          <td>'.$row[2].'</td>
                          <td>'.$row[3].'</td>
                          <td>'.$row[4].'</td>
                          <td>'.round(((float)$row[4] - (float)$row[3]) / (float)$row[3] * 100, 2).'%</td>
                          <td></td>
                        </tr>';
                      endforeach;
                    endif; 
                  ?>
                </tbody>
              </table>
            </div>
            <!-- /.card-body -->
            <div class="card-footer">
            </div>
          </div>
          <!-- /.card -->
        </div>
    </div>
    <div class="row">
    </div>
    <button class="btn btn-primary" onclick="stepper.previous()"><i class="fas fa-arrow-alt-circle-left"></i> Voltar</button>
    <button class="btn btn-primary btn-next-form" onclick="saveSale(1)"><i class="fas fa-arrow-alt-circle-right"></i> Próximo</button>
  </div>
</form>

<div class="modal fade" id="modalAddServico" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
      <div class="modal-content">
        <form id="form-add_servico" name="form-add_servico">
          <div class="modal-header">
            <h5 class="modal-title">Servicos</h5>
            <button type="button" class="close" data-dismiss="modal" aria-label="Close">
              <span aria-hidden="true">&times;</span>
            </button>
          </div>
          <div class="modal-body">
            <table id="datatable-add_product" class="table" style="cursor:pointer">
              <thead>
                <tr>
                  <th>Cód.</th>
                  <th>Referência</th>
                  <th>Descrição</th>
                  <th>Vlr. Unitário</th>
                </tr>
              </thead>
              <tbody>
              </tbody>
            </table>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
          </div>
        </form>
      </div>
    </div>
  </div>

