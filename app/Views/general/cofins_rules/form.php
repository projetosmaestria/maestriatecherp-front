<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$novo = $method == 'create';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova regra de Cofins, PIS/Pasep e CSLL', 'edit' => 'Alterar regra de Cofins, PIS/Pasep e CSLL', 'view' => 'Regra de Cofins, PIS/Pasep e CSLL'][$method] ?? '';

/** Select vazio que o JS preenche com as opções da API (GET /regra_cofins/filtros). */
$select = fn(string $id, string $rotulo, string $classe = 'col-12 col-md-4', string $extra = '') => '<div class="' . $classe . '"><div class="form-group">
    <label for="' . $id . '">' . $rotulo . '</label>
    <select id="' . $id . '" class="form-control" ' . $extra . ' ' . $bloqueio . '></select>
</div></div>';

/** Lista específica (produtos, serviços, CFOP, transações): contagem, botão Adicionar e a tabela de itens. */
$lista = fn(string $id, string $botao) => '<div class="lista-regra" id="parte_' . $id . '">
    <div class="d-flex justify-content-between align-items-center mb-1">
        <span class="small text-muted" id="qtd_' . $id . '"></span>
        ' . ($leitura ? '' : '<button type="button" class="btn btn-sm btn-outline-primary btn-adicionar" data-lista="' . $id . '"><i class="fas fa-plus mr-1"></i> ' . $botao . '</button>') . '
    </div>
    <div class="table-responsive mb-3"><table class="table table-sm grid-padrao itens-regra mb-0"><tbody id="lista_' . $id . '"></tbody></table></div>
</div>';

/** Interruptor (custom-switch). `coluna` = coluna do banco: some quando o banco não tem (data-coluna). */
$chave = fn(string $id, string $rotulo, string $coluna = '', bool $marcado = false) => '<div class="custom-control custom-switch mb-2"' . ($coluna ? ' data-coluna="' . $coluna . '"' : '') . '>
    <input type="checkbox" class="custom-control-input" id="' . $id . '" ' . ($marcado ? 'checked' : '') . ' ' . $bloqueio . '>
    <label class="custom-control-label" for="' . $id . '">' . $rotulo . '</label>
</div>';

/** PIS/Pasep ou Cofins: alíquota, CST, o que entra na base, se soma no total e a justificativa. */
$contribuicao = fn(string $p, string $nome, string $sufixo) => '<div class="card" id="card_' . $p . '">
    <div class="card-header"><h2 class="card-title">' . $nome . '</h2></div>
    <div class="card-body pb-1">
        <div class="row">
            <div class="col-6 col-md-3"><div class="form-group">
                <label for="' . $p . '_aliquota">Alíquota (%)</label>
                <input type="text" id="' . $p . '_aliquota" class="form-control text-right campo-curto" inputmode="decimal" placeholder="0,00" ' . $bloqueio . '>
            </div></div>
            <div class="col-12 col-md-9"><div class="form-group">
                <label for="' . $p . '_cst">CST</label>
                <select id="' . $p . '_cst" class="form-control" ' . $bloqueio . '></select>
            </div></div>
        </div>
        <div class="row">
            <div class="col-12 col-lg-6">
                <p class="small text-muted mb-1">Entram na base de cálculo</p>
                ' . $chave($p . '_icms_na_base', 'Valor do ICMS', 'INCIDENCIA_' . $sufixo, true) . '
                ' . $chave($p . '_ipi_na_base', 'Valor do IPI', 'INCIDENCIA_IPI_' . $sufixo, true) . '
                ' . $chave($p . '_ii_na_base', 'Valor do II (importação)', 'INCIDENCIA_II_' . $sufixo, true) . '
                ' . $chave($p . '_outras_na_base', 'Outras despesas', 'INCIDENCIA_OUTRAS_' . $sufixo, true) . '
            </div>
            <div class="col-12 col-lg-6">
                <p class="small text-muted mb-1">Ajustes</p>
                ' . $chave($p . '_subtrair_st', 'Subtrair o ICMS ST da base', 'SUBTRAIR_ICMSST_BASE_' . $sufixo) . '
                ' . $chave($p . '_somar_total', 'Somar ' . ($p === 'pis' ? 'o PIS' : 'a Cofins') . ' no total da venda', 'SOMAR_' . $sufixo . '_TOTAL_NOTA_FISCAL') . '
            </div>
        </div>
        <div class="form-group mt-2">
            <label for="' . $p . '_justificativa">Justificativa da alíquota, incidência ou diferimento</label>
            <textarea id="' . $p . '_justificativa" class="form-control" rows="2" maxlength="5000" ' . $bloqueio . '></textarea>
        </div>
    </div>
</div>';
?>

<style>
    .prioridade-regra { display: inline-flex; align-items: center; justify-content: center; width: 1.6rem; height: 1.6rem; border-radius: 50%; font-weight: 600; font-size: .8rem; }
    .prioridade-1 { background: #fde8e8; color: #b42318; }
    .prioridade-2 { background: #fff4e0; color: #9a5b00; }
    .prioridade-3 { background: #e8f1fb; color: #1d5fa8; }
    .prioridade-4 { background: #eef0f2; color: #5f6b76; }
    .itens-regra td { vertical-align: middle; }
    .ufs-destino { display: grid; grid-template-columns: repeat(auto-fill, minmax(4.2rem, 1fr)); gap: .1rem .5rem; }
    .tipos-produto { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: .15rem 1rem; }
    .campo-curto { max-width: 12rem; }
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
    <?= bloqueio_permissao('355.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('355.02', 'data-aviso-copiar') ?> <?= bloqueio_permissao('355.04', 'data-aviso-excluir') ?>>
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <div class="card">
                <div class="card-header"><h2 class="card-title">Regra</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-8">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" id="descricao" class="form-control" maxlength="100" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <?= $select('tipo_trans', 'Tipo de transação', 'col-12 col-sm-6 col-lg-4') ?>
                    </div>
                    <p class="ajuda mt-0" id="ajuda_prioridade"></p>
                </div>
            </div>

            <div class="row">
                <div class="col-12 col-xl-5">
                    <div class="card">
                        <div class="card-header"><h2 class="card-title">Emitente</h2></div>
                        <div class="card-body pb-1">
                            <div class="row">
                                <?= $select('origem', 'Origem', 'col-12 col-md-6') ?>
                                <?= $select('regime_emit', 'Regime tributário', 'col-12 col-md-6') ?>
                                <?= $select('ativ_emit', 'Tipo de empresa', 'col-12 col-md-6') ?>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="col-12 col-xl-7">
                    <div class="card">
                        <div class="card-header"><h2 class="card-title">Destinatário</h2></div>
                        <div class="card-body pb-1">
                            <div class="row">
                                <?= $select('destino', 'Destino', 'col-12 col-md-4') ?>
                                <?= $select('pessoa', 'Pessoa', 'col-12 col-md-4') ?>
                                <?= $select('consum_final', 'Consumidor final', 'col-12 col-md-4') ?>
                                <?= $select('sufr_dest', 'SUFRAMA', 'col-12 col-md-4') ?>
                                <?= $select('ativ_dest', 'Tipo de empresa', 'col-12 col-md-4') ?>
                                <?= $select('regime_dest', 'Regime tributário', 'col-12 col-md-4') ?>
                            </div>
                            <div id="parte_ufs">
                                <div class="custom-control custom-switch mb-2">
                                    <input type="checkbox" class="custom-control-input" id="todas_ufs" <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="todas_ufs">Todas as UFs</label>
                                </div>
                                <div class="ufs-destino mb-3" id="ufs_destino"></div>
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
                </div>
            </div>

            <div class="row">
                <div class="col-12 col-xl-6">
                    <div class="card">
                        <div class="card-header"><h2 class="card-title">CFOP</h2></div>
                        <div class="card-body pb-1">
                            <div class="row">
                                <?= $select('aplic_cfop', 'Tipo de aplicação', 'col-12') ?>
                            </div>
                            <p class="ajuda mt-0" id="ajuda_cfop"></p>
                            <?= $lista('cfop', 'Adicionar regra de CFOP') ?>
                        </div>
                    </div>
                </div>
                <div class="col-12 col-xl-6">
                    <div class="card">
                        <div class="card-header"><h2 class="card-title">Transações</h2></div>
                        <div class="card-body pb-1">
                            <div class="row">
                                <?= $select('aplic_trans', 'Tipo de aplicação', 'col-12') ?>
                            </div>
                            <p class="ajuda mt-0" id="ajuda_trans"></p>
                            <?= $lista('trans', 'Adicionar transação') ?>
                            <p class="ajuda" id="aviso_trans_ocultas" style="display:none"></p>
                        </div>
                    </div>
                </div>
            </div>

            <div class="row">
                <div class="col-12 col-xl-6"><?= $contribuicao('pis', 'PIS/Pasep', 'PIS') ?></div>
                <div class="col-12 col-xl-6"><?= $contribuicao('cofins', 'Cofins', 'COFINS') ?></div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">CSLL, frete e retenção</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="csll_aliquota">Alíquota da CSLL (%)</label>
                                <input type="text" id="csll_aliquota" class="form-control text-right campo-curto" inputmode="decimal" placeholder="0,00" <?= $bloqueio ?>>
                                <div class="ajuda">O cálculo só usa a CSLL nos serviços.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-9">
                            <div class="form-group">
                                <label for="csll_justificativa">Justificativa da CSLL</label>
                                <textarea id="csll_justificativa" class="form-control" rows="2" maxlength="5000" <?= $bloqueio ?>></textarea>
                            </div>
                        </div>
                    </div>
                    <?= $chave('totaliza_csll', 'Totalizar o PIS e a Cofins na CSLL', 'TOTALIZA_EM_CSLL') ?>
                    <?= $chave('frete_base', 'Frete, seguro e outras despesas na base', '', true) ?>
                    <div class="row align-items-end mt-2" id="parte_retencao">
                        <div class="col-12 col-md-5">
                            <?= $chave('reter', 'Reter PIS, Cofins e CSLL') ?>
                        </div>
                        <div class="col-6 col-md-4">
                            <div class="form-group">
                                <label for="valor_minimo_retencao">Em faturamentos acima de (R$)</label>
                                <input type="text" id="valor_minimo_retencao" class="form-control text-right campo-curto" inputmode="decimal" placeholder="0,00" <?= $bloqueio ?>>
                            </div>
                        </div>
                    </div>
                    <p class="ajuda mt-0" id="ajuda_retencao"></p>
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
                    <a href="<?= base_url('general/cofins_rules') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-light border dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_regra"></div>
                    </div>
                    <a <?= bloqueio_permissao('355.03') ?> href="<?= base_url('general/cofins_rules/edit/' . ($id ?? '')) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Alterar</a>
                <?php else: ?>
                    <?php if ($novo): ?>
                        <button type="button" class="btn btn-outline-secondary mr-auto" id="btn_copiar_regra"><i class="fas fa-copy mr-1"></i> Copiar de outra regra</button>
                    <?php endif ?>
                    <a href="<?= base_url('general/cofins_rules' . ($novo ? '' : '/view/' . ($id ?? ''))) ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_simular_regra" class="btn btn-outline-primary d-none"><i class="fas fa-calculator mr-1"></i> Simular</button>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
