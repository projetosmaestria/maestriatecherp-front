<?php
/**
 * Corpo do PDF de uma ocorrência (Supplier_occurrences::imprimir), dentro do modelo includes/relatorio_pdf.php.
 * $r = GET /fornecedor_ocorrencia/:id/resumo?imprimir=1; $tipo (rótulo com a gravidade) e $situacao do controller.
 * Vai para o fornecedor: não leva a classe, a nota nem as outras ocorrências dele.
 */
$e = fn($t) => esc((string) ($t ?? ''));
$data = fn($d) => $d ? implode('/', array_reverse(explode('-', substr((string) $d, 0, 10)))) : '';
$texto = fn($t, $vazio) => trim((string) $t) !== '' ? nl2br(esc(trim((string) $t))) : '<span class="oc-muted">' . $vazio . '</span>';
$p = $r->pedido_dados ?? null;
$n = $r->nota_dados ?? null;
?>
<table class="oc-tab">
    <tr>
        <th>Fornecedor</th>
        <td colspan="3"><b><?= $e($r->fornecedor_razao ?: $r->fornecedor_nome) ?></b><?= $r->fornecedor_nome && $r->fornecedor_nome !== $r->fornecedor_razao ? ' (' . $e($r->fornecedor_nome) . ')' : '' ?></td>
    </tr>
    <tr>
        <th>CNPJ/CPF</th><td><?= $e($r->fornecedor_documento) ?></td>
        <th>Cidade/UF</th><td><?= $e($r->fornecedor_cidade_uf) ?></td>
    </tr>
    <tr>
        <th>Tipo</th><td><?= $e($tipo) ?></td>
        <th>Data</th><td><?= $data($r->data) ?></td>
    </tr>
    <tr>
        <th>Situação</th><td><?= $e($situacao) ?></td>
        <th>Registrada por</th><td><?= $e($r->usuario_nome) ?></td>
    </tr>
    <?php if (($p && empty($p->restrito)) || ($n && empty($n->restrito))): ?>
        <tr>
            <th><?= $p && empty($p->restrito) && empty($p->pedido) ? 'Orçamento' : 'Pedido de compra' ?></th><td><?= $p && empty($p->restrito) ? $e($p->codigo) : '' ?></td>
            <th>Nota fiscal</th><td><?= $n && empty($n->restrito) ? $e(implode('-', array_filter([$n->serie, $n->numero]))) . ($n->entrada ? ' de ' . $data($n->entrada) : '') : '' ?></td>
        </tr>
    <?php endif ?>
</table>

<h3 class="oc-titulo">Descrição da ocorrência</h3>
<div class="oc-texto"><?= $texto($r->descricao, 'Sem descrição.') ?></div>

<h3 class="oc-titulo">Plano de ação<?= $r->prazo_plano ? ' (prazo: ' . $data($r->prazo_plano) . ')' : '' ?></h3>
<div class="oc-texto"><?= $texto($r->plano_acao, 'A combinar com o fornecedor.') ?></div>

<?php if ($r->situacao === 'E'): ?>
    <h3 class="oc-titulo">Resultado (encerrada em <?= $data($r->encerrada_em) ?>)</h3>
    <div class="oc-texto"><?= $texto($r->resultado, 'Não informado.') ?></div>
<?php else: ?>
    <h3 class="oc-titulo">Resposta do fornecedor</h3>
    <div class="oc-texto oc-resposta"></div>
<?php endif ?>

<table class="oc-assinaturas">
    <tr>
        <td><div class="oc-linha">Responsável pela empresa</div><div class="oc-muted">Data: ____/____/________</div></td>
        <td><div class="oc-linha">Representante do fornecedor</div><div class="oc-muted">Data: ____/____/________</div></td>
    </tr>
</table>
