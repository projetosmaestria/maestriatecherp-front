<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * Integrações > ProJuris (sistema jurídico): acesso por empresa (tabela integracao_projuris do SAX desktop), situação das
 * sincronizações, "Sincronizar agora", títulos que não puderam ser importados e diferenças da conferência Maestria ERP × ProJuris.
 * Permissões: 1014 (.01 consultar, .03 alterar, .06 testar) ou 315; 433.106 (clientes), 433.107 (contas a receber),
 * 433.108/433.112 (fila, na tela Pendências de integração).
 */
?>
<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>ProJuris</h1>
                <small class="text-muted">Traz do ProJuris os clientes, as unidades e os títulos a receber e devolve a ele as baixas e os estornos feitos no Maestria ERP.</small>
            </div>
            <div class="tela-acoes align-items-center">
                <?= botao_ajuda('saxweb-integracao-projuris', 'a integração com o ProJuris') ?>
                <a href="<?= base_url('param/integracoes/pendencias?api=PROJURIS') ?>" class="btn btn-outline-secondary" <?= $bloqueio_fila ?>><i class="fas fa-stream mr-1"></i> Pendências de integração</a>
                <div class="btn-group">
                    <button type="button" class="btn btn-primary dropdown-toggle" data-toggle="dropdown" aria-expanded="false" id="btn_sincronizar_menu">
                        <i class="fas fa-sync-alt mr-1"></i> Sincronizar agora
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <a class="dropdown-item btn-sincronizar" href="#" data-tipos="UNIDADES,CLIENTES,TITULOS,CONFERENCIA" <?= $bloqueio_titulos ?>><i class="fas fa-sync-alt mr-2"></i>Tudo (desde a última vez)</a>
                        <a class="dropdown-item btn-sincronizar" href="#" data-tipos="CLIENTES" <?= $bloqueio_clientes ?>><i class="fas fa-users mr-2"></i>Clientes</a>
                        <a class="dropdown-item btn-sincronizar" href="#" data-tipos="UNIDADES" <?= $bloqueio_titulos ?>><i class="fas fa-sitemap mr-2"></i>Unidades (centros de custo, projetos e atividades)</a>
                        <a class="dropdown-item btn-sincronizar" href="#" data-tipos="TITULOS" <?= $bloqueio_titulos ?>><i class="fas fa-file-invoice-dollar mr-2"></i>Títulos a receber novos</a>
                        <a class="dropdown-item btn-sincronizar" href="#" data-tipos="TITULOS" data-periodo="1" <?= $bloqueio_titulos ?>><i class="fas fa-calendar-alt mr-2"></i>Títulos a receber de um período...</a>
                        <a class="dropdown-item btn-sincronizar" href="#" data-tipos="CONFERENCIA" <?= $bloqueio_titulos ?>><i class="fas fa-balance-scale mr-2"></i>Conferir títulos em aberto</a>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <input type="hidden" id="empresa_inicial" value="<?= esc((string) ($empresa ?? '')) ?>">

        <div id="projuris_sem_empresa" class="card d-none">
            <div class="card-body text-center py-5">
                <i class="fas fa-store fa-2x mb-3 text-muted" style="opacity:.5"></i>
                <h5 class="font-weight-bold" id="sem_empresa_titulo">O ProJuris não está ativado</h5>
                <p class="text-muted mb-3" id="sem_empresa_texto">Ative o ProJuris na Loja de integrações para configurá-lo aqui.</p>
                <a href="<?= base_url('param/integracoes/loja') ?>" class="btn btn-primary" id="sem_empresa_loja"><i class="fas fa-store mr-1"></i> Abrir a loja de integrações</a>
            </div>
        </div>

        <form id="form_projuris" class="d-none" novalidate onsubmit="return false">
            <div class="alert alert-warning d-none" id="projuris_ambiente" role="status"></div>

            <!-- Empresa e situação -->
            <div class="card">
                <div class="card-header d-flex flex-wrap justify-content-between align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Empresa e situação</h3>
                    <span id="projuris_estado" class="ml-auto"></span>
                </div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-4 col-12 form-group">
                            <label for="empresa_projuris">Empresa</label>
                            <select id="empresa_projuris" class="form-control"></select>
                            <p class="ajuda mb-0">Empresas liberadas para você com o ProJuris ativado na <a href="<?= base_url('param/integracoes/loja') ?>" id="link_loja">Loja de integrações</a>.</p>
                        </div>
                        <div class="col-lg-4 col-sm-6 col-12 form-group">
                            <label class="d-block" for="projuris_ativo">Integração ligada</label>
                            <div class="d-flex align-items-start" style="gap:.75rem">
                                <div class="custom-control custom-switch custom-switch-lg mt-1">
                                    <input type="checkbox" class="custom-control-input campo-projuris" id="projuris_ativo">
                                    <label class="custom-control-label" for="projuris_ativo"><span class="sr-only">Integração ligada</span></label>
                                </div>
                                <p class="ajuda mb-0">Ligada, as baixas e os estornos dos títulos que vieram do ProJuris são enviados a ele, e os títulos novos de lá entram no contas a receber.</p>
                            </div>
                        </div>
                        <div class="col-lg-4 col-sm-6 col-12 form-group">
                            <label class="d-block" for="projuris_automatica">Integração automática no SAX desktop</label>
                            <div class="d-flex align-items-start" style="gap:.75rem">
                                <div class="custom-control custom-switch mt-1">
                                    <input type="checkbox" class="custom-control-input campo-projuris" id="projuris_automatica">
                                    <label class="custom-control-label" for="projuris_automatica"><span class="sr-only">Integração automática</span></label>
                                </div>
                                <p class="ajuda mb-0">Usada só pelo SAX desktop. No Maestria ERP a sincronização roda sozinha a cada 10 minutos quando ligada no servidor.</p>
                            </div>
                        </div>
                    </div>
                    <div class="row text-center" id="projuris_contagens">
                        <div class="col-6 col-md-3 mb-2"><a class="d-block border rounded p-2" id="cont_fila" href="<?= base_url('param/integracoes/pendencias?api=PROJURIS') ?>"><div class="h4 mb-0" data-cont="pendencias">–</div><small class="text-muted">na fila para o ProJuris</small></a></div>
                        <div class="col-6 col-md-3 mb-2"><a class="d-block border rounded p-2" href="#secao_titulos_erro" data-abrir="secao_titulos_erro"><div class="h4 mb-0" data-cont="titulos_erro">–</div><small class="text-muted">títulos não importados</small></a></div>
                        <div class="col-6 col-md-3 mb-2"><a class="d-block border rounded p-2" href="#secao_diferencas" data-abrir="secao_diferencas"><div class="h4 mb-0" data-cont="diferencas">–</div><small class="text-muted">diferenças a conferir</small></a></div>
                        <div class="col-6 col-md-3 mb-2"><div class="border rounded p-2"><div class="h4 mb-0" data-cont="titulos_ligados">–</div><small class="text-muted">títulos ligados ao ProJuris</small></div></div>
                    </div>
                </div>
            </div>

            <!-- Acesso -->
            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Acesso ao ProJuris</h3></div>
                <div class="card-body">
                    <p class="ajuda mt-0">Fornecidos pelo ProJuris para a integração (API). Por segurança eles nunca são mostrados: em branco, mantêm os atuais.</p>
                    <div class="row">
                        <div class="col-lg-3 col-sm-6 col-12 form-group">
                            <label for="projuris_client_id">Client ID</label>
                            <input type="password" class="form-control campo-projuris" id="projuris_client_id" maxlength="500" autocomplete="new-password">
                        </div>
                        <div class="col-lg-3 col-sm-6 col-12 form-group">
                            <label for="projuris_client_secret">Client secret</label>
                            <input type="password" class="form-control campo-projuris" id="projuris_client_secret" maxlength="500" autocomplete="new-password">
                        </div>
                        <div class="col-lg-3 col-sm-6 col-12 form-group">
                            <label for="projuris_usuario">Usuário</label>
                            <input type="password" class="form-control campo-projuris" id="projuris_usuario" maxlength="500" autocomplete="new-password">
                        </div>
                        <div class="col-lg-3 col-sm-6 col-12 form-group">
                            <label for="projuris_senha">Senha</label>
                            <input type="password" class="form-control campo-projuris" id="projuris_senha" maxlength="500" autocomplete="new-password">
                        </div>
                    </div>
                    <div class="alert small py-2 mb-0 d-none" id="projuris_resultado_teste" role="status" aria-live="polite"></div>
                </div>
            </div>

            <!-- Sincronizações -->
            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Sincronizações</h3></div>
                <div class="card-body">
                    <div class="table-responsive">
                        <table class="table table-sm mb-0">
                            <thead><tr><th>O que</th><th>Última vez</th><th>Situação</th><th>Resultado</th></tr></thead>
                            <tbody id="projuris_rotinas"><tr><td colspan="4" class="text-muted">Carregando...</td></tr></tbody>
                        </table>
                    </div>
                    <p class="ajuda mb-0 mt-2">Baixas e estornos feitos no Maestria ERP entram na fila na hora e são enviados ao ProJuris logo depois, sem travar a tela. Títulos novos do ProJuris entram a cada 10 minutos; os que já vieram são conferidos aos poucos e as diferenças aparecem abaixo para você confirmar (nada é excluído do Maestria ERP).</p>
                </div>
            </div>

            <div class="secoes-recolhiveis mt-3">
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_titulos_erro" role="button" aria-expanded="false" aria-controls="secao_titulos_erro">
                            <span>Títulos do ProJuris não importados <small class="d-none d-md-inline">· com o motivo de cada um</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_titulos_erro" class="collapse">
                        <div class="card-body">
                            <div class="d-flex flex-wrap align-items-center mb-2" style="gap:.5rem">
                                <select id="erros_situacao" class="form-control form-control-sm" style="max-width:200px" aria-label="Situação">
                                    <option value="P" selected>Pendentes</option>
                                    <option value="R">Resolvidos</option>
                                </select>
                                <button type="button" class="btn btn-sm btn-outline-primary ml-auto" id="btn_reprocessar_titulos" <?= $bloqueio_titulos ?> disabled><i class="fas fa-redo mr-1"></i> Importar de novo</button>
                            </div>
                            <div class="table-responsive">
                                <table class="table table-sm grid-padrao mb-0">
                                    <thead><tr><th style="width:32px"><input type="checkbox" id="erros_todos" aria-label="Marcar todos"></th><th>Título no ProJuris</th><th>Valor</th><th>Vencimento</th><th>Motivo</th><th>Última tentativa</th></tr></thead>
                                    <tbody id="lista_titulos_erro"></tbody>
                                </table>
                            </div>
                            <p class="ajuda mb-0 mt-2">Corrija o cadastro indicado no motivo (ex.: código do ProJuris no tipo de recebimento, na conta movimento ou no colaborador) e clique em <b>Importar de novo</b>. A sincronização também tenta de novo sozinha.</p>
                        </div>
                    </div>
                </div>
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_diferencas" role="button" aria-expanded="false" aria-controls="secao_diferencas">
                            <span>Diferenças entre o Maestria ERP e o ProJuris <small class="d-none d-md-inline">· para conferir e confirmar</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_diferencas" class="collapse">
                        <div class="card-body">
                            <div class="d-flex flex-wrap align-items-center mb-2" style="gap:.5rem">
                                <select id="diferencas_situacao" class="form-control form-control-sm" style="max-width:200px" aria-label="Situação">
                                    <option value="P" selected>A conferir</option>
                                    <option value="C">Confirmadas</option>
                                    <option value="R">Resolvidas</option>
                                </select>
                                <button type="button" class="btn btn-sm btn-outline-primary ml-auto" id="btn_confirmar_diferencas" <?= $bloqueio_titulos ?> disabled><i class="fas fa-check mr-1"></i> Confirmar</button>
                            </div>
                            <div class="table-responsive">
                                <table class="table table-sm grid-padrao mb-0">
                                    <thead><tr><th style="width:32px"><input type="checkbox" id="diferencas_todos" aria-label="Marcar todos"></th><th>Título no Maestria ERP</th><th>Diferença</th><th>Detalhe</th><th>Desde</th></tr></thead>
                                    <tbody id="lista_diferencas"></tbody>
                                </table>
                            </div>
                            <p class="ajuda mb-0 mt-2">Confirmar só registra que você conferiu: nenhum título é alterado ou excluído. Ajuste o título no contas a receber quando for o caso (ex.: inativar ou excluir um título que foi cancelado no ProJuris).</p>
                        </div>
                    </div>
                </div>
                <?= $this->include('includes/historico_alteracoes') ?>
            </div>

            <div class="barra-acoes">
                <a href="<?= base_url('param/integracoes/loja') ?>" class="btn btn-outline-secondary" id="btn_voltar"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                <button type="button" class="btn btn-outline-primary" id="btn_projuris_testar" <?= $bloqueio_testar ?>><i class="fas fa-plug mr-1"></i> Testar conexão</button>
                <button type="button" class="btn btn-primary" id="btn_projuris_salvar" <?= $bloqueio_alterar ?>><i class="fas fa-save mr-1"></i> Salvar</button>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
