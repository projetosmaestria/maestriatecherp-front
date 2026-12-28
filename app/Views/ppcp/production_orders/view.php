<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>Ordem de produção <span id="titulo_op" class="grid-numero"><?= esc($id) ?></span></h1>
                <small class="text-muted" id="subtitulo_op"></small>
            </div>
            <div class="tela-acoes" id="selos_op"></div>
        </div>
    </div>
</div>

<?php
$avisosAcoes = [
    'encerrar' => '424.06', 'parcial' => '424.08', 'estornar_parcial' => '424.09', 'estornar' => '424.07', 'separar' => '424.05',
    'relatorio' => '424.04', 'imprimir_modelo' => '424.04', 'etiquetas' => '400.08', 'etiquetas_operacao' => '400.08', 'etiquetas_modelo' => '400.08', 'operacoes' => '400.01', 'apontamentos' => '400.01', 'painel' => '400.01', 'excluir' => '424.11',
    'etiquetas_acima' => '703.01', 'saldo' => '424.02', 'editar' => '424.03', 'duplicar' => '424.02', 'ajuste_empenho' => '1038.01',
];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigo) => bloqueio_permissao($codigo, 'data-aviso-' . $acao), array_keys($avisosAcoes), $avisosAcoes)));
?>
<div class="content tela" <?= $atributosAvisos ?> data-id="<?= esc($id) ?>">
    <div class="container-fluid">
        <div id="carregando_op" class="text-center text-muted py-5"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando a ordem de produção...</div>
        <div id="erro_op" class="alert alert-warning d-none"></div>

        <div id="conteudo_op" class="d-none">
            <div class="row">
                <div class="col-12 col-xl-7">
                    <div class="card">
                        <div class="card-header"><h2 class="card-title">Dados da ordem</h2></div>
                        <div class="card-body pb-1">
                            <div class="row">
                                <div class="col-12 col-md-8"><div class="form-group"><label>Produto</label><div class="grid-titulo" id="op_produto"></div><div class="grid-subtitulo" id="op_produto_detalhe"></div></div></div>
                                <div class="col-6 col-md-4"><div class="form-group"><label>Quantidade a produzir</label><div class="grid-numero" id="op_quantidade"></div></div></div>
                                <div class="col-6 col-md-4"><div class="form-group"><label>Situação</label><div id="op_situacao"></div></div></div>
                                <div class="col-6 col-md-4"><div class="form-group"><label>Código da produção</label><div class="grid-numero" id="op_cod_producao"></div></div></div>
                                <div class="col-6 col-md-4"><div class="form-group"><label>Empresa</label><div id="op_empresa"></div></div></div>
                                <div class="col-6 col-md-4"><div class="form-group"><label>Responsável</label><div id="op_responsavel"></div></div></div>
                                <div class="col-6 col-md-4"><div class="form-group"><label>Setor do produto acabado</label><div id="op_setor"></div></div></div>
                                <div class="col-6 col-md-4"><div class="form-group"><label>Lote</label><div id="op_lote"></div></div></div>
                                <div class="col-12 col-md-8"><div class="form-group"><label>Roteiro de origem</label><div id="op_roteiro"></div></div></div>
                                <div class="col-12"><div class="form-group"><label>Observações</label><div id="op_observacoes" style="white-space:pre-line"></div></div></div>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="col-12 col-xl-5">
                    <div class="card">
                        <div class="card-header"><h2 class="card-title">Datas e andamento</h2></div>
                        <div class="card-body" id="op_andamento"></div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header d-flex align-items-center"><h2 class="card-title">Operações</h2></div>
                <div class="card-body" id="op_operacoes"><div class="text-muted">Carregando…</div></div>
            </div>
            <div class="row">
                <div class="col-12 col-xl-7">
                    <div class="card">
                        <div class="card-header"><h2 class="card-title">Componentes e empenho</h2></div>
                        <div class="card-body" id="op_componentes"><div class="text-muted">Carregando…</div></div>
                    </div>
                </div>
                <div class="col-12 col-xl-5">
                    <div class="card">
                        <div class="card-header"><h2 class="card-title">Pedidos de origem</h2></div>
                        <div class="card-body" id="op_pedidos"></div>
                    </div>
                    <div class="card">
                        <div class="card-header"><h2 class="card-title">Apontamentos</h2></div>
                        <div class="card-body" id="op_apontamentos"></div>
                    </div>
                </div>
            </div>

            <div class="secoes-recolhiveis mt-1">
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_caracteristicas" role="button" aria-expanded="false" aria-controls="secao_caracteristicas">
                            <span>Características <small><span id="resumo_caracteristicas"></span></small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_caracteristicas" class="collapse"><div class="card-body" id="op_caracteristicas"><div class="text-muted">Carregando…</div></div></div>
                </div>
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_imagens" role="button" aria-expanded="false" aria-controls="secao_imagens">
                            <span>Imagens <small><span id="resumo_imagens"></span></small> <small class="d-none d-md-inline">· para incluir ou remover, use Editar</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_imagens" class="collapse"><div class="card-body"><div class="fotos-produto" id="lista_imagens"><p class="text-muted mb-0">Carregando...</p></div></div></div>
                </div>
                <?= $this->include('includes/historico_alteracoes') ?>
            </div>
        </div>

        <div class="barra-acoes">
            <a href="<?= base_url('ppcp/production_orders') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
            <a <?= bloqueio_permissao('424.03') ?> href="<?= base_url('ppcp/production_orders/edit/' . $id) ?>" class="btn btn-outline-primary" id="btn_editar_op" title="Editar a ordem de produção"><i class="fas fa-pen mr-1"></i> Editar</a>
            <div class="btn-group dropup">
                <button type="button" class="btn btn-primary dropdown-toggle" data-toggle="dropdown" aria-expanded="false" id="btn_mais_acoes" disabled><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_mais_acoes"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
