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

  /* Cores com gradientes sofisticados */
  .bg-success {
    background: linear-gradient(135deg, #28a745 0%, #1e7e34 100%);
  }

  .bg-info {
    background: linear-gradient(135deg, #17a2b8 0%, #117a8b 100%);
  }

  .bg-primary {
    background: linear-gradient(135deg, #516480 0%, #375265 100%);
  }

  .bg-purple {
    background: linear-gradient(135deg, #6f42c1 0%, #4e2e87 100%);
  }

  /* Ícones */
  .elegant-card .fa-chevron-right {
    transition: transform 0.3s ease;
  }

  .elegant-card:hover .fa-chevron-right {
    transform: translateX(3px);
  }

  @media (min-width: 992px) {
    .col-lg-2-4 {
      flex: 0 0 20%;
      max-width: 20%;
    }
  }
</style>

<!-- Content Header (Page header) -->
<div class="content-header">
  <div class="container-fluid">
    <div class="row mb-2">
      <div class="col-sm-6">
        <h1 class="m-0">Tela Inicial</h1>
      </div><!-- /.col -->
      <div class="col-sm-6">
        <ol class="breadcrumb float-sm-right">
          <li class="breadcrumb-item"><a href="<?= base_url('modulos') ?>">Módulos</a></li>
          <li class="breadcrumb-item active">Tela Inicial</li>
        </ol>
      </div><!-- /.col -->
    </div><!-- /.row -->
  </div><!-- /.container-fluid -->
</div>
<!-- /.content-header -->

<!-- Main content -->
<div class="content">
  <div class="container-fluid">
    <input type="hidden" class="pagenum" value="1" />
    <input type="hidden" class="total-page" value="' . $pages . '" />
    <?php //if (session()->get('user_data')['tipo'] == "V"): ?>
      <div class="row justify-content-center">
        <div class="col-lg-12">
          <div class="row">
            <div class="col-lg-2-4 col-md-6 mb-4">
              <a href="<?= base_url("sales/budget") ?>" class="card-link">
                <div class="elegant-card bg-success">
                  <div class="card-content">
                    <div class="inner">
                      <h5><i class="fas fa-file-invoice-dollar mr-2"></i>Novo Orçamento</h5>
                      <p class="description">Registrar novo orçamento</p>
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
            <div class="col-lg-2-4 col-md-6 mb-4">
              <a href="<?= base_url("sales/dashboard_sellers") ?>" class="card-link" <?= bloqueio_permissao('721.01') ?>>
                <div class="elegant-card bg-purple">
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

            <div class="col-lg-2-4 col-md-6 mb-4">
              <a href="<?= base_url("general/sales/work_order") ?>" class="card-link">
                <div class="elegant-card bg-info">
                  <div class="card-content">
                    <div class="inner">
                      <h5><i class="fas fa-clipboard-list mr-2"></i>Nova Ordem de Serviço</h5>
                      <p class="description">Registrar nova ordem de serviço</p>
                    </div>
                    <div class="card-footer">
                      Acessar <i class="fas fa-chevron-right ml-1"></i>
                    </div>
                  </div>
                  <div class="hover-effect"></div>
                </div>
              </a>
            </div>

            <div class="col-lg-2-4 col-md-6 mb-4">
              <a href="<?= base_url("financial/billings/entry_note") ?>" class="card-link" <?= bloqueio_permissao('032.01') ?>>
                <div class="elegant-card bg-primary">
                  <div class="card-content">
                    <div class="inner">
                      <h5><i class="fas fa-file-import mr-2"></i>Nova Nota de Entrada</h5>
                      <p class="description">Registrar nota fiscal de compra/entrada</p>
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
    <?php //endif ?>
  </div>
  <!-- /.container-fluid -->
</div>
<!-- /.content -->
<?= $this->endSection() ?>