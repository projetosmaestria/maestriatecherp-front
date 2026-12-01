<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>Parâmetros do sistema</h1>
                <small class="text-muted">Valem para todas as empresas. Os parâmetros de cada empresa ficam em <a href="<?= base_url('param/companies') ?>">Empresas</a> &gt; Parâmetros da empresa.</small>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-parametros-do-sistema', 'os parâmetros do sistema') ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao($permissoes['sistema'], 'data-aviso-sistema') ?>>
    <div class="container-fluid">
        <div class="tela-filtros mb-3">
            <div class="filtro-largo">
                <label for="busca_parametro">Buscar parâmetro</label>
                <div class="campo-busca-icone">
                    <i class="fas fa-search" aria-hidden="true"></i>
                    <input type="search" id="busca_parametro" class="form-control" autocomplete="off" placeholder="Ex.: vendedor, crédito, CPF, endereço">
                </div>
            </div>
        </div>
        <p class="text-muted" id="parametros_status">Carregando…</p>
        <p class="text-muted d-none" id="busca_vazia">Nenhum parâmetro encontrado com essa busca.</p>

        <form id="form-parametros" novalidate onsubmit="return false" class="d-none">
            <p class="ajuda mt-0">Os mesmos parâmetros do SAX desktop (Parâmetros do sistema): alterar aqui vale também lá. Alterar exige a permissão Parâmetros do sistema (076.01).</p>
            <div id="assuntos"></div>

            <div class="secoes-recolhiveis">
                <?= $this->include('includes/historico_alteracoes') ?>
            </div>

            <div class="barra-acoes">
                <button type="button" class="btn btn-outline-secondary" id="btn_desfazer"><i class="fas fa-undo mr-1"></i> Desfazer</button>
                <button type="button" class="btn btn-primary" id="btn_salvar"><i class="fas fa-save mr-1"></i> Salvar</button>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
