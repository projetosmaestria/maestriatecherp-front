<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * Integrações > Correios: configuração por empresa (colunas CORREIO_* de empresas, antes no cadastro da empresa do SAX desktop).
 * Só as empresas liberadas ao usuário que têm os Correios ativados na Loja de integrações (ou ligados no desktop).
 * Permissões: 1014 (.01 consultar, .03 alterar, .06 testar) ou, na transição, 315. Os campos de acesso e de remetente são
 * montados por helpers/correios_campos.js, os mesmos do contrato do cliente.
 */
?>
<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>Correios</h1>
                <small class="text-muted">Acesso, remetente, transportadoras e embalagens usados na etiqueta dos Correios dos faturamentos.</small>
            </div>
            <div class="tela-acoes align-items-center">
                <?= botao_ajuda('saxweb-integracao-correios', 'a integração com os Correios') ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <input type="hidden" id="empresa_inicial" value="<?= esc((string) ($empresa ?? '')) ?>">

        <div id="co_sem_empresa" class="card d-none">
            <div class="card-body text-center py-5">
                <i class="fas fa-store fa-2x mb-3 text-muted" style="opacity:.5"></i>
                <h5 class="font-weight-bold" id="sem_empresa_titulo"></h5>
                <p class="text-muted mb-3" id="sem_empresa_texto"></p>
                <a href="<?= base_url('param/integracoes/loja') ?>" class="btn btn-primary" id="sem_empresa_loja"><i class="fas fa-store mr-1"></i> Abrir a loja de integrações</a>
            </div>
        </div>

        <form id="form_correios" class="d-none" novalidate onsubmit="return false">
            <div class="alert alert-warning d-none" id="co_avisos" role="status"></div>

            <div class="card">
                <div class="card-header d-flex flex-wrap justify-content-between align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Empresa e situação</h3>
                    <span id="co_estado" class="ml-auto"></span>
                </div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-6 col-12 form-group">
                            <label for="co_empresa">Empresa</label>
                            <select id="co_empresa" class="form-control"></select>
                            <p class="ajuda mb-0">Só aparecem as empresas liberadas para você que têm os Correios ativados na <a href="<?= base_url('param/integracoes/loja') ?>" id="link_loja">Loja de integrações</a>.</p>
                        </div>
                        <div class="col-lg-6 col-12 form-group">
                            <label class="d-block" for="co_ativo">Integração ligada</label>
                            <div class="d-flex align-items-start" style="gap:.75rem">
                                <div class="custom-control custom-switch custom-switch-lg mt-1">
                                    <input type="checkbox" class="custom-control-input" id="co_ativo">
                                    <label class="custom-control-label" for="co_ativo"><span class="sr-only">Integração ligada</span></label>
                                </div>
                                <p class="ajuda mb-0">Ligada e com o acesso preenchido, a etiqueta dos Correios aparece nos faturamentos. Vale também para o SAX desktop. Desligada, os dados gravados são mantidos.</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Acesso</h3></div>
                <div class="card-body">
                    <div class="row" id="co_campos_acesso"></div>
                    <div class="alert small py-2 mb-0 d-none" id="co_resultado" role="status" aria-live="polite"></div>
                </div>
            </div>
            <template id="co_campo_contrato">
                <div class="col-lg-6 col-12 form-group">
                    <label for="co_contrato">Contrato</label>
                    <input type="text" id="co_contrato" class="form-control" maxlength="50" inputmode="numeric" autocomplete="off">
                    <p class="ajuda mb-0">Usado para buscar os serviços do contrato.</p>
                </div>
            </template>

            <div class="card">
                <div class="card-header d-flex flex-wrap justify-content-between align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Remetente</h3>
                    <button type="button" class="btn btn-outline-secondary btn-sm ml-auto" id="btn_co_copiar"><i class="fas fa-copy mr-1"></i> Copiar os dados da empresa</button>
                </div>
                <div class="card-body">
                    <p class="ajuda mt-0">Nome e endereço impressos na etiqueta. O CEP preenche os campos vazios do endereço.</p>
                    <div class="row" id="co_campos_remetente"></div>
                </div>
            </div>

            <div class="card">
                <div class="card-header d-flex flex-wrap justify-content-between align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Transportadoras</h3>
                    <div class="ml-auto">
                        <button type="button" class="btn btn-outline-secondary btn-sm" id="btn_co_servicos" <?= $bloqueio_testar ?>><i class="fas fa-sync-alt mr-1"></i> Buscar serviços do contrato</button>
                        <button type="button" class="btn btn-outline-primary btn-sm" id="btn_co_transportadora"><i class="fas fa-plus mr-1"></i> Incluir</button>
                    </div>
                </div>
                <div class="card-body">
                    <p class="ajuda mt-0">Ligue cada transportadora do seu cadastro ao serviço dos Correios. A nota com uma delas pode gerar a etiqueta. Os mais usados: 03298 (PAC) e 03220 (SEDEX).</p>
                    <datalist id="co_servicos"></datalist>
                    <div id="co_transportadoras"></div>
                    <p class="text-muted mb-0 d-none" id="co_sem_transportadora">Nenhuma transportadora ligada aos Correios.</p>
                </div>
            </div>

            <div class="card">
                <div class="card-header d-flex flex-wrap justify-content-between align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Embalagens</h3>
                    <button type="button" class="btn btn-outline-primary btn-sm ml-auto" id="btn_co_embalagem"><i class="fas fa-plus mr-1"></i> Incluir</button>
                </div>
                <div class="card-body">
                    <p class="ajuda mt-0">Medidas para escolher ao gerar a etiqueta. A embalagem padrão já vem escolhida quando a nota não tem embalagem.</p>
                    <div id="co_embalagens"></div>
                    <p class="text-muted mb-0 d-none" id="co_sem_embalagem">Nenhuma embalagem cadastrada: as medidas são digitadas em cada etiqueta.</p>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Opções</h3></div>
                <div class="card-body">
                    <div class="custom-control custom-switch mb-3">
                        <input type="checkbox" class="custom-control-input" id="co_plp">
                        <label class="custom-control-label" for="co_plp">Pré-lista automática</label>
                        <p class="ajuda mb-0">Cada etiqueta gerada já entra numa pré-lista de postagem.</p>
                    </div>
                    <div class="custom-control custom-switch">
                        <input type="checkbox" class="custom-control-input" id="co_diametro">
                        <label class="custom-control-label" for="co_diametro">Informar o diâmetro em qualquer embalagem</label>
                        <p class="ajuda mb-0">No rolo o diâmetro sempre é enviado. Marque só se os Correios pedirem o diâmetro também na caixa.</p>
                    </div>
                </div>
            </div>

            <div class="secoes-recolhiveis mt-3">
                <?= $this->include('includes/historico_alteracoes') ?>
            </div>

            <div class="barra-acoes">
                <a href="<?= base_url('param/integracoes/loja') ?>" class="btn btn-outline-secondary" id="btn_voltar"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                <button type="button" class="btn btn-outline-primary" id="btn_co_testar" <?= $bloqueio_testar ?>><i class="fas fa-plug mr-1"></i> Testar conexão</button>
                <button type="button" class="btn btn-primary" id="btn_co_salvar" <?= $bloqueio_alterar ?>><i class="fas fa-save mr-1"></i> Salvar</button>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
