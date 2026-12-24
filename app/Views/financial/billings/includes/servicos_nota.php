<?php /* Serviços da nota de entrada (utils/servicos_nota.js), nas telas de computador e de celular. Aparece quando a transação aceita serviço */
$retencao = static function (string $chave, string $rotulo, bool $digita) { ?>
    <div class="col-12 col-md-6 col-xl-3 mb-2">
        <div class="d-flex justify-content-between align-items-center mb-1" style="min-height: 2.25rem">
            <?php if ($digita): ?>
                <label for="ret_<?= $chave ?>_valor" class="mb-0 font-weight-bold"><?= $rotulo ?></label>
                <input type="text" class="form-control form-control-sm text-right" id="ret_<?= $chave ?>_valor" inputmode="decimal" autocomplete="off" placeholder="0,00" style="max-width: 7rem">
            <?php else: ?>
                <span class="font-weight-bold"><?= $rotulo ?></span>
                <span class="grid-numero" id="ret_<?= $chave ?>_texto">R$ 0,00</span>
            <?php endif ?>
        </div>
        <div class="custom-control custom-checkbox">
            <input type="checkbox" class="custom-control-input" id="ret_<?= $chave ?>">
            <label class="custom-control-label font-weight-normal" for="ret_<?= $chave ?>">Descontar do total</label>
        </div>
    </div>
<?php }; ?>
<div class="card itens-card parametro_campo d-none" id="campo_bloco_servicos">
    <div class="card-header d-flex flex-wrap align-items-center">
        <h2 class="card-title mr-auto">Serviços <span class="badge badge-light border ml-1" id="servicos_count">0</span></h2>
        <?php /* Só na transação sem produtos: nas outras, o botão do quadro Produtos traz os dois */ ?>
        <button type="button" class="btn btn-sm btn-outline-primary mr-2 d-none" id="btn-pedido-servicos" title="Trazer os serviços de um ou mais pedidos de compra do fornecedor"><i class="fas fa-file-import mr-1"></i> Pedido de compra</button>
        <button type="button" class="btn btn-sm btn-outline-primary mr-2" id="btn-importar-nfse" title="Preencher a nota com o XML da NFS-e do prestador"><i class="fas fa-file-code mr-1"></i> Importar NFS-e</button>
        <button type="button" class="btn btn-sm btn-primary" id="btn-adicionar-servico"><i class="fas fa-plus mr-1"></i> Adicionar serviço</button>
    </div>
    <div class="card-body p-0">
        <div class="text-center text-muted p-4" id="servicos_vazio">Nenhum serviço adicionado. Use <strong>Adicionar serviço</strong> para incluir o primeiro.</div>
        <div id="lista-servicos"></div>
        <div class="p-3 d-none" id="retencoes_servicos">
            <div class="font-weight-bold">Retenções</div>
            <div class="ajuda mt-0 mb-2">Marque as que diminuem o valor a pagar ao fornecedor: elas saem do total da nota e das parcelas.</div>
            <div class="row">
                <?php $retencao('iss', 'ISS retido', false) ?>
                <?php $retencao('inss', 'INSS (R$)', true) ?>
                <?php $retencao('irrf', 'IRRF (R$)', true) ?>
                <?php $retencao('csll', 'PIS/COFINS/CSLL', false) ?>
            </div>
            <div class="ajuda" id="ret_aviso"></div>
        </div>
    </div>
</div>
