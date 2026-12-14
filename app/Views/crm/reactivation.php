<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    /* Reativação de clientes: só o que é exclusivo desta tela */
    .rc-linha { display: flex; flex-wrap: wrap; gap: 1rem; }
    .rc-linha > .card { margin-bottom: 0; min-width: 0; }
    .rc-grafico { position: relative; height: 270px; }
    .rc-grafico-alto { height: 320px; }
    .rc-titulo-card { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; }
    .rc-titulo-card select { width: auto; max-width: 100%; }
    .rc-kpi-ajuda { font-size: .75rem; color: var(--tn-texto-2); margin-top: .25rem; line-height: 1.3; }
    .rc-cadeado { color: var(--tn-texto-2); cursor: pointer; }
    .rc-acoes-lista { display: flex; flex-wrap: wrap; gap: .5rem; align-items: flex-end; }
    .rc-acoes-lista .form-group { margin-bottom: 0; }
    .rc-situacao { display: inline-block; padding: .1rem .45rem; border-radius: .3rem; font-size: .75rem; font-weight: 600; color: #fff; }
    .rc-situacao.ativo { background: #15803d; } .rc-situacao.risco { background: #b45309; } .rc-situacao.inativo { background: #b91c1c; } .rc-situacao.nunca { background: #64748b; }
    #rc_tabela tbody tr { cursor: pointer; }
    @media (max-width: 576px) {
        .rc-grafico, .rc-grafico-alto { height: 240px; }
        .rc-acoes-lista > * { flex: 1 1 100%; }
        .rc-acoes-lista .btn { width: 100%; }
    }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>Reativação de clientes</h1>
                <small class="text-muted">Quem parou de comprar, há quanto tempo e quanto isso representa</small>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-reativacao-de-clientes', 'a reativação de clientes') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Clientes para reativar com os filtros aplicados</h6>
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
// Ações do menu "Mais ações" da prévia do cliente (mesmas da listagem de clientes): sem a permissão o item aparece e o clique mostra o aviso
$avisosAcoes = [
    'alterar' => '001.03', 'posicao' => '001.27', 'produtos' => '001.11', 'servicos' => '001.16', 'saldos' => '001.17',
    'historicos' => '001.10', 'vendedor' => '001.36', 'credito' => '364.01', 'novo-fornecedor' => ['001.28', '002.02'],
    'orcamentos' => '017.03', 'os' => '017.04', 'veiculos' => '006.01', 'valores' => '394.04',
    'contatos' => '482.01', 'contatos-novo' => '482.02', 'contatos-excluir' => '482.04', 'contatos-outros' => '482.10',
];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigos) => bloqueio_permissao($codigos, 'data-aviso-' . $acao), array_keys($avisosAcoes), $avisosAcoes)));
if (!has_permission('019.03') && !has_permission('019.04')) {
    $atributosAvisos .= ' ' . bloqueio_permissao('019.03', 'data-aviso-pedidos');
}
?>
<div class="content tela" <?= $atributosAvisos ?>>
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="rc_filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group">
                        <label for="rc_filial">Empresa</label>
                        <select id="rc_filial" class="form-control"><option value="">Todas as minhas</option></select>
                    </div>
                    <div class="form-group">
                        <label for="rc_vendedor">Vendedor da carteira</label>
                        <select id="rc_vendedor" class="form-control"><option value="">Todos</option></select>
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="rc_estado">UF</label>
                        <select id="rc_estado" class="form-control">
                            <option value="">Todas</option>
                            <?php foreach ($estados as $sigla => $nome): ?>
                                <option value="<?= esc($sigla) ?>"><?= esc($sigla) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="rc_cidade">Cidade</label>
                        <input type="search" id="rc_cidade" class="form-control" autocomplete="off" placeholder="Nome da cidade">
                    </div>
                    <div class="form-group">
                        <label for="rc_rede">Rede/grupo</label>
                        <select id="rc_rede" class="form-control"><option value="">Todas</option><option value="0">Sem rede/grupo</option></select>
                    </div>
                    <div class="form-group">
                        <label for="rc_segmento">Segmento</label>
                        <select id="rc_segmento" class="form-control"><option value="">Todos</option></select>
                    </div>
                    <div class="form-group">
                        <label for="rc_situacao">Situação do cliente</label>
                        <select id="rc_situacao" class="form-control" data-segmentos>
                            <option value="ativos" data-rotulo="Ativos" selected>Ativos</option>
                            <option value="todos" data-rotulo="Com bloqueados">Ativos e bloqueados</option>
                            <option value="bloqueados" data-rotulo="Bloqueados">Só bloqueados</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="rc_resumo" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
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
                        <button type="button" id="rc_limpar" class="btn btn-light border" title="Limpar todos os filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
            </div>
        </div>

        <div id="rc_sem_acesso" class="alert alert-warning d-none" role="alert"></div>

        <div id="rc_painel">
            <div class="kpis mb-2" id="rc_kpis"></div>
            <p class="text-muted small mb-3" id="rc_nota_kpis"></p>

            <div class="rc-linha mb-3">
                <div class="card" style="flex: 2 1 420px">
                    <div class="card-header"><h2 class="card-title">Clientes por dias sem comprar <small class="text-muted">· clique numa barra para ver os clientes</small></h2></div>
                    <div class="card-body"><div class="rc-grafico"><canvas id="rc_grafico_faixas" role="img" aria-label="Clientes por faixa de dias sem comprar"></canvas></div></div>
                </div>
                <div class="card" style="flex: 3 1 520px">
                    <div class="card-header"><h2 class="card-title">Evolução da carteira <small class="text-muted">· últimos 12 meses</small></h2></div>
                    <div class="card-body"><div class="rc-grafico"><canvas id="rc_grafico_evolucao" role="img" aria-label="Ativos, em risco e inativos no fim de cada mês"></canvas></div></div>
                </div>
            </div>

            <div class="rc-linha mb-3">
                <div class="card" style="flex: 1 1 360px">
                    <div class="card-header"><h2 class="card-title">Inativos por vendedor</h2></div>
                    <div class="card-body"><div class="rc-grafico"><canvas id="rc_grafico_vendedor" role="img" aria-label="Inativos por vendedor da carteira"></canvas></div></div>
                </div>
                <div class="card" style="flex: 1 1 360px">
                    <div class="card-header rc-titulo-card">
                        <h2 class="card-title">Inativos por local</h2>
                        <select id="rc_dim_local" class="form-control form-control-sm" aria-label="Agrupar por">
                            <option value="estado">UF</option>
                            <option value="cidade">Cidade</option>
                        </select>
                    </div>
                    <div class="card-body"><div class="rc-grafico"><canvas id="rc_grafico_local" role="img" aria-label="Inativos por UF ou cidade"></canvas></div></div>
                </div>
            </div>

            <div class="rc-linha mb-3">
                <div class="card" style="flex: 1 1 360px">
                    <div class="card-header"><h2 class="card-title">Inativos por rede/grupo</h2></div>
                    <div class="card-body"><div class="rc-grafico"><canvas id="rc_grafico_rede" role="img" aria-label="Inativos por rede/grupo"></canvas></div></div>
                </div>
                <div class="card" style="flex: 1 1 360px">
                    <div class="card-header rc-titulo-card">
                        <h2 class="card-title">Inativos por segmento</h2>
                        <select id="rc_dim_segmento" class="form-control form-control-sm" aria-label="Segmento">
                            <option value="ativ">Atividade</option>
                            <option value="cnae">Atividade/CNAE</option>
                            <option value="midia">Mídia (CRM)</option>
                            <option value="campanha">Campanha (CRM)</option>
                        </select>
                    </div>
                    <div class="card-body"><div class="rc-grafico"><canvas id="rc_grafico_segmento" role="img" aria-label="Inativos por segmento"></canvas></div></div>
                </div>
            </div>

            <div class="card">
                <div class="card-header">
                    <h2 class="card-title">Clientes para reativar</h2>
                </div>
                <div class="card-body">
                    <div class="rc-acoes-lista mb-3">
                        <div class="form-group">
                            <label for="rc_faixa">Dias sem comprar</label>
                            <select id="rc_faixa" class="form-control"></select>
                        </div>
                        <div class="form-group">
                            <label for="rc_valor_minimo">Valor histórico mínimo (R$)</label>
                            <input type="number" id="rc_valor_minimo" class="form-control" min="0" step="100" placeholder="0,00" <?= bloqueio_permissao('394.04', 'data-sem-permissao') ?>>
                        </div>
                        <div class="ml-auto d-flex flex-wrap" style="gap:.5rem">
                            <button type="button" id="rc_xkeychat" class="btn btn-outline-success" <?= bloqueio_permissao('1032.03') ?>>
                                <i class="fab fa-whatsapp mr-1"></i> Mensagem pelo MaestriaTech Chat <span class="rc-qtd"></span>
                            </button>
                            <button type="button" id="rc_alteracao" class="btn btn-outline-primary" <?= bloqueio_permissao('1012.01') ?>>
                                <i class="fas fa-random mr-1"></i> Alteração dinâmica <span class="rc-qtd"></span>
                            </button>
                        </div>
                    </div>
                    <div id="rc_grid"></div>
                    <p class="ajuda mt-2 mb-0">Valor histórico: total comprado nos 12 meses até a última compra. Clique num cliente para ver a prévia; duplo clique abre o cadastro. A mensagem pelo MaestriaTech Chat vai para os clientes marcados; a alteração dinâmica vale para os marcados ou, sem nenhum marcado, para todos os da lista.</p>
                </div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
