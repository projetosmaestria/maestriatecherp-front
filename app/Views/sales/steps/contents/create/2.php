<form id="carac-form" class="needs-validation" onSubmit="return false" novalidate enctype="multipart/form-data">
  <div id="carac-part" class="bs-stepper-pane content" role="tabpanel" aria-labelledby="carac-part-trigger">
    <div class="row">
      <div class="col-12">
          <div class="card">
            <div class="overlay d-none">
                <i class="fas fa-3x fa-sync fa-spin"></i>
            </div>
            <!-- /.card-header -->
            <div class="card-body">
              <div class="row">
                <div class="col-sm-3">
                  <div class="form-group has-error">
                      <label for="produto">
                        Produto <span class="text-danger font-weight-bold">*</span>
                      </label>
                      <div class="input-group">
                        <input type="hidden" name="produto_id" value="<?= (isset($venda)) ? $venda->produto : '' ?>">
                        <input type="search" class="form-control" id="produto" name="produto" placeholder="Busque um Produto" value="<?= (isset($venda)) ? $venda->produto : '' ?>" required>
                        <div class="input-group-append">
                            <button type="button" class="btn btn-default" onclick="getProdutos()">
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
                    <label for="setEstoque">Quantidade</label>
                      <div class="input-group">
                        <input type="hidden" name="setEstoque_id" value="<?= (isset($venda)) ? $venda->setEstoque : '' ?>">
                        <input type="search" class="form-control" id="setEstoque" name="setEstoque" placeholder="0.00" value="<?= (isset($venda)) ? $venda->setEstoque : '' ?>" required>
                      </div>
                      <div class="invalid-feedback">Por favor preencha o campo!</div>
                  </div>
                </div>

                <div class="col-sm-2">
                  <div class="form-group has-error">
                    <label for="referencia">Valor Unitário</label>
                    <div class="input-group">
                        <input type="hidden" name="vendedor_id" value="<?= (isset($venda)) ? $venda->vendedor : '' ?>">
                        <input type="search" class="form-control" id="vendedor" name="vendedor" placeholder="0.00" value="<?= (isset($venda)) ? $venda->vendedor : '' ?>" required>
                      </div>
                    <div class="invalid-feedback">Por favor preencha o campo!</div>
                  </div>
                </div>

                <div class="col-sm-2">
                  <div class="form-group has-error">
                    <label for="referencia">SubTotal</label>
                    <div class="input-group">
                        <input type="hidden" name="tabpreco" value="<?= (isset($venda)) ? $venda->tabpreco : '' ?>">
                        <input type="search" class="form-control" id="tabpreco" name="" placeholder="0.00" value="<?= (isset($produto)) ? $venda->class_fiscal : '' ?>" required>
                        
                      </div>
                    <div class="invalid-feedback">Por favor preencha o campo!</div>
                  </div>
                </div>

                <div class="col-sm-1">
                  <div class="form-group has-error">
                    <label for="referencia">% de Desc.</label>
                    <div class="input-group">
                        <input type="hidden" name="tabpreco" value="<?= (isset($venda)) ? $venda->tabpreco : '' ?>">
                        <input type="search" class="form-control" id="tabpreco" name="" placeholder="0%" value="<?= (isset($produto)) ? $venda->class_fiscal : '' ?>" required>
                        
                      </div>
                    <div class="invalid-feedback">Por favor preencha o campo!</div>
                  </div>
                </div>

                <div class="col-sm-2">
                  <div class="form-group has-error">
                    <label for="referencia">Vlr. Desconto</label>
                    <div class="input-group">
                        <input type="hidden" name="tabpreco" value="<?= (isset($venda)) ? $venda->tabpreco : '' ?>">
                        <input type="search" class="form-control" id="tabpreco" name="" placeholder="0.00" value="<?= (isset($produto)) ? $venda->class_fiscal : '' ?>" required>
                      </div>
                    <div class="invalid-feedback">Por favor preencha o campo!</div>
                  </div>
                </div>

                <div class="col-sm-3"></div>

                <div class="col-sm-2">
                  <div class="form-group has-error">
                    <label for="referencia">Total</label>
                    <div class="input-group">
                        <input type="hidden" name="tabpreco" value="<?= (isset($venda)) ? $venda->tabpreco : '' ?>">
                        <input type="search" class="form-control" id="tabpreco" name="" placeholder="0.00" value="<?= (isset($produto)) ? $venda->class_fiscal : '' ?>" required>
                      </div>
                    <div class="invalid-feedback">Por favor preencha o campo!</div>
                  </div>
                </div>
                <div class="col-sm-2">
                  <div class="form-group has-error">
                    <label for="referencia">Total de Produtos</label>
                    <div class="input-group">
                        <input type="hidden" name="tabpreco" value="<?= (isset($venda)) ? $venda->tabpreco : '' ?>">
                        <input type="search" class="form-control" id="tabpreco" name="" placeholder="T0.00" value="<?= (isset($produto)) ? $venda->class_fiscal : '' ?>" required>
                      </div>
                    <div class="invalid-feedback">Por favor preencha o campo!</div>
                  </div>
                </div>
                <div class="col-sm-1">
                  <div class="form-group has-error">
                    <label for="referencia">Descontos</label>
                    <div class="input-group">
                        <input type="hidden" name="tabpreco" value="<?= (isset($venda)) ? $venda->tabpreco : '' ?>">
                        <input type="search" class="form-control" id="tabpreco" name="" placeholder="0.00" value="<?= (isset($produto)) ? $venda->class_fiscal : '' ?>" required>
                      </div>
                    <div class="invalid-feedback">Por favor preencha o campo!</div>
                  </div>
                </div>
                <div class="col-sm-2">
                  <div class="form-group has-error">
                    <label for="referencia">Total do Orçam.</label>
                    <div class="input-group">
                        <input type="hidden" name="tabpreco" value="<?= (isset($venda)) ? $venda->tabpreco : '' ?>">
                        <input type="search" class="form-control" id="tabpreco" name="" placeholder="0.00" value="<?= (isset($produto)) ? $venda->class_fiscal : '' ?>" required>
                      </div>
                    <div class="invalid-feedback">Por favor preencha o campo!</div>
                  </div>
                </div>


              </div>

              <div class="row">
                <div class="col-sm-1">
                  <button type="submit" class="btn btn-dark">Adicionar</button>
                </div>
              </div>
                            
              <input type="hidden" name="id" id="id" value="<?= (@$venda) ? $venda->id : '' ?>">
              <table id="datatable-lista_produto" class="table table-striped">
                <thead>
                  <tr>
                    <th>Cód.</th>
                    <th>Referência</th>
                    <th>Descrição</th>
                    <th>Custo Base</th>
                    <th>Novo Custo</th>
                    <th>Variação</th>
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
    <button class="btn btn-primary btn-next-form" onclick="saveProduct(1)"><i class="fas fa-arrow-alt-circle-right"></i> Próximo</button>
  </div>
</form>

<div class="modal fade" id="modalAddProduct" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
      <div class="modal-content">
        <form id="form-add_product" name="form-add_product">
          <div class="modal-header">
            <h5 class="modal-title">Produtos</h5>
            <button type="button" class="close" data-dismiss="modal" aria-label="Close">
              <span aria-hidden="true">&times;</span>
            </button>
          </div>
          <div class="modal-body">
            <table id="datatable-add_product" class="table" style="cursor:pointer">
              <thead>
                <tr>
                  <th></th>
                  <th>Cód.</th>
                  <th>Referência</th>
                  <th>Descrição</th>
                  <th>Custo</th>
                </tr>
              </thead>
              <tbody>
              </tbody>
            </table>
          </div>
          <div class="modal-footer">
            <button type="submit" class="btn btn-dark">Adicionar</button>
          </div>
        </form>
      </div>
    </div>
  </div>

