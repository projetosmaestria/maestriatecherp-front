<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php $leitura = !$pode_alterar; ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Parametrização da avaliação de fornecedores</h1>
                <p>Categorias de compra e pesos dos critérios, faixas de nota de cada indicador, penalidades, classes e documentos da homologação.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-avaliacao-de-fornecedores', 'a avaliação de fornecedores') ?>
                <a <?= bloqueio_permissao('1029.01') ?> href="<?= base_url('purchase/supplier_rating') ?>" class="btn btn-outline-secondary">
                    <i class="fas fa-medal mr-1"></i> Avaliação de fornecedores
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('1031.02', 'data-aviso-alterar') ?> data-leitura="<?= $leitura ? 1 : 0 ?>">
    <div class="container-fluid">
        <p id="parametrizacao_status" class="text-muted">Carregando a parametrização…</p>

        <?php if ($leitura): ?>
            <div class="alert alert-light border small">
                <i class="fas fa-lock mr-1"></i> Você pode consultar a parametrização, mas não alterá-la. Para alterar, peça a liberação de
                <b>Parametrização da avaliação de fornecedores &gt; Alterar (1031.02)</b> a um supervisor.
            </div>
        <?php endif ?>

        <form id="form-parametrizacao" class="d-none" novalidate onsubmit="return false">
            <!-- (a) Categorias de compra -->
            <div class="card" id="card_categorias">
                <div class="card-header"><h2 class="card-title">Categorias de compra</h2></div>
                <div class="card-body pb-2">
                    <p class="ajuda mt-0">Cada item comprado entra na categoria do grupo do produto ou do serviço; o que não está ligado a nenhuma vai para a
                        categoria <b>padrão</b>. Cada categoria tem o seu peso para os 5 critérios (a soma precisa dar 100%) e o fornecedor recebe uma nota por
                        categoria, além da geral. Categoria com recebimentos avaliados não é excluída: inative-a.</p>
                    <div id="lista_categorias"></div>
                    <button type="button" class="btn btn-outline-primary btn-sm" id="btn_adicionar_categoria" <?= bloqueio_permissao('1031.02') ?>>
                        <i class="fas fa-plus mr-1"></i> Adicionar categoria
                    </button>
                </div>
                <div class="card-footer d-flex flex-wrap justify-content-end" style="gap:.5rem">
                    <button type="button" class="btn btn-outline-secondary btn-desfazer" data-card="categorias" <?= $leitura ? 'disabled' : '' ?>>Desfazer</button>
                    <button type="button" class="btn btn-primary btn-salvar-card" data-card="categorias" <?= bloqueio_permissao('1031.02') ?>>
                        <i class="fas fa-save mr-1"></i> Salvar categorias
                    </button>
                </div>
            </div>

            <!-- (b) Faixas de nota, penalidades e classes -->
            <div class="card" id="card_faixas">
                <div class="card-header"><h2 class="card-title">Faixas de nota, penalidades e classes</h2></div>
                <div class="card-body pb-2">
                    <p class="ajuda mt-0">Cada indicador vira uma nota de 0 a 100 pela faixa em que o resultado cai. Nos percentuais vale a faixa de maior limite
                        atingido ("a partir de"); no preço, pago em % da referência, vale a de menor limite que comporta o valor ("até").</p>
                    <div class="af-faixas" id="lista_faixas"></div>
                    <div class="row mt-3">
                        <div class="col-12 col-lg-6">
                            <div class="af-faixa-bloco h-100">
                                <h3>Penalidades na qualidade</h3>
                                <p class="ajuda mt-0">Pontos tirados da nota de qualidade por ocorrência na janela de cálculo.</p>
                                <div id="lista_penalidades"></div>
                            </div>
                        </div>
                        <div class="col-12 col-lg-6 mt-3 mt-lg-0">
                            <div class="af-faixa-bloco h-100">
                                <h3>Classes</h3>
                                <p class="ajuda mt-0">IQF mínimo de cada classe (diminuindo de A para D). Fraude ou não conformidade gravíssima levam à classe D, qualquer que seja a nota.</p>
                                <div id="lista_classes"></div>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="card-footer d-flex flex-wrap justify-content-end" style="gap:.5rem">
                    <button type="button" class="btn btn-outline-secondary btn-desfazer" data-card="faixas" <?= $leitura ? 'disabled' : '' ?>>Desfazer</button>
                    <button type="button" class="btn btn-primary btn-salvar-card" data-card="faixas" <?= bloqueio_permissao('1031.02') ?>>
                        <i class="fas fa-save mr-1"></i> Salvar faixas
                    </button>
                </div>
            </div>

            <!-- (c) Documentos da homologação -->
            <div class="card" id="card_documentos">
                <div class="card-header"><h2 class="card-title">Documentos da homologação</h2></div>
                <div class="card-body pb-2">
                    <p class="ajuda mt-0">Documentos que podem ser pedidos ao fornecedor na homologação. Os obrigatórios de cada categoria são escolhidos no card
                        "Categorias de compra" (documento novo aparece lá depois de salvo). Documento já entregue por algum fornecedor não é excluído: inative-o.</p>
                    <div id="lista_documentos"></div>
                    <button type="button" class="btn btn-outline-primary btn-sm" id="btn_adicionar_documento" <?= bloqueio_permissao('1031.02') ?>>
                        <i class="fas fa-plus mr-1"></i> Adicionar documento
                    </button>
                </div>
                <div class="card-footer d-flex flex-wrap justify-content-end" style="gap:.5rem">
                    <button type="button" class="btn btn-outline-secondary btn-desfazer" data-card="documentos" <?= $leitura ? 'disabled' : '' ?>>Desfazer</button>
                    <button type="button" class="btn btn-primary btn-salvar-card" data-card="documentos" <?= bloqueio_permissao('1031.02') ?>>
                        <i class="fas fa-save mr-1"></i> Salvar documentos
                    </button>
                </div>
            </div>

            <!-- (d) Parâmetros do sistema (só leitura) -->
            <div class="card" id="card_parametros">
                <div class="card-header"><h2 class="card-title">Parâmetros do sistema da avaliação</h2></div>
                <div class="card-body pb-2">
                    <p class="ajuda mt-0">Ligar a avaliação, data de início, janela, mínimo de recebimentos, tolerância de atraso e bloqueios de compra ficam em
                        Parâmetros do sistema, no bloco "Compras: avaliação de fornecedores". Aqui só para consulta.</p>
                    <dl class="row af-leitura mb-0" id="lista_parametros"></dl>
                    <a <?= bloqueio_permissao('076.01') ?> href="<?= base_url('param/parameters?busca=' . rawurlencode('avaliação de fornecedores')) ?>" class="btn btn-outline-secondary btn-sm mt-2">
                        <i class="fas fa-cog mr-1"></i> Alterar em Parâmetros do sistema
                    </a>
                </div>
            </div>

            <?php if (has_permission('065.01')): ?>
                <!-- Histórico de alterações (as três listas são gravadas pela API com o código 0: a lista inteira) -->
                <div class="secoes-recolhiveis mt-3">
                    <?php foreach (['categorias' => 'das categorias', 'faixas' => 'das faixas, penalidades e classes', 'documentos' => 'dos documentos'] as $chave => $nome): ?>
                        <div class="card">
                            <div class="card-header">
                                <a data-toggle="collapse" href="#secao_historico_<?= $chave ?>" role="button" aria-expanded="false" aria-controls="secao_historico_<?= $chave ?>">
                                    <span>Histórico de alterações <?= $nome ?> <small class="d-none d-md-inline">· quem alterou, quando e o que mudou</small></span>
                                    <i class="fas fa-angle-down"></i>
                                </a>
                            </div>
                            <div id="secao_historico_<?= $chave ?>" class="collapse">
                                <div class="card-body">
                                    <p class="historico-status text-muted mb-0">Carregando...</p>
                                    <ul class="historico-lista"></ul>
                                    <div class="text-center">
                                        <button type="button" class="btn btn-outline-secondary btn-sm historico-mais d-none">Carregar mais</button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    <?php endforeach ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <a href="<?= base_url('purchase/supplier_rating') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                <button type="button" id="btn_salvar" class="btn btn-primary" <?= bloqueio_permissao('1031.02') ?> title="Grava os cards alterados">
                    <i class="fas fa-save mr-1"></i> Salvar alterações
                </button>
            </div>
        </form>
    </div>
</div>

<?= $this->endSection() ?>
