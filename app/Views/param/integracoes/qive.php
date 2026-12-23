<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * Integrações > Qive (captura de notas fiscais): configuração por empresa (tabela integracao_qive do SAX desktop,
 * antes no menu "Integrações > Qive" da tela Empresas). Só as empresas liberadas ao usuário que têm a Qive ativada na Loja
 * de integrações (ou ligada no desktop). Permissões: 1014 (.01 consultar, .03 alterar, .06 testar) ou, na transição, 315.
 */
?>
<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>Qive</h1>
                <small class="text-muted">Captura das notas fiscais, notas de serviço e conhecimentos de transporte emitidos contra a empresa (antiga Arquivei).</small>
            </div>
            <div class="tela-acoes align-items-center">
                <?= botao_ajuda('saxweb-integracao-qive', 'a integração com a Qive') ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <input type="hidden" id="empresa_inicial" value="<?= esc((string) ($empresa ?? '')) ?>">

        <div id="qive_sem_empresa" class="card d-none">
            <div class="card-body text-center py-5">
                <i class="fas fa-store fa-2x mb-3 text-muted" style="opacity:.5"></i>
                <h5 class="font-weight-bold" id="sem_empresa_titulo">A Qive não está ativada</h5>
                <p class="text-muted mb-3" id="sem_empresa_texto">Ative a Qive na Loja de integrações para configurá-la aqui.</p>
                <a href="<?= base_url('param/integracoes/loja') ?>" class="btn btn-primary" id="sem_empresa_loja"><i class="fas fa-store mr-1"></i> Abrir a loja de integrações</a>
            </div>
        </div>

        <form id="form_qive" class="d-none" novalidate onsubmit="return false">
            <!-- Empresa e situação -->
            <div class="card">
                <div class="card-header d-flex flex-wrap justify-content-between align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Empresa e situação</h3>
                    <span id="qive_estado" class="ml-auto"></span>
                </div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-6 col-12 form-group">
                            <label for="empresa_qive">Empresa</label>
                            <select id="empresa_qive" class="form-control"></select>
                            <p class="ajuda mb-0">Cada empresa tem o seu acesso na Qive. Só aparecem as empresas liberadas para você que têm a Qive ativada na <a href="<?= base_url('param/integracoes/loja') ?>" id="link_loja">Loja de integrações</a>.</p>
                        </div>
                        <div class="col-lg-6 col-12 form-group">
                            <label class="d-block" for="qive_ativo">Integração ligada</label>
                            <div class="d-flex align-items-start" style="gap:.75rem">
                                <div class="custom-control custom-switch custom-switch-lg mt-1">
                                    <input type="checkbox" class="custom-control-input campo-qive" id="qive_ativo">
                                    <label class="custom-control-label" for="qive_ativo"><span class="sr-only">Integração ligada</span></label>
                                </div>
                                <p class="ajuda mb-0">Ligada, a empresa aparece nas telas Notas Fiscais Qive, Notas Fiscais de Serviço Qive e Conhecimentos de Transporte Qive (Vendas) e na nota de entrada do SAX desktop. Desligada, o acesso gravado é mantido.</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Acesso da API -->
            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Acesso da API</h3></div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-4 col-12 form-group">
                            <label for="qive_homologacao">Ambiente</label>
                            <select id="qive_homologacao" class="form-control campo-qive" data-segmentos>
                                <option value="N">Produção</option>
                                <option value="S">Homologação</option>
                            </select>
                            <p class="ajuda mb-0">Em homologação, as consultas trazem só documentos de teste da Qive.</p>
                        </div>
                        <div class="col-lg-4 col-sm-6 col-12 form-group">
                            <label for="qive_api_id">API ID</label>
                            <input type="password" class="form-control campo-qive" id="qive_api_id" maxlength="255" autocomplete="new-password">
                            <p class="ajuda mb-0" id="qive_api_id_ajuda"></p>
                        </div>
                        <div class="col-lg-4 col-sm-6 col-12 form-group">
                            <label for="qive_api_key">API KEY</label>
                            <input type="password" class="form-control campo-qive" id="qive_api_key" maxlength="255" autocomplete="new-password">
                            <p class="ajuda mb-0" id="qive_api_key_ajuda"></p>
                        </div>
                    </div>
                    <div class="alert small py-2 mb-0 d-none" id="qive_resultado_teste" role="status" aria-live="polite"></div>
                </div>
            </div>

            <div class="secoes-recolhiveis mt-3">
                <?= $this->include('includes/historico_alteracoes') ?>
            </div>

            <div class="barra-acoes">
                <a href="<?= base_url('param/integracoes/loja') ?>" class="btn btn-outline-secondary" id="btn_voltar"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                <button type="button" class="btn btn-outline-primary" id="btn_qive_testar" <?= $bloqueio_testar ?>><i class="fas fa-plug mr-1"></i> Testar conexão</button>
                <button type="button" class="btn btn-primary" id="btn_qive_salvar" <?= $bloqueio_alterar ?>><i class="fas fa-save mr-1"></i> Salvar</button>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
