<form id="desc-form" class="needs-validation" onSubmit="return false" novalidate>
  <div id="cat-desc-part" class="bs-stepper-pane content" role="tabpanel" aria-labelledby="cat-desc-part-trigger">
    <?php if(!isset($venda)): ?>
    <div class="row">
      <div class="col-sm-6">
        <div class="form-group has-error">
            <label for="cliente">
              Cliente <span class="text-danger font-weight-bold">*</span>
            </label>
            <div class="input-group">
              <input type="hidden" name="cliente_id" value="<?= (isset($venda)) ? $venda->cliente : '' ?>">
              <input type="search" class="form-control" id="cliente" name="cliente" placeholder="Busque um cliente" value="<?= (isset($venda)) ? $venda->cliente : '' ?>" required>
              <div class="input-group-append">
                  <button type="button" class="btn btn-default" onclick="getCliente()">
                      <i class="fa fa-search"></i>
                  </button>
                  <button type="button" class="btn btn-default" onclick="getEditCliente()">
                      <i class="fa fa-pen"></i>
                  </button>
              </div>
            </div>
            <div class="invalid-feedback">Por favor preencha o campo!</div>
        </div>
      </div>

      <div class="col-sm-2">
        <div class="form-group has-error">
          <label for="setEstoque">
              Setor de Estoque <span class="text-danger font-weight-bold">*</span>
            </label>
            <div class="input-group">
              <input type="hidden" name="setEstoque_id" value="<?= (isset($venda)) ? $venda->setEstoque : '' ?>">
              <input type="search" class="form-control" id="setEstoque" name="setEstoque" placeholder="Setor de Estoque" value="<?= (isset($venda)) ? $venda->setEstoque : '' ?>" required>
              <div class="input-group-append">
                  <button type="button" class="btn btn-default" onclick="getEstoque()">
                      <i class="fa fa-search"></i>
                  </button>
              </div>
            </div>
            <div class="invalid-feedback">Por favor preencha o campo!</div>
        </div>
      </div>

      <div class="col-sm-2">
        <div class="form-group has-error">
          <label for="referencia">Vendedor <span class="text-danger font-weight-bold">*</span> </label>
          <div class="input-group">
              <input type="hidden" name="vendedor_id" value="<?= (isset($venda)) ? $venda->vendedor : '' ?>">
              <input type="search" class="form-control" id="vendedor" name="vendedor" placeholder="Vendedor" value="<?= (isset($venda)) ? $venda->vendedor : '' ?>" required>
              <div class="input-group-append">
                  <button type="button" class="btn btn-default" onclick="getVendedor()">
                      <i class="fa fa-search"></i>
                  </button>
              </div>
            </div>
          <div class="invalid-feedback">Por favor preencha o campo!</div>
        </div>
      </div>

      <div class="col-sm-2">
        <div class="form-group has-error">
          <label for="referencia">Tabela de Preço <span class="text-danger font-weight-bold">*</span> <i class="fas fa-info-circle" data-toggle="tooltip" data-placement="right" title="Campo para controle do produto no Maestria ERP" rel="tooltip"></i></label>
          <div class="input-group">
              <input type="hidden" name="tabpreco" value="<?= (isset($venda)) ? $venda->tabpreco : '' ?>">
              <input type="search" class="form-control" id="tabpreco" name="" placeholder="Tabela de Preço" value="<?= (isset($produto)) ? $venda->class_fiscal : '' ?>" required>
              <div class="input-group-append">
                  <button type="button" class="btn btn-default" onclick="getTabPreco()">
                      <i class="fa fa-search"></i>
                  </button>
              </div>
            </div>
          <div class="invalid-feedback">Por favor preencha o campo!</div>
        </div>
      </div>

    </div>
    
    <?php endif; ?>

   

    <div class="form-group"><hr></div>

    <div class="form-group">
      <label for="descricao">Observação sobre cliente <span class="text-danger font-weight-bold">*</span> <small>(Mínimo de 200 caracteres)</small></label>
      <textarea id="descricao" name="descricao" class="form-control" rows="4" placeholder="Observação sobre cliente" minlength="200" required><?= (isset($produto)) ? $produto->descricao_ecommerce : '' ?></textarea>
      <div class="invalid-feedback">Por favor preencha o campo!</div>
    </div>
    
    <button class="btn btn-primary btn-next-form" onclick="saveSale(1)"><i class="fas fa-arrow-alt-circle-right"></i> Próximo</button>
  </div>
</form>

<!-- Cliente -->
<div class="modal fade" id="modal-cliente" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
  <div class="modal-dialog modal-xl" role="document">
    <div class="modal-content">
      <div class="modal-header">
        <h5 class="modal-title">Clientes</h5>
        <button type="button" class="close" data-dismiss="modal" aria-label="Close">
          <span aria-hidden="true">&times;</span>
        </button>
      </div>
      <div class="modal-body">
        <table id="datatable-cliente" class="table" style="cursor:pointer">
          <thead>
            <tr>
              <th>Código</th>
              <th>Nome</th>
              <th>CPF/CNPJ</th>
              <th>RG</th>
            </tr>
          </thead>
          <tbody>
          </tbody>
        </table>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
      </div>
    </div>
  </div>
</div>

<!-- Endereço de cliente -->
<div class="modal fade" id="modal-editcliente" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
  <div class="modal-dialog modal-xl" role="document">
    <div class="modal-content">
      <div class="modal-header">
        <h5 class="modal-title">Editar Endereço do Cliente</h5>
        <button type="button" class="close" data-dismiss="modal" aria-label="Close">
          <span aria-hidden="true">&times;</span>
        </button>
      </div>
      <div class="modal-body">
        <table id="" class="table" style="cursor:pointer">
          <thead>
            <tr>
              <th>C.E.P</th>
              <th>Logadouro</th>
              <th>Número</th>
              <th>Complemento</th>
              <th>Bairro</th>
              <th>Localidade</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>
          </tbody>
        </table>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
      </div>
    </div>
  </div>
</div>

<!-- Setor de estoque -->
<div class="modal fade" id="modal-setEstoque" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <input type="hidden" name="sales_id" id="sale_id" value="">
    <div class="modal-dialog modal-xl" role="document">
      <div class="modal-content">
        <div class="overlay d-none">
            <i class="fas fa-3x fa-sync fa-spin"></i>
        </div>
        <div class="modal-header">
          <h5 class="modal-title"></h5>
          <button type="button" class="close" data-bs-dismiss="modal" aria-label="Close">
            <span aria-hidden="true">&times;</span>
          </button>
        </div>
        <div class="modal-body">
          <table id="datatable-dt_setEstoque" class="table">
            <thead>
              <tr>
                <th>Código</th>
                <th>Setor</th>
              </tr>
            </thead>
            <tbody>
            </tbody>
          </table>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-default" data-bs-dismiss="modal">Fechar</button>
        </div>
      </div>
    </div>
</div>

<div class="modal fade" id="modal-vendedor" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
  <div class="modal-dialog modal-xl" role="document">
    <div class="modal-content">
      <div class="modal-header">
        <h5 class="modal-title">Vendedor</h5>
        <button type="button" class="close" data-dismiss="modal" aria-label="Close">
          <span aria-hidden="true">&times;</span>
        </button>
      </div>
      <div class="modal-body">
        <table id="datatable-vendedor" class="table" style="cursor:pointer">
          <thead>
            <tr>
              <th>Cód.</th>
              <th>Filial</th>
              <th>Nome</th>
              <th>Estoque Atual</th>
              <th>Estoque Real Vendas</th>
              <th>Ativo</th>
              <th>Data de Cadastro</th>
            </tr>
          </thead>
          <tbody>
          </tbody>
        </table>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
      </div>
    </div>
  </div>
</div>

<div class="modal fade" id="modal-tabpreco" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
  <div class="modal-dialog modal-xl" role="document">
    <div class="modal-content">
      <div class="modal-header">
        <h5 class="modal-title">Tabela de Preço</h5>
        <button type="button" class="close" data-dismiss="modal" aria-label="Close">
          <span aria-hidden="true">&times;</span>
        </button>
      </div>
      <div class="modal-body">
        <table id="datatable-tabpreco" class="table" style="cursor:pointer">
          <thead>
            <tr>
              <th>Cód.</th>
              <th>Descrição</th>
            </tr>
          </thead>
          <tbody>
          </tbody>
        </table>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
      </div>
    </div>
  </div>
</div>