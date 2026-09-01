<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
  /* Estilos Premium */
  .elegant-card {
    border-radius: 12px;
    box-shadow: 0 6px 15px rgba(0, 0, 0, 0.08);
    transition: all 0.4s cubic-bezier(0.23, 1, 0.32, 1);
    overflow: hidden;
    position: relative;
    border: none;
    height: 180px;
    display: flex;
    flex-direction: column;
  }

  .elegant-card:hover {
    transform: translateY(-8px);
    box-shadow: 0 12px 25px rgba(0, 0, 0, 0.15);
  }

  .card-content {
    padding: 25px;
    position: relative;
    z-index: 2;
    flex-grow: 1;
    display: flex;
    flex-direction: column;
  }

  .inner {
    flex-grow: 1;
  }

  .elegant-card h5 {
    font-size: 1.25rem;
    font-weight: 600;
    margin-bottom: 15px;
    color: white;
    display: flex;
    align-items: center;
  }

  .elegant-card .description {
    color: rgba(255, 255, 255, 0.8);
    font-size: 0.9rem;
    margin-bottom: 0;
  }

  .spacer {
    flex-grow: 1;
  }

  .card-footer {
    padding: 12px 0 0;
    color: white;
    font-weight: 500;
    border-top: 1px solid rgba(255, 255, 255, 0.15);
    display: flex;
    align-items: center;
    transition: all 0.3s ease;
  }

  .elegant-card:hover .card-footer {
    transform: translateX(5px);
  }

  .hover-effect {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: linear-gradient(135deg, rgba(255, 255, 255, 0.15) 0%, rgba(255, 255, 255, 0) 60%);
    opacity: 0;
    transition: opacity 0.4s ease;
  }

  .elegant-card:hover .hover-effect {
    opacity: 1;
  }

  .card-link {
    text-decoration: none;
    display: block;
    height: 100%;
  }

  /* Cores com gradientes */
  .bg-list {
    background: linear-gradient(135deg, #516480 0%, #3a4a6b 100%);
  }

  .bg-create {
    background: linear-gradient(135deg, #28a745 0%, #1e7e34 100%);
  }
  
  .bg-info-custom {
    background: linear-gradient(135deg, #17a2b8 0%, #117a8b 100%);
  }

  /* Ícones */
  .elegant-card .fa-chevron-right {
    transition: transform 0.3s ease;
  }

  .elegant-card:hover .fa-chevron-right {
    transform: translateX(3px);
  }
</style>

<!-- Content Header (Page header) -->
<div class="content-header">
  <div class="container-fluid">
    <div class="row mb-2">
      <div class="col-sm-6">
        <h1 class="m-0">Financeiro</h1>
      </div><!-- /.col -->
      <div class="col-sm-6">
        <ol class="breadcrumb float-sm-right">
          <li class="breadcrumb-item"><a href="#">Home</a></li>
          <li class="breadcrumb-item active">Financeiro</li>
        </ol>
      </div><!-- /.col -->
    </div><!-- /.row -->
  </div><!-- /.container-fluid -->
</div>
<!-- /.content-header -->

<!-- Main content -->
<div class="content">
  <div class="container-fluid">
      <div class="row justify-content-center">
        <div class="col-lg-12">
          <div class="row">
            
            <!-- Dashboard Financeiro -->
            <div class="col-lg-4 col-md-6 mb-4">
              <a href="<?= base_url("financial/dashboard_financial") ?>" class="card-link check-dashboard-perm" data-perm="financeiro">
                <div class="elegant-card bg-info-custom">
                  <div class="card-content">
                    <div class="inner">
                      <h5><i class="fas fa-chart-line mr-2"></i>Dashboard Financeiro</h5>
                      <p class="description">Acesse o painel completo financeiro</p>
                    </div>
                    <div class="card-footer">
                      Acessar <i class="fas fa-chevron-right ml-1"></i>
                    </div>
                  </div>
                  <div class="hover-effect"></div>
                </div>
              </a>
            </div>

            <!-- Dashboard Vendedores -->
            <div class="col-lg-4 col-md-6 mb-4">
              <a href="<?= base_url("financial/dashboard_sellers") ?>" class="card-link check-dashboard-perm" data-perm="vendedores">
                <div class="elegant-card bg-list">
                  <div class="card-content">
                    <div class="inner">
                      <h5><i class="fas fa-users mr-2"></i>Dashboard Vendedores</h5>
                      <p class="description">Visão geral do desempenho de vendas</p>
                    </div>
                    <div class="card-footer">
                      Acessar <i class="fas fa-chevron-right ml-1"></i>
                    </div>
                  </div>
                  <div class="hover-effect"></div>
                </div>
              </a>
            </div>

            <!-- Dashboard Competência -->
            <div class="col-lg-4 col-md-6 mb-4">
              <a href="<?= base_url("financial/dashboard_competence") ?>" class="card-link check-dashboard-perm" data-perm="competencia">
                <div class="elegant-card" style="background: linear-gradient(135deg, #6f42c1 0%, #4e2e87 100%);">
                  <div class="card-content">
                    <div class="inner">
                      <h5><i class="fas fa-balance-scale mr-2"></i>Dashboard Competência</h5>
                      <p class="description">Painel financeiro por competência</p>
                    </div>
                    <div class="card-footer">
                      Acessar <i class="fas fa-chevron-right ml-1"></i>
                    </div>
                  </div>
                  <div class="hover-effect"></div>
                </div>
              </a>
            </div>
            
            <!-- Competências Anuais -->
            <div class="col-lg-4 col-md-6 mb-4">
              <a href="<?= base_url("financial/annual_competent") ?>" class="card-link check-dashboard-perm" data-perm="competencia_anual">
                <div class="elegant-card" style="background: linear-gradient(135deg, #8862cf 0%, #684a9e 100%);">
                  <div class="card-content">
                    <div class="inner">
                      <h5><i class="fas fa-clipboard-check mr-2"></i>Competências Anuais</h5>
                      <p class="description">Visão anual por competência</p>
                    </div>
                    <div class="card-footer">
                      Acessar <i class="fas fa-chevron-right ml-1"></i>
                    </div>
                  </div>
                  <div class="hover-effect"></div>
                </div>
              </a>
            </div>

            <!-- Dashboard Caixa -->
            <div class="col-lg-4 col-md-6 mb-4">
              <a href="<?= base_url("financial/dashboard_cashier") ?>" class="card-link check-dashboard-perm" data-perm="caixa">
                <div class="elegant-card bg-create">
                  <div class="card-content">
                    <div class="inner">
                      <h5><i class="fas fa-chart-bar mr-2"></i>Dashboard Caixa</h5>
                      <p class="description">Painel de fluxo de caixa (mês a mês)</p>
                    </div>
                    <div class="card-footer">
                      Acessar <i class="fas fa-chevron-right ml-1"></i>
                    </div>
                  </div>
                  <div class="hover-effect"></div>
                </div>
              </a>
            </div>
            
            <!-- Caixas Anuais -->
            <div class="col-lg-4 col-md-6 mb-4">
              <a href="<?= base_url("financial/annual_cashier") ?>" class="card-link check-dashboard-perm" data-perm="caixa_anual">
                <div class="elegant-card" style="background: linear-gradient(135deg, #34ce57 0%, #23943d 100%);">
                  <div class="card-content">
                    <div class="inner">
                      <h5><i class="fas fa-cash-register mr-2"></i>Caixas Anuais</h5>
                      <p class="description">Visão anual do fluxo de caixa</p>
                    </div>
                    <div class="card-footer">
                      Acessar <i class="fas fa-chevron-right ml-1"></i>
                    </div>
                  </div>
                  <div class="hover-effect"></div>
                </div>
              </a>
            </div>

          </div>
        </div>
      </div>
  </div>
  <!-- /.container-fluid -->
</div>
<!-- /.content -->
<?= $this->endSection() ?>
