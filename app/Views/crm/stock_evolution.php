<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    /* Evolução do estoque: só o que é exclusivo desta tela */
    .ee-linha { display: flex; flex-wrap: wrap; gap: 1rem; }
    .ee-linha > .card { margin-bottom: 0; min-width: 0; }
    .ee-grafico { position: relative; height: 320px; }
    .ee-grafico-barra { position: relative; height: 300px; }
    .ee-chip { display: inline-flex; align-items: center; gap: .35rem; margin: .15rem .3rem .15rem 0; padding: .15rem .25rem .15rem .6rem; border-radius: 1rem; background: #e8eef7; color: #1f2937; font-size: .85rem; font-weight: 600; }
    .ee-chip button { border: 0; background: transparent; color: #4b5563; padding: 0 .35rem; line-height: 1; }
    .ee-negativo { color: #b91c1c; font-weight: 600; }
    @media (max-width: 576px) { .ee-grafico { height: 260px; } }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>Evolução do estoque</h1>
                <small class="text-muted">Saldo e valor do estoque no fim de cada mês</small>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-evolucao-do-estoque', 'a evolução do estoque') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a <?= bloqueio_permissao('051.02') ?> class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a <?= bloqueio_permissao('051.02') ?> class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a <?= bloqueio_permissao('051.02') ?> class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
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
                <form id="ee_filtros" class="tela-filtros" onsubmit="return false">
                    <div class="form-group">
                        <label for="ee_ano">Ano</label>
                        <select id="ee_ano" class="form-control"></select>
                    </div>
                    <div class="form-group">
                        <label for="ee_mes">Mês</label>
                        <select id="ee_mes" class="form-control">
                            <?php foreach (['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'] as $i => $nome): ?>
                                <option value="<?= $i + 1 ?>"><?= $nome ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="ee_filial">Empresa</label>
                        <select id="ee_filial" class="form-control"><option value="">Todas</option></select>
                    </div>
                    <div class="form-group">
                        <label for="ee_setor">Setor de estoque</label>
                        <select id="ee_setor" class="form-control"><option value="">Todos</option></select>
                    </div>
                    <div class="form-group">
                        <label for="ee_marca">Marca</label>
                        <select id="ee_marca" class="form-control"><option value="">Todas</option><option value="0">Sem marca</option></select>
                    </div>
                    <div class="form-group">
                        <label for="ee_grupo">Grupo</label>
                        <select id="ee_grupo" class="form-control"><option value="">Todos</option><option value="0">Sem grupo</option></select>
                    </div>
                    <div class="form-group">
                        <button type="button" id="ee_limpar" class="btn btn-light border" title="Limpar filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
                <div class="d-flex flex-wrap align-items-end mb-2" style="gap:.75rem 1.5rem">
                    <div>
                        <span class="d-block font-weight-bold mb-1" style="font-size:.85rem;color:#4b5563">Valor pelo</span>
                        <div class="pilulas" role="group" aria-label="Custo usado no valor">
                            <button type="button" class="btn btn-outline-secondary btn-sm ee-custo" data-custo="medio">Custo médio</button>
                            <button type="button" class="btn btn-outline-secondary btn-sm ee-custo" data-custo="ultimo">Último custo</button>
                        </div>
                    </div>
                    <div>
                        <span class="d-block font-weight-bold mb-1" style="font-size:.85rem;color:#4b5563">Distribuição por</span>
                        <div class="pilulas" role="group" aria-label="Medida da distribuição">
                            <button type="button" class="btn btn-outline-secondary btn-sm ee-medida" data-medida="quantidade">Quantidade</button>
                            <button type="button" class="btn btn-outline-secondary btn-sm ee-medida" data-medida="valor">Valor</button>
                        </div>
                    </div>
                </div>
                <div class="tela-resumo" id="ee_resumo" aria-live="polite"></div>
            </div>
        </div>

        <div id="ee_sem_acesso" class="alert alert-warning d-none" role="alert"></div>

        <div id="ee_painel" data-aviso-custos="<?= esc(has_permission('009.11') ? '' : aviso_permissao('009.11'), 'attr') ?>">
            <div class="kpis mb-3" id="ee_kpis"></div>

            <div class="card mb-3">
                <div class="card-header"><h2 class="card-title" id="ee_titulo_evolucao">Valor e quantidade em estoque no fim de cada mês</h2></div>
                <div class="card-body"><div class="ee-grafico"><canvas id="ee_grafico_evolucao" role="img" aria-label="Valor e quantidade em estoque por mês"></canvas></div></div>
            </div>

            <div class="ee-linha mb-3">
                <?php foreach (['setores_lista' => 'Por setor', 'marcas' => 'Por marca', 'fornecedores' => 'Por fornecedor', 'grupos' => 'Por grupo'] as $id => $titulo): ?>
                    <div class="card" style="flex: 1 1 420px">
                        <div class="card-header"><h2 class="card-title"><?= $titulo ?> <small class="text-muted ee-sub-medida"></small></h2></div>
                        <div class="card-body"><div class="ee-grafico-barra"><canvas id="ee_grafico_<?= $id ?>" role="img" aria-label="Estoque <?= mb_strtolower($titulo) ?>"></canvas></div></div>
                    </div>
                <?php endforeach ?>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Produtos de maior valor <small class="text-muted">· no fim do mês escolhido, com o mês anterior</small></h2></div>
                <div class="card-body p-0"><div class="table-responsive" id="ee_produtos"></div></div>
            </div>

            <p class="text-muted small mt-2">Saldo no fim do mês = estoque atual do setor menos as entradas e mais as saídas registradas depois dessa data (quantidade na unidade de estoque). Valor: saldo × custo médio (ou último custo) gravado no último movimento do produto até o fim do mês; sem movimento, o custo atual do cadastro. Saldos negativos entram nas somas. Clique numa barra para filtrar.</p>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
