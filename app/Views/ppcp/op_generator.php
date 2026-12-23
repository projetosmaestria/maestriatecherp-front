<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Gerador de OPs</h1>
                <p>Ordens de produção a partir de um pedido de venda, pela estrutura de cada produto</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-gerador-de-ops', 'o gerador de ordens de produção') ?>
                <a href="<?= base_url('ppcp/production_orders') ?>" class="btn btn-outline-secondary" <?= bloqueio_permissao('424.01') ?>><i class="fas fa-list mr-1"></i> Ordens de produção</a>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <?= view('ppcp/includes/etapas', ['etapas' => ['Pedido', 'Ordens a gerar', 'Resultado']]) ?>

        <section data-etapa="1">
            <?= view('ppcp/includes/escolha_pedido', ['situacoes' => $situacoes]) ?>
        </section>

        <section data-etapa="2" class="d-none">
            <div class="card">
                <div class="card-body">
                    <div class="tn-escolhido">
                        <div>
                            <div class="grid-titulo" id="pedido_escolhido"></div>
                            <div class="grid-subtitulo" id="resumo_arvore" aria-live="polite"></div>
                        </div>
                        <div class="tn-escolhido-acoes">
                            <button type="button" class="btn btn-sm btn-light border" id="btnAbrirTudo">Abrir estrutura</button>
                            <button type="button" class="btn btn-sm btn-light border" id="btnTrocarPedido">Trocar pedido</button>
                        </div>
                    </div>
                    <p class="ajuda">Cada produto marcado vira uma ordem. As datas seguem a estrutura: o produto começa quando o último componente fabricado termina.</p>
                    <div id="arvore_ordens"></div>
                </div>
            </div>
            <div class="barra-acoes">
                <button type="button" class="btn btn-light border" id="btnVoltar">Voltar</button>
                <button type="button" class="btn btn-primary" id="btnGerar">Gerar ordens</button>
            </div>
        </section>

        <section data-etapa="3" class="d-none">
            <div class="card">
                <div class="card-body">
                    <h2 class="tn-resultado-titulo" id="titulo_resultado" tabindex="-1"></h2>
                    <p class="grid-subtitulo" id="pedido_resultado"></p>
                    <ul class="tn-resultados" id="ordens_geradas"></ul>
                </div>
            </div>
            <div class="barra-acoes">
                <a href="<?= base_url('ppcp/production_orders') ?>" class="btn btn-light border" <?= bloqueio_permissao('424.01') ?>>Ver ordens de produção</a>
                <button type="button" class="btn btn-primary" id="btnNovoPedido">Gerar de outro pedido</button>
            </div>
        </section>
    </div>
</div>

<?= $this->endSection() ?>
