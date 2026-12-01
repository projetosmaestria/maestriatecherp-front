<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Ações do caixa: sem a permissão o botão aparece e o clique mostra o aviso
$avisosAcoes = ['relatorio' => '156.02'];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigo) => bloqueio_permissao($codigo, 'data-aviso-' . $acao), array_keys($avisosAcoes), $avisosAcoes)));
?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Movimento de caixa/balcão</h1>
                <p>Seu caixa: abertura, saldos, recebimentos e pagamentos do balcão e fechamento</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-movimento-de-caixa-balcao', 'o movimento de caixa/balcão') ?>
                <a <?= bloqueio_permissao('155.01') ?> href="<?= base_url('financial/cash_summary') ?>" class="btn btn-outline-secondary">
                    <i class="fas fa-list mr-1"></i> Resumo de caixa
                </a>
            </div>
        </header>
    </div>
</div>

<div class="content tela tela-meu-caixa" <?= $atributosAvisos ?>>
    <div class="container-fluid" id="mov_conteudo">
        <div class="card"><div class="card-body text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando o seu caixa…</div></div>
    </div>
</div>

<?= $this->endSection() ?>
