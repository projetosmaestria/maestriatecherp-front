<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$novo = $method == 'create';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova regra de CFOP', 'edit' => 'Alterar regra de CFOP', 'view' => 'Regra de CFOP'][$method] ?? '';

/** Select vazio que o JS preenche com as opções da API (GET /regra_cfop/filtros). */
$select = fn(string $id, string $rotulo, string $classe = 'col-12 col-md-4', string $extra = '') => '<div class="' . $classe . '"><div class="form-group">
    <label for="' . $id . '">' . $rotulo . '</label>
    <select id="' . $id . '" class="form-control" ' . $extra . ' ' . $bloqueio . '></select>
</div></div>';

/** Chave liga/desliga. */
$chave = fn(string $id, string $rotulo) => '<div class="custom-control custom-switch mb-2">
    <input type="checkbox" class="custom-control-input" id="' . $id . '" ' . $bloqueio . '>
    <label class="custom-control-label" for="' . $id . '">' . $rotulo . '</label>
</div>';

/** Lista específica (produtos, serviços): contagem, botão Adicionar e a tabela de itens. */
$lista = fn(string $id, string $botao) => '<div class="lista-regra" id="parte_' . $id . '">
    <div class="d-flex justify-content-between align-items-center mb-1">
        <span class="small text-muted" id="qtd_' . $id . '"></span>
        ' . ($leitura ? '' : '<button type="button" class="btn btn-sm btn-outline-primary btn-adicionar" data-lista="' . $id . '"><i class="fas fa-plus mr-1"></i> ' . $botao . '</button>') . '
    </div>
    <div class="table-responsive mb-3"><table class="table table-sm grid-padrao itens-regra mb-0"><tbody id="lista_' . $id . '"></tbody></table></div>
</div>';
?>

<style>
    .prioridade-regra { display: inline-flex; align-items: center; justify-content: center; width: 1.6rem; height: 1.6rem; border-radius: 50%; font-weight: 600; font-size: .8rem; }
    .prioridade-1 { background: #fde8e8; color: #b42318; }
    .prioridade-2 { background: #fff4e0; color: #9a5b00; }
    .prioridade-3 { background: #e8f1fb; color: #1d5fa8; }
    .prioridade-4 { background: #eef0f2; color: #4b5563; }
    .itens-regra td { vertical-align: middle; }
    .tipos-produto { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: .15rem 1rem; }
    .tela .obrigatorio::after { content: " *"; color: #d33; }
    .cfop-prefixo { font-variant-numeric: tabular-nums; min-width: 2.6rem; justify-content: center; }
    #cfop { font-variant-numeric: tabular-nums; letter-spacing: .05em; }
    .cfops-gerados .badge { font-size: .85rem; font-variant-numeric: tabular-nums; }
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
    <?= bloqueio_permissao('036.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('036.02', 'data-aviso-copiar') ?> <?= bloqueio_permissao('036.04', 'data-aviso-excluir') ?>>
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <div class="alert alert-warning py-2 small d-none" id="aviso_outro_sentido"></div>
            <div class="card">
                <div class="card-header"><h2 class="card-title">Regra</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <?= $select('ent_sai', '<span class="obrigatorio">Entrada/saída</span>', 'col-6 col-md-3 col-xl-2') ?>
                        <div class="col-6 col-md-3 col-xl-2">
                            <div class="form-group">
                                <label for="cfop" class="obrigatorio">CFOP</label>
                                <div class="input-group">
                                    <div class="input-group-prepend"><span class="input-group-text cfop-prefixo" id="cfop_prefixo">_.</span></div>
                                    <input type="text" id="cfop" class="form-control" maxlength="5" inputmode="numeric" autocomplete="off" placeholder="102" <?= $bloqueio ?>>
                                </div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-xl-8">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" id="descricao" class="form-control" maxlength="350" autocomplete="off" placeholder="Ex.: VENDA DE MERCADORIA ADQUIRIDA DE TERCEIROS" <?= $bloqueio ?>>
                            </div>
                        </div>
                    </div>
                    <p class="ajuda mt-0 cfops-gerados" id="cfops_gerados"></p>
                    <div class="row">
                        <div class="col-12 col-md-6"><?= $chave('ativo', 'Ativa (só as regras ativas entram no cálculo)') ?></div>
                        <div class="col-12 col-md-6"><?= $chave('inventario', 'Considerar no inventário') ?></div>
                    </div>
                    <div class="form-group">
                        <label for="aplicacao">Aplicação <span class="text-muted small">(quando usar este CFOP; texto de consulta)</span></label>
                        <textarea id="aplicacao" class="form-control" rows="3" maxlength="65000" <?= $bloqueio ?>></textarea>
                    </div>
                    <p class="ajuda mt-0" id="ajuda_prioridade"></p>
                </div>
            </div>

            <div class="row">
                <div class="col-12 col-xl-4">
                    <div class="card">
                        <div class="card-header"><h2 class="card-title">Operação</h2></div>
                        <div class="card-body pb-1">
                            <div class="row">
                                <?= $select('substituicao', 'Substituição tributária', 'col-12 col-md-6 col-xl-12') ?>
                                <?= $select('dominio', 'Domínio', 'col-12 col-md-6 col-xl-12') ?>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="col-12 col-xl-4">
                    <div class="card">
                        <div class="card-header"><h2 class="card-title">Emitente</h2></div>
                        <div class="card-body pb-1">
                            <div class="row"><?= $select('atividade_emitente', 'Tipo de empresa', 'col-12') ?></div>
                        </div>
                    </div>
                </div>
                <div class="col-12 col-xl-4">
                    <div class="card">
                        <div class="card-header"><h2 class="card-title">Destinatário</h2></div>
                        <div class="card-body pb-1">
                            <div class="row">
                                <?= $select('contribuinte', 'Contribuinte', 'col-6') ?>
                                <?= $select('suframa', 'SUFRAMA', 'col-6') ?>
                                <?= $select('atividade_destinatario', 'Tipo de empresa', 'col-12') ?>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Produtos</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <?= $select('aplic_prod', 'Tipo de aplicação', 'col-12 col-lg-7') ?>
                        <?= $select('lista_produto', 'Específica por', 'col-12 col-lg-5') ?>
                    </div>
                    <?= $lista('prod', 'Adicionar') ?>
                    <div id="parte_condicional">
                        <div class="row" id="campos_condicional"></div>
                        <label class="small obrigatorio mb-1">Tipos de produto</label>
                        <div class="tipos-produto mb-3" id="tipos_produto"></div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Serviços</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <?= $select('aplic_serv', 'Tipo de aplicação', 'col-12 col-lg-7') ?>
                        <?= $select('lista_servico', 'Específica por', 'col-12 col-lg-5') ?>
                    </div>
                    <?= $lista('serv', 'Adicionar') ?>
                    <p class="ajuda mt-0">Item sem produto nem serviço cadastrado (ex.: descrição livre) usa só a regra que não se aplica a produtos nem a serviços.</p>
                </div>
            </div>

            <?php if (!$leitura): ?>
                <?= $this->include('includes/regra_imposto_vigencia') ?>
            <?php endif ?>

            <?php if (!$novo): ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Transações que usam esta regra</h2></div>
                    <div class="card-body pb-1">
                        <p class="ajuda mt-0">As transações escolhem até 8 regras de CFOP no cadastro da transação. Regra listada em transação não pode ser excluída nem trocar de entrada para saída.</p>
                        <div class="table-responsive mb-3"><table class="table table-sm grid-padrao mb-0"><tbody id="lista_transacoes"></tbody></table></div>
                    </div>
                </div>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/cfop_rules') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-light border dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_regra"></div>
                    </div>
                    <a <?= bloqueio_permissao('036.03') ?> href="<?= base_url('general/cfop_rules/edit/' . ($id ?? '')) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Alterar</a>
                <?php else: ?>
                    <?php if ($novo): ?>
                        <button type="button" class="btn btn-outline-secondary mr-auto" id="btn_copiar_regra"><i class="fas fa-copy mr-1"></i> Copiar de outra regra</button>
                    <?php endif ?>
                    <a href="<?= base_url('general/cfop_rules' . ($novo ? '' : '/view/' . ($id ?? ''))) ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_simular_regra" class="btn btn-outline-primary d-none"><i class="fas fa-calculator mr-1"></i> Simular</button>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
