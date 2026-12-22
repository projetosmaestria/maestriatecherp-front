<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * Transferir plano financeiro ("Transferência de movimentação de conta" do desktop). Página única: os dois planos, o que
 * transferir, a prévia em três abas (dá para desmarcar registros) e a gravação. Dados pela API /transferir_plano.
 */
$busca = fn(string $id, string $rotulo, string $vazio, bool $obrigatorio = false) => '
    <div class="form-group">
        <label for="tp_' . $id . '_texto"' . ($obrigatorio ? ' class="obrigatorio"' : '') . '>' . $rotulo . '</label>
        <div class="input-group">
            <input type="hidden" id="tp_' . $id . '">
            <input type="text" id="tp_' . $id . '_texto" class="form-control" readonly placeholder="' . $vazio . '" data-buscar="' . $id . '">
            <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" data-buscar="' . $id . '" aria-label="Buscar ' . mb_strtolower($rotulo) . '"><i class="fas fa-search"></i></button></div>
        </div>
    </div>';
$situacoes = fn(string $id, string $rotulo, array $opcoes) => '
    <div class="form-group mb-2">
        <label for="tp_' . $id . '" class="sr-only">' . $rotulo . '</label>
        <select id="tp_' . $id . '" class="form-control" data-segmentos>' . implode('', array_map(fn($v, $t) => '<option value="' . $v . '">' . $t . '</option>', array_keys($opcoes), $opcoes)) . '</select>
    </div>';
$tipo = fn(string $t, string $nome, string $conteudo) => '
    <div class="col-12 col-lg-4">
        <div class="tp-tipo">
            <div class="custom-control custom-checkbox mb-2">
                <input type="checkbox" class="custom-control-input" id="tp_tipo_' . $t . '" data-tipo="' . $t . '" checked>
                <label class="custom-control-label font-weight-bold" for="tp_tipo_' . $t . '">' . $nome . '</label>
            </div>
            <div data-opcoes="' . $t . '">' . $conteudo . '</div>
        </div>
    </div>';
?>
<style>
    /* Só o que é exclusivo desta tela: os quadros dos três tipos e a linha que fica de fora */
    .tp-tipo { border: 1px solid #e3e8ee; border-radius: 10px; padding: 12px 14px 6px; height: 100%; }
    #tp_grid tr.tp-fora td { color: #6b7280; background: #f8fafc; }
    #tp_grid td .tp-motivo { display: block; font-size: .8rem; color: #92400e; white-space: normal; }
    #tp_grid td.tp-marca, #tp_grid th.tp-marca { width: 34px; text-align: center; }
    #tp_grid td.tp-principal { white-space: normal; min-width: 180px; }
    #tp_abas .nav-link small { display: block; font-weight: 400; }
    @media (max-width: 991.98px) { .tp-tipo { height: auto; margin-bottom: 10px; } }
    @media (max-width: 575.98px) {
        #tp_abas .nav-item { flex: 1 1 0; } #tp_abas .nav-link { padding: .5rem .4rem; font-size: .85rem; text-align: center; }
        #tp_grid td.tp-principal { min-width: 0; }
    }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Transferir plano financeiro</h1>
                <p>Leva recebimentos, pagamentos e lançamentos de conta de um plano financeiro para outro. Valores, saldos e conciliação não mudam.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-transferir-plano-financeiro', 'a transferência de plano financeiro') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" id="btn_exportar" data-toggle="dropdown" aria-expanded="false" disabled title="Faça a prévia para exportar">
                        <i class="fas fa-file-export mr-1"></i> Exportar prévia
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="tp_form" novalidate onsubmit="return false">
            <div class="card">
                <div class="card-header"><h2 class="card-title">Planos e período</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6">
                            <?= $busca('origem', 'Plano de origem', 'De onde sai…', true) ?>
                        </div>
                        <div class="col-12 col-md-6">
                            <?= $busca('destino', 'Plano de destino', 'Para onde vai…', true) ?>
                        </div>
                        <div class="col-6 col-md-3 col-xl-2">
                            <div class="form-group">
                                <label for="tp_data_inicial" class="obrigatorio">De</label>
                                <input type="date" id="tp_data_inicial" class="form-control">
                            </div>
                        </div>
                        <div class="col-6 col-md-3 col-xl-2">
                            <div class="form-group">
                                <label for="tp_data_final" class="obrigatorio">Até</label>
                                <input type="date" id="tp_data_final" class="form-control">
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-xl-2">
                            <div class="form-group">
                                <label for="tp_filial">Empresa</label>
                                <select id="tp_filial" class="form-control"><option value="">Todas as liberadas</option></select>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-xl-3">
                            <?= $busca('cliente', 'Cliente', 'Todos') ?>
                        </div>
                        <div class="col-12 col-md-6 col-xl-3">
                            <?= $busca('fornecedor', 'Fornecedor', 'Todos') ?>
                        </div>
                    </div>
                    <p class="ajuda">O período vale para a data de lançamento dos títulos e a data do movimento dos lançamentos de conta. Só com o cliente, entram os recebimentos dele e as baixas deles; só com o fornecedor, os pagamentos dele e as baixas deles.</p>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">O que transferir</h2></div>
                <div class="card-body">
                    <div class="row">
                        <?= $tipo('R', 'Recebimentos', $situacoes('situacao_receber', 'Situação dos recebimentos', ['todos' => 'Todos', 'pagos' => 'Recebidos', 'abertos' => 'Em aberto'])) ?>
                        <?= $tipo('P', 'Pagamentos', $situacoes('situacao_pagar', 'Situação dos pagamentos', ['todos' => 'Todos', 'pagos' => 'Pagos', 'abertos' => 'Em aberto'])) ?>
                        <?= $tipo('L', 'Lançamentos de conta', $situacoes('conciliacao', 'Conciliação', ['todos' => 'Todos', 'conciliados' => 'Conciliados', 'pendentes' => 'A conciliar'])
                            . $situacoes('natureza', 'Entradas e saídas', ['todos' => 'Todos', 'C' => 'Entradas', 'D' => 'Saídas'])) ?>
                    </div>
                    <div class="custom-control custom-switch mt-3">
                        <input type="checkbox" class="custom-control-input" id="tp_junto" checked>
                        <label class="custom-control-label" for="tp_junto">Manter o título e o lançamento da baixa no mesmo plano</label>
                    </div>
                    <div class="ajuda">O lançamento de conta acompanha o título que ele pagou, mesmo fora do período. O lançamento que pagou vários títulos só muda se todos mudarem.</div>
                </div>
            </div>

            <div id="tp_previa" hidden>
                <div id="tp_avisos" aria-live="polite"></div>
                <section class="card tn-card-grid" aria-label="Prévia da transferência">
                    <div class="card-header d-flex flex-wrap align-items-center" style="gap:.5rem">
                        <h2 class="card-title mr-auto">Prévia</h2>
                        <select id="tp_mostrar" class="form-control form-control-sm w-auto" aria-label="Mostrar">
                            <option value="">Todos os registros</option>
                            <option value="muda">Só os que mudam</option>
                            <option value="fora">Só os que ficam de fora</option>
                        </select>
                    </div>
                    <div class="card-body">
                        <ul class="nav nav-tabs px-3" id="tp_abas" role="tablist"></ul>
                        <div id="tp_grid"></div>
                    </div>
                </section>
            </div>

            <div class="barra-acoes">
                <button type="button" id="btn_limpar" class="btn btn-outline-secondary">Limpar</button>
                <button type="button" id="btn_previa" class="btn btn-primary"><i class="fas fa-eye mr-1"></i> Ver prévia</button>
                <button type="button" id="btn_transferir" class="btn btn-primary" hidden><i class="fas fa-exchange-alt mr-1"></i> <span>Transferir</span></button>
            </div>
        </form>
    </div>
</div>

<?= $this->endSection() ?>
