<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$novo = $method == 'create';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova exceção de bloqueio de vendas', 'edit' => 'Alterar exceção de bloqueio de vendas', 'view' => 'Exceção de bloqueio de vendas'][$method] ?? '';
?>

<style>
    .prioridade-regra { display: inline-flex; align-items: center; justify-content: center; width: 1.6rem; height: 1.6rem; border-radius: 50%; font-weight: 600; font-size: .8rem; }
    .prioridade-1 { background: #fde8e8; color: #b42318; }
    .prioridade-2 { background: #fff4e0; color: #9a5b00; }
    .prioridade-3 { background: #e8f1fb; color: #1d5fa8; }
    .dimensao-regra .card-header a { display: flex; justify-content: space-between; align-items: center; gap: .5rem; color: inherit; text-decoration: none; }
    .dimensao-regra .dim-resumo { font-size: .8rem; font-weight: 400; color: #6b7280; }
    .dimensao-regra .dim-resumo.especifica { color: #1d5fa8; font-weight: 600; }
    .dimensao-regra .itens-dimensao td { vertical-align: middle; }
    .etapas-venda { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: .35rem 1rem; }
    .tipos-produto { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: .15rem 1rem; }
    .condicao-regra .cond-campos { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; margin: .4rem 0 .2rem 2.25rem; }
    .condicao-regra .cond-campos .form-control { width: auto; min-width: 9rem; }
    .condicao-regra .ajuda { margin-left: 2.25rem; }
    .tela .obrigatorio::after { content: " *"; color: #d33; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div><h1><?= $titulo ?> <small class="text-muted" id="titulo_codigo"></small></h1></div>
            <div class="tela-acoes" id="selos_excecao"></div>
        </div>
    </div>
</div>

<div class="content tela" data-modo="<?= esc($method) ?>" data-id="<?= esc($id ?? '') ?>" data-copiar="<?= (int) ($copiar ?? 0) ?>"
    <?= bloqueio_permissao('361.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('361.02', 'data-aviso-copiar') ?> <?= bloqueio_permissao('361.04', 'data-aviso-excluir') ?> <?= bloqueio_permissao('361.03', 'data-aviso-ativar') ?> <?= bloqueio_permissao('361.03', 'data-aviso-inativar') ?>>
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <div class="card">
                <div class="card-header"><h2 class="card-title">Exceção</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-8">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" id="descricao" class="form-control" maxlength="100" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-lg-4">
                            <div class="form-group">
                                <label for="ativo">Situação</label>
                                <select id="ativo" class="form-control" data-segmentos <?= $bloqueio ?>>
                                    <option value="S" selected>Ativa</option>
                                    <option value="N">Inativa</option>
                                </select>
                            </div>
                        </div>
                    </div>
                    <p class="ajuda mt-0" id="ajuda_prioridade"></p>
                </div>
            </div>

            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center" style="gap:.5rem">
                    <h2 class="card-title obrigatorio mr-auto">Libera o bloqueio em</h2>
                    <?php if (!$leitura): ?>
                        <button type="button" class="btn btn-sm btn-light border" id="btn_todas_etapas">Marcar todas</button>
                    <?php endif ?>
                </div>
                <div class="card-body">
                    <div class="etapas-venda" id="etapas"></div>
                    <p class="ajuda mb-0 mt-2">Em cada etapa, a venda que os Parâmetros de bloqueio de vendas barrariam passa quando esta exceção se encaixa.</p>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Validade e valores</h2></div>
                <div class="card-body">
                    <div class="condicao-regra mb-3">
                        <div class="custom-control custom-switch"><input type="checkbox" class="custom-control-input" id="cond_data" <?= $bloqueio ?>>
                            <label class="custom-control-label" for="cond_data">Validade da liberação</label></div>
                        <div class="cond-campos" id="campos_data">
                            <span class="small">de</span><input type="date" id="data_inicial" class="form-control form-control-sm" aria-label="Data inicial" <?= $bloqueio ?>>
                            <span class="small">até</span><input type="date" id="data_final" class="form-control form-control-sm" aria-label="Data final" <?= $bloqueio ?>>
                        </div>
                        <div class="ajuda">A exceção só vale entre as datas (inclusive). Uma das datas pode ficar vazia.</div>
                    </div>
                    <div class="condicao-regra">
                        <div class="custom-control custom-switch"><input type="checkbox" class="custom-control-input" id="cond_valor" <?= $bloqueio ?>>
                            <label class="custom-control-label" for="cond_valor">Faixa de valores da venda</label></div>
                        <div class="cond-campos" id="campos_valor">
                            <span class="small">de R$</span><input type="text" id="valor_inicial" class="form-control form-control-sm text-right" inputmode="decimal" placeholder="0,00" aria-label="Valor inicial" <?= $bloqueio ?>>
                            <span class="small">até R$</span><input type="text" id="valor_final" class="form-control form-control-sm text-right" inputmode="decimal" placeholder="0,00" aria-label="Valor final" <?= $bloqueio ?>>
                        </div>
                        <div class="ajuda">A exceção só vale para vendas nesta faixa. Um dos valores pode ficar vazio.</div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Aplicação <small class="text-muted">· para quais vendas a exceção vale</small></h2></div>
                <div class="card-body">
                    <p class="ajuda mt-0">Geral vale para todos; específica vale só para os itens da lista; condicional vale para os clientes ou produtos que atendem às condições.
                        A exceção só vale quando a venda se encaixa em todas as listas.</p>
                    <div id="dimensoes"><p class="text-muted mb-0">Carregando…</p></div>
                </div>
            </div>

            <?php if (!$novo): ?>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/sale_block_exceptions') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-light border dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_excecao"></div>
                    </div>
                    <a <?= bloqueio_permissao('361.03') ?> href="<?= base_url('general/sale_block_exceptions/edit/' . ($id ?? '')) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Alterar</a>
                <?php else: ?>
                    <?php if ($novo): ?>
                        <button type="button" class="btn btn-outline-secondary mr-auto" id="btn_copiar"><i class="fas fa-copy mr-1"></i> Copiar de outra exceção</button>
                    <?php endif ?>
                    <a href="<?= base_url('general/sale_block_exceptions' . ($novo ? '' : '/view/' . ($id ?? ''))) ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
