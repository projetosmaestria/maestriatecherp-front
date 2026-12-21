<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * Integrações > MaestriaTech Marketplace (hub Plug4Market): conexão, quem processa (Maestria ERP × SAX desktop, nunca os dois),
 * catálogo, estoque, pedidos, vendedores por canal, canais de venda (489), faturamento por canal, fotos, log e histórico.
 * Permissões: 1014 (.01 consultar, .03 alterar, .06 testar conexão) e 489 (.02/.03/.04) nos canais. A API confere de novo.
 */
$sw = function (string $id, string $rotulo, string $ajuda = '') {
    return '<div class="custom-control custom-switch mb-2"><input type="checkbox" class="custom-control-input campo-xm" id="xm_' . $id . '">'
        . '<label class="custom-control-label" for="xm_' . $id . '">' . esc($rotulo) . '</label>'
        . ($ajuda !== '' ? '<p class="ajuda mb-0">' . esc($ajuda) . '</p>' : '') . '</div>';
};
?>
<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>MaestriaTech Marketplace</h1>
                <p>Hub da MaestriaTech para vender em vários marketplaces: os pedidos dos canais entram no Maestria ERP; o estoque, o preço e a situação dos pedidos vão do Maestria ERP para os canais.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-integracao-xkey-marketplace', 'a integração com a MaestriaTech Marketplace') ?>
                <a href="<?= base_url('param/integracoes/xkey-marketplace/pedidos') ?>" class="btn btn-outline-secondary" id="btn_xm_pedidos"><i class="fas fa-shopping-bag mr-1"></i> Pedidos</a>
                <button type="button" class="btn btn-primary" id="btn_xm_sincronizar" <?= $bloqueio_dados ?> title="Lê os pedidos novos e depois envia o estoque, o preço e a situação dos pedidos (a mesma rodada que o Maestria ERP faz sozinho a cada 3 minutos)"><i class="fas fa-sync-alt mr-1"></i> Sincronizar agora</button>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= $aviso_canal_novo ?> <?= $aviso_canal_alterar ?> <?= $aviso_canal_excluir ?> <?= $aviso_alterar ?>>
    <div class="container-fluid">
        <input type="hidden" id="empresa_inicial" value="<?= esc((string) ($empresa ?? '')) ?>">

        <div id="xm_sem_empresa" class="card d-none">
            <div class="card-body text-center py-5">
                <i class="fas fa-store fa-2x mb-3 text-muted" style="opacity:.5"></i>
                <h5 class="font-weight-bold" id="sem_empresa_titulo">A MaestriaTech Marketplace não está ativada</h5>
                <p class="text-muted mb-3" id="sem_empresa_texto">Ative a MaestriaTech Marketplace na Loja de integrações para configurá-la aqui.</p>
                <a href="<?= base_url('param/integracoes/loja') ?>" class="btn btn-primary" id="sem_empresa_loja"><i class="fas fa-store mr-1"></i> Abrir a loja de integrações</a>
            </div>
        </div>

        <form id="form_xm" class="d-none" novalidate onsubmit="return false">
            <div class="alert alert-warning d-none" id="xm_ambiente" role="status"></div>

            <div class="card">
                <div class="card-header d-flex flex-wrap justify-content-between align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Empresa e situação</h3>
                    <span id="xm_estado" class="ml-auto"></span>
                </div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-4 col-12 form-group">
                            <label for="xm_empresa">Empresa</label>
                            <select id="xm_empresa" class="form-control"></select>
                            <p class="ajuda mb-0">Cada empresa é uma loja na MaestriaTech Marketplace, identificada pelo CNPJ.</p>
                        </div>
                        <div class="col-lg-8 col-12 form-group">
                            <label class="d-block" for="xm_ativo">Integração ligada</label>
                            <div class="d-flex align-items-start" style="gap:.75rem">
                                <div class="custom-control custom-switch mt-1">
                                    <input type="checkbox" class="custom-control-input campo-xm" id="xm_ativo">
                                    <label class="custom-control-label" for="xm_ativo"><span class="sr-only">Integração ligada</span></label>
                                </div>
                                <p class="ajuda mb-0">Ligada, o Maestria ERP recebe os pedidos dos canais e envia o catálogo (produtos, anúncios e fotos), o estoque, o preço e a situação dos pedidos, pelo Maestria ERP ou pelo SAX desktop, conforme "Quem processa". Desligada, nada é lido nem enviado.</p>
                            </div>
                        </div>
                    </div>
                    <div class="row text-center" id="xm_contagens">
                        <div class="col-md-3 col-6 mb-2"><div class="border rounded p-2"><div class="h4 mb-0" data-cont="pedidos_importados">–</div><small class="text-muted">pedidos importados</small></div></div>
                        <div class="col-md-3 col-6 mb-2"><div class="border rounded p-2"><div class="h4 mb-0" data-cont="canais">–</div><small class="text-muted">canais usados</small></div></div>
                        <div class="col-md-3 col-6 mb-2"><div class="border rounded p-2"><div class="h4 mb-0" data-cont="pendencias">–</div><small class="text-muted">pendências de envio</small></div></div>
                        <div class="col-md-3 col-6 mb-2"><a class="d-block border rounded p-2" href="#secao_log" data-toggle="collapse"><div class="h4 mb-0" data-cont="chamadas_com_erro_24h">–</div><small class="text-muted">chamadas com erro (24 h)</small></a></div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Quem processa: Maestria ERP ou SAX desktop</h3></div>
                <div class="card-body">
                    <div class="d-flex flex-wrap" style="gap:1.5rem">
                        <div class="custom-control custom-radio">
                            <input type="radio" id="xm_proc_desktop" name="xm_processado" value="DESKTOP" class="custom-control-input campo-xm">
                            <label class="custom-control-label" for="xm_proc_desktop">SAX desktop (como hoje)</label>
                        </div>
                        <div class="custom-control custom-radio">
                            <input type="radio" id="xm_proc_web" name="xm_processado" value="WEB" class="custom-control-input campo-xm">
                            <label class="custom-control-label" for="xm_proc_web">Maestria ERP</label>
                        </div>
                    </div>
                    <div class="alert alert-info small py-2 mt-2" id="xm_aviso_trava" role="status"></div>
                    <?= $sw('integracao_automatica', 'Integração automática', 'Ligada, a integração roda sozinha: no SAX desktop pelo serviço do Windows; no Maestria ERP a cada 3 minutos, lendo os pedidos novos e enviando o estoque, o preço e a situação dos pedidos. Desligada, só quando alguém pedir (Sincronizar agora ou Sincronizar pedidos).') ?>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Conexão</h3></div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-5 col-12 form-group">
                            <label for="xm_url" class="obrigatorio">Endereço da MaestriaTech Marketplace</label>
                            <input type="url" class="form-control campo-xm" id="xm_url" maxlength="200" placeholder="https://api.plug4market.com.br">
                            <p class="ajuda mb-0">O endereço da API, normalmente <span class="text-nowrap">https://api.plug4market.com.br</span>.</p>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="xm_usuario" class="obrigatorio">Usuário</label>
                            <input type="text" class="form-control campo-xm" id="xm_usuario" maxlength="200" autocomplete="off">
                        </div>
                        <div class="col-lg-3 col-md-6 col-12 form-group">
                            <label for="xm_senha" class="obrigatorio">Senha</label>
                            <input type="password" class="form-control campo-xm" id="xm_senha" maxlength="200" autocomplete="new-password">
                            <p class="ajuda mb-0">Guardada cifrada e nunca mostrada: em branco, mantém a atual.</p>
                        </div>
                    </div>
                    <div class="d-flex flex-wrap align-items-center" style="gap:.75rem">
                        <button type="button" class="btn btn-outline-primary" id="btn_xm_testar_conexao" <?= $bloqueio_testar ?>><i class="fas fa-plug mr-1"></i> Testar conexão</button>
                        <span class="small text-muted" id="xm_token"></span>
                    </div>
                    <div class="alert d-none mt-2 mb-0" id="xm_resultado_teste" role="status"></div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Catálogo</h3></div>
                <div class="card-body">
                    <p class="ajuda">Regras do envio do cadastro, dos anúncios e do preço dos produtos, pelo Maestria ERP ou pelo SAX desktop, conforme "Quem processa".</p>
                    <div class="row">
                        <div class="col-lg-3 col-6 form-group">
                            <label for="xm_sku_produto">SKU do produto</label>
                            <select id="xm_sku_produto" class="form-control campo-xm">
                                <option value="CODIGO">Código</option><option value="IDENTIFICACAO_1">Identificação 1</option><option value="IDENTIFICACAO_2">Identificação 2</option>
                            </select>
                        </div>
                        <div class="col-lg-3 col-6 form-group">
                            <label for="xm_campo_descricao_produto">Descrição do produto</label>
                            <select id="xm_campo_descricao_produto" class="form-control campo-xm">
                                <option value="INFORMACAO_HTML">Informação (HTML)</option><option value="INFORMACAO">Informação</option>
                                <option value="OBSERVACAO_1">Observação 1</option><option value="OBSERVACAO_2">Observação 2</option><option value="OBSERVACAO_3">Observação 3</option>
                            </select>
                        </div>
                        <div class="col-lg-4 col-12 form-group">
                            <label for="xm_tabela_preco_produto_id">Tabela de preços do produto</label>
                            <select id="xm_tabela_preco_produto_id" class="form-control campo-xm"></select>
                        </div>
                        <div class="col-lg-2 col-12 form-group">
                            <label class="d-block">&nbsp;</label>
                            <?= $sw('integrar_preco', 'Enviar os preços') ?>
                        </div>
                    </div>
                    <div class="row">
                        <?php foreach (['largura' => 'Característica da largura', 'altura' => 'Característica da altura', 'comprimento' => 'Característica do comprimento'] as $m => $rotulo): ?>
                            <div class="col-lg-3 col-md-4 col-12 form-group">
                                <label for="xm_caracteristica_<?= $m ?>_id"><?= $rotulo ?></label>
                                <select id="xm_caracteristica_<?= $m ?>_id" class="form-control campo-xm"></select>
                            </div>
                        <?php endforeach; ?>
                        <div class="col-lg-3 col-md-4 col-12 form-group">
                            <label for="xm_fator_peso">Fator de multiplicação do peso</label>
                            <input type="text" inputmode="decimal" class="form-control campo-xm" id="xm_fator_peso" maxlength="12" placeholder="1">
                            <p class="ajuda mb-0">Multiplica o peso do cadastro (ex.: 0,001 para gramas em quilos).</p>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Estoque</h3></div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-4 col-12">
                            <?= $sw('integrar_estoque', 'Enviar o estoque') ?>
                            <?= $sw('integra_estoque_sincronizar_ped', 'Enviar o estoque ao importar os pedidos') ?>
                            <div class="form-group">
                                <label for="xm_sincronizar_estoque">Cálculo do estoque</label>
                                <select id="xm_sincronizar_estoque" class="form-control campo-xm">
                                    <option value="ESTOQUE_REAL">Estoque real</option><option value="ESTOQUE_ATUAL">Estoque atual</option><option value="ESTOQUE_CUSTOMIZADO">Estoque customizado (fórmula)</option>
                                </select>
                            </div>
                            <div class="form-group">
                                <label for="xm_setor_estoque_pedido_id">Setor de estoque dos pedidos</label>
                                <select id="xm_setor_estoque_pedido_id" class="form-control campo-xm"></select>
                                <p class="ajuda mb-0">Setor que baixa o estoque dos pedidos importados.</p>
                            </div>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group" id="xm_bloco_formula">
                            <label class="d-block">Fórmula do estoque customizado</label>
                            <div id="xm_formula" class="border rounded p-2"></div>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label class="d-block" for="xm_setores_estoque">Setores de estoque enviados</label>
                            <div id="xm_setores_estoque" class="border rounded p-2" style="max-height:220px;overflow:auto"></div>
                            <p class="ajuda mb-0">O estoque enviado é a soma dos setores marcados.</p>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Pedidos</h3></div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-4 col-12">
                            <?= $sw('sincronizar_pedidos', 'Importar os pedidos aprovados') ?>
                            <div class="form-group pl-4">
                                <label for="xm_sincronizar_pedidos_orcamentos">Gravar os pedidos aprovados como</label>
                                <select id="xm_sincronizar_pedidos_orcamentos" class="form-control campo-xm"><option value="PEDIDO">Pedido</option><option value="ORCAMENTO">Orçamento</option></select>
                            </div>
                            <?= $sw('sincronizar_orcamentos', 'Importar os pedidos criados (ainda não pagos) como orçamento') ?>
                            <?= $sw('sincronizar_pedidos_integrados', 'Importar de novo os pedidos já integrados') ?>
                            <?= $sw('sincronizar_cancelados', 'Cancelar no Maestria ERP os pedidos cancelados no canal') ?>
                            <div class="form-group pl-4">
                                <label for="xm_data_integracao_cancelados">Cancelados a partir de</label>
                                <input type="datetime-local" class="form-control campo-xm" id="xm_data_integracao_cancelados">
                            </div>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12">
                            <div class="form-group">
                                <label for="xm_tipo_recebimento_pedido_id">Tipo de recebimento padrão</label>
                                <select id="xm_tipo_recebimento_pedido_id" class="form-control campo-xm"></select>
                                <p class="ajuda mb-0">Usado quando o canal do pedido não tem vendedor ligado abaixo.</p>
                            </div>
                            <div class="form-group">
                                <label for="xm_forma_pagamento_pedido_id">Forma de pagamento padrão</label>
                                <select id="xm_forma_pagamento_pedido_id" class="form-control campo-xm"></select>
                            </div>
                            <div class="form-group">
                                <label for="xm_tabela_preco_pedido_id">Tabela de preços dos pedidos</label>
                                <select id="xm_tabela_preco_pedido_id" class="form-control campo-xm"></select>
                            </div>
                            <div class="form-group">
                                <label for="xm_modalidade_frete_pedido">Modalidade do frete</label>
                                <select id="xm_modalidade_frete_pedido" class="form-control campo-xm">
                                    <option value="C">Por conta do emitente (CIF)</option><option value="F">Por conta do destinatário (FOB)</option><option value="T">Por conta de terceiros</option>
                                    <option value="R">Pelo próprio remetente</option><option value="D">Pelo próprio destinatário</option><option value="S">Sem frete</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12">
                            <div class="form-group">
                                <label for="xm_status_pedido_id">Status do pedido importado</label>
                                <select id="xm_status_pedido_id" class="form-control campo-xm"></select>
                            </div>
                            <div class="form-group">
                                <label for="xm_endereco_pedido">Endereço do pedido</label>
                                <select id="xm_endereco_pedido" class="form-control campo-xm"><option value="ENTREGA">Endereço de entrega</option><option value="COBRANCA">Endereço de cobrança</option></select>
                            </div>
                            <div class="form-group">
                                <label for="xm_vendedor_texto">Vendedor padrão</label>
                                <div class="input-group">
                                    <input type="hidden" id="xm_vendedor_padrao_id">
                                    <input type="text" class="form-control" id="xm_vendedor_texto" readonly placeholder="Nenhum">
                                    <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btn_xm_vendedor" aria-label="Buscar vendedor"><i class="fas fa-search"></i></button></div>
                                </div>
                            </div>
                            <div class="form-group">
                                <label for="xm_transportador_texto">Transportadora padrão</label>
                                <div class="input-group">
                                    <input type="hidden" id="xm_transportador_padrao_id">
                                    <input type="text" class="form-control" id="xm_transportador_texto" readonly placeholder="Nenhuma">
                                    <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btn_xm_transportador" aria-label="Buscar transportadora"><i class="fas fa-search"></i></button></div>
                                </div>
                            </div>
                            <p class="small text-muted mb-0">Última importação de pedidos: <b id="xm_ultima_integracao">–</b></p>
                        </div>
                    </div>
                    <div class="row mt-2">
                        <div class="col-md-6 col-12">
                            <?= $sw('separar_produtos_pedido', 'Separar os produtos automaticamente') ?>
                            <?= $sw('atualiza_pedido_enviado_faturar', 'Marcar o pedido como enviado ao faturar') ?>
                            <?= $sw('integra_transportadora_estado', 'Transportadora por estado/região') ?>
                        </div>
                        <div class="col-md-6 col-12">
                            <?= $sw('atualizar_pedido_ocorren', 'Atualizar o pedido pelo arquivo OCOREN') ?>
                            <?= $sw('imprimir_etiqueta_ao_faturar', 'Imprimir a etiqueta ao faturar') ?>
                            <?= $sw('recuperar_etiqueta_ao_faturar', 'Recuperar a etiqueta do canal ao faturar') ?>
                        </div>
                    </div>
                </div>
            </div>

            <div class="secoes-recolhiveis mt-3">
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_vendedores" role="button" aria-expanded="false" aria-controls="secao_vendedores">
                            <span>Vendedores por canal <small class="d-none d-md-inline">· vendedor, tipo de recebimento e forma de pagamento de cada canal</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_vendedores" class="collapse"><div class="card-body">
                        <div class="table-responsive">
                            <table class="table table-sm grid-padrao mb-0">
                                <thead><tr><th>Canal</th><th>Vendedor</th><th>Tipo de recebimento</th><th>Forma de pagamento</th><th></th></tr></thead>
                                <tbody id="xm_vendedores"></tbody>
                            </table>
                        </div>
                        <button type="button" class="btn btn-sm btn-light border mt-2" id="btn_xm_vendedor_novo" <?= $bloqueio_alterar ?>><i class="fas fa-plus mr-1"></i> Acrescentar canal</button>
                        <p class="ajuda mb-0 mt-2">O pedido do canal entra com este vendedor e este tipo de recebimento; sem linha para o canal, valem o vendedor e o tipo padrão.</p>
                    </div></div>
                </div>

                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_canais" role="button" aria-expanded="false" aria-controls="secao_canais">
                            <span>Canais de venda <small class="d-none d-md-inline">· cadastro dos canais e os usados por esta empresa</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_canais" class="collapse"><div class="card-body">
                        <div class="row">
                            <div class="col-lg-4 col-12 form-group">
                                <label for="xm_seller_id_mercado_livre">Seller ID do Mercado Livre</label>
                                <input type="text" class="form-control campo-xm" id="xm_seller_id_mercado_livre" maxlength="20">
                            </div>
                        </div>
                        <div class="table-responsive">
                            <table class="table table-sm grid-padrao mb-0">
                                <thead><tr><th style="width:60px">Usar</th><th>Canal</th><th class="d-none d-md-table-cell">Tipo de anúncio</th><th class="d-none d-md-table-cell">Tabela de preços</th><th>Situação</th><th></th></tr></thead>
                                <tbody id="xm_canais"></tbody>
                            </table>
                        </div>
                        <button type="button" class="btn btn-sm btn-light border mt-2" id="btn_xm_canal_novo"><i class="fas fa-plus mr-1"></i> Novo canal</button>
                        <p class="ajuda mb-0 mt-2">"Usar" vale para esta empresa e é gravado com o Salvar. O cadastro do canal (novo, alterar, excluir) vale para todas as empresas e é gravado na hora.</p>
                        <div class="border-top mt-3 pt-3" id="xm_bloco_buscar_canais">
                            <h6 class="mb-1">Buscar os canais dos anúncios na loja</h6>
                            <p class="ajuda">Traz para os anúncios de produtos e padronizados desta empresa os canais em que cada SKU já está à venda no painel da MaestriaTech Marketplace, e os códigos dos anúncios do Mercado Livre. Só acrescenta: nenhum canal é tirado. Com muitos anúncios, a busca continua em segundo plano e o sino avisa quando terminar.</p>
                            <div class="row">
                                <div class="col-lg-4 col-md-6 col-12 form-group">
                                    <label for="xm_busca_canal">Canal</label>
                                    <select id="xm_busca_canal" class="form-control"><option value="">Todos os canais</option></select>
                                </div>
                                <div class="col-lg-4 col-md-6 col-12 form-group">
                                    <label for="xm_busca_tabela" class="obrigatorio">Tabela de preços dos canais incluídos</label>
                                    <select id="xm_busca_tabela" class="form-control"></select>
                                </div>
                                <div class="col-lg-4 col-12 form-group d-flex align-items-end">
                                    <button type="button" class="btn btn-light border btn-block" id="btn_xm_buscar_canais"><i class="fas fa-cloud-download-alt mr-1"></i> Buscar canais dos anúncios</button>
                                </div>
                            </div>
                        </div>
                    </div></div>
                </div>

                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_faturamento" role="button" aria-expanded="false" aria-controls="secao_faturamento">
                            <span>Faturamento por canal <small class="d-none d-md-inline">· empresa, transação e série que faturam os pedidos de cada canal</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_faturamento" class="collapse"><div class="card-body">
                        <div class="table-responsive">
                            <table class="table table-sm grid-padrao mb-0">
                                <thead><tr><th>Canal</th><th>Empresa</th><th>Transação</th><th>Série</th><th>Plano financeiro</th><th>Faturar</th><th>Fulfillment</th><th title="Buscar a empresa pelo CNPJ do emitente da nota do marketplace">Empresa do CNPJ</th><th></th></tr></thead>
                                <tbody id="xm_faturamento"></tbody>
                            </table>
                        </div>
                        <p class="ajuda mt-2 mb-0">Os pedidos importados pelo Maestria ERP como aprovados são faturados pela linha do canal. <b>Fulfillment</b> "Sim" vale para os pedidos fulfillment (com "Importar os pedidos fulfillment já faturados pelo canal"); "Não", para os demais. <b>Faturar e receber</b>: a nota é a que o marketplace emitiu (chave, protocolo e XML gravados na nota, sem transmitir). <b>Empresa do CNPJ</b> "Sim": a linha só vale quando a empresa dela é a do CNPJ emitente dessa nota. Falha no faturamento não desfaz o pedido: fica a pendência na lista de pedidos, e "Reprocessar" tenta de novo.</p>
                        <button type="button" class="btn btn-sm btn-light border mt-2" id="btn_xm_faturamento_novo" <?= $bloqueio_alterar ?>><i class="fas fa-plus mr-1"></i> Acrescentar linha</button>
                    </div></div>
                </div>

                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_fotos" role="button" aria-expanded="false" aria-controls="secao_fotos">
                            <span>Fotos dos produtos</span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_fotos" class="collapse"><div class="card-body">
                        <div class="d-flex flex-wrap mb-2" style="gap:1.5rem">
                            <div class="custom-control custom-radio">
                                <input type="radio" id="xm_fotos_url" name="xm_fotos" value="URL" class="custom-control-input campo-xm">
                                <label class="custom-control-label" for="xm_fotos_url">Endereço público do Maestria ERP (recomendado)</label>
                            </div>
                            <div class="custom-control custom-radio">
                                <input type="radio" id="xm_fotos_ftp" name="xm_fotos" value="FTP" class="custom-control-input campo-xm">
                                <label class="custom-control-label" for="xm_fotos_ftp">Servidor FTP (como o SAX desktop)</label>
                            </div>
                        </div>
                        <p class="ajuda">Com o endereço público, o Maestria ERP entrega as fotos direto ao marketplace, sem servidor FTP. O Maestria ERP só envia as fotos pelo endereço público: com "Servidor FTP", as fotos das empresas processadas pela web ficam paradas na fila com o aviso. O SAX desktop continua usando o FTP abaixo.</p>
                        <dl class="row small mb-0" id="xm_ftp"></dl>
                    </div></div>
                </div>

                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_fulfillment" role="button" aria-expanded="false" aria-controls="secao_fulfillment">
                            <span>Fulfillment e Estoca</span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_fulfillment" class="collapse"><div class="card-body">
                        <div class="row">
                            <div class="col-md-6 col-12">
                                <?= $sw('sincronizar_fulfillment', 'Importar os pedidos fulfillment já faturados pelo canal') ?>
                                <?= $sw('aviso_faturamento_fulfillment', 'Avisar o faturamento dos pedidos fulfillment') ?>
                                <div class="form-group">
                                    <label for="xm_status_pedido_fulfillment_id">Status do pedido fulfillment</label>
                                    <select id="xm_status_pedido_fulfillment_id" class="form-control campo-xm"></select>
                                </div>
                            </div>
                            <div class="col-md-6 col-12">
                                <?= $sw('integrar_pedidos_estoca', 'Enviar os pedidos à Estoca') ?>
                                <?= $sw('faturar_pedidos_estoca', 'Faturar os pedidos da Estoca') ?>
                                <?= $sw('validar_estoque_estoca', 'Validar o estoque na Estoca') ?>
                                <div class="form-group">
                                    <label for="xm_empresa_parametro_estoca_id">Empresa dos parâmetros da Estoca</label>
                                    <select id="xm_empresa_parametro_estoca_id" class="form-control campo-xm"></select>
                                </div>
                            </div>
                        </div>
                    </div></div>
                </div>

                <div class="card" id="card_fila">
                    <div class="card-header d-flex flex-wrap align-items-center" style="gap:.5rem">
                        <h3 class="card-title mb-0">Fila de envio ao marketplace</h3>
                        <div class="ml-auto d-flex flex-wrap" style="gap:.5rem">
                            <button type="button" class="btn btn-sm btn-outline-primary" id="btn_fila_enviar" <?= $bloqueio_dados ?>><i class="fas fa-paper-plane mr-1"></i> Enviar agora</button>
                        </div>
                    </div>
                    <div class="card-body">
                        <div class="d-flex flex-wrap align-items-center mb-2" style="gap:.75rem">
                            <select id="xm_fila_situacao" class="form-control form-control-sm" style="max-width:260px" aria-label="Situação">
                                <option value="">Todas</option>
                                <option value="com_erro,esgotada">Com erro</option>
                                <option value="esgotada">Aguardando você</option>
                                <option value="aguardando">Aguardando envio</option>
                                <option value="catalogo">Só pelo SAX desktop</option>
                            </select>
                            <small class="text-muted" id="xm_fila_resumo"></small>
                            <div class="ml-auto d-flex flex-wrap" style="gap:.5rem">
                                <button type="button" class="btn btn-sm btn-outline-primary" id="btn_fila_reenviar" disabled <?= $bloqueio_dados ?>><i class="fas fa-redo mr-1"></i> Reenviar</button>
                                <button type="button" class="btn btn-sm btn-outline-danger" id="btn_fila_excluir" disabled <?= $bloqueio_excluir ?>><i class="fas fa-trash mr-1"></i> Excluir</button>
                            </div>
                        </div>
                        <div class="table-responsive">
                            <table class="table table-sm grid-padrao mb-0">
                                <thead><tr><th style="width:32px"><input type="checkbox" id="xm_fila_todos" aria-label="Marcar todos"></th><th>O que</th><th class="d-none d-md-table-cell">Situação</th><th class="d-none d-md-table-cell">Último resultado</th><th class="d-none d-md-table-cell text-right">Desde</th></tr></thead>
                                <tbody id="xm_fila"><tr><td colspan="5" class="text-muted">Carregando...</td></tr></tbody>
                            </table>
                        </div>
                        <button type="button" class="btn btn-sm btn-light border mt-2 d-none" id="btn_fila_mais">Carregar mais</button>
                        <p class="ajuda mb-0 mt-2">Só nas empresas processadas pelo Maestria ERP: o cadastro, os anúncios do Mercado Livre e as fotos dos produtos e dos serviços padronizados, o estoque, o preço, a confirmação dos pedidos, a nota fiscal autorizada (com a etiqueta de envio, nos canais que a geram), o rastreio e a entrega. Com erro, o Maestria ERP tenta de novo sozinho depois de 5, 15, 60 e 240 minutos; depois de 5 tentativas a pendência espera você reenviar ou excluir, e quem tem a permissão recebe um aviso no sino.</p>
                    </div>
                </div>

                <div class="card" id="card_log">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_log" role="button" aria-expanded="false" aria-controls="secao_log">
                            <span>Log das chamadas <small class="d-none d-md-inline">· testes de conexão e envios do Maestria ERP</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_log" class="collapse"><div class="card-body">
                        <div class="d-flex flex-wrap align-items-center mb-2" style="gap:.75rem">
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input" id="xm_log_erros">
                                <label class="custom-control-label" for="xm_log_erros">Só com erro</label>
                            </div>
                            <small class="text-muted" id="xm_log_total"></small>
                        </div>
                        <div class="table-responsive">
                            <table class="table table-sm grid-padrao mb-0">
                                <thead><tr><th>Data</th><th>Chamada</th><th>Resultado</th><th class="text-right">Tempo</th></tr></thead>
                                <tbody id="xm_log"></tbody>
                            </table>
                        </div>
                        <button type="button" class="btn btn-sm btn-light border mt-2 d-none" id="btn_xm_log_mais">Carregar mais</button>
                        <p class="ajuda mb-0 mt-2">Guardado por 30 dias. Não guarda senha, token nem dados pessoais.</p>
                    </div></div>
                </div>
                <?= $this->include('includes/historico_alteracoes') ?>
            </div>

            <div class="barra-acoes">
                <a href="<?= base_url('param/integracoes/loja') ?>" class="btn btn-outline-secondary" id="btn_voltar"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                <button type="button" class="btn btn-outline-primary" id="btn_xm_testar" <?= $bloqueio_testar ?>><i class="fas fa-plug mr-1"></i> Testar conexão</button>
                <button type="button" class="btn btn-primary" id="btn_xm_salvar" <?= $bloqueio_alterar ?>><i class="fas fa-save mr-1"></i> Salvar</button>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
