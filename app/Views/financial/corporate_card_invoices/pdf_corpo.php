<?php
/*
 * Corpo do PDF da fatura do cartão corporativo (dentro de includes/relatorio_pdf.php, que põe o cabeçalho com a logo e os
 * dados da empresa, o título, a emissão e a numeração das páginas). Variáveis: $f (GET /cartao_corporativo/faturas/:id),
 * $cartao, $nomeCartao, $situacao, $tipos, $data, $moeda, $competencia.
 */
$t = $f->totais ?? (object) [];
$titulo = $f->titulo_dados ?? null;
$valorItem = fn($v) => ((float) $v < 0 ? '<span class="neg">' : '<span>') . esc($moeda($v)) . '</span>';
?>
<table class="fat-resumo">
    <tr>
        <td><div class="rot">Cartão</div><div class="val"><?= esc($nomeCartao) ?></div><?php if (!empty($cartao->bandeira)): ?><div class="rot"><?= esc($cartao->bandeira) ?></div><?php endif ?></td>
        <td><div class="rot">Competência</div><div class="val"><?= esc($competencia($f->competencia)) ?></div></td>
        <td><div class="rot">Período das compras</div><div class="val"><?= esc($data($f->inicio)) ?> a <?= esc($data($f->fechamento)) ?></div></td>
        <td><div class="rot">Vencimento</div><div class="val"><?= esc($data($f->vencimento)) ?></div></td>
        <td><div class="rot">Situação</div><div class="val"><?= esc($situacao) ?></div></td>
    </tr>
    <tr>
        <td><div class="rot">Compras e parcelas</div><div class="val"><?= esc($moeda($t->compras ?? 0)) ?></div></td>
        <td><div class="rot">Encargos</div><div class="val"><?= esc($moeda($t->encargos ?? 0)) ?></div></td>
        <td><div class="rot">Tarifas e anuidade</div><div class="val"><?= esc($moeda($t->tarifas ?? 0)) ?></div></td>
        <td><div class="rot">Estornos e créditos</div><div class="val"><?= $valorItem($t->creditos ?? 0) ?></div></td>
        <td><div class="rot">Saldo anterior</div><div class="val"><?= esc($moeda($t->saldo_anterior ?? 0)) ?></div></td>
    </tr>
    <tr>
        <td><div class="rot">Total da fatura</div><div class="val"><?= esc($moeda($f->total ?? 0)) ?></div></td>
        <td><div class="rot">Pago</div><div class="val"><?= esc($moeda($f->pago ?? 0)) ?></div><?php if ($titulo && !empty($titulo->data_pagamento)): ?><div class="rot">em <?= esc($data($titulo->data_pagamento)) ?></div><?php endif ?></td>
        <td><div class="rot">Saldo levado</div><div class="val"><?= esc($moeda($f->saldo_levado ?? 0)) ?></div><?php if ((float) ($f->saldo_levado ?? 0) > 0 && !empty($f->seguinte)): ?><div class="rot">para a fatura <?= esc($competencia($f->seguinte->competencia)) ?></div><?php endif ?></td>
        <td colspan="2"><div class="rot">Título no contas a pagar</div><div class="val"><?= $titulo ? esc($titulo->codigo . ' - ' . ($titulo->documento ?? '')) : '—' ?></div></td>
    </tr>
</table>

<?php if (!empty($f->itens_restritos)): ?>
    <div class="fat-aviso">Só aparecem os lançamentos em que você é o portador (falta a permissão "Ver compras de todos os portadores", 1035.10). Os totais são da fatura inteira.</div>
<?php endif ?>

<table class="lista">
    <thead>
        <tr>
            <th style="width: 9%">Data</th>
            <th style="width: 13%">Tipo</th>
            <th style="width: 35%">Descrição</th>
            <th style="width: 20%">Portador</th>
            <th style="width: 9%">Parcela</th>
            <th style="width: 14%" class="num">Valor</th>
        </tr>
    </thead>
    <tbody>
        <?php foreach ($f->itens as $i): ?>
            <tr>
                <td><?= esc($data($i->data)) ?></td>
                <td><?= esc($tipos[$i->tipo] ?? $i->tipo) ?><?php if (!empty($i->encargo_nome)): ?><div class="sub"><?= esc($i->encargo_nome) ?></div><?php endif ?></td>
                <td><?= esc($i->descricao) ?><?php if (!empty($i->loja)): ?><div class="sub"><?= esc($i->loja) ?><?= !empty($i->plano_nome) ? ' · ' . esc($i->plano_nome) : '' ?></div><?php endif ?></td>
                <td><?= esc($i->portador_nome ?? '') ?></td>
                <td><?= (int) ($i->parcelas ?? 1) > 1 ? esc($i->parcela . '/' . $i->parcelas) : '' ?></td>
                <td class="num"><?= $valorItem($i->valor) ?></td>
            </tr>
        <?php endforeach ?>
        <?php if (empty($f->itens)): ?>
            <tr><td colspan="6" style="text-align:center; padding: 16px">Nenhum lançamento nesta fatura.</td></tr>
        <?php endif ?>
        <tr>
            <td colspan="5"><strong>Total da fatura</strong></td>
            <td class="num"><strong><?= esc($moeda($f->total ?? 0)) ?></strong></td>
        </tr>
    </tbody>
</table>
