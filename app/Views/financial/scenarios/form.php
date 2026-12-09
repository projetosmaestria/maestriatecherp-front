<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$novo = $method == 'create';
$titulo = ['create' => !empty($duplicar) ? 'Duplicar cenário' : 'Novo cenário', 'edit' => 'Alterar cenário', 'view' => 'Cenário'][$method] ?? '';
$meses = \App\Controllers\Financial\Scenarios::MESES;
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?> <small class="text-muted" id="titulo_codigo"></small></h1>
            </div>
            <div class="tela-acoes" id="selos_cenario"></div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('168.02', 'data-aviso-novo') ?> <?= bloqueio_permissao('168.03', 'data-aviso-alterar') ?>
    <?= bloqueio_permissao('168.04', 'data-aviso-excluir') ?> <?= bloqueio_permissao('168.05', 'data-aviso-relatorios') ?>
    data-modo="<?= esc($method) ?>" data-id="<?= esc($id ?? '') ?>" data-duplicar="<?= esc($duplicar ?? '') ?>">
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <div class="card">
                <div class="card-header"><h2 class="card-title">Dados do cenário</h2></div>
                <div class="card-body pb-1">
                    <div class="alert alert-info d-none" id="aviso_duplicar" role="status"></div>
                    <div class="row">
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="nome" class="obrigatorio">Descrição</label>
                                <input type="text" id="nome" class="form-control" maxlength="100" autocomplete="off">
                            </div>
                        </div>
                        <div class="col-6 col-lg-2">
                            <div class="form-group">
                                <label for="ano" class="obrigatorio">Ano</label>
                                <input type="number" id="ano" class="form-control" min="2000" max="2100" step="1" inputmode="numeric">
                            </div>
                        </div>
                        <div class="col-6 col-lg-4">
                            <div class="form-group">
                                <label for="filial" id="rotulo_filial">Empresa</label>
                                <select id="filial" class="form-control"></select>
                                <div class="ajuda" id="ajuda_filial">"Todas as empresas" só com centro de custo ou projeto.</div>
                            </div>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-12 col-lg-4">
                            <div class="form-group">
                                <label for="centro_texto">Centro de custo</label>
                                <div class="input-group">
                                    <input type="hidden" id="centro">
                                    <input type="text" id="centro_texto" class="form-control" readonly placeholder="Opcional" data-busca="centro">
                                    <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" data-busca="centro" title="Buscar centro de custo"><i class="fas fa-search"></i></button></div>
                                </div>
                                <div class="ajuda">Sem teto de gastos, vale um cenário por empresa, ano e centro de custo.</div>
                            </div>
                        </div>
                        <div class="col-12 col-lg-4 d-none grupo-projeto">
                            <div class="form-group">
                                <label for="projeto_texto">Projeto</label>
                                <div class="input-group">
                                    <input type="hidden" id="projeto">
                                    <input type="text" id="projeto_texto" class="form-control" readonly placeholder="Opcional" data-busca="projeto">
                                    <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" data-busca="projeto" title="Buscar projeto"><i class="fas fa-search"></i></button></div>
                                </div>
                            </div>
                        </div>
                        <div class="col-12 col-lg-4 d-none grupo-projeto">
                            <div class="form-group">
                                <label for="atividade_texto">Atividade do projeto</label>
                                <div class="input-group">
                                    <input type="hidden" id="atividade">
                                    <input type="text" id="atividade_texto" class="form-control" readonly placeholder="Escolha o projeto antes" data-busca="atividade">
                                    <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" data-busca="atividade" title="Buscar atividade"><i class="fas fa-search"></i></button></div>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <div class="custom-control custom-switch">
                            <input type="checkbox" class="custom-control-input" id="teto_gastos">
                            <label class="custom-control-label" for="teto_gastos">Teto de gastos</label>
                        </div>
                        <div class="ajuda" id="ajuda_teto">Os valores das despesas viram o limite de gastos do mês na empresa, centro de custo e projeto do cenário.</div>
                    </div>
                    <?php if ($novo): ?>
                        <div class="ajuda mb-3" id="ajuda_novo">Ao salvar, o cenário recebe as contas ativas e de resultado do plano financeiro com os valores zerados; em seguida, lance a previsão de cada mês.</div>
                    <?php endif ?>
                </div>
            </div>

            <?php if (!$novo): ?>
                <div class="card" id="card_previsao">
                    <div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                        <h2 class="card-title mb-0">Previsão mensal</h2>
                        <div class="tela-resumo tn-resumo mb-0" id="resumo_previsao" aria-live="polite"></div>
                    </div>
                    <div class="card-body pb-1">
                        <div class="tela-filtros mb-2" id="filtros_previsao">
                            <div class="form-group filtro-largo">
                                <label for="previsao_texto">Buscar conta</label>
                                <div class="campo-busca-icone">
                                    <i class="fas fa-search" aria-hidden="true"></i>
                                    <input type="search" id="previsao_texto" class="form-control" autocomplete="off" placeholder="Código contábil ou nome da conta">
                                </div>
                            </div>
                            <div class="form-group">
                                <label for="previsao_tipo">Tipo de conta</label>
                                <select id="previsao_tipo" class="form-control" data-segmentos>
                                    <option value="">Todas</option>
                                    <option value="A">Ativo</option>
                                    <option value="P">Passivo</option>
                                    <option value="R">Resultado</option>
                                </select>
                            </div>
                            <div class="form-group">
                                <label for="previsao_mostrar">Mostrar</label>
                                <select id="previsao_mostrar" class="form-control" data-segmentos>
                                    <option value="">Todas as contas</option>
                                    <option value="valor" data-rotulo="Com valor">Só as contas com valor</option>
                                </select>
                            </div>
                            <div class="form-group filtro-botoes">
                                <div class="custom-control custom-checkbox mt-2" id="grupo_listar_todas">
                                    <input type="checkbox" class="custom-control-input" id="previsao_listar_todas">
                                    <label class="custom-control-label" for="previsao_listar_todas" title="Mostra também as contas que não entram no resultado">Listar todas</label>
                                </div>
                            </div>
                        </div>
                        <?php if (!$leitura): ?>
                            <div class="ajuda mt-0 mb-2">Digite os valores nas contas analíticas; as sintéticas (em destaque) somam as de baixo: receita soma, despesa subtrai.
                                Clique com o botão direito (ou toque e segure) num valor para replicar para os meses seguintes ou repetir no ano.</div>
                        <?php endif ?>
                        <div class="table-responsive previsao-grade">
                            <table class="table grid-padrao table-sm mb-2" id="tabela_previsao">
                                <thead>
                                    <tr>
                                        <th class="previsao-conta">Conta</th>
                                        <?php foreach ($meses as $m): ?><th class="text-right"><?= $m ?></th><?php endforeach ?>
                                        <th class="text-right">Total</th>
                                        <?php if (!$leitura): ?><th><span class="sr-only">Ações</span></th><?php endif ?>
                                    </tr>
                                </thead>
                                <tbody><tr><td colspan="15" class="text-center text-muted py-3">Carregando...</td></tr></tbody>
                                <tfoot></tfoot>
                            </table>
                        </div>
                        <div class="ajuda d-none" id="aviso_orfas"></div>
                    </div>
                </div>

                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('financial/scenarios') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-light border dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_cenario"></div>
                    </div>
                    <a href="#" class="btn btn-primary" id="btn_editar"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('financial/scenarios' . ($novo ? '' : '/view/' . ($id ?? ''))) ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>

<!-- Replicar / repetir o valor de um mês (menu do botão direito) -->
<div class="dropdown-menu shadow" id="menu_valor" style="position:fixed; display:none; z-index:1060">
    <a class="dropdown-item" href="#" data-replicar="seguintes"><i class="fas fa-angle-double-right fa-fw mr-2 text-muted"></i>Replicar para os meses seguintes</a>
    <a class="dropdown-item" href="#" data-replicar="ano"><i class="fas fa-redo fa-fw mr-2 text-muted"></i>Repetir o valor no ano</a>
    <div class="dropdown-divider"></div>
    <a class="dropdown-item" href="#" data-replicar="zerar"><i class="fas fa-eraser fa-fw mr-2 text-muted"></i>Zerar a conta no ano</a>
</div>

<style>
    /* Grade da previsão: a coluna da conta fica fixa ao rolar os meses */
    .previsao-grade { max-height: 70vh; contain: paint; }
    #tabela_previsao { min-width: 1180px; }
    #tabela_previsao thead th { position: sticky; top: 0; z-index: 2; background: #fff; }
    #tabela_previsao .previsao-conta { position: sticky; left: 0; z-index: 1; background: #fff; min-width: 260px; max-width: 320px; white-space: normal; overflow-wrap: anywhere; box-shadow: 1px 0 0 #dee2e6; }
    #tabela_previsao thead .previsao-conta { z-index: 3; }
    #tabela_previsao tr.sintetica td { font-weight: 600; background: #f4f6f8; }
    #tabela_previsao tr.sintetica .previsao-conta { background: #f4f6f8; }
    #tabela_previsao td.mes { padding: .15rem .2rem; min-width: 84px; }
    #tabela_previsao td.mes input { text-align: right; height: 30px; padding: .15rem .35rem; font-variant-numeric: tabular-nums; }
    #tabela_previsao td.mes input.alterado { border-color: #1e1d3f; background: #eef4f8; }
    #tabela_previsao tfoot td { font-weight: 600; border-top: 2px solid #dee2e6; background: #fafbfc; }
    #tabela_previsao tfoot .previsao-conta { background: #fafbfc; }
    #tabela_previsao .nivel-1 { padding-left: .75rem; } #tabela_previsao .nivel-2 { padding-left: 1.5rem; } #tabela_previsao .nivel-3 { padding-left: 2.25rem; }
    #tabela_previsao .nivel-4 { padding-left: 3rem; }
</style>
<?= $this->endSection() ?>
