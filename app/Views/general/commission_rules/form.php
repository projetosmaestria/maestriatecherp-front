<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$novo = $method == 'create';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova regra de comissão', 'edit' => 'Alterar regra de comissão', 'view' => 'Regra de comissão'][$method] ?? '';
$opcoesSinal = '<option value="=">=</option><option value=">=">≥</option><option value="<=">≤</option><option value=">">&gt;</option><option value="<">&lt;</option>';
$opcoesTipo = '<option value="P">Percentual (%)</option><option value="V">Valor (R$)</option>';

/** Uma condição (rentabilidade, ICMS, prazo): liga/desliga, tipo, sinal e valor. */
$condicao = function (string $id, string $rotulo, string $ajuda, bool $comTipo = true, string $unidade = '') use ($bloqueio, $opcoesSinal, $opcoesTipo) {
    return '<div class="condicao-regra" data-condicao="' . $id . '">
        <div class="custom-control custom-switch"><input type="checkbox" class="custom-control-input cond-ativo" id="cond_' . $id . '" ' . $bloqueio . '>
            <label class="custom-control-label" for="cond_' . $id . '">' . $rotulo . '</label></div>
        <div class="cond-campos">
            ' . ($comTipo ? '<select class="form-control form-control-sm cond-tipo" aria-label="Tipo" ' . $bloqueio . '>' . $opcoesTipo . '</select>' : '') . '
            <select class="form-control form-control-sm cond-sinal" aria-label="Comparação" ' . $bloqueio . '>' . $opcoesSinal . '</select>
            <input type="text" class="form-control form-control-sm text-right cond-valor" inputmode="decimal" aria-label="Valor" placeholder="0,00" ' . $bloqueio . '>
            ' . ($unidade ? '<span class="small text-muted">' . $unidade . '</span>' : '') . '
        </div>
        <div class="ajuda">' . $ajuda . '</div>
    </div>';
};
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
    .condicao-regra { border-bottom: 1px solid #eef0f3; padding: .6rem 0; }
    .condicao-regra:last-child { border-bottom: 0; }
    .condicao-regra .cond-campos { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; margin: .4rem 0 .2rem 2.25rem; }
    .condicao-regra .cond-campos .form-control { width: auto; min-width: 6rem; }
    .condicao-regra .ajuda { margin-left: 2.25rem; }
    .faixas-regra { max-width: 32rem; }
    .faixas-regra td { vertical-align: middle; }
    .faixas-regra input { max-width: 11rem; margin-left: auto; }
    .tipos-produto { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: .15rem 1rem; }
    .modal .obrigatorio::after, .tela .obrigatorio::after { content: " *"; color: #d33; }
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
    <?= bloqueio_permissao('360.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('360.02', 'data-aviso-copiar') ?> <?= bloqueio_permissao('360.04', 'data-aviso-excluir') ?>>
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <div class="card">
                <div class="card-header"><h2 class="card-title">Regra</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" id="descricao" class="form-control" maxlength="100" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-lg-2">
                            <div class="form-group">
                                <label for="comissao" class="obrigatorio">Comissão (%)</label>
                                <input type="text" id="comissao" class="form-control text-right" inputmode="decimal" placeholder="0,00" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-lg-4">
                            <div class="form-group">
                                <label for="tipo_percentual">Tipo do percentual</label>
                                <select id="tipo_percentual" class="form-control" data-segmentos <?= $bloqueio ?>>
                                    <option value="F" selected>Fixo</option>
                                    <option value="V">Variável</option>
                                </select>
                            </div>
                        </div>
                    </div>
                    <p class="ajuda mt-0" id="ajuda_prioridade"></p>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Cálculo da comissão</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="incidencia">Incidência na base de cálculo (%)</label>
                                <input type="text" id="incidencia" class="form-control text-right" inputmode="decimal" value="100,00" <?= $bloqueio ?>>
                                <div class="ajuda">Parte da venda sobre a qual a comissão é calculada.</div>
                            </div>
                        </div>
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="limitar_teto">Limitar o teto da comissão</label>
                                <select id="limitar_teto" class="form-control" data-segmentos <?= $bloqueio ?>><option value="N" selected>Não</option><option value="S">Sim</option></select>
                            </div>
                        </div>
                        <div class="col-12 col-md-6">
                            <div class="form-group" id="grupo_lbv">
                                <div class="custom-control custom-switch mb-1">
                                    <input type="checkbox" class="custom-control-input" id="usar_lbv" <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="usar_lbv">Utilizar a LBV base para a variação</label>
                                </div>
                                <input type="text" id="lbv_base" class="form-control text-right" inputmode="decimal" placeholder="LBV base (%)" aria-label="LBV base (%)" style="max-width:12rem" <?= $bloqueio ?>>
                                <div class="ajuda" id="ajuda_lbv">Só com o percentual variável.</div>
                            </div>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-12 col-md-6">
                            <div class="custom-control custom-switch mb-2">
                                <input type="checkbox" class="custom-control-input" id="venda_compartilhada" <?= $bloqueio ?>>
                                <label class="custom-control-label" for="venda_compartilhada">Comissão compartilhada (venda com mais de um vendedor)</label>
                            </div>
                            <div class="form-group ml-4" id="grupo_base_compartilhada">
                                <label for="base_compartilhada" class="small mb-1">Com a base de cálculo compartilhada:</label>
                                <select id="base_compartilhada" class="form-control form-control-sm" style="max-width:20rem" <?= $bloqueio ?>>
                                    <option value="D">Dividir a base igualmente</option>
                                    <option value="R">Replicar a base integral</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-12 col-md-6">
                            <div class="custom-control custom-switch mb-2">
                                <input type="checkbox" class="custom-control-input" id="indicacao" <?= $bloqueio ?>>
                                <label class="custom-control-label" for="indicacao">Com indicação</label>
                            </div>
                            <div class="custom-control custom-switch mb-2">
                                <input type="checkbox" class="custom-control-input" id="gerar_credito" <?= $bloqueio ?>>
                                <label class="custom-control-label" for="gerar_credito">Gerar crédito de cliente</label>
                            </div>
                            <div class="custom-control custom-switch mb-3">
                                <input type="checkbox" class="custom-control-input" id="descontar_icms_base" <?= $bloqueio ?>>
                                <label class="custom-control-label" for="descontar_icms_base">Descontar o ICMS da base de cálculo</label>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center" style="gap:.5rem">
                    <div class="custom-control custom-switch">
                        <input type="checkbox" class="custom-control-input" id="faixa_valor" <?= $bloqueio ?>>
                        <label class="custom-control-label font-weight-bold" for="faixa_valor">Comissão por faixa de valor</label>
                    </div>
                    <?php if (!$leitura): ?>
                        <button type="button" class="btn btn-sm btn-outline-primary ml-auto" id="btn_adicionar_faixa"><i class="fas fa-plus mr-1"></i> Adicionar faixa</button>
                    <?php endif ?>
                </div>
                <div class="card-body" id="grupo_faixas">
                    <table class="table table-sm grid-padrao faixas-regra mb-1">
                        <thead><tr><th class="text-right">Valor até (R$)</th><th class="text-right">Comissão (%)</th><th></th></tr></thead>
                        <tbody id="lista_faixas"></tbody>
                    </table>
                    <p class="ajuda mb-0">No cálculo vale a primeira faixa (em ordem de valor) que cobre o total. Ligada, a faixa substitui o percentual da regra.</p>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Aplicação <small class="text-muted">· para quem e em que vendas a regra vale</small></h2></div>
                <div class="card-body">
                    <p class="ajuda mt-0">Geral vale para todos; específica vale só para os itens da lista. Entre regras com o mesmo tipo de aplicação tem prioridade a de condições mais restritivas.
                        Duas regras não podem ter as mesmas aplicações e condições com itens em comum.</p>
                    <div id="dimensoes"><p class="text-muted mb-0">Carregando…</p></div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Condições da venda</h2></div>
                <div class="card-body">
                    <?= $condicao('rentabilidade', 'Rentabilidade da venda', 'A regra só vale quando a rentabilidade da venda atende a comparação.') ?>
                    <div class="condicao-regra" data-condicao="desconto">
                        <div class="custom-control custom-switch"><input type="checkbox" class="custom-control-input cond-ativo" id="cond_desconto" <?= $bloqueio ?>>
                            <label class="custom-control-label" for="cond_desconto">Descontos da venda</label></div>
                        <div class="cond-campos">
                            <select class="form-control form-control-sm cond-tipo" aria-label="Tipo" <?= $bloqueio ?>><?= $opcoesTipo ?></select>
                            <span class="small">de</span><input type="text" class="form-control form-control-sm text-right cond-inicial" inputmode="decimal" aria-label="Desconto inicial" placeholder="0,00" <?= $bloqueio ?>>
                            <span class="small">a</span><input type="text" class="form-control form-control-sm text-right cond-final" inputmode="decimal" aria-label="Desconto final" placeholder="0,00" <?= $bloqueio ?>>
                            <select class="form-control form-control-sm cond-base" aria-label="Base do desconto" <?= $bloqueio ?>>
                                <option value="T">Valor total dos descontos da venda</option>
                                <option value="U">Valor unitário dos descontos dos itens</option>
                            </select>
                        </div>
                        <div class="ajuda">A regra só vale quando o desconto da venda fica entre os dois valores (inclusive).</div>
                    </div>
                    <?= $condicao('icms', 'ICMS da venda', 'A regra só vale quando o ICMS da venda atende a comparação.') ?>
                    <?= $condicao('prazo', 'Prazo médio da venda', 'A regra só vale quando o prazo médio de pagamento atende a comparação.', false, 'dias') ?>
                </div>
            </div>

            <?php if (!$novo): ?>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/commission_rules') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-light border dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_regra"></div>
                    </div>
                    <a <?= bloqueio_permissao('360.03') ?> href="<?= base_url('general/commission_rules/edit/' . ($id ?? '')) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Alterar</a>
                <?php else: ?>
                    <?php if ($novo): ?>
                        <button type="button" class="btn btn-outline-secondary mr-auto" id="btn_copiar_regra"><i class="fas fa-copy mr-1"></i> Copiar de outra regra</button>
                    <?php endif ?>
                    <a href="<?= base_url('general/commission_rules' . ($novo ? '' : '/view/' . ($id ?? ''))) ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
