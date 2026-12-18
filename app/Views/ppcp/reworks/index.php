<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Ações da grid, da prévia e do "Mais ações": sem a permissão o item aparece e o clique mostra o aviso (a API confere de novo)
$avisos = [
    'novo' => '1048.02', 'alterar' => '1048.03', 'excluir' => '1048.04', 'relatorios' => '1048.05', 'gerar_op' => '1048.06', 'importar' => '1048.07', 'situacao' => '1048.08', 'termo' => '1048.09', 'despesas' => '1048.10', 'aprovar_despesas' => '1048.11',
    'ver_op' => '424.01', 'ver_pedido' => '019.01',
];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigo) => bloqueio_permissao($codigo, 'data-aviso-' . $acao), array_keys($avisos), $avisos)));
?>

<style>
    /* Retrabalhos: só o que é exclusivo da tela (indicadores clicáveis por situação) */
    .rt-indicadores { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: .5rem; margin-bottom: .75rem; }
    .rt-indicador { border: 1px solid var(--tn-borda, #e2e7ee); border-left: 4px solid var(--rt-cor); border-radius: 10px; background: #fff; padding: .45rem .75rem; text-align: left; cursor: pointer; min-width: 0; }
    .rt-indicador:hover, .rt-indicador:focus-visible { background: #f6f8fa; }
    .rt-indicador.ativo { background: #eef4f8; box-shadow: inset 0 0 0 1px var(--rt-cor); }
    .rt-indicador .rt-qtd { display: block; font-size: 1.25rem; font-weight: 700; font-variant-numeric: tabular-nums; line-height: 1.2; }
    .rt-indicador .rt-nome { font-size: .8rem; color: #4b5563; }
    @media (max-width: 576px) { .rt-indicadores { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    /* Celular: as 6 situações em duas linhas de 3, sem partir as palavras */
    @media (max-width: 575.98px) {
        body.tela-nova .rt-situacao .tn-segmentos { flex-wrap: wrap; height: auto; }
        body.tela-nova .rt-situacao .tn-segmento { flex: 1 1 30%; height: 36px; white-space: nowrap; overflow-wrap: normal; }
    }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Retrabalhos</h1>
                <p>Problemas que voltaram depois da entrega: pedido, cliente, dealer, classificação, fotos, situação e o custo do retrabalho.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-retrabalhos', 'o controle de retrabalhos') ?>
                <a <?= bloqueio_permissao('1048.05') ?> href="<?= base_url('ppcp/reworks/analysis') ?>" class="btn btn-outline-secondary" id="btnAnalise">
                    <i class="fas fa-chart-bar mr-1"></i> Análise
                </a>
                <button type="button" class="btn btn-outline-secondary" id="btnDespesasAprovar" title="Despesas lançadas nos retrabalhos aguardando aprovação">
                    <i class="fas fa-receipt mr-1"></i> Despesas a aprovar <span class="badge badge-warning d-none" id="qtd_despesas_aprovar"></span>
                </button>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-cog mr-1"></i> Mais
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <a class="dropdown-item" href="#" id="btnClassificacoes"><i class="fas fa-tags fa-fw mr-2 text-muted"></i>Classificações</a>
                        <a class="dropdown-item" href="#" id="btnImportar" <?= bloqueio_permissao('1048.07') ?>><i class="fas fa-file-import fa-fw mr-2 text-muted"></i>Importar planilha</a>
                    </div>
                </div>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('1048.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar <span class="qtd-selecionados"></span>
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros (ou só os marcados)</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('1048.02') ?> href="<?= base_url('ppcp/reworks/create') ?>" class="btn btn-primary" id="btnNovo">
                    <i class="fas fa-plus mr-1"></i> Novo retrabalho
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= $atributosAvisos ?>>
    <div class="container-fluid">
        <div class="rt-indicadores" id="indicadores" role="group" aria-label="Retrabalhos por situação">
            <?php foreach ($situacoes as $valor => $nome): ?>
                <button type="button" class="rt-indicador" data-situacao="<?= $valor ?>" style="--rt-cor: <?= ['A' => '#d97706', 'P' => '#2563eb', 'E' => '#db2777', 'R' => '#15803d'][$valor] ?>"
                    title="Mostrar só os retrabalhos <?= esc(mb_strtolower($nome)) ?>s">
                    <span class="rt-qtd" data-qtd="<?= $valor ?>">–</span><span class="rt-nome"><?= esc($nome) ?></span>
                </button>
            <?php endforeach ?>
        </div>

        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_busca">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_busca" class="form-control" autocomplete="off" placeholder="Nº, pedido, OP, cliente, dealer, cidade, produto ou descrição">
                        </div>
                    </div>
                    <div class="form-group rt-situacao">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <option value="">Todas</option>
                            <option value="A,P,E" data-rotulo="Em aberto">Em aberto (não resolvidos)</option>
                            <?php foreach ($situacoes as $valor => $nome): ?>
                                <option value="<?= $valor ?>" data-rotulo="<?= esc(['A' => 'Aberto', 'P' => 'Produção', 'E' => 'Enviado', 'R' => 'Resolvido'][$valor]) ?>"><?= esc($nome) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_classificacao">Classificação</label>
                        <select id="filtro_classificacao" class="form-control">
                            <option value="">Todas</option>
                            <option value="sem">Sem classificação</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_dealer">Dealer</label>
                        <select id="filtro_dealer" class="form-control">
                            <option value="">Todos</option>
                            <option value="sem">Sem dealer</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_projeto">Projeto</label>
                        <select id="filtro_projeto" class="form-control" multiple></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicio">Ocorrência de</label>
                        <input type="date" id="filtro_data_inicio" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_fim">até</label>
                        <input type="date" id="filtro_data_fim" class="form-control">
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do retrabalho (custos, datas, produto, OP...)">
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
                        <div class="btn-group d-none" id="grupoSituacaoLote">
                            <button type="button" class="btn btn-outline-primary dropdown-toggle" data-toggle="dropdown" aria-expanded="false" id="btnSituacaoLote" <?= bloqueio_permissao('1048.08') ?>>
                                <i class="fas fa-exchange-alt mr-1"></i> <span>Situação</span>
                            </button>
                            <div class="dropdown-menu dropdown-menu-right">
                                <h6 class="dropdown-header">Mudar a situação dos marcados para</h6>
                                <?php foreach ($situacoes as $valor => $nome): ?>
                                    <a class="dropdown-item" href="#" data-situacao-lote="<?= $valor ?>"><?= esc($nome) ?></a>
                                <?php endforeach ?>
                            </div>
                        </div>
                        <button type="button" id="btnExcluirSelecionados" class="btn btn-outline-danger d-none" <?= bloqueio_permissao('1048.04') ?>>
                            <i class="fas fa-trash-alt mr-1"></i> <span>Excluir</span>
                        </button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar todos os filtros">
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
                <div id="grid-lista"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
