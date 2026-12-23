<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * Integrações > API Distribuidor: acesso (endereço, usuário, senha e identificador), trava (Maestria ERP × SAX desktop), regras dos
 * pedidos importados, formas de pagamento, produtos enviados (preço e estoque), fila de envio e log das chamadas.
 * Permissões: 1014 (.01 consultar, .03 alterar, .06 testar) ou 315; 1069.02 para sincronizar os pedidos, 1069.03 para a fila
 * e 1069.04 para excluir pendências. A API confere de novo.
 */
?>
<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>API Distribuidor</h1>
                <p>Os pedidos do distribuidor entram no Maestria ERP como orçamento ou pedido; os produtos, com o preço e o estoque, vão do Maestria ERP para o distribuidor.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-integracao-api-distribuidor', 'a integração com a API Distribuidor') ?>
                <a href="<?= base_url('param/integracoes/distribuidor/pedidos') ?>" class="btn btn-outline-secondary" id="btn_pedidos"><i class="fas fa-receipt mr-1"></i> Pedidos importados</a>
                <button type="button" class="btn btn-outline-primary" id="btn_sincronizar" <?= $bloqueio_sincronizar ?>><i class="fas fa-sync-alt mr-1"></i> Sincronizar pedidos</button>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <input type="hidden" id="empresa_inicial" value="<?= esc((string) ($empresa ?? '')) ?>">

        <div id="ds_sem_empresa" class="card d-none">
            <div class="card-body text-center py-5">
                <i class="fas fa-truck-loading fa-2x mb-3 text-muted" style="opacity:.5"></i>
                <h5 class="font-weight-bold" id="sem_empresa_titulo">A API Distribuidor não está ativada</h5>
                <p class="text-muted mb-3" id="sem_empresa_texto">Ative a API Distribuidor na Loja de integrações para configurá-la aqui.</p>
                <a href="<?= base_url('param/integracoes/loja') ?>" class="btn btn-primary" id="sem_empresa_loja"><i class="fas fa-store mr-1"></i> Abrir a loja de integrações</a>
            </div>
        </div>

        <form id="form_distribuidor" class="d-none" novalidate onsubmit="return false">
            <div class="alert alert-warning d-none" id="ds_ambiente" role="status"></div>

            <div class="card">
                <div class="card-header d-flex flex-wrap justify-content-between align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Empresa e situação</h3>
                    <span id="ds_estado" class="ml-auto"></span>
                </div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-4 col-12 form-group">
                            <label for="ds_empresa">Empresa</label>
                            <select id="ds_empresa" class="form-control"></select>
                            <p class="ajuda mb-0">Cada empresa tem o seu acesso ao distribuidor.</p>
                        </div>
                        <div class="col-lg-8 col-12 form-group">
                            <label class="d-block" for="ds_ativo">Integração ligada</label>
                            <div class="d-flex align-items-start" style="gap:.75rem">
                                <div class="custom-control custom-switch mt-1">
                                    <input type="checkbox" class="custom-control-input campo-ds" id="ds_ativo">
                                    <label class="custom-control-label" for="ds_ativo"><span class="sr-only">Integração ligada</span></label>
                                </div>
                                <p class="ajuda mb-0">Ligada, o Maestria ERP recebe os pedidos do distribuidor e, se você quiser, envia a ele os produtos, pelo Maestria ERP ou pelo SAX desktop, conforme "Quem processa". Desligada, nada é lido nem enviado.</p>
                            </div>
                        </div>
                    </div>
                    <div class="row text-center" id="ds_contagens">
                        <div class="col-md col-6 mb-2"><a class="d-block border rounded p-2" href="<?= base_url('param/integracoes/distribuidor/pedidos?situacao=E') ?>" id="ds_link_erros"><div class="h4 mb-0" data-cont="pedidos_pendentes">–</div><small class="text-muted">pedidos com erro</small></a></div>
                        <div class="col-md col-6 mb-2"><a class="d-block border rounded p-2" href="<?= base_url('param/integracoes/distribuidor/pedidos?pendencia=1') ?>" id="ds_link_pendencia"><div class="h4 mb-0" data-cont="pedidos_com_pendencia">–</div><small class="text-muted">com aviso</small></a></div>
                        <div class="col-md col-6 mb-2"><a class="d-block border rounded p-2" href="<?= base_url('param/integracoes/distribuidor/pedidos') ?>" id="ds_link_alterados"><div class="h4 mb-0" data-cont="pedidos_alterados">–</div><small class="text-muted">alterados no distribuidor</small></a></div>
                        <div class="col-md col-6 mb-2"><a class="d-block border rounded p-2" href="#secao_log" data-toggle="collapse"><div class="h4 mb-0" data-cont="chamadas_com_erro_24h">–</div><small class="text-muted">chamadas com erro (24 h)</small></a></div>
                        <div class="col-md col-6 mb-2"><a class="d-block border rounded p-2" href="#card_fila"><div class="h4 mb-0" data-cont="fila">–</div><small class="text-muted">produtos na fila de envio</small></a></div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Acesso ao distribuidor</h3></div>
                <div class="card-body">
                    <label class="d-block mb-1">Quem processa</label>
                    <div class="d-flex flex-wrap mb-2" style="gap:1.5rem">
                        <div class="custom-control custom-radio">
                            <input type="radio" id="ds_proc_desktop" name="ds_processado" value="DESKTOP" class="custom-control-input campo-ds">
                            <label class="custom-control-label" for="ds_proc_desktop">SAX desktop (como hoje)</label>
                        </div>
                        <div class="custom-control custom-radio">
                            <input type="radio" id="ds_proc_web" name="ds_processado" value="WEB" class="custom-control-input campo-ds">
                            <label class="custom-control-label" for="ds_proc_web">Maestria ERP</label>
                        </div>
                    </div>
                    <div class="alert alert-info small py-2 mb-3" id="ds_aviso_trava" role="status"></div>
                    <div class="row">
                        <div class="col-lg-3 col-md-6 col-12 form-group">
                            <label for="ds_url" class="obrigatorio">Endereço da API</label>
                            <input type="url" class="form-control campo-ds" id="ds_url" maxlength="500" placeholder="https://">
                        </div>
                        <div class="col-lg-3 col-md-6 col-12 form-group">
                            <label for="ds_usuario" class="obrigatorio">Usuário</label>
                            <input type="text" class="form-control campo-ds" id="ds_usuario" maxlength="200" autocomplete="off">
                        </div>
                        <div class="col-lg-3 col-md-6 col-12 form-group">
                            <label for="ds_senha" class="obrigatorio">Senha</label>
                            <input type="password" class="form-control campo-ds" id="ds_senha" maxlength="200" autocomplete="new-password">
                        </div>
                        <div class="col-lg-3 col-md-6 col-12 form-group">
                            <label for="ds_identificador" class="obrigatorio">Identificador</label>
                            <input type="password" class="form-control campo-ds" id="ds_identificador" maxlength="200" autocomplete="new-password">
                        </div>
                    </div>
                    <p class="ajuda mb-2">Os quatro dados são fornecidos pelo distribuidor. Por segurança a senha e o identificador ficam guardados cifrados e nunca são mostrados: em branco, mantêm os atuais.</p>
                    <div class="alert small py-2 mb-0 d-none" id="ds_resultado_teste" role="status" aria-live="polite"></div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Pedidos do distribuidor</h3></div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="ds_situacao">O pedido entra como</label>
                            <select id="ds_situacao" class="form-control campo-ds">
                                <option value="ORCAMENTO">Orçamento</option>
                                <option value="PEDIDO">Pedido aprovado</option>
                            </select>
                            <p class="ajuda mb-0">O orçamento em aberto pode ser atualizado depois com os dados do distribuidor; o pedido aprovado, não.</p>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="ds_vendedor_texto" class="obrigatorio">Vendedor padrão</label>
                            <div class="input-group">
                                <input type="text" class="form-control" id="ds_vendedor_texto" readonly placeholder="Escolha o vendedor">
                                <input type="hidden" id="ds_vendedor" class="campo-ds">
                                <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btn_vendedor" aria-label="Buscar vendedor"><i class="fas fa-search"></i></button></div>
                            </div>
                            <p class="ajuda mb-0">O vendedor é achado pelo e-mail do pedido. Sem encontrar, entra este, com aviso.</p>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="ds_setor" class="obrigatorio">Setor de estoque</label>
                            <select id="ds_setor" class="form-control campo-ds"><option value="">Escolha</option></select>
                            <p class="ajuda mb-0">O setor dos itens dos pedidos importados.</p>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="ds_sku">Código do produto</label>
                            <select id="ds_sku" class="form-control campo-ds">
                                <option value="CODIGO">Código do Maestria ERP</option>
                                <option value="IDENTIFICACAO_1">Referência</option>
                                <option value="IDENTIFICACAO_2">Outro código</option>
                            </select>
                            <p class="ajuda mb-0">O campo do cadastro usado nos itens dos pedidos e nos produtos enviados.</p>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="ds_comissao_texto">Produto da comissão</label>
                            <div class="input-group">
                                <input type="text" class="form-control" id="ds_comissao_texto" readonly placeholder="Escolha o produto">
                                <input type="hidden" id="ds_comissao" class="campo-ds">
                                <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btn_comissao" aria-label="Buscar produto da comissão"><i class="fas fa-search"></i></button></div>
                            </div>
                            <p class="ajuda mb-0">A comissão do integrador entra no pedido como este item.</p>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="ds_status_cancelados">Status de cancelado</label>
                            <input type="text" class="form-control campo-ds" id="ds_status_cancelados" maxlength="50" placeholder="Ex.: 7, 9" inputmode="numeric">
                            <p class="ajuda mb-0">Os códigos de status que significam cancelado, separados por vírgula. O cancelamento só gera aviso: o pedido no Maestria ERP não é cancelado sozinho.</p>
                        </div>
                    </div>
                    <p class="ajuda mb-0">O cliente é procurado pelo CPF ou CNPJ. Em cliente já cadastrado, só os campos vazios são preenchidos; o endereço de entrega fica no pedido. O integrador entra como fornecedor e projeto, pelo CNPJ. Pedido com produto não encontrado espera na lista de pedidos, com o motivo.</p>
                </div>
            </div>

            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Formas de pagamento</h3>
                    <button type="button" class="btn btn-sm btn-outline-primary ml-auto" id="btn_forma_nova" <?= $bloqueio_alterar ?>><i class="fas fa-plus mr-1"></i> Adicionar forma</button>
                </div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-6 col-12 form-group">
                            <label for="ds_tipo_padrao" class="obrigatorio">Tipo de recebimento padrão</label>
                            <select id="ds_tipo_padrao" class="form-control campo-ds"><option value="">Escolha</option></select>
                            <p class="ajuda mb-0">Para as formas sem tipo de recebimento na lista abaixo.</p>
                        </div>
                        <div class="col-lg-6 col-12 form-group">
                            <label for="ds_forma_padrao">Forma de pagamento padrão</label>
                            <select id="ds_forma_padrao" class="form-control campo-ds"><option value="">Nenhuma</option></select>
                            <p class="ajuda mb-0">Para o pedido sem forma ou com forma que o Maestria ERP não reconhece. O pedido entra com aviso.</p>
                        </div>
                    </div>
                    <p class="ajuda">O distribuidor informa em cada pedido o código da forma de pagamento. Sem ligação, vale a forma do Maestria ERP com o mesmo código. Ligue aqui os códigos que forem diferentes. As parcelas seguem a forma do Maestria ERP e fecham com o total do pedido.</p>
                    <div class="alert alert-warning small py-2 d-none" id="ds_sem_ligacao" role="status"></div>
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao mb-0" style="min-width:640px">
                            <thead><tr><th style="width:130px">Código no distribuidor</th><th>Descrição</th><th>Forma de pagamento no Maestria ERP</th><th>Tipo de recebimento</th><th style="width:50px"></th></tr></thead>
                            <tbody id="ds_formas"><tr><td colspan="5" class="text-muted">Carregando...</td></tr></tbody>
                        </table>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Produtos enviados ao distribuidor</h3></div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-4 col-12 form-group">
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-ds" id="ds_enviar_produtos">
                                <label class="custom-control-label" for="ds_enviar_produtos">Enviar os produtos</label>
                            </div>
                            <p class="ajuda mb-0">O nome, o preço e o estoque vão juntos, sempre que mudam no Maestria ERP. Só vão os produtos marcados em Produtos &gt; Mais ações &gt; API Distribuidor.</p>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="ds_tabela_produto">Tabela de preços</label>
                            <select id="ds_tabela_produto" class="form-control campo-ds"><option value="">Nenhuma</option></select>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="ds_calculo_estoque">Cálculo do estoque</label>
                            <select id="ds_calculo_estoque" class="form-control campo-ds">
                                <option value="ESTOQUE_ATUAL">Saldo atual dos setores</option>
                                <option value="ESTOQUE_REAL">Estoque real (fórmula do sistema)</option>
                            </select>
                        </div>
                    </div>
                    <label class="d-block mb-1">Setores de estoque somados</label>
                    <div id="ds_setores_estoque" class="d-flex flex-wrap" style="gap:.25rem 1.25rem"><span class="text-muted small">Carregando...</span></div>
                    <p class="ajuda mb-0 mt-1">Saldo negativo vai como zero.</p>
                </div>
            </div>

            <div class="card" id="card_fila">
                <div class="card-header d-flex flex-wrap align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Fila de envio ao distribuidor</h3>
                    <div class="ml-auto d-flex flex-wrap" style="gap:.5rem">
                        <button type="button" class="btn btn-sm btn-outline-secondary" id="btn_fila_conferir" <?= $bloqueio_dados ?>><i class="fas fa-boxes mr-1"></i> Enviar todos os produtos</button>
                        <button type="button" class="btn btn-sm btn-outline-primary" id="btn_fila_enviar" <?= $bloqueio_dados ?>><i class="fas fa-paper-plane mr-1"></i> Enviar agora</button>
                    </div>
                </div>
                <div class="card-body">
                    <div class="d-flex flex-wrap align-items-center mb-2" style="gap:.75rem">
                        <select id="ds_fila_situacao" class="form-control form-control-sm" style="max-width:260px" aria-label="Situação">
                            <option value="">Todas</option>
                            <option value="com_erro,esgotada">Com erro</option>
                            <option value="esgotada">Aguardando você</option>
                            <option value="aguardando">Aguardando envio</option>
                            <option value="nao_enviado">Não enviadas pela integração</option>
                        </select>
                        <small class="text-muted" id="ds_fila_resumo"></small>
                        <div class="ml-auto d-flex flex-wrap" style="gap:.5rem">
                            <button type="button" class="btn btn-sm btn-outline-primary" id="btn_fila_reenviar" disabled <?= $bloqueio_dados ?>><i class="fas fa-redo mr-1"></i> Reenviar</button>
                            <button type="button" class="btn btn-sm btn-outline-danger" id="btn_fila_excluir" disabled <?= $bloqueio_excluir ?>><i class="fas fa-trash mr-1"></i> Excluir</button>
                        </div>
                    </div>
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao mb-0">
                            <thead><tr><th style="width:32px"><input type="checkbox" id="ds_fila_todos" aria-label="Marcar todos"></th><th>O que</th><th class="d-none d-md-table-cell">Situação</th><th class="d-none d-md-table-cell">Último resultado</th><th class="d-none d-md-table-cell text-right">Desde</th></tr></thead>
                            <tbody id="ds_fila"><tr><td colspan="5" class="text-muted">Carregando...</td></tr></tbody>
                        </table>
                    </div>
                    <button type="button" class="btn btn-sm btn-light border mt-2 d-none" id="btn_fila_mais">Carregar mais</button>
                    <p class="ajuda mb-0 mt-2">Os produtos vão ao distribuidor pela fila, a cada minuto. Com erro, o Maestria ERP tenta de novo sozinho depois de 5, 15, 60 e 240 minutos; depois de 5 tentativas a pendência espera você reenviar ou excluir.</p>
                </div>
            </div>

            <div class="secoes-recolhiveis mt-3">
                <div class="card" id="card_log">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_log" role="button" aria-expanded="false" aria-controls="secao_log">
                            <span>Log das chamadas ao distribuidor <small class="d-none d-md-inline">· leituras de pedidos, envios da fila e testes de conexão</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_log" class="collapse"><div class="card-body">
                        <div class="d-flex flex-wrap align-items-center mb-2" style="gap:.75rem">
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input" id="ds_log_erros">
                                <label class="custom-control-label" for="ds_log_erros">Só com erro</label>
                            </div>
                            <small class="text-muted" id="ds_log_total"></small>
                        </div>
                        <div class="table-responsive">
                            <table class="table table-sm grid-padrao mb-0">
                                <thead><tr><th>Data</th><th>Chamada</th><th>Resultado</th><th class="text-right">Tempo</th></tr></thead>
                                <tbody id="ds_log"></tbody>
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
                <button type="button" class="btn btn-outline-primary" id="btn_ds_testar" <?= $bloqueio_testar ?>><i class="fas fa-plug mr-1"></i> Testar conexão</button>
                <button type="button" class="btn btn-primary" id="btn_ds_salvar" <?= $bloqueio_alterar ?>><i class="fas fa-save mr-1"></i> Salvar</button>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
