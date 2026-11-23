<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * Regra de comissão marketplace (TFrmCadastroRegraComissaoMarketplace do desktop): Nova, Alterar e Ver. As abas do
 * desktop (Configuração, Produtos, Empresas/Filiais, Região, Vendedores/Canal e Forma de Pagamento) viram seções; a
 * aplicação é montada pelo JS (form/aplicacao.js) com as listas que a API informa.
 */
$leitura = $method == 'view';
$novo = $method == 'create';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova regra de comissão marketplace', 'edit' => 'Alterar regra de comissão marketplace', 'view' => 'Regra de comissão marketplace'][$method] ?? '';
$opcao = function (string $id, string $rotulo, string $ajuda) use ($bloqueio) {
    return '<div class="custom-control custom-switch mb-1">
            <input type="checkbox" class="custom-control-input" id="' . $id . '" ' . $bloqueio . '>
            <label class="custom-control-label" for="' . $id . '">' . $rotulo . '</label>
        </div><div class="ajuda ml-4 mb-2">' . $ajuda . '</div>';
};
?>

<style>
    .prioridade-rcm { display: inline-flex; align-items: center; justify-content: center; width: 1.6rem; height: 1.6rem; border-radius: 50%; font-weight: 600; font-size: .8rem; }
    .prioridade-rcm.p1 { background: #fde8e8; color: #b42318; }
    .prioridade-rcm.p2 { background: #fff4e0; color: #9a5b00; }
    .prioridade-rcm.p3 { background: #e8f1fb; color: #1d5fa8; }
    .prioridade-rcm.p4 { background: #eef0f3; color: #6b7280; }
    .selo-situacao { display: inline-block; padding: .05rem .45rem; border-radius: 1rem; font-size: .72rem; font-weight: 600; }
    .selo-situacao.vigente { background: #e6f4ea; color: #1e7b34; }
    .selo-situacao.futura { background: #e8f1fb; color: #1d5fa8; }
    .selo-situacao.vencida { background: #fff4e0; color: #9a5b00; }
    .selo-situacao.inativa { background: #eef0f3; color: #6b7280; }
    .dimensao-rcm .card-header a { display: flex; justify-content: space-between; align-items: center; gap: .5rem; color: inherit; text-decoration: none; }
    .dimensao-rcm .dim-resumo { font-size: .8rem; font-weight: 400; color: #6b7280; }
    .dimensao-rcm .dim-resumo.especifica { color: #1d5fa8; font-weight: 600; }
    .dimensao-rcm .itens-dimensao td { vertical-align: middle; }
    .dimensao-rcm .item-valor { max-width: 9rem; margin-left: auto; }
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
    <?= bloqueio_permissao('695.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('695.02', 'data-aviso-copiar') ?> <?= bloqueio_permissao('695.04', 'data-aviso-excluir') ?>>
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
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="tipo_regra">Tipo de regra</label>
                                <select id="tipo_regra" class="form-control" data-segmentos <?= $bloqueio ?>>
                                    <option value="PRODUTO" selected>Produto</option>
                                    <option value="FRETE">Frete</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-6 col-lg-3 d-flex align-items-center">
                            <div class="custom-control custom-switch mt-2">
                                <input type="checkbox" class="custom-control-input" id="ativo" checked <?= $bloqueio ?>>
                                <label class="custom-control-label" for="ativo">Ativa</label>
                            </div>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-6 col-md-3">
                            <div class="form-group" id="grupo_comissao">
                                <label for="perc_comissao" class="obrigatorio">Comissão (%)</label>
                                <input type="text" id="perc_comissao" class="form-control text-right" inputmode="decimal" placeholder="0,00" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="data_inicio" class="obrigatorio">Validade inicial</label>
                                <input type="date" id="data_inicio" class="form-control" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="data_fim" class="obrigatorio">Validade final</label>
                                <input type="date" id="data_fim" class="form-control" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-3">
                            <div class="form-group" id="grupo_coparticipacao">
                                <label for="coparticipacao_desconto">Coparticipação no desconto (%)</label>
                                <input type="text" id="coparticipacao_desconto" class="form-control text-right" inputmode="decimal" placeholder="0,00" <?= $bloqueio ?>>
                            </div>
                        </div>
                    </div>
                    <p class="ajuda mt-0" id="ajuda_comissao"></p>
                </div>
            </div>

            <div class="card" id="card_frete">
                <div class="card-header"><h2 class="card-title">Frete</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-7">
                            <div class="form-group">
                                <label for="frete_por_conta">Frete por conta</label>
                                <select id="frete_por_conta" class="form-control" data-segmentos <?= $bloqueio ?>>
                                    <option value="E">Empresa</option>
                                    <option value="C" selected>Canal de venda</option>
                                    <option value="R">Rateado</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-6 col-md-5">
                            <div class="form-group" id="grupo_rateio">
                                <label for="perc_rateio_frete" class="obrigatorio">Rateio do frete da empresa (%)</label>
                                <input type="text" id="perc_rateio_frete" class="form-control text-right" inputmode="decimal" placeholder="0,00" <?= $bloqueio ?>>
                            </div>
                        </div>
                    </div>
                    <p class="ajuda mt-0" id="ajuda_frete"></p>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Opções</h2></div>
                <div class="card-body pb-1">
                    <?= $opcao('permitir_aplicacao_conjunta', 'Permitir aplicação conjunta com outra regra', 'Nas regras de produto: ligada, a comissão desta regra soma com a das outras regras do mesmo produto que também tenham a opção ligada. Desligada, a regra só vale quando é a primeira (de maior prioridade) a se aplicar, e aí nenhuma outra vale.') ?>
                    <?= $opcao('considerar_cancelamento', 'Considerar cancelamento de comissões', 'Ligada, a regra também vale para os pedidos cancelados (por exemplo, quando o motivo do cancelamento gera comissão).') ?>
                    <?= $opcao('considerar_base_frete', 'Considerar comissão com base no frete', 'Gravada como no SAX desktop; o cálculo atual não usa esta opção.') ?>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Aplicação <small class="text-muted">· em que pedidos a regra vale</small></h2></div>
                <div class="card-body">
                    <p class="ajuda mt-0" id="ajuda_prioridade"></p>
                    <div id="dimensoes"><p class="text-muted mb-0">Carregando…</p></div>
                </div>
            </div>

            <?php if (!$novo): ?>
                <div class="card" id="card_uso">
                    <div class="card-header"><h2 class="card-title">Uso</h2></div>
                    <div class="card-body small" id="texto_uso"></div>
                </div>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/marketplace_commission_rules') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-light border dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_regra"></div>
                    </div>
                    <a <?= bloqueio_permissao('695.03') ?> href="<?= base_url('general/marketplace_commission_rules/edit/' . ($id ?? '')) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Alterar</a>
                <?php else: ?>
                    <?php if ($novo): ?>
                        <button type="button" class="btn btn-outline-secondary mr-auto" id="btn_copiar_regra"><i class="fas fa-copy mr-1"></i> Copiar de outra regra</button>
                    <?php endif ?>
                    <a href="<?= base_url('general/marketplace_commission_rules' . ($novo ? '' : '/view/' . ($id ?? ''))) ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
