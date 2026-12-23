<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo modelo de DRE', 'edit' => 'Editar modelo de DRE', 'view' => 'Modelo de DRE'][$method] ?? 'Modelo de DRE';
?>

<style>
    .bloco-card {
        border: 1px solid var(--tn-borda, #e3e8ee);
        border-radius: var(--tn-raio, 12px);
        margin-bottom: 14px;
        box-shadow: var(--tn-sombra);
        background: var(--tn-cartao, #fff);
    }
    .bloco-card .card-header {
        background-color: transparent;
        border-bottom: 1px solid var(--tn-borda-suave, #eef1f4);
        padding: 10px 16px;
        flex-wrap: wrap;
        gap: 8px;
        display: flex;
        align-items: center;
        justify-content: space-between;
    }
    .bloco-ordem-badge {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 28px;
        height: 28px;
        border-radius: 50%;
        background-color: var(--tn-principal, #1e1d3f);
        color: #ffffff;
        font-weight: 600;
        font-size: 0.8125rem;
        margin-right: 12px;
        flex-shrink: 0;
    }
    .bloco-acoes button {
        margin-left: 4px;
    }
    .formula-ref-row {
        display: flex;
        gap: 8px;
        align-items: center;
        margin-bottom: 8px;
    }
    .formula-ref-row .form-control {
        flex: 1;
        min-width: 0;
    }
    .bloco-parte {
        border: 1px solid var(--tn-borda-suave, #eef1f4);
        border-radius: 8px;
        padding: 12px;
        margin-bottom: 8px;
    }
    .bloco-parte:last-child {
        margin-bottom: 0;
    }
    .bloco-parte-titulo {
        font-weight: 600;
        font-size: 0.875rem;
        margin-bottom: 8px;
    }
    .bloco-parte-titulo i {
        color: var(--tn-principal, #1e1d3f);
        width: 18px;
        margin-right: 4px;
    }
    .selo-inativa {
        font-size: 0.6875rem;
        margin-left: 4px;
    }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
                <p>Blocos do DRE Gerencial: contas do plano financeiro, variáveis e fórmulas com os blocos anteriores</p>
            </div>
            <div class="custom-control custom-switch">
                <input type="checkbox" class="custom-control-input" id="ativo" name="ativo" checked <?= $bloqueio ?>>
                <label class="custom-control-label" for="ativo">Cadastro ativo</label>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="formDreModelo" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <!-- Dados do Modelo -->
            <div class="card mb-3">
                <div class="card-header"><h2 class="card-title">Identificação do modelo</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <?php if ($method == 'view' || $method == 'edit'): ?>
                            <div class="col-12 col-md-3 col-xl-2">
                                <div class="form-group">
                                    <label for="codigo">Código</label>
                                    <input type="text" class="form-control" id="codigo" value="<?= esc($id) ?>" readonly disabled>
                                </div>
                            </div>
                        <?php endif ?>

                        <div class="col-12 <?= ($method == 'view' || $method == 'edit') ? 'col-md-5 col-xl-5' : 'col-md-6 col-xl-6' ?>">
                            <div class="form-group">
                                <label for="nome" class="obrigatorio">Nome do modelo</label>
                                <input type="text" class="form-control" id="nome" name="nome" maxlength="150" autocomplete="off" placeholder="Ex.: DRE gerencial mensal" value="" required <?= $bloqueio ?>>
                            </div>
                        </div>

                        <div class="col-12 <?= ($method == 'view' || $method == 'edit') ? 'col-md-4 col-xl-5' : 'col-md-6 col-xl-6' ?>">
                            <div class="form-group">
                                <label for="descricao">Descrição / finalidade</label>
                                <input type="text" class="form-control" id="descricao" name="descricao" autocomplete="off" placeholder="Para que serve este modelo" value="" <?= $bloqueio ?>>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Blocos do DRE -->
            <div class="card mb-3">
                <div class="card-header d-flex align-items-center justify-content-between">
                    <div>
                        <h2 class="card-title m-0">Estrutura e blocos do DRE</h2>
                    </div>
                    <?php if (!$leitura): ?>
                        <button type="button" id="btnAdicionarBloco" class="btn btn-sm btn-primary">
                            <i class="fas fa-plus mr-1"></i> Adicionar bloco
                        </button>
                    <?php endif ?>
                </div>
                <div class="card-body">
                    <p class="ajuda mb-3">
                        <i class="fas fa-info-circle mr-1"></i> Monte o DRE de cima para baixo (Receita bruta, Deduções, Receita líquida, CMV, Lucro bruto...).
                        Cada bloco pode juntar contas do plano financeiro (receitas menos despesas, com as subcontas), variáveis (calculadas pelo sistema, como o CMV, ou digitadas no DRE)
                        e uma fórmula com os blocos <b>anteriores</b>. Sinal "−" deixa o bloco sempre negativo. Marque um bloco como base do % (normalmente a Receita líquida).
                    </p>

                    <div id="blocos-container"></div>

                    <div id="blocos-vazio" class="text-center text-muted py-5" style="display:none; background: var(--tn-fundo, #f4f6f8); border-radius: var(--tn-raio, 12px); border: 1px dashed var(--tn-borda-forte, #cfd8e2);">
                        <i class="fas fa-cubes fa-2x mb-2 text-muted"></i>
                        <div>Nenhum bloco adicionado até o momento.</div>
                        <div class="small">Clique em <strong>"Adicionar bloco"</strong> para começar a montar o DRE.</div>
                    </div>
                </div>
            </div>

            <!-- Filtros que o DRE Gerencial já preenche ao escolher este modelo -->
            <div class="card mb-3" id="card-filtros-padrao">
                <div class="card-header"><h2 class="card-title">Filtros padrão no DRE</h2></div>
                <div class="card-body pb-1">
                    <p class="ajuda mb-3">
                        <i class="fas fa-info-circle mr-1"></i> Ao escolher este modelo no <b>DRE Gerencial</b>, os filtros de empresas, projetos e centros de custo
                        já vêm preenchidos com o que estiver aqui. É só o preenchimento inicial: no DRE o usuário pode trocar ou limpar esses filtros antes de gerar.
                        Deixe em branco para o DRE não mexer no filtro.
                    </p>
                    <div class="row">
                        <div class="col-12 col-lg-4">
                            <div class="form-group">
                                <label for="filtro_empresas">Empresas</label>
                                <select class="form-control" id="filtro_empresas" multiple <?= $bloqueio ?>></select>
                                <div class="ajuda" id="ajuda_filtro_empresas">Só as empresas liberadas para você aparecem na lista.</div>
                            </div>
                        </div>
                        <div class="col-12 col-lg-4">
                            <div class="form-group">
                                <label for="filtro_projetos">Projetos</label>
                                <select class="form-control" id="filtro_projetos" multiple <?= $bloqueio ?>></select>
                            </div>
                        </div>
                        <div class="col-12 col-lg-4">
                            <div class="form-group">
                                <label for="filtro_centros_custo">Centros de custo</label>
                                <select class="form-control" id="filtro_centros_custo" multiple <?= $bloqueio ?>></select>
                            </div>
                        </div>
                    </div>
                    <div class="campo-alerta d-none mb-3" id="filtros_padrao_indisponivel">
                        <i class="fas fa-exclamation-triangle mr-1"></i> Os filtros padrão ainda não estão disponíveis nesta base: falta a atualização do banco de dados (peça ao suporte).
                    </div>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="secoes-recolhiveis mt-3">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <!-- Barra de ações: fica fixa no rodapé enquanto a tela rola -->
            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('financial/dre_models') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('1005.03') ?> href="<?= base_url('financial/dre_models/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('financial/dre_models') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" class="btn btn-primary" id="btnSalvar"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>

<!-- Template do Card de Bloco -->
<script id="template-bloco-card" type="text/template">
    <div class="card bloco-card" data-block-key="__KEY__">
        <div class="card-header">
            <div class="d-flex align-items-center flex-grow-1 mr-2">
                <span class="bloco-ordem-badge">__ORDEM__</span>
                <input type="text" class="form-control bloco-nome font-weight-bold" maxlength="150" placeholder="Nome do bloco (ex.: Receita bruta)" aria-label="Nome do bloco" style="max-width: 380px;" __DISABLED__>
            </div>
            <div class="bloco-acoes">
                <button type="button" class="btn btn-sm btn-light border btn-mover-up" title="Mover para cima" __DISABLED__><i class="fas fa-arrow-up"></i></button>
                <button type="button" class="btn btn-sm btn-light border btn-mover-down" title="Mover para baixo" __DISABLED__><i class="fas fa-arrow-down"></i></button>
                <button type="button" class="btn btn-sm btn-outline-danger btn-remover-bloco" title="Remover bloco" __DISABLED__><i class="fas fa-trash"></i></button>
            </div>
        </div>
        <div class="card-body">
            <div class="row">
                <div class="col-12 col-md-6">
                    <div class="form-group">
                        <label class="obrigatorio">Sinal na apuração</label>
                        <select class="form-control bloco-sinal" __DISABLED__>
                            <option value="+">+ Como apurado (receita positiva, despesa negativa)</option>
                            <option value="-">− Sempre negativo (custo, despesa, dedução)</option>
                        </select>
                        <div class="ajuda bloco-sinal-ajuda"></div>
                    </div>
                </div>
                <div class="col-12 col-md-6">
                    <div class="form-group">
                        <label class="d-none d-md-block">&nbsp;</label>
                        <div class="custom-control custom-switch mt-2">
                            <input type="checkbox" class="custom-control-input bloco-destaque" id="destaque___KEY__" __DISABLED__>
                            <label class="custom-control-label font-weight-normal" for="destaque___KEY__">Exibir como subtotal/destaque</label>
                        </div>
                        <div class="custom-control custom-switch mt-1">
                            <input type="checkbox" class="custom-control-input bloco-base" id="base___KEY__" __DISABLED__>
                            <label class="custom-control-label font-weight-normal" for="base___KEY__">Base do % (receita líquida)</label>
                        </div>
                    </div>
                </div>
            </div>

            <div class="bloco-composicao">
                <label class="obrigatorio mb-1">Composição do bloco</label>
                <div class="ajuda mt-0 mb-2 bloco-composicao-ajuda">Preencha uma ou mais partes. O valor do bloco é o total delas.</div>

                <div class="bloco-parte" data-parte="contas">
                    <div class="bloco-parte-titulo"><i class="fas fa-sitemap"></i> Contas do plano financeiro</div>
                    <select class="form-control select2-contas" multiple style="width: 100%;" aria-label="Contas do plano financeiro" __DISABLED__></select>
                    <div class="ajuda">Entram como receitas menos despesas, com as subcontas (sem contar duas vezes). Conta inativa já escolhida continua somando e aparece com o selo "inativa".</div>
                </div>

                <div class="bloco-parte" data-parte="variaveis">
                    <div class="bloco-parte-titulo"><i class="fas fa-square-root-alt"></i> Variáveis</div>
                    <div class="bloco-variaveis"></div>
                    <button type="button" class="btn btn-sm btn-outline-secondary btn-add-variavel" __DISABLED__>
                        <i class="fas fa-plus mr-1"></i> Adicionar variável
                    </button>
                </div>

                <div class="bloco-parte" data-parte="formula">
                    <div class="bloco-parte-titulo"><i class="fas fa-calculator"></i> Fórmula com blocos anteriores</div>
                    <div class="formula-refs"></div>
                    <button type="button" class="btn btn-sm btn-outline-secondary btn-add-formula-ref" __DISABLED__>
                        <i class="fas fa-plus mr-1"></i> Adicionar bloco
                    </button>
                </div>
            </div>
        </div>
    </div>
</script>

<!-- Template da Linha de Variável do Bloco -->
<script id="template-bloco-variavel" type="text/template">
    <div class="bloco-variavel-row mb-2">
        <div class="formula-ref-row flex-wrap mb-0">
            <select class="form-control bloco-variavel-operador" style="flex: 0 0 116px;" aria-label="Operação da variável" __DISABLED__>
                <option value="+">+ Soma</option>
                <option value="-">− Subtrai</option>
            </select>
            <select class="form-control bloco-variavel" style="flex: 1 1 220px; min-width: 0;" aria-label="Variável" __DISABLED__></select>
            <button type="button" class="btn btn-sm btn-outline-danger btn-remover-variavel" title="Remover variável" aria-label="Remover variável" __DISABLED__><i class="fas fa-times"></i></button>
        </div>
        <div class="ajuda bloco-variavel-ajuda"></div>
    </div>
</script>

<!-- Template da Linha de Referência da Fórmula -->
<script id="template-formula-ref" type="text/template">
    <div class="formula-ref-row">
        <select class="form-control formula-ref-operador" style="max-width: 130px;" __DISABLED__>
            <option value="+">+ Soma</option>
            <option value="-">− Abate</option>
        </select>
        <select class="form-control formula-ref-bloco" __DISABLED__></select>
        <button type="button" class="btn btn-sm btn-outline-danger btn-remover-formula-ref" title="Remover referência" __DISABLED__><i class="fas fa-times"></i></button>
    </div>
</script>

<?= $this->endSection() ?>
