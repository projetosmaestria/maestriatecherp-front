<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    /* Lucratividade de pedidos: só o que é exclusivo desta tela */
    .lv-margem { display: inline-block; min-width: 4.2rem; padding: .2rem .45rem; border-radius: .3rem; color: #fff; font-weight: 700; text-align: right; font-variant-numeric: tabular-nums; }
    .lv-margem.boa { background: var(--tn-ok); } .lv-margem.baixa { background: #b45309; } .lv-margem.negativa { background: var(--tn-erro); } .lv-margem.vazia { background: #9aa5b4; }
    .lv-negativo { color: var(--tn-erro); font-weight: 600; }
    #lv_tabela tbody tr.lv-abre, #lv_tabela tbody tr.lv-previa { cursor: pointer; }
    /* Prévia da nota (painel lateral): cálculo na ordem dos quadros e itens em cartões compactos */
    .lv-calc .lv-calc-linha > span:last-child { white-space: nowrap; }
    .lv-calc .lv-calc-sai > span:first-child { color: #64748b; }
    .lv-calc .lv-calc-sub { font-size: .82rem; padding-left: 1.6rem; }
    .lv-calc .lv-calc-sub .lv-negativo { font-weight: 400; }
    .lv-calc .lv-calc-total { font-weight: 700; border-top: 1px solid #e5e9f0; margin-top: .15rem; padding-top: .3rem; }
    .lv-calc .lv-calc-total > span:first-child { color: var(--tn-texto, #1f2937); }
    .lv-item { border: 1px solid #e2e7ee; border-radius: .5rem; padding: .4rem .55rem; margin-bottom: .4rem; }
    .lv-item.ativo { border-color: #3d5170; background: #e8f0fe; box-shadow: inset 3px 0 0 #3d5170; }
    .lv-item .lv-margem { min-width: 3.6rem; padding: .05rem .35rem; font-size: .78rem; }
    /* Largura mínima só nas células de dados: no cabeçalho ela impede o responsive de recolher as colunas com a grid vazia (rolagem lateral) */
    #lv_tabela td.lv-largo { min-width: 240px; } #lv_tabela td.lv-medio { min-width: 150px; }
    .lv-chip { display: inline-flex; align-items: center; gap: .35rem; margin: .15rem .3rem .15rem 0; padding: .15rem .25rem .15rem .6rem; border-radius: 1rem; background: var(--tn-claro); color: var(--tn-texto); font-size: .85rem; font-weight: 600; }
    .lv-chip button { border: 0; background: transparent; color: var(--tn-texto-2); padding: 0 .35rem; line-height: 1; }
    .lv-ref { display: flex; align-items: center; gap: .5rem; }
    .lv-ref input[type=number] { max-width: 6.5rem; }
    #lv_kpis { grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); }
    @media (max-width: 576px) { #lv_kpis { grid-template-columns: 1fr 1fr; } #lv_tabela td.lv-largo, #lv_tabela td.lv-medio { min-width: 0; } }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>Lucratividade de pedidos</h1>
                <small class="text-muted">Itens das notas faturadas · custo médio, lucro e % lucro</small>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-lucratividade-de-pedidos', 'a lucratividade de pedidos') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros e a visão atuais</h6>
                        <a <?= bloqueio_permissao('394.04') ?> class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a <?= bloqueio_permissao('394.04') ?> class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a <?= bloqueio_permissao('394.04') ?> class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('696.01', 'data-aviso-comissao-marketplace') ?> <?= bloqueio_permissao('696.06', 'data-aviso-comissao-marketplace-pdf') ?>>
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="lv_filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="lv_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="lv_texto" class="form-control" autocomplete="off" placeholder="Produto, cliente, vendedor, marca, grupo ou nº da nota">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="lv_periodo">Período</label>
                        <select id="lv_periodo" class="form-control" <?= bloqueio_permissao('394.05', 'data-sem-permissao-periodo') ?>>
                            <option value="mes">Este mês</option>
                            <option value="mes_anterior">Mês anterior</option>
                            <option value="ano">Este ano</option>
                            <option value="12meses">Últimos 12 meses</option>
                            <option value="personalizado">Personalizado…</option>
                        </select>
                    </div>
                    <div class="form-group filtro-largo d-none" id="lv_datas">
                        <label for="lv_data_inicial">De / até</label>
                        <div class="d-flex" style="gap:.4rem">
                            <input type="date" id="lv_data_inicial" class="form-control" aria-label="Data inicial">
                            <input type="date" id="lv_data_final" class="form-control" aria-label="Data final">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="lv_filial">Empresa</label>
                        <select id="lv_filial" class="form-control"><option value="">Todas as minhas</option></select>
                    </div>
                    <div class="form-group">
                        <label for="lv_vendedor">Vendedor</label>
                        <select id="lv_vendedor" class="form-control"><option value="">Todos do escopo</option></select>
                    </div>
                    <div class="form-group">
                        <label for="lv_marca">Marca</label>
                        <select id="lv_marca" class="form-control"><option value="">Todas</option><option value="0">Sem marca</option></select>
                    </div>
                    <div class="form-group">
                        <label for="lv_grupo">Grupo</label>
                        <select id="lv_grupo" class="form-control"><option value="">Todos</option><option value="0">Sem grupo</option></select>
                    </div>
                    <div class="form-group">
                        <label for="lv_canal">Canal</label>
                        <select id="lv_canal" class="form-control">
                            <option value="">Todos</option>
                            <option value="direta">Venda direta</option>
                            <option value="marketplace">Marketplace (todos)</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="lv_referencia">Margem de referência</label>
                        <div class="lv-ref">
                            <div class="input-group">
                                <input type="number" id="lv_referencia" class="form-control" value="20" step="1" min="-100" max="100" aria-describedby="lv_ref_ajuda">
                                <div class="input-group-append"><span class="input-group-text">%</span></div>
                            </div>
                        </div>
                    </div>
                    <div class="form-group d-flex align-items-end">
                        <div class="custom-control custom-checkbox mb-2">
                            <input type="checkbox" class="custom-control-input" id="lv_abaixo">
                            <label class="custom-control-label" for="lv_abaixo">Só abaixo da referência</label>
                        </div>
                    </div>
                    <div class="tela-resumo tn-resumo" id="lv_resumo" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="lv_limpar" class="btn btn-light border" title="Limpar filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
                <small id="lv_ref_ajuda" class="ajuda d-block mb-2">% lucro em verde a partir da referência, em laranja abaixo dela e em vermelho com prejuízo.</small>
                <div class="d-flex flex-wrap align-items-center mb-2" style="gap:.75rem 1.5rem">
                    <div>
                        <span class="d-block tn-rotulo">Vendas de</span>
                        <div class="pilulas" role="group" aria-label="Escopo das vendas">
                            <button type="button" class="btn btn-outline-secondary btn-sm lv-escopo" data-escopo="minhas">Minhas vendas</button>
                            <button type="button" class="btn btn-outline-secondary btn-sm lv-escopo" data-escopo="departamento" <?= bloqueio_permissao('394.02', 'data-aviso') ?>>Meu departamento</button>
                            <button type="button" class="btn btn-outline-secondary btn-sm lv-escopo" data-escopo="todos" <?= bloqueio_permissao('394.03', 'data-aviso') ?>>Todos os vendedores</button>
                        </div>
                    </div>
                    <div>
                        <span class="d-block tn-rotulo">Ver por</span>
                        <div class="pilulas" role="group" aria-label="Visão da grid">
                            <?php foreach ($visoes as $chave => $nome): ?>
                                <button type="button" class="btn btn-outline-secondary btn-sm lv-visao" data-visao="<?= $chave ?>"><?= $nome ?></button>
                            <?php endforeach ?>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <div id="lv_sem_acesso" class="alert alert-warning d-none" role="alert"></div>

        <div id="lv_painel">
            <div class="kpis mb-3" id="lv_kpis"></div>
            <div class="card">
                <div class="card-body">
                    <div id="lv_grid"></div>
                </div>
            </div>
            <p class="text-muted small">Itens de produto das notas não canceladas de transações com "Gerar BI". Vl. líquido = valor dos itens menos o desconto; custo pelo custo médio gravado no item da nota; % lucro = lucro ÷ vl. líquido. Frete: o do item ou o da nota rateado pelo valor dos produtos (não entra no lucro). Canal: pedido marcado como marketplace (com o nome do intermediador) ou venda direta; comissões e tarifas, frete e outros valores do marketplace vêm do pedido (planilha importada, planilha do desktop ou regra de comissão) rateados pelos itens, e o resultado após o marketplace é o lucro menos esses valores. Clique numa linha para detalhar; nas visões Notas e Itens o clique abre o cálculo da nota ao lado (↑/↓ percorre, Esc fecha, duplo clique mostra os itens na grade).</p>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
