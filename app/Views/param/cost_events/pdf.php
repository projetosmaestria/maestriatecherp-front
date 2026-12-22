<?php
/* Relatório de custos e preços por produto. $produtos: [[registro, ...], ...]; $dataHora e $data: formatadores. */
$valor = fn($v) => number_format((float) $v, 2, ',', '.');
?>
<?php foreach ($produtos as $registros): ?>
    <div class="produto"><?= esc($registros[0]->produto . ' - ' . $registros[0]->produto_nome) ?></div>
    <?php foreach (array_chunk($registros, 50) as $bloco): ?>
        <table class="lista">
            <thead>
                <tr>
                    <th style="width: 12%">Data/hora</th>
                    <th style="width: 15%">Tabela</th>
                    <th style="width: 11%">Usuário</th>
                    <th class="direita" style="width: 8%">Custo médio</th>
                    <th class="direita" style="width: 8%">Último custo</th>
                    <th class="direita" style="width: 7%">Comp. margem %</th>
                    <th class="direita" style="width: 6%">LBV %</th>
                    <th class="direita" style="width: 7%">Margem %</th>
                    <th class="direita" style="width: 8%">Preço</th>
                    <th style="width: 18%">Origem</th>
                </tr>
            </thead>
            <tbody>
                <?php foreach ($bloco as $r): ?>
                    <tr>
                        <td><?= esc($dataHora($r->data)) ?></td>
                        <td><?= esc($r->tabela . ' - ' . $r->tabela_nome) ?></td>
                        <td><?= esc($r->usuario_nome) ?></td>
                        <td class="direita"><?= $valor($r->custo_medio) ?></td>
                        <td class="direita"><?= $valor($r->ult_custo) ?></td>
                        <td class="direita"><?= $valor($r->comp_margem) ?></td>
                        <td class="direita"><?= $valor($r->lbv) ?></td>
                        <td class="direita"><?= $valor($r->margem) ?></td>
                        <td class="direita"><?= $valor($r->preco) ?>
                            <?php if ($r->promocao > 0): ?><div class="sub">Promoção <?= $valor($r->promocao) ?><?= $r->valid_prom ? ' até ' . esc($data($r->valid_prom)) : '' ?></div><?php endif ?>
                        </td>
                        <td><?= esc($r->origem_nome) ?><?php if ($r->documento): ?><div class="sub"><?= esc($r->documento) ?></div><?php endif ?></td>
                    </tr>
                <?php endforeach ?>
            </tbody>
        </table>
    <?php endforeach ?>
<?php endforeach ?>
