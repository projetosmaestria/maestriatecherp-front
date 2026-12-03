<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$inclusao = $method == 'create';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova ordem de aluguel', 'edit' => 'Editar ordem de aluguel', 'view' => 'Ordem de aluguel'][$method] ?? 'Ordem de aluguel';
// Grades dos itens da ordem: [chave, título, ícone, caixa "considerar"]
$tiposItens = [
    ['parcelas', 'Parcelas', 'fa-list-ol', 'considerar_parcelas'],
    ['decimos', '13º (décimo terceiro)', 'fa-gift', 'decimo_terceiro'],
    ['extras', 'Extras', 'fa-plus-circle', 'considerar_extras'],
    ['faturloja', 'Faturamento de loja', 'fa-store', 'considerar_faturloja'],
];
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
            </div>
        </div>
    </div>
</div>

<div class="content tela" data-modo="<?= esc($method) ?>" <?= bloqueio_permissao('455.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('455.04', 'data-aviso-excluir') ?>
    <?= bloqueio_permissao('455.06', 'data-aviso-previa') ?> <?= bloqueio_permissao('455.07', 'data-aviso-definitivo') ?> <?= bloqueio_permissao('455.08', 'data-aviso-estornar') ?> <?= bloqueio_permissao('455.05', 'data-aviso-relatorio') ?>>
    <div class="container-fluid">
        <form id="form-ordem" novalidate onsubmit="return false">
            <?php if (!$inclusao): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>
            <div class="alert alert-info d-none" id="aviso_situacao"></div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Dados da ordem</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-5">
                            <div class="form-group">
                                <label for="filial" class="obrigatorio">Empresa</label>
                                <select class="form-control" id="filial" <?= $bloqueio ?>>
                                    <option value="">Escolha a empresa</option>
                                </select>
                                <div class="ajuda" id="ajuda_filial">Só as empresas liberadas para você.</div>
                                <div class="campo-alerta d-none" id="alerta_filial"></div>
                            </div>
                        </div>
                        <div class="col-12 col-sm-6 col-lg-3">
                            <div class="form-group">
                                <label for="data_refer_fatur" class="obrigatorio">Mês de referência</label>
                                <input type="month" class="form-control" id="data_refer_fatur" <?= $bloqueio ?>>
                                <div class="ajuda" id="ajuda_mes"><?= $inclusao ? 'Ao mudar, sugere os vencimentos do mês e a descrição.' : 'Mês do faturamento da ordem.' ?></div>
                            </div>
                        </div>
                        <div class="col-12 col-sm-6 col-lg-4">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" class="form-control" id="descricao" maxlength="100" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label class="d-block">Considerar na ordem</label>
                        <div class="d-flex flex-wrap" style="gap:.25rem 1.5rem">
                            <?php foreach ($tiposItens as [$chave, $rotulo, , $campo]): ?>
                                <div class="custom-control custom-checkbox">
                                    <input type="checkbox" class="custom-control-input considerar" id="<?= $campo ?>" data-tipo="<?= $chave ?>" <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="<?= $campo ?>"><?= $rotulo ?></label>
                                </div>
                            <?php endforeach ?>
                        </div>
                        <div class="ajuda">O que entra nos títulos dos locatários. O 13º só vale para locações que calculam o 13º aluguel.</div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Locações e filtro</h2></div>
                <div class="card-body pb-1">
                    <div class="form-group">
                        <label class="d-block">Locações</label>
                        <div id="lista_locacoes" class="mb-2"></div>
                        <?php if (!$leitura): ?>
                            <button type="button" class="btn btn-outline-secondary btn-sm" id="btn_adicionar_locacao" <?= bloqueio_permissao('449.01') ?>>
                                <i class="fas fa-plus mr-1"></i> Adicionar locação
                            </button>
                        <?php endif ?>
                        <div class="ajuda">Sem nenhuma locação escolhida, a ordem considera todas as locações ativas e aprovadas da empresa.</div>
                    </div>
                    <div class="row">
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="vencimento_inicial">Vencimento inicial</label>
                                <input type="date" class="form-control" id="vencimento_inicial" <?= $inclusao ? '' : 'disabled' ?>>
                            </div>
                        </div>
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="vencimento_final" class="obrigatorio">Vencimento final</label>
                                <input type="date" class="form-control" id="vencimento_final" <?= $inclusao ? '' : 'disabled' ?>>
                            </div>
                        </div>
                        <div class="col-12 col-lg-4">
                            <div class="form-group">
                                <label for="tipo_recebimento_filtro">Só parcelas do tipo de recebimento</label>
                                <select class="form-control" id="tipo_recebimento_filtro" <?= $bloqueio ?>>
                                    <option value="">Todos os tipos</option>
                                </select>
                            </div>
                        </div>
                        <?php if (!$leitura): ?>
                            <div class="col-12 col-lg-2 d-flex align-items-end">
                                <div class="form-group w-100">
                                    <button type="button" class="btn btn-primary btn-block" id="btn_filtrar"><i class="fas fa-filter mr-1"></i> Filtrar</button>
                                </div>
                            </div>
                        <?php endif ?>
                    </div>
                    <div class="ajuda mb-2"><?= $inclusao
                        ? 'Parcelas, 13º e extras pelo vencimento; faturamento de loja pela data de referência. Só entram itens em aberto que não estão em outra ordem.'
                        : 'Os vencimentos não mudam na alteração (como no SAX desktop). Parcelas, 13º e extras pelo vencimento; faturamento de loja pela data de referência.' ?></div>
                    <div class="campo-alerta d-none mb-2" id="alerta_filtro"></div>
                </div>
            </div>

            <?php foreach ($tiposItens as [$chave, $rotulo, $icone]): ?>
                <div class="card card-itens d-none" id="card_<?= $chave ?>" data-tipo="<?= $chave ?>">
                    <div class="card-header d-flex flex-wrap align-items-center" style="gap:.5rem">
                        <h2 class="card-title mr-auto"><i class="fas <?= $icone ?> mr-1 text-muted"></i> <?= $rotulo ?> <span class="badge badge-light border qtd-itens">0</span></h2>
                        <span class="small">Total: <b class="grid-numero total-itens">R$ 0,00</b></span>
                    </div>
                    <div class="card-body">
                        <div class="lista-itens text-muted small">Use "Filtrar" para buscar os itens.</div>
                        <?php if ($chave === 'extras'): ?>
                            <div class="d-flex flex-wrap justify-content-end small mt-2" style="gap:1rem">
                                <span>Créditos: <b class="grid-numero" id="extras_credito">R$ 0,00</b></span>
                                <span>Débitos: <b class="grid-numero text-danger" id="extras_debito">R$ 0,00</b></span>
                            </div>
                        <?php endif ?>
                    </div>
                </div>
            <?php endforeach ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Dados para os títulos</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-4">
                            <div class="form-group">
                                <label for="tipo_recebimento" id="rotulo_tipo_recebimento">Tipo de recebimento</label>
                                <select class="form-control" id="tipo_recebimento" <?= $bloqueio ?>>
                                    <option value="">Escolha</option>
                                </select>
                                <div class="ajuda" id="ajuda_tipo_recebimento">Tipo de recebimento dos títulos gerados no faturamento.</div>
                            </div>
                        </div>
                        <div class="col-12 col-lg-5">
                            <div class="form-group">
                                <label for="plano_financeiro_texto">Plano financeiro</label>
                                <div class="input-group">
                                    <input type="text" class="form-control campo-busca" id="plano_financeiro_texto" readonly placeholder="Nenhum">
                                    <input type="hidden" id="plano_financeiro" value="0">
                                    <?php if (!$leitura): ?>
                                        <div class="input-group-append">
                                            <button type="button" class="btn btn-outline-secondary" id="btn_buscar_plano" title="Buscar plano financeiro"><i class="fas fa-search"></i></button>
                                        </div>
                                    <?php endif ?>
                                </div>
                            </div>
                        </div>
                        <div class="col-12 col-sm-6 col-lg-3">
                            <div class="form-group">
                                <label for="data_vencimento_extras" id="rotulo_vencimento_extras">Vencimento dos extras e fatur. loja</label>
                                <input type="date" class="form-control" id="data_vencimento_extras" <?= $bloqueio ?>>
                                <div class="ajuda">Obrigatório quando a ordem tem extras ou faturamento de loja.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Total da ordem</h2></div>
                <div class="card-body pb-1">
                    <div class="row" id="resumo_totais">
                        <div class="col-6 col-md"><div class="form-group"><label>Parcelas</label><div class="grid-numero" id="total_parcelas">R$ 0,00</div></div></div>
                        <div class="col-6 col-md"><div class="form-group"><label>13º</label><div class="grid-numero" id="total_decimos">R$ 0,00</div></div></div>
                        <div class="col-6 col-md"><div class="form-group"><label>Extras (créd. − déb.)</label><div class="grid-numero" id="total_extras">R$ 0,00</div></div></div>
                        <div class="col-6 col-md"><div class="form-group"><label>Faturamento de loja</label><div class="grid-numero" id="total_faturloja">R$ 0,00</div></div></div>
                        <div class="col-12 col-md"><div class="form-group"><label>Total geral</label><div class="grid-numero h5 mb-0" id="total_geral">R$ 0,00</div></div></div>
                    </div>
                </div>
            </div>

            <?php if (!$inclusao): ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Situação</h2></div>
                    <div class="card-body pb-1">
                        <div class="row">
                            <div class="col-6 col-md-3"><div class="form-group"><label>Situação</label><div id="situacao_texto">—</div></div></div>
                            <div class="col-6 col-md-3"><div class="form-group"><label>Prévia/faturamento</label><div id="faturamento_texto">—</div></div></div>
                            <div class="col-6 col-md-3"><div class="form-group"><label>Cadastro</label><div id="cadastro_texto">—</div></div></div>
                            <div class="col-6 col-md-3"><div class="form-group"><label>Última alteração</label><div id="alteracao_texto">—</div></div></div>
                        </div>
                    </div>
                </div>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('realty/lease_orders') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false" id="btn_mais_acoes" disabled>
                            <i class="fas fa-ellipsis-h mr-1"></i> Mais ações
                        </button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_mais_acoes"></div>
                    </div>
                    <a <?= bloqueio_permissao('455.03') ?> href="<?= base_url('realty/lease_orders/edit/' . $id) ?>" class="btn btn-primary" id="btn_editar"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('realty/lease_orders') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
