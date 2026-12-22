<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * Integrações > AnyMarket: acesso (token), trava (Maestria ERP × SAX desktop), regras dos pedidos importados dos marketplaces,
 * vendedores por marketplace e tipo de anúncio, estoque (setores, fórmula e por local), preço e catálogo (medidas pelas
 * características), retorno, fila de envio (com os objetos do catálogo) e log das chamadas.
 * Permissões: 1014 (.01 consultar, .03 alterar, .06 testar) ou 315; 433.51 para sincronizar os pedidos; 433.50 para a fila
 * (reenviar, enviar agora, conferir tudo) e 433.52 para excluir da fila. A API confere de novo.
 */
$switch = function (string $id, string $rotulo, string $ajuda = '', string $col = 'col-lg-4 col-md-6 col-12') {
    return '<div class="' . $col . ' form-group"><div class="custom-control custom-switch">'
        . '<input type="checkbox" class="custom-control-input campo-am" id="am_' . $id . '">'
        . '<label class="custom-control-label" for="am_' . $id . '">' . $rotulo . '</label></div>'
        . ($ajuda !== '' ? '<p class="ajuda mb-0">' . $ajuda . '</p>' : '') . '</div>';
};
?>
<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>AnyMarket</h1>
                <p>Hub de marketplaces: os pedidos do Mercado Livre, Shopee, Amazon e dos outros canais ligados à AnyMarket entram no Maestria ERP; o estoque e o preço vão do Maestria ERP para os anúncios, que recebem de volta a nota, o rastreio e os cancelamentos.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-integracao-anymarket', 'a integração com a AnyMarket') ?>
                <a href="<?= base_url('param/integracoes/anymarket/pedidos') ?>" class="btn btn-outline-secondary" id="btn_pedidos"><i class="fas fa-receipt mr-1"></i> Pedidos importados</a>
                <button type="button" class="btn btn-outline-primary" id="btn_sincronizar" <?= $bloqueio_sincronizar ?>><i class="fas fa-sync-alt mr-1"></i> Sincronizar agora</button>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <input type="hidden" id="empresa_inicial" value="<?= esc((string) ($empresa ?? '')) ?>">

        <div id="am_sem_empresa" class="card d-none">
            <div class="card-body text-center py-5">
                <i class="fas fa-store-alt fa-2x mb-3 text-muted" style="opacity:.5"></i>
                <h5 class="font-weight-bold" id="sem_empresa_titulo">A AnyMarket não está ativada</h5>
                <p class="text-muted mb-3" id="sem_empresa_texto">Ative a AnyMarket na Loja de integrações para configurá-la aqui.</p>
                <a href="<?= base_url('param/integracoes/loja') ?>" class="btn btn-primary" id="sem_empresa_loja"><i class="fas fa-store mr-1"></i> Abrir a loja de integrações</a>
            </div>
        </div>

        <form id="form_anymarket" class="d-none" novalidate onsubmit="return false">
            <div class="alert alert-warning d-none" id="am_ambiente" role="status"></div>

            <div class="card">
                <div class="card-header d-flex flex-wrap justify-content-between align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Empresa e situação</h3>
                    <span id="am_estado" class="ml-auto"></span>
                </div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-4 col-12 form-group">
                            <label for="am_empresa">Empresa</label>
                            <select id="am_empresa" class="form-control"></select>
                            <p class="ajuda mb-0">Cada empresa tem a sua conta (token) na AnyMarket.</p>
                        </div>
                        <div class="col-lg-8 col-12 form-group">
                            <label class="d-block" for="am_ativo">Integração ligada</label>
                            <div class="d-flex align-items-start" style="gap:.75rem">
                                <div class="custom-control custom-switch mt-1">
                                    <input type="checkbox" class="custom-control-input campo-am" id="am_ativo">
                                    <label class="custom-control-label" for="am_ativo"><span class="sr-only">Integração ligada</span></label>
                                </div>
                                <p class="ajuda mb-0">Ligada, o Maestria ERP recebe os pedidos dos marketplaces pela AnyMarket e envia a ela o estoque, o preço e a situação dos pedidos, pelo Maestria ERP ou pelo SAX desktop, conforme "Quem processa". Desligada, nada é lido da AnyMarket nem enviado a ela.</p>
                            </div>
                        </div>
                    </div>
                    <div class="row text-center" id="am_contagens">
                        <div class="col-md-3 col-6 mb-2"><a class="d-block border rounded p-2" href="<?= base_url('param/integracoes/anymarket/pedidos?situacao=COM_ERRO,AGUARDANDO') ?>" id="am_link_erros"><div class="h4 mb-0" data-cont="pedidos_pendentes">–</div><small class="text-muted">pedidos com erro ou aguardando</small></a></div>
                        <div class="col-md-3 col-6 mb-2"><a class="d-block border rounded p-2" href="<?= base_url('param/integracoes/anymarket/pedidos?pendencia=1') ?>" id="am_link_pendencia"><div class="h4 mb-0" data-cont="pedidos_com_pendencia">–</div><small class="text-muted">com pendência</small></a></div>
                        <div class="col-md-3 col-6 mb-2"><a class="d-block border rounded p-2" href="#card_fila" id="am_link_fila"><div class="h4 mb-0" data-cont="fila">–</div><small class="text-muted">na fila de envio</small></a></div>
                        <div class="col-md-3 col-6 mb-2"><a class="d-block border rounded p-2" href="#secao_log" data-toggle="collapse"><div class="h4 mb-0" data-cont="chamadas_com_erro_24h">–</div><small class="text-muted">chamadas com erro (24 h)</small></a></div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Acesso à AnyMarket</h3></div>
                <div class="card-body">
                    <label class="d-block mb-1">Quem processa</label>
                    <div class="d-flex flex-wrap mb-2" style="gap:1.5rem">
                        <div class="custom-control custom-radio">
                            <input type="radio" id="am_proc_desktop" name="am_processado" value="DESKTOP" class="custom-control-input campo-am">
                            <label class="custom-control-label" for="am_proc_desktop">SAX desktop (como hoje)</label>
                        </div>
                        <div class="custom-control custom-radio">
                            <input type="radio" id="am_proc_web" name="am_processado" value="WEB" class="custom-control-input campo-am">
                            <label class="custom-control-label" for="am_proc_web">Maestria ERP</label>
                        </div>
                    </div>
                    <div class="alert alert-info small py-2 mb-3" id="am_aviso_trava" role="status"></div>
                    <div class="row">
                        <div class="col-lg-5 col-12 form-group">
                            <label for="am_url">Endereço da API</label>
                            <input type="url" class="form-control campo-am" id="am_url" maxlength="200" placeholder="https://api.anymarket.com.br/v2" list="am_urls">
                            <datalist id="am_urls">
                                <option value="https://api.anymarket.com.br/v2">Produção</option>
                                <option value="https://sandbox-api.anymarket.com.br/v2">Sandbox (testes)</option>
                            </datalist>
                            <p class="ajuda mb-0">Deixe em branco para usar o endereço de produção da AnyMarket. Para testes, use o do sandbox.</p>
                        </div>
                        <div class="col-lg-7 col-12 form-group">
                            <label for="am_token" class="obrigatorio">Token da AnyMarket</label>
                            <input type="password" class="form-control campo-am" id="am_token" maxlength="500" autocomplete="new-password">
                            <p class="ajuda mb-0">O "gumgaToken" da conta: no painel da AnyMarket, Configurações &gt; Integrações &gt; token de acesso (o mesmo usado no SAX desktop).</p>
                        </div>
                    </div>
                    <p class="ajuda mb-2">Por segurança o token fica guardado cifrado e nunca é mostrado: em branco, mantém o atual.</p>
                    <div class="alert small py-2 mb-0 d-none" id="am_resultado_teste" role="status" aria-live="polite"></div>
                </div>
            </div>

            <div class="card" id="am_card_webhook">
                <div class="card-header d-flex flex-wrap align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Notificações em tempo real</h3>
                    <span id="am_webhook_estado" class="ml-auto"></span>
                </div>
                <div class="card-body">
                    <p class="ajuda mt-0">Com as notificações ativas, a AnyMarket avisa o Maestria ERP assim que um pedido é criado ou muda de situação, e o pedido entra na hora, sem esperar a leitura a cada 5 minutos (que continua funcionando como segurança). Valem só com a integração ligada e processada pelo Maestria ERP.</p>
                    <div class="alert alert-warning small py-2 d-none" id="am_webhook_aviso" role="status"></div>
                    <div class="form-group d-none" id="am_webhook_url_grupo">
                        <label for="am_webhook_url">Endereço cadastrado na AnyMarket</label>
                        <div class="input-group">
                            <input type="text" id="am_webhook_url" class="form-control" readonly>
                            <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btn_webhook_copiar" title="Copiar o endereço" aria-label="Copiar o endereço"><i class="fas fa-copy"></i></button></div>
                        </div>
                        <p class="ajuda mb-0">O código que identifica o Maestria ERP vai no cabeçalho de cada notificação, guardado cifrado, e não é mostrado.</p>
                    </div>
                    <div class="d-flex flex-wrap" style="gap:.5rem">
                        <button type="button" class="btn btn-outline-primary" id="btn_webhook_ativar" <?= $bloqueio_alterar ?>><i class="fas fa-bolt mr-1"></i> Ativar</button>
                        <button type="button" class="btn btn-outline-secondary d-none" id="btn_webhook_desativar" <?= $bloqueio_alterar ?>><i class="fas fa-power-off mr-1"></i> Desativar</button>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Pedidos dos marketplaces</h3></div>
                <div class="card-body">
                    <div class="row">
                        <?= $switch('importar_pagos', 'Importar os pedidos pagos', 'Pedido com pagamento aprovado no marketplace.') ?>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="am_pagos_como">Pedidos pagos entram como</label>
                            <select id="am_pagos_como" class="form-control campo-am">
                                <option value="PEDIDO">Pedido aprovado</option>
                                <option value="ORCAMENTO">Orçamento</option>
                            </select>
                        </div>
                        <?= $switch('importar_pendentes', 'Importar aguardando pagamento', 'Entra como orçamento e vira pedido quando o marketplace confirmar o pagamento.') ?>
                        <?= $switch('importar_fulfillment', 'Importar os pedidos do Full', 'Pedido enviado pelo próprio marketplace (Mercado Livre Full, Amazon FBA...): entra como pedido aprovado. O da Magalu e do Mercado Livre pode ser faturado sozinho (abaixo); os demais ficam com o aviso "faturar manualmente".') ?>
                        <?= $switch('remover_full_sem_endereco', 'Descartar os do Full sem endereço', 'Pedido do Full que chega sem o endereço do cliente não entra no Maestria ERP.') ?>
                        <?= $switch('cancelar_no_sax', 'Cancelar no Maestria ERP o cancelado no marketplace', 'Só se o pedido ainda não foi faturado no Maestria ERP.') ?>
                        <?= $switch('cancelar_aprovados', 'Cancelar também os já aprovados', 'Sem esta opção, só orçamentos e pedidos ainda não aprovados são cancelados.') ?>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="am_data_pedido">Data do pedido no Maestria ERP</label>
                            <select id="am_data_pedido" class="form-control campo-am">
                                <option value="DATA_ANYMARKET">Data do pedido no marketplace</option>
                                <option value="DATA_ATUAL">Data da importação</option>
                            </select>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="am_produto_pedido_por">Produto do pedido achado pelo</label>
                            <select id="am_produto_pedido_por" class="form-control campo-am">
                                <option value="SKU">Código do SKU na AnyMarket</option>
                                <option value="PARTNER_ID">Código do produto (partnerId)</option>
                            </select>
                            <p class="ajuda mb-0">Os códigos ficam em Produtos, Grades ou Padronizados &gt; Mais ações &gt; AnyMarket.</p>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-lg-4 col-12 form-group">
                            <label for="am_vendedor_texto">Vendedor padrão</label>
                            <div class="input-group">
                                <input type="text" class="form-control" id="am_vendedor_texto" readonly placeholder="Escolha o vendedor">
                                <input type="hidden" id="am_vendedor" class="campo-am">
                                <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btn_vendedor" aria-label="Buscar vendedor"><i class="fas fa-search"></i></button></div>
                            </div>
                            <p class="ajuda mb-0">Vale quando o marketplace do pedido não tem vendedor ligado (abaixo); o pedido recebe um aviso.</p>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="am_tipo_recebimento" class="obrigatorio">Tipo de recebimento</label>
                            <select id="am_tipo_recebimento" class="form-control campo-am"><option value="">Escolha</option></select>
                            <p class="ajuda mb-0">O recebimento dos pedidos (o marketplace repassa o valor).</p>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="am_forma_pagamento">Forma de pagamento</label>
                            <select id="am_forma_pagamento" class="form-control campo-am"><option value="">Nenhuma</option></select>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="am_setor">Setor de estoque</label>
                            <select id="am_setor" class="form-control campo-am"><option value="">1º setor de estoque da integração</option></select>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="am_tabela_pedido">Tabela de preços</label>
                            <select id="am_tabela_pedido" class="form-control campo-am"><option value="">Nenhuma</option></select>
                            <p class="ajuda mb-0">O preço é sempre o praticado no marketplace.</p>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="am_tipo_pedido">Tipo de pedido</label>
                            <select id="am_tipo_pedido" class="form-control campo-am"><option value="">Nenhum</option></select>
                        </div>
                        <div class="col-lg-4 col-12 form-group">
                            <label for="am_transportadora_texto">Transportadora padrão</label>
                            <div class="input-group">
                                <input type="text" class="form-control" id="am_transportadora_texto" readonly placeholder="Nenhuma">
                                <input type="hidden" id="am_transportadora" class="campo-am">
                                <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btn_transportadora" aria-label="Buscar transportadora"><i class="fas fa-search"></i></button></div>
                            </div>
                            <p class="ajuda mb-0">Quando a forma de envio do pedido não está ligada a uma transportadora (cadastro do fornecedor &gt; AnyMarket).</p>
                        </div>
                        <?= $switch('transportadora_por_estado', 'Transportadora pelo estado do cliente', 'Usa a transportadora que atende o estado de entrega (cadastro do fornecedor &gt; AnyMarket &gt; Estados atendidos).') ?>
                        <?= $switch('separar_produtos', 'Separar os produtos ao importar', 'Os itens já entram separados no pedido.') ?>
                        <?= $switch('estoque_ao_importar', 'Enviar o estoque ao importar', 'O estoque dos produtos do pedido vai para a fila logo depois da importação.') ?>
                        <?= $switch('confirmar_feed', 'Tirar o pedido da fila da AnyMarket', 'Depois de importado, o pedido sai da fila de novidades da AnyMarket (recomendado).') ?>
                        <?= $switch('nome_cobranca', 'Nome do cliente pela cobrança', 'Usa o nome do endereço de cobrança em vez do nome do comprador.') ?>
                        <?= $switch('endereco_cobranca', 'Endereço do cliente pela cobrança', 'O cadastro do cliente recebe o endereço de cobrança; o de entrega vai só no pedido.') ?>
                        <?= $switch('calcular_ipi', 'Calcular o IPI no pedido') ?>
                    </div>
                </div>
            </div>

            <div class="card" id="am_card_full">
                <div class="card-header"><h3 class="card-title mb-0">Faturamento do Full</h3></div>
                <div class="card-body">
                    <p class="ajuda mt-0">Pedido do Full da Magalu e do Mercado Livre já chega faturado pelo marketplace. Com esta opção, o Maestria ERP fatura o pedido logo depois de importar: com a nota do marketplace (chave, número e XML, sem transmitir de novo) ou, quando o marketplace não manda a chave, emitindo e transmitindo a nota pela série escolhida. A nota do Full não é enviada ao cliente pelo WhatsApp: o marketplace nem sempre manda o telefone dele.</p>
                    <div class="row">
                        <?= $switch('faturar_full', 'Faturar o Full automaticamente', 'Precisa de "Importar os pedidos do Full" ligado.') ?>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="am_transacao_full">Transação</label>
                            <select id="am_transacao_full" class="form-control campo-am"><option value="">Escolha</option></select>
                            <p class="ajuda mb-0">Transação de venda (saída) da empresa: define o estoque, o financeiro e os impostos da nota.</p>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="am_serie_full">Série</label>
                            <select id="am_serie_full" class="form-control campo-am"><option value="">Escolha</option></select>
                            <p class="ajuda mb-0">Com a nota do marketplace, a nota leva o número dele; sem ela, o próximo número desta série.</p>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="am_plano_full">Plano financeiro</label>
                            <select id="am_plano_full" class="form-control campo-am"><option value="">O da transação</option></select>
                        </div>
                        <?= $switch('avisar_faturamento_full', 'Avisar no sino quando o faturamento falhar', 'Avisa quem tem a permissão de sincronizar os pedidos da AnyMarket.') ?>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Vendedores por marketplace</h3>
                    <button type="button" class="btn btn-sm btn-outline-primary ml-auto" id="btn_vendedor_novo" <?= $bloqueio_alterar ?>><i class="fas fa-plus mr-1"></i> Adicionar marketplace</button>
                </div>
                <div class="card-body">
                    <p class="ajuda">Pedido do marketplace (e do tipo de anúncio, no Mercado Livre) entra no Maestria ERP com o vendedor da linha. "Parcela" define se o recebimento fica numa só parcela ou segue as parcelas do pedido; "Frete" põe o frete do marketplace no pedido.</p>
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao mb-0">
                            <thead><tr><th style="min-width:170px">Marketplace</th><th style="min-width:150px">Tipo de anúncio</th><th style="min-width:200px">Vendedor</th><th style="min-width:110px">Parcela</th><th class="text-center">Frete</th><th style="width:50px"></th></tr></thead>
                            <tbody id="am_vendedores"></tbody>
                        </table>
                    </div>
                    <datalist id="am_marketplaces">
                        <option value="MERCADO_LIVRE"></option><option value="SHOPEE"></option><option value="AMAZON"></option><option value="MAGAZINE_LUIZA"></option>
                        <option value="AMERICANAS"></option><option value="CARREFOUR"></option><option value="NETSHOES"></option><option value="CASAS_BAHIA"></option>
                        <option value="MADEIRA_MADEIRA"></option><option value="LEROY_MERLIN"></option><option value="SHEIN"></option><option value="TIKTOK_SHOP"></option>
                        <option value="ECOMMERCE"></option>
                    </datalist>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Estoque enviado à AnyMarket</h3></div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-3 col-12 form-group">
                            <label class="d-block" for="am_integrar_estoque">Enviar o estoque</label>
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-am" id="am_integrar_estoque">
                                <label class="custom-control-label" for="am_integrar_estoque">Ligado</label>
                            </div>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="am_calculo_estoque">Cálculo do estoque</label>
                            <select id="am_calculo_estoque" class="form-control campo-am">
                                <option value="ESTOQUE_ATUAL">Saldo atual dos setores</option>
                                <option value="ESTOQUE_REAL">Estoque real (fórmula do sistema)</option>
                                <option value="ESTOQUE_CUSTOMIZADO">Customizado (marque o que entra)</option>
                            </select>
                        </div>
                        <div class="col-lg-5 col-md-6 col-12 form-group">
                            <label for="am_produto_estoque_por">Estoque enviado pelo código</label>
                            <select id="am_produto_estoque_por" class="form-control campo-am">
                                <option value="SKU">Código do SKU na AnyMarket</option>
                                <option value="PARTNER_ID">Código do produto (partnerId)</option>
                            </select>
                        </div>
                        <?= $switch('estoque_por_local', 'Enviar o estoque por local', 'Ligado, o saldo de cada setor marcado abaixo vai para o seu local de estoque na AnyMarket (cada setor vira um local de estoque lá, com o nome do setor). Desligado, vai a soma dos setores num número só, como no SAX desktop.', 'col-12') ?>
                    </div>
                    <div class="form-group d-none" id="am_bloco_formula">
                        <label class="d-block mb-1 obrigatorio" id="am_formula_rotulo">O que entra no estoque customizado</label>
                        <div id="am_formula_partes" class="d-flex flex-wrap" style="gap:.25rem 1.25rem" role="group" aria-labelledby="am_formula_rotulo"></div>
                        <p class="ajuda mb-0 mt-1">As mesmas marcações da tela da AnyMarket no SAX desktop. O saldo de cada setor marcado abaixo é somado com estas parcelas.</p>
                    </div>
                    <label class="d-block mb-1">Setores de estoque enviados</label>
                    <div id="am_setores_estoque" class="d-flex flex-wrap" style="gap:.25rem 1.25rem"><span class="text-muted small">Carregando...</span></div>
                    <p class="ajuda mb-0 mt-1">Os saldos dos setores marcados são somados (ou enviados por local, com a opção acima). Sem setor marcado nada é enviado (para não zerar os anúncios). Saldo negativo vai como zero. O prazo adicional de cada produto (Mais ações &gt; AnyMarket) vai junto.</p>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Preço e catálogo</h3></div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-3 col-12 form-group">
                            <label class="d-block" for="am_integrar_preco">Enviar os preços</label>
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-am" id="am_integrar_preco">
                                <label class="custom-control-label" for="am_integrar_preco">Ligado</label>
                            </div>
                        </div>
                        <div class="col-lg-5 col-12 form-group">
                            <label for="am_tabela_produto">Tabela do preço na AnyMarket</label>
                            <select id="am_tabela_produto" class="form-control campo-am"><option value="">Nenhuma</option></select>
                            <p class="ajuda mb-0">O preço desta tabela vai para o SKU, para o anúncio de cada marketplace ou como custo, conforme o "controle de preço" do produto (Mais ações &gt; AnyMarket).</p>
                        </div>
                        <div class="col-lg-4 col-12 form-group">
                            <div class="custom-control custom-switch mt-lg-4">
                                <input type="checkbox" class="custom-control-input campo-am" id="am_integrar_produto">
                                <label class="custom-control-label" for="am_integrar_produto">Enviar o catálogo</label>
                            </div>
                            <p class="ajuda mb-0">Produtos, grades (com as variações), marcas, categorias, grupos, subgrupos, locais de estoque e fotos vão do Maestria ERP para a AnyMarket pela fila. Só os produtos e grades marcados para a AnyMarket nesta empresa (Mais ações &gt; AnyMarket).</p>
                        </div>
                    </div>
                    <div id="am_bloco_catalogo">
                        <label class="d-block mb-1" id="am_medidas_rotulo">Medidas do produto enviadas (em cm)</label>
                        <div class="row" role="group" aria-labelledby="am_medidas_rotulo">
                            <div class="col-lg-4 col-md-4 col-12 form-group">
                                <label for="am_caracteristica_largura" class="small mb-1">Largura</label>
                                <select id="am_caracteristica_largura" class="form-control campo-am"><option value="">Não envia</option></select>
                            </div>
                            <div class="col-lg-4 col-md-4 col-12 form-group">
                                <label for="am_caracteristica_altura" class="small mb-1">Altura</label>
                                <select id="am_caracteristica_altura" class="form-control campo-am"><option value="">Não envia</option></select>
                            </div>
                            <div class="col-lg-4 col-md-4 col-12 form-group">
                                <label for="am_caracteristica_comprimento" class="small mb-1">Comprimento</label>
                                <select id="am_caracteristica_comprimento" class="form-control campo-am"><option value="">Não envia</option></select>
                            </div>
                        </div>
                        <p class="ajuda mb-0">Escolha a característica do produto que guarda cada medida (a mesma usada no SAX desktop). O peso vai do cadastro do produto, conforme a definição do peso nos parâmetros do sistema.</p>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Retorno à AnyMarket</h3></div>
                <div class="card-body">
                    <p class="ajuda">A nota fiscal (com o XML), o código de rastreio, a entrega e o cancelamento dos pedidos vão para a AnyMarket pela fila, automaticamente.</p>
                    <div class="row">
                        <?= $switch('enviado_ao_faturar', 'Marcar como enviado ao faturar', 'Sem esperar o rastreio: o pedido fica como enviado na AnyMarket assim que é faturado (como o SAX desktop).') ?>
                        <?= $switch('atualizar_conemb', 'Atualizar o pedido pelo CONEMB', 'Arquivo de conhecimento da transportadora. Só no SAX desktop (o Maestria ERP não lê os arquivos do FTP).') ?>
                        <?= $switch('atualizar_ocoren', 'Atualizar o pedido pelo OCOREN', 'Arquivo de ocorrências da transportadora. Só no SAX desktop (o Maestria ERP não lê os arquivos do FTP).') ?>
                    </div>
                </div>
            </div>

            <div class="card" id="card_fila">
                <div class="card-header d-flex flex-wrap align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Fila de envio à AnyMarket</h3>
                    <div class="ml-auto d-flex flex-wrap" style="gap:.5rem">
                        <button type="button" class="btn btn-sm btn-outline-secondary" id="btn_fila_conferir" <?= $bloqueio_dados ?>><i class="fas fa-boxes mr-1"></i> Enviar estoque e preço de todos</button>
                        <button type="button" class="btn btn-sm btn-outline-primary" id="btn_fila_enviar" <?= $bloqueio_dados ?>><i class="fas fa-paper-plane mr-1"></i> Enviar agora</button>
                    </div>
                </div>
                <div class="card-body">
                    <div class="d-flex flex-wrap align-items-center mb-2" style="gap:.75rem">
                        <select id="am_fila_objeto" class="form-control form-control-sm" style="max-width:240px" aria-label="O que">
                            <option value="">Tudo</option>
                            <optgroup label="Catálogo">
                                <option value="PRODUTO">Produto</option>
                                <option value="FOTO_PRODUTO">Fotos do produto</option>
                                <option value="GRADE">Grade</option>
                                <option value="FOTO_GRADE">Fotos da grade</option>
                                <option value="MARCA_PRODUTO">Marca</option>
                                <option value="CATEGORIA_PRODUTO">Categoria</option>
                                <option value="GRUPO_PRODUTO">Grupo</option>
                                <option value="SUBGRUPO_PRODUTO">Subgrupo</option>
                                <option value="SETOR_ESTOQUE">Setor de estoque (local)</option>
                            </optgroup>
                            <optgroup label="Estoque e preço">
                                <option value="ESTOQUE_PRODUTO">Estoque do produto</option>
                                <option value="PRECO_PRODUTO">Preço do produto</option>
                            </optgroup>
                            <optgroup label="Pedidos">
                                <option value="NOTA_FISCAL">Nota fiscal (faturado)</option>
                                <option value="XML_NOTA_FISCAL">XML da nota fiscal</option>
                                <option value="RASTREIO_TRANSPORTADORA">Rastreio (enviado/entregue)</option>
                                <option value="STATUS_PEDIDO">Situação do pedido (cancelado)</option>
                            </optgroup>
                        </select>
                        <select id="am_fila_situacao" class="form-control form-control-sm" style="max-width:260px" aria-label="Situação">
                            <option value="">Todas</option>
                            <option value="com_erro,esgotada">Com erro</option>
                            <option value="esgotada">Aguardando você</option>
                            <option value="aguardando">Aguardando envio</option>
                            <option value="nao_enviado">Não enviadas pelo Maestria ERP</option>
                        </select>
                        <small class="text-muted" id="am_fila_resumo"></small>
                        <div class="ml-auto d-flex flex-wrap" style="gap:.5rem">
                            <button type="button" class="btn btn-sm btn-outline-primary" id="btn_fila_reenviar" disabled <?= $bloqueio_dados ?>><i class="fas fa-redo mr-1"></i> Reenviar</button>
                            <button type="button" class="btn btn-sm btn-outline-danger" id="btn_fila_excluir" disabled <?= $bloqueio_excluir ?>><i class="fas fa-trash mr-1"></i> Excluir</button>
                        </div>
                    </div>
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao mb-0">
                            <thead><tr><th style="width:32px"><input type="checkbox" id="am_fila_todos" aria-label="Marcar todos"></th><th>O que</th><th class="d-none d-md-table-cell">Situação</th><th class="d-none d-md-table-cell">Último resultado</th><th class="d-none d-md-table-cell text-right">Desde</th></tr></thead>
                            <tbody id="am_fila"><tr><td colspan="5" class="text-muted">Carregando...</td></tr></tbody>
                        </table>
                    </div>
                    <button type="button" class="btn btn-sm btn-light border mt-2 d-none" id="btn_fila_mais">Carregar mais</button>
                    <p class="ajuda mb-0 mt-2">Catálogo (produtos, grades, marcas, categorias, locais de estoque e fotos), estoque, preço, nota, XML, rastreio e cancelamento dos pedidos vão à AnyMarket pela fila, a cada minuto, nesta ordem: primeiro o que o produto usa (local, marca, categoria), depois o produto, o preço, o estoque e as fotos. Com erro, o Maestria ERP tenta de novo sozinho depois de 5, 15, 60 e 240 minutos; depois de 5 tentativas a pendência espera você reenviar ou excluir. Os produtos enviados são os marcados para a AnyMarket no cadastro (Produtos ou Grades &gt; Mais ações &gt; AnyMarket).</p>
                </div>
            </div>

            <div class="secoes-recolhiveis mt-3">
                <div class="card" id="card_log">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_log" role="button" aria-expanded="false" aria-controls="secao_log">
                            <span>Log das chamadas à AnyMarket <small class="d-none d-md-inline">· leituras de pedidos, envios da fila e testes de conexão</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_log" class="collapse"><div class="card-body">
                        <div class="d-flex flex-wrap align-items-center mb-2" style="gap:.75rem">
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input" id="am_log_erros">
                                <label class="custom-control-label" for="am_log_erros">Só com erro</label>
                            </div>
                            <small class="text-muted" id="am_log_total"></small>
                        </div>
                        <div class="table-responsive">
                            <table class="table table-sm grid-padrao mb-0">
                                <thead><tr><th>Data</th><th>Chamada</th><th>Resultado</th><th class="text-right">Tempo</th></tr></thead>
                                <tbody id="am_log"></tbody>
                            </table>
                        </div>
                        <button type="button" class="btn btn-sm btn-light border mt-2 d-none" id="btn_log_mais">Carregar mais</button>
                        <p class="ajuda mb-0 mt-2">Guardado por 30 dias. Não guarda o token nem dados pessoais.</p>
                    </div></div>
                </div>
                <?= $this->include('includes/historico_alteracoes') ?>
            </div>

            <div class="barra-acoes">
                <a href="<?= base_url('param/integracoes/loja') ?>" class="btn btn-outline-secondary" id="btn_voltar"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                <button type="button" class="btn btn-outline-primary" id="btn_am_testar" <?= $bloqueio_testar ?>><i class="fas fa-plug mr-1"></i> Testar conexão</button>
                <button type="button" class="btn btn-primary" id="btn_am_salvar" <?= $bloqueio_alterar ?>><i class="fas fa-save mr-1"></i> Salvar</button>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
