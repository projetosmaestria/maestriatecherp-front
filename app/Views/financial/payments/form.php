<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo pagamento', 'edit' => 'Editar pagamento', 'view' => 'Pagamento'][$method] ?? 'Pagamento';

// Campo de seleção por busca (código oculto + texto + lupa), no padrão de Fornecedores
$busca = function (string $id, string $rotulo, bool $obrigatorio = false) use ($leitura) {
    $botao = $leitura ? '' : '<div class="input-group-append"><button type="button" id="' . $id . '-buscar" class="btn btn-default" title="Buscar"><i class="fa fa-search"></i></button></div>';
    return '<div class="form-group">'
        . '<label for="' . $id . '-texto"' . ($obrigatorio ? ' class="obrigatorio"' : '') . '>' . $rotulo . '</label>'
        . '<div class="input-group"><input type="hidden" id="' . $id . '_id">'
        . '<span id="' . $id . '-texto" class="form-control' . ($leitura ? ' bg-light' : '') . '" tabindex="0" role="button" aria-label="' . $rotulo . '"></span>' . $botao . '</div></div>';
};
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
                <small class="text-muted" id="pagamento_subtitulo"><?= $method == 'create' ? 'Título de contas a pagar lançado manualmente.' : '' ?></small>
            </div>
            <div class="tela-acoes" id="selos_titulo"></div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('115.16', 'data-aviso-aprovar') ?> <?= bloqueio_permissao('1022.02', 'data-aviso-reenviar') ?>>
    <div class="container-fluid">
        <form id="form-pagamento" novalidate onsubmit="return false">
            <?php if (isset($id)): ?>
                <input type="hidden" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <!-- Aviso de título gerado por faturamento -->
            <div class="alert alert-light border d-none" id="aviso_faturamento" role="status"></div>

            <!-- Título -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Título</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6 col-xl-4">
                            <div class="form-group">
                                <label for="filial" class="obrigatorio">Empresa</label>
                                <select id="filial" class="form-control" <?= $bloqueio ?>>
                                    <option value="">Selecione</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-xl-8">
                            <?= $busca('fornecedor', 'Fornecedor', true) ?>
                            <div class="ajuda d-none" id="fornecedor_pix"></div>
                        </div>
                        <div class="col-6 col-md-4 col-xl-3">
                            <div class="form-group">
                                <label for="documento">Documento</label>
                                <input type="text" id="documento" class="form-control" maxlength="30" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-2 col-xl-1" id="col_parcela">
                            <div class="form-group">
                                <label for="parcela">Parcela</label>
                                <input type="number" id="parcela" class="form-control" min="1" step="1" value="1" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-3 col-xl-2">
                            <div class="form-group">
                                <label for="valor" class="obrigatorio">Valor</label>
                                <input type="text" id="valor" class="form-control text-right" inputmode="decimal" placeholder="0,00" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-3 col-xl-2">
                            <div class="form-group">
                                <label for="vencimento" class="obrigatorio">Vencimento</label>
                                <input type="date" id="vencimento" class="form-control" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-3 col-xl-2" id="col_competencia">
                            <div class="form-group">
                                <label for="competencia">Competência</label>
                                <input type="text" id="competencia" class="form-control" placeholder="MM/AAAA" inputmode="numeric" maxlength="7" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-3 col-xl-2">
                            <div class="form-group">
                                <label for="data_lancamento">Lançamento</label>
                                <input type="date" id="data_lancamento" class="form-control" <?= $bloqueio ?>>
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
                                <p class="ajuda mt-0 mb-3">Com 2 ou mais, o pagamento é gravado em parcelas, cada uma com documento, valor e vencimento próprios.</p>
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
                            <div class="form-group">
                                <label for="tipo_pagamento" class="obrigatorio">Forma de pagamento</label>
                                <select id="tipo_pagamento" class="form-control" <?= $bloqueio ?>>
                                    <option value="">Selecione</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-xl-3"><?= $busca('plano_financeiro', 'Plano financeiro', true) ?></div>
                        <div class="col-12 col-md-6 col-xl-3"><?= $busca('centro_custo', 'Centro de custo') ?></div>
                        <div class="col-12 col-md-6 col-xl-3"><?= $busca('comprador', 'Comprador') ?></div>
                        <div class="col-12">
                            <div class="form-group">
                                <label for="historico">Histórico</label>
                                <textarea id="historico" class="form-control" rows="3" <?= $bloqueio ?>></textarea>
                                <div class="ajuda">Aparece nos relatórios e na baixa. A liberação pelo WhatsApp do fornecedor também é anotada aqui.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <!-- Aprovação e situação do pagamento -->
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Aprovação e pagamento</h2></div>
                    <div class="card-body">
                        <div class="row">
                            <div class="col-12 col-lg-6">
                                <label>Aprovação do pagamento</label>
                                <div id="aprovacao_info" class="d-flex flex-wrap align-items-center" style="gap:.5rem"></div>
                                <div class="ajuda">Títulos lançados pelo aplicativo nascem aguardando aprovação; aprovar exige a permissão 115.16.</div>
                            </div>
                            <div class="col-12 col-lg-6 mt-3 mt-lg-0">
                                <label>Situação</label>
                                <div id="pagamento_info"></div>
                            </div>
                        </div>
                    </div>
                </div>
            <?php endif ?>

            <!-- Boleto para pagamento pelo banco (Financeiro > Pagamentos por remessa, API /pagamento_remessa) -->
            <div class="card" id="card_boleto">
                <div class="card-header"><h2 class="card-title">Boleto para pagamento pelo banco</h2></div>
                <div class="card-body pb-1">
                    <?php if ($method == 'create'): ?>
                        <p class="ajuda mt-0 mb-3"><i class="fas fa-info-circle mr-1"></i>Grave o pagamento primeiro: depois, ao editar ou visualizar o título, informe aqui a linha digitável ou o código de barras do boleto para ele ser pago pela remessa do banco.</p>
                    <?php else: ?>
                        <div id="boleto_situacao" class="d-flex flex-wrap align-items-center mb-2" style="gap:.5rem"></div>
                        <div class="row">
                            <div class="col-12 col-lg-6">
                                <div class="form-group">
                                    <label for="boleto_linha">Linha digitável ou código de barras</label>
                                    <input type="text" id="boleto_linha" class="form-control grid-numero" inputmode="numeric" maxlength="70" autocomplete="off" placeholder="Cole como estiver, com pontos e espaços">
                                    <div class="ajuda" id="boleto_ajuda">Linha digitável (47 dígitos) ou código de barras (44 dígitos). O sistema confere os dígitos, o valor e o vencimento. Deixe vazio e grave para tirar o boleto.</div>
                                </div>
                            </div>
                            <div class="col-12 col-md-6 col-lg-3">
                                <div class="form-group">
                                    <label for="boleto_doc">CPF/CNPJ do beneficiário</label>
                                    <input type="text" id="boleto_doc" class="form-control" inputmode="numeric" maxlength="18" autocomplete="off">
                                    <div class="ajuda">Opcional: só se o beneficiário do boleto não for o fornecedor.</div>
                                </div>
                            </div>
                            <div class="col-12 col-md-6 col-lg-3">
                                <div class="form-group">
                                    <label for="boleto_nome">Nome do beneficiário</label>
                                    <input type="text" id="boleto_nome" class="form-control" maxlength="100" autocomplete="off">
                                </div>
                            </div>
                            <div class="col-12 mb-3">
                                <button type="button" class="btn btn-outline-primary" id="btn_gravar_boleto" <?= bloqueio_permissao('115.03') ?>><i class="fas fa-barcode mr-1"></i> Gravar boleto</button>
                                <div id="boleto_avisos" class="mt-2"></div>
                            </div>
                        </div>
                        <h3 class="h6 font-weight-bold">Envios ao banco</h3>
                        <div id="boleto_envios" class="mb-3"><span class="text-muted">Carregando…</span></div>
                    <?php endif ?>
                </div>
            </div>

            <div class="secoes-recolhiveis mt-3">
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_projeto" role="button" aria-expanded="false" aria-controls="secao_projeto">
                            <span>Projeto e retrabalho <small class="d-none d-md-inline">· projeto e atividade do gasto, retrabalho que gerou a conta</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_projeto" class="collapse">
                        <div class="card-body pb-1">
                            <div class="row">
                                <div class="col-12 col-md-6"><?= $busca('projeto', 'Projeto') ?></div>
                                <div class="col-12 col-md-6"><?= $busca('atividade', 'Atividade do projeto') ?></div>
                                <div class="col-12 col-md-6">
                                    <?= $busca('retrabalho', 'Retrabalho') ?>
                                    <div class="ajuda mt-n2 mb-2">O valor do título entra no custo do retrabalho.</div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                <?php if ($method != 'create'): ?>
                    <?= view('includes/tarefas_titulo', ['permissao_tarefa' => '115.19']) ?>
                    <?= $this->include('includes/historico_alteracoes') ?>
                <?php endif ?>
            </div>

            <!-- Barra de ações: fica fixa no rodapé enquanto a tela rola -->
            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('financial/payments') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('115.03') ?> href="<?= base_url('financial/payments/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('financial/payments') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>

<?= $this->endSection() ?>
