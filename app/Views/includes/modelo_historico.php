<?php
/*
 * Modelo da seção "Histórico de alterações" para prévias (painel lateral) e janelas montadas no JS:
 * blocoHistorico({ endpoint, parametros }) de public/dist/js/helpers/historico.js copia o modelo com um id próprio.
 * Sem a permissão de Parâmetros > Log de usuário (065.01) o modelo não existe e a seção não aparece.
 */
if (! has_permission('065.01')) {
    return;
}
?>
<template id="modelo_historico_registro">
    <div class="secoes-recolhiveis mt-3"><?= view('includes/historico_alteracoes') ?></div>
</template>
