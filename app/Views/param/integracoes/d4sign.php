<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * Integrações > D4Sign (assinatura eletrônica de contratos, orçamentos e pedidos de venda): parâmetros por empresa
 * (tabela integracao_assinaturaeletronicad4sign do SAX desktop, a mesma de uCadParametroD4Sign), cofre e pasta padrão
 * lidos da D4Sign e "Testar conexão". Permissões: 1014 (.01 consultar, .03 alterar, .06 testar) ou 315.
 */
?>
<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>D4Sign</h1>
                <small class="text-muted">Envia contratos, orçamentos e pedidos de venda para assinatura eletrônica pela D4Sign e acompanha as assinaturas.</small>
            </div>
            <div class="tela-acoes align-items-center">
                <?= botao_ajuda('saxweb-integracao-d4sign', 'a integração com a D4Sign') ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <input type="hidden" id="empresa_inicial" value="<?= esc((string) ($empresa ?? '')) ?>">

        <div id="d4sign_sem_empresa" class="card d-none">
            <div class="card-body text-center py-5">
                <i class="fas fa-store fa-2x mb-3 text-muted" style="opacity:.5"></i>
                <h5 class="font-weight-bold" id="sem_empresa_titulo">A D4Sign não está ativada</h5>
                <p class="text-muted mb-3" id="sem_empresa_texto">Ative a D4Sign na Loja de integrações para configurá-la aqui.</p>
                <a href="<?= base_url('param/integracoes/loja') ?>" class="btn btn-primary" id="sem_empresa_loja"><i class="fas fa-store mr-1"></i> Abrir a loja de integrações</a>
            </div>
        </div>

        <form id="form_d4sign" class="d-none" novalidate onsubmit="return false">
            <div class="alert alert-warning d-none" id="d4sign_servidor" role="status"></div>

            <!-- Empresa e situação -->
            <div class="card">
                <div class="card-header d-flex flex-wrap justify-content-between align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Empresa e situação</h3>
                    <span id="d4sign_estado" class="ml-auto"></span>
                </div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-4 col-12 form-group">
                            <label for="empresa_d4sign">Empresa</label>
                            <select id="empresa_d4sign" class="form-control"></select>
                            <p class="ajuda mb-0">Empresas liberadas para você com a D4Sign ativada na <a href="<?= base_url('param/integracoes/loja') ?>" id="link_loja">Loja de integrações</a>.</p>
                        </div>
                        <div class="col-lg-4 col-sm-6 col-12 form-group">
                            <label class="d-block" for="d4sign_ativo">Integração ligada</label>
                            <div class="d-flex align-items-start" style="gap:.75rem">
                                <div class="custom-control custom-switch custom-switch-lg mt-1">
                                    <input type="checkbox" class="custom-control-input campo-d4sign" id="d4sign_ativo">
                                    <label class="custom-control-label" for="d4sign_ativo"><span class="sr-only">Integração ligada</span></label>
                                </div>
                                <p class="ajuda mb-0">Ligada, os contratos, orçamentos e pedidos desta empresa ganham a opção <b>Assinatura eletrônica</b> no menu Mais ações.</p>
                            </div>
                        </div>
                        <div class="col-lg-4 col-sm-6 col-12 form-group">
                            <label class="d-block" for="d4sign_salva_contrato">Guardar cópia do documento enviado</label>
                            <div class="d-flex align-items-start" style="gap:.75rem">
                                <div class="custom-control custom-switch mt-1">
                                    <input type="checkbox" class="custom-control-input campo-d4sign" id="d4sign_salva_contrato">
                                    <label class="custom-control-label" for="d4sign_salva_contrato"><span class="sr-only">Guardar cópia</span></label>
                                </div>
                                <p class="ajuda mb-0">Guarda no Maestria ERP o PDF enviado para assinatura, além do que fica na D4Sign.</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Acesso -->
            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Acesso à D4Sign</h3></div>
                <div class="card-body">
                    <p class="ajuda mt-0">O token e a chave (cryptKey) ficam na conta da D4Sign, em Configurações &gt; API. Por segurança eles nunca são mostrados: em branco, mantêm os atuais.</p>
                    <div class="row">
                        <div class="col-lg-3 col-sm-6 col-12 form-group">
                            <label for="d4sign_ambiente" class="obrigatorio">Ambiente</label>
                            <select id="d4sign_ambiente" class="form-control campo-d4sign">
                                <option value="producao">Produção</option>
                                <option value="sandbox">Testes (sandbox)</option>
                                <option value="outro">Outro endereço</option>
                            </select>
                        </div>
                        <div class="col-lg-3 col-sm-6 col-12 form-group d-none" id="grupo_d4sign_url">
                            <label for="d4sign_url" class="obrigatorio">Endereço</label>
                            <input type="url" class="form-control campo-d4sign" id="d4sign_url" maxlength="500" placeholder="https://">
                        </div>
                        <div class="col-lg-3 col-sm-6 col-12 form-group">
                            <label for="d4sign_token">Token</label>
                            <input type="password" class="form-control campo-d4sign" id="d4sign_token" maxlength="500" autocomplete="new-password">
                        </div>
                        <div class="col-lg-3 col-sm-6 col-12 form-group">
                            <label for="d4sign_chave">Chave (cryptKey)</label>
                            <input type="password" class="form-control campo-d4sign" id="d4sign_chave" maxlength="500" autocomplete="new-password">
                        </div>
                    </div>
                    <div class="alert small py-2 mb-0 d-none" id="d4sign_resultado_teste" role="status" aria-live="polite"></div>
                </div>
            </div>

            <!-- Cofre e pasta -->
            <div class="card" id="card_d4sign_cofre">
                <div class="card-header"><h3 class="card-title mb-0">Cofre e pasta padrão</h3></div>
                <div class="card-body">
                    <p class="ajuda mt-0">Onde os documentos ficam guardados na D4Sign. Ao enviar, quem envia pode escolher outro cofre ou pasta. Sem cofre padrão, vai para o primeiro cofre da conta. Clique em <b>Testar conexão</b> para carregar a lista.</p>
                    <div class="row">
                        <div class="col-lg-4 col-sm-6 col-12 form-group">
                            <label for="d4sign_cofre">Cofre</label>
                            <select id="d4sign_cofre" class="form-control campo-d4sign"><option value="">Primeiro cofre da conta</option></select>
                        </div>
                        <div class="col-lg-4 col-sm-6 col-12 form-group">
                            <label for="d4sign_pasta">Pasta</label>
                            <select id="d4sign_pasta" class="form-control campo-d4sign"><option value="">Raiz do cofre</option></select>
                        </div>
                    </div>
                </div>
            </div>
            <div class="alert alert-info d-none" id="d4sign_sem_coluna_cofre" role="status">
                <i class="fas fa-info-circle mr-1"></i> O cofre e a pasta padrão precisam da atualização do banco de dados do Maestria ERP. Até lá, os documentos vão para o primeiro cofre da conta.
            </div>

            <!-- Status -->
            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Status do orçamento ou pedido</h3></div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-4 col-12 form-group">
                            <label class="d-block" for="d4sign_altera_status">Alterar o status</label>
                            <div class="d-flex align-items-start" style="gap:.75rem">
                                <div class="custom-control custom-switch mt-1">
                                    <input type="checkbox" class="custom-control-input campo-d4sign" id="d4sign_altera_status">
                                    <label class="custom-control-label" for="d4sign_altera_status"><span class="sr-only">Alterar o status</span></label>
                                </div>
                                <p class="ajuda mb-0">Muda o status do contrato, orçamento ou pedido ao solicitar a assinatura e quando todos assinarem (fica no histórico de status).</p>
                            </div>
                        </div>
                        <div class="col-lg-4 col-sm-6 col-12 form-group">
                            <label for="d4sign_status_solicitacao">Status ao solicitar a assinatura</label>
                            <select id="d4sign_status_solicitacao" class="form-control campo-d4sign"><option value="">Não alterar</option></select>
                        </div>
                        <div class="col-lg-4 col-sm-6 col-12 form-group" id="grupo_d4sign_concluida">
                            <label for="d4sign_status_concluida">Status ao concluir a assinatura</label>
                            <select id="d4sign_status_concluida" class="form-control campo-d4sign"><option value="">Não alterar</option></select>
                            <p class="ajuda mb-0">Só no Maestria ERP (o SAX desktop não acompanha a conclusão).</p>
                        </div>
                    </div>
                </div>
            </div>

            <div class="secoes-recolhiveis mt-3">
                <?= $this->include('includes/historico_alteracoes') ?>
            </div>

            <div class="barra-acoes">
                <a href="<?= base_url('param/integracoes/loja') ?>" class="btn btn-outline-secondary" id="btn_voltar"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                <button type="button" class="btn btn-outline-primary" id="btn_d4sign_testar" <?= $bloqueio_testar ?>><i class="fas fa-plug mr-1"></i> Testar conexão</button>
                <button type="button" class="btn btn-primary" id="btn_d4sign_salvar" <?= $bloqueio_alterar ?>><i class="fas fa-save mr-1"></i> Salvar</button>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
