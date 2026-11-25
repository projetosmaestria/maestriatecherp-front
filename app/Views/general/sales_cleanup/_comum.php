<?php
/*
 * Partes comuns das telas de limpeza (Otimiza Orçamento, Pedido de Venda e Faturamento): estilos, o aviso de exclusão
 * definitiva e a barra de seleção com os botões.
 */
?>
<style>
    .aviso-limpeza { border-left: 4px solid #d33; background: #fdf2f2; padding: .6rem .9rem; border-radius: .25rem; font-size: .875rem; color: #7f1d1d; }
    .selo-bloqueio { display: inline-block; padding: .05rem .45rem; margin: 0 .2rem .15rem 0; border-radius: 1rem; font-size: .72rem; font-weight: 600; background: #fff4e5; color: #9a5b00; }
    .selo-nfe { display: inline-block; padding: .05rem .45rem; border-radius: 1rem; font-size: .72rem; font-weight: 600; background: #e6f0fa; color: #1f5f99; }
    .grade-limpeza tbody tr.bloqueado td { color: #9ca3af; }
    .grade-limpeza td.coluna-marca, .grade-limpeza th.coluna-marca { width: 2.2rem; text-align: center; }
    .barra-selecao { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; margin-bottom: .5rem; }
    .barra-selecao .resumo-selecao { margin-right: auto; font-size: .875rem; }
    .grupo-checks { display: flex; flex-wrap: wrap; gap: .25rem 1rem; padding-top: .35rem; }
</style>
