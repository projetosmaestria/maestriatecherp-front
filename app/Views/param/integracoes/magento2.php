<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * Integrações > Magento 2: conexão com a loja, trava (SAX Web × SAX desktop), regras dos pedidos importados, de-para dos
 * métodos de pagamento e log das chamadas. Permissões: 1014 (.01 consultar, .03 alterar, .06 testar) ou 315; 433.69
 * para sincronizar os pedidos. A API confere de novo.
 */
?>
<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Magento 2</h1>
                <p>Loja Magento 2 (Adobe Commerce): os pedidos da loja entram no SAX como pedidos ou orçamentos.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-integracao-magento-2', 'a integração com o Magento 2') ?>
                <a href="<?= base_url('param/integracoes/magento2/pedidos') ?>" class="btn btn-outline-secondary" id="btn_pedidos"><i class="fas fa-receipt mr-1"></i> Pedidos importados</a>
                <button type="button" class="btn btn-outline-primary" id="btn_sincronizar" <?= $bloqueio_sincronizar ?>><i class="fas fa-sync-alt mr-1"></i> Sincronizar pedidos</button>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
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
                                <p class="ajuda mb-0">Ligada, os pedidos da loja entram no SAX (quando processada pelo SAX Web). Desligada, nada é lido da loja nem enviado a ela.</p>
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
                <div class="card-header"><h3 class="card-title mb-0">Quem processa: SAX Web ou SAX desktop</h3></div>
                <div class="card-body">
                    <div class="d-flex flex-wrap" style="gap:1.5rem">
                        <div class="custom-control custom-radio">
                            <input type="radio" id="m2_proc_desktop" name="m2_processado" value="DESKTOP" class="custom-control-input campo-m2">
                            <label class="custom-control-label" for="m2_proc_desktop">SAX desktop (como hoje)</label>
                        </div>
                        <div class="custom-control custom-radio">
                            <input type="radio" id="m2_proc_web" name="m2_processado" value="WEB" class="custom-control-input campo-m2">
                            <label class="custom-control-label" for="m2_proc_web">SAX Web</label>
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
                    <p class="ajuda">Pedido pago na loja entra como <b>pedido aprovado</b>; aguardando pagamento entra como <b>orçamento</b> e vira pedido quando for pago. Cancelado na loja é cancelado no SAX se ainda não foi faturado.</p>
                    <div class="row">
                        <div class="col-lg-4 col-12 form-group">
                            <label for="m2_vendedor_texto" class="obrigatorio">Vendedor padrão</label>
                            <div class="input-group">
                                <input type="text" class="form-control" id="m2_vendedor_texto" readonly placeholder="Escolha o vendedor">
                                <input type="hidden" id="m2_vendedor" class="campo-m2">
                                <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btn_vendedor" aria-label="Buscar vendedor"><i class="fas fa-search"></i></button></div>
                            </div>
                            <p class="ajuda mb-0">Vale quando a loja não tem vendedor ligado no SAX desktop.</p>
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
                    <p class="ajuda">Cada método da loja vira um tipo de recebimento do SAX (e, se quiser, uma forma de pagamento para os prazos). As parcelas seguem o número informado pela loja.</p>
                    <div class="alert alert-warning small py-2 d-none" id="m2_sem_depara" role="status"></div>
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao mb-0">
                            <thead><tr><th>Método da loja</th><th>Descrição</th><th>Tipo de recebimento</th><th>Forma de pagamento</th><th style="width:50px"></th></tr></thead>
                            <tbody id="m2_metodos"><tr><td colspan="5" class="text-muted">Carregando...</td></tr></tbody>
                        </table>
                    </div>
                </div>
            </div>

            <div class="secoes-recolhiveis mt-3">
                <div class="card" id="card_log">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_log" role="button" aria-expanded="false" aria-controls="secao_log">
                            <span>Log das chamadas à loja <small class="d-none d-md-inline">· leituras de pedidos e testes de conexão</small></span>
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
