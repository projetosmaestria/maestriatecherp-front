<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    /* Dashboard da Gestão de Vendas: só o que é exclusivo desta tela */
    .gv-grafico { position: relative; height: 300px; }
    .gv-cadeado { color: var(--tn-texto-2); cursor: pointer; }
    .gv-classe { display: inline-block; padding: .1rem .45rem; border-radius: .3rem; font-size: .72rem; font-weight: 600; color: #fff; }
    .gv-classe.A { background: #15803d; } .gv-classe.I { background: #b91c1c; } .gv-classe.N { background: #64748b; }
    .gv-atualizar { background: #fef3c7; color: #92400e; border: 1px solid #fcd34d; }
    .gv-abas .nav-link { font-weight: 500; }
    .gv-limite-barra { height: 8px; border-radius: 4px; background: #e5e9ef; overflow: hidden; }
    .gv-limite-barra > span { display: block; height: 100%; background: #375265; }
    .gv-limite-barra.estourado > span { background: #b91c1c; }
    .gv-pd-lista { list-style: none; padding: 0; margin: 0; }
    .gv-pd-lista li { padding: .3rem 0; border-top: 1px solid #eef1f5; }
    .gv-pd-lista li:first-child { border-top: 0; }
    #gv_tabela tbody tr { cursor: pointer; }
    .gv-perde { border: 1px solid transparent; }
    .gv-perde.vermelho { background: #fee2e2; color: #991b1b; border-color: #fca5a5; }
    .gv-perde.amarelo { background: #fef3c7; color: #92400e; border-color: #fcd34d; }
    .gv-perde.verde { background: #dcfce7; color: #166534; border-color: #86efac; }
    .gv-emails .input-group + .input-group { margin-top: .4rem; }
    @media (max-width: 576px) { .gv-grafico { height: 240px; } }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Dashboard da Gestão de Vendas</h1>
                <p>Vendas do mês, meta, pedidos e a carteira de clientes do vendedor</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-dashboard-da-gestao-de-vendas', 'o dashboard da Gestão de Vendas') ?>
                <button type="button" id="gv_alteracao" class="btn btn-outline-secondary" title="Clientes do vendedor que passam para outro vendedor nos próximos 15 dias">
                    <i class="fas fa-user-clock mr-1"></i> Alteração automática
                </button>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Carteira com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<?php
// Ações do menu "Mais ações" (as mesmas da listagem de clientes, mais as da Gestão de Vendas): sem a permissão o item
// aparece e o clique mostra o aviso. Escolher outro vendedor (478.01) e ver valores (394.04) também avisam.
$avisosAcoes = [
    'alterar' => '001.03', 'posicao' => '001.27', 'produtos' => '001.11', 'servicos' => '001.16', 'saldos' => '001.17',
    'historicos' => '001.10', 'vendedor' => '001.36', 'credito' => '364.01', 'novo-fornecedor' => ['001.28', '002.02'],
    'orcamentos' => '017.03', 'os' => '017.04', 'veiculos' => '006.01', 'valores' => '394.04',
    'outro-vendedor' => '478.01', 'contatos-efetuados' => '482.05', 'email' => '477.03',
    // Etapa 2: efetuar contato, retorno e telefone/e-mail (482.10 vale para os clientes de outros vendedores)
    'contatos' => '482.01', 'contatos-novo' => '482.02', 'contatos-excluir' => '482.04', 'contatos-outros' => '482.10',
    'telefone-email' => '479.09',
    'observacoes' => '001.10', 'observacoes-novo' => '001.19', 'observacoes-excluir' => '001.20',
];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigos) => bloqueio_permissao($codigos, 'data-aviso-' . $acao), array_keys($avisosAcoes), $avisosAcoes)));
if (!has_permission('019.03') && !has_permission('019.04')) {
    $atributosAvisos .= ' ' . bloqueio_permissao('019.03', 'data-aviso-pedidos');
}
?>
<div class="content tela" <?= $atributosAvisos ?>>
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="gv_filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="gv_vendedor">Vendedor</label>
                        <select id="gv_vendedor" class="form-control"></select>
                    </div>
                    <div class="form-group">
                        <label for="gv_empresa">Empresa</label>
                        <select id="gv_empresa" class="form-control"><option value="">Todas as minhas</option></select>
                    </div>
                    <div class="form-group">
                        <label for="gv_mes">Mês</label>
                        <input type="month" id="gv_mes" class="form-control">
                    </div>
                    <div class="tela-resumo tn-resumo" id="gv_resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="gv_atualizar" class="btn btn-outline-primary" title="Buscar de novo os números do vendedor">
                            <i class="fas fa-sync-alt mr-1"></i> Atualizar
                        </button>
                    </div>
                </form>
            </div>
        </div>

        <div id="gv_sem_acesso" class="alert alert-warning d-none" role="alert"></div>

        <div id="gv_painel">
            <div class="kpis mb-2" id="gv_kpis"></div>
            <p class="text-muted small mb-3" id="gv_nota_kpis"></p>

            <ul class="nav nav-tabs gv-abas mb-3" role="tablist">
                <li class="nav-item"><a class="nav-link active" data-toggle="tab" href="#gv_aba_carteira" role="tab" aria-controls="gv_aba_carteira" aria-selected="true"><i class="fas fa-users mr-1"></i>Carteira</a></li>
                <li class="nav-item"><a class="nav-link" data-toggle="tab" href="#gv_aba_vendas" role="tab" aria-controls="gv_aba_vendas" aria-selected="false"><i class="fas fa-receipt mr-1"></i>Pedidos e vendas</a></li>
                <li class="nav-item"><a class="nav-link" data-toggle="tab" href="#gv_aba_meta" role="tab" aria-controls="gv_aba_meta" aria-selected="false"><i class="fas fa-chart-line mr-1"></i>Meta × realizado</a></li>
            </ul>

            <div class="tab-content">
                <div class="tab-pane fade show active" id="gv_aba_carteira" role="tabpanel">
                    <div class="card tn-card-filtros">
                        <div class="card-body pb-2">
                            <form id="gv_filtros_carteira" class="tela-filtros" onsubmit="return false" role="search">
                                <div class="form-group">
                                    <label for="gv_classe">Clientes</label>
                                    <select id="gv_classe" class="form-control" data-segmentos>
                                        <option value="A" data-rotulo="Ativos" selected>Ativos</option>
                                        <option value="I" data-rotulo="Inativos">Inativos</option>
                                        <option value="N" data-rotulo="Nunca compraram">Nunca compraram</option>
                                    </select>
                                </div>
                                <div class="form-group filtro-largo">
                                    <label for="gv_texto">Buscar</label>
                                    <div class="campo-busca-icone">
                                        <i class="fas fa-search" aria-hidden="true"></i>
                                        <input type="search" id="gv_texto" class="form-control" autocomplete="off" placeholder="Nome, fantasia, código, documento, cidade ou telefone">
                                    </div>
                                </div>
                                <div class="form-group">
                                    <label for="gv_perde">Troca automática</label>
                                    <select id="gv_perde" class="form-control" data-segmentos>
                                        <option value="" data-rotulo="Todos" selected>Todos</option>
                                        <option value="1" data-rotulo="Perdem em 15 dias">Perdem a carteira em até 15 dias</option>
                                    </select>
                                </div>
                                <div class="form-group">
                                    <label for="gv_frota">Frota</label>
                                    <select id="gv_frota" class="form-control"><option value="">Todas</option></select>
                                </div>
                                <div class="tela-resumo tn-resumo" id="gv_resumo" aria-live="polite"></div>
                                <div class="form-group filtro-botoes">
                                    <button type="button" id="btnColunasGrid" class="btn btn-light border" title="Escolher as colunas da grid e a ordem">
                                        <i class="fas fa-columns mr-1"></i> Colunas
                                    </button>
                                    <div class="btn-group">
                                        <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                            title="Combine condições com qualquer campo do cliente (os mesmos filtros salvos da tela de clientes)">
                                            <i class="fas fa-sliders-h mr-1"></i> Filtro avançado <span class="badge badge-primary fa-qtd d-none"></span>
                                        </button>
                                        <button type="button" class="btn btn-outline-primary dropdown-toggle dropdown-toggle-split" data-toggle="dropdown" aria-expanded="false" title="Filtros salvos e prontos">
                                            <span class="sr-only">Filtros salvos</span>
                                        </button>
                                        <div class="dropdown-menu dropdown-menu-right" id="menu_filtros_salvos"></div>
                                    </div>
                                    <button type="button" id="gv_limpar" class="btn btn-light border" title="Limpar os filtros da carteira">
                                        <i class="fas fa-eraser mr-1"></i> Limpar
                                    </button>
                                </div>
                            </form>
                            <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                            <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
                        </div>
                    </div>
                    <div class="card tn-card-grid">
                        <div class="card-body">
                            <div id="gv_grid"></div>
                            <p class="ajuda mt-2 mb-0" id="gv_ajuda_carteira"></p>
                        </div>
                    </div>
                </div>

                <div class="tab-pane fade" id="gv_aba_vendas" role="tabpanel">
                    <div class="row">
                        <div class="col-lg-6">
                            <div class="card">
                                <div class="card-header"><h2 class="card-title">Pedidos em aberto <small class="text-muted">· aprovados e em faturamento, por dia de cadastro</small></h2></div>
                                <div class="card-body" id="gv_pedidos_dia"></div>
                            </div>
                        </div>
                        <div class="col-lg-6">
                            <div class="card">
                                <div class="card-header"><h2 class="card-title">Vendas faturadas <small class="text-muted">· notas de saída, por dia</small></h2></div>
                                <div class="card-body" id="gv_vendas_dia"></div>
                            </div>
                        </div>
                    </div>
                    <div class="card">
                        <div class="card-header"><h2 class="card-title">Faturamento do mês</h2></div>
                        <div class="card-body" id="gv_faturamento"></div>
                    </div>
                </div>

                <div class="tab-pane fade" id="gv_aba_meta" role="tabpanel">
                    <div class="card">
                        <div class="card-header"><h2 class="card-title">Meta × realizado <small class="text-muted">· acumulado no mês</small></h2></div>
                        <div class="card-body">
                            <div class="gv-grafico"><canvas id="gv_grafico" role="img" aria-label="Venda acumulada no mês comparada com a meta"></canvas></div>
                            <p class="ajuda mt-2 mb-0" id="gv_nota_grafico"></p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
