<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * Integrações > Loja Integrada: acesso à loja (chave da API e chave da aplicação), trava (Maestria ERP × SAX desktop), regras dos
 * pedidos importados, cupons × vendedores, de-para das formas de pagamento, estoque e preço, retorno à loja e log das chamadas.
 * Permissões: 1014 (.01 consultar, .03 alterar, .06 testar) ou 315; 433.66 para sincronizar os pedidos. A API confere de novo.
 */
?>
<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Loja Integrada</h1>
                <p>Loja virtual na Loja Integrada: os pedidos da loja entram no Maestria ERP como pedidos ou orçamentos; o estoque e o preço vão do Maestria ERP para a loja, que recebe de volta a nota, o rastreio e os cancelamentos.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-integracao-loja-integrada', 'a integração com a Loja Integrada') ?>
                <a href="<?= base_url('param/integracoes/lojaintegrada/pedidos') ?>" class="btn btn-outline-secondary" id="btn_pedidos"><i class="fas fa-receipt mr-1"></i> Pedidos importados</a>
                <button type="button" class="btn btn-outline-primary" id="btn_sincronizar" <?= $bloqueio_sincronizar ?>><i class="fas fa-sync-alt mr-1"></i> Sincronizar pedidos</button>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <input type="hidden" id="empresa_inicial" value="<?= esc((string) ($empresa ?? '')) ?>">

        <div id="li_sem_empresa" class="card d-none">
            <div class="card-body text-center py-5">
                <i class="fas fa-shopping-bag fa-2x mb-3 text-muted" style="opacity:.5"></i>
                <h5 class="font-weight-bold" id="sem_empresa_titulo">A Loja Integrada não está ativada</h5>
                <p class="text-muted mb-3" id="sem_empresa_texto">Ative a Loja Integrada na Loja de integrações para configurá-la aqui.</p>
                <a href="<?= base_url('param/integracoes/loja') ?>" class="btn btn-primary" id="sem_empresa_loja"><i class="fas fa-store mr-1"></i> Abrir a loja de integrações</a>
            </div>
        </div>

        <form id="form_lojaintegrada" class="d-none" novalidate onsubmit="return false">
            <div class="alert alert-warning d-none" id="li_ambiente" role="status"></div>

            <div class="card">
                <div class="card-header d-flex flex-wrap justify-content-between align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Empresa e situação</h3>
                    <span id="li_estado" class="ml-auto"></span>
                </div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-4 col-12 form-group">
                            <label for="li_empresa">Empresa</label>
                            <select id="li_empresa" class="form-control"></select>
                            <p class="ajuda mb-0">Cada empresa tem a sua loja na Loja Integrada.</p>
                        </div>
                        <div class="col-lg-8 col-12 form-group">
                            <label class="d-block" for="li_ativo">Integração ligada</label>
                            <div class="d-flex align-items-start" style="gap:.75rem">
                                <div class="custom-control custom-switch mt-1">
                                    <input type="checkbox" class="custom-control-input campo-li" id="li_ativo">
                                    <label class="custom-control-label" for="li_ativo"><span class="sr-only">Integração ligada</span></label>
                                </div>
                                <p class="ajuda mb-0">Ligada, o Maestria ERP recebe os pedidos da loja e envia a ela o estoque, o preço e a situação dos pedidos, pelo Maestria ERP ou pelo SAX desktop, conforme "Quem processa". Desligada, nada é lido da loja nem enviado a ela.</p>
                            </div>
                        </div>
                    </div>
                    <div class="row text-center" id="li_contagens">
                        <div class="col-md-3 col-6 mb-2"><a class="d-block border rounded p-2" href="<?= base_url('param/integracoes/lojaintegrada/pedidos?situacao=E') ?>" id="li_link_erros"><div class="h4 mb-0" data-cont="pedidos_pendentes">–</div><small class="text-muted">pedidos com erro ou aguardando</small></a></div>
                        <div class="col-md-3 col-6 mb-2"><a class="d-block border rounded p-2" href="<?= base_url('param/integracoes/lojaintegrada/pedidos?pendencia=1') ?>" id="li_link_pendencia"><div class="h4 mb-0" data-cont="pedidos_com_pendencia">–</div><small class="text-muted">com pendência</small></a></div>
                        <div class="col-md-3 col-6 mb-2"><a class="d-block border rounded p-2" href="#secao_log" data-toggle="collapse"><div class="h4 mb-0" data-cont="chamadas_com_erro_24h">–</div><small class="text-muted">chamadas com erro (24 h)</small></a></div>
                        <div class="col-md-3 col-6 mb-2"><div class="border rounded p-2"><div class="h6 mb-1 mt-1" id="li_ultima_leitura">–</div><small class="text-muted">última leitura de pedidos</small></div></div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Acesso à loja</h3></div>
                <div class="card-body">
                    <label class="d-block mb-1">Quem processa</label>
                    <div class="d-flex flex-wrap mb-2" style="gap:1.5rem">
                        <div class="custom-control custom-radio">
                            <input type="radio" id="li_proc_desktop" name="li_processado" value="DESKTOP" class="custom-control-input campo-li">
                            <label class="custom-control-label" for="li_proc_desktop">SAX desktop (como hoje)</label>
                        </div>
                        <div class="custom-control custom-radio">
                            <input type="radio" id="li_proc_web" name="li_processado" value="WEB" class="custom-control-input campo-li">
                            <label class="custom-control-label" for="li_proc_web">Maestria ERP</label>
                        </div>
                    </div>
                    <div class="alert alert-info small py-2 mb-3" id="li_aviso_trava" role="status"></div>
                    <div class="row">
                        <div class="col-lg-4 col-12 form-group">
                            <label for="li_url">Endereço da API</label>
                            <input type="url" class="form-control campo-li" id="li_url" maxlength="200" placeholder="https://api.awsli.com.br">
                            <p class="ajuda mb-0">Deixe em branco para usar o endereço padrão da Loja Integrada.</p>
                        </div>
                        <div class="col-lg-4 col-12 form-group">
                            <label for="li_chave_api" class="obrigatorio">Chave da API</label>
                            <input type="password" class="form-control campo-li" id="li_chave_api" maxlength="200" autocomplete="new-password">
                            <p class="ajuda mb-0">A chave da sua loja (no painel da Loja Integrada: Configurações &gt; Integrações &gt; API).</p>
                        </div>
                        <div class="col-lg-4 col-12 form-group">
                            <label for="li_chave_aplicacao" class="obrigatorio">Chave da aplicação</label>
                            <input type="password" class="form-control campo-li" id="li_chave_aplicacao" maxlength="200" autocomplete="new-password">
                            <p class="ajuda mb-0">A chave do aplicativo parceiro, fornecida pela MaestriaTech.</p>
                        </div>
                    </div>
                    <p class="ajuda mb-2">Por segurança as chaves ficam guardadas cifradas e nunca são mostradas: em branco, mantêm as atuais.</p>
                    <div class="alert small py-2 mb-0 d-none" id="li_resultado_teste" role="status" aria-live="polite"></div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Pedidos da loja</h3></div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-li" id="li_importar_pagos">
                                <label class="custom-control-label" for="li_importar_pagos">Importar os pedidos pagos</label>
                            </div>
                            <p class="ajuda mb-0">Pedido com pagamento aprovado na loja.</p>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="li_pagos_como">Pedidos pagos entram como</label>
                            <select id="li_pagos_como" class="form-control campo-li">
                                <option value="PEDIDO">Pedido aprovado</option>
                                <option value="ORCAMENTO">Orçamento</option>
                            </select>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-li" id="li_importar_aguardando">
                                <label class="custom-control-label" for="li_importar_aguardando">Importar aguardando pagamento</label>
                            </div>
                            <p class="ajuda mb-0">Entra como orçamento e vira pedido quando a loja confirmar o pagamento.</p>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-li" id="li_importar_em_analise">
                                <label class="custom-control-label" for="li_importar_em_analise">Importar pagamento em análise</label>
                            </div>
                            <p class="ajuda mb-0">Pagamento ainda em análise na loja: entra como orçamento.</p>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-li" id="li_cancelar_no_sax">
                                <label class="custom-control-label" for="li_cancelar_no_sax">Cancelar no Maestria ERP o cancelado na loja</label>
                            </div>
                            <p class="ajuda mb-0">Só se o pedido ainda não foi faturado no Maestria ERP.</p>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-lg-4 col-12 form-group">
                            <label for="li_vendedor_texto" class="obrigatorio">Vendedor padrão</label>
                            <div class="input-group">
                                <input type="text" class="form-control" id="li_vendedor_texto" readonly placeholder="Escolha o vendedor">
                                <input type="hidden" id="li_vendedor" class="campo-li">
                                <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btn_vendedor" aria-label="Buscar vendedor"><i class="fas fa-search"></i></button></div>
                            </div>
                            <p class="ajuda mb-0">Vale quando o pedido não tem cupom ligado a um vendedor (abaixo).</p>
                        </div>
                        <div class="col-lg-4 col-6 form-group">
                            <label for="li_setor">Setor de estoque</label>
                            <select id="li_setor" class="form-control campo-li"><option value="">1º setor de estoque da integração</option></select>
                        </div>
                        <div class="col-lg-4 col-6 form-group">
                            <label for="li_tabela">Tabela de preços</label>
                            <select id="li_tabela" class="form-control campo-li"><option value="">Nenhuma</option></select>
                            <p class="ajuda mb-0">O preço é sempre o praticado na loja.</p>
                        </div>
                        <div class="col-lg-4 col-12 form-group">
                            <label for="li_transportadora_texto">Transportadora padrão</label>
                            <div class="input-group">
                                <input type="text" class="form-control" id="li_transportadora_texto" readonly placeholder="Nenhuma">
                                <input type="hidden" id="li_transportadora" class="campo-li">
                                <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btn_transportadora" aria-label="Buscar transportadora"><i class="fas fa-search"></i></button></div>
                            </div>
                        </div>
                        <div class="col-lg-4 col-6 form-group">
                            <label for="li_frete">Modalidade do frete</label>
                            <select id="li_frete" class="form-control campo-li">
                                <option value="C">CIF (por conta do remetente)</option>
                                <option value="F">FOB (por conta do destinatário)</option>
                                <option value="T">Por conta de terceiros</option>
                                <option value="R">Próprio, do remetente</option>
                                <option value="D">Próprio, do destinatário</option>
                                <option value="S">Sem frete</option>
                            </select>
                        </div>
                        <div class="col-lg-4 col-6 form-group">
                            <div class="custom-control custom-switch mt-md-4">
                                <input type="checkbox" class="custom-control-input campo-li" id="li_transportadora_por_estado">
                                <label class="custom-control-label" for="li_transportadora_por_estado">Transportadora por estado</label>
                            </div>
                            <p class="ajuda mb-0">Usa a transportadora cadastrada para o estado (região) de entrega do cliente.</p>
                        </div>
                        <div class="col-lg-4 col-12 form-group">
                            <label for="li_ler_desde">Ler pedidos alterados a partir de</label>
                            <input type="datetime-local" class="form-control campo-li" id="li_ler_desde">
                            <p class="ajuda mb-0">Avança sozinho a cada leitura. Volte a data para ler de novo pedidos antigos (os já importados não duplicam).</p>
                        </div>
                    </div>

                    <div class="d-flex flex-wrap align-items-center mt-2 mb-1" style="gap:.5rem">
                        <h4 class="h6 font-weight-bold mb-0">Cupons × vendedores</h4>
                        <button type="button" class="btn btn-sm btn-outline-primary ml-auto" id="btn_cupom_novo" <?= $bloqueio_alterar ?>><i class="fas fa-plus mr-1"></i> Adicionar cupom</button>
                    </div>
                    <p class="ajuda">Pedido feito com o cupom de desconto entra no Maestria ERP com o vendedor da linha.</p>
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao mb-0">
                            <thead><tr><th style="width:35%">Cupom na loja</th><th>Vendedor</th><th style="width:50px"></th></tr></thead>
                            <tbody id="li_cupons"></tbody>
                        </table>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Formas de pagamento da loja</h3>
                    <button type="button" class="btn btn-sm btn-outline-primary ml-auto" id="btn_forma_nova" <?= $bloqueio_alterar ?>><i class="fas fa-plus mr-1"></i> Adicionar forma</button>
                </div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-4 col-6 form-group">
                            <label for="li_tipo_padrao" class="obrigatorio">Tipo de recebimento padrão</label>
                            <select id="li_tipo_padrao" class="form-control campo-li"><option value="">Escolha</option></select>
                            <p class="ajuda mb-0">Para as formas de pagamento sem de-para.</p>
                        </div>
                        <div class="col-lg-4 col-6 form-group">
                            <label for="li_forma_padrao">Forma de pagamento padrão</label>
                            <select id="li_forma_padrao" class="form-control campo-li"><option value="">Nenhuma</option></select>
                        </div>
                    </div>
                    <p class="ajuda">Cada forma de pagamento da loja vira um tipo de recebimento do Maestria ERP (e, se quiser, uma forma de pagamento para os prazos). As parcelas seguem o número informado pela loja.</p>
                    <div class="alert alert-warning small py-2 d-none" id="li_sem_depara" role="status"></div>
                    <div class="alert alert-info small py-2 d-none" id="li_formas_loja" role="status"></div>
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao mb-0">
                            <thead><tr><th>Forma da loja</th><th>Descrição</th><th>Tipo de recebimento</th><th>Forma de pagamento</th><th style="width:50px"></th></tr></thead>
                            <tbody id="li_formas"><tr><td colspan="5" class="text-muted">Carregando...</td></tr></tbody>
                        </table>
                    </div>
                    <datalist id="li_formas_sugestoes"></datalist>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Estoque e preço enviados à loja</h3></div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-3 col-12 form-group">
                            <label class="d-block" for="li_integrar_estoque">Enviar o estoque</label>
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-li" id="li_integrar_estoque">
                                <label class="custom-control-label" for="li_integrar_estoque">Ligado</label>
                            </div>
                        </div>
                        <div class="col-lg-3 col-6 form-group">
                            <label for="li_calculo_estoque">Cálculo do estoque</label>
                            <select id="li_calculo_estoque" class="form-control campo-li">
                                <option value="ESTOQUE_ATUAL">Saldo atual dos setores</option>
                                <option value="ESTOQUE_REAL">Estoque real (fórmula do sistema)</option>
                                <option value="ESTOQUE_CUSTOMIZADO">Fórmula própria</option>
                            </select>
                        </div>
                        <div class="col-lg-6 col-6 form-group d-none" id="li_bloco_formula">
                            <label for="li_formula_estoque" class="obrigatorio">Fórmula própria</label>
                            <input type="text" class="form-control campo-li" id="li_formula_estoque" maxlength="200" placeholder="funEstoqueAtual - funProdVenda">
                            <p class="ajuda mb-0">As mesmas funções da fórmula de estoque real dos parâmetros do sistema.</p>
                        </div>
                    </div>
                    <label class="d-block mb-1">Setores de estoque somados</label>
                    <div id="li_setores_estoque" class="d-flex flex-wrap" style="gap:.25rem 1.25rem"><span class="text-muted small">Carregando...</span></div>
                    <p class="ajuda mb-3 mt-1">Sem setor marcado nada é enviado (para não zerar a loja). Saldo negativo vai como zero.</p>
                    <div class="row">
                        <div class="col-lg-3 col-12 form-group">
                            <label class="d-block" for="li_integrar_preco">Enviar os preços</label>
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-li" id="li_integrar_preco">
                                <label class="custom-control-label" for="li_integrar_preco">Ligado</label>
                            </div>
                        </div>
                        <div class="col-lg-5 col-12 form-group">
                            <label for="li_tabela_produto">Tabela do preço na loja</label>
                            <select id="li_tabela_produto" class="form-control campo-li"><option value="">Nenhuma</option></select>
                            <p class="ajuda mb-0">O preço desta tabela é o preço do produto na loja.</p>
                        </div>
                        <div class="col-lg-4 col-12 form-group">
                            <div class="custom-control custom-switch mt-lg-4">
                                <input type="checkbox" class="custom-control-input campo-li" id="li_enviar_custo">
                                <label class="custom-control-label" for="li_enviar_custo">Enviar o custo</label>
                            </div>
                            <p class="ajuda mb-0">O custo do produto vai junto com o preço (aparece só no painel da loja).</p>
                        </div>
                        <div class="col-lg-4 col-12 form-group">
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-li" id="li_conferencia_noturna">
                                <label class="custom-control-label" for="li_conferencia_noturna">Conferência noturna</label>
                            </div>
                            <p class="ajuda mb-0">De madrugada, reenvia o estoque e o preço de todos os produtos ligados à loja.</p>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Retorno à loja</h3></div>
                <div class="card-body">
                    <div class="row">
                        <?php foreach ([
                            ['enviar_nota', 'Enviar a nota fiscal', 'Ao faturar no Maestria ERP, o pedido da loja recebe o número, a série e a chave da nota.'],
                            ['enviado_ao_faturar', 'Marcar como enviado ao faturar', 'Sem esperar o rastreio: o pedido fica como enviado na loja assim que é faturado (como o SAX desktop).'],
                            ['enviar_rastreio', 'Enviar o código de rastreio', 'O código de rastreio do faturamento vai para o envio do pedido na loja.'],
                            ['enviar_cancelamento', 'Cancelar na loja o cancelado no Maestria ERP', 'Pedido cancelado no Maestria ERP é cancelado também na loja.'],
                        ] as [$id, $rotulo, $ajuda]): ?>
                            <div class="col-lg-4 col-md-6 col-12 form-group">
                                <div class="custom-control custom-switch">
                                    <input type="checkbox" class="custom-control-input campo-li" id="li_<?= $id ?>">
                                    <label class="custom-control-label" for="li_<?= $id ?>"><?= $rotulo ?></label>
                                </div>
                                <p class="ajuda mb-0"><?= $ajuda ?></p>
                            </div>
                        <?php endforeach; ?>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="li_situacao_faturado">Situação na loja ao faturar</label>
                            <select id="li_situacao_faturado" class="form-control campo-li"><option value="">Não muda a situação</option></select>
                            <p class="ajuda mb-0">Use "Testar conexão" para listar as situações da loja.</p>
                        </div>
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
                        <select id="li_fila_situacao" class="form-control form-control-sm" style="max-width:260px" aria-label="Situação">
                            <option value="">Todas</option>
                            <option value="com_erro,esgotada">Com erro</option>
                            <option value="esgotada">Aguardando você</option>
                            <option value="aguardando">Aguardando envio</option>
                            <option value="nao_enviado">Não enviadas pela integração</option>
                        </select>
                        <small class="text-muted" id="li_fila_resumo"></small>
                        <div class="ml-auto d-flex flex-wrap" style="gap:.5rem">
                            <button type="button" class="btn btn-sm btn-outline-primary" id="btn_fila_reenviar" disabled <?= $bloqueio_dados ?>><i class="fas fa-redo mr-1"></i> Reenviar</button>
                            <button type="button" class="btn btn-sm btn-outline-danger" id="btn_fila_excluir" disabled <?= $bloqueio_excluir ?>><i class="fas fa-trash mr-1"></i> Excluir</button>
                        </div>
                    </div>
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao mb-0">
                            <thead><tr><th style="width:32px"><input type="checkbox" id="li_fila_todos" aria-label="Marcar todos"></th><th>O que</th><th class="d-none d-md-table-cell">Situação</th><th class="d-none d-md-table-cell">Último resultado</th><th class="d-none d-md-table-cell text-right">Desde</th></tr></thead>
                            <tbody id="li_fila"><tr><td colspan="5" class="text-muted">Carregando...</td></tr></tbody>
                        </table>
                    </div>
                    <button type="button" class="btn btn-sm btn-light border mt-2 d-none" id="btn_fila_mais">Carregar mais</button>
                    <p class="ajuda mb-0 mt-2">Estoque, preço, nota, rastreio e cancelamento dos pedidos vão à loja pela fila, a cada minuto. Com erro, o Maestria ERP tenta de novo sozinho depois de 5, 15, 60 e 240 minutos; depois de 5 tentativas a pendência espera você reenviar ou excluir. Os produtos enviados são os marcados para a loja no cadastro (Produtos, Grades ou Padronizados &gt; Mais ações &gt; Loja Integrada).</p>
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
                                <input type="checkbox" class="custom-control-input" id="li_log_erros">
                                <label class="custom-control-label" for="li_log_erros">Só com erro</label>
                            </div>
                            <small class="text-muted" id="li_log_total"></small>
                        </div>
                        <div class="table-responsive">
                            <table class="table table-sm grid-padrao mb-0">
                                <thead><tr><th>Data</th><th>Chamada</th><th>Resultado</th><th class="text-right">Tempo</th></tr></thead>
                                <tbody id="li_log"></tbody>
                            </table>
                        </div>
                        <button type="button" class="btn btn-sm btn-light border mt-2 d-none" id="btn_log_mais">Carregar mais</button>
                        <p class="ajuda mb-0 mt-2">Guardado por 30 dias. Não guarda chaves nem dados pessoais.</p>
                    </div></div>
                </div>
                <?= $this->include('includes/historico_alteracoes') ?>
            </div>

            <div class="barra-acoes">
                <a href="<?= base_url('param/integracoes/loja') ?>" class="btn btn-outline-secondary" id="btn_voltar"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                <button type="button" class="btn btn-outline-primary" id="btn_li_testar" <?= $bloqueio_testar ?>><i class="fas fa-plug mr-1"></i> Testar conexão</button>
                <button type="button" class="btn btn-primary" id="btn_li_salvar" <?= $bloqueio_alterar ?>><i class="fas fa-save mr-1"></i> Salvar</button>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
