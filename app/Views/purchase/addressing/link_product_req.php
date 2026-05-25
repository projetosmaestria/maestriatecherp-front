<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
  <div class="container-fluid">
    <div class="row mb-2">
      <div class="col-sm-6">
        <h1 class="m-0">Listagem de Requisições</h1>
      </div>
      <div class="col-sm-6">
        <ol class="breadcrumb float-sm-right">
          <li class="breadcrumb-item"><a href="#">Home</a></li>
          <li class="breadcrumb-item">Endereçamento</li>
          <li class="breadcrumb-item active">Requisições</li>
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
          <div class="card-header">
            <h3 class="card-title">Requisições Solicitadas</h3>
            <div class="card-tools">
              <a href="/purchase/addressing/link_product" class="btn btn-primary btn-sm">Vincular/Requisitar Produtos</a>
            </div>
          </div>
          <div class="card-body">
            <div class="row mb-3">
              <div class="col-md-3">
                <label for="filtro_situacao">Situação</label>
                <select id="filtro_situacao" class="form-control">
                  <option value="P" selected>Pendente</option>
                  <option value="F">Finalizada</option>
                  <option value="ALL">Todas</option>
                </select>
              </div>
            </div>
            <div class="d-none d-md-block">
              <table id="table-requisicoes" class="table table-bordered table-striped w-100">
                <thead>
                  <tr>
                    <th>Código Prod</th>
                    <th>Nome Prod</th>
                    <th>Endereçamento Req</th>
                    <th>Situação</th>
                    <th>Data Req</th>
                    <th style="width: 100px;">Ações</th>
                  </tr>
                </thead>
                <tbody>
                </tbody>
              </table>
            </div>
            <div class="d-md-none">
              <div id="mobile-cards-requisicoes" class="mobile-cards"></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</div>

<?= $this->endSection() ?>
