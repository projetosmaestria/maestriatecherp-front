<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
	<!-- Content Header (Page header) -->
    <div class="content-header">
      <div class="container-fluid">
        <div class="row mb-2">
          <div class="col-sm-6">
            <h1 class="m-0">Dashboard</h1>
          </div><!-- /.col -->
          <div class="col-sm-6">
            <ol class="breadcrumb float-sm-right">
              <li class="breadcrumb-item"><a href="#">Home</a></li>
              <li class="breadcrumb-item active">Dashboard</li>
            </ol>
          </div><!-- /.col -->
        </div><!-- /.row -->
      </div><!-- /.container-fluid -->
    </div>
    <!-- /.content-header -->

    <!-- Main content -->
    <div class="content">
      <div class="container-fluid">
        <div class="row">
          <div class="col-md-3 col-sm-6 col-12">
            <div class="info-box">
              <div class="overlay overlay-dados">
                <i class="fas fa-3x fa-sync fa-spin"></i>
              </div>
              <span class="info-box-icon bg-success"><i class="fas fa-cart-plus"></i></span>

              <div class="info-box-content box-vendas-aberto">
                <span class="info-box-text">Vendas em Aberto <small>(-)</small></span>
                <span class="info-box-number">R$ -</span>
              </div>
              <!-- /.info-box-content -->
            </div>
            <!-- /.info-box -->
          </div>
          <!-- /.col -->
          <div class="col-md-3 col-sm-6 col-12">
            <div class="info-box">
              <div class="overlay overlay-dados">
                <i class="fas fa-3x fa-sync fa-spin"></i>
              </div>
              <span class="info-box-icon bg-danger"><i class="fas fa-cart-arrow-down"></i></span>

              <div class="info-box-content box-compras-aberto">
                <span class="info-box-text">Compras em Aberto <small>(-)</small></span>
                <span class="info-box-number">R$ -</span>
              </div>
              <!-- /.info-box-content -->
            </div>
            <!-- /.info-box -->
          </div>
          <!-- /.col -->
          <div class="col-md-3 col-sm-6 col-12">
            <div class="info-box">
              <div class="overlay overlay-dados">
                <i class="fas fa-3x fa-sync fa-spin"></i>
              </div>
              <span class="info-box-icon bg-info"><i class="fas fa-chart-line"></i></span>

              <div class="info-box-content box-vendas-mes-atual">
                <span class="info-box-text">Vendas Mês Atual <small>(-)</small></span>
                <span class="info-box-number">R$ -</span>
              </div>
              <!-- /.info-box-content -->
            </div>
            <!-- /.info-box -->
          </div>
          <!-- /.col -->
          <div class="col-md-3 col-sm-6 col-12">
            <div class="info-box">
              <div class="overlay overlay-dados">
                <i class="fas fa-3x fa-sync fa-spin"></i>
              </div>
              <span class="info-box-icon bg-warning"><i class="fas fa-chart-bar"></i></span>

              <div class="info-box-content box-vendas-mes-anterior">
                <span class="info-box-text">Vendas Mês Anterior <small>(-)</small></span>
                <span class="info-box-number">R$ -</span>
              </div>
              <!-- /.info-box-content -->
            </div>
            <!-- /.info-box -->
          </div>
          <!-- /.col -->
        </div>

        <div class="row">
          <div class="col-lg-12">
            <div class="form-group">
              <label>Período:</label>
              <div class="input-group">
                <div class="input-group-prepend">
                  <span class="input-group-text">
                    <i class="far fa-calendar-alt"></i>
                  </span>
                </div>
                <input type="text" class="form-control float-right" id="periodo">
              </div>
            </div>
          </div>
        </div>
        <div class="row">
          <div class="col-lg-12">
            <div class="card">
              <div class="overlay overlay-vendas">
                <i class="fas fa-3x fa-sync fa-spin"></i>
              </div>
              <div class="card-header border-0">
                <div class="d-flex justify-content-between">
                  <h3 class="card-title">Vendas</h3>
                </div>
              </div>
              <div class="card-body">
                <div class="d-flex">
                  <p class="d-flex flex-column">
                    <span class="text-bold text-lg total_qtd">-</span>
                    <span class="text-muted">de vendas no período</span>
                  </p>
                  <p class="ml-auto d-flex flex-column text-right">
                    <span class="text-bold text-lg text-success total_valor">R$ -</span>
                    <span class="text-muted">de vendas no período</span>
                  </p>
                </div>
                <!-- /.d-flex -->

                <div class="position-relative mb-4">
                  <canvas id="sales-chart" height="200"></canvas>
                </div>

              </div>
            </div>
            <!-- /.card -->
          </div>
        </div>
        
        <div class="row">
          <div class="col-md-3 col-sm-6 col-12">
            <div class="info-box">
              <div class="overlay overlay-dados2">
                <i class="fas fa-3x fa-sync fa-spin"></i>
              </div>
              <span class="info-box-icon bg-gray-dark"><i class="fas fa-clipboard"></i></span>

              <div class="info-box-content box-rascunho">
                <span class="info-box-text">Produtos em Rascunho </span>
                <span class="info-box-number"> -</span>
              </div>
              <!-- /.info-box-content -->
            </div>
            <!-- /.info-box -->
          </div>
          <!-- /.col -->
          <div class="col-md-3 col-sm-6 col-12">
            <div class="info-box">
              <div class="overlay overlay-dados2">
                <i class="fas fa-3x fa-sync fa-spin"></i>
              </div>
              <span class="info-box-icon bg-danger"><i class="fas fa-times-circle"></i></span>

              <div class="info-box-content box-reprovados">
                <span class="info-box-text">Produtos Reprovados </span>
                <span class="info-box-number"> -</span>
              </div>
              <!-- /.info-box-content -->
            </div>
            <!-- /.info-box -->
          </div>
          <!-- /.col -->
          <div class="col-md-3 col-sm-6 col-12">
            <div class="info-box">
              <div class="overlay overlay-dados2">
                <i class="fas fa-3x fa-sync fa-spin"></i>
              </div>
              <span class="info-box-icon bg-success"><i class="fab fa-creative-commons-nc"></i></span>

              <div class="info-box-content box-sem-preco">
                <span class="info-box-text">Produtos sem Preço </span>
                <span class="info-box-number"> -</span>
              </div>
              <!-- /.info-box-content -->
            </div>
            <!-- /.info-box -->
          </div>
          <!-- /.col -->
          <div class="col-md-3 col-sm-6 col-12">
            <div class="info-box">
              <div class="overlay overlay-dados2">
                <i class="fas fa-3x fa-sync fa-spin"></i>
              </div>
              <span class="info-box-icon bg-orange"><i class="fas fa-store-slash"></i></span>

              <div class="info-box-content box-sem estoque">
                <span class="info-box-text">Produtos sem Estoque </span>
                <span class="info-box-number"> -</span>
              </div>
              <!-- /.info-box-content -->
            </div>
            <!-- /.info-box -->
          </div>
          <!-- /.col -->
        </div>

        <div class="row">
          <div class="col-lg-12">
            <div class="card">
              <div class="card-header border-0">
                <h3 class="card-title">Produtos com situação alterada</h3>
              </div>
              <div class="card-body">
                <table class="table table-striped" id="">
                  <thead>
                    <tr>
                      <th>Produto</th>
                      <th>Situação</th>
                      <th>Data</th>
                      <th>Obs</th>
                    </tr>
                  </thead>
                  <tbody>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
        <!-- /.row -->
      </div>
      <!-- /.container-fluid -->
    </div>
    <!-- /.content -->
<?= $this->endSection() ?>