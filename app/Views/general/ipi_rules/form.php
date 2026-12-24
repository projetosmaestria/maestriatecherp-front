<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$novo = $method == 'create';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova regra de IPI e II', 'edit' => 'Alterar regra de IPI e II', 'view' => 'Regra de IPI e II'][$method] ?? '';

/** Select vazio que o JS preenche com as opções da API (GET /regra_ipi/filtros). */
$select = fn(string $id, string $rotulo, string $classe = 'col-12 col-md-4', string $extra = '') => '<div class="' . $classe . '"><div class="form-group">
    <label for="' . $id . '">' . $rotulo . '</label>
    <select id="' . $id . '" class="form-control" ' . $extra . ' ' . $bloqueio . '></select>
</div></div>';

/** Lista específica (cidades, transações, produtos): contagem, botão Adicionar e a tabela de itens. */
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
    .itens-regra td { vertical-align: middle; }
    .ufs-destino { display: grid; grid-template-columns: repeat(auto-fill, minmax(4.2rem, 1fr)); gap: .1rem .5rem; }
    .tipos-produto { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: .15rem 1rem; }
    .campo-curto { max-width: 12rem; }
    .tela .obrigatorio::after { content: " *"; color: #d33; }
    .card-desligado { opacity: .55; }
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
    <?= bloqueio_permissao('357.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('357.02', 'data-aviso-copiar') ?> <?= bloqueio_permissao('357.04', 'data-aviso-excluir') ?>>
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <div class="card">
                <div class="card-header"><h2 class="card-title">Regra e operação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" id="descricao" class="form-control" maxlength="100" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-sm-6 col-lg-3">
                            <div class="form-group">
                                <label for="ent_sai">Operação</label>
                                <select id="ent_sai" class="form-control" data-segmentos <?= $bloqueio ?>>
                                    <option value="S" selected>Saída</option>
                                    <option value="E">Entrada</option>
                                </select>
                            </div>
                        </div>
                        <?= $select('filial', 'Empresa', 'col-12 col-sm-6 col-lg-3') ?>
                    </div>
                    <div class="row">
                        <?= $select('dominio', 'Domínio', 'col-12 col-sm-6 col-lg-3') ?>
                        <?= $select('tipo_trans', 'Tipo de transação', 'col-12 col-sm-6 col-lg-3') ?>
                    </div>
                    <p class="ajuda mt-0" id="ajuda_prioridade"></p>
                </div>
            </div>

            <div class="row">
                <div class="col-12 col-xl-6">
                    <div class="card">
                        <div class="card-header"><h2 class="card-title">Emitente</h2></div>
                        <div class="card-body pb-1">
                            <div class="row">
                                <?= $select('regime_emit', 'Regime tributário', 'col-12 col-md-6') ?>
                                <?= $select('sufr_emit', 'SUFRAMA', 'col-12 col-md-6') ?>
                                <?= $select('ativ_emit', 'Tipo de empresa', 'col-12 col-md-6') ?>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="col-12 col-xl-6">
                    <div class="card">
                        <div class="card-header"><h2 class="card-title">Destinatário</h2></div>
                        <div class="card-body pb-1">
                            <div class="row">
                                <?= $select('regime_dest', 'Regime tributário', 'col-12 col-md-6') ?>
                                <?= $select('consum_final', 'Consumidor final', 'col-12 col-md-6') ?>
                                <?= $select('sufr_dest', 'SUFRAMA', 'col-12 col-md-6') ?>
                                <?= $select('ativ_dest', 'Tipo de empresa', 'col-12 col-md-6') ?>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">UFs e cidades do destinatário</h2></div>
                <div class="card-body pb-1">
                    <div class="custom-control custom-switch mb-2">
                        <input type="checkbox" class="custom-control-input" id="todas_ufs" <?= $bloqueio ?>>
                        <label class="custom-control-label" for="todas_ufs">Todas as UFs</label>
                    </div>
                    <div class="ufs-destino mb-3" id="ufs_destino"></div>
                    <div class="row">
                        <?= $select('aplic_local', 'Cidades', 'col-12 col-md-6') ?>
                    </div>
                    <?= $lista('local', 'Adicionar cidade') ?>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Transações</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <?= $select('aplic_trans', 'Tipo de aplicação', 'col-12 col-md-6') ?>
                    </div>
                    <p class="ajuda mt-0" id="ajuda_trans"></p>
                    <?= $lista('trans', 'Adicionar transação') ?>
                    <p class="ajuda" id="aviso_trans_ocultas" style="display:none"></p>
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
                <div class="card-header"><h2 class="card-title">IPI</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <?= $select('cst', 'CST do IPI', 'col-12 col-md-6 col-xl-4') ?>
                        <div class="col-12 col-sm-6 col-xl-4">
                            <div class="form-group">
                                <label for="tipo_tributacao">Modo de tributação</label>
                                <select id="tipo_tributacao" class="form-control" data-segmentos <?= $bloqueio ?>>
                                    <option value="A" selected data-rotulo="Alíquota (%)">Alíquota (%)</option>
                                    <option value="V" data-rotulo="Valor por unidade">Valor por unidade (R$)</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-12 col-sm-6 col-xl-4">
                            <div class="form-group">
                                <label for="aliquota" id="rotulo_aliquota">Alíquota do IPI (%)</label>
                                <input type="text" id="aliquota" class="form-control text-right campo-curto" inputmode="decimal" placeholder="0,00" <?= $bloqueio ?>>
                                <div class="ajuda" id="ajuda_aliquota"></div>
                            </div>
                        </div>
                    </div>
                    <div class="custom-control custom-switch mb-2">
                        <input type="checkbox" class="custom-control-input" id="frete_base" <?= $bloqueio ?>>
                        <label class="custom-control-label" for="frete_base">Frete, seguro e outras despesas na base do IPI</label>
                    </div>
                    <div class="custom-control custom-switch mb-3">
                        <input type="checkbox" class="custom-control-input" id="subtrai_desconto" <?= $bloqueio ?>>
                        <label class="custom-control-label" for="subtrai_desconto">Subtrair o desconto (explícito) da base do IPI</label>
                    </div>
                    <div class="row">
                        <?= $select('livro_fiscal', 'Livro fiscal', 'col-12 col-sm-6 col-xl-4') ?>
                        <div class="col-12 col-sm-6 col-xl-4">
                            <div class="form-group">
                                <label for="creditar">Creditar o IPI</label>
                                <select id="creditar" class="form-control" data-segmentos <?= $bloqueio ?>>
                                    <option value="S" selected>Sim</option>
                                    <option value="N">Não</option>
                                </select>
                                <div class="ajuda">Só com o livro "Tributado" ou "Outros".</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Dados adicionais da nota</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <?= $select('enquadramento', 'Enquadramento legal', 'col-12 col-lg-8') ?>
                        <div class="col-6 col-lg-4">
                            <div class="form-group">
                                <label for="classe_enquadramento">Classe de enquadramento</label>
                                <input type="text" id="classe_enquadramento" class="form-control campo-curto text-uppercase" maxlength="5" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <?= $select('selo', 'Selo de controle', 'col-12 col-lg-8') ?>
                        <div class="col-6 col-lg-4">
                            <div class="form-group">
                                <label for="qtde_selos">Quantidade de selos</label>
                                <input type="text" id="qtde_selos" class="form-control campo-curto text-right" inputmode="numeric" maxlength="9" placeholder="0" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12">
                            <div class="form-group">
                                <label for="justificativa">Justificativa</label>
                                <textarea id="justificativa" class="form-control" rows="2" maxlength="5000" <?= $bloqueio ?>></textarea>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card" id="card_ii">
                <div class="card-header"><h2 class="card-title">II (imposto de importação)</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-6 col-md-4">
                            <div class="form-group">
                                <label for="tec">Alíquota do II (TEC %)</label>
                                <input type="text" id="tec" class="form-control text-right campo-curto" inputmode="decimal" placeholder="0,00" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-md-8 d-flex align-items-center">
                            <div class="custom-control custom-switch mb-3">
                                <input type="checkbox" class="custom-control-input" id="incide_total_produtos" checked <?= $bloqueio ?>>
                                <label class="custom-control-label" for="incide_total_produtos">O valor do II incide no total dos produtos</label>
                            </div>
                        </div>
                    </div>
                    <p class="ajuda mt-0" id="ajuda_ii">Só nas operações internacionais ou de domínio indiferente.</p>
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
                    <a href="<?= base_url('general/ipi_rules') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-light border dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_regra"></div>
                    </div>
                    <a <?= bloqueio_permissao('357.03') ?> href="<?= base_url('general/ipi_rules/edit/' . ($id ?? '')) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Alterar</a>
                <?php else: ?>
                    <?php if ($novo): ?>
                        <button type="button" class="btn btn-outline-secondary mr-auto" id="btn_copiar_regra"><i class="fas fa-copy mr-1"></i> Copiar de outra regra</button>
                    <?php endif ?>
                    <a href="<?= base_url('general/ipi_rules' . ($novo ? '' : '/view/' . ($id ?? ''))) ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_simular_regra" class="btn btn-outline-primary d-none"><i class="fas fa-calculator mr-1"></i> Simular</button>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
