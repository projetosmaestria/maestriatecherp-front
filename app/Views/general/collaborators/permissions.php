<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
  <div class="content-header">
    <div class="container-fluid">
      <div class="row mb-2">
        <div class="col-sm-6">
          <h1 class="m-0">Permissões de Acesso</h1>
        </div><!-- /.col -->
        <div class="col-sm-6">
          <ol class="breadcrumb float-sm-right">
            <li class="breadcrumb-item"><a href="#">Home</a></li>
            <li class="breadcrumb-item"><a href="<?= base_url('general/collaborators') ?>">Colaboradores</a></li>
            <li class="breadcrumb-item active">Permissões</li>
          </ol>
        </div><!-- /.col -->
      </div><!-- /.row -->
    </div><!-- /.container-fluid -->
  </div>
  <!-- /.content-header -->

  <!-- Estilos da árvore de permissões -->
  <style>
    .perm-tree { list-style: none; padding-left: 0; margin: 0; font-size: 15px; }
    .perm-tree .perm-tree { padding-left: 20px; }
    .perm-tree-item { border-bottom: 1px solid #f4f4f4; }
    .perm-tree-item:last-child { border-bottom: none; }
    .perm-tree-toggle {
      cursor: pointer;
      padding: 10px 12px;
      display: flex;
      align-items: center;
      transition: background-color 0.15s;
      user-select: none;
      font-size: 15px;
    }
    .perm-tree-toggle:hover { background-color: #f8f9fa; }
    .perm-tree-toggle.active { background-color: #e9ecef; font-weight: 600; }
    .perm-tree-toggle .perm-icon { margin-right: 8px; color: #6c757d; width: 20px; text-align: center; font-size: 15px; }
    .perm-tree-toggle .perm-label { flex: 1; }
    .perm-tree-toggle .perm-arrow {
      margin-left: 8px;
      transition: transform 0.2s;
      color: #adb5bd;
      width: 16px;
      text-align: center;
      font-size: 14px;
    }
    .perm-tree-toggle.collapsed .perm-arrow { transform: rotate(-90deg); }
    .perm-tree-children { display: none; }
    .perm-tree-children.show { display: block; }

    /* Nó de função clicável na árvore */
    .perm-funcao-toggle {
      cursor: pointer;
      padding: 10px 12px;
      display: flex;
      align-items: center;
      transition: background-color 0.15s;
      user-select: none;
      font-size: 15px;
    }
    .perm-funcao-toggle:hover { background-color: #fff3cd; }
    .perm-funcao-toggle.active { background-color: #d4edda; font-weight: 600; }
    .perm-funcao-toggle .perm-label { flex: 1; }

    /* Painel de detalhes */
    .perm-detalhe-card { position: sticky; top: 70px; }
    .perm-detalhe-card .table { font-size: 15px; }
    .perm-detalhe-vazio { text-align: center; padding: 40px 20px; color: #adb5bd; }
    .perm-detalhe-vazio i { font-size: 48px; margin-bottom: 10px; display: block; }
    .perm-detalhe-vazio p { font-size: 15px; }
    .perm-detalhe-titulo { font-size: 18px; font-weight: 600; margin-bottom: 15px; }

    /* Abas dos módulos */
    .nav-modulos { flex-wrap: nowrap; overflow-x: auto; overflow-y: hidden; white-space: nowrap; }
    .nav-modulos .nav-link { white-space: nowrap; font-size: 15px; padding: 10px 18px; }
    .nav-modulos .nav-link.active { font-weight: 600; }

    /* Indicador de loading */
    .perm-loading { text-align: center; padding: 60px 20px; }
    .perm-loading i { font-size: 36px; color: #007bff; }

    /* Scroll independente */
    .scroll-area {
      max-height: calc(100vh - 280px);
      overflow-y: auto;
    }
  </style>

  <!-- Conteúdo principal -->
  <div class="content">
    <div class="container-fluid">
      <form id="form-permissoes">
        <input type="hidden" id="id" value="<?= $id ?? '' ?>">
        <input type="hidden" id="url-colaboradores" value="<?= base_url('general/collaborators') ?>">

        <!-- Card principal -->
        <div class="card">
          <div class="card-header">
            <h3 class="card-title">Colaborador: <span id="nome-colaborador">carregando...</span></h3>
          </div>
          <div class="card-body p-0">
            <!-- Loading -->
            <div id="perm-loading" class="perm-loading">
              <i class="fas fa-spinner fa-spin"></i>
              <p class="mt-2 text-muted">Carregando permissões...</p>
            </div>

            <!-- Container da árvore (escondido até carregar) -->
            <div id="perm-container" style="display:none;">

              <!-- Campo de Busca -->
              <div class="px-3 pt-3">
                <div class="row">
                  <div class="col-md-6 col-lg-4">
                    <div class="input-group">
                      <div class="input-group-prepend">
                        <span class="input-group-text"><i class="fas fa-search"></i></span>
                      </div>
                      <input type="text" id="input-busca-permissoes" class="form-control" placeholder="Buscar por permissões ou módulos...">
                    </div>
                  </div>
                </div>
              </div>

              <!-- Abas dos módulos -->
              <ul class="nav nav-pills nav-modulos px-3 pt-3" id="modulos-tabs" role="tablist"></ul>

              <!-- Conteúdo das abas -->
              <div class="row no-gutters">
                <!-- Árvore (lado esquerdo) -->
                <div class="col-md-5 scroll-area" style="border-right: 1px solid #dee2e6;">
                  <div class="tab-content" id="modulos-content"></div>
                </div>
                <!-- Painel de detalhes (lado direito) -->
                <div class="col-md-7 scroll-area">
                  <div class="perm-detalhe-card p-3" id="painel-detalhe">
                    <div class="perm-detalhe-vazio">
                      <i class="fas fa-hand-pointer"></i>
                      <p>Selecione uma função para ver os detalhes</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div class="card-footer">
            <button type="submit" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
            <a href="<?= base_url('general/collaborators') ?>" class="btn btn-default">Voltar</a>
          </div>
        </div>
      </form>
    </div>
    <!-- /.container-fluid -->
  </div>
  <!-- /.content -->

<?= $this->endSection() ?>


