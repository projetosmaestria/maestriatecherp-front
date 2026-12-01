<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css">
<style>
    /* Vendas por região: só o que é exclusivo desta tela */
    .vr-linha { display: flex; flex-wrap: wrap; gap: 1rem; }
    .vr-linha > .card { margin-bottom: 0; min-width: 0; }
    #vr_mapa { height: 520px; border-radius: .4rem; z-index: 0; }
    .vr-tabela { font-size: .9rem; }
    .vr-tabela th { white-space: nowrap; }
    .vr-tabela td { vertical-align: middle; }
    .vr-tabela tr.vr-estado td { font-weight: 700; background: var(--tn-fundo); cursor: pointer; }
    .vr-tabela tr.vr-cidade td:first-child { padding-left: 1.6rem; }
    .vr-tabela tr.vr-cidade { cursor: pointer; }
    .vr-tabela tr.vr-bairro td { background: #f8fafc; font-size: .85rem; }
    .vr-tabela tr.vr-bairro td:first-child { padding-left: 3rem; }
    .vr-tabela tr.vr-escolhida td { background: var(--tn-claro); }
    .vr-tabela tr.vr-total td { font-weight: 700; border-top: 2px solid var(--tn-borda-forte); }
    .vr-sobe { color: var(--tn-ok); font-weight: 600; } .vr-desce { color: var(--tn-erro); font-weight: 600; } .vr-igual { color: var(--tn-texto-2); }
    .vr-seta { display: inline-block; width: .9rem; }
    /* Ícone (▸ / +) e nome juntos: o nome longo quebra ao lado do ícone, não abaixo dele */
    .vr-nome { display: inline-flex; align-items: baseline; gap: .4rem; }
    .vr-nome > i { flex: none; }
    .vr-rolagem { max-height: 520px; overflow: auto; }
    .vr-bairros { border-left: 4px solid var(--tn-principal); }
    .vr-legenda { display: flex; flex-wrap: wrap; gap: .25rem 1rem; font-size: .8rem; color: var(--tn-texto-2); margin-top: .4rem; }
    .vr-legenda span::before { content: ""; display: inline-block; width: .75rem; height: .75rem; border-radius: 50%; margin-right: .3rem; vertical-align: -1px; background: var(--cor); }
    .vr-popup td { padding: 1px 6px 1px 0; }
    @media (max-width: 576px) { #vr_mapa { height: 340px; } .vr-rolagem { max-height: none; } }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>Vendas por região</h1>
                <small class="text-muted">Faturamento por estado, cidade e bairro do cliente</small>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-vendas-por-regiao', 'as vendas por região') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Estados e cidades com os filtros aplicados</h6>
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
        <div class="card">
            <div class="card-body pb-2">
                <form id="vr_filtros" class="tela-filtros" onsubmit="return false">
                    <div class="form-group">
                        <label for="vr_periodo">Período</label>
                        <select id="vr_periodo" class="form-control" <?= bloqueio_permissao('394.05', 'data-sem-permissao-periodo') ?>>
                            <option value="mes">Este mês</option>
                            <option value="mes_anterior">Mês anterior</option>
                            <option value="ano">Este ano</option>
                            <option value="12meses">Últimos 12 meses</option>
                            <option value="personalizado">Personalizado…</option>
                        </select>
                    </div>
                    <div class="form-group filtro-largo d-none" id="vr_datas">
                        <label for="vr_data_inicial">De / até</label>
                        <div class="d-flex" style="gap:.4rem">
                            <input type="date" id="vr_data_inicial" class="form-control" aria-label="Data inicial">
                            <input type="date" id="vr_data_final" class="form-control" aria-label="Data final">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="vr_filial">Empresa</label>
                        <select id="vr_filial" class="form-control"><option value="">Todas as minhas</option></select>
                    </div>
                    <div class="form-group">
                        <label for="vr_vendedor">Vendedor</label>
                        <select id="vr_vendedor" class="form-control"><option value="">Todos do escopo</option></select>
                    </div>
                    <div class="form-group">
                        <label for="vr_uf">Estado</label>
                        <select id="vr_uf" class="form-control">
                            <option value="">Todos</option>
                            <?php foreach ($estados as $uf => $nome): ?>
                                <option value="<?= $uf ?>"><?= $uf ?> - <?= $nome ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="vr_resumo" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="vr_limpar" class="btn btn-light border" title="Limpar filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
                <div class="mt-3 d-flex flex-wrap mb-2" style="gap:.75rem 1.5rem">
                    <div>
                        <span class="d-block tn-rotulo">Vendas de</span>
                        <div class="pilulas" role="group" aria-label="Escopo das vendas">
                            <button type="button" class="btn btn-outline-secondary btn-sm vr-escopo" data-escopo="minhas">Minhas vendas</button>
                            <button type="button" class="btn btn-outline-secondary btn-sm vr-escopo" data-escopo="departamento" <?= bloqueio_permissao('394.02', 'data-aviso') ?>>Meu departamento</button>
                            <button type="button" class="btn btn-outline-secondary btn-sm vr-escopo" data-escopo="todos" <?= bloqueio_permissao('394.03', 'data-aviso') ?>>Todos os vendedores</button>
                        </div>
                    </div>
                    <div>
                        <span class="d-block tn-rotulo">Números de</span>
                        <div class="pilulas" role="group" aria-label="Base dos números">
                            <button type="button" class="btn btn-outline-secondary btn-sm vr-base" data-base="tudo" title="Total das notas: produtos, serviços, frete e impostos">Tudo</button>
                            <button type="button" class="btn btn-outline-secondary btn-sm vr-base" data-base="produtos" title="Só os itens de produto das notas, com o desconto do item">Só produtos</button>
                            <button type="button" class="btn btn-outline-secondary btn-sm vr-base" data-base="servicos" title="Só os itens de serviço das notas, com o desconto do item">Só serviços</button>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <div id="vr_sem_acesso" class="alert alert-warning d-none" role="alert"></div>

        <div id="vr_painel" data-aviso-margem="<?= esc(has_permission('394.04') ? '' : aviso_permissao('394.04'), 'attr') ?>">
            <div class="kpis mb-3" id="vr_kpis"></div>

            <div class="vr-linha mb-3">
                <div class="card" style="flex: 1 1 560px">
                    <div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                        <h2 class="card-title">Estados e cidades</h2>
                        <div class="campo-busca-icone" style="max-width:260px">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="vr_texto" class="form-control form-control-sm" autocomplete="off" placeholder="Buscar cidade" aria-label="Buscar cidade">
                        </div>
                    </div>
                    <div class="card-body p-0"><div class="vr-rolagem table-responsive" id="vr_tabela"></div></div>
                </div>
                <div class="card" style="flex: 1 1 460px">
                    <div class="card-header"><h2 class="card-title">Mapa <small class="text-muted">· clique numa cidade ou aproxime para ver os bairros</small></h2></div>
                    <div class="card-body">
                        <div id="vr_mapa" role="region" aria-label="Mapa das vendas por cidade"></div>
                        <div class="vr-legenda" aria-hidden="true">
                            <span style="--cor:#15803d">Cresceu vs. mês anterior</span>
                            <span style="--cor:#b91c1c">Caiu</span>
                            <span style="--cor:#2563eb">Nova (sem venda no mês anterior)</span>
                            <span style="--cor:#9aa5b4">Sem venda no período</span>
                            <span>Tamanho = faturamento</span>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card vr-bairros d-none" id="vr_bairros"></div>

            <p class="text-muted small">Faturamento das notas não canceladas de transações com "Gerar BI", pela cidade e pelo bairro do cadastro do cliente. Tudo: total das notas (produtos, serviços, frete e impostos); Só produtos e Só serviços: valor dos itens menos o desconto do item, contando só as notas e os clientes que têm esses itens. Margem: receita menos o custo médio dos itens da mesma base (em Tudo, produtos e serviços); sem custo de serviço lançado, Só serviços não mostra margem. Comparação com o mesmo período um mês antes. Mapa © colaboradores do OpenStreetMap; coordenadas dos municípios pelo código IBGE.</p>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
