<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php [$rotaRelacionada, $nomeRelacionada, $permissaoRelacionada] = $config['relacionada']; ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1><?= esc($config['titulo']) ?></h1>
                <p><?= esc($config['subtitulo']) ?></p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-recalcular-creditos-e-saldos', 'os recálculos de créditos e saldos') ?>
                <a <?= bloqueio_permissao($permissaoRelacionada) ?> href="<?= base_url($rotaRelacionada) ?>" class="btn btn-outline-secondary"><i class="fas fa-external-link-alt mr-1"></i> <?= esc($nomeRelacionada) ?></a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" id="tela_recalculo" data-tipo="<?= esc($config['api'], 'attr') ?>" data-pessoa="<?= esc($config['pessoa'], 'attr') ?>">
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <?php if ($config['pessoa']): ?>
                        <div class="form-group filtro-largo">
                            <label for="filtro_pessoa_texto"><?= esc($config['pessoa']) ?></label>
                            <div class="input-group">
                                <input type="text" id="filtro_pessoa_texto" class="form-control" readonly placeholder="<?= $config['api'] === 'clientes' ? 'Todos os clientes' : 'Todos os fornecedores' ?>">
                                <input type="hidden" id="filtro_pessoa">
                                <div class="input-group-append">
                                    <button type="button" class="btn btn-outline-secondary" id="btnBuscarPessoa" title="Escolher"><i class="fas fa-search"></i></button>
                                    <button type="button" class="btn btn-outline-secondary d-none" id="btnLimparPessoa" title="Todos"><i class="fas fa-times"></i></button>
                                </div>
                            </div>
                        </div>
                    <?php endif ?>
                    <div class="tela-resumo tn-resumo" id="resumo" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnConferir" class="btn btn-outline-primary"><i class="fas fa-search-dollar mr-1"></i> Conferir de novo</button>
                    </div>
                </form>
                <p class="ajuda mt-0 mb-2" id="explicacao"></p>
                <div class="table-responsive">
                    <table class="table grid-padrao table-sm mb-0" id="grid">
                        <thead></thead>
                        <tbody><tr><td class="text-center text-muted py-4">Conferindo…</td></tr></tbody>
                    </table>
                </div>
            </div>
        </div>

        <div class="barra-acoes">
            <button type="button" class="btn btn-outline-primary" id="btnRecalcularSelecionados" disabled><i class="fas fa-check-square mr-1"></i> Recalcular selecionados <span class="qtd"></span></button>
            <button type="button" class="btn btn-primary" id="btnRecalcularTodos" disabled><i class="fas fa-calculator mr-1"></i> Recalcular todos <span class="qtd"></span></button>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
