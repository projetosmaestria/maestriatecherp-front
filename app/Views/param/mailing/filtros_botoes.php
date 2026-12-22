<?php
/**
 * Resumo e botões da barra de filtros das telas de mala direta.
 * @var bool $mais_filtros true quando a tela tem o painel "Mais filtros"
 */
?>
<div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
<div class="form-group filtro-botoes">
    <?php if ($mais_filtros ?? true): ?>
        <button type="button" id="btnMaisFiltros" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_mais_filtros">
            <i class="fas fa-sliders-h mr-1"></i> Mais filtros <span class="badge badge-primary d-none" id="qtd_mais_filtros"></span>
        </button>
    <?php endif; ?>
    <button type="button" id="btnPesquisar" class="btn btn-primary"><i class="fas fa-search mr-1"></i> Pesquisar</button>
    <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar todos os filtros">
        <i class="fas fa-eraser mr-1"></i> Limpar
    </button>
</div>
