<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<style>
  .content-wrapper { min-height: calc(100vh - 114px) !important; display: flex !important; flex-direction: column !important; }
  .content-wrapper > .content { flex: 1 0 auto; }

  /* ===== BUSCA DE OPERAÇÃO ===== */
  .scan-card { border-left: 4px solid #0d6efd; }
  .scan-input {
    font-size: 1.1rem;
    font-weight: 700;
    letter-spacing: 0.5px;
  }

  /* ===== CARD DA OPERAÇÃO ===== */
  .op-info-card { display: none; }
  .op-info-label { font-size: 0.72rem; color: #6c757d; text-transform: uppercase; font-weight: 700; letter-spacing: 0.4px; }
  .op-info-value { font-size: 0.95rem; color: #212529; font-weight: 600; }

  .situacao-badge { font-size: 0.8rem; padding: 5px 12px; border-radius: 20px; font-weight: 700; }
  .situacao-NAO_INICIADA, .situacao-NAO.INICIADA { background: #e9ecef; color: #495057; }
  .situacao-EM.ANDAMENTO { background: #cfe2ff; color: #084298; }
  .situacao-PAUSADA { background: #fff3cd; color: #997404; }
  .situacao-FINALIZADO { background: #d1e7dd; color: #0f5132; }

  .op-actions-bar { display: flex; gap: 10px; flex-wrap: wrap; margin-top: 12px; }

  /* ===== ABAS ===== */
  .op-tabs-card { display: none; }
  .table-acoes-col { width: 90px; white-space: nowrap; }

  /* ===== MODAIS (padrão igual ao Painel de Operações) ===== */
  .loading-overlay {
    position: fixed; top: 0; left: 0; width: 100%; height: 100%;
    background: rgba(0, 0, 0, 0.75); z-index: 99999;
    display: flex; justify-content: center; align-items: center;
  }
  .loading-content { text-align: center; color: white; }
  .spinner-white {
    border: 4px solid rgba(255, 255, 255, 0.3); border-top: 4px solid #758DA6;
    border-radius: 50%; width: 50px; height: 50px;
    animation: spin 1s linear infinite; margin: 0 auto 20px auto;
  }
  @keyframes spin { to { transform: rotate(360deg); } }
  .loading-text { font-size: 1.2rem; font-weight: 500; }

  .modal-overlay {
    display: none; position: fixed; inset: 0; background: rgba(0,0,0,0.5);
    z-index: 9999; align-items: center; justify-content: center;
  }
  .modal-overlay.open { display: flex; }
  .custom-modal {
    background: #ffffff; border: 1px solid #dee2e6; border-radius: 12px; padding: 24px;
    max-width: 520px; width: 92%; max-height: 85vh; overflow-y: auto; color: #212529;
    box-shadow: 0 0.5rem 1rem rgba(0,0,0,0.15);
  }
  .custom-modal .modal-sub { font-size: 0.85rem; color: #6c757d; margin-bottom: 14px; }
  .modal-label { font-size: 0.82rem; color: #495057; margin-bottom: 4px; font-weight: 700; }
  .custom-modal select, .custom-modal input, .custom-modal textarea {
    width: 100%; background: #ffffff; color: #495057; border: 1px solid #ced4da;
    padding: 6px 12px; border-radius: 6px; font-size: 0.88rem; font-family: inherit;
  }
  .custom-modal select:focus, .custom-modal input:focus, .custom-modal textarea:focus {
    outline: none; border-color: #80bdff; box-shadow: 0 0 0 0.2rem rgba(0,123,255,0.25);
  }
  .modal-actions { display: flex; gap: 12px; justify-content: flex-end; margin-top: 18px; }
  .modal-close-btn {
    background: none; border: none; font-size: 1.4rem; color: #6c757d; cursor: pointer;
    line-height: 1; padding: 2px 8px; border-radius: 4px;
  }
  .modal-close-btn:hover { background: #e9ecef; color: #212529; }
  .btn-confirm {
    background: #0d6efd; color: white; border: none; padding: 8px 24px; border-radius: 6px;
    font-size: 0.88rem; font-weight: 700; cursor: pointer;
  }
  .btn-confirm:hover { background: #0b5ed7; }
  .btn-cancel {
    background: #6c757d; border: 1px solid #6c757d; color: #ffffff; padding: 8px 18px;
    border-radius: 6px; font-size: 0.88rem; cursor: pointer; font-weight: 600;
  }
  .btn-cancel:hover { background: #5c636a; border-color: #565e64; color: #ffffff; }
</style>

<div class="content-header">
  <div class="container-fluid">
    <div class="row mb-2">
      <div class="col-sm-6">
        <h1 class="m-0">Apontamento de Produção</h1>
      </div>
      <div class="col-sm-6">
        <ol class="breadcrumb float-sm-right">
          <li class="breadcrumb-item"><a href="<?= base_url('modulos') ?>">Módulos</a></li>
          <li class="breadcrumb-item"><a href="<?= base_url('ppcp/dashboard') ?>">PPCP</a></li>
          <li class="breadcrumb-item active">Apontamento de Produção</li>
        </ol>
      </div>
    </div>
  </div>
</div>

<div class="content">
  <div class="container-fluid">

    <!-- Busca da operação pelo código de barras -->
    <div class="card scan-card">
      <div class="card-body">
        <label class="modal-label" for="input-cod-barras"><i class="fas fa-barcode mr-1"></i> Código de barras da operação</label>
        <div class="input-group">
          <input type="text" id="input-cod-barras" class="form-control scan-input" placeholder="Bipe ou digite o código de barras e pressione Enter..." autocomplete="off">
          <div class="input-group-append">
            <button class="btn btn-primary" type="button" id="btn-buscar-operacao"><i class="fas fa-search mr-1"></i> Buscar</button>
            <button class="btn btn-outline-secondary" type="button" id="btn-limpar-operacao" title="Limpar"><i class="fas fa-times"></i></button>
          </div>
        </div>
      </div>
    </div>

    <!-- Dados da operação encontrada -->
    <div class="card op-info-card" id="card-op-info">
      <div class="card-body">
        <div class="row">
          <div class="col-md-3 mb-2">
            <div class="op-info-label">Produto</div>
            <div class="op-info-value" id="op-produto">-</div>
          </div>
          <div class="col-md-2 mb-2">
            <div class="op-info-label">Ordem de Produção</div>
            <div class="op-info-value" id="op-producao">-</div>
          </div>
          <div class="col-md-2 mb-2">
            <div class="op-info-label">Quantidade</div>
            <div class="op-info-value" id="op-quantidade">-</div>
          </div>
          <div class="col-md-2 mb-2">
            <div class="op-info-label">Célula / Recurso</div>
            <div class="op-info-value" id="op-celula">-</div>
          </div>
          <div class="col-md-3 mb-2">
            <div class="op-info-label">Situação</div>
            <div><span class="situacao-badge" id="op-situacao-badge">-</span></div>
          </div>
        </div>

        <div class="op-actions-bar">
          <button class="btn btn-success" id="btn-iniciar-apontamento"><i class="fas fa-play mr-1"></i> Iniciar Apontamento</button>
          <button class="btn btn-primary" id="btn-finalizar-apontamento"><i class="fas fa-flag-checkered mr-1"></i> Finalizar Apontamento</button>
          <button class="btn btn-warning" id="btn-iniciar-pausa"><i class="fas fa-pause mr-1"></i> Iniciar Pausa</button>
          <button class="btn btn-info" id="btn-finalizar-pausa"><i class="fas fa-play-circle mr-1"></i> Retomar</button>
          <button class="btn btn-outline-success ml-auto" id="btn-concluir-operacao"><i class="fas fa-check-double mr-1"></i> Concluir Operação</button>
        </div>
      </div>
    </div>

    <!-- Abas de Entrada / Apontamento / Parada -->
    <div class="card op-tabs-card" id="card-op-tabs">
      <div class="card-header p-0 border-bottom-0">
        <ul class="nav nav-tabs" id="op-tabs" role="tablist">
          <li class="nav-item">
            <a class="nav-link active" id="tab-apontamentos-link" data-toggle="tab" href="#tab-apontamentos" role="tab">
              <i class="fas fa-stopwatch mr-1"></i> Apontamentos
            </a>
          </li>
          <li class="nav-item">
            <a class="nav-link" id="tab-entradas-link" data-toggle="tab" href="#tab-entradas" role="tab">
              <i class="fas fa-dolly mr-1"></i> Entradas
            </a>
          </li>
          <li class="nav-item">
            <a class="nav-link" id="tab-paradas-link" data-toggle="tab" href="#tab-paradas" role="tab">
              <i class="fas fa-pause-circle mr-1"></i> Paradas
            </a>
          </li>
        </ul>
      </div>
      <div class="card-body">
        <div class="tab-content">

          <!-- Apontamentos -->
          <div class="tab-pane fade show active" id="tab-apontamentos" role="tabpanel">
            <table class="table table-sm table-hover">
              <thead>
                <tr>
                  <th>Início</th>
                  <th>Fim</th>
                  <th class="text-right">Produzido</th>
                  <th class="text-right">Perdido</th>
                  <th>Fornecedor</th>
                  <th>Situação</th>
                  <th class="table-acoes-col text-center">Ações</th>
                </tr>
              </thead>
              <tbody id="tbody-apontamentos">
                <tr><td colspan="7" class="text-center text-muted py-3">Nenhum apontamento registrado.</td></tr>
              </tbody>
            </table>
          </div>

          <!-- Entradas -->
          <div class="tab-pane fade" id="tab-entradas" role="tabpanel">
            <div class="form-row align-items-end mb-3" id="form-nova-entrada">
              <div class="col-md-3">
                <label class="modal-label">Quantidade</label>
                <input type="number" step="0.0001" min="0" class="form-control form-control-sm" id="input-entrada-quantidade">
              </div>
              <div class="col-md-5" id="wrap-entrada-fornecedor">
                <label class="modal-label">Fornecedor <span class="text-danger" id="label-entrada-fornecedor-obrig" style="display:none;">*</span></label>
                <select class="form-control form-control-sm select2-fornecedor" id="select-entrada-fornecedor" style="width: 100%;">
                  <option value="">-- Selecione --</option>
                </select>
              </div>
              <div class="col-md-2">
                <button class="btn btn-sm btn-success btn-block" id="btn-add-entrada"><i class="fas fa-plus mr-1"></i> Adicionar</button>
              </div>
            </div>

            <table class="table table-sm table-hover">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Hora</th>
                  <th class="text-right">Quantidade</th>
                  <th>Fornecedor</th>
                  <th>Cód. Barras</th>
                  <th class="table-acoes-col text-center">Ações</th>
                </tr>
              </thead>
              <tbody id="tbody-entradas">
                <tr><td colspan="6" class="text-center text-muted py-3">Nenhuma entrada registrada.</td></tr>
              </tbody>
            </table>
          </div>

          <!-- Paradas -->
          <div class="tab-pane fade" id="tab-paradas" role="tabpanel">
            <div class="form-row align-items-end mb-3">
              <div class="col-md-8">
                <label class="modal-label">Motivo da parada</label>
                <select class="form-control form-control-sm select2-motivo" id="select-parada-motivo" style="width: 100%;">
                  <option value="">-- Selecione um motivo --</option>
                </select>
              </div>
              <div class="col-md-2">
                <button class="btn btn-sm btn-warning btn-block" id="btn-add-parada"><i class="fas fa-pause mr-1"></i> Pausar</button>
              </div>
            </div>

            <table class="table table-sm table-hover">
              <thead>
                <tr>
                  <th>Motivo</th>
                  <th>Início</th>
                  <th>Fim</th>
                  <th>Situação</th>
                  <th class="table-acoes-col text-center">Ações</th>
                </tr>
              </thead>
              <tbody id="tbody-paradas">
                <tr><td colspan="5" class="text-center text-muted py-3">Nenhuma parada registrada.</td></tr>
              </tbody>
            </table>
          </div>

        </div>
      </div>
    </div>

  </div>
</div>

<!-- Modal: Finalizar Apontamento -->
<div class="modal-overlay" id="modal-finalizar-overlay">
  <div class="custom-modal" style="max-width: 560px;">
    <div class="d-flex align-items-center justify-content-between mb-3 border-bottom pb-2">
      <div>
        <h3 class="m-0 font-weight-bold text-dark"><i class="fas fa-flag-checkered text-primary mr-2"></i>Finalizar Apontamento</h3>
        <p class="modal-sub mb-0 mt-1">Informe a quantidade produzida e, se houver, a perda.</p>
      </div>
      <button type="button" class="modal-close-btn" id="btn-x-modal-finalizar" title="Fechar">&times;</button>
    </div>

    <div class="row">
      <div class="col-md-6 mb-2">
        <label class="modal-label">Quantidade produzida</label>
        <input type="number" step="0.0001" min="0" id="input-finalizar-produzido">
      </div>
      <div class="col-md-6 mb-2">
        <label class="modal-label">Quantidade perdida</label>
        <input type="number" step="0.0001" min="0" id="input-finalizar-perdido" value="0">
      </div>
    </div>

    <div class="mb-2" id="wrap-finalizar-fornecedor">
      <label class="modal-label">Fornecedor <span class="text-danger" id="label-finalizar-fornecedor-obrig" style="display:none;">*</span></label>
      <select id="select-finalizar-fornecedor" class="select2-fornecedor" style="width: 100%;">
        <option value="">-- Selecione --</option>
      </select>
    </div>

    <div class="custom-control custom-checkbox mb-2">
      <input type="checkbox" class="custom-control-input" id="chk-finalizar-operacao">
      <label class="custom-control-label" for="chk-finalizar-operacao">Encerrar a operação após este apontamento (desmarque se ainda vai apontar mais tempo nesta etapa)</label>
    </div>

    <div class="modal-actions pt-2 border-top">
      <button class="btn-cancel" id="btn-cancelar-modal-finalizar">Cancelar</button>
      <button class="btn-confirm" id="btn-confirmar-finalizar"><i class="fas fa-check mr-1"></i> Confirmar</button>
    </div>
  </div>
</div>

<!-- Overlay de Carregamento -->
<div id="loading" class="loading-overlay" style="display: none;">
  <div class="loading-content">
    <div class="spinner-white"></div>
    <div class="loading-text">Carregando...</div>
  </div>
</div>

<?= $this->endSection() ?>
