<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * Integrações > BB Pay (link de pagamento do Banco do Brasil): configuração por empresa (tabela integracao_bbpay do Maestria ERP
 * desktop, antes no menu "Recebimentos > BBpay" da tela Empresas). Permissões: 1014 (.01 consultar, .03 alterar,
 * .06 testar) ou, na transição, 315.
 */
$credencial = function (string $campo, string $rotulo) {
    return '<div class="col-lg-4 col-sm-6 col-12 form-group"><label for="bp_' . $campo . '">' . $rotulo . '</label>'
        . '<input type="password" class="form-control campo-bp" id="bp_' . $campo . '" maxlength="2000" autocomplete="new-password">'
        . '<p class="ajuda mb-0" id="bp_' . $campo . '_ajuda"></p></div>';
};
?>
<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>BB Pay</h1>
                <small class="text-muted">Link de pagamento do Banco do Brasil com PIX e boleto para títulos a receber.</small>
            </div>
            <div class="tela-acoes align-items-center">
                <?= botao_ajuda('saxweb-integracao-bb-pay', 'a integração com o BB Pay') ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <input type="hidden" id="empresa_inicial" value="<?= esc((string) ($empresa ?? '')) ?>">

        <div id="bp_sem_empresa" class="card d-none">
            <div class="card-body text-center py-5">
                <i class="fas fa-store fa-2x mb-3 text-muted" style="opacity:.5"></i>
                <h5 class="font-weight-bold" id="sem_empresa_titulo">O BB Pay não está ativado</h5>
                <p class="text-muted mb-3" id="sem_empresa_texto"></p>
                <a href="<?= base_url('param/integracoes/loja') ?>" class="btn btn-primary" id="sem_empresa_loja"><i class="fas fa-store mr-1"></i> Abrir a loja de integrações</a>
            </div>
        </div>

        <form id="form_bp" class="d-none" novalidate onsubmit="return false">
            <div class="card">
                <div class="card-header d-flex flex-wrap justify-content-between align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Empresa e situação</h3>
                    <span id="bp_estado" class="ml-auto"></span>
                </div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-6 col-12 form-group">
                            <label for="bp_empresa">Empresa</label>
                            <select id="bp_empresa" class="form-control"></select>
                            <p class="ajuda mb-0">Cada empresa tem a própria configuração. Só aparecem as empresas liberadas para você que têm o BB Pay ativado na <a href="<?= base_url('param/integracoes/loja') ?>" id="link_loja">Loja de integrações</a>.</p>
                        </div>
                        <div class="col-lg-6 col-12 form-group">
                            <label class="d-block" for="bp_ativo">Integração ligada</label>
                            <div class="d-flex align-items-start" style="gap:.75rem">
                                <div class="custom-control custom-switch custom-switch-lg mt-1">
                                    <input type="checkbox" class="custom-control-input campo-bp" id="bp_ativo">
                                    <label class="custom-control-label" for="bp_ativo"><span class="sr-only">Integração ligada</span></label>
                                </div>
                                <p class="ajuda mb-0">Ligada, Recebimentos mostra "Link de pagamento" em Mais ações, e o Tipo de Pag./Receb. mostra o cartão "BB Pay". Desligada, os dados gravados são mantidos.</p>
                            </div>
                        </div>
                    </div>
                    <div class="alert alert-warning small py-2 mb-0 d-none" id="bp_sem_tipo"><i class="fas fa-exclamation-triangle mr-1"></i>Nenhum tipo de recebimento desta empresa está marcado para o BB Pay. Marque em <a href="<?= base_url('financial/receipt_type') ?>">Financeiro &gt; Tipo de Pag./Receb.</a>, no cartão "BB Pay".</div>
                    <p class="ajuda mb-0 d-none" id="bp_tipos"></p>
                    <div class="alert alert-warning small py-2 mt-2 mb-0 d-none" id="bp_aviso"></div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Conexão</h3></div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-6 col-12 form-group">
                            <label for="bp_url_token">URL do token</label>
                            <input type="url" class="form-control campo-bp" id="bp_url_token" maxlength="500" autocomplete="off" placeholder="https://">
                            <p class="ajuda mb-0">Endereço de autenticação informado pelo Banco do Brasil.</p>
                        </div>
                        <div class="col-lg-6 col-12 form-group">
                            <label for="bp_url">URL da API</label>
                            <input type="url" class="form-control campo-bp" id="bp_url" maxlength="500" autocomplete="off" placeholder="https://">
                            <p class="ajuda mb-0">Endereço do serviço do BB Pay (checkout) informado pelo banco.</p>
                        </div>
                        <?= $credencial('app_key', 'App Key') ?>
                        <?= $credencial('client_id', 'Client ID') ?>
                        <?= $credencial('client_secret', 'Client Secret') ?>
                    </div>
                    <fieldset class="form-group mb-0">
                        <legend class="h6 font-weight-bold mb-1">Escopos</legend>
                        <p class="ajuda mt-0">Permissões da sua aplicação no portal do banco. Marque só as que foram liberadas para ela: um escopo não liberado faz o banco recusar a conexão.</p>
                        <div class="row" id="bp_escopos"></div>
                    </fieldset>
                    <div class="alert small py-2 mt-3 mb-0 d-none" id="bp_resultado" role="status" aria-live="polite"></div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Certificado</h3></div>
                <div class="card-body">
                    <p class="mb-2" id="bp_certificado"></p>
                    <div class="row">
                        <div class="col-md-6 col-12 form-group">
                            <label for="bp_crt">Certificado (.crt)</label>
                            <input type="file" id="bp_crt" class="form-control-file campo-bp" accept=".crt,.pem,.cer" <?= $bloqueio_alterar ?>>
                        </div>
                        <div class="col-md-6 col-12 form-group">
                            <label for="bp_key">Chave (.key)</label>
                            <input type="file" id="bp_key" class="form-control-file campo-bp" accept=".key,.pem" <?= $bloqueio_alterar ?>>
                        </div>
                    </div>
                    <p class="ajuda mb-0">Envie os dois arquivos juntos, os mesmos cadastrados no portal do Banco do Brasil. São guardados criptografados e nunca voltam para a tela. O SAX desktop continua usando os arquivos do computador.</p>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Envio pelo WhatsApp</h3></div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-6 col-12 form-group mb-0">
                            <label for="bp_carta">Carta de cobrança</label>
                            <select id="bp_carta" class="form-control campo-bp"></select>
                            <p class="ajuda mb-0" id="bp_carta_ajuda"></p>
                        </div>
                    </div>
                </div>
            </div>

            <div class="secoes-recolhiveis mt-3">
                <?= $this->include('includes/historico_alteracoes') ?>
            </div>

            <div class="barra-acoes">
                <a href="<?= base_url('param/integracoes/loja') ?>" class="btn btn-outline-secondary" id="btn_voltar"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                <button type="button" class="btn btn-outline-primary" id="btn_bp_testar" <?= $bloqueio_testar ?>><i class="fas fa-plug mr-1"></i> Testar conexão</button>
                <button type="button" class="btn btn-primary" id="btn_bp_salvar" <?= $bloqueio_alterar ?>><i class="fas fa-save mr-1"></i> Salvar</button>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
