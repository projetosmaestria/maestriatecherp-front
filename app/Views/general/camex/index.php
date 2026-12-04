<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Sem a permissão o botão/item aparece e o clique mostra o aviso (grids e "Mais ações" montados no JS)
$avisos = [
    'alterar' => '473.03',
    'produtos' => '009.01',      // Ver produtos com este NCM (Produtos > Consultar)
    'classificacao' => '087.01', // Ver classificação fiscal (Classificações fiscais > Consultar)
];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigo) => bloqueio_permissao($codigo, 'data-aviso-' . $acao), array_keys($avisos), $avisos)));
?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Tabela Camex</h1>
                <p>NCMs da lista Camex usados na tributação das notas</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-tabela-camex', 'a tabela Camex') ?>
                <div class="btn-group tn-exportar">
                    <button <?= bloqueio_permissao('473.01') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <button type="button" class="btn btn-outline-danger tn-remover" <?= $pode_excluir ? 'id="btnAbrirRemover" disabled' : bloqueio_permissao('473.04') ?>>
                    <i class="fas fa-trash-alt mr-1"></i> Remover selecionados
                </button>
                <a <?= bloqueio_permissao('473.02') ?> href="<?= base_url('general/camex/create') ?>" class="btn btn-primary tn-novo">
                    <i class="fas fa-plus mr-1"></i> Novo item
                </a>
            </div>
        </header>
    </div>
</div>

<div class="content tela" <?= $atributosAvisos ?> data-pode-excluir="<?= $pode_excluir ? 1 : 0 ?>">
    <div class="container-fluid">
        <!-- Versão da tabela: a atualização pelos scripts da MaestriaTech é feita no SAX desktop -->
        <div class="alert alert-light border d-flex align-items-start mb-3" id="versao_camex" role="status">
            <i class="fas fa-sync-alt text-muted mr-2 mt-1" aria-hidden="true"></i>
            <div>
                <span id="versao_camex_texto">Carregando a versão da tabela…</span>
                <div class="ajuda mb-0">A atualização da tabela pelos scripts do Maestria ERP é feita no SAX desktop, em Vendas &gt; Tributações &gt; Tabela Camex, botão de atualização.</div>
            </div>
        </div>

        <section class="card tn-card-filtros" aria-label="Filtros">
            <div class="card-body">
                <form id="filtros-camex" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="NCM (ex.: 3004.90 ou 300490), descrição ou código">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo">Origem do registro</label>
                        <select id="filtro_tipo" class="form-control" data-segmentos>
                            <option value="" selected>Todas</option>
                            <option value="M">Manual</option>
                            <option value="S" data-rotulo="Script">Script do Maestria ERP</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_uso">Produtos</label>
                        <select id="filtro_uso" class="form-control">
                            <option value="" selected>Todos</option>
                            <option value="S">Com produtos</option>
                            <option value="I">Com produtos importados</option>
                            <option value="N">Sem produtos</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do item, inclusive os que não aparecem na grid">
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
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar todos os filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
            </div>
        </section>

        <section class="card tn-card-grid" aria-label="Itens da tabela Camex">
            <div class="card-body">
                <div id="datatable-list-camex"></div>
            </div>
        </section>
    </div>
</div>

<?= $this->endSection() ?>
