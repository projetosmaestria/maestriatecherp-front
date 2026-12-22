<?php
/**
 * Cartão do resultado dos relatórios (dist/js/editora/relatorio.js).
 * @var string $instrucao texto antes da primeira pesquisa
 */
?>
<section class="card tn-card-grid" aria-label="Resultado">
    <div class="card-body p-3">
        <div class="small text-muted mb-2" id="relatorio_resumo" aria-live="polite"><?= esc($instrucao) ?></div>
        <div id="relatorio_resultado"></div>
    </div>
</section>
