<?php
/**
 * Indicação das etapas de uma ferramenta em passos (Gerador de OPs e Importador de estruturas). Uso:
 *   view('ppcp/includes/etapas', ['etapas' => ['Pedido', 'Ordens', 'Resultado']])
 * O passo atual é marcado por irParaEtapa() de dist/js/ppcp/utils/etapas.js, que também mostra o bloco [data-etapa].
 */
?>
<ol class="tn-etapas" aria-label="Etapas">
    <?php foreach ($etapas as $i => $nome): ?>
        <li class="tn-etapa<?= $i === 0 ? ' atual' : '' ?>" data-passo="<?= $i + 1 ?>"<?= $i === 0 ? ' aria-current="step"' : '' ?>>
            <span class="tn-etapa-numero"><?= $i + 1 ?></span>
            <span class="tn-etapa-nome"><?= esc($nome) ?></span>
        </li>
    <?php endforeach ?>
</ol>
