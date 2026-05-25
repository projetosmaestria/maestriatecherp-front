<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
  <div class="container-fluid">
    <div class="row mb-2">
      <div class="col-sm-6">
        <h1 class="m-0">Vínculo de Produtos ao Endereçamento</h1>
      </div>
      <div class="col-sm-6">
        <ol class="breadcrumb float-sm-right">
          <li class="breadcrumb-item"><a href="#">Home</a></li>
          <li class="breadcrumb-item">Endereçamento</li>
          <li class="breadcrumb-item active">Vínculo de Produtos</li>
        </ol>
      </div>
    </div>
  </div>
</div>

<div class="content">
  <div class="container-fluid">
    <div class="row">
      <div class="col-12">
        <div class="card">
          <div class="card-body">
            <div class="row">
              <div class="col-md-5">
                <div class="form-group">
                  <label for="enderecamento">Endereçamento <span class="text-danger font-weight-bold">*</span></label>
                  <input type="text" id="enderecamento_id" class="form-control d-none" name="enderecamento_id" value="" required>
                  <div class="input-group">
                    <span class="form-control span_input" id="enderecamento" style="cursor:pointer; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">Selecione um endereçamento...</span>
                    <div class="input-group-append">
                      <button type="button" id="enderecamento_btn" class="btn btn-default">
                        <i class="fa fa-search"></i>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
              <div class="col-md-7">
                <div class="form-group">
                  <label for="produto_busca">Buscar Produto</label>
                  <div class="input-group">
                    <input type="text" id="produto_busca" class="form-control" placeholder="Digite o código ou descrição...">
                    <div class="input-group-append">
                      <button type="button" id="btn_buscar_produto" class="btn btn-primary">
                        <i class="fa fa-search"></i> <span class="d-none d-sm-inline">Buscar</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <hr>

            <div class="row">
              <div class="col-12">
                <h5 class="mb-3">Produtos Vinculados</h5>
                
                <!-- Desktop Table -->
                <div class="d-none d-md-block">
                  <table id="table-vinculos" class="table table-bordered table-striped">
                    <thead>
                      <tr>
                        <th>Código</th>
                        <th>Descrição</th>
                        <!-- Colunas Qtd Mínima e Máxima são injetadas via JS (link_product.js) se exige_qtd_min_max = 'S' -->
                        <th style="width: 100px;">Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      <!-- Produtos e inputs de quantidade (via Swal.fire) serão adicionados aqui via JS -->
                    </tbody>
                  </table>
                </div>

                <!-- Mobile Cards -->
                <div class="d-md-none">
                  <div id="mobile-cards-vinculos" class="mobile-cards">
                    <!-- Cards serão adicionados aqui via JS -->
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div class="card-footer">
            <div class="d-none d-md-block">
              <button type="button" class="btn btn-primary btnSave">Salvar</button>
              <button type="button" class="btn btn-warning btnRequisicao ml-2">Fazer Requisição</button>
              <a href="javascript:window.history.go(-1);" class="btn btn-default ml-2">Voltar</a>
              <a href="/purchase/addressing/link_product_req" class="btn btn-info float-right">Listagem de Requisições</a>
            </div>
            <div class="d-md-none">
              <button type="button" class="btn btn-primary btn-block btnSave mb-2">Salvar</button>
              <button type="button" class="btn btn-warning btn-block btnRequisicao mb-2">Fazer Requisição</button>
              <a href="javascript:window.history.go(-1);" class="btn btn-default btn-block mb-2">Voltar</a>
              <a href="/purchase/addressing/link_product_req" class="btn btn-info btn-block">Listagem de Requisições</a>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</div>

<!-- Modal Endereçamento -->
<div class="modal fade" id="modal-enderecamento" tabindex="-1" role="dialog" aria-hidden="true">
  <div class="modal-dialog modal-xl" role="document">
    <div class="modal-content">
      <div class="modal-header">
        <h5 class="modal-title">Endereçamentos</h5>
        <button type="button" class="close" data-dismiss="modal" aria-label="Close">
          <span aria-hidden="true">&times;</span>
        </button>
      </div>
      <div class="modal-body">
        <div class="d-none d-md-block">
          <table id="datatable-enderecamento" class="table" style="cursor:pointer; width: 100%;">
            <thead>
              <tr>
                <th>Código</th>
                <th>Descrição</th>
                <th>Filial</th>
                <th>Área</th>
                <th>Setor</th>
              </tr>
            </thead>
            <tbody></tbody>
          </table>
        </div>
        <div class="d-md-none">
          <div id="mobile-cards-enderecamento" class="mobile-cards"></div>
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
      </div>
    </div>
  </div>
</div>

<!-- Modal Produtos -->
<div class="modal fade" id="modal-produto" tabindex="-1" role="dialog" aria-hidden="true">
  <div class="modal-dialog modal-xl" role="document">
    <div class="modal-content">
      <div class="modal-header">
        <h5 class="modal-title">Produtos</h5>
        <button type="button" class="close" data-dismiss="modal" aria-label="Close">
          <span aria-hidden="true">&times;</span>
        </button>
      </div>
      <div class="modal-body">
        <div class="d-none d-md-block">
          <table id="datatable-produto" class="table" style="cursor:pointer; width: 100%;">
            <thead>
              <tr>
                <th>Código</th>
                <th>Descrição</th>
              </tr>
            </thead>
            <tbody></tbody>
          </table>
        </div>
        <div class="d-md-none">
          <div id="mobile-cards-produto" class="mobile-cards"></div>
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
      </div>
    </div>
  </div>
</div>

<!-- Modal Requisição -->
<div class="modal fade" id="modal-requisicao-produtos" tabindex="-1" role="dialog" aria-hidden="true">
  <div class="modal-dialog modal-lg" role="document">
    <div class="modal-content">
      <div class="modal-header">
        <h5 class="modal-title">Fazer Requisição</h5>
        <button type="button" class="close" data-dismiss="modal" aria-label="Close">
          <span aria-hidden="true">&times;</span>
        </button>
      </div>
      <div class="modal-body">
        <p class="text-muted">Selecione um ou mais produtos para requisitar:</p>
        <div class="form-group">
          <div class="input-group">
            <div class="input-group-prepend">
              <span class="input-group-text"><i class="fa fa-search"></i></span>
            </div>
            <input type="text" id="req-produto-search" class="form-control" placeholder="Buscar por código ou nome...">
          </div>
        </div>
        <div class="list-group" id="req-produto-list" style="max-height: 300px; overflow-y: auto;">
            <!-- Itens injetados via JS -->
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-default" data-dismiss="modal">Cancelar</button>
        <button type="button" class="btn btn-primary" id="btn-confirmar-requisicao">Requisitar</button>
      </div>
    </div>
  </div>
</div>

<?= $this->endSection() ?>
