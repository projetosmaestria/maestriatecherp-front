<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?= view('param/mailing/cabecalho', [
    'titulo' => 'Mala direta de veículos',
    'descricao' => 'Etiquetas com os dados do veículo e o endereço do cliente dono dele, pelos filtros do cliente e do veículo.',
    'slug' => 'saxweb-mala-direta-de-veiculos',
]) ?>

<div class="content tela">
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-mala" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Placa, modelo, marca, frota ou cliente">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_combustivel">Combustível</label>
                        <select id="filtro_combustivel" class="form-control"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_ordem">Ordem</label>
                        <select id="filtro_ordem" class="form-control"></select>
                    </div>
                    <?= view('param/mailing/filtros_botoes') ?>
                </form>

                <div id="painel_mais_filtros" class="border-top pt-3 mt-1 d-none">
                    <div class="form-row">
                        <div class="form-group col-md-6 col-xl-4">
                            <?= view('param/mailing/campo_busca', ['nome' => 'cliente', 'rotulo' => 'Cliente', 'vazio' => 'Todos os clientes']) ?>
                        </div>
                        <div class="form-group col-6 col-md-3 col-xl-2">
                            <label for="filtro_cliente_de">Cliente de</label>
                            <input type="number" id="filtro_cliente_de" class="form-control" min="1" step="1" placeholder="Código">
                        </div>
                        <div class="form-group col-6 col-md-3 col-xl-2">
                            <label for="filtro_cliente_ate">Cliente até</label>
                            <input type="number" id="filtro_cliente_ate" class="form-control" min="1" step="1" placeholder="Código">
                        </div>
                        <div class="form-group col-md-6 col-xl-4">
                            <?= view('param/mailing/campo_busca', ['nome' => 'vendedor', 'rotulo' => 'Vendedor do cliente', 'vazio' => 'Todos os vendedores']) ?>
                        </div>
                        <div class="form-group col-md-6 col-xl-4">
                            <label for="filtro_atividade">Atividade do cliente</label>
                            <select id="filtro_atividade" class="form-control"><option value="">Todas</option></select>
                        </div>
                        <div class="form-group col-8 col-md-4 col-xl-3">
                            <label for="filtro_cidade">Cidade</label>
                            <select id="filtro_cidade" class="form-control"><option value="">Todas</option></select>
                        </div>
                        <div class="form-group col-4 col-md-2 col-xl-1">
                            <label for="filtro_estado">Estado</label>
                            <select id="filtro_estado" class="form-control"><option value="">Todos</option></select>
                        </div>
                        <div class="form-group col-md-6 col-xl-2">
                            <label for="filtro_pessoa">Pessoa</label>
                            <select id="filtro_pessoa" class="form-control"></select>
                        </div>
                        <div class="form-group col-md-6 col-xl-2">
                            <label for="filtro_ativo">Cliente ativo</label>
                            <select id="filtro_ativo" class="form-control"></select>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <?= view('param/mailing/lista', ['instrucao' => 'Use os filtros e clique em Pesquisar.']) ?>
    </div>
</div>

<?= $this->endSection() ?>
