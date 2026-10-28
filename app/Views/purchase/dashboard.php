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

  /* Cores com gradientes atualizadas para montagem/indústria */
  .bg-list {
    background: linear-gradient(135deg, #516480 0%, #3a4a6b 100%);
  }

  .bg-create {
    background: linear-gradient(135deg, #28a745 0%, #1e7e34 100%);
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
            <div class="col-lg-4 col-md-6 mb-4">
              <a href="<?= base_url("purchase/assembly_batch") ?>" class="card-link" <?= bloqueio_permissao('063.01') ?>>
                <div class="elegant-card bg-list">
                  <div class="card-content">
                    <div class="inner">
                      <h5><i class="fas fa-tasks mr-2"></i>Listar Lotes de Montagem</h5>
                      <p class="description">Visualize e gerencie todos os lotes de montagem</p>
                    </div>
                    <div class="card-footer">
                      Acessar <i class="fas fa-chevron-right ml-1"></i>
                    </div>
                  </div>
                  <div class="hover-effect"></div>
                </div>
              </a>
            </div>

            <div class="col-lg-4 col-md-6 mb-4">
              <a href="<?= base_url("purchase/assembly_batch/create") ?>" class="card-link" <?= bloqueio_permissao('063.02') ?>>
                <div class="elegant-card bg-create">
                  <div class="card-content">
                    <div class="inner">
                      <h5><i class="fas fa-cogs mr-2"></i>Novo Lote de Montagem</h5>
                      <p class="description">Crie um novo lote para processo de montagem</p>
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