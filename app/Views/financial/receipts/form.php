<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo recebimento', 'edit' => 'Editar recebimento', 'view' => 'Recebimento'][$method] ?? 'Recebimento';
// Data de lançamento: só com 102.13 (Alterar data de lançamento); sem ela vale a data de hoje
$podeLancamento = has_permission('102.13');

// Campo de seleção por busca (código oculto + texto + lupa), no padrão de Fornecedores
$busca = function (string $id, string $rotulo, bool $obrigatorio = false) use ($leitura) {
    $botao = $leitura ? '' : '<div class="input-group-append"><button type="button" id="' . $id . '-buscar" class="btn btn-default" title="Buscar"><i class="fa fa-search"></i></button></div>';
    return '<div class="form-group" data-campo="' . $id . '">'
        . '<label for="' . $id . '-texto"' . ($obrigatorio ? ' class="obrigatorio"' : '') . '>' . $rotulo . '</label>'
        . '<div class="input-group"><input type="hidden" id="' . $id . '_id">'
        . '<span id="' . $id . '-texto" class="form-control' . ($leitura ? ' bg-light' : '') . '" tabindex="0" role="button" aria-label="' . $rotulo . '"></span>' . $botao . '</div></div>';
};
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
                <p id="recebimento_subtitulo"><?= $method == 'create' ? 'Título de contas a receber lançado manualmente.' : '' ?></p>
            </div>
            <div class="tela-acoes" id="selos_titulo"></div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-recebimento" novalidate onsubmit="return false">
            <?php if (isset($id)): ?>
                <input type="hidden" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <!-- Título agrupado, descontado ou de repasse (não alterável) e título gerado por faturamento -->
            <div class="alert alert-warning d-none" id="aviso_bloqueio" role="status"></div>
            <div class="alert alert-light border d-none" id="aviso_faturamento" role="status"></div>
            <div class="alert alert-light border d-none" id="aviso_recebido" role="status"></div>

            <!-- Título -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Título</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6 col-xl-4">
                            <div class="form-group" data-campo="filial">
                                <label for="filial" class="obrigatorio">Empresa</label>
                                <select id="filial" class="form-control" <?= $bloqueio ?>>
                                    <option value="">Selecione</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-xl-8">
                            <?= $busca('cliente', 'Cliente', true) ?>
                        </div>
                        <div class="col-6 col-md-4 col-xl-3">
                            <div class="form-group" data-campo="documento">
                                <label for="documento" class="obrigatorio">Documento</label>
                                <input type="text" id="documento" class="form-control" maxlength="50" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-2 col-xl-1" id="col_parcela">
                            <div class="form-group">
                                <label for="parcela">Parcela</label>
                                <input type="number" id="parcela" class="form-control" min="1" step="1" value="1" <?= $method == 'create' ? '' : 'disabled' ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-3 col-xl-2">
                            <div class="form-group" data-campo="valor">
                                <label for="valor" class="obrigatorio">Valor</label>
                                <input type="text" id="valor" class="form-control text-right" inputmode="decimal" placeholder="0,00" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-3 col-xl-2">
                            <div class="form-group" data-campo="vencimento">
                                <label for="vencimento" class="obrigatorio">Vencimento</label>
                                <input type="date" id="vencimento" class="form-control" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-3 col-xl-2" id="col_competencia">
                            <div class="form-group" data-campo="competencia">
                                <label for="competencia" class="obrigatorio">Competência</label>
                                <input type="text" id="competencia" class="form-control" placeholder="MM/AAAA" inputmode="numeric" maxlength="7" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-3 col-xl-2">
                            <div class="form-group" data-campo="data_lancamento">
                                <label for="data_lancamento">Lançamento</label>
                                <input type="date" id="data_lancamento" class="form-control" <?= $bloqueio ?> <?= $podeLancamento ? '' : 'readonly data-sem-102-13="1"' ?>>
                                <?php if (!$podeLancamento && !$leitura): ?><div class="ajuda">Sem a permissão "Alterar data de lançamento" (102.13), vale a data de hoje.</div><?php endif ?>
                            </div>
                        </div>
                        <div class="col-6 col-md-3 col-xl-2">
                            <div class="form-group" data-campo="serie">
                                <label for="serie">Série</label>
                                <select id="serie" class="form-control" <?= $bloqueio ?>>
                                    <option value="0">(Nenhuma)</option>
                                </select>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <?php if ($method == 'create'): ?>
                <!-- Parcelamento: como o botão "Parcelar" do cadastro do desktop -->
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Parcelamento</h2></div>
                    <div class="card-body pb-1">
                        <div class="row">
                            <div class="col-6 col-md-3 col-xl-2">
                                <div class="form-group">
                                    <label for="qtd_parcelas">Quantidade de parcelas</label>
                                    <input type="number" id="qtd_parcelas" class="form-control" min="1" max="120" step="1" value="1">
                                </div>
                            </div>
                            <div class="col-12 col-md-9 col-xl-10 d-flex align-items-center">
                                <p class="ajuda mt-0 mb-3">Com 2 ou mais, o recebimento é gravado em parcelas, cada uma com documento, valor e vencimento próprios.</p>
                            </div>
                        </div>
                        <div id="parcelamento_detalhe" class="d-none">
                            <div class="row">
                                <div class="col-12 col-md-6 col-xl-4">
                                    <div class="form-group">
                                        <label for="distribuicao_parcelas">Valor informado</label>
                                        <select id="distribuicao_parcelas" class="form-control" data-segmentos>
                                            <option value="dividir" data-rotulo="Dividir o total" selected>Dividir o valor total entre as parcelas</option>
                                            <option value="repetir" data-rotulo="Repetir em cada parcela">Repetir o valor em cada parcela</option>
                                        </select>
                                    </div>
                                </div>
                                <div class="col-12 col-md-6 col-xl-4">
                                    <div class="form-group">
                                        <label for="modo_parcelas">Vencimentos seguintes</label>
                                        <select id="modo_parcelas" class="form-control" data-segmentos>
                                            <option value="intervalo" data-rotulo="A cada N dias" selected>Intervalo entre parcelas</option>
                                            <option value="dia" data-rotulo="Dia fixo do mês">Dia de vencimento</option>
                                        </select>
                                    </div>
                                </div>
                                <div class="col-6 col-md-3 col-xl-2" id="grupo_intervalo">
                                    <div class="form-group">
                                        <label for="intervalo_parcelas">Intervalo (dias)</label>
                                        <input type="number" id="intervalo_parcelas" class="form-control" min="0" step="1" value="30">
                                    </div>
                                </div>
                                <div class="col-6 col-md-3 col-xl-2 d-none" id="grupo_dia">
                                    <div class="form-group">
                                        <label for="dia_parcelas">Dia do vencimento</label>
                                        <input type="number" id="dia_parcelas" class="form-control" min="1" max="31" step="1">
                                    </div>
                                </div>
                            </div>
                            <div class="table-responsive">
                                <table class="table grid-padrao table-sm mb-0" id="grid_parcelas">
                                    <thead>
                                        <tr>
                                            <th style="width:60px">Parc.</th>
                                            <th style="min-width:150px">Documento</th>
                                            <th class="text-right" style="min-width:110px">Valor</th>
                                            <th style="min-width:150px">Vencimento</th>
                                            <th>Dia</th>
                                            <th style="min-width:100px">Competência</th>
                                            <th style="min-width:180px">Centro de custo</th>
                                        </tr>
                                    </thead>
                                    <tbody></tbody>
                                    <tfoot>
                                        <tr>
                                            <th colspan="2" class="text-right">Soma</th>
                                            <th class="text-right grid-numero" id="soma_parcelas">R$ 0,00</th>
                                            <th colspan="4" id="info_parcelas" class="font-weight-normal"></th>
                                        </tr>
                                    </tfoot>
                                </table>
                            </div>
                            <p class="ajuda">A 1ª parcela vence no vencimento informado acima; no "Dia fixo do mês", quando o mês não tem o dia, vale o último dia. Ao mudar o valor de uma parcela, as seguintes são recalculadas para fechar o total. Mudar as opções gera as parcelas de novo. Vencimento em sábado ou domingo fica em destaque.</p>
                        </div>
                    </div>
                </div>
            <?php endif ?>

            <!-- Classificação -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Classificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6 col-xl-3">
                            <div class="form-group" data-campo="tipo_recebimento">
                                <label for="tipo_recebimento" class="obrigatorio">Tipo de recebimento</label>
                                <select id="tipo_recebimento" class="form-control" <?= $bloqueio ?>>
                                    <option value="">Selecione</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-xl-3"><?= $busca('plano_financeiro', 'Plano financeiro', true) ?></div>
                        <div class="col-12 col-md-6 col-xl-3"><?= $busca('centro_custo', 'Centro de custo') ?></div>
                        <div class="col-12 col-md-6 col-xl-3"><?= $busca('vendedor', 'Vendedor', true) ?></div>
                        <div class="col-12">
                            <div class="form-group" data-campo="historico">
                                <label for="historico">Histórico</label>
                                <textarea id="historico" class="form-control" rows="3" <?= $bloqueio ?>></textarea>
                                <div class="ajuda">Aparece nos relatórios, no recibo e no lançamento da baixa.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <!-- Situação do título e baixa (somente leitura: a baixa é feita pela listagem) -->
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Situação e recebimento</h2></div>
                    <div class="card-body">
                        <div id="recebimento_info"></div>
                        <div class="ajuda">A baixa e o estorno são feitos na listagem (botão "Baixar selecionados" ou "Mais ações" do título).</div>
                    </div>
                </div>
            <?php endif ?>

            <div class="secoes-recolhiveis mt-3">
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_valores" role="button" aria-expanded="false" aria-controls="secao_valores">
                            <span>Acréscimos e descontos <small class="d-none d-md-inline">· acréscimo, desconto, juros e desconto de pontualidade</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_valores" class="collapse">
                        <div class="card-body pb-1">
                            <div class="row">
                                <div class="col-6 col-md-3"><div class="form-group" data-campo="acrescimo"><label for="acrescimo">Acréscimo</label><input type="text" id="acrescimo" class="form-control text-right" inputmode="decimal" placeholder="0,00" <?= $bloqueio ?>></div></div>
                                <div class="col-6 col-md-3"><div class="form-group" data-campo="desconto"><label for="desconto">Desconto</label><input type="text" id="desconto" class="form-control text-right" inputmode="decimal" placeholder="0,00" <?= $bloqueio ?>></div></div>
                                <div class="col-6 col-md-3"><div class="form-group" data-campo="juros"><label for="juros">Juros</label><input type="text" id="juros" class="form-control text-right" inputmode="decimal" placeholder="0,00" <?= $bloqueio ?>></div></div>
                                <div class="col-6 col-md-3"><div class="form-group"><label for="total_receber">Total a receber</label><input type="text" id="total_receber" class="form-control text-right bg-light" readonly tabindex="-1"></div></div>
                                <div class="col-6 col-md-3"><div class="form-group" data-campo="desconto_pontualidade"><label for="desconto_pontualidade">Desconto de pontualidade</label><input type="text" id="desconto_pontualidade" class="form-control text-right" inputmode="decimal" placeholder="0,00" <?= $bloqueio ?>></div></div>
                                <div class="col-6 col-md-3"><div class="form-group" data-campo="prazo_pontualidade"><label for="prazo_pontualidade">Prazo do desconto (dias)</label><input type="number" id="prazo_pontualidade" class="form-control" min="0" step="1" <?= $bloqueio ?>></div></div>
                                <div class="col-12"><div class="ajuda">O total a receber é valor + acréscimo + juros − desconto; é o valor sugerido na baixa.</div></div>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_cobranca" role="button" aria-expanded="false" aria-controls="secao_cobranca">
                            <span>Cobrança <small class="d-none d-md-inline">· bloqueto, linha digitável e provisão</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_cobranca" class="collapse">
                        <div class="card-body pb-1">
                            <div class="row">
                                <div class="col-12 col-md-4">
                                    <div class="form-group" data-campo="num_bloqueto">
                                        <label for="num_bloqueto">Bloqueto (nosso número)</label>
                                        <input type="text" id="num_bloqueto" class="form-control" maxlength="25" autocomplete="off" <?= $bloqueio ?>>
                                        <div class="ajuda">Não pode repetir em outro título do mesmo banco e cedente.</div>
                                    </div>
                                </div>
                                <div class="col-12 col-md-8">
                                    <div class="form-group">
                                        <label for="linha_digitavel">Linha digitável</label>
                                        <input type="text" id="linha_digitavel" class="form-control bg-light" readonly tabindex="-1">
                                        <div class="ajuda">Preenchida quando o boleto é registrado no banco (SAX desktop).</div>
                                    </div>
                                </div>
                                <div class="col-12">
                                    <div class="form-group" data-campo="provisao">
                                        <div class="custom-control custom-checkbox">
                                            <input type="checkbox" class="custom-control-input" id="provisao" <?= $bloqueio ?>>
                                            <label class="custom-control-label" for="provisao">Provisão (valor previsto, ainda não confirmado)</label>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_projeto" role="button" aria-expanded="false" aria-controls="secao_projeto">
                            <span>Projeto <small class="d-none d-md-inline">· projeto e atividade da receita</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_projeto" class="collapse">
                        <div class="card-body pb-1">
                            <div class="row">
                                <div class="col-12 col-md-6"><?= $busca('projeto', 'Projeto') ?></div>
                                <div class="col-12 col-md-6"><?= $busca('atividade', 'Atividade do projeto') ?></div>
                            </div>
                        </div>
                    </div>
                </div>
                <?php if ($method != 'create'): ?>
                    <?= view('includes/tarefas_titulo', ['permissao_tarefa' => '102.28']) ?>
                    <?= $this->include('includes/historico_alteracoes') ?>
                <?php endif ?>
            </div>

            <!-- Barra de ações: fica fixa no rodapé enquanto a tela rola -->
            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('financial/receipts') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('102.03') ?> href="<?= base_url('financial/receipts/edit/' . $id) ?>" class="btn btn-primary" id="btn_editar"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('financial/receipts') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>

<?= $this->endSection() ?>
