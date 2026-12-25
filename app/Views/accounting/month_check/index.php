<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Conferência do mês, no visual das telas iniciais (dist/css/telas_iniciais.css). Dados de GET /contabil_conferencia_mes/:bloco e /contabil_fechamento_fiscal.
$avisos = ['xml' => '368.01', 'faturamentos' => '033.01', 'series' => '037.01', 'espelho' => '382.01', 'ciap' => '398.01', 'bloco-k' => '1067.01', 'sped' => '383.01',
    'fechamento-consultar' => '1074.01', 'fechamento-fechar' => '1074.02', 'fechamento-reabrir' => '1074.03'];
?>
<div class="tela-inicial" <?php foreach ($avisos as $chave => $codigo): ?><?= bloqueio_permissao($codigo, 'data-aviso-' . $chave) ?> <?php endforeach ?>>
    <div class="ti-pagina">
        <header class="ti-cabecalho">
            <div class="ti-titulo">
                <h1>Conferência do mês</h1>
                <p>O que falta acertar antes de gerar os SPEDs e fechar o mês</p>
            </div>
            <div class="ti-cabecalho-acoes">
                <?= botao_ajuda('saxweb-conferencia-do-mes', 'a conferência do mês') ?>
            </div>
        </header>

        <section class="ti-filtros-card" aria-label="Mês e empresa">
            <form id="ti_filtros" class="ti-filtros" onsubmit="return false">
                <div class="ti-campo">
                    <label for="ti_mes">Mês</label>
                    <input type="month" id="ti_mes" class="form-control" min="2000-01" max="2099-12">
                </div>
                <div class="ti-campo ti-campo-empresa">
                    <label for="ti_filial">Empresa</label>
                    <select id="ti_filial" class="form-control"></select>
                </div>
                <button type="button" id="ti_atualizar" class="ti-recalcular" title="Conferir de novo" aria-label="Conferir de novo"><i class="fas fa-sync-alt" aria-hidden="true"></i></button>
            </form>
            <div class="ti-resumo" id="ti_resumo" aria-live="polite"></div>
        </section>

        <div id="ti_aviso" class="alert alert-warning ti-aviso d-none" role="alert"></div>
        <div id="cm_fechamento"></div>
        <div id="cm_secoes"></div>

        <p class="ti-rodape">A conferência não altera nada. Os documentos emitidos e a numeração entram pela data de emissão. As notas recebidas, o espelho fiscal e os SPEDs, pela data de saída ou entrada.</p>
    </div>
</div>

<?= $this->endSection() ?>
