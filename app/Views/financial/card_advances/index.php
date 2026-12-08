<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * Antecipação de cartões recebidos (CadAntecipaCartao.pas do desktop): listagem com os filtros do desktop (em aberto /
 * efetuadas e a busca) mais conta, cartão e período, os totais do filtro e as ações de cada antecipação (detalhes,
 * alterar, efetuar, estornar, excluir). Dados pela API (/antecipacao_cartao).
 */
?>
<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Antecipação de cartões</h1>
                <p>Recebíveis de cartão adiantados pelo banco ou adquirente. Em aberto, a antecipação só reserva os recebíveis; ao efetuar, o crédito e os juros entram na conta.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-antecipacao-de-cartoes', 'a antecipação de cartões') ?>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('157.07') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Relatórios
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Lista em PDF</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('157.02') ?> href="<?= base_url('financial/card_advances/create') ?>" class="btn btn-primary" id="btnNovo">
                    <i class="fas fa-plus mr-1"></i> Nova antecipação
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela"
    <?= bloqueio_permissao('157.03', 'data-aviso-efetuar') ?> <?= bloqueio_permissao('157.04', 'data-aviso-alterar') ?>
    <?= bloqueio_permissao('157.05', 'data-aviso-estornar') ?> <?= bloqueio_permissao('157.06', 'data-aviso-excluir') ?>>
    <div class="container-fluid">
        <div class="card card-totais mb-3">
            <div class="card-body py-2">
                <div class="titulo-totais"><i class="fas fa-filter mr-1"></i> No filtro <span class="badge badge-light border ml-1" id="tot_qtd">0</span></div>
                <div class="d-flex flex-wrap valores-totais">
                    <div><small>Bruto dos recebíveis</small><b id="tot_bruto">R$ 0,00</b></div>
                    <div><small>Tarifas e juros</small><b id="tot_juros" class="text-danger">R$ 0,00</b></div>
                    <div><small>Recebido</small><b id="tot_recebido" class="text-success">R$ 0,00</b></div>
                </div>
            </div>
        </div>

        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Código, histórico, conta, cartão ou centro de custo">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control">
                            <?php foreach ($situacoes as $valor => $rotulo): ?>
                                <option value="<?= $valor ?>"><?= esc($rotulo) ?></option>
                            <?php endforeach ?>
                        </select>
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
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar aos filtros iniciais (em aberto, todas as datas)">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
            </div>

            <div class="card-body pt-0">
                <table id="datatable-antecipacoes" class="table grid-padrao w-100">
                    <thead>
                        <tr>
                            <th>Situação</th>
                            <th>Cód.</th>
                            <th>Conta / cartão</th>
                            <th>Antecipação</th>
                            <th>Efetivação</th>
                            <th class="text-right">Recebíveis</th>
                            <th class="text-right">Bruto</th>
                            <th class="text-right">Tarifas/juros</th>
                            <th class="text-right">Recebido</th>
                            <th></th>
                        </tr>
                    </thead>
                    <tbody></tbody>
                </table>
            </div>
        </div>
    </div>
</div>

<style>
    .card-totais .titulo-totais { font-size: .8rem; font-weight: 600; color: #6c757d; text-transform: uppercase; letter-spacing: .02em; margin-bottom: .2rem; }
    .card-totais .valores-totais { gap: 1.75rem; }
    .card-totais .valores-totais small { display: block; color: #6c757d; font-size: .75rem; }
    .card-totais .valores-totais b { font-size: 1.15rem; font-variant-numeric: tabular-nums; }
</style>

<?= $this->endSection() ?>
