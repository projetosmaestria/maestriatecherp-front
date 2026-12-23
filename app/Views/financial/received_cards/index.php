<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php $conciliando = $modo === 'conciliar'; ?>
<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1><?= esc($pagetitle) ?></h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-cartoes-recebidos', 'os cartões recebidos') ?>
                <div class="btn-group">
                    <button <?= bloqueio_permissao($permissoes['relatorios']) ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <button <?= bloqueio_permissao('158.05') ?> type="button" class="btn <?= $conciliando ? 'btn-outline-primary' : 'btn-primary' ?>" id="btnNovo">
                    <i class="fas fa-plus mr-1"></i> Novo lançamento
                </button>
                <?php if ($conciliando): ?>
                    <button <?= bloqueio_permissao('158.02') ?> type="button" class="btn btn-primary" id="btnConciliar" disabled>
                        <i class="fas fa-check-double mr-1"></i> Conciliar <span class="badge badge-light ml-1 qtd-selecionados">0</span>
                    </button>
                <?php endif ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela" data-modo="<?= esc($modo) ?>"
    <?= bloqueio_permissao('158.02', 'data-aviso-conciliar') ?> <?= bloqueio_permissao('158.03', 'data-aviso-estornar') ?>
    <?= bloqueio_permissao('158.05', 'data-aviso-novo') ?> <?= bloqueio_permissao('158.06', 'data-aviso-trocar_cartao') ?>
    <?= bloqueio_permissao('158.07', 'data-aviso-excluir') ?> <?= bloqueio_permissao('158.08', 'data-aviso-nsu') ?>
    <?= bloqueio_permissao('158.09', 'data-aviso-autorizacao') ?> <?= bloqueio_permissao('102.01', 'data-aviso-receber') ?>>
    <div class="container-fluid">
        <!-- Totais: os do filtro e, na conciliação, os dos selecionados -->
        <div class="row" id="totais">
            <div class="col-md-<?= $conciliando ? '6' : '12' ?>">
                <div class="card card-totais mb-3">
                    <div class="card-body py-2">
                        <div class="titulo-totais"><i class="fas fa-filter mr-1"></i> No filtro <span class="badge badge-light border ml-1" id="tot_qtd">0</span></div>
                        <div class="d-flex flex-wrap valores-totais">
                            <div><small>Bruto</small><b id="tot_bruto">R$ 0,00</b></div>
                            <div><small>Taxas</small><b id="tot_taxa" class="text-danger">R$ 0,00</b></div>
                            <div><small>Líquido</small><b id="tot_liquido" class="text-success">R$ 0,00</b></div>
                        </div>
                    </div>
                </div>
            </div>
            <?php if ($conciliando): ?>
                <div class="col-md-6">
                    <div class="card card-totais card-selecionados mb-3">
                        <div class="card-body py-2">
                            <div class="titulo-totais d-flex justify-content-between align-items-center flex-wrap" style="gap:.4rem">
                                <span><i class="fas fa-check-square mr-1"></i> Selecionados <span class="badge badge-primary ml-1" id="sel_qtd">0</span></span>
                                <span>
                                    <a href="#" id="btnSelecionarFiltro" class="small mr-2">Selecionar todos do filtro</a>
                                    <a href="#" id="btnLimparSelecao" class="small text-muted d-none">Limpar seleção</a>
                                </span>
                            </div>
                            <div class="d-flex flex-wrap valores-totais">
                                <div><small>Bruto</small><b id="sel_bruto">R$ 0,00</b></div>
                                <div><small>Taxas</small><b id="sel_taxa" class="text-danger">R$ 0,00</b></div>
                                <div><small>Líquido</small><b id="sel_liquido" class="text-success">R$ 0,00</b></div>
                            </div>
                        </div>
                    </div>
                </div>
            <?php endif ?>
        </div>

        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Documento, NSU, autorização, código ou valor">
                        </div>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_conta">Conta</label>
                        <select id="filtro_conta" class="form-control"><option value="">Todas as contas</option></select>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_cartao">Cartão</label>
                        <select id="filtro_cartao" class="form-control"><option value="">Todos os cartões</option></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_empresa">Empresa</label>
                        <select id="filtro_empresa" class="form-control"><option value="">Todas</option></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Conciliado</label>
                        <select id="filtro_situacao" class="form-control"<?= $conciliando ? ' disabled title="Na conciliação aparecem só os lançamentos em aberto"' : '' ?>>
                            <?php foreach ($situacoes as $valor => $rotulo): ?>
                                <option value="<?= $valor ?>"><?= esc($rotulo) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_antecipacao">Antecipação</label>
                        <select id="filtro_antecipacao" class="form-control">
                            <?php foreach ($antecipacoes as $valor => $rotulo): ?>
                                <option value="<?= $valor ?>"><?= esc($rotulo) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_periodo">Período por</label>
                        <select id="filtro_periodo" class="form-control">
                            <?php foreach ($periodos as $valor => $rotulo): ?>
                                <option value="<?= $valor ?>"><?= esc($rotulo) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_inicial">De</label>
                        <input type="date" id="filtro_inicial" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_final">até</label>
                        <input type="date" id="filtro_final" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_valor_inicial">Valor bruto de</label>
                        <input type="text" id="filtro_valor_inicial" class="form-control text-right" inputmode="decimal" placeholder="0,00" autocomplete="off">
                    </div>
                    <div class="form-group">
                        <label for="filtro_valor_final">até</label>
                        <input type="text" id="filtro_valor_final" class="form-control text-right" inputmode="decimal" placeholder="0,00" autocomplete="off">
                    </div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do lançamento, da conta, do cartão ou do título de origem">
                                <i class="fas fa-sliders-h mr-1"></i> Filtro avançado <span class="badge badge-primary fa-qtd d-none"></span>
                            </button>
                            <button type="button" class="btn btn-outline-primary dropdown-toggle dropdown-toggle-split" data-toggle="dropdown" aria-expanded="false" title="Filtros salvos e prontos">
                                <span class="sr-only">Filtros salvos</span>
                            </button>
                            <div class="dropdown-menu dropdown-menu-right" id="menu_filtros_salvos"></div>
                        </div>
                        <button type="button" id="btnColunasGrid" class="btn btn-outline-secondary" title="Escolher as colunas da grid (vale só para você)">
                            <i class="fas fa-columns mr-1"></i> Colunas
                        </button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar aos filtros iniciais (lançados neste mês)">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
                <div class="legenda-credito small text-muted mt-1">
                    <span class="mr-3"><span class="selo-cor bg-primary"></span>A receber</span>
                    <span class="mr-3"><span class="selo-cor bg-warning"></span>Crédito hoje</span>
                    <span class="mr-3"><span class="selo-cor bg-danger"></span>Crédito vencido sem conciliar</span>
                    <span class="mr-3"><span class="selo-cor bg-success"></span>Conciliado</span>
                    <span><span class="selo-cor bg-info"></span>Antecipado</span>
                </div>
            </div>

            <div class="card-body pt-0">
                <div id="grid-lista"></div>
            </div>
        </div>
    </div>
</div>

<!-- Histórico na prévia do lançamento (permissão 065.01 do Log de usuário) -->
<?= $this->include('includes/modelo_historico') ?>

<style>
    .card-totais .titulo-totais { font-size: .8rem; font-weight: 600; color: #6c757d; text-transform: uppercase; letter-spacing: .02em; margin-bottom: .2rem; }
    .card-totais .valores-totais { gap: 1.75rem; }
    .card-totais .valores-totais small { display: block; color: #6c757d; font-size: .75rem; }
    .card-totais .valores-totais b { font-size: 1.15rem; font-variant-numeric: tabular-nums; }
    .card-selecionados { border-left: 3px solid #3d5170; }
    .selo-cor { display: inline-block; width: .6rem; height: .6rem; border-radius: 50%; margin-right: .3rem; vertical-align: middle; }
    #datatable-cartoes-lista tr.linha-selecionada td { background: #eaf1fb; }
    #modal-acao-registro .obrigatorio::after { content: " *"; color: #dc3545; }
    #modal-acao-registro .tabela-conciliacao input { max-width: 7.5rem; margin-left: auto; }
</style>

<?= $this->endSection() ?>
