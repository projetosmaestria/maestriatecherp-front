<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    /* Pedidos de compra (CRM e BI): só o que é exclusivo desta tela */
    .pc-linha { display: flex; flex-wrap: wrap; gap: 1rem; }
    .pc-linha > .card { margin-bottom: 0; min-width: 0; }
    .pc-grafico { position: relative; height: 300px; }
    .pc-situacoes .btn { margin: 0 .3rem .3rem 0; }
    .pc-chip { display: inline-flex; align-items: center; gap: .35rem; margin: .15rem .3rem .15rem 0; padding: .15rem .25rem .15rem .6rem; border-radius: 1rem; background: #e8eef7; color: #1f2937; font-size: .85rem; font-weight: 600; }
    .pc-chip button { border: 0; background: transparent; color: #4b5563; padding: 0 .35rem; line-height: 1; }
    #pc_tabela tbody tr { cursor: pointer; }
    #pc_tabela .pc-largo { min-width: 200px; }
    @media (max-width: 576px) { .pc-grafico { height: 260px; } #pc_tabela .pc-largo { min-width: 0; } }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>Pedidos de compra</h1>
                <small class="text-muted">Quanto, de quem e como a empresa compra</small>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-analise-de-pedidos-de-compra', 'a análise de pedidos de compra') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Pedidos com os filtros aplicados</h6>
                        <a <?= bloqueio_permissao('027.05') ?> class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a <?= bloqueio_permissao('027.05') ?> class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a <?= bloqueio_permissao('027.05') ?> class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="pc_filtros" class="tela-filtros" onsubmit="return false">
                    <div class="form-group">
                        <label for="pc_periodo">Período</label>
                        <select id="pc_periodo" class="form-control">
                            <option value="mes">Este mês</option>
                            <option value="mes_anterior">Mês anterior</option>
                            <option value="ano">Este ano</option>
                            <option value="12meses">Últimos 12 meses</option>
                            <option value="personalizado">Personalizado…</option>
                        </select>
                    </div>
                    <div class="form-group d-none" id="pc_datas">
                        <label for="pc_data_inicial">De / até</label>
                        <div class="d-flex" style="gap:.4rem">
                            <input type="date" id="pc_data_inicial" class="form-control" aria-label="Data inicial">
                            <input type="date" id="pc_data_final" class="form-control" aria-label="Data final">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="pc_filial">Empresa</label>
                        <select id="pc_filial" class="form-control"><option value="">Todas as minhas</option></select>
                    </div>
                    <div class="form-group">
                        <label for="pc_comprador">Comprador</label>
                        <select id="pc_comprador" class="form-control"><option value="">Todos</option></select>
                    </div>
                    <div class="form-group">
                        <label for="pc_forma">Forma de pagamento</label>
                        <select id="pc_forma" class="form-control"><option value="">Todas</option></select>
                    </div>
                    <div class="form-group">
                        <button type="button" id="pc_limpar" class="btn btn-light border" title="Limpar filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
                <div class="d-flex flex-wrap align-items-end mb-2" style="gap:.5rem 1.5rem">
                    <div>
                        <span class="d-block font-weight-bold mb-1" style="font-size:.85rem;color:#4b5563">Situações</span>
                        <div class="pilulas pc-situacoes" role="group" aria-label="Situações dos pedidos">
                            <?php foreach (['EA' => 'Em aberto', 'AI' => 'Aprovado', 'AP' => 'Aprovado parcial', 'FP' => 'Faturado parcial', 'FI' => 'Finalizado', 'BM' => 'Baixado', 'RE' => 'Reprovado', 'CA' => 'Cancelado'] as $sigla => $nome): ?>
                                <button type="button" class="btn btn-outline-secondary btn-sm pc-situacao" data-situacao="<?= $sigla ?>" aria-pressed="false"><?= $nome ?></button>
                            <?php endforeach ?>
                        </div>
                    </div>
                    <div>
                        <span class="d-block font-weight-bold mb-1" style="font-size:.85rem;color:#4b5563">Gráficos por</span>
                        <div class="pilulas" role="group" aria-label="Medida dos gráficos">
                            <button type="button" class="btn btn-outline-secondary btn-sm pc-medida" data-medida="valor">Valor</button>
                            <button type="button" class="btn btn-outline-secondary btn-sm pc-medida" data-medida="pedidos">Quantidade de pedidos</button>
                        </div>
                    </div>
                </div>
                <div class="tela-resumo" id="pc_resumo" aria-live="polite"></div>
            </div>
        </div>

        <div id="pc_sem_acesso" class="alert alert-warning d-none" role="alert"></div>

        <div id="pc_painel">
            <div class="kpis mb-3" id="pc_kpis"></div>

            <div class="card mb-3">
                <div class="card-header"><h2 class="card-title">Compras por mês <small class="text-muted">· 12 meses até o fim do período</small></h2></div>
                <div class="card-body"><div class="pc-grafico"><canvas id="pc_grafico_mensal" role="img" aria-label="Valor e quantidade de pedidos por mês"></canvas></div></div>
            </div>

            <div class="pc-linha mb-3">
                <?php foreach (['formas' => 'Por forma de pagamento', 'fornecedores' => 'Por fornecedor', 'compradores' => 'Por comprador', 'situacoes_valor' => 'Por situação'] as $id => $titulo): ?>
                    <div class="card" style="flex: 1 1 420px">
                        <div class="card-header"><h2 class="card-title"><?= $titulo ?> <small class="text-muted pc-sub-medida"></small></h2></div>
                        <div class="card-body"><div class="pc-grafico"><canvas id="pc_grafico_<?= $id ?>" role="img" aria-label="Pedidos de compra <?= mb_strtolower($titulo) ?>"></canvas></div></div>
                    </div>
                <?php endforeach ?>
            </div>

            <div class="card mb-3">
                <div class="card-header"><h2 class="card-title">Produtos mais comprados <small class="text-muted">· pelo valor</small></h2></div>
                <div class="card-body p-0"><div class="table-responsive" id="pc_produtos"></div></div>
            </div>

            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                    <h2 class="card-title">Pedidos</h2>
                    <div class="campo-busca-icone" style="max-width:300px">
                        <i class="fas fa-search" aria-hidden="true"></i>
                        <input type="search" id="pc_texto" class="form-control form-control-sm" autocomplete="off" placeholder="Buscar pedido, fornecedor ou comprador" aria-label="Buscar pedido">
                    </div>
                </div>
                <div class="card-body"><div id="pc_grid"></div></div>
            </div>

            <p class="text-muted small mt-2">Data da compra: data do pedido (sem ela, a de cadastro). Valor: total geral do pedido. Por padrão entram os pedidos aprovados, aprovados parcial, faturados parcial, finalizados e baixados. Clique numa barra para filtrar e num pedido para abri-lo em Compras &gt; Orçamentos.</p>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
