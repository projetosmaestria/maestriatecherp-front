<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * Integrações > Nextop: monitoramento do caixa junto com as câmeras (tabela integracao_nextop do SAX desktop, antes em
 * Cadastro/parâmetros de empresas > Integrações > Nextop). O Maestria ERP PDV manda à Nextop os itens, os pagamentos e o caixa; a
 * separação de pedidos com leitor manda os itens separados no "caixa dos pedidos".
 * Permissões: 1014 (.01 consultar, .03 alterar) ou, na transição, 315 (.01 / .03).
 */
?>
<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>Nextop</h1>
                <small class="text-muted">Monitoramento do caixa junto com as câmeras: o Maestria ERP PDV envia à Nextop os itens, os pagamentos e o movimento do caixa.</small>
            </div>
            <div class="tela-acoes align-items-center">
                <?= botao_ajuda('saxweb-integracao-nextop', 'a integração com a Nextop') ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <input type="hidden" id="empresa_inicial" value="<?= esc((string) ($empresa ?? '')) ?>">

        <div id="nextop_sem_empresa" class="card d-none">
            <div class="card-body text-center py-5">
                <i class="fas fa-video fa-2x mb-3 text-muted" style="opacity:.5"></i>
                <h5 class="font-weight-bold" id="sem_empresa_titulo">A Nextop não está ativada</h5>
                <p class="text-muted mb-3" id="sem_empresa_texto">Ative a Nextop na Loja de integrações para configurá-la aqui.</p>
                <a href="<?= base_url('param/integracoes/loja') ?>" class="btn btn-primary" id="sem_empresa_loja"><i class="fas fa-store mr-1"></i> Abrir a loja de integrações</a>
            </div>
        </div>

        <form id="form_nextop" class="d-none" novalidate onsubmit="return false">
            <!-- Empresa e situação -->
            <div class="card">
                <div class="card-header d-flex flex-wrap justify-content-between align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Empresa e situação</h3>
                    <span id="nextop_estado" class="ml-auto"></span>
                </div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-6 col-12 form-group">
                            <label for="empresa_nextop">Empresa</label>
                            <select id="empresa_nextop" class="form-control"></select>
                            <p class="ajuda mb-0">Só aparecem as empresas liberadas para você que têm a Nextop ativada na <a href="<?= base_url('param/integracoes/loja') ?>" id="link_loja">Loja de integrações</a>.</p>
                        </div>
                        <div class="col-lg-6 col-12 form-group">
                            <label class="d-block" for="nextop_ativo">Integração ligada</label>
                            <div class="d-flex align-items-start" style="gap:.75rem">
                                <div class="custom-control custom-switch custom-switch-lg mt-1">
                                    <input type="checkbox" class="custom-control-input campo-nextop" id="nextop_ativo">
                                    <label class="custom-control-label" for="nextop_ativo"><span class="sr-only">Integração ligada</span></label>
                                </div>
                                <p class="ajuda mb-0">Ligada, o Maestria ERP PDV desta empresa envia à Nextop cada venda e o movimento do caixa, e a abertura do caixa pede o número do caixa na Nextop. Desligada, nada é enviado.</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Servidor -->
            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Servidor da Nextop</h3></div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-6 col-sm-8 col-12 form-group">
                            <label class="obrigatorio" for="nextop_servidor">Servidor</label>
                            <input type="text" class="form-control campo-nextop" id="nextop_servidor" maxlength="100" autocomplete="off" spellcheck="false">
                            <p class="ajuda mb-0">IP ou nome do computador onde roda o Cash da Nextop, na rede da loja (ex.: 192.168.0.10). Sem http:// e sem a porta.</p>
                        </div>
                        <div class="col-lg-2 col-sm-4 col-12 form-group">
                            <label class="obrigatorio" for="nextop_porta">Porta</label>
                            <input type="text" class="form-control campo-nextop" id="nextop_porta" inputmode="numeric" maxlength="5" autocomplete="off">
                            <p class="ajuda mb-0">Padrão: 8090.</p>
                        </div>
                    </div>
                    <p class="ajuda mb-0">Os caixas do Maestria ERP PDV se ligam a este servidor pela rede da loja. Se um caixa não conseguir, o aviso "Nextop" aparece no cabeçalho do PDV e a venda continua normalmente.</p>
                </div>
            </div>

            <!-- Separação de pedidos -->
            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Separação de pedidos</h3></div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-6 col-12 form-group">
                            <label class="d-block" for="nextop_integrar_pedido">Enviar a separação de pedidos com leitor</label>
                            <div class="d-flex align-items-start" style="gap:.75rem">
                                <div class="custom-control custom-switch custom-switch-lg mt-1">
                                    <input type="checkbox" class="custom-control-input campo-nextop" id="nextop_integrar_pedido">
                                    <label class="custom-control-label" for="nextop_integrar_pedido"><span class="sr-only">Enviar a separação de pedidos com leitor</span></label>
                                </div>
                                <p class="ajuda mb-0">Ligado, cada pedido separado com o leitor vira um cupom na Nextop (o número do cupom é o do pedido), no caixa informado ao lado.</p>
                            </div>
                        </div>
                        <div class="col-lg-3 col-sm-6 col-12 form-group">
                            <label for="nextop_caixa_pedido">Caixa da Nextop dos pedidos</label>
                            <input type="text" class="form-control campo-nextop" id="nextop_caixa_pedido" inputmode="numeric" maxlength="3" autocomplete="off">
                            <p class="ajuda mb-0">De 1 a 999. Obrigatório com o envio da separação ligado.</p>
                        </div>
                    </div>
                </div>
            </div>

            <div class="secoes-recolhiveis mt-3">
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#nextop_secao_estacoes" role="button" aria-expanded="true" aria-controls="nextop_secao_estacoes">
                            <span>Caixas do Maestria ERP PDV <small class="d-none d-md-inline">· número de cada caixa na Nextop</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="nextop_secao_estacoes" class="collapse show">
                        <div class="card-body">
                            <p class="ajuda mt-0">O número de cada caixa na Nextop é configurado no próprio Maestria ERP PDV (F12 &gt; Configurar estação) e vem sugerido na abertura do caixa.</p>
                            <div class="table-responsive">
                                <table class="table table-sm grid-padrao mb-0">
                                    <thead><tr><th>Estação</th><th class="text-right">Caixa na Nextop</th><th>Último uso</th></tr></thead>
                                    <tbody id="nextop_estacoes"><tr><td colspan="3" class="text-muted">Carregando...</td></tr></tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#nextop_secao_especies" role="button" aria-expanded="false" aria-controls="nextop_secao_especies">
                            <span>Espécies dos pagamentos <small class="d-none d-md-inline">· como cada tipo de recebimento aparece na Nextop</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="nextop_secao_especies" class="collapse">
                        <div class="card-body">
                            <p class="ajuda mt-0">A espécie é o campo "Espécie na Nextop" do cadastro do tipo de pagamento/recebimento. "Personalizado" mostra o pagamento sem espécie definida.</p>
                            <div class="table-responsive">
                                <table class="table table-sm grid-padrao mb-0">
                                    <thead><tr><th>Tipo de recebimento</th><th>Espécie na Nextop</th><th></th></tr></thead>
                                    <tbody id="nextop_especies"><tr><td colspan="3" class="text-muted">Carregando...</td></tr></tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>
                <?= $this->include('includes/historico_alteracoes') ?>
            </div>

            <div class="barra-acoes">
                <a href="<?= base_url('param/integracoes/loja') ?>" class="btn btn-outline-secondary" id="btn_voltar"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                <button type="button" class="btn btn-primary" id="btn_nextop_salvar" <?= $bloqueio_alterar ?>><i class="fas fa-save mr-1"></i> Salvar</button>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
