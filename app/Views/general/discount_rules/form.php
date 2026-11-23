<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$novo = $method == 'create';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova regra de desconto', 'edit' => 'Alterar regra de desconto', 'view' => 'Regra de desconto'][$method] ?? '';
?>

<style>
    .prioridade-regra { display: inline-flex; align-items: center; justify-content: center; width: 1.6rem; height: 1.6rem; border-radius: 50%; font-weight: 600; font-size: .8rem; }
    .prioridade-1 { background: #fde8e8; color: #b42318; }
    .prioridade-2 { background: #fff4e0; color: #9a5b00; }
    .prioridade-3 { background: #e8f1fb; color: #1d5fa8; }
    .prioridade-4 { background: #f1f3f5; color: #6b7280; }
    .validade-E { color: #b42318; }
    .itens-regra td { vertical-align: middle; }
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
    <?= bloqueio_permissao('487.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('487.02', 'data-aviso-copiar') ?> <?= bloqueio_permissao('487.04', 'data-aviso-excluir') ?>>
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <div class="card">
                <div class="card-header"><h2 class="card-title">Desconto</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" id="descricao" class="form-control" maxlength="100" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="tipo_desconto">Tipo de desconto</label>
                                <select id="tipo_desconto" class="form-control" data-segmentos <?= $bloqueio ?>>
                                    <option value="PERCENTUAL" selected>Percentual (%)</option>
                                    <option value="VALOR">Valor (R$)</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="valor_desconto" class="obrigatorio" id="rotulo_valor">Desconto (%)</label>
                                <input type="text" id="valor_desconto" class="form-control text-right" inputmode="decimal" placeholder="0,00" <?= $bloqueio ?>>
                            </div>
                        </div>
                    </div>
                    <p class="ajuda mt-0" id="ajuda_prioridade"></p>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Quando aplicar</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="tipo_quantidade">Quantidade do produto na venda</label>
                                <div class="d-flex flex-wrap align-items-center" style="gap:.5rem">
                                    <select id="tipo_quantidade" class="form-control campo-curto" data-segmentos <?= $bloqueio ?>>
                                        <option value="ACIMA" selected>Acima de</option>
                                        <option value="CADA">A cada</option>
                                    </select>
                                    <input type="text" id="quantidade" class="form-control text-right" style="max-width:6rem" inputmode="numeric" maxlength="3" placeholder="0" aria-label="Quantidade de produtos" <?= $bloqueio ?>>
                                    <span class="small text-muted">produto(s)</span>
                                </div>
                                <div class="ajuda" id="ajuda_quantidade"></div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="aplicar_produtos">Aplicar o desconto em</label>
                                <select id="aplicar_produtos" class="form-control" data-segmentos <?= $bloqueio ?>>
                                    <option value="TODOS" selected>Todos os produtos</option>
                                    <option value="ULTIMO">Somente no último produto</option>
                                </select>
                                <div class="ajuda">Todos: cada item do produto na venda recebe o desconto. Somente no último: só o item que completa a quantidade recebe.</div>
                            </div>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="validade">Validade do desconto</label>
                                <div class="d-flex flex-wrap align-items-center" style="gap:.5rem">
                                    <select id="validade" class="form-control campo-curto" data-segmentos <?= $bloqueio ?>>
                                        <option value="INDEFINIDA" selected>Indefinida</option>
                                        <option value="DEFINIDA">Definida</option>
                                    </select>
                                    <input type="date" id="data_validade" class="form-control campo-curto" aria-label="Data de validade" <?= $bloqueio ?>>
                                </div>
                                <div class="ajuda" id="ajuda_validade">Sem data, o desconto vale até a regra ser alterada.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Produtos <small class="text-muted">· em quais produtos o desconto vale</small></h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-7">
                            <div class="form-group">
                                <label for="aplicacao_produto">Tipo de aplicação</label>
                                <select id="aplicacao_produto" class="form-control" <?= $bloqueio ?>>
                                    <option value="E">Específica: só os itens da lista (prioridade 1)</option>
                                    <option value="C">Condicional: produtos que atendem às condições (prioridade 2)</option>
                                    <option value="G" selected>Geral: todos os produtos (prioridade 3)</option>
                                    <option value="N">Não aplicável: regra desligada</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-12 col-lg-5" id="grupo_lista">
                            <div class="form-group">
                                <label for="lista_produto">Específica por</label>
                                <select id="lista_produto" class="form-control" <?= $bloqueio ?>></select>
                            </div>
                        </div>
                    </div>
                    <p class="ajuda mt-0" id="ajuda_aplicacao"></p>

                    <div id="parte_especifica">
                        <div class="d-flex justify-content-between align-items-center mb-1">
                            <span class="small text-muted" id="qtd_itens"></span>
                            <?php if (!$leitura): ?>
                                <button type="button" class="btn btn-sm btn-outline-primary" id="btn_adicionar_item"><i class="fas fa-plus mr-1"></i> Adicionar</button>
                            <?php endif ?>
                        </div>
                        <div class="table-responsive mb-3"><table class="table table-sm grid-padrao itens-regra mb-0"><tbody id="lista_itens"></tbody></table></div>
                    </div>

                    <div id="parte_condicional">
                        <div class="row" id="campos_condicional"></div>
                        <label class="small obrigatorio mb-1">Tipos de produto</label>
                        <div class="tipos-produto mb-3" id="tipos_produto"></div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Empresas</h2></div>
                <div class="card-body pb-1">
                    <div class="form-group">
                        <label for="aplicacao_empresa">Tipo de aplicação</label>
                        <select id="aplicacao_empresa" class="form-control" style="max-width:32rem" data-segmentos <?= $bloqueio ?>>
                            <option value="GERAL" selected>Todas as empresas</option>
                            <option value="ESPECIFICO">Empresas específicas</option>
                        </select>
                    </div>
                    <div id="parte_empresas">
                        <div class="d-flex justify-content-between align-items-center mb-1">
                            <span class="small text-muted" id="qtd_empresas"></span>
                            <?php if (!$leitura): ?>
                                <button type="button" class="btn btn-sm btn-outline-primary" id="btn_adicionar_empresa"><i class="fas fa-plus mr-1"></i> Adicionar empresa</button>
                            <?php endif ?>
                        </div>
                        <div class="table-responsive mb-3"><table class="table table-sm grid-padrao itens-regra mb-0"><tbody id="lista_empresas"></tbody></table></div>
                        <p class="ajuda" id="aviso_empresas_ocultas" style="display:none"></p>
                    </div>
                </div>
            </div>

            <?php if (!$novo): ?>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/discount_rules') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-light border dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_regra"></div>
                    </div>
                    <a <?= bloqueio_permissao('487.03') ?> href="<?= base_url('general/discount_rules/edit/' . ($id ?? '')) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Alterar</a>
                <?php else: ?>
                    <?php if ($novo): ?>
                        <button type="button" class="btn btn-outline-secondary mr-auto" id="btn_copiar_regra"><i class="fas fa-copy mr-1"></i> Copiar de outra regra</button>
                    <?php endif ?>
                    <a href="<?= base_url('general/discount_rules' . ($novo ? '' : '/view/' . ($id ?? ''))) ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
