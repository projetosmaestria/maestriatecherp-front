<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * Integrações > Tray: acesso à loja (endereço e código de autorização), trava (Maestria ERP × SAX desktop), situações da loja que
 * viram pedido ou orçamento, regras dos pedidos, formas de pagamento, canais de venda e formas de entrega, pedido de compra
 * automático, produtos e fotos, estoque, preço, nota fiscal, fila de envio e log das chamadas.
 * Permissões: 1014 (.01 consultar, .03 alterar, .06 testar) ou 315; 433.78 para sincronizar os pedidos, 433.77 para a fila
 * e 433.79 para excluir pendências. A API confere de novo.
 */
?>
<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Tray</h1>
                <p>Loja virtual na Tray: os pedidos da loja entram no Maestria ERP como pedido ou orçamento; o produto, as fotos, o estoque, o preço, a nota e o rastreio vão do Maestria ERP para a loja.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-integracao-tray', 'a integração com a Tray') ?>
                <a href="<?= base_url('param/integracoes/tray/pedidos') ?>" class="btn btn-outline-secondary" id="btn_pedidos"><i class="fas fa-receipt mr-1"></i> Pedidos importados</a>
                <button type="button" class="btn btn-outline-primary" id="btn_sincronizar" <?= $bloqueio_sincronizar ?>><i class="fas fa-sync-alt mr-1"></i> Sincronizar pedidos</button>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <input type="hidden" id="empresa_inicial" value="<?= esc((string) ($empresa ?? '')) ?>">

        <div id="ty_sem_empresa" class="card d-none">
            <div class="card-body text-center py-5">
                <i class="fas fa-shopping-bag fa-2x mb-3 text-muted" style="opacity:.5"></i>
                <h5 class="font-weight-bold" id="sem_empresa_titulo">A Tray não está ativada</h5>
                <p class="text-muted mb-3" id="sem_empresa_texto">Ative a Tray na Loja de integrações para configurá-la aqui.</p>
                <a href="<?= base_url('param/integracoes/loja') ?>" class="btn btn-primary" id="sem_empresa_loja"><i class="fas fa-store mr-1"></i> Abrir a loja de integrações</a>
            </div>
        </div>

        <form id="form_tray" class="d-none" novalidate onsubmit="return false">
            <div class="alert alert-warning d-none" id="ty_ambiente" role="status"></div>

            <div class="card">
                <div class="card-header d-flex flex-wrap justify-content-between align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Empresa e situação</h3>
                    <span id="ty_estado" class="ml-auto"></span>
                </div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-4 col-12 form-group">
                            <label for="ty_empresa">Empresa</label>
                            <select id="ty_empresa" class="form-control"></select>
                            <p class="ajuda mb-0">Cada empresa tem a sua loja na Tray.</p>
                        </div>
                        <div class="col-lg-8 col-12 form-group">
                            <label class="d-block" for="ty_ativo">Integração ligada</label>
                            <div class="d-flex align-items-start" style="gap:.75rem">
                                <div class="custom-control custom-switch mt-1">
                                    <input type="checkbox" class="custom-control-input campo-ty" id="ty_ativo">
                                    <label class="custom-control-label" for="ty_ativo"><span class="sr-only">Integração ligada</span></label>
                                </div>
                                <p class="ajuda mb-0">Ligada, o Maestria ERP recebe os pedidos da loja e envia a ela os produtos, o estoque, o preço, a nota e o rastreio, pelo Maestria ERP ou pelo SAX desktop, conforme "Quem processa". Desligada, nada é lido da loja nem enviado a ela.</p>
                            </div>
                        </div>
                    </div>
                    <div class="row text-center" id="ty_contagens">
                        <div class="col-md col-6 mb-2"><a class="d-block border rounded p-2" href="<?= base_url('param/integracoes/tray/pedidos?situacao=E') ?>" id="ty_link_erros"><div class="h4 mb-0" data-cont="pedidos_pendentes">–</div><small class="text-muted">pedidos com erro ou aguardando</small></a></div>
                        <div class="col-md col-6 mb-2"><a class="d-block border rounded p-2" href="<?= base_url('param/integracoes/tray/pedidos?pendencia=1') ?>" id="ty_link_pendencia"><div class="h4 mb-0" data-cont="pedidos_com_pendencia">–</div><small class="text-muted">com pendência</small></a></div>
                        <div class="col-md col-6 mb-2"><a class="d-block border rounded p-2" href="<?= base_url('param/integracoes/tray/pedidos?compra=1') ?>" id="ty_link_compra"><div class="h4 mb-0" data-cont="compras_com_erro">–</div><small class="text-muted">pedidos de compra com erro</small></a></div>
                        <div class="col-md col-6 mb-2"><a class="d-block border rounded p-2" href="#secao_log" data-toggle="collapse"><div class="h4 mb-0" data-cont="chamadas_com_erro_24h">–</div><small class="text-muted">chamadas com erro (24 h)</small></a></div>
                        <div class="col-md col-6 mb-2"><a class="d-block border rounded p-2" href="#card_fila"><div class="h4 mb-0" data-cont="fila">–</div><small class="text-muted">na fila de envio à loja</small></a></div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Acesso à loja</h3></div>
                <div class="card-body">
                    <label class="d-block mb-1">Quem processa</label>
                    <div class="d-flex flex-wrap mb-2" style="gap:1.5rem">
                        <div class="custom-control custom-radio">
                            <input type="radio" id="ty_proc_desktop" name="ty_processado" value="DESKTOP" class="custom-control-input campo-ty">
                            <label class="custom-control-label" for="ty_proc_desktop">SAX desktop (como hoje)</label>
                        </div>
                        <div class="custom-control custom-radio">
                            <input type="radio" id="ty_proc_web" name="ty_processado" value="WEB" class="custom-control-input campo-ty">
                            <label class="custom-control-label" for="ty_proc_web">Maestria ERP</label>
                        </div>
                    </div>
                    <div class="alert alert-info small py-2 mb-3" id="ty_aviso_trava" role="status"></div>
                    <div class="row">
                        <div class="col-lg-5 col-12 form-group">
                            <label for="ty_url" class="obrigatorio">Endereço da loja</label>
                            <input type="url" class="form-control campo-ty" id="ty_url" maxlength="200" placeholder="https://www.sualoja.com.br">
                            <p class="ajuda mb-0">O endereço da sua loja na Tray, com https://.</p>
                        </div>
                        <div class="col-lg-7 col-12 form-group">
                            <label for="ty_codigo">Código de autorização</label>
                            <div class="input-group">
                                <input type="text" class="form-control" id="ty_codigo" maxlength="200" autocomplete="off" placeholder="Cole aqui o código gerado no painel da Tray">
                                <div class="input-group-append"><button type="button" class="btn btn-outline-primary" id="btn_ty_autorizar" <?= $bloqueio_alterar ?>><i class="fas fa-key mr-1"></i> Autorizar acesso</button></div>
                            </div>
                            <p class="ajuda mb-0">No painel da Tray, autorize o aplicativo da MaestriaTech e copie o código. Ele vale poucos minutos e só uma vez. Depois disso o acesso é renovado sozinho.</p>
                        </div>
                    </div>
                    <div class="alert small py-2 mb-2" id="ty_acesso" role="status"></div>
                    <div class="alert small py-2 mb-0 d-none" id="ty_resultado_teste" role="status" aria-live="polite"></div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Pedidos da loja</h3></div>
                <div class="card-body">
                    <div class="d-flex flex-wrap align-items-center mb-1" style="gap:.5rem">
                        <h4 class="h6 font-weight-bold mb-0">Situações da loja</h4>
                        <button type="button" class="btn btn-sm btn-outline-primary ml-auto" id="btn_situacoes"><i class="fas fa-sync-alt mr-1"></i> Ler as situações da loja</button>
                    </div>
                    <p class="ajuda">Escolha como o pedido entra no Maestria ERP em cada situação da loja. O que entra como orçamento vira pedido quando a loja passa para uma situação de pedido.</p>
                    <div class="row" id="ty_situacoes"><div class="col-12 text-muted small">Carregando...</div></div>
                    <div class="row">
                        <div class="col-lg-3 col-md-6 col-12 form-group">
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-ty" id="ty_sincronizar_pedidos">
                                <label class="custom-control-label" for="ty_sincronizar_pedidos">Importar os pedidos</label>
                            </div>
                            <p class="ajuda mb-0">As situações marcadas como pedido entram aprovadas.</p>
                        </div>
                        <div class="col-lg-3 col-md-6 col-12 form-group">
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-ty" id="ty_sincronizar_orcamentos">
                                <label class="custom-control-label" for="ty_sincronizar_orcamentos">Importar os orçamentos</label>
                            </div>
                            <p class="ajuda mb-0">As situações marcadas como orçamento entram em aberto.</p>
                        </div>
                        <div class="col-lg-3 col-md-6 col-12 form-group">
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-ty" id="ty_separar_produtos">
                                <label class="custom-control-label" for="ty_separar_produtos">Separar os produtos ao importar</label>
                            </div>
                            <p class="ajuda mb-0">O pedido entra com os produtos já separados.</p>
                        </div>
                        <div class="col-lg-3 col-md-6 col-12 form-group">
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-ty" id="ty_estoque_ao_importar">
                                <label class="custom-control-label" for="ty_estoque_ao_importar">Enviar o estoque ao importar</label>
                            </div>
                            <p class="ajuda mb-0">Os produtos do pedido entram na fila para a loja receber o estoque atualizado.</p>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-lg-6 col-12 form-group">
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-ty" id="ty_verificar_cancelados">
                                <label class="custom-control-label" for="ty_verificar_cancelados">Cancelar no Maestria ERP os pedidos cancelados na loja</label>
                            </div>
                            <p class="ajuda mb-0">Só o pedido que ainda não foi separado nem faturado é cancelado. Nos outros casos a lista de pedidos avisa. O pedido de compra que já existe não é cancelado.</p>
                        </div>
                        <div class="col-lg-3 col-md-6 col-12 form-group">
                            <label for="ty_filial">Empresa dos pedidos</label>
                            <select id="ty_filial" class="form-control campo-ty"><option value="">A empresa da integração</option></select>
                        </div>
                        <div class="col-lg-3 col-md-6 col-12 form-group">
                            <label for="ty_tipo_pedido">Tipo de pedido</label>
                            <select id="ty_tipo_pedido" class="form-control campo-ty"><option value="">Nenhum</option></select>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-lg-3 col-md-6 col-12 form-group">
                            <label for="ty_vendedor_texto" class="obrigatorio">Vendedor padrão</label>
                            <div class="input-group">
                                <input type="text" class="form-control" id="ty_vendedor_texto" readonly placeholder="Escolha o vendedor">
                                <input type="hidden" id="ty_vendedor" class="campo-ty">
                                <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btn_vendedor" aria-label="Buscar vendedor"><i class="fas fa-search"></i></button></div>
                            </div>
                            <p class="ajuda mb-0">Para os canais que não têm vendedor próprio.</p>
                        </div>
                        <div class="col-lg-3 col-md-6 col-12 form-group">
                            <label for="ty_setor">Setor de estoque</label>
                            <select id="ty_setor" class="form-control campo-ty"><option value="">1º setor de estoque da integração</option></select>
                        </div>
                        <div class="col-lg-3 col-md-6 col-12 form-group">
                            <label for="ty_vinculo_sku">Referência da loja corresponde a</label>
                            <select id="ty_vinculo_sku" class="form-control campo-ty">
                                <option value="CODIGO">Código do produto</option>
                                <option value="IDENTIFICACAO_1">Referência</option>
                                <option value="IDENTIFICACAO_2">Outro código</option>
                            </select>
                            <p class="ajuda mb-0">Usado quando o código da loja ainda não está ligado a um produto.</p>
                        </div>
                        <div class="col-lg-3 col-md-6 col-12 form-group">
                            <label for="ty_frete">Modalidade do frete</label>
                            <select id="ty_frete" class="form-control campo-ty">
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
                    <h3 class="card-title mb-0">Formas de pagamento da loja</h3>
                    <button type="button" class="btn btn-sm btn-outline-primary ml-auto" id="btn_forma_nova" <?= $bloqueio_alterar ?>><i class="fas fa-plus mr-1"></i> Adicionar forma</button>
                </div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-4 col-12 form-group">
                            <label for="ty_tipo_padrao" class="obrigatorio">Tipo de recebimento padrão</label>
                            <select id="ty_tipo_padrao" class="form-control campo-ty"><option value="">Escolha</option></select>
                            <p class="ajuda mb-0">Para o pedido com forma de pagamento que não está na lista abaixo (a lista de pedidos avisa).</p>
                        </div>
                        <div class="col-lg-4 col-12 form-group">
                            <label for="ty_forma_padrao">Forma de pagamento padrão</label>
                            <select id="ty_forma_padrao" class="form-control campo-ty"><option value="">Nenhuma</option></select>
                        </div>
                    </div>
                    <p class="ajuda">Ligue cada forma de pagamento da loja, com o nome que aparece no pedido, a um tipo de recebimento do Maestria ERP (e, se quiser, a uma forma de pagamento para os prazos). As parcelas seguem o número informado pela loja.</p>
                    <div class="alert alert-warning small py-2 d-none" id="ty_sem_depara" role="status"></div>
                    <div class="alert alert-info small py-2 d-none" id="ty_formas_loja" role="status"></div>
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao mb-0">
                            <thead><tr><th>Forma de pagamento na loja</th><th>Descrição</th><th>Tipo de recebimento</th><th>Prazos</th><th style="width:50px"></th></tr></thead>
                            <tbody id="ty_formas"><tr><td colspan="5" class="text-muted">Carregando...</td></tr></tbody>
                        </table>
                    </div>
                    <datalist id="ty_formas_sugestoes"></datalist>
                </div>
            </div>

            <div class="card" id="card_canais">
                <div class="card-header"><h3 class="card-title mb-0">Canais de venda e formas de entrega</h3></div>
                <div class="card-body">
                    <div class="d-flex flex-wrap align-items-center mb-1" style="gap:.5rem">
                        <h4 class="h6 font-weight-bold mb-0">Canais de venda × intermediador</h4>
                        <button type="button" class="btn btn-sm btn-outline-primary ml-auto" id="btn_canal_novo" <?= $bloqueio_alterar ?>><i class="fas fa-plus mr-1"></i> Adicionar canal</button>
                    </div>
                    <p class="ajuda">O pedido de cada canal (loja própria ou marketplace) entra com o fornecedor intermediador da linha. Use o nome do canal como aparece nos pedidos da loja. O pedido com intermediador sem ligação espera na lista de pedidos, e a ligação também pode ser feita lá. Vale para todas as empresas.</p>
                    <div class="alert alert-info small py-2 d-none" id="ty_canais_loja" role="status"></div>
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao mb-3">
                            <thead><tr><th style="width:35%">Canal na loja</th><th>Intermediador</th><th style="width:50px"></th></tr></thead>
                            <tbody id="ty_canais"><tr><td colspan="3" class="text-muted">Carregando...</td></tr></tbody>
                        </table>
                    </div>
                    <div class="d-flex flex-wrap align-items-center mb-1" style="gap:.5rem">
                        <h4 class="h6 font-weight-bold mb-0">Formas de entrega × transportadora</h4>
                        <button type="button" class="btn btn-sm btn-outline-primary ml-auto" id="btn_envio_novo" <?= $bloqueio_alterar ?>><i class="fas fa-plus mr-1"></i> Adicionar forma de entrega</button>
                    </div>
                    <p class="ajuda">A forma de entrega do pedido define a transportadora. Pedido com forma de entrega sem ligação espera na lista de pedidos até você ligá-la, aqui ou lá. Uma transportadora pode ter várias formas de entrega.</p>
                    <div class="alert alert-info small py-2 d-none" id="ty_envios_loja" role="status"></div>
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao mb-0">
                            <thead><tr><th style="width:35%">Forma de entrega na loja</th><th>Transportadora</th><th style="width:50px"></th></tr></thead>
                            <tbody id="ty_envios"><tr><td colspan="3" class="text-muted">Carregando...</td></tr></tbody>
                        </table>
                    </div>
                </div>
            </div>

            <div class="card" id="card_compra">
                <div class="card-header"><h3 class="card-title mb-0">Pedido de compra automático</h3></div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-4 col-12 form-group">
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-ty" id="ty_gerar_compra">
                                <label class="custom-control-label" for="ty_gerar_compra">Gerar o pedido de compra</label>
                            </div>
                            <p class="ajuda mb-0">O pedido aprovado gera um pedido de compra por fornecedor, com os produtos marcados com compra automática.</p>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="ty_filial_compra">Empresa do pedido de compra</label>
                            <select id="ty_filial_compra" class="form-control campo-ty">
                                <option value="FILIAL_PEDIDO_VENDA">A mesma do pedido de venda</option>
                                <option value="FILIAL_SETOR_ESTOQUE">A do setor de estoque do fornecedor</option>
                            </select>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="ty_comprador_texto">Comprador</label>
                            <div class="input-group">
                                <input type="text" class="form-control" id="ty_comprador_texto" readonly placeholder="Escolha o comprador">
                                <input type="hidden" id="ty_comprador" class="campo-ty">
                                <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btn_comprador" aria-label="Buscar comprador"><i class="fas fa-search"></i></button></div>
                            </div>
                        </div>
                    </div>
                    <p class="ajuda mb-0">Só entram fornecedores com setor de estoque de dropship. Se a geração falhar, o pedido de venda entra do mesmo jeito, a lista de pedidos mostra o motivo e o Maestria ERP tenta de novo, sem duplicar.</p>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Produtos e fotos enviados à loja</h3></div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-4 col-12 form-group">
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-ty" id="ty_integrar_produto">
                                <label class="custom-control-label" for="ty_integrar_produto">Enviar o cadastro dos produtos</label>
                            </div>
                            <p class="ajuda mb-0">Produtos, grades (com as variações), grupos e subgrupos marcados para a loja.</p>
                        </div>
                        <div class="col-lg-4 col-12 form-group">
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-ty" id="ty_integrar_descricao">
                                <label class="custom-control-label" for="ty_integrar_descricao">Atualizar o nome e a descrição</label>
                            </div>
                            <p class="ajuda mb-0">Desligado, o nome e a descrição só vão no produto novo; o que foi escrito na loja fica como está.</p>
                        </div>
                        <div class="col-lg-4 col-12 form-group">
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-ty" id="ty_integrar_foto">
                                <label class="custom-control-label" for="ty_integrar_foto">Enviar as fotos</label>
                            </div>
                            <p class="ajuda mb-0">Até 15 por produto, reduzidas ao tamanho aceito pela Tray.</p>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-lg-3 col-6 form-group">
                            <label for="ty_fator_peso">Peso: multiplicar por</label>
                            <input type="number" class="form-control campo-ty" id="ty_fator_peso" min="0.0001" step="any">
                            <p class="ajuda mb-0">A Tray usa gramas: com o peso em quilos no Maestria ERP, use 1000.</p>
                        </div>
                        <?php foreach (['largura' => 'Largura', 'altura' => 'Altura', 'comprimento' => 'Comprimento'] as $medida => $rotulo): ?>
                        <div class="col-lg-3 col-6 form-group">
                            <label for="ty_caracteristica_<?= $medida ?>"><?= $rotulo ?></label>
                            <select id="ty_caracteristica_<?= $medida ?>" class="form-control campo-ty" aria-describedby="ty_ajuda_medidas"><option value="">Não envia</option></select>
                        </div>
                        <?php endforeach ?>
                    </div>
                    <p class="ajuda" id="ty_ajuda_medidas">Largura, altura e comprimento: a característica do produto que guarda cada medida.</p>
                    <h4 class="h6 font-weight-bold mb-1">Fotos por FTP (opcional)</h4>
                    <p class="ajuda">Sem FTP, a loja lê as fotos direto do Maestria ERP. Com FTP, elas sobem para o servidor abaixo e a loja as lê pelo endereço das imagens. Foto com problema gera um aviso e não impede o envio do produto.</p>
                    <div class="row">
                        <div class="col-lg-3 col-md-6 col-12 form-group">
                            <label for="ty_ftp_servidor">Servidor</label>
                            <input type="text" class="form-control campo-ty" id="ty_ftp_servidor" maxlength="100" placeholder="ftp.sualoja.com.br" autocomplete="off">
                        </div>
                        <div class="col-lg-3 col-md-6 col-12 form-group">
                            <label for="ty_ftp_usuario">Usuário do FTP</label>
                            <input type="text" class="form-control campo-ty" id="ty_ftp_usuario" maxlength="200" autocomplete="off">
                        </div>
                        <div class="col-lg-3 col-md-6 col-12 form-group">
                            <label for="ty_ftp_senha">Senha do FTP</label>
                            <input type="password" class="form-control campo-ty" id="ty_ftp_senha" maxlength="200" autocomplete="new-password">
                        </div>
                        <div class="col-lg-3 col-md-6 col-12 form-group">
                            <label for="ty_ftp_url_imagens">Endereço das imagens</label>
                            <input type="text" class="form-control campo-ty" id="ty_ftp_url_imagens" maxlength="100" placeholder="imagens">
                            <p class="ajuda mb-0">O endereço completo ou só a pasta em que as fotos aparecem no site.</p>
                        </div>
                    </div>
                    <div class="custom-control custom-switch">
                        <input type="checkbox" class="custom-control-input campo-ty" id="ty_ftp_seguro">
                        <label class="custom-control-label" for="ty_ftp_seguro">Conexão segura (TLS)</label>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Estoque, preço e nota enviados à loja</h3></div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-3 col-12 form-group">
                            <label class="d-block" for="ty_integrar_estoque">Enviar o estoque</label>
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-ty" id="ty_integrar_estoque">
                                <label class="custom-control-label" for="ty_integrar_estoque">Ligado</label>
                            </div>
                        </div>
                        <div class="col-lg-3 col-6 form-group">
                            <label for="ty_calculo_estoque">Cálculo do estoque</label>
                            <select id="ty_calculo_estoque" class="form-control campo-ty">
                                <option value="ESTOQUE_ATUAL">Saldo atual dos setores</option>
                                <option value="ESTOQUE_REAL">Estoque real (fórmula do sistema)</option>
                                <option value="ESTOQUE_CUSTOMIZADO">Fórmula própria</option>
                            </select>
                        </div>
                        <div class="col-lg-6 col-6 form-group d-none" id="ty_bloco_formula">
                            <label for="ty_formula_estoque" class="obrigatorio">Fórmula própria</label>
                            <input type="text" class="form-control campo-ty" id="ty_formula_estoque" maxlength="200" placeholder="funEstoqueAtual - funProdVenda">
                            <p class="ajuda mb-0">As mesmas funções da fórmula de estoque real dos parâmetros do sistema.</p>
                        </div>
                    </div>
                    <label class="d-block mb-1">Setores de estoque somados</label>
                    <div id="ty_setores_estoque" class="d-flex flex-wrap" style="gap:.25rem 1.25rem"><span class="text-muted small">Carregando...</span></div>
                    <p class="ajuda mb-3 mt-1">Sem setor marcado nada é enviado (para não zerar a loja). Saldo negativo vai como zero. O saldo fixo e a margem de segurança de cada produto continuam valendo; no kit vale o item que tem menos estoque.</p>
                    <div class="row">
                        <div class="col-lg-3 col-12 form-group">
                            <label class="d-block" for="ty_integrar_preco">Enviar os preços</label>
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-ty" id="ty_integrar_preco">
                                <label class="custom-control-label" for="ty_integrar_preco">Ligado</label>
                            </div>
                        </div>
                        <div class="col-lg-5 col-12 form-group">
                            <label for="ty_tabela_produto">Tabela de preços</label>
                            <select id="ty_tabela_produto" class="form-control campo-ty"><option value="">Nenhuma</option></select>
                            <p class="ajuda mb-0">O preço desta tabela vai para a loja (a promoção marcada, dentro da validade, vai como preço promocional).</p>
                        </div>
                        <div class="col-lg-4 col-12 form-group">
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-ty" id="ty_conferencia_noturna">
                                <label class="custom-control-label" for="ty_conferencia_noturna">Conferência noturna</label>
                            </div>
                            <p class="ajuda mb-0">De madrugada, reenvia o estoque e o preço de todos os produtos e kits ligados à loja.</p>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-lg-4 col-12 form-group">
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-ty" id="ty_enviado_ao_faturar">
                                <label class="custom-control-label" for="ty_enviado_ao_faturar">Marcar como enviado ao faturar</label>
                            </div>
                            <p class="ajuda mb-0">Desligado, o pedido só é marcado como enviado com o código de rastreio.</p>
                        </div>
                        <div class="col-lg-4 col-12 form-group">
                            <label for="ty_status_enviado">Situação de pedido enviado</label>
                            <select id="ty_status_enviado" class="form-control campo-ty"><option value="">Não muda a situação na loja</option></select>
                        </div>
                    </div>
                    <p class="ajuda mb-0">A nota autorizada e o código de rastreio dos pedidos da loja vão sempre.</p>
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
                        <select id="ty_fila_situacao" class="form-control form-control-sm" style="max-width:260px" aria-label="Situação">
                            <option value="">Todas</option>
                            <option value="com_erro,esgotada">Com erro</option>
                            <option value="esgotada">Aguardando você</option>
                            <option value="aguardando">Aguardando envio</option>
                            <option value="nao_enviado">Não enviadas pela integração</option>
                        </select>
                        <small class="text-muted" id="ty_fila_resumo"></small>
                        <div class="ml-auto d-flex flex-wrap" style="gap:.5rem">
                            <button type="button" class="btn btn-sm btn-outline-primary" id="btn_fila_reenviar" disabled <?= $bloqueio_dados ?>><i class="fas fa-redo mr-1"></i> Reenviar</button>
                            <button type="button" class="btn btn-sm btn-outline-danger" id="btn_fila_excluir" disabled <?= $bloqueio_excluir ?>><i class="fas fa-trash mr-1"></i> Excluir</button>
                        </div>
                    </div>
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao mb-0">
                            <thead><tr><th style="width:32px"><input type="checkbox" id="ty_fila_todos" aria-label="Marcar todos"></th><th>O que</th><th class="d-none d-md-table-cell">Situação</th><th class="d-none d-md-table-cell">Último resultado</th><th class="d-none d-md-table-cell text-right">Desde</th></tr></thead>
                            <tbody id="ty_fila"><tr><td colspan="5" class="text-muted">Carregando...</td></tr></tbody>
                        </table>
                    </div>
                    <button type="button" class="btn btn-sm btn-light border mt-2 d-none" id="btn_fila_mais">Carregar mais</button>
                    <p class="ajuda mb-0 mt-2">Os produtos, o estoque, o preço, a nota e o rastreio vão à loja pela fila, a cada minuto. Com erro, o Maestria ERP tenta de novo sozinho depois de 5, 15, 60 e 240 minutos; depois de 5 tentativas a pendência espera você reenviar ou excluir. Os produtos enviados são os marcados para a loja no cadastro (Produtos, Grades ou Serviços padronizados &gt; Mais ações &gt; Tray).</p>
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
                                <input type="checkbox" class="custom-control-input" id="ty_log_erros">
                                <label class="custom-control-label" for="ty_log_erros">Só com erro</label>
                            </div>
                            <small class="text-muted" id="ty_log_total"></small>
                        </div>
                        <div class="table-responsive">
                            <table class="table table-sm grid-padrao mb-0">
                                <thead><tr><th>Data</th><th>Chamada</th><th>Resultado</th><th class="text-right">Tempo</th></tr></thead>
                                <tbody id="ty_log"></tbody>
                            </table>
                        </div>
                        <button type="button" class="btn btn-sm btn-light border mt-2 d-none" id="btn_log_mais">Carregar mais</button>
                        <p class="ajuda mb-0 mt-2">Guardado por 30 dias. Não guarda o acesso nem dados pessoais.</p>
                    </div></div>
                </div>
                <?= $this->include('includes/historico_alteracoes') ?>
            </div>

            <div class="barra-acoes">
                <a href="<?= base_url('param/integracoes/loja') ?>" class="btn btn-outline-secondary" id="btn_voltar"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                <button type="button" class="btn btn-outline-primary" id="btn_ty_testar" <?= $bloqueio_testar ?>><i class="fas fa-plug mr-1"></i> Testar conexão</button>
                <button type="button" class="btn btn-primary" id="btn_ty_salvar" <?= $bloqueio_alterar ?>><i class="fas fa-save mr-1"></i> Salvar</button>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
