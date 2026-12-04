<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * Integrações > Conciliadora (cartões): configuração por empresa (tabela integracao_conciliadora do SAX desktop).
 * Só as empresas liberadas ao usuário que têm a Conciliadora ativada na Loja de integrações (ou ligada no desktop).
 * Permissões: 1014 (.01 consultar, .03 alterar, .06 testar) ou, na transição, 315 (.01 / .03).
 */
?>
<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>Conciliadora (cartões)</h1>
                <small class="text-muted">Liga a empresa à Conciliadora para conferir e conciliar os recebimentos de cartão e Pix.</small>
            </div>
            <div class="tela-acoes align-items-center">
                <?= botao_ajuda('saxweb-integracao-conciliadora', 'a integração com a Conciliadora') ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <input type="hidden" id="empresa_inicial" value="<?= esc((string) ($empresa ?? '')) ?>">

        <div id="conciliadora_sem_empresa" class="card d-none">
            <div class="card-body text-center py-5">
                <i class="fas fa-store fa-2x mb-3 text-muted" style="opacity:.5"></i>
                <h5 class="font-weight-bold" id="sem_empresa_titulo">A Conciliadora não está ativada</h5>
                <p class="text-muted mb-3" id="sem_empresa_texto">Ative a Conciliadora na Loja de integrações para configurá-la aqui.</p>
                <a href="<?= base_url('param/integracoes/loja') ?>" class="btn btn-primary" id="sem_empresa_loja"><i class="fas fa-store mr-1"></i> Abrir a loja de integrações</a>
            </div>
        </div>

        <form id="form_conciliadora" class="d-none" novalidate onsubmit="return false">
            <!-- Empresa e situação -->
            <div class="card" id="card_conciliadora">
                <div class="card-header d-flex flex-wrap justify-content-between align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Empresa e situação</h3>
                    <span id="conciliadora_estado" class="ml-auto"></span>
                </div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-6 col-12 form-group">
                            <label for="empresa_conciliadora">Empresa</label>
                            <select id="empresa_conciliadora" class="form-control"></select>
                            <p class="ajuda mb-0">Só aparecem as empresas liberadas para você que têm a Conciliadora ativada na <a href="<?= base_url('param/integracoes/loja') ?>" id="link_loja">Loja de integrações</a>.</p>
                        </div>
                        <div class="col-lg-6 col-12 form-group">
                            <label class="d-block" for="conciliadora_ativo">Integração ligada</label>
                            <div class="d-flex align-items-start" style="gap:.75rem">
                                <div class="custom-control custom-switch custom-switch-lg mt-1">
                                    <input type="checkbox" class="custom-control-input campo-conciliadora" id="conciliadora_ativo">
                                    <label class="custom-control-label" for="conciliadora_ativo"><span class="sr-only">Integração ligada</span></label>
                                </div>
                                <p class="ajuda mb-0">Ligada, a empresa entra na conciliação de cartões. Desligada, fica de fora (os dados gravados são mantidos). Para tirá-la do menu Integrações, desligue aqui e depois desative na loja.</p>
                            </div>
                        </div>
                    </div>
                    <p class="text-muted small mb-1" id="conciliadora_ultima"></p>
                    <p class="text-muted small mb-0 d-none" id="conciliadora_automatica"></p>
                </div>
            </div>

            <!-- Conexão -->
            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Conexão</h3></div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-6 col-12 form-group">
                            <label class="obrigatorio" for="conciliadora_url">URL da API</label>
                            <input type="url" class="form-control campo-conciliadora" id="conciliadora_url" maxlength="255" autocomplete="off">
                            <p class="ajuda mb-0">Padrão: <span id="conciliadora_url_padrao">https://api.conciliadora.com.br/api</span></p>
                        </div>
                        <div class="col-lg-3 col-sm-6 col-12 form-group">
                            <label for="conciliadora_token">Token</label>
                            <input type="password" class="form-control campo-conciliadora" id="conciliadora_token" maxlength="255" autocomplete="new-password">
                            <p class="ajuda mb-0" id="conciliadora_token_ajuda"></p>
                        </div>
                        <div class="col-lg-3 col-sm-6 col-12 form-group">
                            <label for="conciliadora_senha">Senha do envio de vendas</label>
                            <input type="password" class="form-control campo-conciliadora" id="conciliadora_senha" maxlength="255" autocomplete="new-password">
                            <p class="ajuda mb-0" id="conciliadora_senha_ajuda"></p>
                        </div>
                    </div>
                    <div class="alert small py-2 mb-0 d-none" id="conciliadora_resultado_teste" role="status" aria-live="polite"></div>
                </div>
            </div>

            <!-- Identificação -->
            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Identificação na Conciliadora</h3></div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-3 col-sm-6 col-12 form-group">
                            <label for="conciliadora_id_empresa">ID da empresa (RefoId)</label>
                            <input type="text" class="form-control campo-conciliadora" id="conciliadora_id_empresa" inputmode="numeric" maxlength="20" autocomplete="off">
                            <p class="ajuda mb-0">Obrigatório para ligar. Só números.</p>
                        </div>
                        <div class="col-lg-5 col-sm-6 col-12 form-group">
                            <label for="conciliadora_estabelecimento">Estabelecimento <small class="text-muted">(opcional)</small></label>
                            <input type="text" class="form-control campo-conciliadora" id="conciliadora_estabelecimento" maxlength="255" autocomplete="off">
                            <p class="ajuda mb-0">Como aparece na Conciliadora. Vazio, consulta todos os estabelecimentos do ID.</p>
                        </div>
                        <div class="col-lg-4 col-sm-6 col-12 form-group">
                            <label for="conciliadora_valor_margem">Margem de diferença aceita (R$)</label>
                            <input type="text" class="form-control campo-conciliadora" id="conciliadora_valor_margem" inputmode="decimal" maxlength="15" autocomplete="off">
                            <p class="ajuda mb-0">Diferença de valor até a qual o lançamento do Maestria ERP é considerado igual ao da Conciliadora.</p>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Prontidão -->
            <div class="card" id="conciliadora_prontidao">
                <div class="card-header"><h3 class="card-title mb-0" id="conciliadora_prontidao_titulo">O que falta configurar</h3></div>
                <div class="card-body">
                    <ul class="small mb-0 pl-3" id="conciliadora_pendencias"><li class="text-muted">Carregando...</li></ul>
                </div>
            </div>

            <div class="secoes-recolhiveis mt-3">
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#conciliadora_secao_pix" role="button" aria-expanded="false" aria-controls="conciliadora_secao_pix">
                            <span>PIX (opcional) <small class="d-none d-md-inline">· quando os recebimentos Pix ficam em outro cadastro na Conciliadora</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="conciliadora_secao_pix" class="collapse">
                        <div class="card-body">
                            <p class="ajuda mt-0">Preencha os dois juntos.</p>
                            <div class="row">
                                <div class="col-lg-3 col-sm-6 col-12 form-group">
                                    <label for="conciliadora_id_empresa_pix">ID da empresa PIX</label>
                                    <input type="text" class="form-control campo-conciliadora" id="conciliadora_id_empresa_pix" inputmode="numeric" maxlength="20" autocomplete="off">
                                </div>
                                <div class="col-lg-5 col-sm-6 col-12 form-group">
                                    <label for="conciliadora_estabelecimento_pix">Estabelecimento PIX</label>
                                    <input type="text" class="form-control campo-conciliadora" id="conciliadora_estabelecimento_pix" maxlength="255" autocomplete="off">
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                <?= $this->include('includes/historico_alteracoes') ?>
            </div>

            <div class="barra-acoes">
                <a href="<?= base_url('param/integracoes/loja') ?>" class="btn btn-outline-secondary" id="btn_voltar"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                <button type="button" class="btn btn-outline-primary" id="btn_conciliadora_testar" <?= $bloqueio_testar ?>><i class="fas fa-plug mr-1"></i> Testar conexão</button>
                <button type="button" class="btn btn-primary" id="btn_conciliadora_salvar" <?= $bloqueio_alterar ?>><i class="fas fa-save mr-1"></i> Salvar</button>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
