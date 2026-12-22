<?php
/**
 * Cartão da lista das telas de mala direta. As colunas são montadas pelo JS (helpers/mala_direta/grid.js).
 * @var string      $instrucao   texto antes da primeira pesquisa
 * @var string|null $acrescentar texto do botão de linha avulsa (sem ele, o botão não aparece)
 */
?>
<div class="card tn-card-grid">
    <div class="card-body">
        <div class="d-flex flex-wrap align-items-center justify-content-between mb-2" style="gap:.5rem">
            <div class="small text-muted" id="mala_resumo" aria-live="polite"><?= esc($instrucao) ?></div>
            <div class="d-flex flex-wrap" style="gap:.5rem">
                <?php if (!empty($acrescentar)): ?>
                    <button type="button" id="btnAcrescentar" class="btn btn-sm btn-outline-secondary">
                        <i class="fas fa-plus mr-1"></i> <?= esc($acrescentar) ?>
                    </button>
                <?php endif; ?>
                <button type="button" id="btnPreencherMarcados" class="btn btn-sm btn-outline-secondary" disabled title="Preenche de uma vez as colunas digitadas dos marcados">
                    <i class="fas fa-fill-drip mr-1"></i> Preencher marcados
                </button>
                <button type="button" id="btnRemoverMarcados" class="btn btn-sm btn-outline-danger" disabled title="Tira os marcados da lista">
                    <i class="fas fa-trash-alt mr-1"></i> Remover marcados
                </button>
            </div>
        </div>
        <div class="table-responsive">
            <table id="grid-mala" class="table table-sm table-hover table-striped w-100 text-nowrap"></table>
        </div>
    </div>
</div>
