<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$novo = $method == 'create';
$titulo = $novo ? 'Novo mapa de carga' : 'Alterar mapa de carga';

/** Campo com busca (responsável, vendedor, transportadora, região...): texto só de leitura + lupa + limpar. */
$busca = fn(string $id, string $rotulo, string $classe = 'col-12 col-md-6 col-xl-4', string $placeholder = 'Nenhum', string $extra = '') => '<div class="' . $classe . '"><div class="form-group">
    <label for="' . $id . '_texto"' . $extra . '>' . $rotulo . '</label>
    <div class="input-group">
        <input type="text" id="' . $id . '_texto" class="form-control campo-busca" readonly placeholder="' . $placeholder . '" data-busca="' . $id . '">
        <div class="input-group-append">
            <button type="button" class="btn btn-outline-secondary" data-busca="' . $id . '" aria-label="Buscar ' . strtolower($rotulo) . '"><i class="fas fa-search"></i></button>
            <button type="button" class="btn btn-outline-secondary" data-limpar="' . $id . '" aria-label="Limpar ' . strtolower($rotulo) . '"><i class="fas fa-times"></i></button>
        </div>
    </div>
</div></div>';
?>

<style>
    .tela .obrigatorio::after { content: " *"; color: #d33; }
    .campo-busca { background: #fff !important; cursor: pointer; }
    #tabela_pedidos td, #tabela_ordem td { vertical-align: middle; }
    #tabela_pedidos tr.no-mapa { background: #f3f8ff; }
    .totais-mapa { display: flex; flex-wrap: wrap; gap: .5rem 1.5rem; font-size: .9rem; }
    .totais-mapa b { font-variant-numeric: tabular-nums; }
    .ordem-seq { width: 2.5rem; font-variant-numeric: tabular-nums; color: #6c757d; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div><h1><?= $titulo ?> <small class="text-muted" id="titulo_codigo"></small></h1></div>
            <div class="tela-acoes" id="selos_mapa"></div>
        </div>
    </div>
</div>

<div class="content tela" data-modo="<?= esc($method) ?>" data-id="<?= esc($id ?? '') ?>">
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <div class="card">
                <div class="card-header"><h2 class="card-title">Mapa de carga</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <?= $busca('responsavel', 'Responsável', 'col-12 col-md-6 col-xl-4', 'Escolha o responsável', ' class="obrigatorio"') ?>
                        <?= $busca('transportadora', 'Transportadora') ?>
                        <div class="col-12 col-md-6 col-xl-4"><div class="form-group">
                            <label for="veiculo">Veículo</label>
                            <select id="veiculo" class="form-control" disabled><option value="">Escolha a transportadora</option></select>
                        </div></div>
                    </div>
                    <div class="row">
                        <?= $busca('vendedor', 'Vendedor', 'col-12 col-md-6 col-xl-4', 'Todos') ?>
                        <div class="col-12 col-md-6 col-xl-4 d-none" id="grupo_carac_peso"><div class="form-group">
                            <label for="caracteristica_peso">Característica de peso</label>
                            <select id="caracteristica_peso" class="form-control"><option value="">Nenhuma</option></select>
                        </div></div>
                        <div class="col-12 col-md-6 col-xl-4 d-none" id="grupo_carac_volume"><div class="form-group">
                            <label for="caracteristica_volume">Característica de volume</label>
                            <select id="caracteristica_volume" class="form-control"><option value="">Nenhuma</option></select>
                        </div></div>
                        <div class="col-12 col-md-6 col-xl-4"><div class="form-group">
                            <label for="cadastro">Cadastro</label>
                            <input type="text" id="cadastro" class="form-control" disabled>
                        </div></div>
                    </div>
                    <div class="form-group">
                        <label for="observacao">Observação</label>
                        <textarea id="observacao" class="form-control" rows="2" maxlength="500"></textarea>
                    </div>
                    <p class="ajuda mt-0" id="ajuda_filtros_mapa">Como no SAX desktop, o vendedor do mapa também filtra a busca de pedidos.</p>
                </div>
            </div>

            <div class="row">
                <div class="col-12 col-xl-8">
                    <div class="card" id="card_pedidos">
                        <div class="card-header"><h2 class="card-title">Pedidos</h2></div>
                        <div class="card-body pb-1">
                            <div class="row">
                                <div class="col-6 col-md-3"><div class="form-group"><label for="cadastro_de">Cadastrados de</label><input type="date" id="cadastro_de" class="form-control"></div></div>
                                <div class="col-6 col-md-3"><div class="form-group"><label for="cadastro_ate">até</label><input type="date" id="cadastro_ate" class="form-control"></div></div>
                                <div class="col-12 col-md-6"><div class="form-group"><label for="filial">Empresa</label><select id="filial" class="form-control"><option value="">Todas</option></select></div></div>
                            </div>
                            <div class="row">
                                <?= $busca('regiao', 'Região', 'col-12 col-md-6', 'Todas') ?>
                                <?= $busca('subregiao', 'Sub-região', 'col-12 col-md-6', 'Todas') ?>
                                <?= $busca('transportadora_filtro', 'Transportadora do pedido', 'col-12 col-md-6', 'Todas') ?>
                                <div class="col-12 col-md-6"><div class="form-group"><label for="texto_pedidos">Cliente, pedido ou região</label><input type="search" id="texto_pedidos" class="form-control" autocomplete="off"></div></div>
                            </div>
                            <div class="d-flex flex-wrap align-items-center mb-3">
                                <button type="button" class="btn btn-outline-primary ml-auto" id="btn_buscar_pedidos"><i class="fas fa-search mr-1"></i> Buscar pedidos</button>
                            </div>
                            <div class="totais-mapa mb-2" id="totais_pedidos" aria-live="polite"></div>
                            <div class="table-responsive mb-3" style="max-height: 32rem">
                                <table class="table table-sm grid-padrao mb-0" id="tabela_pedidos">
                                    <thead><tr>
                                        <th style="width:2.5rem"><div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="marcar_todos"><label class="custom-control-label" for="marcar_todos"><span class="sr-only">Marcar todos</span></label></div></th>
                                        <th>Empresa</th><th>Pedido</th><th>Cadastro</th><th>Cliente</th><th class="text-right">Peso (kg)</th><th class="text-right">Total</th>
                                    </tr></thead>
                                    <tbody id="lista_pedidos"></tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="col-12 col-xl-4">
                    <div class="card">
                        <div class="card-header"><h2 class="card-title">Ordem de entrega</h2></div>
                        <div class="card-body">
                            <p class="ajuda mt-0">Os pedidos marcados entram no fim da lista. Use as setas para mudar a ordem; ela sai na impressão "na ordem de entrega".</p>
                            <div class="table-responsive" style="max-height: 32rem">
                                <table class="table table-sm mb-0" id="tabela_ordem">
                                    <tbody id="lista_ordem"></tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="barra-acoes">
                <a href="<?= base_url('general/load_maps' . ($novo ? '' : '/view/' . ($id ?? ''))) ?>" class="btn btn-outline-secondary ml-auto">Cancelar</a>
                <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
