<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$novo = $method == 'create';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova regra de IBS e CBS', 'edit' => 'Alterar regra de IBS e CBS', 'view' => 'Regra de IBS e CBS'][$method] ?? '';

/** Select vazio que o JS preenche com as opções da API (GET /regra_ibscbs/filtros). */
$select = fn(string $id, string $rotulo, string $classe = 'col-12 col-md-4', string $extra = '') => '<div class="' . $classe . '"><div class="form-group">
    <label for="' . $id . '">' . $rotulo . '</label>
    <select id="' . $id . '" class="form-control" ' . $extra . ' ' . $bloqueio . '></select>
</div></div>';

/** Lista específica: contagem, botão Adicionar (ou o menu dos serviços) e a tabela de itens. */
$lista = fn(string $id, string $botao, string $menu = '') => '<div class="lista-regra" id="parte_' . $id . '">
    <div class="d-flex justify-content-between align-items-center mb-1">
        <span class="small text-muted" id="qtd_' . $id . '"></span>
        ' . ($leitura ? '' : ($menu ?: '<button type="button" class="btn btn-sm btn-outline-primary btn-adicionar" data-lista="' . $id . '"><i class="fas fa-plus mr-1"></i> ' . $botao . '</button>')) . '
    </div>
    <div class="table-responsive mb-3"><table class="table table-sm grid-padrao itens-regra mb-0"><tbody id="lista_' . $id . '"></tbody></table></div>
</div>';

/** Grade de UFs (checkboxes que o JS monta). */
$ufs = fn(string $id, string $rotulo, bool $todas = true) => '<div class="form-group">
    <div class="d-flex flex-wrap align-items-center mb-1" style="gap:1rem">
        <span class="font-weight-bold small">' . $rotulo . '</span>
        ' . ($todas ? '<div class="custom-control custom-switch"><input type="checkbox" class="custom-control-input todas-ufs" id="todas_' . $id . '" data-grade="' . $id . '" ' . $bloqueio . '><label class="custom-control-label" for="todas_' . $id . '">Todas as UFs</label></div>' : '') . '
    </div>
    <div class="ufs-grade" id="' . $id . '"></div>
</div>';

$menuServicos = '<div class="btn-group">
    <button type="button" class="btn btn-sm btn-outline-primary dropdown-toggle" data-toggle="dropdown" data-lista="serv" aria-expanded="false"><i class="fas fa-plus mr-1"></i> Adicionar</button>
    <div class="dropdown-menu dropdown-menu-right">
        <a href="#" class="dropdown-item btn-adicionar" data-lista="serv" data-tipo="S" onclick="return false">Serviço do cadastro</a>
        <a href="#" class="dropdown-item btn-adicionar" data-lista="serv" data-tipo="I" onclick="return false">Item da lista de serviços (LC 116)</a>
        <a href="#" class="dropdown-item btn-adicionar" data-lista="serv" data-tipo="B" onclick="return false">NBS</a>
    </div>
</div>';
?>

<style>
    .prioridade-regra { display: inline-flex; align-items: center; justify-content: center; width: 1.6rem; height: 1.6rem; border-radius: 50%; font-weight: 600; font-size: .8rem; }
    .prioridade-0 { background: #eef2f6; color: #475467; }
    .prioridade-1 { background: #fde8e8; color: #b42318; }
    .prioridade-2 { background: #fff4e0; color: #9a5b00; }
    .prioridade-3 { background: #e8f1fb; color: #1d5fa8; }
    .prioridade-4 { background: #f2f4f7; color: #667085; }
    .itens-regra td { vertical-align: middle; }
    .ufs-grade { display: grid; grid-template-columns: repeat(auto-fill, minmax(4.2rem, 1fr)); gap: .1rem .5rem; }
    .origens-grade { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: .15rem 1rem; }
    .tipos-produto { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: .15rem 1rem; }
    .tela .obrigatorio::after { content: " *"; color: #d33; }
    .tabela-tributos th, .tabela-tributos td { vertical-align: middle; }
    .tabela-tributos input[type=text] { max-width: 8rem; margin-left: auto; }
    .tabela-tributos .efetiva { font-weight: 600; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div><h1><?= $titulo ?> <small class="text-muted" id="titulo_codigo"></small></h1></div>
            <div class="tela-acoes" id="selos_regra"></div>
        </div>
    </div>
</div>

<div class="content tela" data-modo="<?= esc($method) ?>" data-id="<?= esc($id ?? '') ?>" data-copiar="<?= (int) ($copiar ?? 0) ?>"
    <?= bloqueio_permissao('716.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('716.02', 'data-aviso-copiar') ?> <?= bloqueio_permissao('716.04', 'data-aviso-excluir') ?>>
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <div class="card">
                <div class="card-header"><h2 class="card-title">Regra</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" id="descricao" class="form-control" maxlength="100" autocomplete="off" placeholder="Ex.: VENDA DE PRODUTOS" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-sm-6 col-lg-3" id="campo_documento">
                            <div class="form-group">
                                <label for="documento">Documento fiscal</label>
                                <select id="documento" class="form-control" data-segmentos <?= $novo ? '' : 'disabled' ?>>
                                    <option value="NFE" selected>NF-e</option>
                                    <option value="CTE">CT-e</option>
                                </select>
                                <div class="ajuda" id="ajuda_documento"></div>
                            </div>
                        </div>
                        <?= $select('empresa', 'Empresa', 'col-12 col-sm-6 col-lg-3') ?>
                    </div>
                    <div class="row so-nfe">
                        <?= $select('tipo_transacao', 'Tipo de transação', 'col-12 col-sm-6 col-lg-3') ?>
                        <div class="col-12 col-sm-6 col-lg-9 d-flex align-items-center">
                            <div class="custom-control custom-switch mb-3">
                                <input type="checkbox" class="custom-control-input" id="inverter" <?= $bloqueio ?>>
                                <label class="custom-control-label" for="inverter">Inverter emitente e destinatário (a condição do emitente vale para quem recebe; ex.: compras)</label>
                            </div>
                        </div>
                    </div>
                    <p class="ajuda mt-0 so-nfe" id="ajuda_prioridade"></p>
                </div>
            </div>

            <div class="row so-nfe">
                <div class="col-12 col-xl-6">
                    <div class="card">
                        <div class="card-header"><h2 class="card-title" id="titulo_emitente">Emitente</h2></div>
                        <div class="card-body pb-1">
                            <div class="row">
                                <?= $select('uf_emitente', 'UF', 'col-12 col-md-6') ?>
                                <?= $select('regime_emitente', 'Regime tributário', 'col-12 col-md-6') ?>
                                <?= $select('suframa_emitente', 'SUFRAMA', 'col-12 col-md-6') ?>
                                <?= $select('atividade_emitente', 'Tipo de empresa', 'col-12 col-md-6') ?>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="col-12 col-xl-6">
                    <div class="card">
                        <div class="card-header"><h2 class="card-title" id="titulo_destinatario">Destinatário</h2></div>
                        <div class="card-body pb-1">
                            <div class="row">
                                <?= $select('contribuinte', 'Contribuinte', 'col-12 col-md-6') ?>
                                <?= $select('consumidor_final', 'Consumidor final', 'col-12 col-md-6') ?>
                                <?= $select('regime_destinatario', 'Regime tributário', 'col-12 col-md-6') ?>
                                <?= $select('suframa_destinatario', 'SUFRAMA', 'col-12 col-md-6') ?>
                                <?= $select('atividade_destinatario', 'Tipo de empresa', 'col-12 col-md-6') ?>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card so-nfe">
                <div class="card-header"><h2 class="card-title">UFs e cidades do destinatário</h2></div>
                <div class="card-body pb-1">
                    <?= $ufs('ufs_destino', 'UFs') ?>
                    <p class="ajuda mt-0" id="ajuda_uf_cabecalho"></p>
                    <div class="row">
                        <?= $select('aplic_local', 'Cidades', 'col-12 col-md-6') ?>
                    </div>
                    <?= $lista('local', 'Adicionar cidade') ?>
                </div>
            </div>

            <div class="card so-nfe">
                <div class="card-header"><h2 class="card-title">Origem da mercadoria</h2></div>
                <div class="card-body pb-1">
                    <div class="custom-control custom-switch mb-2">
                        <input type="checkbox" class="custom-control-input" id="todas_origens" <?= $bloqueio ?>>
                        <label class="custom-control-label" for="todas_origens">Todas as origens</label>
                    </div>
                    <div class="origens-grade mb-3" id="origens"></div>
                </div>
            </div>

            <div class="card so-nfe">
                <div class="card-header"><h2 class="card-title">Transações</h2></div>
                <div class="card-body pb-1">
                    <div class="row"><?= $select('aplic_trans', 'Tipo de aplicação', 'col-12 col-md-6') ?></div>
                    <?= $lista('trans', 'Adicionar transação') ?>
                    <p class="ajuda" id="aviso_trans_ocultas" style="display:none"></p>
                </div>
            </div>

            <div class="card so-nfe">
                <div class="card-header"><h2 class="card-title">Produtos</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <?= $select('aplic_prod', 'Tipo de aplicação', 'col-12 col-lg-7') ?>
                        <?= $select('lista_produto', 'Específica por', 'col-12 col-lg-5') ?>
                    </div>
                    <div class="alert alert-warning py-2 small" id="aviso_lista_produto">Este banco ainda não grava listas de grupos ou de CEST (falta o ajuste <code>script_itens_regra_ibscbs_tipo.sql</code>). Use produtos ou classificações fiscais, ou peça o ajuste ao suporte.</div>
                    <?= $lista('prod', 'Adicionar') ?>
                    <div id="parte_condicional">
                        <div class="row" id="campos_condicional"></div>
                        <label class="small obrigatorio mb-1">Tipos de produto</label>
                        <div class="tipos-produto mb-3" id="tipos_produto"></div>
                    </div>
                </div>
            </div>

            <div class="card so-nfe" id="card_servicos">
                <div class="card-header"><h2 class="card-title">Serviços</h2></div>
                <div class="card-body pb-1">
                    <div class="row"><?= $select('aplic_serv', 'Tipo de aplicação', 'col-12 col-lg-7') ?></div>
                    <?= $lista('serv', 'Adicionar', $menuServicos) ?>
                </div>
            </div>

            <div class="card so-nfe">
                <div class="card-header"><h2 class="card-title">Atividades (CNAE) do cliente</h2></div>
                <div class="card-body pb-1">
                    <div class="row"><?= $select('aplic_ativ', 'Tipo de aplicação', 'col-12 col-md-6') ?></div>
                    <?= $lista('ativ', 'Adicionar CNAE') ?>
                </div>
            </div>

            <div class="card so-cte">
                <div class="card-header"><h2 class="card-title">Transporte (CT-e)</h2></div>
                <div class="card-body pb-1">
                    <div class="row"><?= $select('contribuinte_cte', 'Destinatário contribuinte', 'col-12 col-md-6') ?></div>
                    <?= $ufs('ufs_origem_cte', 'UFs de origem', false) ?>
                    <?= $ufs('ufs_destino_cte', 'UFs de destino', false) ?>
                    <p class="ajuda mt-0">A regra vale para o transporte que sai de uma das UFs de origem e chega em uma das UFs de destino.</p>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Tributação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <?= $select('cst', 'CST do IBS e da CBS', 'col-12 col-lg-5') ?>
                        <?= $select('classificacao', 'Classificação tributária', 'col-12 col-lg-7') ?>
                    </div>
                    <p class="ajuda mt-0" id="ajuda_classificacao"></p>
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao tabela-tributos mb-2">
                            <thead><tr><th>Tributo</th><th class="text-right">Alíquota (%)</th><th class="text-right">Redução (%)</th><th class="text-right">Alíquota efetiva (%)</th><th class="text-right">Diferimento (%)</th><th class="text-center">Devolução de tributo</th></tr></thead>
                            <tbody id="tributos"></tbody>
                        </table>
                    </div>
                    <p class="ajuda mt-0">A alíquota efetiva é a alíquota menos a redução; o cálculo da nota usa a mesma conta.</p>
                </div>
            </div>

            <div class="card" id="card_regular">
                <div class="card-header"><h2 class="card-title">Tributação regular</h2></div>
                <div class="card-body pb-1">
                    <p class="ajuda mt-0">A classificação escolhida exige a tributação regular (grupo gTribRegular da NF-e): a tributação que valeria sem o benefício.</p>
                    <div class="row">
                        <?= $select('cst_regular', 'CST regular', 'col-12 col-lg-5') ?>
                        <?= $select('classificacao_regular', 'Classificação tributária regular', 'col-12 col-lg-7') ?>
                    </div>
                    <div class="row">
                        <div class="col-6 col-md-4"><div class="form-group"><label for="regular_ibs_estadual">IBS estadual (%)</label><input type="text" id="regular_ibs_estadual" class="form-control text-right" inputmode="decimal" placeholder="0,00" <?= $bloqueio ?>></div></div>
                        <div class="col-6 col-md-4"><div class="form-group"><label for="regular_ibs_municipal">IBS municipal (%)</label><input type="text" id="regular_ibs_municipal" class="form-control text-right" inputmode="decimal" placeholder="0,00" <?= $bloqueio ?>></div></div>
                        <div class="col-6 col-md-4"><div class="form-group"><label for="regular_cbs">CBS (%)</label><input type="text" id="regular_cbs" class="form-control text-right" inputmode="decimal" placeholder="0,00" <?= $bloqueio ?>></div></div>
                    </div>
                </div>
            </div>

            <?php if (!$leitura): ?>
                <?= $this->include('includes/regra_imposto_vigencia') ?>
            <?php endif ?>

            <?php if (!$novo): ?>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/ibs_cbs_rules') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-light border dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_regra"></div>
                    </div>
                    <a <?= bloqueio_permissao('716.03') ?> href="<?= base_url('general/ibs_cbs_rules/edit/' . ($id ?? '')) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Alterar</a>
                <?php else: ?>
                    <?php if ($novo): ?>
                        <button type="button" class="btn btn-outline-secondary mr-auto" id="btn_copiar_regra"><i class="fas fa-copy mr-1"></i> Copiar de outra regra</button>
                    <?php endif ?>
                    <a href="<?= base_url('general/ibs_cbs_rules' . ($novo ? '' : '/view/' . ($id ?? ''))) ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_simular_regra" class="btn btn-outline-primary d-none"><i class="fas fa-calculator mr-1"></i> Simular</button>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
