<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$inclusao = $method == 'create';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo repasse personalizado', 'edit' => 'Reapurar repasse personalizado', 'view' => 'Repasse personalizado'][$method] ?? 'Repasse personalizado';
$subtitulo = [
    'create' => 'Escolha os filtros e apure: entram os títulos de repasse pagos no período (ou da ordem de repasse), um item por imóvel e locação.',
    'edit' => 'Os itens apurados antes são trocados pelos da nova apuração (se nada for encontrado, o relatório continua como está).',
    'view' => '',
][$method] ?? '';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
                <small class="text-muted" id="repasse_subtitulo"><?= esc($subtitulo) ?></small>
            </div>
        </div>
    </div>
</div>

<div class="content tela" data-modo="<?= esc($method) ?>" <?= bloqueio_permissao('457.01', 'data-aviso-repasse') ?> <?= bloqueio_permissao('456.01', 'data-aviso-ordem') ?>
    <?= bloqueio_permissao('002.01', 'data-aviso-proprietario') ?>>
    <div class="container-fluid">
        <form id="form-repasse" novalidate onsubmit="return false">
            <?php if (!$inclusao): ?>
                <input type="hidden" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Filtros da apuração</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-4">
                            <div class="form-group">
                                <label for="filial">Empresa</label>
                                <select class="form-control" id="filial" <?= $bloqueio ?>>
                                    <option value="0">Todas as empresas</option>
                                </select>
                                <div class="ajuda">Só as empresas liberadas para você. Em "Todas", entram as empresas liberadas.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-4">
                            <div class="form-group">
                                <label for="proprietario_texto">Proprietário</label>
                                <div class="input-group">
                                    <input type="text" id="proprietario_texto" class="form-control" readonly placeholder="Todos os proprietários" <?= $bloqueio ?>>
                                    <input type="hidden" id="proprietario">
                                    <?php if (!$leitura): ?>
                                        <div class="input-group-append">
                                            <button type="button" class="btn btn-outline-secondary" id="btnBuscarProprietario" title="Escolher o proprietário"><i class="fas fa-search"></i></button>
                                            <button type="button" class="btn btn-outline-secondary d-none" id="btnLimparProprietario" title="Todos os proprietários"><i class="fas fa-times"></i></button>
                                        </div>
                                    <?php endif ?>
                                </div>
                                <div class="ajuda">O fornecedor dos títulos de repasse. Vazio: todos.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-4">
                            <div class="form-group">
                                <label for="locatario_texto">Locatário</label>
                                <div class="input-group">
                                    <input type="text" id="locatario_texto" class="form-control" readonly placeholder="Todos os locatários" <?= $bloqueio ?>>
                                    <input type="hidden" id="locatario">
                                    <?php if (!$leitura): ?>
                                        <div class="input-group-append">
                                            <button type="button" class="btn btn-outline-secondary" id="btnBuscarLocatario" title="Escolher o locatário"><i class="fas fa-search"></i></button>
                                            <button type="button" class="btn btn-outline-secondary d-none" id="btnLimparLocatario" title="Todos os locatários"><i class="fas fa-times"></i></button>
                                        </div>
                                    <?php endif ?>
                                </div>
                                <div class="ajuda">Só o movimento das locações deste cliente. Vazio: todos.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Período</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="ordem_repasse_texto">Ordem de repasse</label>
                                <div class="input-group">
                                    <input type="text" id="ordem_repasse_texto" class="form-control" readonly placeholder="Nenhuma: apurar pelo período de pagamento" <?= $bloqueio ?>>
                                    <input type="hidden" id="ordem_repasse">
                                    <?php if (!$leitura): ?>
                                        <div class="input-group-append">
                                            <button type="button" class="btn btn-outline-secondary" id="btnBuscarOrdem" title="Escolher a ordem de repasse"><i class="fas fa-search"></i></button>
                                            <button type="button" class="btn btn-outline-secondary d-none" id="btnLimparOrdem" title="Apurar pelo período de pagamento"><i class="fas fa-times"></i></button>
                                        </div>
                                    <?php endif ?>
                                </div>
                                <div class="ajuda">Com a ordem, entram os títulos de repasse dela, e a empresa e o período são os da ordem.</div>
                            </div>
                        </div>
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="data_pag_inicial" class="obrigatorio">Pagamento de</label>
                                <input type="date" class="form-control" id="data_pag_inicial" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="data_pag_final" class="obrigatorio">até</label>
                                <input type="date" class="form-control" id="data_pag_final" <?= $bloqueio ?>>
                            </div>
                        </div>
                    </div>
                    <div class="ajuda mb-3" id="ajuda_periodo">Sem ordem de repasse, entram os títulos de repasse pagos neste período. Ao mudar a data inicial, a final vai para o fim do mês.</div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Relatório</h2></div>
                <div class="card-body">
                    <div class="custom-control custom-checkbox">
                        <input type="checkbox" class="custom-control-input" id="exibir_extras" checked <?= $bloqueio ?>>
                        <label class="custom-control-label" for="exibir_extras">Exibir detalhes dos extras</label>
                    </div>
                    <div class="ajuda">Opção padrão ao imprimir: abaixo de cada item com outros valores, os lançamentos extras do imóvel na ordem de repasse.</div>
                </div>
            </div>

            <?php if ($leitura): ?>
                <div class="card" id="card_resultado">
                    <div class="card-header"><h2 class="card-title">Totais</h2></div>
                    <div class="card-body">
                        <div class="row">
                            <div class="col-12 col-lg-6 mb-3 mb-lg-0" id="resultado_totais"><p class="text-muted mb-0">Carregando...</p></div>
                            <div class="col-12 col-lg-6">
                                <h3 class="h6 text-muted">Por tipo de lançamento</h3>
                                <div id="resultado_tipos"></div>
                                <div class="small text-muted mt-2" id="resultado_apuracao"></div>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="card" id="card_itens">
                    <div class="card-header d-flex flex-wrap justify-content-between align-items-center" style="gap:.5rem">
                        <h2 class="card-title mb-0">Itens apurados <small class="text-muted" id="itens_qtd"></small></h2>
                        <div class="btn-group btn-group-sm">
                            <a <?= bloqueio_permissao('457.01') ?> href="<?= base_url('realty/custom_transfers/itens/' . $id . '/xlsx') ?>" target="_blank" rel="noopener" class="btn btn-outline-secondary"><i class="fas fa-file-excel mr-1 text-success"></i>XLSX</a>
                            <a <?= bloqueio_permissao('457.01') ?> href="<?= base_url('realty/custom_transfers/itens/' . $id . '/csv') ?>" target="_blank" rel="noopener" class="btn btn-outline-secondary"><i class="fas fa-file-csv mr-1"></i>CSV</a>
                        </div>
                    </div>
                    <div class="card-body" id="itens_lista"><p class="text-muted mb-0">Carregando...</p></div>
                </div>
            <?php endif ?>

            <?php if (!$inclusao): ?>
                <div class="secoes-recolhiveis mt-3">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <!-- Barra de ações: fica fixa no rodapé enquanto a tela rola -->
            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('realty/custom_transfers') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <button type="button" id="btn_imprimir" class="btn btn-outline-primary" <?= bloqueio_permissao('457.01') ?>><i class="fas fa-print mr-1"></i> Imprimir</button>
                    <a <?= bloqueio_permissao('457.01') ?> href="<?= base_url('realty/custom_transfers/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-sync-alt mr-1"></i> Reapurar</a>
                <?php else: ?>
                    <a href="<?= base_url('realty/custom_transfers') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_apurar" class="btn btn-primary"><i class="fas fa-calculator mr-1"></i> <?= $inclusao ? 'Apurar' : 'Reapurar' ?></button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>

<?= $this->endSection() ?>
