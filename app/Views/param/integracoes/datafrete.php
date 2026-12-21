<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * Integrações > Datafrete (cotação de frete): configuração por empresa (tabela integracao_datafrete do SAX desktop,
 * antes no menu "Datafrete" da tela Empresas). Só as empresas liberadas ao usuário que têm a Datafrete ativada na Loja
 * de integrações (ou ligada no desktop). Permissões: 1014 (.01 consultar, .03 alterar, .06 testar) ou, na transição, 315.
 */
?>
<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>Datafrete</h1>
                <small class="text-muted">Cotação de frete no orçamento e no pedido: compara as transportadoras e preenche a transportadora, o valor e a previsão de entrega.</small>
            </div>
            <div class="tela-acoes align-items-center">
                <?= botao_ajuda('saxweb-integracao-datafrete', 'a integração com a Datafrete') ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <input type="hidden" id="empresa_inicial" value="<?= esc((string) ($empresa ?? '')) ?>">

        <div id="datafrete_sem_empresa" class="card d-none">
            <div class="card-body text-center py-5">
                <i class="fas fa-store fa-2x mb-3 text-muted" style="opacity:.5"></i>
                <h5 class="font-weight-bold" id="sem_empresa_titulo">A Datafrete não está ativada</h5>
                <p class="text-muted mb-3" id="sem_empresa_texto">Ative a Datafrete na Loja de integrações para configurá-la aqui.</p>
                <a href="<?= base_url('param/integracoes/loja') ?>" class="btn btn-primary" id="sem_empresa_loja"><i class="fas fa-store mr-1"></i> Abrir a loja de integrações</a>
            </div>
        </div>

        <form id="form_datafrete" class="d-none" novalidate onsubmit="return false">
            <!-- Empresa e situação -->
            <div class="card">
                <div class="card-header d-flex flex-wrap justify-content-between align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Empresa e situação</h3>
                    <span id="datafrete_estado" class="ml-auto"></span>
                </div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-6 col-12 form-group">
                            <label for="empresa_datafrete">Empresa</label>
                            <select id="empresa_datafrete" class="form-control"></select>
                            <p class="ajuda mb-0">Empresa de onde sai a mercadoria: o CEP do cadastro dela é o CEP de origem do frete. Só aparecem as empresas liberadas para você que têm a Datafrete ativada na <a href="<?= base_url('param/integracoes/loja') ?>" id="link_loja">Loja de integrações</a>.</p>
                        </div>
                        <div class="col-lg-6 col-12 form-group">
                            <label class="d-block" for="datafrete_ativo">Integração ligada</label>
                            <div class="d-flex align-items-start" style="gap:.75rem">
                                <div class="custom-control custom-switch custom-switch-lg mt-1">
                                    <input type="checkbox" class="custom-control-input campo-datafrete" id="datafrete_ativo">
                                    <label class="custom-control-label" for="datafrete_ativo"><span class="sr-only">Integração ligada</span></label>
                                </div>
                                <p class="ajuda mb-0">Ligada, o orçamento e o pedido mostram o botão "Cotar frete" e o cadastro de fornecedores mostra o campo "Código no Datafrete". Desligada, os dados gravados são mantidos.</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Conexão -->
            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Conexão</h3></div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-7 col-12 form-group">
                            <label for="datafrete_url">URL de acesso</label>
                            <input type="url" class="form-control campo-datafrete" id="datafrete_url" maxlength="255" autocomplete="off" placeholder="https://suaempresa.api.datafreteapi.com">
                            <p class="ajuda mb-0">Endereço da API fornecido pela Datafrete (cada cliente tem o seu).</p>
                        </div>
                        <div class="col-lg-5 col-12 form-group">
                            <label for="datafrete_token">Token</label>
                            <input type="password" class="form-control campo-datafrete" id="datafrete_token" maxlength="255" autocomplete="new-password">
                            <p class="ajuda mb-0" id="datafrete_token_ajuda"></p>
                        </div>
                    </div>
                    <div class="alert small py-2 mb-0 d-none" id="datafrete_resultado_teste" role="status" aria-live="polite"></div>
                </div>
            </div>

            <!-- Cotação -->
            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Cotação</h3></div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-4 col-sm-6 col-12 form-group">
                            <label for="datafrete_sku">Código do produto enviado</label>
                            <select id="datafrete_sku" class="form-control campo-datafrete">
                                <option value="CODIGO">Código do produto</option>
                                <option value="IDENTIFICACAO_1" id="opcao_identificacao_1">Identificação 1</option>
                                <option value="IDENTIFICACAO_2" id="opcao_identificacao_2">Identificação 2</option>
                            </select>
                            <p class="ajuda mb-0">Como a Datafrete identifica cada produto (o mesmo código cadastrado lá).</p>
                        </div>
                        <div class="col-lg-4 col-sm-6 col-12 form-group">
                            <label for="datafrete_ordem">Ordem das opções de frete</label>
                            <select id="datafrete_ordem" class="form-control campo-datafrete" data-segmentos>
                                <option value="MENOR_VALOR">Menor valor</option>
                                <option value="MENOR_PRAZO">Menor prazo</option>
                            </select>
                            <p class="ajuda mb-0">A primeira opção da lista é a sugestão de frete.</p>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Medidas -->
            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Medidas dos produtos</h3></div>
                <div class="card-body">
                    <p class="ajuda mt-0">Largura, altura e comprimento vêm das características do cadastro de produtos (aba Características). Escolha qual característica guarda cada medida. O peso e os volumes vêm do próprio cadastro do produto.</p>
                    <div class="row">
                        <div class="col-lg-3 col-sm-6 col-12 form-group">
                            <label for="datafrete_largura">Característica da largura</label>
                            <select id="datafrete_largura" class="form-control campo-datafrete campo-caracteristica"></select>
                        </div>
                        <div class="col-lg-3 col-sm-6 col-12 form-group">
                            <label for="datafrete_altura">Característica da altura</label>
                            <select id="datafrete_altura" class="form-control campo-datafrete campo-caracteristica"></select>
                        </div>
                        <div class="col-lg-3 col-sm-6 col-12 form-group">
                            <label for="datafrete_comprimento">Característica do comprimento</label>
                            <select id="datafrete_comprimento" class="form-control campo-datafrete campo-caracteristica"></select>
                        </div>
                        <div class="col-lg-3 col-sm-6 col-12 form-group">
                            <label for="datafrete_unidade">Unidade das medidas</label>
                            <select id="datafrete_unidade" class="form-control campo-datafrete" data-segmentos>
                                <option value="CENTIMETRO">Centímetros</option>
                                <option value="METRO">Metros</option>
                            </select>
                            <p class="ajuda mb-0">Em que unidade as características estão cadastradas. Vale também para os volumes da cotação de volumes.</p>
                        </div>
                    </div>
                </div>
            </div>

            <div class="secoes-recolhiveis mt-3">
                <?= $this->include('includes/historico_alteracoes') ?>
            </div>

            <div class="barra-acoes">
                <a href="<?= base_url('param/integracoes/loja') ?>" class="btn btn-outline-secondary" id="btn_voltar"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                <button type="button" class="btn btn-outline-primary" id="btn_datafrete_testar" <?= $bloqueio_testar ?>><i class="fas fa-plug mr-1"></i> Testar conexão</button>
                <button type="button" class="btn btn-primary" id="btn_datafrete_salvar" <?= $bloqueio_alterar ?>><i class="fas fa-save mr-1"></i> Salvar</button>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
