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
            <?php
            $podeConsultar = has_permission('063.01');
            $podeCriar = has_permission('063.02');
            ?>
            <div class="col-lg-4 col-md-6 mb-4">
              <a href="javascript:void(0);" class="card-link" onclick="return verificarAcessoDashboard(event, 'consultar', '<?= base_url("purchase/assembly_batch") ?>', <?= $podeConsultar ? 'true' : 'false' ?>);">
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
              <a href="javascript:void(0);" class="card-link" onclick="return verificarAcessoDashboard(event, 'novo', '<?= base_url("purchase/assembly_batch/create") ?>', <?= $podeCriar ? 'true' : 'false' ?>);">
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

<script>
function verificarAcessoDashboard(event, acao, url, temPermissaoFront) {
    if (event) {
        if (event.preventDefault) event.preventDefault();
        if (event.stopPropagation) event.stopPropagation();
    }

    var mensagens = {
        'consultar': 'Você não tem permissão para consultar lotes de montagem.<br><br><b>Solicite a um supervisor a liberação no caminho:</b><br><small>Módulo Parâmetros e Configurações &gt; Colaboradores &gt; Busque o Vendedor &gt; Coluna de Ações &gt; Permissões de Acesso &gt; Aba Compras &gt; Lotes de produção &gt; Marcar Consultar (063.01)</small>',
        'novo': 'Você não tem permissão para criar lote de montagem.<br><br><b>Solicite a um supervisor a liberação no caminho:</b><br><small>Módulo Parâmetros e Configurações &gt; Colaboradores &gt; Busque o Vendedor &gt; Coluna de Ações &gt; Permissões de Acesso &gt; Aba Compras &gt; Lotes de produção &gt; Marcar Novo (063.02)</small>'
    };

    if (!temPermissaoFront) {
        Swal.fire({
            icon: 'error',
            title: 'Acesso Negado',
            html: mensagens[acao] || 'Você não tem permissão para acessar esta funcionalidade.',
            confirmButtonColor: '#758da6',
            confirmButtonText: 'Entendi'
        });
        return false;
    }

    Swal.fire({
        title: 'Verificando...',
        text: 'Aguarde enquanto verificamos sua permissão.',
        allowOutsideClick: false,
        didOpen: () => {
            Swal.showLoading();
        }
    });

    var apiUrlRequest = (typeof api_url !== 'undefined') ? api_url : 'http://localhost:3010';
    var headersRequest = (typeof headers !== 'undefined') ? headers : { 'Content-Type': 'application/json' };

    fetch(apiUrlRequest + '/lote_montagem/permissao/' + acao, {
        method: 'GET',
        headers: headersRequest
    })
    .then(async (response) => {
        if (!response.ok) {
            const data = await response.json().catch(() => ({}));
            throw new Error(data.message || mensagens[acao] || 'Você não tem permissão para acessar esta funcionalidade.');
        }
        return response.json();
    })
    .then(() => {
        Swal.close();
        window.location.href = url;
    })
    .catch((error) => {
        Swal.fire({
            icon: 'error',
            title: 'Acesso Negado',
            html: error.message,
            confirmButtonColor: '#758da6',
            confirmButtonText: 'Entendi'
        });
    });

    return false;
}
</script>
<?= $this->endSection() ?>