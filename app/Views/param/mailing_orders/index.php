<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?= view('param/mailing/cabecalho', [
    'titulo' => 'Mala direta de pedidos',
    'descricao' => 'Etiquetas dos itens de um pedido, com cópias e volumes por item, ou do pedido inteiro, conforme o modelo escolhido.',
    'slug' => 'saxweb-mala-direta-de-pedidos',
]) ?>

<div class="content tela">
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-mala" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_pedido_texto" class="obrigatorio">Pedido</label>
                        <div class="input-group">
                            <input type="text" id="filtro_pedido_texto" class="form-control" autocomplete="off" inputmode="numeric" placeholder="Digite o número ou procure">
                            <input type="hidden" id="filtro_pedido">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary" id="btnBuscarPedido" title="Procurar o pedido"><i class="fas fa-search"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_setor" title="O local do produto na etiqueta sai deste setor">Setor do local</label>
                        <select id="filtro_setor" class="form-control"></select>
                    </div>
                    <?= view('param/mailing/filtros_botoes', ['mais_filtros' => false]) ?>
                </form>
            </div>
        </div>

        <div class="card d-none" id="cartao_pedido">
            <div class="card-body pb-2">
                <h2 class="h6 mb-3" id="titulo_pedido"></h2>
                <div class="row" id="dados_pedido"></div>
            </div>
        </div>

        <?= view('param/mailing/lista', ['instrucao' => 'Informe o pedido e clique em Pesquisar.']) ?>
    </div>
</div>

<?= $this->endSection() ?>
