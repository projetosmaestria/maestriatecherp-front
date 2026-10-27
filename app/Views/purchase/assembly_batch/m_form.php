<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
  /* Dropdown Customizado de Quantidade */
  .custom-qty-wrapper {
    flex: 1 1 auto;
    position: relative;
    width: 1%;
  }

  .custom-qty-btn {
    background-color: #fff !important;
    cursor: pointer;
    border-top-right-radius: 0 !important;
    border-bottom-right-radius: 0 !important;
    font-size: 1rem;
    font-weight: 600;
    padding: 0.375rem 0.75rem;
    height: calc(2.25rem + 2px);
    border: 1px solid #ced4da;
    color: #495057;
    display: flex;
    align-items: center;
    justify-content: space-between;
    text-align: left;
    width: 100%;
  }

  .custom-qty-btn:focus,
  .custom-qty-btn:active {
    outline: none !important;
    box-shadow: none !important;
    border-color: #80bdff !important;
  }

  .custom-qty-menu {
    width: 100% !important;
    min-width: 100% !important;
    max-height: 360px !important; /* Exatamente 10 registros visíveis por rolagem (10 x 36px) */
    overflow-y: auto !important;
    overflow-x: hidden !important;
    padding: 0 !important;
    border-radius: 6px !important;
    z-index: 1060 !important;
    border: 1px solid rgba(0, 0, 0, 0.15) !important;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15) !important;
  }

  .custom-qty-wrapper.dropdown .custom-qty-menu {
    top: 100% !important;
    bottom: auto !important;
    margin-top: 4px !important;
    margin-bottom: 0 !important;
    transform: none !important;
  }

  .custom-qty-wrapper.dropup .custom-qty-menu {
    top: auto !important;
    bottom: 100% !important;
    margin-top: 0 !important;
    margin-bottom: 4px !important;
    transform: none !important;
  }

  .custom-qty-item {
    height: 36px !important;
    line-height: 36px !important;
    padding: 0 16px !important;
    font-size: 0.95rem !important;
    font-weight: 500 !important;
    cursor: pointer !important;
    color: #212529 !important;
    display: block !important;
    text-decoration: none !important;
    transition: background 0.15s ease, color 0.15s ease !important;
    box-sizing: border-box !important;
  }

  .custom-qty-item:hover {
    background-color: #f1f3f5 !important;
    color: #007bff !important;
  }

  .custom-qty-item.active {
    background-color: #007bff !important;
    color: #ffffff !important;
    font-weight: 700 !important;
  }

  .custom-qty-menu::-webkit-scrollbar {
    width: 6px !important;
  }
  .custom-qty-menu::-webkit-scrollbar-track {
    background: #f8f9fa !important;
    border-radius: 4px !important;
  }
  .custom-qty-menu::-webkit-scrollbar-thumb {
    background: #ced4da !important;
    border-radius: 4px !important;
  }
  .custom-qty-menu::-webkit-scrollbar-thumb:hover {
    background: #adb5bd !important;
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
          <li class="breadcrumb-item active">Criar Lote de Montagem</li>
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
          <?php if ($method == "create" || $method == "edit"): ?>
            <form method="post">
            <?php endif ?>
            <?php if ($method == "view" || $method == "edit"): ?>
              <input type="hidden" name="id" id="id" value="<?= $id ?>">
            <?php endif ?>
            <div class="card-body">
              <div class="form-group">
                <div class="row">
                  <div class="col-sm-2">
                    <div class="form-group has-error">
                      <label for="codigo">Código</label>
                      <input type="text" class="form-control" id="codigo" name="codigo" value="" readonly>
                    </div>
                  </div>
                  <div class="col-sm-6">
                    &nbsp;
                  </div>
                  <div class="col-sm-2">
                    <div class="form-group has-error">
                      <label for="data_abertura">Data de Abertura</label>
                      <input type="date" class="form-control" id="data_abertura" name="data_abertura" value="" readonly>
                    </div>
                  </div>
                  <div class="col-sm-2">
                    <div class="form-group has-error">
                      <label for="hora_abertura">Hora de abertura</label>
                      <input type="time" class="form-control" id="hora_abertura" name="hora_abertura" value="" readonly step="1">
                    </div>
                  </div>
                </div>
                <div class="row">
                  <div class="col-sm-6">
                    <div class="form-group has-error">
                      <label for="setor">Setor de estoque <span class="text-danger font-weight-bold">*</span></label>
                      <div class="row">
                        <div class="col-sm-2" hidden>
                          <div class="input-group">
                            <input type="text" id="setor_id" name="setor_id" class="form-control" value="<?= (isset($venda->setor)) ? $venda->setor->codigo : '' ?>" required>
                            <div id="setor_spin" class="input-group-append" style="display:none">
                              <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                            </div>
                          </div>
                        </div>
                        <div class="col-sm-8">
                          <div class="input-group">
                            <span class="form-control span_input" id="setor" readonly><?= (isset($venda->setor)) ? $venda->setor->nome : '' ?></span>
                            <div class="input-group-append">
                              <button type="button" id="setor_btn" class="btn btn-default">
                                <i class="fa fa-search"></i>
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                      <p id="setor_p" class="text-danger"></p>
                      <div class="invalid-feedback">Por favor preencha o campo!</div>
                    </div>
                  </div>
                  <div class="col-sm-3">
                    &nbsp;
                  </div>
                  <div class="col-sm-3" hidden>
                    <div class="form-group has-error">
                      <label for="usuario">Usuário</label>
                      <input type="text" class="form-control" name="usuario_id" id="usuario_id" value="<?= @session()->get('user_data')['id'] ?>" hidden>
                      <input type="text" class="form-control" id="usuario" name="usuario" value="<?= @session()->get('user_data')['nome'] ?>" readonly>
                    </div>
                  </div>
                </div>
                <div class="row">
                  <div class="col-12 col-sm-12">
                    <div class="card card-primary card-outline card-outline-tabs">
                      <div class="card-header p-0 border-bottom-0">
                        <ul class="nav nav-tabs" id="custom-tabs-four-tab" role="tablist">
                          <li class="nav-item">
                            <a class="nav-link active" id="custom-tabs-four-settings-tab" data-toggle="pill" href="#tab_produtos" role="tab" aria-controls="custom-tabs-four-settings" aria-selected="false">Produtos</a>
                          </li>
                          <li class="nav-item">
                            <a class="nav-link" id="custom-tabs-four-settings-tab" data-toggle="pill" href="#tab_responsaveis" role="tab" aria-controls="custom-tabs-four-settings" aria-selected="false">Responsáveis</a>
                          </li>
                        </ul>
                      </div>
                      <div class="card-body">
                        <div class="tab-content" id="custom-tabs-four-tabContent">
                          <div class="tab-pane fade show active" id="tab_produtos" role="tabpanel" aria-labelledby="custom-tabs-four-settings-tab">
                            <div class="row">
                              <div class="col-sm-12">
                                <div class="row">
                                  <div class="col-md-7">
                                    <div class="form-group">
                                      <label>Produto</label>
                                      <div class="input-group">
                                        <input type="text" id="produto_codigo" class="form-control text-center font-weight-bold" style="max-width: 95px; flex: 0 0 95px;" placeholder="Código" readonly>
                                        <input type="text" id="produto_descricao" class="form-control" placeholder="Descrição do produto" readonly>
                                        <div class="input-group-append">
                                          <button type="button" id="btn_busca_produto" class="btn btn-default" data-toggle="tooltip" title="Buscar produto">
                                            <i class="fa fa-search"></i>
                                          </button>
                                        </div>
                                      </div>
                                      <input type="hidden" id="produto_id">
                                    </div>
                                  </div>
                                  <div class="col-md-3">
                                    <div class="form-group">
                                      <label for="produto_quantidade">Quantidade</label>
                                      <div class="input-group">
                                        <!-- Dropdown customizado de quantidade com scroll de 10 registros e direção dinâmica -->
                                        <div class="custom-qty-wrapper dropdown" id="wrapper_quantidade_select">
                                          <button type="button" class="form-control custom-qty-btn" id="btn_abrir_qtd_dropdown" data-toggle="dropdown" data-display="static" aria-haspopup="true" aria-expanded="false">
                                            <span id="label_quantidade_selecionada">1</span>
                                            <i class="fas fa-chevron-down text-muted ml-2" id="seta_qtd_dropdown"></i>
                                          </button>
                                          <div class="dropdown-menu custom-qty-menu shadow" id="menu_quantidade_dropdown" aria-labelledby="btn_abrir_qtd_dropdown">
                                            <?php for ($i = 1; $i <= 50; $i++): ?>
                                              <a class="dropdown-item custom-qty-item <?= $i === 1 ? 'active' : '' ?>" href="javascript:void(0);" data-val="<?= $i ?>"><?= $i ?></a>
                                            <?php endfor; ?>
                                          </div>
                                        </div>
                                        <input type="number" id="produto_quantidade" name="produto_quantidade" class="form-control text-center font-weight-bold" min="1" value="1" style="display: none;" placeholder="Digite a quantidade">
                                        <div class="input-group-append">
                                          <button type="button" class="btn btn-default" id="btn_toggle_quantidade" data-toggle="tooltip" data-placement="top" title="Editar quantidade">
                                            <i class="fas fa-edit" id="icone_toggle_quantidade"></i>
                                          </button>
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                  <div class="col-md-2">
                                    <div class="form-group">
                                      <label>&nbsp;</label>
                                      <button type="button" id="btn_adicionar_produto" class="btn btn-primary btn-block">
                                        <i class="fas fa-plus"></i> Adicionar
                                      </button>
                                    </div>
                                  </div>
                                </div>

                                <div class="row mt-3">
                                  <div class="col-12">
                                    <table id="tabela_produtos" class="table table-bordered table-striped">
                                      <thead>
                                        <tr>
                                          <th>Código</th>
                                          <th>Identificação 1</th>
                                          <th>Cód. Barras</th>
                                          <th>Descrição</th>
                                          <th>Quantidade</th>
                                          <th>Ações</th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        <!-- Carregamento de produtos -->
                                      </tbody>
                                    </table>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                          <div class="tab-pane fade" id="tab_responsaveis" role="tabpanel" aria-labelledby="custom-tabs-four-settings-tab">
                            <div class="row">
                              <div class="col-sm-12">
                                <div class="row">
                                  <div class="col-md-6">
                                    <div class="form-group">
                                      <label>Responsáveis</label>
                                      <div class="input-group">
                                        <input type="text" id="colaborador_codigo" class="form-control text-center font-weight-bold" style="max-width: 95px; flex: 0 0 95px;" placeholder="Código" readonly>
                                        <input type="text" id="colaborador_nome" class="form-control" placeholder="Nome do colaborador" readonly>
                                        <div class="input-group-append">
                                          <button type="button" id="btn_busca_colaborador" class="btn btn-default" data-toggle="tooltip" title="Buscar responsável">
                                            <i class="fa fa-search"></i>
                                          </button>
                                        </div>
                                      </div>
                                      <input type="hidden" id="colaborador_id">
                                    </div>
                                  </div>
                                  <div class="col-md-2">
                                    <div class="form-group">
                                      <label>&nbsp;</label>
                                      <button type="button" id="btn_adicionar_colaborador" class="btn btn-primary btn-block">
                                        <i class="fas fa-plus"></i> Adicionar
                                      </button>
                                    </div>
                                  </div>
                                </div>

                                <div class="row mt-3">
                                  <div class="col-12">
                                    <table id="tabela_colaboradores" class="table table-bordered table-striped">
                                      <thead>
                                        <tr>
                                          <th>Código</th>
                                          <th>Nome</th>
                                          <th>Função</th>
                                          <th>Ações</th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        <!-- Carregamento de colaboradores -->
                                      </tbody>
                                    </table>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div class="card-footer">
              <?php if ($method == "create" || $method == "edit"): ?>
                <button type="submit" class="btn btn-primary btnSave">Salvar</button>
              <?php endif ?>
              <?php if ($method == "create" || $method == "edit"): ?>
                <button type="submit" class="btn btn-success btnSave" id="finalizarLM" <?= bloqueio_permissao('063.07') ?>>Salvar e Finalizar</button>
              <?php endif ?>
              <a href="javascript:window.history.go(-1);" class="btn btn-default">Voltar</a>
            </div>
            <?php if ($method == "create" || $method == "edit"): ?>
            </form>
          <?php endif ?>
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

<!-- Modal Setor de estoque -->
<div class="modal fade" id="modal-setEstoque" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <input type="hidden" name="sales_id" id="sale_id" value="">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="overlay d-none">
                <i class="fas fa-3x fa-sync fa-spin"></i>
            </div>
            <div class="modal-header">
                <h5 class="modal-title"></h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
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
                <table id="datatable-dt_setEstoque" class="table">
                    <thead>
                        <tr>
                            <th>Código</th>
                            <th>Setor</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<script>
$(function () {
  var $wrapper = $("#wrapper_quantidade_select");
  var $btnOpen = $("#btn_abrir_qtd_dropdown");
  var $menu = $("#menu_quantidade_dropdown");
  var $input = $("#produto_quantidade");
  var $btnToggle = $("#btn_toggle_quantidade");
  var $iconeToggle = $("#icone_toggle_quantidade");
  var $setaDropdown = $("#seta_qtd_dropdown");

  if ($btnToggle.length) {
    try {
      $btnToggle.tooltip();
    } catch (e) {}
  }

  // Ajusta dinamicamente a direção do dropdown (abre para baixo no topo, para cima se estiver embaixo)
  function ajustarDirecaoDropdown() {
    if (!$btnOpen.length || !$btnOpen.is(":visible")) return;

    var rect = $btnOpen[0].getBoundingClientRect();
    var menuHeight = 360; // Altura exata de 10 registros (10 x 36px)
    var windowHeight = window.innerHeight || document.documentElement.clientHeight;
    var spaceBelow = windowHeight - rect.bottom;
    var spaceAbove = rect.top;

    if (spaceBelow < menuHeight && spaceAbove > spaceBelow) {
      // Abre para CIMA (dropup) se não cabe abaixo e tem mais espaço acima
      $wrapper.removeClass("dropdown").addClass("dropup");
      $menu.css({
        top: "auto",
        bottom: "100%",
        marginTop: "0",
        marginBottom: "4px"
      });
      $setaDropdown.removeClass("fa-chevron-down").addClass("fa-chevron-up");
    } else {
      // Abre para BAIXO (dropdown) quando está no topo ou cabe abaixo
      $wrapper.removeClass("dropup").addClass("dropdown");
      $menu.css({
        top: "100%",
        bottom: "auto",
        marginTop: "4px",
        marginBottom: "0"
      });
      $setaDropdown.removeClass("fa-chevron-up").addClass("fa-chevron-down");
    }
  }

  // Garante direção atualizada imediatamente antes do toggle
  $btnOpen.on("click", function () {
    ajustarDirecaoDropdown();
  });

  // Evento antes de exibir o dropdown do Bootstrap
  $wrapper.on("show.bs.dropdown", function () {
    ajustarDirecaoDropdown();
  });

  // Evento logo após abrir o dropdown: rola suavemente para o item ativo ficar centralizado
  $wrapper.on("shown.bs.dropdown", function () {
    var $activeItem = $menu.find(".custom-qty-item.active");
    if ($activeItem.length && $menu[0]) {
      var itemTop = $activeItem[0].offsetTop;
      $menu[0].scrollTop = itemTop - ($menu[0].clientHeight / 2) + ($activeItem[0].clientHeight / 2);
    }
  });

  $wrapper.on("hidden.bs.dropdown", function () {
    $setaDropdown.removeClass("fa-chevron-up").addClass("fa-chevron-down");
  });

  // Função central para selecionar quantidade
  window.selecionarQuantidadeLote = function (val) {
    val = parseInt(val) || 1;
    if (val < 1) val = 1;

    $input.val(val).trigger("change");
    $("#label_quantidade_selecionada").text(val);

    $menu.find(".custom-qty-item").removeClass("active");
    var $item = $menu.find(".custom-qty-item[data-val='" + val + "']");
    if ($item.length) {
      $item.addClass("active");
    } else {
      // Se for maior que 50, adiciona opção dinamicamente
      $menu.append('<a class="dropdown-item custom-qty-item active" href="javascript:void(0);" data-val="' + val + '">' + val + '</a>');
    }
  };

  // Clique em item do dropdown
  $(document).on("click", ".custom-qty-item", function (e) {
    e.preventDefault();
    var val = $(this).data("val");
    window.selecionarQuantidadeLote(val);
    $btnOpen.dropdown("toggle");
  });

  // Enter no input manual para adicionar produto
  $input.off("keypress.qtd").on("keypress.qtd", function (e) {
    if (e.which === 13) {
      e.preventDefault();
      $("#btn_adicionar_produto").click();
    }
  });

  // Alternância entre dropdown e digitação manual
  $btnToggle.off("click.qtd").on("click.qtd", function (e) {
    e.preventDefault();
    if ($wrapper.is(":visible")) {
      // Passa para modo manual
      var valorAtual = parseInt($input.val()) || 1;
      $wrapper.hide();
      $input.val(valorAtual).show().focus().select();
      $iconeToggle.removeClass("fa-edit").addClass("fa-list");
      $btnToggle
        .attr("title", "Voltar para quantidades pré-definidas (1 a 50)")
        .attr("data-original-title", "Voltar para quantidades pré-definidas (1 a 50)");
      try { $btnToggle.tooltip("hide"); } catch (err) {}
    } else {
      // Passa para modo lista
      var valorDigitado = parseInt($input.val()) || 1;
      window.selecionarQuantidadeLote(valorDigitado);

      $input.hide();
      $wrapper.show();
      $btnOpen.focus();
      $iconeToggle.removeClass("fa-list").addClass("fa-edit");
      $btnToggle
        .attr("title", "Editar quantidade")
        .attr("data-original-title", "Editar quantidade");
      try { $btnToggle.tooltip("hide"); } catch (err) {}
    }
  });
});
</script>

<?= $this->endSection() ?>