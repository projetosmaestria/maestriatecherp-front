<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * Integrações > SIS eCommerce: acesso à loja (endereço, apelido e token), trava (Maestria ERP × SAX desktop), status lidos,
 * regras dos pedidos importados, cupons × vendedores, canais de venda e formas de envio, de-para das formas de pagamento,
 * estoque e preço e log das chamadas.
 * Permissões: 1014 (.01 consultar, .03 alterar, .06 testar) ou 315; 433.72 para sincronizar os pedidos, 433.71 para a fila
 * e 433.73 para excluir pendências. A API confere de novo.
 */
?>
<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>SIS eCommerce</h1>
                <p>Loja virtual e marketplaces na SIS eCommerce: os pedidos da loja entram no Maestria ERP como pedidos ou orçamentos, conforme o status; o estoque e o preço vão do Maestria ERP para a loja.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-integracao-sis-ecommerce', 'a integração com a SIS eCommerce') ?>
                <a href="<?= base_url('param/integracoes/sisecommerce/pedidos') ?>" class="btn btn-outline-secondary" id="btn_pedidos"><i class="fas fa-receipt mr-1"></i> Pedidos importados</a>
                <button type="button" class="btn btn-outline-primary" id="btn_sincronizar" <?= $bloqueio_sincronizar ?>><i class="fas fa-sync-alt mr-1"></i> Sincronizar pedidos</button>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <input type="hidden" id="empresa_inicial" value="<?= esc((string) ($empresa ?? '')) ?>">

        <div id="sis_sem_empresa" class="card d-none">
            <div class="card-body text-center py-5">
                <i class="fas fa-shopping-basket fa-2x mb-3 text-muted" style="opacity:.5"></i>
                <h5 class="font-weight-bold" id="sem_empresa_titulo">A SIS eCommerce não está ativada</h5>
                <p class="text-muted mb-3" id="sem_empresa_texto">Ative a SIS eCommerce na Loja de integrações para configurá-la aqui.</p>
                <a href="<?= base_url('param/integracoes/loja') ?>" class="btn btn-primary" id="sem_empresa_loja"><i class="fas fa-store mr-1"></i> Abrir a loja de integrações</a>
            </div>
        </div>

        <form id="form_sisecommerce" class="d-none" novalidate onsubmit="return false">
            <div class="alert alert-warning d-none" id="sis_ambiente" role="status"></div>

            <div class="card">
                <div class="card-header d-flex flex-wrap justify-content-between align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Empresa e situação</h3>
                    <span id="sis_estado" class="ml-auto"></span>
                </div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-4 col-12 form-group">
                            <label for="sis_empresa">Empresa</label>
                            <select id="sis_empresa" class="form-control"></select>
                            <p class="ajuda mb-0">Cada empresa tem a sua loja na SIS eCommerce.</p>
                        </div>
                        <div class="col-lg-8 col-12 form-group">
                            <label class="d-block" for="sis_ativo">Integração ligada</label>
                            <div class="d-flex align-items-start" style="gap:.75rem">
                                <div class="custom-control custom-switch mt-1">
                                    <input type="checkbox" class="custom-control-input campo-sis" id="sis_ativo">
                                    <label class="custom-control-label" for="sis_ativo"><span class="sr-only">Integração ligada</span></label>
                                </div>
                                <p class="ajuda mb-0">Ligada, o Maestria ERP recebe os pedidos da loja e envia a ela o estoque e o preço, pelo Maestria ERP ou pelo SAX desktop, conforme "Quem processa". Desligada, nada é lido da loja nem enviado a ela.</p>
                            </div>
                        </div>
                    </div>
                    <div class="row text-center" id="sis_contagens">
                        <div class="col-md-3 col-6 mb-2"><a class="d-block border rounded p-2" href="<?= base_url('param/integracoes/sisecommerce/pedidos?situacao=E') ?>" id="sis_link_erros"><div class="h4 mb-0" data-cont="pedidos_pendentes">–</div><small class="text-muted">pedidos com erro ou aguardando</small></a></div>
                        <div class="col-md-3 col-6 mb-2"><a class="d-block border rounded p-2" href="<?= base_url('param/integracoes/sisecommerce/pedidos?pendencia=1') ?>" id="sis_link_pendencia"><div class="h4 mb-0" data-cont="pedidos_com_pendencia">–</div><small class="text-muted">com pendência</small></a></div>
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
                            <input type="radio" id="sis_proc_desktop" name="sis_processado" value="DESKTOP" class="custom-control-input campo-sis">
                            <label class="custom-control-label" for="sis_proc_desktop">SAX desktop (como hoje)</label>
                        </div>
                        <div class="custom-control custom-radio">
                            <input type="radio" id="sis_proc_web" name="sis_processado" value="WEB" class="custom-control-input campo-sis">
                            <label class="custom-control-label" for="sis_proc_web">Maestria ERP</label>
                        </div>
                    </div>
                    <div class="alert alert-info small py-2 mb-3" id="sis_aviso_trava" role="status"></div>
                    <div class="row">
                        <div class="col-lg-4 col-12 form-group">
                            <label for="sis_url" class="obrigatorio">Endereço da API</label>
                            <input type="url" class="form-control campo-sis" id="sis_url" maxlength="200" placeholder="https://">
                            <p class="ajuda mb-0">O endereço da API informado pela SIS eCommerce.</p>
                        </div>
                        <div class="col-lg-4 col-12 form-group">
                            <label for="sis_apelido_loja" class="obrigatorio">Apelido da loja</label>
                            <input type="text" class="form-control campo-sis" id="sis_apelido_loja" maxlength="200" autocomplete="off">
                            <p class="ajuda mb-0">O apelido (usuário) da loja na SIS eCommerce.</p>
                        </div>
                        <div class="col-lg-4 col-12 form-group">
                            <label for="sis_token" class="obrigatorio">Token</label>
                            <input type="password" class="form-control campo-sis" id="sis_token" maxlength="300" autocomplete="new-password">
                            <p class="ajuda mb-0">O token de acesso à API da loja, fornecido pela SIS eCommerce.</p>
                        </div>
                    </div>
                    <p class="ajuda mb-2">Por segurança o token fica guardado cifrado e nunca é mostrado: em branco, mantém o atual.</p>
                    <div class="alert small py-2 mb-0 d-none" id="sis_resultado_teste" role="status" aria-live="polite"></div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Pedidos da loja</h3></div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-4 col-6 form-group">
                            <label for="sis_status_pedido">Status dos pedidos</label>
                            <input type="text" inputmode="numeric" class="form-control campo-sis" id="sis_status_pedido" maxlength="9" placeholder="Ex.: 2">
                            <p class="ajuda mb-0">Código do status na loja (ex.: pagamento aprovado). Pedidos neste status entram como pedido aprovado.</p>
                        </div>
                        <div class="col-lg-4 col-6 form-group">
                            <label for="sis_status_orcamento">Status dos orçamentos</label>
                            <input type="text" inputmode="numeric" class="form-control campo-sis" id="sis_status_orcamento" maxlength="9" placeholder="Ex.: 1">
                            <p class="ajuda mb-0">Código do status na loja (ex.: aguardando pagamento). Entram como orçamento e viram pedido quando passam ao status dos pedidos.</p>
                        </div>
                        <div class="col-lg-4 col-12 form-group">
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-sis" id="sis_separar_produtos">
                                <label class="custom-control-label" for="sis_separar_produtos">Separar os produtos ao importar</label>
                            </div>
                            <p class="ajuda mb-0">O pedido entra com os produtos já separados.</p>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-sis" id="sis_calcular_ipi">
                                <label class="custom-control-label" for="sis_calcular_ipi">Calcular o IPI ao importar</label>
                            </div>
                            <p class="ajuda mb-0">O preço da loja já inclui o IPI: o Maestria ERP tira o IPI do preço do item para o total do pedido bater com o da loja.</p>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-sis" id="sis_estoque_ao_importar">
                                <label class="custom-control-label" for="sis_estoque_ao_importar">Enviar o estoque ao importar</label>
                            </div>
                            <p class="ajuda mb-0">Os produtos do pedido entram na fila para a loja receber o estoque atualizado.</p>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-lg-4 col-12 form-group">
                            <label for="sis_vendedor_texto" class="obrigatorio">Vendedor padrão</label>
                            <div class="input-group">
                                <input type="text" class="form-control" id="sis_vendedor_texto" readonly placeholder="Escolha o vendedor">
                                <input type="hidden" id="sis_vendedor" class="campo-sis">
                                <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btn_vendedor" aria-label="Buscar vendedor"><i class="fas fa-search"></i></button></div>
                            </div>
                            <p class="ajuda mb-0">Vale quando o pedido não tem cupom (ou canal) ligado a um vendedor (abaixo).</p>
                        </div>
                        <div class="col-lg-4 col-6 form-group">
                            <label for="sis_setor">Setor de estoque</label>
                            <select id="sis_setor" class="form-control campo-sis"><option value="">1º setor de estoque da integração</option></select>
                        </div>
                        <div class="col-lg-4 col-12 form-group">
                            <label for="sis_transportadora_texto">Transportadora padrão</label>
                            <div class="input-group">
                                <input type="text" class="form-control" id="sis_transportadora_texto" readonly placeholder="Nenhuma">
                                <input type="hidden" id="sis_transportadora" class="campo-sis">
                                <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btn_transportadora" aria-label="Buscar transportadora"><i class="fas fa-search"></i></button></div>
                            </div>
                        </div>
                        <div class="col-lg-4 col-6 form-group">
                            <label for="sis_frete">Modalidade do frete</label>
                            <select id="sis_frete" class="form-control campo-sis">
                                <option value="C">CIF (por conta do remetente)</option>
                                <option value="F">FOB (por conta do destinatário)</option>
                                <option value="T">Por conta de terceiros</option>
                                <option value="R">Próprio, do remetente</option>
                                <option value="D">Próprio, do destinatário</option>
                                <option value="S">Sem frete</option>
                            </select>
                        </div>
                    </div>

                    <div class="d-flex flex-wrap align-items-center mt-2 mb-1" style="gap:.5rem">
                        <h4 class="h6 font-weight-bold mb-0">Cupons e canais × vendedores</h4>
                        <button type="button" class="btn btn-sm btn-outline-primary ml-auto" id="btn_cupom_novo" <?= $bloqueio_alterar ?>><i class="fas fa-plus mr-1"></i> Adicionar cupom</button>
                    </div>
                    <p class="ajuda">Pedido feito com o cupom de desconto entra no Maestria ERP com o vendedor da linha. Também vale o código do canal de venda (para os pedidos de um marketplace terem o seu vendedor).</p>
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao mb-0">
                            <thead><tr><th style="width:35%">Cupom ou canal na loja</th><th>Vendedor</th><th style="width:50px"></th></tr></thead>
                            <tbody id="sis_cupons"></tbody>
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
                            <label for="sis_tipo_padrao" class="obrigatorio">Tipo de recebimento padrão</label>
                            <select id="sis_tipo_padrao" class="form-control campo-sis"><option value="">Escolha</option></select>
                            <p class="ajuda mb-0">Para as formas de pagamento sem de-para.</p>
                        </div>
                        <div class="col-lg-4 col-6 form-group">
                            <label for="sis_forma_padrao">Forma de pagamento padrão</label>
                            <select id="sis_forma_padrao" class="form-control campo-sis"><option value="">Nenhuma</option></select>
                        </div>
                    </div>
                    <p class="ajuda">Cada forma de pagamento da loja vira um tipo de recebimento do Maestria ERP (e, se quiser, uma forma de pagamento para os prazos). As parcelas seguem o número informado pela loja.</p>
                    <div class="alert alert-warning small py-2 d-none" id="sis_sem_depara" role="status"></div>
                    <div class="alert alert-info small py-2 d-none" id="sis_formas_loja" role="status"></div>
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao mb-0">
                            <thead><tr><th>Forma da loja</th><th>Descrição</th><th>Tipo de recebimento</th><th>Forma de pagamento</th><th style="width:50px"></th></tr></thead>
                            <tbody id="sis_formas"><tr><td colspan="5" class="text-muted">Carregando...</td></tr></tbody>
                        </table>
                    </div>
                    <datalist id="sis_formas_sugestoes"></datalist>
                </div>
            </div>

            <div class="card" id="card_canais">
                <div class="card-header"><h3 class="card-title mb-0">Canais de venda e formas de envio</h3></div>
                <div class="card-body">
                    <div class="d-flex flex-wrap align-items-center mb-1" style="gap:.5rem">
                        <h4 class="h6 font-weight-bold mb-0">Canais de venda × intermediador</h4>
                        <button type="button" class="btn btn-sm btn-outline-primary ml-auto" id="btn_canal_novo" <?= $bloqueio_alterar ?>><i class="fas fa-plus mr-1"></i> Adicionar canal</button>
                    </div>
                    <p class="ajuda">O pedido de cada canal (loja própria ou marketplace) entra com o fornecedor intermediador da linha e, se informados, com a empresa e o centro de custo dela. Use o nome do canal como aparece nos pedidos da loja (ou o código). Canal sem linha não é importado: o pedido fica com erro até você cadastrá-lo. Vale para todas as empresas.</p>
                    <div class="alert alert-info small py-2 d-none" id="sis_canais_loja" role="status"></div>
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao mb-3">
                            <thead><tr><th style="width:25%">Canal na loja</th><th>Intermediador</th><th style="width:20%">Empresa</th><th style="width:20%">Centro de custo</th><th style="width:50px"></th></tr></thead>
                            <tbody id="sis_canais"><tr><td colspan="5" class="text-muted">Carregando...</td></tr></tbody>
                        </table>
                    </div>
                    <div class="d-flex flex-wrap align-items-center mb-1" style="gap:.5rem">
                        <h4 class="h6 font-weight-bold mb-0">Formas de envio × transportadora</h4>
                        <button type="button" class="btn btn-sm btn-outline-primary ml-auto" id="btn_envio_novo" <?= $bloqueio_alterar ?>><i class="fas fa-plus mr-1"></i> Adicionar forma de envio</button>
                    </div>
                    <p class="ajuda">A forma de envio do pedido na loja define a transportadora. Sem linha, vale a transportadora padrão (com aviso no pedido). Cada transportadora guarda um código só.</p>
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao mb-0">
                            <thead><tr><th style="width:25%">Forma de envio na loja</th><th>Transportadora</th><th style="width:50px"></th></tr></thead>
                            <tbody id="sis_envios"><tr><td colspan="3" class="text-muted">Carregando...</td></tr></tbody>
                        </table>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Estoque e preço enviados à loja</h3></div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-3 col-12 form-group">
                            <label class="d-block" for="sis_integrar_estoque">Enviar o estoque</label>
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-sis" id="sis_integrar_estoque">
                                <label class="custom-control-label" for="sis_integrar_estoque">Ligado</label>
                            </div>
                        </div>
                        <div class="col-lg-3 col-6 form-group">
                            <label for="sis_calculo_estoque">Cálculo do estoque</label>
                            <select id="sis_calculo_estoque" class="form-control campo-sis">
                                <option value="ESTOQUE_ATUAL">Saldo atual dos setores</option>
                                <option value="ESTOQUE_REAL">Estoque real (fórmula do sistema)</option>
                                <option value="ESTOQUE_CUSTOMIZADO">Fórmula própria</option>
                            </select>
                        </div>
                        <div class="col-lg-6 col-6 form-group d-none" id="sis_bloco_formula">
                            <label for="sis_formula_estoque" class="obrigatorio">Fórmula própria</label>
                            <input type="text" class="form-control campo-sis" id="sis_formula_estoque" maxlength="200" placeholder="funEstoqueAtual - funProdVenda">
                            <p class="ajuda mb-0">As mesmas funções da fórmula de estoque real dos parâmetros do sistema.</p>
                        </div>
                    </div>
                    <label class="d-block mb-1">Setores de estoque somados</label>
                    <div id="sis_setores_estoque" class="d-flex flex-wrap" style="gap:.25rem 1.25rem"><span class="text-muted small">Carregando...</span></div>
                    <p class="ajuda mb-3 mt-1">Sem setor marcado nada é enviado (para não zerar a loja). Saldo negativo vai como zero.</p>
                    <div class="row">
                        <div class="col-lg-3 col-12 form-group">
                            <label class="d-block" for="sis_integrar_preco">Enviar os preços</label>
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-sis" id="sis_integrar_preco">
                                <label class="custom-control-label" for="sis_integrar_preco">Ligado</label>
                            </div>
                        </div>
                        <div class="col-lg-5 col-12 form-group">
                            <label for="sis_tabela_produto">Tabela de preços</label>
                            <select id="sis_tabela_produto" class="form-control campo-sis"><option value="">Nenhuma</option></select>
                            <p class="ajuda mb-0">O preço desta tabela vai para a loja (a promoção marcada, dentro da validade, vai no lugar). É também a tabela dos pedidos importados.</p>
                        </div>
                        <div class="col-lg-4 col-12 form-group">
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-sis" id="sis_conferencia_noturna">
                                <label class="custom-control-label" for="sis_conferencia_noturna">Conferência noturna</label>
                            </div>
                            <p class="ajuda mb-0">De madrugada, reenvia o estoque e o preço de todos os produtos ligados à loja.</p>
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
                        <select id="sis_fila_situacao" class="form-control form-control-sm" style="max-width:260px" aria-label="Situação">
                            <option value="">Todas</option>
                            <option value="com_erro,esgotada">Com erro</option>
                            <option value="esgotada">Aguardando você</option>
                            <option value="aguardando">Aguardando envio</option>
                            <option value="nao_enviado">Não enviadas pela integração</option>
                        </select>
                        <small class="text-muted" id="sis_fila_resumo"></small>
                        <div class="ml-auto d-flex flex-wrap" style="gap:.5rem">
                            <button type="button" class="btn btn-sm btn-outline-primary" id="btn_fila_reenviar" disabled <?= $bloqueio_dados ?>><i class="fas fa-redo mr-1"></i> Reenviar</button>
                            <button type="button" class="btn btn-sm btn-outline-danger" id="btn_fila_excluir" disabled <?= $bloqueio_excluir ?>><i class="fas fa-trash mr-1"></i> Excluir</button>
                        </div>
                    </div>
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao mb-0">
                            <thead><tr><th style="width:32px"><input type="checkbox" id="sis_fila_todos" aria-label="Marcar todos"></th><th>O que</th><th class="d-none d-md-table-cell">Situação</th><th class="d-none d-md-table-cell">Último resultado</th><th class="d-none d-md-table-cell text-right">Desde</th></tr></thead>
                            <tbody id="sis_fila"><tr><td colspan="5" class="text-muted">Carregando...</td></tr></tbody>
                        </table>
                    </div>
                    <button type="button" class="btn btn-sm btn-light border mt-2 d-none" id="btn_fila_mais">Carregar mais</button>
                    <p class="ajuda mb-0 mt-2">O estoque e o preço vão à loja pela fila, a cada minuto (a SIS eCommerce não recebe nota, rastreio nem situação do pedido). Com erro, o Maestria ERP tenta de novo sozinho depois de 5, 15, 60 e 240 minutos; depois de 5 tentativas a pendência espera você reenviar ou excluir. Os produtos enviados são os marcados para a loja no cadastro (Produtos, Grades ou Padronizados &gt; Mais ações &gt; SIS eCommerce).</p>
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
                                <input type="checkbox" class="custom-control-input" id="sis_log_erros">
                                <label class="custom-control-label" for="sis_log_erros">Só com erro</label>
                            </div>
                            <small class="text-muted" id="sis_log_total"></small>
                        </div>
                        <div class="table-responsive">
                            <table class="table table-sm grid-padrao mb-0">
                                <thead><tr><th>Data</th><th>Chamada</th><th>Resultado</th><th class="text-right">Tempo</th></tr></thead>
                                <tbody id="sis_log"></tbody>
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
                <button type="button" class="btn btn-outline-primary" id="btn_li_testar" <?= $bloqueio_testar ?>><i class="fas fa-plug mr-1"></i> Testar conexão</button>
                <button type="button" class="btn btn-primary" id="btn_li_salvar" <?= $bloqueio_alterar ?>><i class="fas fa-save mr-1"></i> Salvar</button>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
