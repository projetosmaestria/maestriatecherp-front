<?php
/**
 * Ficha do contrato de administração (corpo do relatório padrão includes/relatorio_pdf.php): dados do contrato,
 * imóvel, vigência, valores, nota de serviço e proprietários do repasse. $c contrato, $proprietarios repasse.
 */
$v = fn($t) => esc(trim((string) ($t ?? '')));
$num = fn($n) => number_format((float) $n, 2, ',', '.');
$data = fn($d) => $d ? date('d/m/Y', strtotime(substr((string) $d, 0, 10))) : '—';
$situacao = ['A' => 'Ativo', 'I' => 'Inativo', 'C' => 'Cancelado'][$c->situacao] ?? '';
$linha = fn($rotulo, $valor) => '<tr><td class="rotulo">' . $rotulo . '</td><td>' . ($valor !== '' ? $valor : '—') . '</td></tr>';
?>
<div class="secao">Contrato</div>
<table class="ficha" width="100%">
    <?= $linha('Número', (int) $c->codigo) ?>
    <?= $linha('Empresa', $v($c->filial . ($c->empresa_nome ? ' - ' . $c->empresa_nome : ''))) ?>
    <?= $linha('Situação', $situacao . ($c->data_cancelamento ? ' em ' . $data($c->data_cancelamento) : '')) ?>
    <?= $linha('Imóvel', $v($c->imovel . ' - ' . $c->imovel_nome) . ' · área interna ' . $num($c->imovel_area ?? 0) . ' m²') ?>
    <?= $linha('Vigência', $data($c->vigencia_inicial) . ' a ' . $data($c->vigencia_final) . ' (' . (int) $c->duracao . ' ano' . ((int) $c->duracao === 1 ? '' : 's') . ')') ?>
    <?= $linha('Valor do aluguel', 'R$ ' . $num($c->valor_aluguel)) ?>
    <?= $linha('% taxa de administração do 13º', $num($c->perc_taxa_adm13) . '%') ?>
    <?= $linha('Aluguel garantido', $c->aluguel_garantido === 'S' ? 'Sim' : 'Não') ?>
    <?php if (!empty($c->data_duplicacao)): ?><?= $linha('Duplicado (renovado) em', $data($c->data_duplicacao)) ?><?php endif ?>
    <?= $linha('Cadastro / última alteração', $data($c->data_cadastro) . ' / ' . $data($c->data_alteracao)) ?>
</table>

<?php if (!empty($c->locacao)): ?>
    <div class="secao">Locação ativa do imóvel</div>
    <table class="ficha" width="100%">
        <?= $linha('Locatário', $v($c->locacao->locatario_nome) . ($c->locacao->locatario_fantasia ? ' (' . $v($c->locacao->locatario_fantasia) . ')' : '')) ?>
        <?= $linha('Contrato de locação', (int) $c->locacao->codigo . ' · ' . $data($c->locacao->inicio) . ' a ' . $data($c->locacao->fim) . ' · R$ ' . $num($c->locacao->valor)) ?>
    </table>
<?php endif ?>

<div class="secao">Proprietários (repasse do aluguel)</div>
<table class="lista" width="100%">
    <thead>
        <tr><th width="40%">Proprietário</th><th width="20%">CPF/CNPJ</th><th class="num direita" width="10%">Quota</th><th class="num direita" width="10%">Taxa adm.</th><th width="10%">Principal</th><th width="10%">Repasse</th></tr>
    </thead>
    <tbody>
        <?php foreach ($proprietarios as $p): ?>
            <tr>
                <td><?= (int) $p->fornecedor ?> - <?= $v($p->nome) ?><?= $p->fantasia && strcasecmp($p->fantasia, $p->nome) ? '<br><small>' . $v($p->fantasia) . '</small>' : '' ?></td>
                <td><?= $v($p->cnpj) ?></td>
                <td class="num direita"><?= $num($p->quota) ?>%</td>
                <td class="num direita"><?= $num($p->taxa_adm) ?>%</td>
                <td><?= $p->principal === 'S' ? 'Sim' : '' ?></td>
                <td><?= ($p->repassar ?? 'S') === 'N' ? 'Não' : 'Sim' ?></td>
            </tr>
        <?php endforeach ?>
        <?php if (!$proprietarios): ?><tr><td colspan="6">Nenhum proprietário na lista de repasse.</td></tr><?php endif ?>
    </tbody>
</table>

<div class="secao">Nota de serviço</div>
<table class="ficha" width="100%">
    <?= $linha('Item da lista de serviços', $c->item_servico ? $v(($c->item_servico_codigo ?: $c->item_servico) . ' - ' . $c->item_servico_descricao) : '') ?>
    <?= $linha('Tributação do município', $v($c->tributacao_municipio)) ?>
    <?= $linha('Item NBS', $c->item_servico_nbs ? $v(($c->item_servico_nbs_codigo ?: $c->item_servico_nbs) . ' - ' . $c->item_servico_nbs_descricao) : '') ?>
</table>
