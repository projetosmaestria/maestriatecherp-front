<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * Integrações > MaestriaTech Chat (WhatsApp oficial da MaestriaTech): acesso por empresa (tabela de integração do SAX desktop), canal,
 * nome do contato, webhook e a cobrança automática pelo Maestria ERP. Permissões: 1032 (.01 envios, .02 configurar,
 * .06 cobrança automática) ou 1014/315 para a configuração. A API confere de novo.
 */
?>
<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>MaestriaTech Chat</h1>
                <small class="text-muted">WhatsApp oficial da MaestriaTech: cobranças, boletos, pedidos, links de pagamento e mensagens aos clientes.</small>
            </div>
            <div class="tela-acoes align-items-center">
                <?= botao_ajuda('saxweb-integracao-xkeychat', 'a integração com o MaestriaTech Chat') ?>
                <a href="<?= base_url('param/integracoes/xkeychat/envios') ?>" class="btn btn-outline-secondary" <?= $bloqueio_envios ?>><i class="fas fa-paper-plane mr-1"></i> Envios</a>
                <a href="<?= base_url('param/integracoes/pendencias?api=MaestriaTech Chat') ?>" class="btn btn-outline-secondary"><i class="fas fa-stream mr-1"></i> Pendências de integração</a>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <input type="hidden" id="empresa_inicial" value="<?= esc((string) ($empresa ?? '')) ?>">

        <div id="xk_sem_empresa" class="card d-none">
            <div class="card-body text-center py-5">
                <i class="fas fa-store fa-2x mb-3 text-muted" style="opacity:.5"></i>
                <h5 class="font-weight-bold" id="sem_empresa_titulo">O MaestriaTech Chat não está ativado</h5>
                <p class="text-muted mb-3" id="sem_empresa_texto">Ative o MaestriaTech Chat na Loja de integrações para configurá-lo aqui.</p>
                <a href="<?= base_url('param/integracoes/loja') ?>" class="btn btn-primary" id="sem_empresa_loja"><i class="fas fa-store mr-1"></i> Abrir a loja de integrações</a>
            </div>
        </div>

        <form id="form_xkeychat" class="d-none" novalidate onsubmit="return false">
            <div class="alert alert-warning d-none" id="xk_ambiente" role="status"></div>

            <div class="card">
                <div class="card-header d-flex flex-wrap justify-content-between align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Empresa e situação</h3>
                    <span id="xk_estado" class="ml-auto"></span>
                </div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-4 col-12 form-group">
                            <label for="xk_empresa">Empresa</label>
                            <select id="xk_empresa" class="form-control"></select>
                            <p class="ajuda mb-0">Cada empresa tem a sua conta do MaestriaTech Chat. As mensagens de um documento (título, nota, pedido) saem pela empresa dele.</p>
                        </div>
                        <div class="col-lg-8 col-12 form-group">
                            <label class="d-block" for="xk_ativo">Integração ligada</label>
                            <div class="d-flex align-items-start" style="gap:.75rem">
                                <div class="custom-control custom-switch custom-switch-lg mt-1">
                                    <input type="checkbox" class="custom-control-input campo-xk" id="xk_ativo">
                                    <label class="custom-control-label" for="xk_ativo"><span class="sr-only">Integração ligada</span></label>
                                </div>
                                <p class="ajuda mb-0">Ligada, o envio por WhatsApp fica disponível nas telas (cobranças, boletos, pedidos, links de pagamento, mensagens) desta empresa.</p>
                            </div>
                        </div>
                    </div>
                    <div class="row text-center" id="xk_contagens">
                        <div class="col-4 mb-2"><a class="d-block border rounded p-2" href="<?= base_url('param/integracoes/xkeychat/envios?situacao=PENDENTE') ?>"><div class="h4 mb-0" data-cont="fila">–</div><small class="text-muted">na fila</small></a></div>
                        <div class="col-4 mb-2"><a class="d-block border rounded p-2" href="<?= base_url('param/integracoes/xkeychat/envios?situacao=FALHA') ?>"><div class="h4 mb-0" data-cont="falhas_semana">–</div><small class="text-muted">falhas nos últimos 7 dias</small></a></div>
                        <div class="col-4 mb-2"><a class="d-block border rounded p-2" href="<?= base_url('param/integracoes/xkeychat/envios') ?>"><div class="h4 mb-0" data-cont="enviados_hoje">–</div><small class="text-muted">enviadas hoje</small></a></div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Acesso ao MaestriaTech Chat</h3></div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-6 col-12 form-group">
                            <label for="xk_url">Endereço da API</label>
                            <input type="url" class="form-control campo-xk" id="xk_url" maxlength="300" placeholder="https://api.painel.xkeysti.com.br">
                            <p class="ajuda mb-0">Informado pela MaestriaTech. Em branco, vale o endereço padrão.</p>
                        </div>
                        <div class="col-lg-6 col-12 form-group">
                            <label for="xk_token">Token de acesso</label>
                            <input type="password" class="form-control campo-xk" id="xk_token" maxlength="2000" autocomplete="new-password">
                            <p class="ajuda mb-0">Por segurança ele nunca é mostrado: em branco, mantém o atual.</p>
                        </div>
                    </div>
                    <div class="alert small py-2 mb-0 d-none" id="xk_resultado_teste" role="status" aria-live="polite"></div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Envio</h3></div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-5 col-12 form-group">
                            <label for="xk_canal">Canal padrão (número que envia)</label>
                            <select id="xk_canal" class="form-control campo-xk"><option value="">Canal padrão da conta</option></select>
                            <p class="ajuda mb-0">Os modelos de carta podem ter um canal próprio. A lista vem do MaestriaTech Chat.</p>
                        </div>
                        <div class="col-lg-7 col-12 form-group">
                            <label for="xk_nome_contato">Nome do contato no MaestriaTech Chat</label>
                            <input type="text" class="form-control campo-xk" id="xk_nome_contato" maxlength="500" placeholder="Em branco: o nome do cliente">
                            <p class="ajuda mb-0">O contato do cliente é criado (ou atualizado) a cada envio, na carteira do vendedor. Use: <code>»A1</code> código, <code>»A2</code> nome, <code>»A3</code> apelido do cliente; <code>»B1</code> código, <code>»B2</code> documento, <code>»B3</code> histórico do título.</p>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Webhook (situação das mensagens)</h3></div>
                <div class="card-body">
                    <label for="xk_webhook">Endereço para cadastrar no MaestriaTech Chat (Ajustes &gt; Integrações &gt; Webhooks)</label>
                    <div class="input-group">
                        <input type="text" class="form-control" id="xk_webhook" readonly>
                        <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btn_copiar_webhook"><i class="far fa-copy mr-1"></i> Copiar</button></div>
                    </div>
                    <p class="ajuda mb-0">Marque os eventos <b>MESSAGE_UPDATED</b> e <b>MESSAGE_SENT</b> (situação: enviada, entregue, lida, falhou) e <b>MESSAGE_RECEIVED</b> (respostas, ex.: confirmação de faturamento pelo aplicativo). É o mesmo endereço de Empresas &gt; Parâmetros da empresa &gt; Aplicativo.</p>
                </div>
            </div>

            <div class="card" id="card_cobranca">
                <div class="card-header d-flex flex-wrap justify-content-between align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Cobrança automática</h3>
                    <span id="xk_cobranca_estado" class="ml-auto"></span>
                </div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-6 col-12 form-group">
                            <label class="d-block" for="xk_cobranca_ligada">Cobrança automática pelo Maestria ERP</label>
                            <div class="d-flex align-items-start" style="gap:.75rem">
                                <div class="custom-control custom-switch mt-1">
                                    <input type="checkbox" class="custom-control-input" id="xk_cobranca_ligada" <?= $bloqueio_cobranca ?>>
                                    <label class="custom-control-label" for="xk_cobranca_ligada"><span class="sr-only">Cobrança automática pelo Maestria ERP</span></label>
                                </div>
                                <p class="ajuda mb-0">Ligada, as regras de WhatsApp desta empresa passam a ser enviadas pelo Maestria ERP e o SAX desktop deixa de enviá-las (elas aparecem inativas lá). Regras de e-mail e de cartório continuam no SAX desktop.</p>
                            </div>
                        </div>
                        <div class="col-lg-2 col-6 form-group">
                            <label for="xk_hora_inicio">Das</label>
                            <input type="time" class="form-control" id="xk_hora_inicio" <?= $bloqueio_cobranca ?>>
                        </div>
                        <div class="col-lg-2 col-6 form-group">
                            <label for="xk_hora_fim">Até</label>
                            <input type="time" class="form-control" id="xk_hora_fim" <?= $bloqueio_cobranca ?>>
                        </div>
                        <div class="col-lg-2 col-12 form-group d-flex align-items-end">
                            <button type="button" class="btn btn-outline-primary btn-block" id="btn_cobranca_gravar" <?= $bloqueio_cobranca ?>><i class="fas fa-save mr-1"></i> Gravar</button>
                        </div>
                    </div>
                    <div class="small text-muted mb-2" id="xk_cobranca_ultima"></div>
                    <div class="d-flex flex-wrap align-items-center mb-2" style="gap:.5rem">
                        <h6 class="mb-0 font-weight-bold">Regras</h6>
                        <button type="button" class="btn btn-sm btn-outline-secondary ml-auto" id="btn_cobranca_executar" <?= $bloqueio_cobranca ?>><i class="fas fa-play mr-1"></i> Executar agora</button>
                        <button type="button" class="btn btn-sm btn-primary" id="btn_regra_nova" <?= $bloqueio_cobranca ?>><i class="fas fa-plus mr-1"></i> Nova regra</button>
                    </div>
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao mb-0">
                            <thead><tr><th>Quando</th><th>Modelo de carta</th><th>Opções</th><th>Situação</th><th style="width:90px"></th></tr></thead>
                            <tbody id="xk_regras"><tr><td colspan="5" class="text-muted">Carregando...</td></tr></tbody>
                        </table>
                    </div>
                    <p class="ajuda mb-0 mt-2">Roda uma vez por dia, dentro do horário. Um título não é cobrado duas vezes no mesmo dia pela mesma regra (nem se o SAX desktop também enviar). Clientes com "Não receber mensagens por WhatsApp" ficam de fora.</p>
                </div>
            </div>

            <div class="secoes-recolhiveis mt-3">
                <?= $this->include('includes/historico_alteracoes') ?>
            </div>

            <div class="barra-acoes">
                <a href="<?= base_url('param/integracoes/loja') ?>" class="btn btn-outline-secondary" id="btn_voltar"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                <button type="button" class="btn btn-outline-primary" id="btn_xk_testar" <?= $bloqueio_alterar ?>><i class="fas fa-plug mr-1"></i> Testar conexão</button>
                <button type="button" class="btn btn-primary" id="btn_xk_salvar" <?= $bloqueio_alterar ?>><i class="fas fa-save mr-1"></i> Salvar</button>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
