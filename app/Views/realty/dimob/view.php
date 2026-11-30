<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>Consulta Dimob <small class="text-muted" id="dimob_ano"></small></h1>
                <small class="text-muted" id="dimob_subtitulo">Carregando...</small>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('462.01', 'data-aviso-informe') ?> <?= bloqueio_permissao('462.02', 'data-aviso-alterar') ?>
    <?= bloqueio_permissao('002.01', 'data-aviso-proprietario') ?> <?= bloqueio_permissao('001.01', 'data-aviso-locatario') ?>
    <?= bloqueio_permissao('458.01', 'data-aviso-ordem') ?>>
    <div class="container-fluid">
        <input type="hidden" id="id" value="<?= esc($id) ?>">

        <div class="card" id="card_par">
            <div class="card-header d-flex flex-wrap justify-content-between align-items-center" style="gap:.5rem">
                <h2 class="card-title mb-0">Proprietário × locatário</h2>
                <div class="btn-group" id="menu_par"></div>
            </div>
            <div class="card-body">
                <div class="row">
                    <div class="col-12 col-lg-6 mb-3 mb-lg-0" id="resultado_par"><p class="text-muted mb-0">Carregando...</p></div>
                    <div class="col-12 col-lg-6" id="resultado_totais"></div>
                </div>
            </div>
        </div>

        <div class="card" id="card_meses">
            <div class="card-header"><h2 class="card-title mb-0">Meses do movimento <small class="text-muted" id="meses_qtd"></small></h2></div>
            <div class="card-body">
                <p class="small text-muted mb-2">Clique num mês para ver os recebimentos, a taxa de administração e o imposto que formaram os valores e, se precisar, alterar os valores do mês.</p>
                <div id="meses_lista"><p class="text-muted mb-0">Carregando...</p></div>
            </div>
        </div>

        <div class="card d-none" id="card_mes">
            <div class="card-header d-flex flex-wrap justify-content-between align-items-center" style="gap:.5rem">
                <h2 class="card-title mb-0" id="mes_titulo">Mês</h2>
                <button type="button" class="btn btn-outline-primary btn-sm" id="btn_alterar_mes" <?= bloqueio_permissao('462.02') ?>>
                    <i class="fas fa-pen mr-1"></i> Alterar valores do mês
                </button>
            </div>
            <div class="card-body">
                <ul class="nav nav-tabs mb-3" role="tablist" id="abas_mes">
                    <li class="nav-item"><a class="nav-link active" href="#" id="aba_recebimentos" data-detalhe="recebimentos" role="tab">Recebimentos</a></li>
                    <li class="nav-item"><a class="nav-link" href="#" id="aba_taxa" data-detalhe="taxa" role="tab">Taxa de administração</a></li>
                    <li class="nav-item"><a class="nav-link" href="#" id="aba_imposto" data-detalhe="imposto" role="tab">Imposto</a></li>
                </ul>
                <div id="detalhe_mes" aria-live="polite"></div>
            </div>
        </div>

        <div class="card" id="card_notas">
            <div class="card-header"><h2 class="card-title mb-0">Notas fiscais do proprietário no ano</h2></div>
            <div class="card-body">
                <p class="small text-muted mb-2">Notas de serviço (taxa de administração) emitidas para o proprietário, somadas por mês. Clique num mês para ver as notas.</p>
                <div id="notas_lista"><p class="text-muted mb-0">Carregando...</p></div>
                <div id="notas_mes" class="mt-3"></div>
            </div>
        </div>

        <div class="secoes-recolhiveis mt-3">
            <?= $this->include('includes/historico_alteracoes') ?>
        </div>

        <!-- Barra de ações: fica fixa no rodapé enquanto a tela rola -->
        <div class="barra-acoes">
            <a href="<?= base_url('realty/dimob') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
            <button type="button" id="btn_informe" class="btn btn-primary" <?= bloqueio_permissao('462.01') ?>><i class="fas fa-file-invoice mr-1"></i> Informe de rendimentos</button>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
