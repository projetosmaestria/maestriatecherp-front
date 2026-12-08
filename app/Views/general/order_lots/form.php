<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$novo = $method == 'create';
$titulo = $novo ? 'Novo lote de pedidos' : 'Alterar lote de pedidos';

/** Campo com busca (entregador, motorista, responsável, vendedor, setor, região): texto só de leitura + lupa + limpar. */
$busca = fn(string $id, string $rotulo, string $classe = 'col-12 col-md-6 col-xl-4', string $placeholder = 'Nenhum') => '<div class="' . $classe . '"><div class="form-group">
    <label for="' . $id . '_texto">' . $rotulo . '</label>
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
    #tabela_pedidos td { vertical-align: middle; }
    #tabela_pedidos tr.no-lote { background: #f3f8ff; }
    .totais-lote { display: flex; flex-wrap: wrap; gap: .5rem 1.5rem; font-size: .9rem; }
    .totais-lote b { font-variant-numeric: tabular-nums; }
    .filtros-pedidos .custom-control { margin-right: 1rem; }
    /* Sub-regiões da região escolhida e grupos da lista de pedidos (região > sub-região) */
    .lista-subregioes { display: flex; flex-wrap: wrap; gap: .25rem 1rem; min-height: calc(1.5em + .75rem + 2px); align-items: center; }
    #tabela_pedidos tr.grupo-pedidos td { background: #eef2f5; font-size: .875rem; border-top: 2px solid #d6dde3; }
    #tabela_pedidos tr.grupo-pedidos.grupo-sub td { background: #f6f8fa; border-top-width: 1px; }
    #tabela_pedidos tr.grupo-pedidos.grupo-sub .grupo-nome { padding-left: 1.25rem; }
    #tabela_pedidos .grupo-numeros { color: #5a6672; margin-left: .5rem; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div><h1><?= $titulo ?> <small class="text-muted" id="titulo_codigo"></small></h1></div>
            <div class="tela-acoes" id="selos_lote"></div>
        </div>
    </div>
</div>

<div class="content tela" data-modo="<?= esc($method) ?>" data-id="<?= esc($id ?? '') ?>">
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <div class="card">
                <div class="card-header"><h2 class="card-title">Lote</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-8">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" id="descricao" class="form-control" maxlength="100" autocomplete="off" placeholder="Ex.: Rota norte - terça">
                            </div>
                        </div>
                        <div class="col-12 col-lg-4">
                            <div class="form-group">
                                <label for="cadastro">Cadastro</label>
                                <input type="text" id="cadastro" class="form-control" disabled>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Entrega</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <?= $busca('entregador', 'Entregador (transportadora)') ?>
                        <?= $busca('motorista', 'Motorista') ?>
                        <?= $busca('responsavel', 'Responsável') ?>
                    </div>
                    <div class="row">
                        <div class="col-6 col-md-3"><div class="form-group"><label for="veiculo_tipo">Tipo do veículo</label><input type="text" id="veiculo_tipo" class="form-control" maxlength="20" placeholder="Ex.: Caminhão"></div></div>
                        <div class="col-6 col-md-3"><div class="form-group"><label for="veiculo_marca">Marca</label><input type="text" id="veiculo_marca" class="form-control" maxlength="20"></div></div>
                        <div class="col-6 col-md-3"><div class="form-group"><label for="veiculo_modelo">Modelo</label><input type="text" id="veiculo_modelo" class="form-control" maxlength="20"></div></div>
                        <div class="col-6 col-md-3"><div class="form-group"><label for="veiculo_placa">Placa</label><input type="text" id="veiculo_placa" class="form-control text-uppercase" maxlength="8" placeholder="ABC1D23" autocomplete="off"></div></div>
                    </div>
                </div>
            </div>

            <div class="card" id="card_pedidos">
                <div class="card-header"><h2 class="card-title">Pedidos do lote</h2></div>
                <div class="card-body pb-1">
                    <div id="aviso_pedidos_travados" class="alert alert-light border d-none mb-3"></div>
                    <div id="parte_busca_pedidos">
                        <div class="filtros-pedidos d-flex flex-wrap align-items-center mb-2">
                            <span class="small text-muted mr-2">Juntar:</span>
                            <div class="custom-control custom-radio"><input type="radio" class="custom-control-input" name="documentos" id="doc_P" value="P" checked><label class="custom-control-label" for="doc_P">Pedidos</label></div>
                            <div class="custom-control custom-radio"><input type="radio" class="custom-control-input" name="documentos" id="doc_O" value="O"><label class="custom-control-label" for="doc_O">Orçamentos em aberto</label></div>
                        </div>
                        <div class="row">
                            <div class="col-6 col-md-3 col-xl-2"><div class="form-group"><label for="cadastro_de">Cadastrados de</label><input type="date" id="cadastro_de" class="form-control"></div></div>
                            <div class="col-6 col-md-3 col-xl-2"><div class="form-group"><label for="cadastro_ate">até</label><input type="date" id="cadastro_ate" class="form-control"></div></div>
                            <div class="col-6 col-md-3 col-xl-2"><div class="form-group"><label for="faturamento_de">Faturados de</label><input type="date" id="faturamento_de" class="form-control"></div></div>
                            <div class="col-6 col-md-3 col-xl-2"><div class="form-group"><label for="faturamento_ate">até</label><input type="date" id="faturamento_ate" class="form-control"></div></div>
                            <div class="col-6 col-md-3 col-xl-2"><div class="form-group"><label for="uf">UF do cliente</label><select id="uf" class="form-control"><option value="">Todas</option></select></div></div>
                            <div class="col-6 col-md-3 col-xl-2"><div class="form-group"><label for="texto_pedidos">Cliente, pedido ou transp.</label><input type="search" id="texto_pedidos" class="form-control" autocomplete="off"></div></div>
                        </div>
                        <div class="row">
                            <?= $busca('vendedor', 'Vendedor', 'col-12 col-md-6 col-xl-4', 'Todos') ?>
                            <?= $busca('setor', 'Setor', 'col-12 col-md-6 col-xl-4', 'Todos') ?>
                            <?= $busca('regiao', 'Região', 'col-12 col-md-6 col-xl-4', 'Todas') ?>
                        </div>
                        <div class="row" id="linha_subregioes">
                            <div class="col-12"><div class="form-group">
                                <label class="d-block mb-1">Sub-regiões <span class="ajuda small text-muted font-weight-normal">— nenhuma marcada = todas as da região</span></label>
                                <div class="lista-subregioes" id="lista_subregioes" role="group" aria-label="Sub-regiões da região"><span class="small text-muted">Escolha a região para dividir o lote pelas sub-regiões dela.</span></div>
                            </div></div>
                        </div>
                        <div class="filtros-pedidos d-flex flex-wrap align-items-center mb-3">
                            <span class="small text-muted mr-2">Além dos aprovados, incluir:</span>
                            <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="sit_EA" value="EA" checked><label class="custom-control-label" for="sit_EA">Em aberto</label></div>
                            <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="sit_FP" value="FP" checked><label class="custom-control-label" for="sit_FP">Faturados parcialmente</label></div>
                            <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="sit_FI" value="FI"><label class="custom-control-label" for="sit_FI">Faturados integralmente</label></div>
                            <span class="small text-muted mx-2">Somente:</span>
                            <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="pronta_entrega"><label class="custom-control-label" for="pronta_entrega">Pronta-entrega</label></div>
                            <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="destacados"><label class="custom-control-label" for="destacados">Destacados</label></div>
                            <div class="custom-control custom-switch ml-auto"><input type="checkbox" class="custom-control-input" id="agrupar_regiao" checked><label class="custom-control-label" for="agrupar_regiao">Agrupar por região / sub-região</label></div>
                            <button type="button" class="btn btn-outline-primary" id="btn_buscar_pedidos"><i class="fas fa-search mr-1"></i> Buscar pedidos</button>
                        </div>
                    </div>
                    <div class="totais-lote mb-2" id="totais_pedidos" aria-live="polite"></div>
                    <div class="table-responsive mb-3" style="max-height: 32rem">
                        <table class="table table-sm grid-padrao mb-0" id="tabela_pedidos">
                            <thead><tr>
                                <th style="width:2.5rem"><div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="marcar_todos"><label class="custom-control-label" for="marcar_todos"><span class="sr-only">Marcar todos</span></label></div></th>
                                <th>Pedido</th><th>Data</th><th>Cliente</th><th>UF</th><th>Região</th><th>Sub-região</th><th>Situação</th><th>Nota</th><th class="text-right">Peso (kg)</th><th class="text-right">Total</th>
                            </tr></thead>
                            <tbody id="lista_pedidos"></tbody>
                        </table>
                    </div>
                </div>
            </div>

            <div class="barra-acoes">
                <a href="<?= base_url('general/order_lots' . ($novo ? '' : '/view/' . ($id ?? ''))) ?>" class="btn btn-outline-secondary ml-auto">Cancelar</a>
                <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
