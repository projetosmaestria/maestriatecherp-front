<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Novidades</h1>
                <p>O que há de novo no sistema: aparece em um modal quando o usuário entra no módulo, durante o período informado.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-novidades', 'o cadastro de novidades') ?>
                <div class="btn-group tn-exportar">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <button type="button" class="btn btn-outline-danger tn-remover" data-toggle="modal" data-target="#modalDelete" id="btnAbrirRemover" disabled>
                    <i class="fas fa-trash-alt mr-1"></i> Remover selecionadas
                </button>
                <a href="<?= base_url('param/novidades/create') ?>" class="btn btn-primary tn-novo">
                    <i class="fas fa-plus mr-1"></i> Nova novidade
                </a>
            </div>
        </header>
    </div>
</div>

<div class="content tela" data-modulos="<?= esc(json_encode(array_map(fn($m) => $m[0], \App\Libraries\MapaTelas::modulos()) + [0 => 'Todos os módulos']), 'attr') ?>">
    <div class="container-fluid">
        <section class="card tn-card-filtros" aria-label="Filtros">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Título, descrição ou código">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <option value="" selected>Todas</option>
                            <option value="V">No ar</option>
                            <option value="F">Agendadas</option>
                            <option value="E">Encerradas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_origem">Origem</label>
                        <select id="filtro_origem" class="form-control">
                            <option value="" selected>Todas</option>
                            <option value="M">Cadastradas na empresa</option>
                            <option value="X">MaestriaTech</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_modulo">Módulo</label>
                        <select id="filtro_modulo" class="form-control">
                            <option value="" selected>Todos</option>
                            <option value="0">Todos os módulos (novidade geral)</option>
                            <?php foreach (\App\Libraries\MapaTelas::modulos() as $codigo => $modulo): ?>
                                <option value="<?= (int) $codigo ?>"><?= esc($modulo[0]) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo, inclusive os que não aparecem na grid">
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
        <section class="card tn-card-grid" aria-label="Novidades">
            <div class="card-body">
                <div id="grid-lista"></div>
            </div>
        </section>
    </div>
</div>

<?= $this->section('delete_content') ?>
<div class="row col-sm-12">
    <p class="mb-2">Remover definitivamente a(s) novidade(s) selecionada(s)?</p>
    <p class="text-muted small mb-0">As novidades da MaestriaTech valem para todas as empresas e não podem ser removidas; nesse caso nenhuma é removida. Para tirar uma novidade do ar sem perdê-la, inative ou encerre o período.</p>
</div>
<?= $this->endSection() ?>
<?= $this->include('includes/modals/delete') ?>

<?= $this->endSection() ?>
