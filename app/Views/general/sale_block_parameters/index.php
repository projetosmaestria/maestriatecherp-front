<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<style>
    .tabela-momentos th, .tabela-momentos td { vertical-align: middle; }
    .tabela-momentos td.text-center .custom-control { display: inline-block; }
    .campo-numero { max-width: 11rem; }
    .parametro-linha { padding: .55rem 0; border-bottom: 1px solid var(--borda-suave, #eef0f3); }
    .parametro-linha:last-child { border-bottom: 0; }
    .card-desligado { opacity: .6; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>Parâmetros de bloqueio de vendas</h1>
                <small class="text-muted">O que bloqueia a venda de um cliente e em que etapas. Os casos que podem passar mesmo assim ficam nas
                    <a href="<?= base_url('general/sale_block_exceptions') ?>">Exceções de bloqueio de vendas</a>.</small>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-parametros-de-bloqueio-de-vendas', 'os parâmetros de bloqueio de vendas') ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <p class="text-muted" id="status_parametros">Carregando…</p>
        <form id="form-parametros" novalidate onsubmit="return false" class="d-none">
            <div class="alert alert-info py-2 small d-none" id="aviso_sem_linha">Este banco ainda não tinha os parâmetros de bloqueio: nada era conferido. Ao salvar, os parâmetros passam a valer.</div>
            <p class="ajuda mt-0">Os mesmos parâmetros do SAX desktop: alterar aqui vale também lá. Nos campos de dias e valores, 0 deixa a conferência desligada.</p>

            <div class="row">
                <div class="col-12 col-xl-6" id="coluna_esquerda"></div>
                <div class="col-12 col-xl-6" id="coluna_direita"></div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Quando conferir</h2></div>
                <div class="card-body pb-1">
                    <p class="ajuda mt-0">Em cada etapa da venda: <b>Mensagem</b> só avisa o motivo e deixa continuar; <b>Bloqueio</b> impede continuar (e também mostra a mensagem).</p>
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao tabela-momentos mb-2">
                            <thead><tr><th>Etapa da venda</th><th class="text-center">Mensagem</th><th class="text-center">Bloqueio</th></tr></thead>
                            <tbody id="momentos"></tbody>
                        </table>
                    </div>
                </div>
            </div>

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
