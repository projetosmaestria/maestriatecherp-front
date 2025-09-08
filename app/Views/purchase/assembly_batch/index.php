<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
  /* Estilos para mobile */
  @media (max-width: 767px) {
    .card {
      border-radius: 0.5rem;
      box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
    }

    .card-header {
      padding: 0.75rem 1rem;
    }

    .card-body {
      padding: 1rem;
    }

    .card-footer {
      padding: 0.75rem 1rem;
      background: #f8f9fa;
    }

    .card-footer .btn {
      padding: 0.25rem 0.5rem;
      font-size: 0.8rem;
    }

    #mobile-pagination {
      display: flex;
      gap: 0.5rem;
      flex-wrap: wrap;
    }

    #mobile-pagination a {
      padding: 0.25rem 0.5rem;
      border: 1px solid #dee2e6;
      border-radius: 0.25rem;
      color: #007bff;
      text-decoration: none;
    }

    #mobile-pagination a.current {
      background: #007bff;
      color: white;
      border-color: #007bff;
    }

    #mobile-pagination a.disabled {
      color: #6c757d;
      pointer-events: none;
    }

    /* Melhorar legibilidade em mobile */
    body {
      font-size: 14px;
    }

    .card-body p {
      margin-bottom: 0.5rem;
    }

    .card-body small {
      font-size: 0.75rem;
      color: #6c757d;
    }
  }

  #mobile-pagination {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
    justify-content: center;
    padding: 10px 0;
  }

  #mobile-pagination .paginate_button {
    padding: 5px 10px;
    border: 1px solid #dee2e6;
    border-radius: 4px;
    color: #007bff;
    text-decoration: none;
    transition: all 0.3s;
  }

  #mobile-pagination .paginate_button.current {
    background-color: #007bff;
    color: white;
    border-color: #007bff;
  }

  #mobile-pagination .paginate_button.disabled,
  #mobile-pagination .paginate_ellipsis {
    color: #6c757d;
    pointer-events: none;
    opacity: 0.7;
  }

  #mobile-pagination .paginate_button:not(.disabled):not(.current):hover {
    background-color: #f8f9fa;
    border-color: #007bff;
  }
</style>

<div class="content-header">
  <div class="container-fluid">
    <div class="row mb-2">
      <div class="col-sm-6">
        <h1 class="m-0">Lote de Montagem</h1>
      </div><!-- /.col -->
      <div class="col-sm-6">
        <ol class="breadcrumb float-sm-right">
          <li class="breadcrumb-item"><a href="#">Home</a></li>
          <li class="breadcrumb-item">Lote de Montagem</li>
          <li class="breadcrumb-item active">Listar Lote de Montagem</li>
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
      <div class="col-12">
        <div class="card">
          <div class="card-header">
            <div class="mb-7">
              <div class="d-flex align-items-center justify-content-between flex-wrap">
                <div class="d-flex align-items-center flex-wrap mr-1 mb-sm-1">
                  <a href="<?= base_url('purchase/assembly_batch/create') ?>" class="btn btn-default mr-2">
                    <i class="fas fa-plus"></i> Novo
                  </a>
                  <div class="btn-group">
                    <button type="button" class="btn btn-default">Outras Opções</button>
                    <button type="button" class="btn btn-default dropdown-toggle dropdown-icon" data-toggle="dropdown" aria-expanded="false">
                      <span class="sr-only">Toggle Dropdown</span>
                    </button>
                    <div class="dropdown-menu" role="menu" style="">
                      <button type="button" class="dropdown-item" data-toggle="modal" data-target="#modalColumns">Colunas</button>
                      <button type="button" class="dropdown-item" data-toggle="modal" data-target="#modalDelete">Remover</button>
                    </div>
                  </div>
                </div>
                <div class="d-flex align-items-center buttons-grade">
                  <button type="button" class="btn btn-default mr-2" data-toggle="modal" data-target="#modalFiltroList">
                    <i class="fas fa-filter"></i> Filtro (F8)
                  </button>
                </div>
              </div>
            </div>
          </div>
          <!-- /.card-header -->
          <div class="card-body">
            <div class="datatable-container" id="datatable-list-assembly_batch"></div>
          </div>
          <!-- /.card-body -->
        </div>
        <!-- /.card -->
      </div>
      <!-- /.col -->
    </div>
    <!-- /.row -->
  </div>
  <!-- /.container-fluid -->
</div>
<!-- /.container -->

<!-- Setor de estoque -->
<div class="modal fade" id="modal-setEstoque" tabindex="-1" role="dialog" aria-labelledby="modalSetorEstoqueLabel" aria-hidden="true">
  <div class="modal-dialog modal-xl" role="document">
    <div class="modal-content">
      <div class="overlay d-none">
        <i class="fas fa-3x fa-sync fa-spin"></i>
      </div>
      <div class="modal-header">
        <h5 class="modal-title" id="modalSetorEstoqueLabel">Selecionar Setor</h5>
        <button type="button" class="close" data-dismiss="modal" aria-label="Fechar">
          <span aria-hidden="true">&times;</span>
        </button>
      </div>
      <input type="hidden" id="filial_id" name="filial_id" value="">
      <div class="modal-body">
        <div class="row mb-3">
          <div class="col-md-6">
            <div class="form-group">
              <label for="empresa_select">Empresa</label>
              <select class="form-control" id="empresa_select">
                <option value="">Carregando empresas...</option>
              </select>
            </div>
          </div>
        </div>

        <table id="datatable-sector" class="table table-striped" style="width:100%;">
          <thead>
            <tr>
              <th>Código</th>
              <th>Filial</th>
              <th>Nome</th>
              <th>Data de Cadastro</th>
              <th>Ativo</th>
            </tr>
          </thead>
          <tbody style="cursor:pointer !important;"></tbody>
        </table>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary" data-dismiss="modal">Fechar</button>
      </div>
    </div>
  </div>
</div>

<!-- Modal de busca de produtos -->
<div class="modal fade" id="modal-busca-produto" tabindex="-1" role="dialog" aria-labelledby="modalBuscaProdutoLabel" aria-hidden="true">
  <div class="modal-dialog modal-xl" role="document">
    <div class="modal-content">
      <div class="overlay d-none">
        <i class="fas fa-3x fa-sync fa-spin"></i>
      </div>
      <div class="modal-header">
        <h5 class="modal-title" id="modalBuscaProdutoLabel">Buscar Produto</h5>
        <button type="button" class="close" data-dismiss="modal" aria-label="Fechar">
          <span aria-hidden="true">&times;</span>
        </button>
      </div>
      <div class="modal-body">
        <table id="datatable-produtos" class="table table-striped" style="width:100%">
          <thead>
            <tr>
              <th>Código</th>
              <th>Descrição</th>
              <th>Unidade</th>
              <th>Estoque</th>
            </tr>
          </thead>
          <tbody style="cursor:pointer !important;"></tbody>
        </table>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary" data-dismiss="modal">Fechar</button>
      </div>
    </div>
  </div>
</div>

<!-- Modal de busca de colaboradores -->
<div class="modal fade" id="modal-busca-colaborador" tabindex="-1" role="dialog" aria-labelledby="modalBuscaColaboradorLabel" aria-hidden="true">
  <div class="modal-dialog modal-xl" role="document">
    <div class="modal-content">
      <div class="overlay d-none">
        <i class="fas fa-3x fa-sync fa-spin"></i>
      </div>
      <div class="modal-header">
        <h5 class="modal-title" id="modalBuscaColaboradorLabel">Buscar Colaborador</h5>
        <button type="button" class="close" data-dismiss="modal" aria-label="Fechar">
          <span aria-hidden="true">&times;</span>
        </button>
      </div>
      <div class="modal-body">
        <table id="datatable-colaboradores" class="table table-striped" style="width:100%">
          <thead>
            <tr>
              <th>Código</th>
              <th>Nome</th>
              <th>Função</th>
              <th>Ativo</th>
            </tr>
          </thead>
          <tbody style="cursor:pointer !important;"></tbody>
        </table>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary" data-dismiss="modal">Fechar</button>
      </div>
    </div>
  </div>
</div>

<!-- Modal para edição da composição -->
<div class="modal fade" id="modal-edicao-composicao" tabindex="-1" role="dialog" aria-labelledby="modalEdicaoComposicaoLabel" aria-hidden="true">
  <div class="modal-dialog modal-xl" role="document">
    <div class="modal-content">
      <div class="overlay d-none">
        <i class="fas fa-3x fa-sync fa-spin"></i>
      </div>
      <div class="modal-header">
        <h5 class="modal-title" id="modalEdicaoComposicaoLabel">Editar Composição do Produto</h5>
        <button type="button" class="close" data-dismiss="modal" aria-label="Fechar">
          <span aria-hidden="true">&times;</span>
        </button>
      </div>
      <div class="modal-body">
        <div class="alert alert-info">
          Editando composição do produto: <strong id="produto-atual-nome"></strong>
        </div>
        <div class="table-responsive">
          <table id="tabela-composicao" class="table table-bordered table-striped">
            <thead>
              <tr>
                <th>Código</th>
                <th>Descrição</th>
                <th>Quantidade Original</th>
                <th>Nova Quantidade</th>
              </tr>
            </thead>
            <tbody></tbody>
          </table>
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary" id="btn-editar-outro-produto">
          <i class="fas fa-exchange-alt"></i> Editar Outro Produto
        </button>
        <button type="button" class="btn btn-secondary" data-dismiss="modal">Cancelar</button>
        <button type="button" class="btn btn-primary" id="btn-confirmar-composicao">
          <i class="fas fa-check"></i> Confirmar e Finalizar
        </button>
      </div>
    </div>
  </div>
</div>

<!-- Modal para edição da composição -->
<div class="modal fade" id="modal-edicao-composicao" tabindex="-1" role="dialog" aria-labelledby="modalEdicaoComposicaoLabel" aria-hidden="true">
  <div class="modal-dialog modal-xl" role="document">
    <div class="modal-content">
      <div class="overlay d-none">
        <i class="fas fa-3x fa-sync fa-spin"></i>
      </div>
      <div class="modal-header">
        <h5 class="modal-title" id="modalEdicaoComposicaoLabel">Editar Composição do Produto</h5>
        <button type="button" class="close" data-dismiss="modal" aria-label="Fechar">
          <span aria-hidden="true">&times;</span>
        </button>
      </div>
      <div class="modal-body">
        <div class="alert alert-info">
          Editando composição do produto: <strong id="produto-atual-nome"></strong>
        </div>
        <div class="table-responsive">
          <table id="tabela-composicao" class="table table-bordered table-striped">
            <thead>
              <tr>
                <th>Código</th>
                <th>Descrição</th>
                <th>Quantidade Original</th>
                <th>Nova Quantidade</th>
              </tr>
            </thead>
            <tbody></tbody>
          </table>
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary" id="btn-editar-outro-produto">
          <i class="fas fa-exchange-alt"></i> Editar Outro Produto
        </button>
        <button type="button" class="btn btn-secondary" data-dismiss="modal">Cancelar</button>
        <button type="button" class="btn btn-primary" id="btn-confirmar-composicao">
          <i class="fas fa-check"></i> Confirmar e Finalizar
        </button>
      </div>
    </div>
  </div>
</div>

<?= $this->section('filters_content') ?>
<div class="row">
  <!-- Situação -->
  <div class="form-group validated col-sm-12 col-lg-6">
    <label class="col-form-label">Situação</label>
    <select name="situacao" class="form-control">
      <option value="">Todas</option>
      <option value="A" selected>Aberto</option>
      <option value="F">Fechado</option>
    </select>
  </div>

  <div class="col-sm-6">
    <div class="form-group">
      <label for="setor">Setor de estoque</label>
      <div class="row">
        <div class="col-sm-2" hidden>
          <div class="input-group">
            <input type="text" id="setor_id" name="setor_id" class="form-control">
            <div id="setor_spin" class="input-group-append" style="display:none">
              <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
            </div>
          </div>
        </div>
        <div class="col-sm-12">
          <div class="input-group">
            <input class="form-control" id="setor" readonly>
            <div class="input-group-append">
              <button type="button" id="setor_btn" class="btn btn-default">
                <i class="fa fa-search"></i>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>

  <div class="col-md-6">
    <div class="form-group">
      <label>Responsáveis</label>
      <div class="row">
        <div class="col-sm-2" hidden>
          <div class="input-group">
            <input type="text" id="colaborador_codigo" name="colaborador_codigo" class="form-control">
            <div id="setor_spin" class="input-group-append" style="display:none">
              <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
            </div>
          </div>
        </div>
        <div class="col-sm-12">
          <div class="input-group">
            <input class="form-control" id="colaborador_nome" readonly>
            <div class="input-group-append">
              <button type="button" id="btn_busca_colaborador" class="btn btn-default">
                <i class="fa fa-search"></i>
              </button>
            </div>
          </div>
        </div>
      </div>
      <input type="hidden" id="colaborador_id">
    </div>
  </div>

  <div class="col-md-6">
    <div class="form-group">
      <label>Produto</label>
      <div class="row">
        <div class="col-sm-2" hidden>
          <div class="input-group">
            <input type="text" id="produto_codigo" name="produto_codigo" class="form-control">
            <div id="setor_spin" class="input-group-append" style="display:none">
              <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
            </div>
          </div>
        </div>
        <div class="col-sm-12">
          <div class="input-group">
            <input class="form-control span_input" id="produto_descricao" readonly>
            <div class="input-group-append">
              <button type="button" id="btn_busca_produto" class="btn btn-default">
                <i class="fa fa-search"></i>
              </button>
            </div>
          </div>
        </div>
      </div>
      <input type="hidden" id="produto_id">
    </div>
  </div>

  <!-- Data de Abertura -->
  <div class="form-group validated col-sm-12 col-lg-6">
    <label class="col-form-label">Data de Abertura (Inicial)</label>
    <input type="date" name="data_abertura_inicial" class="form-control">
  </div>

  <div class="form-group validated col-sm-12 col-lg-6">
    <label class="col-form-label">Data de Abertura (Final)</label>
    <input type="date" name="data_abertura_final" class="form-control">
  </div>

  <!-- Data de Fechamento -->
  <div class="form-group validated col-sm-12 col-lg-6">
    <label class="col-form-label">Data de Fechamento (Inicial)</label>
    <input type="date" name="data_fechamento_inicial" class="form-control">
  </div>

  <div class="form-group validated col-sm-12 col-lg-6">
    <label class="col-form-label">Data de Fechamento (Final)</label>
    <input type="date" name="data_fechamento_final" class="form-control">
  </div>
</div>
<?= $this->endSection() ?>
<?= $this->include('includes/modals/filters_list') ?>

<?= $this->section('columns_content') ?>
<div class="row">
  <div class="form-group">
    <div class="form-check">
      <input id="codigo" class="form-check-input toggle-vis" type="checkbox" data-column="1" checked>
      <label for="codigo" class="form-check-label">Código</label>
    </div>
    <div class="form-check">
      <input id="data_abertura" class="form-check-input toggle-vis" type="checkbox" data-column="2" checked>
      <label for="data_abertura" class="form-check-label">Data Abertura</label>
    </div>
    <div class="form-check">
      <input id="hora_abertura" class="form-check-input toggle-vis" type="checkbox" data-column="3" checked>
      <label for="hora_abertura" class="form-check-label">Hora Abertura</label>
    </div>
    <div class="form-check">
      <input id="data_fechamento" class="form-check-input toggle-vis" type="checkbox" data-column="4" checked>
      <label for="data_fechamento" class="form-check-label">Data Fechamento</label>
    </div>
    <div class="form-check">
      <input id="hora_fechamento" class="form-check-input toggle-vis" type="checkbox" data-column="5" checked>
      <label for="hora_fechamento" class="form-check-label">Hora Fechamento</label>
    </div>
    <div class="form-check">
      <input id="hora_abertura" class="form-check-input toggle-vis" type="checkbox" data-column="6" checked>
      <label for="hora_abertura" class="form-check-label">Situação</label>
    </div>
    <div class="form-check">
      <input id="situacao" class="form-check-input toggle-vis" type="checkbox" data-column="7" checked>
      <label for="situacao" class="form-check-label">Usuário</label>
    </div>
    <div class="form-check">
      <input id="origem" class="form-check-input toggle-vis" type="checkbox" data-column="8" checked>
      <label for="origem" class="form-check-label">Setor de Origem</label>
    </div>
  </div>
</div>
<?= $this->endSection() ?>
<?= $this->include('includes/modals/columns') ?>

<?= $this->section('delete_content') ?>
<div class="row col-sm-12">
  <p>Deseja realmente remover o(s) item(ns) selecionado(s)?</p>
</div>
<?= $this->endSection() ?>
<?= $this->include('includes/modals/delete') ?>

<?= $this->endSection() ?>