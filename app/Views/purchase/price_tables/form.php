<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova tabela de preços', 'edit' => 'Editar tabela de preços', 'view' => 'Tabela de preços'][$method] ?? 'Tabela de preços';
$opcoes = function (array $lista) {
    $html = '';
    foreach ($lista as $valor => $nome) {
        $html .= '<option value="' . esc((string) $valor, 'attr') . '">' . esc($nome) . '</option>';
    }
    return $html;
};
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?> <span id="selos_tabela"></span></h1>
            </div>
            <?php if ($method != 'create'): ?>
                <div class="tela-acoes">
                    <div class="btn-group">
                        <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_mais_acoes"></div>
                    </div>
                </div>
            <?php endif ?>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('024.06', 'data-aviso-padrao') ?> <?= bloqueio_permissao('024.07', 'data-aviso-consulta1') ?>
    <?= bloqueio_permissao('024.07', 'data-aviso-consulta2') ?> <?= bloqueio_permissao('024.02', 'data-aviso-duplicar') ?> <?= bloqueio_permissao(['024.03', '009.22'], 'data-aviso-recalculo') ?>>
    <div class="container-fluid">
        <form id="form-tabela-preco" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <!-- Identificação -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Identificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" class="form-control" id="descricao" name="descricao" maxlength="100" autocomplete="off" placeholder="Ex.: Atacado, Varejo, Revenda" <?= $bloqueio ?>>
                                <div class="ajuda">Nome que aparece nas vendas e no cadastro do cliente. Não pode repetir.</div>
                            </div>
                        </div>
                        <div class="col-6 col-md-2">
                            <div class="form-group">
                                <label for="codigo_externo">Código externo</label>
                                <input type="text" class="form-control" id="codigo_externo" name="codigo_externo" maxlength="10" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Código em outro sistema.</div>
                            </div>
                        </div>
                        <div class="col-6 col-md-4">
                            <div class="form-group">
                                <label class="d-block">Situação e uso</label>
                                <div class="custom-control custom-switch">
                                    <input type="checkbox" class="custom-control-input" id="ativo" checked <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="ativo">Ativa</label>
                                </div>
                                <div class="custom-control custom-switch">
                                    <input type="checkbox" class="custom-control-input" id="site" <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="site">Usada no site (loja virtual)</label>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="campo-alerta d-none" id="alerta_padrao"></div>
                    <?php if ($method == 'create'): ?>
                        <p class="ajuda mt-n1">Ao gravar, a tabela recebe todos os produtos com preço zerado; os preços são informados no cadastro de cada produto. A primeira tabela do sistema vira a padrão e a de consulta 1.</p>
                    <?php endif ?>
                </div>
            </div>

            <!-- Regras de cálculo -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Regras de cálculo</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="tabela_base_id_texto">Tabela base</label>
                                <input type="hidden" id="tabela_base_id" name="tabela_base_id">
                                <div class="input-group">
                                    <input type="text" class="form-control campo-busca" id="tabela_base_id_texto" readonly placeholder="Nenhuma (preços próprios)" <?= $bloqueio ?>>
                                    <?php if (!$leitura): ?>
                                        <div class="input-group-append">
                                            <button type="button" class="btn btn-outline-secondary" id="btn_buscar_base" title="Buscar"><i class="fas fa-search"></i></button>
                                            <button type="button" class="btn btn-outline-secondary" id="btn_limpar_base" title="Remover seleção"><i class="fas fa-times"></i></button>
                                        </div>
                                    <?php endif ?>
                                </div>
                                <div class="ajuda">Tabela de onde esta parte, com o reajuste ao lado. Só um nível: a base não pode ter base, e uma tabela que já é base de outra não pode ter base.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6" id="grupo_reajuste">
                            <div class="form-group">
                                <label for="reajuste">Reajuste sobre a base</label>
                                <div class="input-group">
                                    <div class="input-group-prepend">
                                        <select class="custom-select" id="tipo_reajuste" style="max-width:9rem" <?= $bloqueio ?>>
                                            <option value="PERCENTUAL">Percentual (%)</option>
                                            <option value="VALOR">Valor (R$)</option>
                                        </select>
                                    </div>
                                    <input type="text" class="form-control" id="reajuste" inputmode="decimal" autocomplete="off" placeholder="0" <?= $bloqueio ?>>
                                </div>
                                <div class="ajuda">Use valor negativo para ficar abaixo da base. Aplicado na atualização pela tabela base (SAX desktop).</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="ajuste_custo">Ajuste pelo custo</label>
                                <select class="form-control" id="ajuste_custo" <?= $bloqueio ?>><?= $opcoes($ajustes_custo) ?></select>
                                <div class="ajuda">Quando o custo muda: recalcula o lucro bruto (mantém o preço) ou os preços de venda (mantém o lucro).</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="ajuste_desc">Desconto máximo em</label>
                                <select class="form-control" id="ajuste_desc" <?= $bloqueio ?>><?= $opcoes($ajustes_desc) ?></select>
                                <div class="ajuda">Como o desconto máximo de cada produto é informado nesta tabela.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-4 d-none" id="grupo_periodicidade">
                            <div class="form-group">
                                <label for="periodicidade_id">Periodicidade</label>
                                <select class="form-control" id="periodicidade_id" <?= $bloqueio ?>><option value="0">Nenhuma</option></select>
                                <div class="ajuda">Módulo Editora: periodicidade dos periódicos vendidos por esta tabela.</div>
                            </div>
                        </div>
                    </div>
                    <div class="campo-alerta d-none" id="alerta_base">Com tabela base, os ajustes vêm da base e não podem ser trocados aqui.</div>
                    <div class="campo-alerta d-none" id="alerta_dependentes"></div>
                </div>
            </div>

            <!-- Níveis -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Níveis</h2></div>
                <div class="card-body pb-2">
                    <p class="ajuda mb-2">Lucro bruto padrão sobre a venda (LBV) de cada nível de produto nesta tabela. O LBC (lucro sobre o custo) é calculado: com LBV de 20%, o LBC é 25%.</p>
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao mb-2" id="tabela_niveis">
                            <thead><tr><th>Nível</th><th class="text-right" style="width:9rem">LBV (%)</th><th class="text-right" style="width:9rem">LBC (%)</th><?= $leitura ? '' : '<th style="width:3rem"></th>' ?></tr></thead>
                            <tbody></tbody>
                        </table>
                    </div>
                    <p class="text-muted mb-2 d-none" id="niveis_vazio">Nenhum nível com LBV padrão.</p>
                    <?php if (!$leitura): ?>
                        <button type="button" class="btn btn-outline-primary btn-sm" id="btn_incluir_nivel"><i class="fas fa-plus mr-1"></i> Incluir nível</button>
                    <?php endif ?>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="secoes-recolhiveis">
                    <div class="card">
                        <div class="card-header">
                            <a data-toggle="collapse" href="#secao_precos" role="button" aria-expanded="false" aria-controls="secao_precos">
                                <span>Preços dos produtos <small class="d-none d-md-inline">· só consulta <span id="resumo_precos"></span></small></span>
                                <i class="fas fa-angle-down"></i>
                            </a>
                        </div>
                        <div id="secao_precos" class="collapse">
                            <div class="card-body">
                                <div class="alert alert-light border small mb-2"><i class="fas fa-info-circle mr-1"></i>Os preços, promoções e descontos máximos são alterados no cadastro de cada produto (Preços/promoções do produto).</div>
                                <div id="lista_precos"><div class="modal-body p-0"></div></div>
                            </div>
                        </div>
                    </div>
                    <div class="card">
                        <div class="card-header">
                            <a data-toggle="collapse" href="#secao_clientes" role="button" aria-expanded="false" aria-controls="secao_clientes">
                                <span>Clientes vinculados <small class="d-none d-md-inline">· só consulta <span id="resumo_clientes"></span></small></span>
                                <i class="fas fa-angle-down"></i>
                            </a>
                        </div>
                        <div id="secao_clientes" class="collapse">
                            <div class="card-body">
                                <p class="ajuda">A ligação do cliente com as tabelas é feita no cadastro do cliente (ou em Clientes &gt; Alterações dinâmicas).
                                    <a href="#" id="atalho_clientes">Abrir a listagem de clientes com esta tabela</a></p>
                                <div id="lista_clientes"><div class="modal-body p-0"></div></div>
                            </div>
                        </div>
                    </div>
                    <div class="card">
                        <div class="card-header">
                            <a data-toggle="collapse" href="#secao_vendedores" role="button" aria-expanded="false" aria-controls="secao_vendedores">
                                <span>Colaboradores liberados <small class="d-none d-md-inline">· só consulta <span id="resumo_vendedores"></span></small></span>
                                <i class="fas fa-angle-down"></i>
                            </a>
                        </div>
                        <div id="secao_vendedores" class="collapse">
                            <div class="card-body">
                                <p class="ajuda">Quem não é supervisor só vê e usa as tabelas liberadas para ele (Colaboradores &gt; Mais ações &gt; Tabelas de preço).
                                    <a href="#" id="atalho_vendedores">Abrir a listagem de colaboradores com esta tabela</a></p>
                                <div id="lista_vendedores"><div class="modal-body p-0"></div></div>
                            </div>
                        </div>
                    </div>
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('purchase/price_tables') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('024.03') ?> href="<?= base_url('purchase/price_tables/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('purchase/price_tables') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
