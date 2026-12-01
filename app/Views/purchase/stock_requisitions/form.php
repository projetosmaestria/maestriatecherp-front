<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$avisos = [
    'alterar' => '053.03', 'copiar' => '053.02', 'imprimir' => '053.04', 'cancelar' => '053.05', 'estornar' => '053.05',
    'aguardar' => '053.05', 'reabrir' => '053.05', 'efetuar' => '053.06', 'produto' => '009.01', 'movimentacao' => '051.01',
];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigo) => bloqueio_permissao($codigo, 'data-aviso-' . $acao), array_keys($avisos), $avisos)));
$usuario = session()->get('user_data') ?? [];
$titulos = ['create' => 'Nova requisição', 'edit' => 'Alterar requisição', 'view' => 'Requisição'];
?>

<style>
    /* Produtos da requisição: um cartão por produto */
    .item-req { border: 1px solid var(--tn-borda); border-radius: var(--tn-raio-campo); padding: .75rem .75rem .25rem; margin-bottom: .75rem; background: var(--tn-cartao); }
    .item-req .form-group { margin-bottom: .5rem; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1><?= esc($titulos[$method] ?? $titulos['view']) ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
                <p id="req_subtitulo"><?= $method === 'create' ? 'O setor pede o material; o estoque só sai quando a requisição é efetuada, do setor da baixa escolhido na hora' : '' ?></p>
            </div>
            <div class="tela-acoes" id="selos_req"></div>
        </div>
    </div>
</div>

<div class="content tela" <?= $atributosAvisos ?>>
    <div class="container-fluid">
        <form id="form-req" novalidate onsubmit="return false">
            <input type="hidden" id="id" value="<?= esc($id ?? '') ?>">
            <input type="hidden" id="usuario_codigo" value="<?= esc($usuario['id'] ?? '') ?>">
            <input type="hidden" id="usuario_nome" value="<?= esc($usuario['nome'] ?? '') ?>">
            <div class="card card-body py-2 mb-3 d-none" id="aviso_situacao" role="status"></div>

            <?php if ($leitura): ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Dados da requisição</h2></div>
                    <div class="card-body pb-1" id="dados_req">
                        <div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando…</div>
                    </div>
                </div>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Produtos <small class="text-muted" id="resumo_itens"></small></h2></div>
                    <div class="card-body pb-1" id="itens_req"></div>
                </div>
            <?php else: ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Dados da requisição</h2></div>
                    <div class="card-body pb-1">
                        <div class="row">
                            <div class="col-12 col-md-6 col-xl-4">
                                <div class="form-group">
                                    <label for="destino" class="obrigatorio">Setor requisitante</label>
                                    <select id="destino" class="form-control"><option value="">Selecione</option></select>
                                    <div class="ajuda">Setor que pediu o material. O estoque não entra nele: a requisição é consumo.</div>
                                </div>
                            </div>
                            <div class="col-6 col-md-3 col-xl-2">
                                <div class="form-group">
                                    <label for="data_mov" class="obrigatorio">Data</label>
                                    <input type="date" id="data_mov" class="form-control">
                                </div>
                            </div>
                            <div class="col-12 col-md-6 col-xl-6">
                                <div class="form-group">
                                    <label for="requerente_texto" class="obrigatorio">Requerente</label>
                                    <div class="input-group">
                                        <input type="text" id="requerente_texto" class="form-control" readonly placeholder="Quem pediu o material">
                                        <div class="input-group-append"><button type="button" class="btn btn-default" id="btn_requerente" title="Escolher o requerente"><i class="fa fa-search"></i></button></div>
                                    </div>
                                    <input type="hidden" id="requerente">
                                    <div class="ajuda">Vem com você; troque se estiver lançando para outro colaborador.</div>
                                </div>
                            </div>
                            <div class="col-12 col-md-6 col-xl-4">
                                <div class="form-group">
                                    <label for="centro_custo">Centro de custo</label>
                                    <select id="centro_custo" class="form-control"><option value="">Sem centro de custo</option></select>
                                </div>
                            </div>
                            <div class="col-12 col-md-6 col-xl-4">
                                <div class="form-group">
                                    <label for="pedido_texto">Pedido de venda</label>
                                    <div class="input-group">
                                        <input type="text" id="pedido_texto" class="form-control" readonly placeholder="Sem pedido">
                                        <div class="input-group-append"><button type="button" class="btn btn-default" id="btn_pedido" title="Escolher o pedido"><i class="fa fa-search"></i></button></div>
                                    </div>
                                    <input type="hidden" id="pedido">
                                    <div class="ajuda">Opcional: fica gravado na requisição e permite trazer os itens do pedido.</div>
                                </div>
                            </div>
                            <div class="col-12">
                                <div class="form-group">
                                    <label for="historico" class="obrigatorio">Histórico</label>
                                    <textarea id="historico" class="form-control" rows="2" maxlength="1000" placeholder="Ex.: material de limpeza do mostruário"></textarea>
                                    <div class="ajuda">Para que é o material. Escolher o pedido preenche o histórico, como no SAX desktop (você pode alterar).</div>
                                    <div class="campo-alerta d-none" id="historico_alerta"></div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="card">
                    <div class="card-header"><h2 class="card-title">Produtos <small class="text-muted" id="resumo_itens"></small></h2></div>
                    <div class="card-body pb-2">
                        <div id="lista_itens"></div>
                        <p class="ajuda mb-2">O mesmo produto não se repete. A quantidade é na unidade escolhida (a sugerida é a de fator 1). O setor da baixa, o saldo e os lotes/séries são escolhidos ao efetuar.</p>
                        <button type="button" class="btn btn-light border" id="btn_adicionar_item"><i class="fas fa-plus mr-1"></i> Adicionar produto</button>
                        <button type="button" class="btn btn-light border" id="btn_itens_pedido"><i class="fas fa-file-signature mr-1"></i> Trazer itens do pedido</button>
                    </div>
                </div>
            <?php endif ?>

            <?php if ($method !== 'create'): ?>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('purchase/stock_requisitions') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_mais_acoes"></div>
                    </div>
                    <a <?= bloqueio_permissao('053.03') ?> href="<?= base_url('purchase/stock_requisitions/edit/' . (int) ($id ?? 0)) ?>" id="btn_editar" class="btn btn-outline-primary d-none"><i class="fas fa-pen mr-1"></i> Editar</a>
                    <button <?= bloqueio_permissao('053.06') ?> type="button" id="btn_efetuar" class="btn btn-primary d-none"><i class="fas fa-check-double mr-1"></i> Efetuar</button>
                <?php else: ?>
                    <a href="<?= base_url('purchase/stock_requisitions' . ($method === 'edit' ? '/view/' . (int) $id : '')) ?>" class="btn btn-outline-secondary" id="btn_cancelar">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
