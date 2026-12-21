<?php
/*
 * Cartão "AnyMarket" do fornecedor (transportadora): códigos da forma de envio na AnyMarket e estados atendidos (escolha da
 * transportadora do pedido pelo estado do cliente). Fica oculto até public/dist/js/general/providers/form/anymarket.js
 * confirmar que alguma empresa liberada ao usuário tem a integração AnyMarket ligada (GET /integracao/anymarket/ativa).
 * Gravado depois do fornecedor em PUT /integracao/anymarket/transportadora/:id (1014.03, 315.03 ou 433.50).
 */
$amLeitura = ($method ?? 'view') == 'view';
$amUfs = ['AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT', 'PA', 'PB', 'PE', 'PI', 'PR', 'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO'];
?>
<div class="card" id="card_anymarket" hidden>
    <div class="card-header">
        <a data-toggle="collapse" href="#secao_anymarket" role="button" aria-expanded="false" aria-controls="secao_anymarket">
            <span>AnyMarket <small class="d-none d-md-inline">· transportadora nos pedidos dos marketplaces</small></span>
            <i class="fas fa-angle-down"></i>
        </a>
    </div>
    <div id="secao_anymarket" class="collapse">
        <div class="card-body">
            <div class="alert alert-warning small py-2 d-none" id="am_forn_aviso" role="status"></div>
            <div class="form-group">
                <label for="am_forn_codigo">Códigos da transportadora na AnyMarket</label>
                <div class="am-forn-etiquetas d-flex flex-wrap align-items-center" id="am_forn_etiquetas"></div>
                <?php if (!$amLeitura): ?>
                    <div class="input-group">
                        <input type="text" class="form-control" id="am_forn_codigo" maxlength="100" placeholder="Nome da forma de envio na AnyMarket (ex.: Mercado Envios)" autocomplete="off">
                        <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="am_forn_adicionar" aria-label="Adicionar o código"><i class="fas fa-plus"></i></button></div>
                    </div>
                <?php endif ?>
                <p class="ajuda mb-0">O pedido lido da AnyMarket com esta forma de envio entra no Maestria ERP com este fornecedor como transportadora. Enter acrescenta. Cada código aponta para uma só transportadora.</p>
            </div>
            <div class="form-group mb-1">
                <div class="d-flex flex-wrap align-items-center mb-1" style="gap:.5rem">
                    <label class="mb-0" id="am_forn_estados_rotulo">Estados atendidos</label>
                    <?php if (!$amLeitura): ?>
                        <button type="button" class="btn btn-sm btn-link p-0" id="am_forn_todos">Marcar todos</button>
                        <button type="button" class="btn btn-sm btn-link p-0" id="am_forn_nenhum">Desmarcar</button>
                    <?php endif ?>
                </div>
                <div class="d-flex flex-wrap" style="gap:.25rem 1rem" role="group" aria-labelledby="am_forn_estados_rotulo">
                    <?php foreach ($amUfs as $uf): ?>
                        <div class="custom-control custom-checkbox" style="min-width:3.6rem">
                            <input type="checkbox" class="custom-control-input am-forn-uf" id="am_forn_uf_<?= $uf ?>" value="<?= $uf ?>" <?= $amLeitura ? 'disabled' : '' ?>>
                            <label class="custom-control-label" for="am_forn_uf_<?= $uf ?>"><?= $uf ?></label>
                        </div>
                    <?php endforeach ?>
                </div>
                <p class="ajuda mb-0">Com "Transportadora pelo estado do cliente" ligado na integração, os pedidos de entrega nestes estados recebem esta transportadora.</p>
            </div>
        </div>
    </div>
</div>
