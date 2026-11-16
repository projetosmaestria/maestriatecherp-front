<?php
/*
 * Atendente e carteira do colaborador no XKEYchat (aba XKEY Chat Oficial do desktop). Fica oculto até
 * public/dist/js/helpers/xkeychat_campos.js confirmar que alguma empresa liberada ao usuário tem o XKEYchat ativo.
 * A fila de envios usa o atendente do vendedor do título e cria o contato do cliente na carteira dele.
 */
$xkLeitura = ($method ?? 'view') == 'view';
?>
<div class="card" id="card_xkeychat" hidden>
    <div class="card-header"><h2 class="card-title">XKEYchat</h2></div>
    <div class="card-body pb-1">
        <div class="row">
            <div class="col-12 col-md-6">
                <div class="form-group">
                    <label for="xkeychat_atendente">Atendente no XKEYchat</label>
                    <select class="form-control" id="xkeychat_atendente" <?= $xkLeitura ? 'disabled' : '' ?>><option value="">Nenhum</option></select>
                    <div class="ajuda">As conversas das cobranças dos clientes deste vendedor vão para este atendente.</div>
                </div>
            </div>
            <div class="col-12 col-md-6">
                <div class="form-group">
                    <label for="xkeychat_carteira">Carteira no XKEYchat</label>
                    <select class="form-control" id="xkeychat_carteira" <?= $xkLeitura ? 'disabled' : '' ?>><option value="">Nenhuma</option></select>
                    <div class="ajuda">Os contatos dos clientes deste vendedor entram nesta carteira.</div>
                </div>
            </div>
        </div>
    </div>
</div>
