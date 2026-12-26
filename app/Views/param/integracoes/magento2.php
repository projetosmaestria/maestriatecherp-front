<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * Integrações > Magento 2: conexão com a loja, trava (Maestria ERP × SAX desktop), regras dos pedidos importados, de-para dos
 * métodos de pagamento, estoque, preço, retorno à loja, catálogo/grade/fotos, fila de envio e log das chamadas. Permissões: 1014 (.01 consultar, .03 alterar, .06 testar) ou 315; 433.69
 * para sincronizar os pedidos. A API confere de novo.
 */
?>
<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Magento 2</h1>
                <p>Loja Magento 2 (Adobe Commerce): os pedidos da loja entram no Maestria ERP como pedidos ou orçamentos; o catálogo, as fotos, o estoque e o preço vão do Maestria ERP para a loja, que recebe de volta a nota, o rastreio e os cancelamentos.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-integracao-magento-2', 'a integração com o Magento 2') ?>
                <a href="<?= base_url('param/integracoes/magento2/pedidos') ?>" class="btn btn-outline-secondary" id="btn_pedidos"><i class="fas fa-receipt mr-1"></i> Pedidos importados</a>
                <button type="button" class="btn btn-outline-primary" id="btn_sincronizar" <?= $bloqueio_sincronizar ?>><i class="fas fa-sync-alt mr-1"></i> Sincronizar pedidos</button>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= $bloqueio_loja_alterar ?> <?= $bloqueio_loja_excluir ?>>
    <div class="container-fluid">
        <input type="hidden" id="empresa_inicial" value="<?= esc((string) ($empresa ?? '')) ?>">

        <div id="m2_sem_empresa" class="card d-none">
            <div class="card-body text-center py-5">
                <i class="fas fa-store fa-2x mb-3 text-muted" style="opacity:.5"></i>
                <h5 class="font-weight-bold" id="sem_empresa_titulo">O Magento 2 não está ativado</h5>
                <p class="text-muted mb-3" id="sem_empresa_texto">Ative o Magento 2 na Loja de integrações para configurá-lo aqui.</p>
                <a href="<?= base_url('param/integracoes/loja') ?>" class="btn btn-primary" id="sem_empresa_loja"><i class="fas fa-store mr-1"></i> Abrir a loja de integrações</a>
            </div>
        </div>

        <form id="form_magento2" class="d-none" novalidate onsubmit="return false">
            <div class="alert alert-warning d-none" id="m2_ambiente" role="status"></div>

            <div class="card">
                <div class="card-header d-flex flex-wrap justify-content-between align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Empresa e situação</h3>
                    <span id="m2_estado" class="ml-auto"></span>
                </div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-4 col-12 form-group">
                            <label for="m2_empresa">Empresa</label>
                            <select id="m2_empresa" class="form-control"></select>
                            <p class="ajuda mb-0">Cada empresa tem a sua loja (site) Magento.</p>
                        </div>
                        <div class="col-lg-8 col-12 form-group">
                            <label class="d-block" for="m2_ativo">Integração ligada</label>
                            <div class="d-flex align-items-start" style="gap:.75rem">
                                <div class="custom-control custom-switch mt-1">
                                    <input type="checkbox" class="custom-control-input campo-m2" id="m2_ativo">
                                    <label class="custom-control-label" for="m2_ativo"><span class="sr-only">Integração ligada</span></label>
                                </div>
                                <p class="ajuda mb-0">Ligada, o Maestria ERP recebe os pedidos da loja e envia a ela o catálogo, as fotos, o estoque, o preço e a situação dos pedidos, pelo Maestria ERP ou pelo SAX desktop, conforme "Quem processa". Desligada, nada é lido da loja nem enviado a ela.</p>
                            </div>
                        </div>
                    </div>
                    <div class="row text-center" id="m2_contagens">
                        <div class="col-md-3 col-6 mb-2"><a class="d-block border rounded p-2" href="<?= base_url('param/integracoes/magento2/pedidos?situacao=E') ?>"><div class="h4 mb-0" data-cont="pedidos_pendentes">–</div><small class="text-muted">pedidos com erro</small></a></div>
                        <div class="col-md-3 col-6 mb-2"><a class="d-block border rounded p-2" href="<?= base_url('param/integracoes/magento2/pedidos?pendencia=1') ?>"><div class="h4 mb-0" data-cont="pedidos_com_pendencia">–</div><small class="text-muted">com pendência</small></a></div>
                        <div class="col-md-3 col-6 mb-2"><a class="d-block border rounded p-2" href="#secao_log" data-toggle="collapse"><div class="h4 mb-0" data-cont="chamadas_com_erro_24h">–</div><small class="text-muted">chamadas com erro (24 h)</small></a></div>
                        <div class="col-md-3 col-6 mb-2"><div class="border rounded p-2"><div class="h6 mb-1 mt-1" id="m2_ultima_leitura">–</div><small class="text-muted">última leitura de pedidos</small></div></div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Quem processa: Maestria ERP ou SAX desktop</h3></div>
                <div class="card-body">
                    <div class="d-flex flex-wrap" style="gap:1.5rem">
                        <div class="custom-control custom-radio">
                            <input type="radio" id="m2_proc_desktop" name="m2_processado" value="DESKTOP" class="custom-control-input campo-m2">
                            <label class="custom-control-label" for="m2_proc_desktop">SAX desktop (como hoje)</label>
                        </div>
                        <div class="custom-control custom-radio">
                            <input type="radio" id="m2_proc_web" name="m2_processado" value="WEB" class="custom-control-input campo-m2">
                            <label class="custom-control-label" for="m2_proc_web">Maestria ERP</label>
                        </div>
                    </div>
                    <div class="alert alert-info small py-2 mt-2 mb-0" id="m2_aviso_trava" role="status"></div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Conexão com a loja</h3></div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-6 col-12 form-group">
                            <label for="m2_url" class="obrigatorio">Endereço da loja</label>
                            <input type="url" class="form-control campo-m2" id="m2_url" maxlength="200" placeholder="https://minhaloja.com.br">
                            <p class="ajuda mb-0">O endereço da loja ou da API (…/rest/V1).</p>
                        </div>
                        <div class="col-lg-3 col-6 form-group">
                            <label for="m2_autenticacao">Autenticação</label>
                            <select id="m2_autenticacao" class="form-control campo-m2">
                                <option value="BEARER">Token de integração</option>
                                <option value="OAUTH">OAuth 1.0a (4 chaves)</option>
                            </select>
                        </div>
                        <div class="col-lg-3 col-6 form-group">
                            <label for="m2_website">Site (website)</label>
                            <select id="m2_website" class="form-control campo-m2"><option value="">Todos os sites</option></select>
                            <p class="ajuda mb-0">Use "Testar conexão" para listar.</p>
                        </div>
                    </div>
                    <div class="row" id="m2_bloco_bearer">
                        <div class="col-lg-6 col-12 form-group">
                            <label for="m2_token">Token de integração</label>
                            <input type="password" class="form-control campo-m2" id="m2_token" maxlength="500" autocomplete="new-password">
                            <p class="ajuda mb-0">Por segurança ele nunca é mostrado: em branco, mantém o atual. No Magento 2.4.4 ou mais novo, ligue "Permitir token de integração como Bearer" (Lojas &gt; Configuração &gt; Serviços &gt; OAuth).</p>
                        </div>
                    </div>
                    <div class="row d-none" id="m2_bloco_oauth">
                        <?php foreach (['consumer_key' => 'Consumer key', 'consumer_secret' => 'Consumer secret', 'access_token' => 'Access token', 'token_secret' => 'Access token secret'] as $id => $rotulo): ?>
                            <div class="col-lg-3 col-6 form-group">
                                <label for="m2_<?= $id ?>"><?= $rotulo ?></label>
                                <input type="password" class="form-control campo-m2" id="m2_<?= $id ?>" maxlength="500" autocomplete="new-password">
                            </div>
                        <?php endforeach; ?>
                        <div class="col-12"><p class="ajuda mt-n2">As chaves ficam guardadas cifradas e nunca são mostradas: em branco, mantêm as atuais.</p></div>
                    </div>
                    <div class="row">
                        <div class="col-lg-3 col-6 form-group">
                            <label for="m2_modo_estoque">Estoque na loja</label>
                            <select id="m2_modo_estoque" class="form-control campo-m2">
                                <option value="LEGADO">Estoque padrão</option>
                                <option value="MSI">Várias fontes (MSI)</option>
                            </select>
                        </div>
                        <div class="col-lg-3 col-6 form-group">
                            <label for="m2_fonte">Fonte de estoque (MSI)</label>
                            <input type="text" class="form-control campo-m2" id="m2_fonte" maxlength="64" placeholder="default">
                        </div>
                    </div>
                    <div class="alert small py-2 mb-0 d-none" id="m2_resultado_teste" role="status" aria-live="polite"></div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Pedidos da loja</h3></div>
                <div class="card-body">
                    <p class="ajuda">Pedido pago na loja entra como <b>pedido aprovado</b>; aguardando pagamento entra como <b>orçamento</b> e vira pedido quando for pago. Cancelado na loja é cancelado no Maestria ERP se ainda não foi faturado.</p>
                    <div class="row">
                        <div class="col-lg-4 col-12 form-group">
                            <label for="m2_vendedor_texto" class="obrigatorio">Vendedor padrão</label>
                            <div class="input-group">
                                <input type="text" class="form-control" id="m2_vendedor_texto" readonly placeholder="Escolha o vendedor">
                                <input type="hidden" id="m2_vendedor" class="campo-m2">
                                <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btn_vendedor" aria-label="Buscar vendedor"><i class="fas fa-search"></i></button></div>
                            </div>
                            <p class="ajuda mb-0">Vale quando a loja do pedido não está em "Vendedor de cada loja".</p>
                        </div>
                        <div class="col-lg-4 col-6 form-group">
                            <label for="m2_setor" class="obrigatorio">Setor de estoque</label>
                            <select id="m2_setor" class="form-control campo-m2"><option value="">1º setor de estoque da integração</option></select>
                        </div>
                        <div class="col-lg-4 col-6 form-group">
                            <label for="m2_tabela">Tabela de preços</label>
                            <select id="m2_tabela" class="form-control campo-m2"><option value="">Nenhuma</option></select>
                            <p class="ajuda mb-0">O preço é sempre o praticado na loja.</p>
                        </div>
                        <div class="col-lg-4 col-12 form-group">
                            <label for="m2_transportadora_texto">Transportadora padrão</label>
                            <div class="input-group">
                                <input type="text" class="form-control" id="m2_transportadora_texto" readonly placeholder="Nenhuma">
                                <input type="hidden" id="m2_transportadora" class="campo-m2">
                                <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btn_transportadora" aria-label="Buscar transportadora"><i class="fas fa-search"></i></button></div>
                            </div>
                            <p class="ajuda mb-0">Vale quando o método de envio da loja não está ligado a uma transportadora.</p>
                        </div>
                        <div class="col-lg-4 col-6 form-group">
                            <label for="m2_frete">Modalidade do frete</label>
                            <select id="m2_frete" class="form-control campo-m2">
                                <option value="C">CIF (por conta do remetente)</option>
                                <option value="F">FOB (por conta do destinatário)</option>
                                <option value="T">Por conta de terceiros</option>
                                <option value="R">Próprio, do remetente</option>
                                <option value="D">Próprio, do destinatário</option>
                                <option value="S">Sem frete</option>
                            </select>
                        </div>
                        <div class="col-lg-4 col-6 form-group">
                            <label for="m2_atributo">Atributo do CPF/CNPJ na loja</label>
                            <input type="text" class="form-control campo-m2" id="m2_atributo" maxlength="60" placeholder="cpf">
                            <p class="ajuda mb-0">Usado quando o documento não vem no pedido.</p>
                        </div>
                        <div class="col-lg-4 col-6 form-group">
                            <label for="m2_tipo_padrao" class="obrigatorio">Tipo de recebimento padrão</label>
                            <select id="m2_tipo_padrao" class="form-control campo-m2"><option value="">Escolha</option></select>
                            <p class="ajuda mb-0">Para os métodos de pagamento sem de-para.</p>
                        </div>
                        <div class="col-lg-4 col-6 form-group">
                            <label for="m2_forma_padrao">Forma de pagamento padrão</label>
                            <select id="m2_forma_padrao" class="form-control campo-m2"><option value="">Nenhuma</option></select>
                        </div>
                        <div class="col-lg-4 col-12 form-group">
                            <label for="m2_ler_desde">Ler pedidos alterados a partir de</label>
                            <input type="datetime-local" class="form-control campo-m2" id="m2_ler_desde">
                            <p class="ajuda mb-0">Avança sozinho a cada leitura. Volte a data para ler de novo pedidos antigos (os já importados não duplicam).</p>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Métodos de pagamento da loja</h3>
                    <button type="button" class="btn btn-sm btn-outline-primary ml-auto" id="btn_metodo_novo" <?= $bloqueio_alterar ?>><i class="fas fa-plus mr-1"></i> Adicionar método</button>
                </div>
                <div class="card-body">
                    <p class="ajuda">Cada método da loja vira um tipo de recebimento do Maestria ERP (e, se quiser, uma forma de pagamento para os prazos). As parcelas seguem o número informado pela loja.</p>
                    <div class="alert alert-warning small py-2 d-none" id="m2_sem_depara" role="status"></div>
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao mb-0">
                            <thead><tr><th>Método da loja</th><th>Descrição</th><th>Tipo de recebimento</th><th>Forma de pagamento</th><th style="width:50px"></th></tr></thead>
                            <tbody id="m2_metodos"><tr><td colspan="5" class="text-muted">Carregando...</td></tr></tbody>
                        </table>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Vendedor de cada loja</h3>
                    <button type="button" class="btn btn-sm btn-outline-primary ml-auto" id="btn_vendedor_novo" <?= $bloqueio_alterar ?>><i class="fas fa-plus mr-1"></i> Adicionar vendedor</button>
                </div>
                <div class="card-body">
                    <p class="ajuda">O pedido importado entra com o vendedor da loja em que foi feito. Informe o nome da loja, como vem no pedido, ou o código dela. As lojas dos últimos pedidos aparecem como sugestão.</p>
                    <table class="table table-sm grid-padrao mb-0">
                        <thead><tr class="d-none d-md-table-row"><th>Loja</th><th>Vendedor</th><th style="width:50px"></th></tr></thead>
                        <tbody id="m2_vendedores"><tr class="vazio"><td colspan="3" class="text-muted">Carregando...</td></tr></tbody>
                    </table>
                    <datalist id="m2_lojas_pedidos"></datalist>
                </div>
            </div>

            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Lojas do Magento (sites)</h3>
                    <button type="button" class="btn btn-sm btn-outline-primary ml-auto" id="btn_loja_nova" <?= $bloqueio_loja_nova ?>><i class="fas fa-plus mr-1"></i> Adicionar loja</button>
                </div>
                <div class="card-body">
                    <p class="ajuda">Os sites em que os produtos e as grades podem aparecer. Este cadastro é o mesmo para todas as empresas e é gravado na hora, sem o botão "Salvar". Produto sem loja escolhida vai para o site da integração.</p>
                    <div class="alert alert-info small py-2 d-none" id="m2_sites_novos" role="status"></div>
                    <table class="table table-sm grid-padrao mb-0">
                        <thead><tr><th>Código</th><th>Loja</th><th class="d-none d-md-table-cell">Usada por</th><th class="d-none d-md-table-cell">Situação</th><th style="width:90px"></th></tr></thead>
                        <tbody id="m2_lojas"><tr><td colspan="5" class="text-muted">Carregando...</td></tr></tbody>
                    </table>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Estoque enviado à loja</h3></div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-3 col-12 form-group">
                            <label class="d-block" for="m2_integrar_estoque">Enviar o estoque</label>
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-m2" id="m2_integrar_estoque">
                                <label class="custom-control-label" for="m2_integrar_estoque">Ligado</label>
                            </div>
                            <p class="ajuda mb-0">A cada entrada ou saída de estoque, o saldo vai para a loja em até um minuto.</p>
                        </div>
                        <div class="col-lg-3 col-6 form-group">
                            <label for="m2_calculo_estoque">Cálculo do estoque</label>
                            <select id="m2_calculo_estoque" class="form-control campo-m2">
                                <option value="ESTOQUE_ATUAL">Saldo atual dos setores</option>
                                <option value="ESTOQUE_REAL">Estoque real (fórmula do sistema)</option>
                                <option value="ESTOQUE_CUSTOMIZADO">Fórmula própria</option>
                            </select>
                            <p class="ajuda mb-0 d-none" id="m2_aviso_msi_real"><i class="fas fa-info-circle mr-1"></i>Com o estoque em várias fontes (MSI), vai o <b>saldo atual</b>: a loja já reserva os pedidos dela, e o estoque real descontaria o pedido da loja duas vezes.</p>
                        </div>
                        <div class="col-lg-6 col-6 form-group d-none" id="m2_bloco_formula">
                            <label for="m2_formula_estoque" class="obrigatorio">Fórmula própria</label>
                            <input type="text" class="form-control campo-m2" id="m2_formula_estoque" maxlength="200" placeholder="funEstoqueAtual - funProdVenda">
                            <p class="ajuda mb-0">As mesmas funções da fórmula de estoque real dos parâmetros do sistema.</p>
                        </div>
                    </div>
                    <label class="obrigatorio d-block mb-1">Setores de estoque somados</label>
                    <div id="m2_setores_estoque" class="d-flex flex-wrap" style="gap:.25rem 1.25rem"><span class="text-muted small">Carregando...</span></div>
                    <p class="ajuda mb-0 mt-1">Sem setor marcado nada é enviado (para não zerar a loja). Saldo negativo vai como zero e o produto fica "fora de estoque" na loja.</p>
                </div>
            </div>

            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Preço enviado à loja</h3>
                    <button type="button" class="btn btn-sm btn-outline-primary ml-auto" id="btn_grupo_novo" <?= $bloqueio_alterar ?>><i class="fas fa-plus mr-1"></i> Adicionar grupo de cliente</button>
                </div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-3 col-12 form-group">
                            <label class="d-block" for="m2_integrar_preco">Enviar os preços</label>
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-m2" id="m2_integrar_preco">
                                <label class="custom-control-label" for="m2_integrar_preco">Ligado</label>
                            </div>
                        </div>
                        <div class="col-lg-5 col-12 form-group">
                            <label for="m2_tabela_base">Tabela do preço na loja</label>
                            <select id="m2_tabela_base" class="form-control campo-m2"><option value="">Nenhuma</option></select>
                            <p class="ajuda mb-0">O preço desta tabela é o preço do produto na loja; a promoção marcada vai como preço promocional, até a validade.</p>
                        </div>
                    </div>
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao mb-0">
                            <thead><tr><th>Tabela de preços</th><th>Grupo de cliente na loja</th><th style="width:50px"></th></tr></thead>
                            <tbody id="m2_grupos"></tbody>
                        </table>
                    </div>
                    <p class="ajuda mb-0 mt-1">Preço especial por grupo de cliente (ex.: atacado): informe o código do grupo na loja (ex.: Wholesale). Os outros preços por quantidade cadastrados na loja são mantidos.</p>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Situação do pedido de volta para a loja</h3></div>
                <div class="card-body">
                    <div class="row">
                        <?php foreach ([
                            ['comentario_faturado', 'Comentário ao faturar', 'Ao faturar no Maestria ERP, o pedido da loja ganha um comentário com o número, a série e a chave da nota.'],
                            ['enviar_fatura', 'Criar a fatura na loja', 'Com o pedido todo faturado no Maestria ERP, cria a fatura (invoice) na loja, se ela ainda não tiver.'],
                            ['enviar_rastreio', 'Enviar o rastreio', 'O código de rastreio do faturamento cria o envio na loja, com a transportadora.'],
                            ['enviado_ao_faturar', 'Marcar como enviado ao faturar', 'Sem esperar o rastreio: o envio vai com o número da nota (como o SAX desktop).'],
                            ['enviar_cancelamento', 'Cancelar na loja', 'Pedido cancelado no Maestria ERP é cancelado na loja (se a loja ainda não o faturou).'],
                            ['notificar_cliente', 'Avisar o cliente por e-mail', 'A loja manda o e-mail da fatura, do envio e do comentário.'],
                        ] as [$id, $rotulo, $ajuda]): ?>
                            <div class="col-lg-4 col-md-6 col-12 form-group">
                                <div class="custom-control custom-switch">
                                    <input type="checkbox" class="custom-control-input campo-m2" id="m2_<?= $id ?>">
                                    <label class="custom-control-label" for="m2_<?= $id ?>"><?= $rotulo ?></label>
                                </div>
                                <p class="ajuda mb-0"><?= $ajuda ?></p>
                            </div>
                        <?php endforeach; ?>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="m2_status_faturado">Status na loja ao faturar</label>
                            <input type="text" class="form-control campo-m2" id="m2_status_faturado" maxlength="50" placeholder="Não muda o status">
                            <p class="ajuda mb-0">Código de um status da loja (ex.: faturado), junto com o comentário.</p>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-m2" id="m2_conferencia_noturna">
                                <label class="custom-control-label" for="m2_conferencia_noturna">Conferência noturna</label>
                            </div>
                            <p class="ajuda mb-0">De madrugada, reenvia o estoque e o preço de todos os produtos ligados.</p>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card" id="card_catalogo">
                <div class="card-header d-flex flex-wrap align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Catálogo enviado à loja</h3>
                    <button type="button" class="btn btn-sm btn-outline-primary ml-auto" id="btn_atributo_novo" <?= $bloqueio_alterar ?>><i class="fas fa-plus mr-1"></i> Adicionar atributo da grade</button>
                </div>
                <div class="card-body">
                    <p class="ajuda">O Maestria ERP é a fonte do catálogo: marcas, grupos e subgrupos (categorias), produtos, grades (produtos configuráveis) e fotos vão do Maestria ERP para a loja pela fila abaixo. Os produtos e grades enviados são os marcados para a loja no cadastro (SAX desktop: Produtos ou Grades &gt; botão direito &gt; Integrações &gt; Magento 2). Preço e estoque continuam pelas opções acima.</p>
                    <div class="row">
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="m2_conjunto" class="obrigatorio">Conjunto de atributos dos produtos novos</label>
                            <select id="m2_conjunto" class="form-control campo-m2"><option value="">Escolha (clique em Testar conexão)</option></select>
                            <p class="ajuda mb-0">A loja exige um conjunto ao criar o produto. Os produtos que já estão na loja não mudam de conjunto.</p>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="m2_categoria_raiz">Categoria raiz dos grupos</label>
                            <input type="number" class="form-control campo-m2" id="m2_categoria_raiz" min="1" step="1" placeholder="2">
                            <p class="ajuda mb-0">Número da categoria da loja onde ficam os grupos do Maestria ERP (padrão 2, "Default Category"). O subgrupo fica dentro do grupo.</p>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <div class="custom-control custom-switch mt-md-4">
                                <input type="checkbox" class="custom-control-input campo-m2" id="m2_enviar_fotos">
                                <label class="custom-control-label" for="m2_enviar_fotos">Enviar as fotos</label>
                            </div>
                            <p class="ajuda mb-0">Só as fotos novas ou alteradas vão; a que sai do cadastro sai da loja. A 1ª foto é a principal.</p>
                        </div>
                    </div>
                    <h4 class="h6 font-weight-bold mt-2">Atributos da loja</h4>
                    <p class="ajuda">Código de cada atributo na loja. Deixe em branco para não enviar.</p>
                    <div class="row">
                        <div class="col-lg-3 col-md-6 col-6 form-group">
                            <label for="m2_atributo_marca">Marca</label>
                            <input type="text" class="form-control campo-m2" id="m2_atributo_marca" maxlength="60" placeholder="manufacturer">
                        </div>
                        <div class="col-lg-3 col-md-6 col-6 form-group">
                            <label for="m2_atributo_codigo_barras">Código de barras (Nº do fabricante)</label>
                            <input type="text" class="form-control campo-m2" id="m2_atributo_codigo_barras" maxlength="60" placeholder="codigo_de_barras">
                        </div>
                        <div class="col-lg-3 col-md-6 col-6 form-group">
                            <label for="m2_fator_peso">Fator de peso</label>
                            <input type="text" class="form-control campo-m2" id="m2_fator_peso" maxlength="12" inputmode="decimal" placeholder="1">
                            <p class="ajuda mb-0">Só quando a unidade do peso não está definida nos Parâmetros do sistema (gramas são divididas por 1.000).</p>
                        </div>
                    </div>
                    <div class="row">
                        <?php foreach ([['largura', 'Largura', 'correios_width'], ['altura', 'Altura', 'correios_height'], ['comprimento', 'Comprimento', 'correios_depth']] as [$id, $rotulo, $padrao]): ?>
                            <div class="col-lg-4 col-md-6 col-12 form-group">
                                <label for="m2_caracteristica_<?= $id ?>"><?= $rotulo ?></label>
                                <div class="input-group">
                                    <select id="m2_caracteristica_<?= $id ?>" class="form-control campo-m2" aria-label="Característica do produto com a <?= strtolower($rotulo) ?>"><option value="">Não envia</option></select>
                                    <input type="text" class="form-control campo-m2" id="m2_atributo_<?= $id ?>" maxlength="60" placeholder="<?= $padrao ?>" aria-label="Atributo da <?= strtolower($rotulo) ?> na loja">
                                </div>
                                <p class="ajuda mb-0">Característica do produto no Maestria ERP → atributo na loja.</p>
                            </div>
                        <?php endforeach; ?>
                    </div>
                    <h4 class="h6 font-weight-bold mt-2">Atributos da grade</h4>
                    <p class="ajuda">Sem linha, a característica da grade é procurada na loja pelo nome (ex.: "Cor" acha o atributo "Cor"). Use quando o nome é diferente. O atributo precisa ser uma lista suspensa, de escopo global, no conjunto de atributos; os valores que faltam são criados.</p>
                    <div class="table-responsive">
                        <table class="table table-sm mb-0">
                            <thead><tr><th>Característica da grade</th><th>Atributo na loja</th><th style="width:48px"></th></tr></thead>
                            <tbody id="m2_atributos_grade"></tbody>
                        </table>
                    </div>
                </div>
            </div>

            <div class="card" id="card_fila">
                <div class="card-header d-flex flex-wrap align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Fila de envio à loja</h3>
                    <div class="ml-auto d-flex flex-wrap" style="gap:.5rem">
                        <button type="button" class="btn btn-sm btn-outline-secondary" id="btn_fila_conferir" <?= $bloqueio_dados ?>><i class="fas fa-boxes mr-1"></i> Enviar estoque e preço de todos</button>
                        <button type="button" class="btn btn-sm btn-outline-primary" id="btn_fila_enviar" <?= $bloqueio_dados ?>><i class="fas fa-paper-plane mr-1"></i> Enviar agora</button>
                    </div>
                </div>
                <div class="card-body">
                    <div class="d-flex flex-wrap align-items-center mb-2" style="gap:.75rem">
                        <select id="m2_fila_situacao" class="form-control form-control-sm" style="max-width:260px" aria-label="Situação">
                            <option value="">Todas</option>
                            <option value="com_erro,esgotada">Com erro</option>
                            <option value="esgotada">Aguardando você</option>
                            <option value="aguardando">Aguardando envio</option>
                            <option value="catalogo">Serviço padronizado (ainda pelo desktop)</option>
                        </select>
                        <small class="text-muted" id="m2_fila_resumo"></small>
                        <div class="ml-auto d-flex flex-wrap" style="gap:.5rem">
                            <button type="button" class="btn btn-sm btn-outline-primary" id="btn_fila_reenviar" disabled <?= $bloqueio_dados ?>><i class="fas fa-redo mr-1"></i> Reenviar</button>
                            <button type="button" class="btn btn-sm btn-outline-danger" id="btn_fila_excluir" disabled <?= $bloqueio_excluir ?>><i class="fas fa-trash mr-1"></i> Excluir</button>
                        </div>
                    </div>
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao mb-0">
                            <thead><tr><th style="width:32px"><input type="checkbox" id="m2_fila_todos" aria-label="Marcar todos"></th><th>O que</th><th class="d-none d-md-table-cell">Situação</th><th class="d-none d-md-table-cell">Último resultado</th><th class="d-none d-md-table-cell text-right">Desde</th></tr></thead>
                            <tbody id="m2_fila"><tr><td colspan="5" class="text-muted">Carregando...</td></tr></tbody>
                        </table>
                    </div>
                    <button type="button" class="btn btn-sm btn-light border mt-2 d-none" id="btn_fila_mais">Carregar mais</button>
                    <p class="ajuda mb-0 mt-2">Com erro, o Maestria ERP tenta de novo sozinho depois de 5, 15, 60 e 240 minutos; depois de 5 tentativas a pendência espera você reenviar ou excluir. Só o serviço padronizado ainda é enviado pelo SAX desktop.</p>
                </div>
            </div>

            <div class="secoes-recolhiveis mt-3">
                <div class="card" id="card_log">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_log" role="button" aria-expanded="false" aria-controls="secao_log">
                            <span>Log das chamadas à loja <small class="d-none d-md-inline">· leituras de pedidos, envios da fila e testes de conexão</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_log" class="collapse"><div class="card-body">
                        <div class="d-flex flex-wrap align-items-center mb-2" style="gap:.75rem">
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input" id="m2_log_erros">
                                <label class="custom-control-label" for="m2_log_erros">Só com erro</label>
                            </div>
                            <small class="text-muted" id="m2_log_total"></small>
                        </div>
                        <div class="table-responsive">
                            <table class="table table-sm grid-padrao mb-0">
                                <thead><tr><th>Data</th><th>Chamada</th><th>Resultado</th><th class="text-right">Tempo</th></tr></thead>
                                <tbody id="m2_log"></tbody>
                            </table>
                        </div>
                        <button type="button" class="btn btn-sm btn-light border mt-2 d-none" id="btn_log_mais">Carregar mais</button>
                        <p class="ajuda mb-0 mt-2">Guardado por 30 dias. Não guarda token, chaves nem dados pessoais.</p>
                    </div></div>
                </div>
                <?= $this->include('includes/historico_alteracoes') ?>
            </div>

            <div class="barra-acoes">
                <a href="<?= base_url('param/integracoes/loja') ?>" class="btn btn-outline-secondary" id="btn_voltar"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                <button type="button" class="btn btn-outline-primary" id="btn_m2_testar" <?= $bloqueio_testar ?>><i class="fas fa-plug mr-1"></i> Testar conexão</button>
                <button type="button" class="btn btn-primary" id="btn_m2_salvar" <?= $bloqueio_alterar ?>><i class="fas fa-save mr-1"></i> Salvar</button>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
