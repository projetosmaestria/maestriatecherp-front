<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<style>
  .content-wrapper { min-height: calc(100vh - 114px) !important; }
  .scan-card { border-left: 4px solid #375265; }
  .scan-input { font-size: 1.1rem; font-weight: 700; letter-spacing: 0.5px; }
  .info-label { font-size: 0.72rem; color: #6c757d; text-transform: uppercase; font-weight: 700; letter-spacing: 0.4px; }
  .info-value { font-size: 0.95rem; color: #212529; font-weight: 600; }
  #card-op, #card-ops { display: none; }
  .impressora-ok { color: #0f5132; }
  .impressora-erro { color: #842029; }
  .tabela-ops td, .tabela-ops th { vertical-align: middle; }
  .col-check { width: 40px; text-align: center; }
  .situacao-tag { font-size: 0.75rem; padding: 3px 10px; border-radius: 20px; font-weight: 700; background: #e9ecef; color: #495057; }
  .situacao-tag.FINALIZADO { background: #d1e7dd; color: #0f5132; }
  .situacao-tag.EM-ANDAMENTO { background: #cfe2ff; color: #084298; }
  .situacao-tag.PAUSADA { background: #fff3cd; color: #997404; }
  .loading-overlay {
    position: fixed; top: 0; left: 0; width: 100%; height: 100%;
    background: rgba(0, 0, 0, 0.75); z-index: 99999;
    display: flex; justify-content: center; align-items: center;
  }
  .loading-content { text-align: center; color: white; }
  .spinner-white {
    width: 40px; height: 40px; border: 4px solid rgba(255,255,255,0.3); border-top-color: #fff;
    border-radius: 50%; animation: giro 0.8s linear infinite; margin: 0 auto 12px;
  }
  @keyframes giro { to { transform: rotate(360deg); } }
</style>

<div class="content-header">
  <div class="container-fluid">
    <div class="row mb-2">
      <div class="col-sm-6">
        <h1 class="m-0">Etiquetas</h1>
      </div>
      <div class="col-sm-6">
        <ol class="breadcrumb float-sm-right">
          <li class="breadcrumb-item"><a href="<?= base_url('modulos') ?>">Módulos</a></li>
          <li class="breadcrumb-item"><a href="<?= base_url('ppcp/dashboard') ?>">PPCP</a></li>
          <li class="breadcrumb-item active">Etiquetas</li>
        </ol>
      </div>
    </div>
  </div>
</div>

<div class="content">
  <div class="container-fluid">

    <!-- Impressora da célula do usuário -->
    <div class="alert alert-light border" id="aviso-impressora">
      <i class="fas fa-print mr-1"></i> <span id="texto-impressora">Consultando a impressora da sua célula...</span>
    </div>

    <!-- Busca da ordem de produção -->
    <div class="card scan-card">
      <div class="card-body">
        <label for="input-codigo" class="font-weight-bold"><i class="fas fa-qrcode mr-1"></i> ID da produção (ou código de barras de uma operação da OP)</label>
        <div class="input-group">
          <input type="text" id="input-codigo" class="form-control scan-input" placeholder="Leia o QR da ordem, digite o ID da produção ou bipe a operação e pressione Enter..." autocomplete="off">
          <div class="input-group-append">
            <button class="btn btn-primary" type="button" id="btn-buscar"><i class="fas fa-search mr-1"></i> Abrir OP</button>
            <button class="btn btn-outline-secondary" type="button" id="btn-limpar" title="Limpar"><i class="fas fa-times"></i></button>
          </div>
        </div>
      </div>
    </div>

    <!-- Dados da OP -->
    <div class="card" id="card-op">
      <div class="card-body">
        <div class="row">
          <div class="col-md-3 mb-2"><div class="info-label">Ordem de produção</div><div class="info-value" id="op-id">-</div></div>
          <div class="col-md-2 mb-2"><div class="info-label">Cód. produção</div><div class="info-value" id="op-cod">-</div></div>
          <div class="col-md-4 mb-2"><div class="info-label">Produto</div><div class="info-value" id="op-produto">-</div></div>
          <div class="col-md-3 mb-2"><div class="info-label">Cliente</div><div class="info-value" id="op-cliente">-</div></div>
          <div class="col-md-3 mb-2"><div class="info-label">OS</div><div class="info-value" id="op-os">-</div></div>
        </div>
        <a class="btn btn-sm btn-outline-primary" id="link-op" href="#" target="_blank" rel="noopener"><i class="fas fa-external-link-alt mr-1"></i> Ver a OP completa</a>
      </div>
    </div>

    <!-- Impressão da etiqueta da OP -->
    <div class="card" id="card-ops">
      <div class="card-header">
        <h3 class="card-title">Etiqueta da OP</h3>
      </div>
      <div class="card-body">
        <div class="small text-muted mb-3">Etiqueta da ordem de produção/produto (não por etapa), com o produto, o cliente, a OS e a OP. O código de barras é o ID da produção.</div>

        <!-- Álbuns da pasta de produção (aparece só quando a OP tem álbuns no servidor) -->
        <div id="bloco-albuns" class="mb-3" style="display:none;">
          <div class="font-weight-bold mb-1"><i class="fas fa-images mr-1"></i> Esta OP tem álbuns. O que imprimir?</div>
          <div class="small text-muted mb-2" id="resumo-albuns"></div>
          <div class="custom-control custom-radio mb-1">
            <input type="radio" class="custom-control-input" id="modo-op" name="modo-impressao" value="op" checked>
            <label class="custom-control-label" for="modo-op">Uma etiqueta da OP (sem álbum)</label>
          </div>
          <div class="custom-control custom-radio mb-1">
            <input type="radio" class="custom-control-input" id="modo-albuns" name="modo-impressao" value="albuns">
            <label class="custom-control-label" for="modo-albuns" id="txt-modo-albuns">Uma etiqueta por álbum</label>
          </div>
          <div class="custom-control custom-radio mb-1">
            <input type="radio" class="custom-control-input" id="modo-album" name="modo-impressao" value="album">
            <label class="custom-control-label" for="modo-album">Um álbum específico</label>
          </div>
          <div id="sub-album" class="ml-4 mb-2" style="display:none;">
            <select id="select-album" class="form-control form-control-sm mb-2" style="max-width: 320px;" aria-label="Álbum"></select>
            <div class="custom-control custom-radio mb-1">
              <input type="radio" class="custom-control-input" id="sub-so-album" name="sub-album" value="album" checked>
              <label class="custom-control-label" for="sub-so-album">Só a etiqueta do álbum</label>
            </div>
            <div class="custom-control custom-radio">
              <input type="radio" class="custom-control-input" id="sub-arquivos" name="sub-album" value="arquivos_album">
              <label class="custom-control-label" for="sub-arquivos" id="txt-sub-arquivos">Uma etiqueta por arquivo do álbum</label>
            </div>
          </div>
          <div class="custom-control custom-radio mb-1">
            <input type="radio" class="custom-control-input" id="modo-arquivos" name="modo-impressao" value="arquivos_todos">
            <label class="custom-control-label" for="modo-arquivos" id="txt-modo-arquivos">Uma etiqueta por arquivo de todos os álbuns</label>
          </div>
        </div>
        <div class="form-row align-items-end">
          <div class="form-group col-6 col-md-2 mb-2">
            <label for="input-copias" class="small mb-1">Cópias de cada etiqueta</label>
            <input type="number" id="input-copias" class="form-control" min="1" max="500" value="1">
          </div>
          <div class="form-group col-6 col-md-3 mb-2">
            <label for="select-linguagem" class="small mb-1">Tipo de impressora</label>
            <select id="select-linguagem" class="form-control">
              <option value="ZPL">Zebra (ZPL)</option>
              <option value="ESCPOS">Epson (ESC/POS)</option>
              <option value="PPLA">Argox (PPLA)</option>
            </select>
          </div>
          <div class="form-group col-12 col-md-4 mb-2">
            <button type="button" class="btn btn-success btn-block" id="btn-imprimir"><i class="fas fa-print mr-1"></i> Imprimir etiqueta</button>
          </div>
        </div>
      </div>
    </div>

    <!-- Histórico da sessão -->
    <div class="card" id="card-historico" style="display:none;">
      <div class="card-header"><h3 class="card-title">Impressões desta tela</h3></div>
      <ul class="list-group list-group-flush" id="lista-historico"></ul>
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
