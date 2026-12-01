<?php
/**
 * Relatório de CT-e em PDF (desktop: relatorioCTE.fr3): agrupado por empresa, cada CT-e em três linhas (número,
 * emissão, CFOP, transação, situação, tipo, modal, serviço e prestação; carga, início, término e tomador; remetente,
 * destinatário e emitente) e, no rodapé do grupo, a quantidade e o total da prestação de serviço.
 * O término mostra o município de fim (o relatório do desktop repetia o de início).
 * Variável: $dados (API /relatorio_cte/relatorio).
 */
use App\Controllers\General\Cte_report as R;

$porEmpresa = [];
foreach ($dados->linhas as $l) {
    $porEmpresa[$l->empresa][] = $l;
}
$grupos = [];
foreach ($dados->grupos as $g) {
    $grupos[$g->empresa] = $g;
}
?>
<?php foreach ($porEmpresa as $empresa => $linhas): $g = $grupos[$empresa]; ?>
    <div class="cte-grupo">Filial emitente: <?= esc(str_pad((string) $empresa, 3, '0', STR_PAD_LEFT) . ' - ' . $g->empresa_nome) ?></div>
    <table class="cte">
        <thead>
            <tr><th style="width:11%">Número CT-e</th><th style="width:8%">Emissão</th><th style="width:6%">CFOP</th><th style="width:25%">Transação</th><th style="width:10%">Situação</th>
                <th style="width:11%">Tipo</th><th style="width:9%">Modal</th><th style="width:9%">Serviço</th><th class="num" style="width:11%">Prestação (R$)</th></tr>
        </thead>
        <?php foreach ($linhas as $r): $cls = $r->situacao === 'C' ? ' cte-cancelado' : ''; ?>
            <tbody class="cte-bloco">
                <tr class="cte-linha<?= $cls ?>">
                    <td><?= esc(R::numeroCte($r)) ?></td><td><?= R::data($r->emissao) ?></td><td><?= esc($r->cfop) ?></td><td><?= esc($r->transacao) ?></td>
                    <td><?= esc($r->situacao_nome) ?></td><td><?= esc($r->tipo_nome) ?></td><td><?= esc($r->modal_nome) ?></td><td><?= esc($r->servico_nome) ?></td>
                    <td class="num"><?= R::moeda($r->total_prestacao) ?></td>
                </tr>
                <tr class="cte-det<?= $cls ?>">
                    <td colspan="2">Carga: <?= R::moeda($r->total_carga) ?></td>
                    <td colspan="2">Início: <?= esc(R::cidade($r->municipio_inicio_nome, $r->uf_inicio)) ?></td>
                    <td colspan="2">Término: <?= esc(R::cidade($r->municipio_fim_nome, $r->uf_fim)) ?></td>
                    <td colspan="3">Tomador (<?= esc(mb_strtolower($r->tomador_papel_nome)) ?>): <?= esc($r->tomador_nome) ?></td>
                </tr>
                <tr class="cte-det<?= $cls ?>">
                    <td colspan="4">Remetente: <?= esc($r->remetente_nome) ?></td>
                    <td colspan="2">Destinatário: <?= esc($r->destinatario_nome) ?></td>
                    <td colspan="3">Emitente: <?= esc($r->emitente_nome) ?></td>
                </tr>
            </tbody>
        <?php endforeach ?>
        <tbody>
            <tr class="cte-total">
                <td colspan="4">Total de CT-e: <?= (int) $g->quantidade ?></td>
                <td colspan="4" class="num">Total da prestação de serviço:</td>
                <td class="num"><?= R::moeda($g->prestacao) ?></td>
            </tr>
        </tbody>
    </table>
<?php endforeach ?>
<?php if (!$porEmpresa): ?>
    <p>Nenhum CT-e com os filtros escolhidos.</p>
<?php elseif (count($porEmpresa) > 1): ?>
    <table class="cte-geral">
        <tr><td>Total geral: <?= (int) $dados->geral->quantidade ?> CT-e</td><td style="text-align:right">Prestação de serviço: R$ <?= R::moeda($dados->geral->prestacao) ?></td></tr>
    </table>
<?php endif ?>
