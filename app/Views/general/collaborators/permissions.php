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
    .perm-tree { list-style: none; padding-left: 0; margin: 0; }
    .perm-tree .perm-tree { padding-left: 20px; }
    .perm-tree-item { border-bottom: 1px solid var(--tn-borda-suave); }
    .perm-tree-item:last-child { border-bottom: none; }
    .perm-tree-toggle {
      cursor: pointer;
      padding: 10px 12px;
      display: flex;
      align-items: center;
      transition: background-color 0.15s;
      user-select: none;
      border-radius: 8px;
    }
    .perm-tree-toggle:hover { background-color: var(--tn-fundo); }
    .perm-tree-toggle.active { background-color: var(--tn-claro); font-weight: 600; color: var(--tn-escuro); }
    .perm-tree-toggle .perm-icon { margin-right: 8px; color: var(--tn-texto-2); width: 20px; text-align: center; }
    .perm-tree-toggle .perm-label { flex: 1; }
    .perm-tree-toggle .perm-arrow {
      margin-left: 8px;
      transition: transform 0.2s;
      color: var(--tn-texto-3);
      width: 16px;
      text-align: center;
      font-size: 0.75rem;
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
      border-radius: 8px;
    }
    .perm-funcao-toggle:hover { background-color: var(--tn-fundo); }
    .perm-funcao-toggle.active { background-color: var(--tn-claro); font-weight: 600; color: var(--tn-escuro); }
    .perm-funcao-toggle .perm-label { flex: 1; }

    /* Painel de detalhes */
    .perm-detalhe-card { position: sticky; top: 70px; }
    .perm-detalhe-vazio { text-align: center; padding: 40px 20px; color: var(--tn-texto-3); }
    .perm-detalhe-vazio i { font-size: 3rem; margin-bottom: 10px; display: block; }
    .perm-detalhe-titulo { font-size: 1rem; font-weight: 600; color: var(--tn-escuro); margin-bottom: 15px; }

    /* Abas dos módulos */
    .nav-modulos { flex-wrap: nowrap; overflow-x: auto; overflow-y: hidden; white-space: nowrap; }
    .nav-modulos .nav-link { white-space: nowrap; padding: 10px 18px; }
    .nav-modulos .nav-link.active { font-weight: 600; }

    /* Indicador de loading */
    .perm-loading { text-align: center; padding: 60px 20px; }
    .perm-loading i { font-size: 2.25rem; color: var(--tn-principal); }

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
            <?php if (!empty($id)): ?>
              <div class="card-tools">
                <button type="button" class="btn btn-outline-secondary btn-sm mr-1" id="btn-aplicar-grupo" title="Marca na árvore as permissões de um grupo de usuários (ex.: Contador (CBS)); nada é gravado antes de Salvar">
                  <i class="fas fa-users-cog mr-1"></i> Aplicar permissões de um grupo
                </button>
                <div class="btn-group tn-exportar">
                  <button type="button" class="btn btn-outline-secondary btn-sm dropdown-toggle" data-toggle="dropdown" aria-expanded="false" title="Todas as permissões liberadas para o colaborador, para auditoria">
                    <i class="fas fa-clipboard-list mr-1"></i> Relatório de permissões
                  </button>
                  <div class="dropdown-menu dropdown-menu-right">
                    <h6 class="dropdown-header">Permissões gravadas</h6>
                    <a class="dropdown-item btn-relatorio-permissoes" href="<?= base_url('general/collaborators/relatorio_permissoes/' . (int) $id . '/pdf') ?>" target="_blank" rel="noopener"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    <a class="dropdown-item btn-relatorio-permissoes" href="<?= base_url('general/collaborators/relatorio_permissoes/' . (int) $id . '/xlsx') ?>"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                    <a class="dropdown-item btn-relatorio-permissoes" href="<?= base_url('general/collaborators/relatorio_permissoes/' . (int) $id . '/csv') ?>"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                  </div>
                </div>
              </div>
            <?php endif ?>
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
                <div class="col-md-5 scroll-area" style="border-right: 1px solid var(--tn-borda);">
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


