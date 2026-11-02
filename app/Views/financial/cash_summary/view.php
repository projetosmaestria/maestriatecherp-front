<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Mais ações da sessão: sem a permissão o item aparece e o clique mostra o aviso
$avisosAcoes = [
    'transferir' => '155.02', 'encerrar' => '155.02', 'estornar' => '155.03', 'excluir' => '155.04', 'relatorios' => '155.01',
];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigo) => bloqueio_permissao($codigo, 'data-aviso-' . $acao), array_keys($avisosAcoes), $avisosAcoes)));
?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1 id="caixa_titulo">Caixa <small class="text-muted">sessão <?= esc($id) ?></small></h1>
                <p id="caixa_subtitulo">Carregando…</p>
            </div>
            <div class="tela-acoes" id="caixa_acoes_topo"></div>
        </header>
    </div>
</div>

<div class="content tela" <?= $atributosAvisos ?> data-sessao="<?= esc($id, 'attr') ?>">
    <div class="container-fluid">
        <div class="alert alert-warning d-none" id="caixa_erro" role="alert"></div>

        <div class="card">
            <div class="card-header"><h2 class="card-title">Saldos</h2></div>
            <div class="card-body" id="caixa_saldos">
                <div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando…</div>
            </div>
        </div>

        <div class="card">
            <div class="card-header"><h2 class="card-title">Sessão</h2></div>
            <div class="card-body pb-1" id="caixa_dados"></div>
        </div>

        <div class="secoes-recolhiveis" id="caixa_secoes"></div>
        <div class="secoes-recolhiveis">
            <?= $this->include('includes/historico_alteracoes') ?>
        </div>

        <div class="barra-acoes">
            <a href="<?= base_url('financial/cash_summary') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
            <div class="btn-group dropup">
                <button type="button" class="btn btn-primary dropdown-toggle" data-toggle="dropdown" aria-expanded="false" id="btnMaisAcoesCaixa" disabled>
                    <i class="fas fa-ellipsis-h mr-1"></i> Ações do caixa
                </button>
                <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_acoes_caixa"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
