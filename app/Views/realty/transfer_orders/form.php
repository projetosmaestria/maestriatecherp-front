<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$inclusao = $method == 'create';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova ordem de repasse', 'edit' => 'Editar ordem de repasse', 'view' => 'Ordem de repasse'][$method] ?? 'Ordem de repasse';
// O que a ordem repassa: [chave do tipo, campo da opção, rótulo] (mesma ordem das abas do desktop)
$opcoes = [
    ['recebidos', 'considerar_titulos', 'Títulos recebidos (não garantidos)'],
    ['garantidos', 'considerar_aluguel_garantido', 'Aluguel garantido'],
    ['decimos', 'decimo_terceiro', '13º recebido (garantidos)'],
    ['decimo_todos', 'decimo_todos', '13º de todos (não garantidos)'],
    ['extras', 'considerar_extras', 'Lançamentos extras do proprietário'],
    ['repasse_extras', 'repassar_extras', 'Repasse de extras da locação'],
    ['faturloja', 'repassar_faturloja', 'Repasse do faturamento de loja'],
    ['luvas', 'repassar_luvas', 'Repasse de Res Sperata'],
    ['cancelados', 'repassar_cancelados', 'Repasse de parcelas canceladas'],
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

<div class="content tela" data-modo="<?= esc($method) ?>" <?= bloqueio_permissao('456.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('456.04', 'data-aviso-excluir') ?>
    <?= bloqueio_permissao('456.06', 'data-aviso-previa') ?> <?= bloqueio_permissao('456.07', 'data-aviso-definitivo') ?> <?= bloqueio_permissao('456.08', 'data-aviso-estornar') ?> <?= bloqueio_permissao('456.05', 'data-aviso-relatorios') ?>>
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
                                <div class="ajuda">Só as empresas liberadas para você.</div>
                            </div>
                        </div>
                        <div class="col-12 col-sm-6 col-lg-3">
                            <div class="form-group">
                                <label for="data_refer_fatur" class="obrigatorio">Mês de referência</label>
                                <input type="month" class="form-control" id="data_refer_fatur" <?= $bloqueio ?>>
                                <div class="ajuda"><?= $inclusao ? 'Ao mudar, sugere o período do mês e a descrição.' : 'Mês do repasse.' ?></div>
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
                        <label class="d-block">Repassar nesta ordem</label>
                        <div class="row">
                            <?php foreach ($opcoes as [$chave, $campo, $rotulo]): ?>
                                <div class="col-12 col-sm-6 col-lg-4">
                                    <div class="custom-control custom-checkbox">
                                        <input type="checkbox" class="custom-control-input opcao" id="<?= $campo ?>" data-tipo="<?= $chave ?>" <?= $bloqueio ?>>
                                        <label class="custom-control-label" for="<?= $campo ?>"><?= $rotulo ?></label>
                                    </div>
                                </div>
                            <?php endforeach ?>
                        </div>
                        <div class="custom-control custom-checkbox mt-2">
                            <input type="checkbox" class="custom-control-input" id="considerar_contratos_inativos" <?= $bloqueio ?>>
                            <label class="custom-control-label" for="considerar_contratos_inativos">Incluir contratos de administração inativos/cancelados</label>
                        </div>
                        <div class="ajuda">Algumas opções não andam juntas, como no SAX desktop: aluguel garantido e recebidos se excluem; 13º de todos e Res Sperata são repassados sozinhos.</div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Filtro</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="data_pgto_inicial">Vencimento de</label>
                                <input type="date" class="form-control" id="data_pgto_inicial" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="data_pgto_final" class="obrigatorio">até</label>
                                <input type="date" class="form-control" id="data_pgto_final" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-lg-4">
                            <div class="form-group">
                                <label for="ordem_locacao_texto">Só da ordem de aluguel</label>
                                <div class="input-group">
                                    <input type="text" class="form-control campo-busca" id="ordem_locacao_texto" readonly placeholder="Todas" disabled>
                                    <input type="hidden" id="ordem_locacao" value="0">
                                    <?php if (!$leitura): ?>
                                        <div class="input-group-append">
                                            <button type="button" class="btn btn-outline-secondary" id="btn_buscar_ordem_locacao" title="Buscar ordem de aluguel" disabled><i class="fas fa-search"></i></button>
                                        </div>
                                    <?php endif ?>
                                </div>
                                <div class="ajuda">Só vale para o repasse do faturamento de loja.</div>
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
                    <div class="form-group">
                        <label class="d-block">Proprietários</label>
                        <div id="lista_proprietarios" class="mb-2"></div>
                        <?php if (!$leitura): ?>
                            <button type="button" class="btn btn-outline-secondary btn-sm" id="btn_adicionar_proprietario">
                                <i class="fas fa-plus mr-1"></i> Adicionar proprietário
                            </button>
                        <?php endif ?>
                        <div class="ajuda">Sem nenhum proprietário escolhido, a ordem considera todos os proprietários da empresa.</div>
                    </div>
                    <div class="ajuda mb-2">Recebidos, aluguel garantido, 13º, repasse de extras, faturamento de loja, Res Sperata e cancelados pelo vencimento do título;
                        extras do proprietário pela data de referência, até a data final. Só entram itens não repassados que não estão em outra ordem.</div>
                    <div class="campo-alerta d-none mb-2" id="alerta_filtro"></div>
                    <div class="campo-alerta d-none mb-2" id="avisos_filtro"></div>
                </div>
            </div>

            <?php foreach ($opcoes as [$chave, $campo, $rotulo]): ?>
                <div class="card card-itens d-none" id="card_<?= $chave ?>" data-tipo="<?= $chave ?>">
                    <div class="card-header d-flex flex-wrap align-items-center" style="gap:.5rem">
                        <h2 class="card-title mr-auto"><?= $rotulo ?> <span class="badge badge-light border qtd-itens">0</span></h2>
                        <span class="small">Total: <b class="grid-numero total-itens">R$ 0,00</b></span>
                    </div>
                    <div class="card-body">
                        <div class="lista-itens text-muted small">Use "Filtrar" para buscar os itens.</div>
                    </div>
                </div>
            <?php endforeach ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Dados para o contas a pagar</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="data_lancamento" class="obrigatorio">Data de lançamento</label>
                                <input type="date" class="form-control" id="data_lancamento" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="data_vencimento">Vencimento</label>
                                <input type="date" class="form-control" id="data_vencimento" <?= $bloqueio ?>>
                                <div class="campo-alerta d-none" id="alerta_vencimento"></div>
                            </div>
                        </div>
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="tipo_recebimento" class="obrigatorio">Tipo de pagamento</label>
                                <select class="form-control" id="tipo_recebimento" <?= $bloqueio ?>>
                                    <option value="">Escolha</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="plano_financeiro_texto" class="obrigatorio">Conta financeira (plano)</label>
                                <div class="input-group">
                                    <input type="text" class="form-control campo-busca" id="plano_financeiro_texto" readonly placeholder="Nenhuma">
                                    <input type="hidden" id="plano_financeiro" value="0">
                                    <?php if (!$leitura): ?>
                                        <div class="input-group-append">
                                            <button type="button" class="btn btn-outline-secondary" id="btn_buscar_plano" title="Buscar conta financeira"><i class="fas fa-search"></i></button>
                                        </div>
                                    <?php endif ?>
                                </div>
                            </div>
                        </div>
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="centro_custo_texto">Centro de custo</label>
                                <div class="input-group">
                                    <input type="text" class="form-control campo-busca" id="centro_custo_texto" readonly placeholder="Nenhum">
                                    <input type="hidden" id="centro_custo" value="0">
                                    <?php if (!$leitura): ?>
                                        <div class="input-group-append">
                                            <button type="button" class="btn btn-outline-secondary" id="btn_buscar_centro" title="Buscar centro de custo"><i class="fas fa-search"></i></button>
                                        </div>
                                    <?php endif ?>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="ajuda mb-2">Usados nos títulos a pagar dos proprietários, gerados no faturamento definitivo (Mais ações &gt; Faturar, na visualização da ordem).</div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Soma dos itens</h2></div>
                <div class="card-body pb-1">
                    <div class="row" id="resumo_totais"></div>
                    <div class="ajuda mb-2">Valor dos itens antes da taxa de administração e do IR. O total da ordem é calculado na prévia.</div>
                </div>
            </div>

            <?php if (!$inclusao): ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Situação</h2></div>
                    <div class="card-body pb-1">
                        <div class="row">
                            <div class="col-6 col-md-3"><div class="form-group"><label>Situação</label><div id="situacao_texto">—</div></div></div>
                            <div class="col-6 col-md-3"><div class="form-group"><label>Total da ordem</label><div class="grid-numero" id="total_ordem_texto">—</div></div></div>
                            <div class="col-6 col-md-2"><div class="form-group"><label>Prévia/faturamento</label><div id="faturamento_texto">—</div></div></div>
                            <div class="col-6 col-md-2"><div class="form-group"><label>Cadastro</label><div id="cadastro_texto">—</div></div></div>
                            <div class="col-6 col-md-2"><div class="form-group"><label>Última alteração</label><div id="alteracao_texto">—</div></div></div>
                        </div>
                    </div>
                </div>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('realty/transfer_orders') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false" id="btn_mais_acoes" disabled>
                            <i class="fas fa-ellipsis-h mr-1"></i> Mais ações
                        </button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_mais_acoes"></div>
                    </div>
                    <a <?= bloqueio_permissao('456.03') ?> href="<?= base_url('realty/transfer_orders/edit/' . $id) ?>" class="btn btn-primary" id="btn_editar"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('realty/transfer_orders') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
