<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$novo = $method == 'create';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova regra de contribuição previdenciária', 'edit' => 'Alterar regra de contribuição previdenciária', 'view' => 'Regra de contribuição previdenciária'][$method] ?? '';

/** Select vazio que o JS preenche com as opções da API (GET /regra_contribprev/filtros). */
$select = fn(string $id, string $rotulo, string $classe = 'col-12 col-md-4', string $extra = '') => '<div class="' . $classe . '"><div class="form-group">
    <label for="' . $id . '">' . $rotulo . '</label>
    <select id="' . $id . '" class="form-control" ' . $extra . ' ' . $bloqueio . '></select>
</div></div>';

/** Lista específica (produtos, serviços, CNAEs): contagem, botão Adicionar e a tabela de itens. */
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
    <?= bloqueio_permissao('378.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('378.02', 'data-aviso-copiar') ?> <?= bloqueio_permissao('378.04', 'data-aviso-excluir') ?>>
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <div class="alert alert-warning py-2 small d-none" id="aviso_cnae">Esta regra tem o CNAE como "não aplicável" e por isso não entra no cálculo. Escolha CNAE geral ou específico ao salvar.</div>
            <div class="card">
                <div class="card-header"><h2 class="card-title">Regra</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" id="descricao" class="form-control" maxlength="100" autocomplete="off" placeholder="Ex.: CPRB - FABRICAÇÃO DE MÓVEIS" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-4 col-lg-2">
                            <div class="form-group">
                                <label for="aliquota" class="obrigatorio">Alíquota</label>
                                <div class="input-group">
                                    <input type="text" id="aliquota" class="form-control text-right" inputmode="decimal" placeholder="0,00" autocomplete="off" <?= $bloqueio ?>>
                                    <div class="input-group-append"><span class="input-group-text">%</span></div>
                                </div>
                            </div>
                        </div>
                        <div class="col-6 col-md-4 col-lg-2">
                            <div class="form-group">
                                <label for="inicio" class="obrigatorio">Início da vigência</label>
                                <input type="date" id="inicio" class="form-control" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-4 col-lg-2">
                            <div class="form-group">
                                <label for="termino">Término</label>
                                <input type="date" id="termino" class="form-control" <?= $bloqueio ?>>
                            </div>
                        </div>
                    </div>
                    <p class="ajuda mt-0">Vigência da escrituração: a regra vale para as notas emitidas de início a término. Sem término, vale até ser encerrada. Para mudar a alíquota a partir de uma data, informe o término nesta regra e cadastre outra a partir do dia seguinte.</p>
                    <p class="ajuda mt-0" id="ajuda_prioridade"></p>
                </div>
            </div>

            <div class="row">
                <div class="col-12 col-xl-4">
                    <div class="card">
                        <div class="card-header"><h2 class="card-title">Operação</h2></div>
                        <div class="card-body pb-1">
                            <div class="row"><?= $select('tipo_transacao', 'Tipo de transação', 'col-12') ?></div>
                        </div>
                    </div>
                </div>
                <div class="col-12 col-xl-8">
                    <div class="card">
                        <div class="card-header"><h2 class="card-title">Emitente</h2></div>
                        <div class="card-body pb-1">
                            <div class="row">
                                <?= $select('origem', 'Origem', 'col-12 col-md-4') ?>
                                <?= $select('regime', 'Regime tributário', 'col-12 col-md-4') ?>
                                <?= $select('atividade_emitente', 'Tipo de empresa', 'col-12 col-md-4') ?>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Destinatário</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <?= $select('destino', 'Destino', 'col-6 col-md-3') ?>
                        <?= $select('pessoa', 'Pessoa', 'col-6 col-md-3') ?>
                        <?= $select('consumidor_final', 'Consumidor final', 'col-6 col-md-3') ?>
                        <?= $select('atividade_destinatario', 'Tipo de empresa', 'col-6 col-md-3') ?>
                    </div>
                    <p class="ajuda mt-0">Pessoa física é sempre consumidor final.</p>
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
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Atividades (CNAE)</h2></div>
                <div class="card-body pb-1">
                    <div class="row"><?= $select('aplic_ativ', 'Tipo de aplicação', 'col-12 col-lg-7') ?></div>
                    <?= $lista('ativ', 'Adicionar CNAE') ?>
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
                    <a href="<?= base_url('general/social_security_rules') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-light border dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_regra"></div>
                    </div>
                    <a <?= bloqueio_permissao('378.03') ?> href="<?= base_url('general/social_security_rules/edit/' . ($id ?? '')) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Alterar</a>
                <?php else: ?>
                    <?php if ($novo): ?>
                        <button type="button" class="btn btn-outline-secondary mr-auto" id="btn_copiar_regra"><i class="fas fa-copy mr-1"></i> Copiar de outra regra</button>
                    <?php endif ?>
                    <a href="<?= base_url('general/social_security_rules' . ($novo ? '' : '/view/' . ($id ?? ''))) ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_simular_regra" class="btn btn-outline-primary d-none"><i class="fas fa-calculator mr-1"></i> Simular</button>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
