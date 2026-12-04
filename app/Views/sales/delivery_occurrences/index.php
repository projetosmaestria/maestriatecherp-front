<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    /* Itens exclusivos desta tela: selo de efeito, linha do tempo da prévia e cartões da prévia da importação */
    .oe-efeito { display: inline-flex; align-items: center; gap: .35rem; }
    .oe-efeito .oe-ponto { width: .55rem; height: .55rem; border-radius: 50%; flex: 0 0 auto; background: #8796a5; }
    .oe-efeito.ENTREGUE .oe-ponto { background: #2e7d32; }
    .oe-efeito.COLETA .oe-ponto { background: #1565c0; }
    .oe-efeito.PROBLEMA .oe-ponto { background: #c62828; }
    .oe-linha-tempo { list-style: none; margin: 0; padding: 0 0 0 .9rem; border-left: 2px solid var(--tn-borda-suave, #e3e8ee); }
    .oe-linha-tempo li { position: relative; padding: 0 0 .7rem .4rem; }
    .oe-linha-tempo li::before { content: ""; position: absolute; left: -1.27rem; top: .3rem; width: .7rem; height: .7rem; border-radius: 50%; background: #fff; border: 2px solid #8796a5; }
    .oe-linha-tempo li.atual::before { border-color: var(--tn-principal, #1e1d3f); background: var(--tn-principal, #1e1d3f); }
    .oe-arquivo-previa { border: 1px solid var(--tn-borda, #d9dee5); border-radius: 12px; padding: .75rem; margin-bottom: .75rem; }
    .oe-contagens { display: grid; grid-template-columns: repeat(auto-fill, minmax(110px, 1fr)); gap: .4rem; margin: .5rem 0; }
    .oe-contagens div { border: 1px solid var(--tn-borda-suave, #e3e8ee); border-radius: 8px; padding: .3rem .5rem; }
    .oe-contagens small { display: block; color: var(--tn-texto-2, #5b6b7c); font-size: .72rem; }
    .oe-contagens strong { font-variant-numeric: tabular-nums; }
    .oe-tabela-previa { max-height: 320px; overflow: auto; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Ocorrências de entrega</h1>
                <p>Coleta, entrega e problemas informados pelas transportadoras no arquivo OCOREN, com a linha do tempo de cada nota</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-ocorrencias-de-entrega', 'as ocorrências de entrega') ?>
                <button type="button" id="btnArquivos" class="btn btn-outline-secondary" <?= bloqueio_permissao('486.02') ?>>
                    <i class="fas fa-folder-open mr-1"></i> Arquivos importados
                </button>
                <button type="button" id="btnCodigos" class="btn btn-outline-secondary" <?= has_permission('486.05') || has_permission('486.02') || has_permission('486.01') ? '' : bloqueio_permissao('486.05') ?>>
                    <i class="fas fa-sliders-h mr-1"></i> Códigos
                </button>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('486.04') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-print mr-1"></i> Relatórios
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Relatórios do SAX desktop</h6>
                        <a class="dropdown-item btn-relatorio" href="#" data-formato="entregas"><i class="fas fa-file-pdf text-danger mr-2"></i>Ocorrências por nota</a>
                        <a class="dropdown-item btn-relatorio" href="#" data-formato="agrupado"><i class="fas fa-file-pdf text-danger mr-2"></i>Agrupado por ocorrência</a>
                    </div>
                </div>
                <div class="btn-group tn-exportar">
                    <button <?= bloqueio_permissao('486.04') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <button type="button" id="btnImportar" class="btn btn-primary" <?= bloqueio_permissao('486.01') ?>>
                    <i class="fas fa-file-upload mr-1"></i> Importar arquivo
                </button>
            </div>
        </header>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('486.02', 'data-aviso-consultar') ?> <?= bloqueio_permissao('486.03', 'data-aviso-vincular') ?> <?= bloqueio_permissao('486.03', 'data-aviso-reprocessar') ?> <?= bloqueio_permissao('486.04', 'data-aviso-relatorios') ?> <?= bloqueio_permissao('486.05', 'data-aviso-configurar') ?> <?= bloqueio_permissao('486.01', 'data-aviso-importar') ?>>
    <div class="container-fluid">
        <section class="card tn-card-filtros" aria-label="Filtros">
            <div class="card-body">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Nº da nota ou do pedido, cliente, transportadora, texto ou arquivo">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicial">De</label>
                        <input type="date" id="filtro_data_inicial" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_final">Até</label>
                        <input type="date" id="filtro_data_final" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_transportadora_texto">Transportadora</label>
                        <div class="input-group">
                            <input type="text" id="filtro_transportadora_texto" class="form-control" readonly placeholder="Todas" title="Clique para escolher a transportadora">
                            <input type="hidden" id="filtro_transportadora">
                            <div class="input-group-append">
                                <button type="button" id="btnBuscarTransportadora" class="btn btn-outline-secondary" title="Escolher a transportadora" aria-label="Escolher a transportadora"><i class="fas fa-search"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <option value="">Todas</option>
                            <option value="A" data-rotulo="Aplicadas">Aplicadas na nota</option>
                            <option value="pendente" data-rotulo="Pendentes">Pendentes de vínculo</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_efeito">Efeito</label>
                        <select id="filtro_efeito" class="form-control">
                            <option value="">Todos</option>
                            <?php foreach ($efeitos as $valor => $rotulo): ?>
                                <option value="<?= esc($valor, 'attr') ?>"><?= esc($rotulo) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_ultima">Notas</label>
                        <select id="filtro_ultima" class="form-control" data-segmentos>
                            <option value="">Todas as ocorrências</option>
                            <option value="1" data-rotulo="Só a última">Só a última de cada nota</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer informação da ocorrência, da nota, do pedido ou do arquivo">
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
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar todos os filtros (volta aos últimos 30 dias)">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
            </div>
        </section>

        <section class="card tn-card-grid" aria-label="Ocorrências">
            <div class="card-body">
                <div class="d-flex flex-wrap align-items-center mb-2" style="gap:.5rem">
                    <button type="button" id="btnReprocessar" class="btn btn-outline-primary btn-sm" <?= bloqueio_permissao('486.03') ?: 'disabled' ?>
                        title="Procura de novo a nota das ocorrências pendentes selecionadas (ex.: a nota foi lançada depois da importação)">
                        <i class="fas fa-sync-alt mr-1"></i> Reprocessar selecionadas
                    </button>
                    <span class="grid-subtitulo">Clique na linha para ver a linha do tempo da nota; duplo clique abre a nota.</span>
                </div>
                <div id="grid-lista"></div>
            </div>
        </section>
    </div>
</div>

<?= $this->endSection() ?>
