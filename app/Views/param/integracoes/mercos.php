<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * Integrações > Mercos: os parâmetros da tela "Integração MERCOS" do SAX desktop, por empresa — acesso (ApplicationToken e
 * CompanyToken), quem processa, produtos, estoque, tabelas de preço, clientes e financeiro, pedidos e status por tipo de
 * pedido. As chaves S/N de cada bloco são desenhadas pelo JS (lista SWITCHES em mercos.js) dentro de [data-switches].
 * pedido; com "Quem processa" = Maestria ERP, a fila de envio à Mercos (#card_fila: reenviar 433.11, excluir 433.14, títulos
 * vencidos 433.15; inclui fotos, promoções e alterações de pedidos desde a etapa 5) e as cargas iniciais (#card_cargas, 433.11). Permissões: 1014 (.01 consultar, .03 alterar, .06 testar) ou 315. A API confere de novo.
 */
?>
<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Mercos</h1>
                <p>Força de vendas Mercos: os pedidos e orçamentos dos vendedores entram no Maestria ERP; produtos, estoque, preços, clientes e títulos vencidos vão do Maestria ERP para a Mercos.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-integracao-mercos', 'a integração com a Mercos') ?>
                <a href="<?= base_url('param/integracoes/mercos/pedidos') ?>" class="btn btn-outline-secondary" id="btn_mc_pedidos"><i class="fas fa-receipt mr-1"></i> Pedidos da Mercos</a>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <input type="hidden" id="empresa_inicial" value="<?= esc((string) ($empresa ?? '')) ?>">

        <div id="mc_sem_empresa" class="card d-none">
            <div class="card-body text-center py-5">
                <i class="fas fa-handshake fa-2x mb-3 text-muted" style="opacity:.5"></i>
                <h5 class="font-weight-bold" id="sem_empresa_titulo">A Mercos não está ativada</h5>
                <p class="text-muted mb-3" id="sem_empresa_texto">Ative a Mercos na Loja de integrações para configurá-la aqui.</p>
                <a href="<?= base_url('param/integracoes/loja') ?>" class="btn btn-primary" id="sem_empresa_loja"><i class="fas fa-store mr-1"></i> Abrir a loja de integrações</a>
            </div>
        </div>

        <form id="form_mercos" class="d-none" novalidate onsubmit="return false">
            <div class="alert alert-warning d-none" id="mc_ambiente" role="status"></div>

            <div class="card">
                <div class="card-header d-flex flex-wrap justify-content-between align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Empresa e situação</h3>
                    <span id="mc_estado" class="ml-auto"></span>
                </div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-4 col-12 form-group">
                            <label for="mc_empresa">Empresa</label>
                            <select id="mc_empresa" class="form-control"></select>
                            <p class="ajuda mb-0">Cada empresa tem o seu acesso à Mercos.</p>
                        </div>
                        <div class="col-lg-8 col-12 form-group">
                            <label class="d-block" for="mc_ativo">Integração ligada</label>
                            <div class="d-flex align-items-start" style="gap:.75rem">
                                <div class="custom-control custom-switch mt-1">
                                    <input type="checkbox" class="custom-control-input campo-mc" id="mc_ativo">
                                    <label class="custom-control-label" for="mc_ativo"><span class="sr-only">Integração ligada</span></label>
                                </div>
                                <p class="ajuda mb-0">Ligada, o Maestria ERP troca dados com a Mercos (pedidos, produtos, estoque, preços, clientes e títulos), pelo SAX desktop ou pelo Maestria ERP, conforme "Quem processa". Desligada, nada é lido da Mercos nem enviado a ela.</p>
                            </div>
                        </div>
                    </div>
                    <div class="row text-center">
                        <div class="col-md-4 col-6 mb-2"><div class="border rounded p-2"><div class="h6 mb-1 mt-1" id="mc_ultima_importacao">–</div><small class="text-muted">última importação de pedidos</small></div></div>
                        <div class="col-md-4 col-6 mb-2"><div class="border rounded p-2"><div class="h6 mb-1 mt-1" id="mc_ultima_titulos">–</div><small class="text-muted">último envio dos títulos</small></div></div>
                        <div class="col-md-4 col-12 mb-2"><div class="border rounded p-2"><div class="h6 mb-1 mt-1" id="mc_alteracao_web">–</div><small class="text-muted">última alteração pelo Maestria ERP</small></div></div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Acesso à Mercos</h3></div>
                <div class="card-body">
                    <label class="d-block mb-1">Quem processa</label>
                    <div class="d-flex flex-wrap mb-2" style="gap:1.5rem">
                        <div class="custom-control custom-radio">
                            <input type="radio" id="mc_proc_desktop" name="mc_processado" value="DESKTOP" class="custom-control-input campo-mc">
                            <label class="custom-control-label" for="mc_proc_desktop">SAX desktop (como hoje)</label>
                        </div>
                        <div class="custom-control custom-radio">
                            <input type="radio" id="mc_proc_web" name="mc_processado" value="WEB" class="custom-control-input campo-mc">
                            <label class="custom-control-label" for="mc_proc_web">Maestria ERP <small class="text-muted d-none" id="mc_web_em_breve">(em breve)</small></label>
                        </div>
                    </div>
                    <div class="alert alert-info small py-2 mb-3" id="mc_aviso_trava" role="status"></div>
                    <div data-switches="desktop" class="row"></div>
                    <div class="row">
                        <div class="col-lg-4 col-12 form-group">
                            <label for="mc_url">Endereço da API</label>
                            <input type="url" class="form-control campo-mc" id="mc_url" maxlength="90" placeholder="https://app.mercos.com/api/v1">
                            <p class="ajuda mb-0">Deixe em branco para usar o endereço padrão da Mercos.</p>
                        </div>
                        <div class="col-lg-4 col-12 form-group">
                            <label for="mc_application_token" class="obrigatorio">ApplicationToken</label>
                            <input type="password" class="form-control campo-mc" id="mc_application_token" maxlength="200" autocomplete="new-password">
                            <p class="ajuda mb-0">O token do aplicativo parceiro, fornecido pela MaestriaTech.</p>
                        </div>
                        <div class="col-lg-4 col-12 form-group">
                            <label for="mc_company_token" class="obrigatorio">CompanyToken</label>
                            <input type="password" class="form-control campo-mc" id="mc_company_token" maxlength="200" autocomplete="new-password">
                            <p class="ajuda mb-0">O token da sua empresa na Mercos (no painel da Mercos: Configurações &gt; Integrações).</p>
                        </div>
                    </div>
                    <p class="ajuda mb-2">Por segurança os tokens ficam guardados cifrados e nunca são mostrados: em branco, mantêm os atuais.</p>
                    <div class="alert small py-2 mb-0 d-none" id="mc_resultado_teste" role="status" aria-live="polite"></div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Produtos</h3></div>
                <div class="card-body">
                    <div data-switches="produtos" class="row"></div>
                    <div class="row">
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="mc_unidade_produto">Unidades de medida enviadas</label>
                            <select id="mc_unidade_produto" class="form-control campo-mc">
                                <option value="UNIDADE_PADRAO_SAIDA">Só a unidade padrão de saída</option>
                                <option value="TODAS_UNIDADES">Todas as unidades do produto</option>
                            </select>
                            <p class="ajuda mb-0">Com todas, cada unidade vira um produto na Mercos, com o seu código.</p>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="mc_registros_por_requisicao">Produtos por envio de estoque e preço</label>
                            <input type="number" class="form-control campo-mc" id="mc_registros_por_requisicao" min="0" max="500" step="1" inputmode="numeric">
                            <p class="ajuda mb-0">Quantos produtos vão em cada chamada à Mercos (0 = o padrão).</p>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Estoque</h3></div>
                <div class="card-body">
                    <div data-switches="estoque" class="row"></div>
                    <div class="row">
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="mc_calculo_estoque">Estoque enviado</label>
                            <select id="mc_calculo_estoque" class="form-control campo-mc">
                                <option value="ESTOQUE_REAL">Estoque real dos setores</option>
                                <option value="ESTOQUE_CUSTOMIZADO">Estoque calculado (fórmula)</option>
                            </select>
                        </div>
                        <div class="col-lg-8 col-12 form-group">
                            <label class="d-block">Setores de estoque somados</label>
                            <div id="mc_setores_estoque" class="d-flex flex-wrap" style="gap:.25rem 1.25rem"></div>
                            <p class="ajuda mb-0">Sem setor marcado, vale o estoque geral do produto.</p>
                        </div>
                    </div>
                    <div class="form-group d-none" id="mc_bloco_formula">
                        <label class="d-block">Fórmula do estoque calculado</label>
                        <div id="mc_componentes" class="d-flex flex-wrap" style="gap:.25rem 1.25rem"></div>
                        <p class="ajuda mb-0">Os itens marcados somam (+) ou descontam (−) do estoque enviado, como no SAX desktop: <span class="grid-numero" id="mc_formula_texto"></span></p>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Tabelas de preço</h3>
                    <button type="button" class="btn btn-sm btn-outline-secondary ml-auto" id="btn_tabela_nova"><i class="fas fa-plus mr-1"></i> Adicionar tabela</button>
                </div>
                <div class="card-body">
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao mb-0">
                            <thead><tr><th>Tabela de preço</th><th class="text-center" style="width:90px">Padrão</th><th style="width:48px"></th></tr></thead>
                            <tbody id="mc_tabelas"></tbody>
                        </table>
                    </div>
                    <p class="ajuda mb-0 mt-2">As tabelas vão à Mercos com os preços dos produtos. A padrão dá o preço do produto; as demais ficam à escolha do vendedor.</p>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Clientes e financeiro</h3></div>
                <div class="card-body">
                    <div data-switches="clientes" class="row"></div>
                    <div class="form-group mb-0">
                        <label for="mc_observacao_cliente_novo">Observação do cliente novo</label>
                        <textarea id="mc_observacao_cliente_novo" class="form-control campo-mc" rows="2" maxlength="2000"></textarea>
                        <p class="ajuda mb-0">Gravada no cadastro do cliente criado a partir de um pedido da Mercos.</p>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Pedidos da Mercos</h3></div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="mc_pedidos_como">Pedidos da Mercos entram como</label>
                            <select id="mc_pedidos_como" class="form-control campo-mc">
                                <option value="PEDIDO">Pedido</option>
                                <option value="ORCAMENTO">Orçamento</option>
                            </select>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="mc_ler_pedidos_desde">Ler pedidos alterados a partir de</label>
                            <input type="datetime-local" class="form-control campo-mc" id="mc_ler_pedidos_desde">
                            <p class="ajuda mb-0">Avança sozinho a cada leitura. Volte a data para ler de novo os pedidos de um período.</p>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="mc_cor_pedido">Cor do pedido</label>
                            <div class="d-flex align-items-center" style="gap:.75rem">
                                <input type="color" class="form-control campo-mc" id="mc_cor_pedido" style="max-width:70px;padding:.2rem">
                                <div class="custom-control custom-checkbox">
                                    <input type="checkbox" class="custom-control-input campo-mc" id="mc_sem_cor">
                                    <label class="custom-control-label" for="mc_sem_cor">Sem cor</label>
                                </div>
                            </div>
                            <p class="ajuda mb-0">Destaca na lista de pedidos os que vieram da Mercos.</p>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="mc_status_pedido_id">Status inicial do pedido</label>
                            <select id="mc_status_pedido_id" class="form-control campo-mc"></select>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="mc_setor_estoque_id">Setor de estoque do pedido</label>
                            <select id="mc_setor_estoque_id" class="form-control campo-mc"></select>
                            <p class="ajuda mb-0">Obrigatório para o Maestria ERP importar o pedido.</p>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="mc_centro_custo_id">Centro de custo do pedido</label>
                            <select id="mc_centro_custo_id" class="form-control campo-mc"></select>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="mc_empresa_pedido_id">Empresa em que o pedido é gravado</label>
                            <select id="mc_empresa_pedido_id" class="form-control campo-mc"></select>
                            <p class="ajuda mb-0">Em branco, a própria empresa da integração.</p>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="mc_tipo_recebimento_padrao_id">Tipo de recebimento padrão</label>
                            <select id="mc_tipo_recebimento_padrao_id" class="form-control campo-mc"></select>
                            <p class="ajuda mb-0">Para a forma de pagamento da Mercos sem vínculo no Maestria ERP (o pedido fica com pendência).</p>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="mc_forma_pagamento_padrao_id">Forma de pagamento padrão</label>
                            <select id="mc_forma_pagamento_padrao_id" class="form-control campo-mc"></select>
                            <p class="ajuda mb-0">Para a condição de pagamento da Mercos sem vínculo no Maestria ERP.</p>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="mc_tipo_pedido_compra_id">Tipo de pedido que vira pedido de compra</label>
                            <select id="mc_tipo_pedido_compra_id" class="form-control campo-mc"></select>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="mc_campo_extra_prazo_id">Campo extra com o prazo de entrega</label>
                            <input type="number" class="form-control campo-mc" id="mc_campo_extra_prazo_id" min="0" step="1" inputmode="numeric">
                            <p class="ajuda mb-0">Número do campo extra do pedido na Mercos (0 = não usa).</p>
                        </div>
                    </div>
                    <div data-switches="pedidos" class="row"></div>
                </div>
            </div>

            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Status por tipo de pedido</h3>
                    <button type="button" class="btn btn-sm btn-outline-secondary ml-auto" id="btn_tipo_novo"><i class="fas fa-plus mr-1"></i> Adicionar tipo</button>
                </div>
                <div class="card-body">
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao mb-0">
                            <thead><tr><th>Tipo de pedido</th><th>Status do pedido no Maestria ERP</th><th style="width:48px"></th></tr></thead>
                            <tbody id="mc_tipos"></tbody>
                        </table>
                    </div>
                    <p class="ajuda mb-0 mt-2">O pedido da Mercos com o tipo da linha entra no Maestria ERP com o status escolhido, no lugar do status inicial.</p>
                </div>
            </div>

            <div class="card d-none" id="card_fila">
                <div class="card-header d-flex flex-wrap align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Fila de envio à Mercos</h3>
                    <div class="ml-auto d-flex flex-wrap" style="gap:.5rem">
                        <button type="button" class="btn btn-sm btn-outline-secondary" id="btn_fila_titulos" <?= $bloqueio_titulos ?>><i class="fas fa-file-invoice-dollar mr-1"></i> Enviar títulos vencidos</button>
                        <button type="button" class="btn btn-sm btn-outline-primary" id="btn_fila_enviar" <?= $bloqueio_enviar ?>><i class="fas fa-paper-plane mr-1"></i> Enviar agora</button>
                    </div>
                </div>
                <div class="card-body">
                    <div class="d-flex flex-wrap align-items-center mb-2" style="gap:.75rem">
                        <select id="mc_fila_situacao" class="form-control form-control-sm" style="max-width:260px" aria-label="Situação">
                            <option value="">Todas</option>
                            <option value="com_erro,esgotada">Com erro</option>
                            <option value="esgotada">Aguardando você</option>
                            <option value="aguardando">Aguardando envio</option>
                            <option value="desktop">Enviadas pelo SAX desktop</option>
                        </select>
                        <small class="text-muted" id="mc_fila_resumo"></small>
                        <div class="ml-auto d-flex flex-wrap" style="gap:.5rem">
                            <button type="button" class="btn btn-sm btn-outline-primary" id="btn_fila_reenviar" disabled <?= $bloqueio_enviar ?>><i class="fas fa-redo mr-1"></i> Reenviar</button>
                            <button type="button" class="btn btn-sm btn-outline-danger" id="btn_fila_excluir" disabled <?= $bloqueio_excluir ?>><i class="fas fa-trash mr-1"></i> Excluir</button>
                        </div>
                    </div>
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao mb-0">
                            <thead><tr><th style="width:32px"><input type="checkbox" id="mc_fila_todos" aria-label="Marcar todos"></th><th>O que</th><th class="d-none d-md-table-cell">Situação</th><th class="d-none d-md-table-cell">Último resultado</th><th class="d-none d-md-table-cell text-right">Desde</th></tr></thead>
                            <tbody id="mc_fila"><tr><td colspan="5" class="text-muted">Carregando...</td></tr></tbody>
                        </table>
                    </div>
                    <button type="button" class="btn btn-sm btn-light border mt-2 d-none" id="btn_fila_mais">Carregar mais</button>
                    <p class="ajuda mb-0 mt-2">Cadastros (produtos, grupos, tabelas de preço, clientes, transportadoras, condições e formas de pagamento, status e tipos de pedido), fotos dos produtos, estoque, preços e promoções, situação e alterações dos pedidos, notas fiscais e títulos vencidos vão à Mercos por esta fila, a cada 5 minutos. Com erro, o Maestria ERP tenta de novo sozinho depois de 5, 15, 60 e 240 minutos; depois de 5 tentativas a pendência espera você reenviar ou excluir. Das fotos, só vão as novas ou trocadas (a foto apagada no Maestria ERP continua na Mercos: apague-a lá). A promoção da tabela com "Site" vai depois do preço do produto; desmarcada no Maestria ERP, ela é encerrada na Mercos. A alteração de um pedido vindo da Mercos, feita no Maestria ERP ou no aplicativo, vai com "Enviar à Mercos as alterações do pedido feitas no Maestria ERP" ligado. "Enviar títulos vencidos" põe na fila os títulos vencidos e em aberto dos clientes com código da Mercos e avisa a Mercos dos que foram pagos; o Maestria ERP faz isso sozinho uma vez por dia.</p>
                </div>
            </div>

            <div class="card d-none" id="card_cargas">
                <div class="card-header"><h3 class="card-title mb-0">Cargas iniciais</h3></div>
                <div class="card-body">
                    <p class="ajuda mt-0">Para começar a integração ou mandar tudo de novo: cada botão põe na fila todos os registros que vão à Mercos com os parâmetros acima, e a fila envia aos poucos (acompanhe no quadro acima). Faça na ordem: cadastros auxiliares, clientes, produtos, estoques e preços.</p>
                    <div class="d-flex flex-wrap" style="gap:.5rem">
                        <button type="button" class="btn btn-sm btn-outline-secondary mc-carga" data-carga="auxiliares" <?= $bloqueio_enviar ?>><i class="fas fa-list mr-1"></i> Cadastros auxiliares</button>
                        <button type="button" class="btn btn-sm btn-outline-secondary mc-carga" data-carga="clientes" <?= $bloqueio_enviar ?>><i class="fas fa-users mr-1"></i> Clientes</button>
                        <button type="button" class="btn btn-sm btn-outline-secondary mc-carga" data-carga="produtos" <?= $bloqueio_enviar ?>><i class="fas fa-box mr-1"></i> Produtos</button>
                        <button type="button" class="btn btn-sm btn-outline-secondary mc-carga" data-carga="estoques" <?= $bloqueio_enviar ?>><i class="fas fa-warehouse mr-1"></i> Estoques</button>
                        <button type="button" class="btn btn-sm btn-outline-secondary mc-carga" data-carga="precos" <?= $bloqueio_enviar ?>><i class="fas fa-tags mr-1"></i> Preços</button>
                        <button type="button" class="btn btn-sm btn-outline-secondary" id="btn_carga_codigos" <?= $bloqueio_enviar ?>><i class="fas fa-barcode mr-1"></i> Buscar códigos dos produtos</button>
                    </div>
                    <p class="ajuda mb-0 mt-2">Cadastros auxiliares: tabelas de preço, grupos e subgrupos com "Site" e as transportadoras, condições e formas de pagamento, status e tipos de pedido marcados para a Mercos (Mais ações &gt; Mercos de cada cadastro). Clientes: os marcados para a Mercos, com as tabelas e condições de pagamento liberadas. "Buscar códigos dos produtos" lê os produtos já cadastrados na Mercos e liga cada um ao produto do Maestria ERP pelo código (código do produto e sigla da unidade, ex.: 120-UN), para não criar repetidos; o sino avisa quando terminar.</p>
                </div>
            </div>

            <div class="card">
                <div class="card-body py-3">
                    <p class="mb-0 small"><i class="fas fa-link mr-1 text-muted"></i><b>Códigos na Mercos</b>: o vínculo de cada cliente, transportadora, produto, forma de pagamento, tipo de recebimento, status e tipo de pedido com o registro da Mercos fica no próprio cadastro, em <b>Mais ações &gt; Mercos</b>.</p>
                </div>
            </div>

            <div class="secoes-recolhiveis mt-3">
                <?= $this->include('includes/historico_alteracoes') ?>
            </div>

            <div class="barra-acoes">
                <a href="<?= base_url('param/integracoes/loja') ?>" class="btn btn-outline-secondary" id="btn_voltar"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                <button type="button" class="btn btn-outline-primary" id="btn_mc_testar" <?= $bloqueio_testar ?>><i class="fas fa-plug mr-1"></i> Testar conexão</button>
                <button type="button" class="btn btn-primary" id="btn_mc_salvar" <?= $bloqueio_alterar ?>><i class="fas fa-save mr-1"></i> Salvar</button>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
