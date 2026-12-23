<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * Integrações > Commerceplus: acesso à loja (endereço, usuário e senha), trava (Maestria ERP × SAX desktop), regras dos pedidos e
 * orçamentos importados, instituições de pagamento, canais de venda e tipos de frete, produtos e fotos (FTP), estoque, preço,
 * nota fiscal, fila de envio e log das chamadas.
 * Permissões: 1014 (.01 consultar, .03 alterar, .06 testar) ou 315; 433.54 para sincronizar os pedidos, 433.53 para a fila
 * e 433.55 para excluir pendências. A API confere de novo.
 */
?>
<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Commerceplus</h1>
                <p>Loja virtual na Commerceplus: os pedidos da loja entram no Maestria ERP como pedido ou orçamento; o produto, as fotos, o estoque, o preço, a nota e o rastreio vão do Maestria ERP para a loja.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-integracao-commerceplus', 'a integração com a Commerceplus') ?>
                <a href="<?= base_url('param/integracoes/commerceplus/pedidos') ?>" class="btn btn-outline-secondary" id="btn_pedidos"><i class="fas fa-receipt mr-1"></i> Pedidos importados</a>
                <button type="button" class="btn btn-outline-primary" id="btn_sincronizar" <?= $bloqueio_sincronizar ?>><i class="fas fa-sync-alt mr-1"></i> Sincronizar pedidos</button>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <input type="hidden" id="empresa_inicial" value="<?= esc((string) ($empresa ?? '')) ?>">

        <div id="cp_sem_empresa" class="card d-none">
            <div class="card-body text-center py-5">
                <i class="fas fa-shopping-bag fa-2x mb-3 text-muted" style="opacity:.5"></i>
                <h5 class="font-weight-bold" id="sem_empresa_titulo">A Commerceplus não está ativada</h5>
                <p class="text-muted mb-3" id="sem_empresa_texto">Ative a Commerceplus na Loja de integrações para configurá-la aqui.</p>
                <a href="<?= base_url('param/integracoes/loja') ?>" class="btn btn-primary" id="sem_empresa_loja"><i class="fas fa-store mr-1"></i> Abrir a loja de integrações</a>
            </div>
        </div>

        <form id="form_commerceplus" class="d-none" novalidate onsubmit="return false">
            <div class="alert alert-warning d-none" id="cp_ambiente" role="status"></div>

            <div class="card">
                <div class="card-header d-flex flex-wrap justify-content-between align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Empresa e situação</h3>
                    <span id="cp_estado" class="ml-auto"></span>
                </div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-4 col-12 form-group">
                            <label for="cp_empresa">Empresa</label>
                            <select id="cp_empresa" class="form-control"></select>
                            <p class="ajuda mb-0">Cada empresa tem a sua loja na Commerceplus.</p>
                        </div>
                        <div class="col-lg-8 col-12 form-group">
                            <label class="d-block" for="cp_ativo">Integração ligada</label>
                            <div class="d-flex align-items-start" style="gap:.75rem">
                                <div class="custom-control custom-switch mt-1">
                                    <input type="checkbox" class="custom-control-input campo-cp" id="cp_ativo">
                                    <label class="custom-control-label" for="cp_ativo"><span class="sr-only">Integração ligada</span></label>
                                </div>
                                <p class="ajuda mb-0">Ligada, o Maestria ERP recebe os pedidos da loja e envia a ela os produtos, o estoque, o preço, a nota e o rastreio, pelo Maestria ERP ou pelo SAX desktop, conforme "Quem processa". Desligada, nada é lido da loja nem enviado a ela.</p>
                            </div>
                        </div>
                    </div>
                    <div class="row text-center" id="cp_contagens">
                        <div class="col-md-3 col-6 mb-2"><a class="d-block border rounded p-2" href="<?= base_url('param/integracoes/commerceplus/pedidos?situacao=E') ?>" id="cp_link_erros"><div class="h4 mb-0" data-cont="pedidos_pendentes">–</div><small class="text-muted">pedidos com erro ou aguardando</small></a></div>
                        <div class="col-md-3 col-6 mb-2"><a class="d-block border rounded p-2" href="<?= base_url('param/integracoes/commerceplus/pedidos?pendencia=1') ?>" id="cp_link_pendencia"><div class="h4 mb-0" data-cont="pedidos_com_pendencia">–</div><small class="text-muted">com pendência</small></a></div>
                        <div class="col-md-3 col-6 mb-2"><a class="d-block border rounded p-2" href="#secao_log" data-toggle="collapse"><div class="h4 mb-0" data-cont="chamadas_com_erro_24h">–</div><small class="text-muted">chamadas com erro (24 h)</small></a></div>
                        <div class="col-md-3 col-6 mb-2"><a class="d-block border rounded p-2" href="#card_fila"><div class="h4 mb-0" data-cont="fila">–</div><small class="text-muted">na fila de envio à loja</small></a></div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Acesso à loja</h3></div>
                <div class="card-body">
                    <label class="d-block mb-1">Quem processa</label>
                    <div class="d-flex flex-wrap mb-2" style="gap:1.5rem">
                        <div class="custom-control custom-radio">
                            <input type="radio" id="cp_proc_desktop" name="cp_processado" value="DESKTOP" class="custom-control-input campo-cp">
                            <label class="custom-control-label" for="cp_proc_desktop">SAX desktop (como hoje)</label>
                        </div>
                        <div class="custom-control custom-radio">
                            <input type="radio" id="cp_proc_web" name="cp_processado" value="WEB" class="custom-control-input campo-cp">
                            <label class="custom-control-label" for="cp_proc_web">Maestria ERP</label>
                        </div>
                    </div>
                    <div class="alert alert-info small py-2 mb-3" id="cp_aviso_trava" role="status"></div>
                    <div class="row">
                        <div class="col-lg-4 col-12 form-group">
                            <label for="cp_url" class="obrigatorio">Endereço da API</label>
                            <input type="url" class="form-control campo-cp" id="cp_url" maxlength="200" placeholder="https://">
                            <p class="ajuda mb-0">O endereço da API informado pela Commerceplus.</p>
                        </div>
                        <div class="col-lg-4 col-12 form-group">
                            <label for="cp_usuario" class="obrigatorio">Usuário</label>
                            <input type="text" class="form-control campo-cp" id="cp_usuario" maxlength="200" autocomplete="off">
                            <p class="ajuda mb-0">O usuário da API, fornecido pela Commerceplus.</p>
                        </div>
                        <div class="col-lg-4 col-12 form-group">
                            <label for="cp_senha" class="obrigatorio">Senha</label>
                            <input type="password" class="form-control campo-cp" id="cp_senha" maxlength="300" autocomplete="new-password">
                            <p class="ajuda mb-0">A senha da API, fornecida pela Commerceplus.</p>
                        </div>
                    </div>
                    <p class="ajuda mb-2">Por segurança a senha fica guardada cifrada e nunca é mostrada: em branco, mantém a atual.</p>
                    <div class="alert small py-2 mb-0 d-none" id="cp_resultado_teste" role="status" aria-live="polite"></div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Pedidos da loja</h3></div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-3 col-md-6 col-12 form-group">
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-cp" id="cp_sincronizar_pedidos">
                                <label class="custom-control-label" for="cp_sincronizar_pedidos">Importar os pedidos</label>
                            </div>
                            <p class="ajuda mb-0">O pedido aprovado na loja entra como pedido aprovado.</p>
                        </div>
                        <div class="col-lg-3 col-md-6 col-12 form-group">
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-cp" id="cp_sincronizar_orcamentos">
                                <label class="custom-control-label" for="cp_sincronizar_orcamentos">Importar os que aguardam pagamento</label>
                            </div>
                            <p class="ajuda mb-0">Entram como orçamento e viram pedido quando a loja aprova o pagamento.</p>
                        </div>
                        <div class="col-lg-3 col-md-6 col-12 form-group">
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-cp" id="cp_separar_produtos">
                                <label class="custom-control-label" for="cp_separar_produtos">Separar os produtos ao importar</label>
                            </div>
                            <p class="ajuda mb-0">O pedido entra com os produtos já separados.</p>
                        </div>
                        <div class="col-lg-3 col-md-6 col-12 form-group">
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-cp" id="cp_estoque_ao_importar">
                                <label class="custom-control-label" for="cp_estoque_ao_importar">Enviar o estoque ao importar</label>
                            </div>
                            <p class="ajuda mb-0">Os produtos do pedido entram na fila para a loja receber o estoque atualizado.</p>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-lg-3 col-md-6 col-12 form-group">
                            <label for="cp_vendedor_texto" class="obrigatorio">Vendedor padrão</label>
                            <div class="input-group">
                                <input type="text" class="form-control" id="cp_vendedor_texto" readonly placeholder="Escolha o vendedor">
                                <input type="hidden" id="cp_vendedor" class="campo-cp">
                                <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btn_vendedor" aria-label="Buscar vendedor"><i class="fas fa-search"></i></button></div>
                            </div>
                            <p class="ajuda mb-0">O vendedor de todos os pedidos da loja.</p>
                        </div>
                        <div class="col-lg-3 col-md-6 col-12 form-group">
                            <label for="cp_setor">Setor de estoque</label>
                            <select id="cp_setor" class="form-control campo-cp"><option value="">1º setor de estoque da integração</option></select>
                        </div>
                        <div class="col-lg-3 col-md-6 col-12 form-group">
                            <label for="cp_tabela_pedido">Tabela de preços dos pedidos</label>
                            <select id="cp_tabela_pedido" class="form-control campo-cp"><option value="">A mesma enviada à loja</option></select>
                            <p class="ajuda mb-0">Fica gravada no pedido; o preço de cada item é o da loja.</p>
                        </div>
                        <div class="col-lg-3 col-md-6 col-12 form-group">
                            <label for="cp_frete">Modalidade do frete</label>
                            <select id="cp_frete" class="form-control campo-cp">
                                <option value="C">CIF (por conta do remetente)</option>
                                <option value="F">FOB (por conta do destinatário)</option>
                                <option value="T">Por conta de terceiros</option>
                                <option value="R">Próprio, do remetente</option>
                                <option value="D">Próprio, do destinatário</option>
                                <option value="S">Sem frete</option>
                            </select>
                        </div>
                    </div>
                    <p class="ajuda mb-0">O cliente é procurado pelo CPF ou CNPJ. Em cliente já cadastrado, só os campos vazios são preenchidos; o endereço de entrega fica no pedido.</p>
                </div>
            </div>

            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Instituições de pagamento da loja</h3>
                    <button type="button" class="btn btn-sm btn-outline-primary ml-auto" id="btn_forma_nova" <?= $bloqueio_alterar ?>><i class="fas fa-plus mr-1"></i> Adicionar instituição</button>
                </div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-4 col-6 form-group">
                            <label for="cp_tipo_padrao" class="obrigatorio">Tipo de recebimento padrão</label>
                            <select id="cp_tipo_padrao" class="form-control campo-cp"><option value="">Escolha</option></select>
                            <p class="ajuda mb-0">Para o pedido sem instituição de pagamento.</p>
                        </div>
                        <div class="col-lg-4 col-6 form-group">
                            <label for="cp_tipo_cartao">Tipo de recebimento de cartão</label>
                            <select id="cp_tipo_cartao" class="form-control campo-cp"><option value="">O padrão</option></select>
                            <p class="ajuda mb-0">Para o pedido com instituição de pagamento que ainda não está na lista abaixo.</p>
                        </div>
                        <div class="col-lg-4 col-12 form-group">
                            <label for="cp_forma_padrao">Forma de pagamento padrão</label>
                            <select id="cp_forma_padrao" class="form-control campo-cp"><option value="">Nenhuma</option></select>
                        </div>
                    </div>
                    <p class="ajuda">A loja informa em cada pedido o CNPJ da instituição que processou o pagamento (Mercado Pago, Pagar.me, banco do boleto...). Ligue cada CNPJ a um tipo de recebimento do Maestria ERP (e, se quiser, a uma forma de pagamento para os prazos). As parcelas seguem o número informado pela loja.</p>
                    <div class="alert alert-warning small py-2 d-none" id="cp_sem_depara" role="status"></div>
                    <div class="alert alert-info small py-2 d-none" id="cp_formas_loja" role="status"></div>
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao mb-0">
                            <thead><tr><th>CNPJ da instituição</th><th>Descrição</th><th>Tipo de recebimento</th><th>Forma de pagamento</th><th style="width:50px"></th></tr></thead>
                            <tbody id="cp_formas"><tr><td colspan="5" class="text-muted">Carregando...</td></tr></tbody>
                        </table>
                    </div>
                    <datalist id="cp_formas_sugestoes"></datalist>
                </div>
            </div>

            <div class="card" id="card_canais">
                <div class="card-header"><h3 class="card-title mb-0">Canais de venda e tipos de frete</h3></div>
                <div class="card-body">
                    <div class="d-flex flex-wrap align-items-center mb-1" style="gap:.5rem">
                        <h4 class="h6 font-weight-bold mb-0">Canais de venda × intermediador</h4>
                        <button type="button" class="btn btn-sm btn-outline-primary ml-auto" id="btn_canal_novo" <?= $bloqueio_alterar ?>><i class="fas fa-plus mr-1"></i> Adicionar canal</button>
                    </div>
                    <p class="ajuda">O pedido de cada canal (loja própria ou marketplace) entra com o fornecedor intermediador da linha. Use o nome do canal como aparece nos pedidos da loja. O pedido com intermediador sem ligação espera na lista de pedidos, e a ligação também pode ser feita lá. Vale para todas as empresas.</p>
                    <div class="alert alert-info small py-2 d-none" id="cp_canais_loja" role="status"></div>
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao mb-3">
                            <thead><tr><th style="width:35%">Canal na loja</th><th>Intermediador</th><th style="width:50px"></th></tr></thead>
                            <tbody id="cp_canais"><tr><td colspan="3" class="text-muted">Carregando...</td></tr></tbody>
                        </table>
                    </div>
                    <div class="d-flex flex-wrap align-items-center mb-1" style="gap:.5rem">
                        <h4 class="h6 font-weight-bold mb-0">Tipos de frete × transportadora</h4>
                        <button type="button" class="btn btn-sm btn-outline-primary ml-auto" id="btn_envio_novo" <?= $bloqueio_alterar ?>><i class="fas fa-plus mr-1"></i> Adicionar tipo de frete</button>
                    </div>
                    <p class="ajuda">O tipo de frete do pedido na loja define a transportadora. Pedido com tipo de frete sem ligação espera na lista de pedidos até você ligá-lo, aqui ou lá. Cada transportadora guarda um tipo de frete só.</p>
                    <div class="alert alert-info small py-2 d-none" id="cp_envios_loja" role="status"></div>
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao mb-0">
                            <thead><tr><th style="width:35%">Tipo de frete na loja</th><th>Transportadora</th><th style="width:50px"></th></tr></thead>
                            <tbody id="cp_envios"><tr><td colspan="3" class="text-muted">Carregando...</td></tr></tbody>
                        </table>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Produtos e fotos enviados à loja</h3></div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-4 col-12 form-group">
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-cp" id="cp_integrar_produto">
                                <label class="custom-control-label" for="cp_integrar_produto">Enviar o cadastro dos produtos</label>
                            </div>
                            <p class="ajuda mb-0">A Commerceplus só recebe produto novo: o que já existe na loja tem o preço e o estoque atualizados, e o cadastro é alterado no painel da loja.</p>
                        </div>
                        <div class="col-lg-2 col-6 form-group">
                            <label for="cp_mpn">Código do fabricante (MPN)</label>
                            <select id="cp_mpn" class="form-control campo-cp">
                                <option value="IDENTIFICACAO_1">Referência</option>
                                <option value="IDENTIFICACAO_2">Outro código</option>
                            </select>
                        </div>
                        <?php foreach (['largura' => 'Largura', 'altura' => 'Altura', 'comprimento' => 'Comprimento'] as $medida => $rotulo): ?>
                        <div class="col-lg-2 col-6 form-group">
                            <label for="cp_caracteristica_<?= $medida ?>"><?= $rotulo ?></label>
                            <select id="cp_caracteristica_<?= $medida ?>" class="form-control campo-cp" aria-describedby="cp_ajuda_medidas"><option value="">Não envia</option></select>
                        </div>
                        <?php endforeach ?>
                    </div>
                    <p class="ajuda" id="cp_ajuda_medidas">Largura, altura e comprimento: a característica do produto que guarda cada medida.</p>
                    <h4 class="h6 font-weight-bold mb-1">Fotos por FTP</h4>
                    <p class="ajuda">As fotos do produto sobem para este FTP e a loja as lê pelo endereço das imagens. Sem FTP, a loja lê as fotos direto do Maestria ERP. Foto com problema gera um aviso e não impede o envio do produto.</p>
                    <div class="row">
                        <div class="col-lg-3 col-md-6 col-12 form-group">
                            <label for="cp_ftp_servidor">Servidor</label>
                            <input type="text" class="form-control campo-cp" id="cp_ftp_servidor" maxlength="200" placeholder="ftp.sualoja.com.br" autocomplete="off">
                        </div>
                        <div class="col-lg-3 col-md-6 col-12 form-group">
                            <label for="cp_ftp_usuario">Usuário do FTP</label>
                            <input type="text" class="form-control campo-cp" id="cp_ftp_usuario" maxlength="200" autocomplete="off">
                        </div>
                        <div class="col-lg-3 col-md-6 col-12 form-group">
                            <label for="cp_ftp_senha">Senha do FTP</label>
                            <input type="password" class="form-control campo-cp" id="cp_ftp_senha" maxlength="300" autocomplete="new-password">
                        </div>
                        <div class="col-lg-3 col-md-6 col-12 form-group">
                            <label for="cp_ftp_url_imagens">Endereço das imagens</label>
                            <input type="text" class="form-control campo-cp" id="cp_ftp_url_imagens" maxlength="200" placeholder="imagens">
                            <p class="ajuda mb-0">O endereço completo ou só a pasta em que as fotos aparecem no site.</p>
                        </div>
                    </div>
                    <div class="custom-control custom-switch">
                        <input type="checkbox" class="custom-control-input campo-cp" id="cp_ftp_seguro">
                        <label class="custom-control-label" for="cp_ftp_seguro">Conexão segura (TLS)</label>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Estoque, preço e nota enviados à loja</h3></div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-3 col-12 form-group">
                            <label class="d-block" for="cp_integrar_estoque">Enviar o estoque</label>
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-cp" id="cp_integrar_estoque">
                                <label class="custom-control-label" for="cp_integrar_estoque">Ligado</label>
                            </div>
                        </div>
                        <div class="col-lg-3 col-6 form-group">
                            <label for="cp_calculo_estoque">Cálculo do estoque</label>
                            <select id="cp_calculo_estoque" class="form-control campo-cp">
                                <option value="ESTOQUE_ATUAL">Saldo atual dos setores</option>
                                <option value="ESTOQUE_REAL">Estoque real (fórmula do sistema)</option>
                                <option value="ESTOQUE_CUSTOMIZADO">Fórmula própria</option>
                            </select>
                        </div>
                        <div class="col-lg-6 col-6 form-group d-none" id="cp_bloco_formula">
                            <label for="cp_formula_estoque" class="obrigatorio">Fórmula própria</label>
                            <input type="text" class="form-control campo-cp" id="cp_formula_estoque" maxlength="200" placeholder="funEstoqueAtual - funProdVenda">
                            <p class="ajuda mb-0">As mesmas funções da fórmula de estoque real dos parâmetros do sistema.</p>
                        </div>
                    </div>
                    <label class="d-block mb-1">Setores de estoque somados</label>
                    <div id="cp_setores_estoque" class="d-flex flex-wrap" style="gap:.25rem 1.25rem"><span class="text-muted small">Carregando...</span></div>
                    <p class="ajuda mb-3 mt-1">Sem setor marcado nada é enviado (para não zerar a loja). Saldo negativo vai como zero.</p>
                    <div class="row">
                        <div class="col-lg-3 col-12 form-group">
                            <label class="d-block" for="cp_integrar_preco">Enviar os preços</label>
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-cp" id="cp_integrar_preco">
                                <label class="custom-control-label" for="cp_integrar_preco">Ligado</label>
                            </div>
                        </div>
                        <div class="col-lg-5 col-12 form-group">
                            <label for="cp_tabela_produto">Tabela de preços</label>
                            <select id="cp_tabela_produto" class="form-control campo-cp"><option value="">Nenhuma</option></select>
                            <p class="ajuda mb-0">O preço desta tabela vai para a loja (a promoção marcada, dentro da validade, vai como preço promocional).</p>
                        </div>
                        <div class="col-lg-4 col-12 form-group">
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-cp" id="cp_conferencia_noturna">
                                <label class="custom-control-label" for="cp_conferencia_noturna">Conferência noturna</label>
                            </div>
                            <p class="ajuda mb-0">De madrugada, reenvia o estoque e o preço de todos os produtos ligados à loja.</p>
                        </div>
                    </div>
                    <div class="custom-control custom-switch">
                        <input type="checkbox" class="custom-control-input campo-cp" id="cp_enviar_xml">
                        <label class="custom-control-label" for="cp_enviar_xml">Enviar também o XML da nota</label>
                    </div>
                    <p class="ajuda mb-0">O número, a série e a chave da nota autorizada e o código de rastreio vão sempre. O XML só vai com esta opção ligada.</p>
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
                        <select id="cp_fila_situacao" class="form-control form-control-sm" style="max-width:260px" aria-label="Situação">
                            <option value="">Todas</option>
                            <option value="com_erro,esgotada">Com erro</option>
                            <option value="esgotada">Aguardando você</option>
                            <option value="aguardando">Aguardando envio</option>
                            <option value="nao_enviado">Não enviadas pela integração</option>
                        </select>
                        <small class="text-muted" id="cp_fila_resumo"></small>
                        <div class="ml-auto d-flex flex-wrap" style="gap:.5rem">
                            <button type="button" class="btn btn-sm btn-outline-primary" id="btn_fila_reenviar" disabled <?= $bloqueio_dados ?>><i class="fas fa-redo mr-1"></i> Reenviar</button>
                            <button type="button" class="btn btn-sm btn-outline-danger" id="btn_fila_excluir" disabled <?= $bloqueio_excluir ?>><i class="fas fa-trash mr-1"></i> Excluir</button>
                        </div>
                    </div>
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao mb-0">
                            <thead><tr><th style="width:32px"><input type="checkbox" id="cp_fila_todos" aria-label="Marcar todos"></th><th>O que</th><th class="d-none d-md-table-cell">Situação</th><th class="d-none d-md-table-cell">Último resultado</th><th class="d-none d-md-table-cell text-right">Desde</th></tr></thead>
                            <tbody id="cp_fila"><tr><td colspan="5" class="text-muted">Carregando...</td></tr></tbody>
                        </table>
                    </div>
                    <button type="button" class="btn btn-sm btn-light border mt-2 d-none" id="btn_fila_mais">Carregar mais</button>
                    <p class="ajuda mb-0 mt-2">Os produtos, o estoque, o preço, a nota e o rastreio vão à loja pela fila, a cada minuto. Com erro, o Maestria ERP tenta de novo sozinho depois de 5, 15, 60 e 240 minutos; depois de 5 tentativas a pendência espera você reenviar ou excluir. Os produtos enviados são os marcados para a loja no cadastro (Produtos ou Grades &gt; Mais ações &gt; Commerceplus).</p>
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
                                <input type="checkbox" class="custom-control-input" id="cp_log_erros">
                                <label class="custom-control-label" for="cp_log_erros">Só com erro</label>
                            </div>
                            <small class="text-muted" id="cp_log_total"></small>
                        </div>
                        <div class="table-responsive">
                            <table class="table table-sm grid-padrao mb-0">
                                <thead><tr><th>Data</th><th>Chamada</th><th>Resultado</th><th class="text-right">Tempo</th></tr></thead>
                                <tbody id="cp_log"></tbody>
                            </table>
                        </div>
                        <button type="button" class="btn btn-sm btn-light border mt-2 d-none" id="btn_log_mais">Carregar mais</button>
                        <p class="ajuda mb-0 mt-2">Guardado por 30 dias. Não guarda a senha nem dados pessoais.</p>
                    </div></div>
                </div>
                <?= $this->include('includes/historico_alteracoes') ?>
            </div>

            <div class="barra-acoes">
                <a href="<?= base_url('param/integracoes/loja') ?>" class="btn btn-outline-secondary" id="btn_voltar"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                <button type="button" class="btn btn-outline-primary" id="btn_cp_testar" <?= $bloqueio_testar ?>><i class="fas fa-plug mr-1"></i> Testar conexão</button>
                <button type="button" class="btn btn-primary" id="btn_cp_salvar" <?= $bloqueio_alterar ?>><i class="fas fa-save mr-1"></i> Salvar</button>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
