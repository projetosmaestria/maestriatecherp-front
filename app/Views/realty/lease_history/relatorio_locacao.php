<?php
/*
 * Corpo do relatório "Histórico da locação" (Lease_history::relatorio), como o relatorioHistoricoLocacoes.fr3 do
 * desktop: a locação (locatário, empresa, situação, vigência e imóveis) e os registros em ordem de data.
 * $dados: resposta de GET /locacao_historico/locacao/:numero/registros.
 */
use App\Controllers\Realty\Lease_history as H;

$l = $dados->locacao ?? null;
$situacoes = ['A' => ['Ativa', 'ativo'], 'I' => ['Inativa', 'inativo'], 'C' => ['Cancelada', 'inativo']];
$imoveis = $l ? implode(', ', array_map(fn($i) => trim((string) $i->nome) ?: 'Imóvel ' . $i->imovel, $l->imoveis ?? [])) : '';
?>
<table class="dados">
    <?php if ($l): ?>
        <tr><td class="rotulo">Locação</td><td><b><?= (int) $l->numero ?></b> · <span class="<?= $situacoes[$l->situacao][1] ?? '' ?>"><?= esc($situacoes[$l->situacao][0] ?? '') ?></span></td></tr>
        <tr><td class="rotulo">Locatário</td><td><?= esc(($l->locatario ? $l->locatario . ' - ' : '') . H::locatario($l)) ?></td></tr>
        <tr><td class="rotulo">Empresa</td><td><?= esc($l->filial . ($l->empresa_nome ? ' - ' . $l->empresa_nome : '')) ?></td></tr>
        <tr><td class="rotulo">Vigência</td><td><?= esc(trim(H::data($l->vigencia_inicial) . ' a ' . H::data($l->vigencia_final), ' a')) ?><?= $l->cancelamento ? ' · cancelada em ' . H::data($l->cancelamento) : '' ?></td></tr>
        <tr><td class="rotulo">Imóveis</td><td><?= esc($imoveis ?: '—') ?></td></tr>
    <?php else: ?>
        <tr><td class="rotulo">Locação</td><td><b><?= (int) $dados->numero ?></b> · <span class="inativo">Contrato excluído</span></td></tr>
    <?php endif ?>
</table>

<?php if (empty($dados->registros)): ?>
    <p class="vazio">Esta locação não tem registros no histórico.</p>
<?php else: ?>
    <table class="lista">
        <thead>
            <tr>
                <th style="width:14%">Data / hora</th>
                <th>Histórico</th>
                <th style="width:11%">Tipo</th>
                <th style="width:14%">Usuário</th>
            </tr>
        </thead>
        <tbody>
            <?php foreach ($dados->registros as $r): ?>
                <tr>
                    <td class="num"><?= H::data($r->data) ?><?= $r->hora ? ' ' . esc($r->hora) : '' ?></td>
                    <td class="texto"><?= esc($r->mensagem) ?></td>
                    <td><?= esc(H::TIPOS[$r->tipo] ?? '') ?></td>
                    <td><?= esc($r->usuario_nome ?: 'Usuário ' . $r->usuario) ?></td>
                </tr>
            <?php endforeach ?>
        </tbody>
    </table>
<?php endif ?>
