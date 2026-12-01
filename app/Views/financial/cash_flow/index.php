<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Campo de seleção por busca (código oculto + texto + lupa), no padrão de Fornecedores
$busca = function (string $id, string $rotulo, string $vazio = 'Todos') {
    return '<div class="form-group" data-campo="' . $id . '">'
        . '<label for="' . $id . '-texto">' . $rotulo . '</label>'
        . '<div class="input-group"><input type="hidden" id="' . $id . '_id">'
        . '<span id="' . $id . '-texto" class="form-control text-truncate" tabindex="0" role="button" aria-label="' . $rotulo . '" data-vazio="' . esc($vazio, 'attr') . '">' . esc($vazio) . '</span>'
        . '<div class="input-group-append"><button type="button" id="' . $id . '-buscar" class="btn btn-default" title="Buscar"><i class="fa fa-search"></i></button>'
        . '<button type="button" id="' . $id . '-limpar" class="btn btn-default d-none" title="Remover seleção"><i class="fa fa-times"></i></button></div></div></div>';
};
?>
<style>
    .fc-indicadores { grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); }
    .fc-grade td.fc-valor { cursor: pointer; }
    .fc-grade td.fc-valor:hover, .fc-grade td.fc-valor:focus { background: rgba(61, 81, 112, .08); text-decoration: underline; outline: none; }
    .fc-grade td.fc-total, .fc-grade th.fc-total { font-weight: 600; }
    .fc-grade tr.fc-atrasados td { background: #fff8e6; }
    .fc-grade tfoot td { font-weight: 700; border-top: 2px solid #3d5170; }
    .fc-grade .fc-info { color: #6b7280; }
    .fc-negativo { color: #b91c1c; }
    .fc-positivo { color: #15803d; }
    body.tela-nova .tela .tela-filtros .form-group.fc-considerar { flex: 1 1 100%; max-width: none; }
    body.tela-nova .tela .tela-filtros .form-group.fc-vencidos { flex: 1 1 280px; max-width: 320px; }
    .fc-vencidos input { flex: 0 0 80px; width: 80px; }
    .fc-empresas { max-height: 260px; overflow-y: auto; min-width: 260px; }
    .fc-grafico { position: relative; height: 280px; }
    @media (max-width: 767.98px) { .fc-grafico { height: 220px; } }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Fluxo de caixa</h1>
                <p>O que entra e o que sai, dia a dia, com o saldo acumulado a partir do saldo das contas.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-fluxo-de-caixa', 'o fluxo de caixa') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="content tela" id="tela_fluxo">
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-1">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group">
                        <label for="modo">Fluxo</label>
                        <select id="modo" class="form-control" data-segmentos>
                            <option value="previsto" selected>Previsto</option>
                            <option value="realizado">Realizado</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="data_inicial">Período de</label>
                        <input type="date" id="data_inicial" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="data_final">até</label>
                        <input type="date" id="data_final" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="btnEmpresas">Empresas</label>
                        <div class="dropdown">
                            <button type="button" id="btnEmpresas" class="form-control text-left text-truncate dropdown-toggle" data-toggle="dropdown" data-display="static" aria-expanded="false">Todas</button>
                            <div class="dropdown-menu fc-empresas p-2" id="lista_empresas" aria-labelledby="btnEmpresas"></div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="saldo_inicial">Somar saldo inicial</label>
                        <select id="saldo_inicial" class="form-control" data-segmentos>
                            <option value="nenhum" selected>Nenhum</option>
                            <option value="sistema">Sistema</option>
                            <option value="conciliado">Conciliado</option>
                        </select>
                    </div>
                    <div class="form-group so-previsto">
                        <label for="atrasados">Atrasados</label>
                        <select id="atrasados" class="form-control" data-segmentos>
                            <option value="S" selected>Mostrar</option>
                            <option value="N">Não</option>
                        </select>
                    </div>
                    <div class="form-group so-realizado d-none">
                        <label for="conciliacao">Conciliação</label>
                        <select id="conciliacao" class="form-control">
                            <option value="todos" selected>Todos</option>
                            <option value="conciliados">Só conciliados</option>
                            <option value="nao_conciliados">Só não conciliados</option>
                        </select>
                    </div>
                    <div class="form-group filtro-botoes">
                        <button type="button" class="btn btn-outline-secondary" data-toggle="collapse" data-target="#mais_filtros" aria-expanded="false" aria-controls="mais_filtros">
                            <i class="fas fa-sliders-h mr-1"></i> Mais filtros <span class="badge badge-primary d-none" id="qtd_mais_filtros"></span>
                        </button>
                        <button type="button" id="btnAtualizar" class="btn btn-primary"><i class="fas fa-sync-alt mr-1"></i> Atualizar</button>
                    </div>
                </form>

                <div class="collapse" id="mais_filtros">
                    <div class="tela-filtros pt-2 border-top">
                        <div class="filtro-largo"><?= $busca('centro_custo', 'Centro de custo') ?></div>
                        <div class="filtro-largo"><?= $busca('projeto', 'Projeto') ?></div>
                        <div class="filtro-largo"><?= $busca('atividade', 'Atividade') ?></div>
                        <div class="form-group">
                            <label for="tipo_conta">Tipo de conta</label>
                            <select id="tipo_conta" class="form-control" data-segmentos>
                                <option value="" selected>Todas</option>
                                <option value="B">Bancária</option>
                                <option value="F">Financeira</option>
                            </select>
                        </div>
                        <div class="form-group so-previsto fc-vencidos">
                            <label for="clientes_vencidos">Desconsiderar clientes com</label>
                            <div class="input-group flex-nowrap">
                                <input type="number" id="clientes_vencidos" class="form-control" min="0" max="999" step="1" placeholder="0">
                                <div class="input-group-append"><span class="input-group-text">títulos vencidos ou mais</span></div>
                            </div>
                        </div>
                        <div class="form-group fc-considerar">
                            <label>Considerar</label>
                            <div class="d-flex flex-wrap" style="gap: .25rem 1rem">
                                <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="cartorio"><label class="custom-control-label font-weight-normal" for="cartorio">Títulos em cartório</label></div>
                                <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="caucao"><label class="custom-control-label font-weight-normal" for="caucao">Em caução</label></div>
                                <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="perdido"><label class="custom-control-label font-weight-normal" for="perdido">Perdidos</label></div>
                                <div class="custom-control custom-checkbox so-previsto"><input type="checkbox" class="custom-control-input" id="pedidos"><label class="custom-control-label font-weight-normal" for="pedidos">Pedidos de venda e de compra</label></div>
                                <div class="custom-control custom-checkbox so-previsto"><input type="checkbox" class="custom-control-input" id="pedidos_sem_empresa" disabled><label class="custom-control-label font-weight-normal" for="pedidos_sem_empresa">Pedidos sem empresa</label></div>
                                <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="limite"><label class="custom-control-label font-weight-normal" for="limite">Limite das contas</label></div>
                                <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="contas_inativas"><label class="custom-control-label font-weight-normal" for="contas_inativas">Contas inativas</label></div>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="pd-indicadores fc-indicadores my-2" id="resumo" aria-live="polite"></div>
                <p class="ajuda mb-2" id="explicacao"></p>
            </div>
        </div>

        <div class="card">
            <div class="card-header d-flex flex-wrap align-items-center">
                <h2 class="card-title mr-auto">Dia a dia</h2>
                <small class="text-muted">Clique num valor para ver os títulos, cheques, cartões ou pedidos.</small>
            </div>
            <div class="card-body p-0">
                <div class="table-responsive">
                    <table class="table grid-padrao table-sm mb-0 fc-grade" id="grade">
                        <thead></thead>
                        <tbody><tr><td class="text-center text-muted py-4">Carregando…</td></tr></tbody>
                        <tfoot></tfoot>
                    </table>
                </div>
            </div>
        </div>

        <div class="row">
            <div class="col-12 col-xl-6">
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Saldo acumulado</h2></div>
                    <div class="card-body">
                        <p class="text-center text-muted py-4 mb-0 d-none" id="grafico_vazio">Sem movimento no período.</p>
                        <div class="fc-grafico"><canvas id="grafico" aria-label="Gráfico do saldo acumulado e dos créditos e débitos por dia" role="img"></canvas></div>
                    </div>
                </div>
            </div>
            <div class="col-12 col-xl-6">
                <div class="card">
                    <div class="card-header d-flex flex-wrap align-items-center">
                        <h2 class="card-title mr-auto">Contas do saldo inicial</h2>
                        <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="marcar_contas" checked><label class="custom-control-label font-weight-normal" for="marcar_contas">Todas</label></div>
                    </div>
                    <div class="card-body p-0">
                        <div class="table-responsive" style="max-height: 340px">
                            <table class="table grid-padrao table-sm mb-0" id="grade_contas">
                                <thead><tr><th style="width: 32px"></th><th>Conta</th><th class="text-right">Sistema</th><th class="text-right">Conciliado</th><th class="text-right">Pendência</th></tr></thead>
                                <tbody></tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="modal fade" id="modal_detalhe" tabindex="-1" role="dialog" aria-labelledby="modal_detalhe_titulo" aria-hidden="true">
    <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="modal_detalhe_titulo">Detalhes</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body p-0">
                <div class="table-responsive">
                    <table class="table grid-padrao table-sm mb-0" id="grade_detalhe"><thead></thead><tbody></tbody><tfoot></tfoot></table>
                </div>
            </div>
            <div class="modal-footer"><button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Fechar</button></div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
