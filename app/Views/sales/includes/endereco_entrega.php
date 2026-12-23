<?php
/*
 * Endereço de entrega do orçamento, da OS e do pedido (general/sales/utils/endereco_entrega.js): resumo e botão "Alterar".
 * Orçamento e OS em aberto exigem a 017.32; pedido aprovado, a 019.29. Contrato não tem (vale o endereço do cliente).
 * Usa $registro (GET /pedidos_venda/:id), $tipoVenda, $edicao e $ver de quem inclui.
 */
if ((string) ($tipoVenda ?? '1') === '4') {
    return;
}
$entregaVer = !empty($ver);
$entrega = [];
foreach (['cep' => 'cep', 'endereco' => 'endereco', 'numero' => 'numero', 'complemento' => 'complemento', 'bairro' => 'bairro', 'cidade' => 'cidade', 'estado' => 'uf'] as $campo => $origem) {
    $entrega[$campo] = trim((string) ($registro->{'entrega_' . $origem} ?? ''));
}
$linhaRua = implode(', ', array_filter([$entrega['endereco'], $entrega['numero'], $entrega['complemento']], 'strlen'));
$cidadeUf = implode('/', array_filter([$entrega['cidade'], $entrega['estado']], 'strlen'));
$resumoEntrega = implode(' · ', array_filter([$linhaRua, $entrega['bairro'], $cidadeUf, $entrega['cep'] !== '' ? 'CEP ' . $entrega['cep'] : ''], 'strlen'));
$permissaoEntrega = ($edicao ?? '') === 'dados_gerais' ? '019.29' : '017.32';
?>
<div class="form-group" id="endereco_entrega" data-endereco="<?= esc(json_encode($entrega), 'attr') ?>">
    <label for="btnEnderecoEntrega">Endereço de entrega</label>
    <div class="d-flex flex-wrap align-items-center" style="gap: .5rem 1rem">
        <span id="endereco_entrega_resumo" style="overflow-wrap: anywhere"><?= $resumoEntrega !== '' ? esc($resumoEntrega) : (isset($registro) ? 'Sem endereço de entrega.' : 'Escolha o cliente para ver o endereço.') ?></span>
        <?php if (!$entregaVer): ?>
            <button type="button" id="btnEnderecoEntrega" class="btn btn-outline-secondary btn-sm" data-livre-aprovado="1" <?= bloqueio_permissao($permissaoEntrega) ?>><i class="fas fa-map-marker-alt mr-1" aria-hidden="true"></i>Alterar endereço</button>
        <?php endif ?>
    </div>
    <small class="ajuda d-block" id="endereco_entrega_origem"></small>
</div>
