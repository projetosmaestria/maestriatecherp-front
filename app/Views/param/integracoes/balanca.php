<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * Integrações > Balanças: carga de produtos e preços para balanças etiquetadoras (Filizola, Toledo, Urano, Ramuza),
 * como Empresas > Integrações > Balança e o "Sincronizar balanças" do SAX desktop. A API gera os arquivos no layout
 * de cada modelo; o Maestria ERP Balança (modo balança do SAX Separação) grava na pasta da balança, e a tela oferece o arquivo
 * para baixar. Os produtos entram pela ação Produtos > Mais ações > Balanças.
 * Permissões: 1014 (.01 consultar, .03 alterar) ou 315; 433.91 (Integrar Produtos Balança) para baixar a carga.
 */
?>
<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>Balanças</h1>
                <small class="text-muted">Envia os produtos e os preços do Maestria ERP para as balanças que imprimem etiqueta (Filizola, Toledo, Urano e Ramuza).</small>
            </div>
            <div class="tela-acoes align-items-center">
                <?= botao_ajuda('saxweb-integracao-balancas', 'a integração com as balanças') ?>
                <a href="<?= base_url('general/products') ?>" class="btn btn-outline-secondary"><i class="fas fa-box mr-1"></i> Produtos</a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= $aviso_baixar ?>>
    <div class="container-fluid">
        <input type="hidden" id="empresa_inicial" value="<?= esc((string) ($empresa ?? '')) ?>">

        <div id="balanca_sem_empresa" class="card d-none">
            <div class="card-body text-center py-5">
                <i class="fas fa-store fa-2x mb-3 text-muted" style="opacity:.5"></i>
                <h5 class="font-weight-bold" id="sem_empresa_titulo">A integração com balanças não está ativada</h5>
                <p class="text-muted mb-3" id="sem_empresa_texto">Ative a integração "Balanças" na Loja de integrações para configurá-la aqui.</p>
                <a href="<?= base_url('param/integracoes/loja') ?>" class="btn btn-primary" id="sem_empresa_loja"><i class="fas fa-store mr-1"></i> Abrir a loja de integrações</a>
            </div>
        </div>

        <form id="form_balanca" class="d-none" novalidate onsubmit="return false">
            <!-- Empresa e situação -->
            <div class="card">
                <div class="card-header d-flex flex-wrap justify-content-between align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Empresa e situação</h3>
                    <span id="balanca_estado" class="ml-auto"></span>
                </div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-4 col-12 form-group">
                            <label for="empresa_balanca">Empresa</label>
                            <select id="empresa_balanca" class="form-control"></select>
                            <p class="ajuda mb-0">Empresas liberadas para você com a integração ativada na <a href="<?= base_url('param/integracoes/loja') ?>" id="link_loja">Loja de integrações</a>.</p>
                        </div>
                        <div class="col-lg-8 col-12 form-group">
                            <label class="d-block" for="balanca_ativo">Integração ligada</label>
                            <div class="d-flex align-items-start" style="gap:.75rem">
                                <div class="custom-control custom-switch custom-switch-lg mt-1">
                                    <input type="checkbox" class="custom-control-input campo-balanca" id="balanca_ativo">
                                    <label class="custom-control-label" for="balanca_ativo"><span class="sr-only">Integração ligada</span></label>
                                </div>
                                <p class="ajuda mb-0">Ligada, o cadastro de produtos mostra a ação "Balanças" (Mais ações) e a carga das balanças ativas fica disponível para o Maestria ERP Balança e para baixar aqui.</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Balanças -->
            <div class="card">
                <div class="card-header d-flex flex-wrap justify-content-between align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Balanças da empresa</h3>
                    <button type="button" class="btn btn-outline-primary btn-sm ml-auto" id="btn_adicionar_balanca"><i class="fas fa-plus mr-1"></i> Adicionar balança</button>
                </div>
                <div class="card-body">
                    <p class="ajuda mt-0">Uma linha por modelo. A pasta é onde o Maestria ERP Balança grava os arquivos no computador ligado à balança (ex.: a pasta de importação do MGV da Toledo). Balança com produtos não pode ser excluída: marque-a como inativa.</p>
                    <div id="lista_balancas"></div>
                    <p class="text-muted mb-0 mt-2 d-none" id="balancas_vazio">Nenhuma balança cadastrada. Use "Adicionar balança".</p>
                </div>
            </div>

            <!-- Carga -->
            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Carga das balanças</h3></div>
                <div class="card-body">
                    <p class="ajuda mt-0">Os produtos ativos ligados a cada balança, com o preço da tabela escolhida no produto. A carga muda sozinha quando um produto, um preço ou um vínculo muda: o Maestria ERP Balança grava a nova na pasta da balança. Sem o Maestria ERP Balança, baixe o arquivo e copie-o para a pasta.</p>
                    <div id="lista_cargas" class="row"></div>
                    <p class="text-muted mb-0 d-none" id="cargas_vazio">Nenhuma balança ativa gravada. Salve as balanças para ver a carga.</p>
                </div>
            </div>

            <div class="secoes-recolhiveis mt-3">
                <?= $this->include('includes/historico_alteracoes') ?>
            </div>

            <div class="barra-acoes">
                <a href="<?= base_url('param/integracoes/loja') ?>" class="btn btn-outline-secondary" id="btn_voltar"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                <button type="button" class="btn btn-primary" id="btn_balanca_salvar" <?= $bloqueio_alterar ?>><i class="fas fa-save mr-1"></i> Salvar</button>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
