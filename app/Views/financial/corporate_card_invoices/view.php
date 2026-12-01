<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Atalhos montados no JS (lançamentos da grid e conferência): sem a permissão aparecem e o clique mostra o aviso
$avisos = ['fechar' => '1035.07', 'pagar' => '1035.08', 'conferir' => '1035.09', 'compra' => '1035.01', 'titulo' => '115.01'];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigo) => bloqueio_permissao($codigo, 'data-aviso-' . $acao), array_keys($avisos), $avisos)));
?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1 id="titulo_fatura">Fatura <small class="text-muted">nº <?= esc($id) ?></small></h1>
                <p id="subtitulo_fatura">Carregando…</p>
            </div>
            <div class="tela-acoes">
                <div id="selo_situacao" class="align-self-center"></div>
                <div class="btn-group" role="group" aria-label="Outras faturas do cartão">
                    <a href="#" class="btn btn-outline-secondary disabled" id="btnAnterior" title="Fatura anterior"><i class="fas fa-chevron-left"></i><span class="d-none d-md-inline ml-1">Anterior</span></a>
                    <a href="#" class="btn btn-outline-secondary disabled" id="btnSeguinte" title="Fatura seguinte"><span class="d-none d-md-inline mr-1">Seguinte</span><i class="fas fa-chevron-right"></i></a>
                </div>
                <a <?= bloqueio_permissao('1035.05') ?> href="<?= base_url('financial/corporate_card_invoices/pdf/' . $id) ?>" target="_blank" rel="noopener" class="btn btn-outline-secondary" id="btnPdf">
                    <i class="fas fa-file-pdf mr-1 text-danger"></i> PDF da fatura
                </a>
            </div>
        </header>
    </div>
</div>

<div class="content tela" <?= $atributosAvisos ?> data-fatura="<?= esc($id) ?>">
    <div class="container-fluid">
        <div class="alert alert-light border d-none" id="aviso_restrito" role="status">
            <i class="fas fa-lock mr-1"></i> Você vê só os lançamentos em que é o portador. Para ver os de todos, peça a liberação de
            "Ver compras de todos os portadores" (1035.10). Os totais são da fatura inteira.
        </div>

        <section class="card" aria-label="Resumo da fatura">
            <div class="card-header"><h2 class="card-title">Resumo</h2></div>
            <div class="card-body pb-1">
                <div class="row" id="cards_totais"><div class="col-12 text-muted mb-3"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando…</div></div>
            </div>
        </section>

        <section class="card" aria-label="Lançamentos da fatura">
            <div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                <h2 class="card-title mb-0">Lançamentos</h2>
                <button type="button" class="btn btn-sm btn-outline-primary d-none" id="btnLancarAvulso" <?= bloqueio_permissao('1035.07') ?>>
                    <i class="fas fa-plus mr-1"></i> Encargo, tarifa ou estorno
                </button>
            </div>
            <div class="card-body">
                <div id="itens_fatura"></div>
            </div>
        </section>

        <section class="card" id="secao_conferencia" aria-label="Conferência com o arquivo do banco">
            <div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                <h2 class="card-title mb-0">Conferência com o arquivo do banco</h2>
                <div class="d-flex flex-wrap align-items-center" style="gap:.5rem">
                    <div class="custom-control custom-checkbox">
                        <input type="checkbox" class="custom-control-input" id="conf_inverter">
                        <label class="custom-control-label small" for="conf_inverter" title="Marque se o arquivo do seu banco traz as compras com valor negativo">Compras negativas no arquivo</label>
                    </div>
                    <button type="button" class="btn btn-sm btn-outline-primary" id="btnImportarArquivo" <?= bloqueio_permissao('1035.09') ?>>
                        <i class="fas fa-file-upload mr-1"></i> Importar OFX ou CSV
                    </button>
                    <input type="file" id="conf_arquivo" class="d-none" accept=".ofx,.csv,.txt,text/csv">
                </div>
            </div>
            <div class="card-body" id="conferencia">
                <p class="text-muted mb-0">Carregando…</p>
            </div>
        </section>

        <div class="secoes-recolhiveis">
            <?= $this->include('includes/historico_alteracoes') ?>
        </div>

        <div class="barra-acoes">
            <a href="<?= base_url('financial/corporate_card_invoices') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
            <button type="button" class="btn btn-outline-danger d-none" id="btnEstornar" <?= bloqueio_permissao('1035.08') ?>><i class="fas fa-undo mr-1"></i> Estornar pagamento</button>
            <button type="button" class="btn btn-outline-secondary d-none" id="btnReabrir" <?= bloqueio_permissao('1035.07') ?>><i class="fas fa-lock-open mr-1"></i> Reabrir</button>
            <button type="button" class="btn btn-primary d-none" id="btnFechar" <?= bloqueio_permissao('1035.07') ?>><i class="fas fa-lock mr-1"></i> Fechar fatura</button>
            <button type="button" class="btn btn-primary d-none" id="btnPagar" <?= bloqueio_permissao('1035.08') ?>><i class="fas fa-hand-holding-usd mr-1"></i> Pagar fatura</button>
        </div>
    </div>
</div>
<?= $this->endSection() ?>
