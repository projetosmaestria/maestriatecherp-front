<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Contratos de administração</h1>
                <p>Contratos em que a imobiliária administra o imóvel do proprietário: vigência, aluguel, taxa de administração e repasse a cada proprietário.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-contratos-de-administracao', 'os contratos de administração') ?>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('448.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('448.02') ?> href="<?= base_url('realty/administration_contracts/create') ?>" class="btn btn-primary">
                    <i class="fas fa-plus mr-1"></i> Novo contrato
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('448.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('448.03', 'data-aviso-taxa') ?>
    <?= bloqueio_permissao('448.05', 'data-aviso-ficha') ?> <?= bloqueio_permissao('448.05', 'data-aviso-contrato') ?>
    <?= bloqueio_permissao('448.05', 'data-aviso-procuracao') ?> <?= bloqueio_permissao('448.06', 'data-aviso-cancelar') ?>
    <?= bloqueio_permissao(['448.07', '448.02'], 'data-aviso-duplicar') ?>
    data-pode-excluir="<?= $pode_excluir ? 1 : 0 ?>" data-modelos="<?= $modelos ? 1 : 0 ?>">
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-contratos" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Número do contrato, imóvel, proprietário ou empresa">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <option value="">Todos</option>
                            <option value="A">Ativos</option>
                            <option value="I">Inativos</option>
                            <option value="C">Cancelados</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_vigencia">Vigência</label>
                        <select id="filtro_vigencia" class="form-control" data-segmentos>
                            <option value="">Todas</option>
                            <option value="vigente">Vigentes</option>
                            <option value="a_vencer" data-rotulo="A vencer">Vencem em até 90 dias</option>
                            <option value="vencida" data-rotulo="Vencidas">Vigência vencida</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_garantido">Aluguel garantido</label>
                        <select id="filtro_garantido" class="form-control" data-segmentos>
                            <option value="">Todos</option>
                            <option value="S">Sim</option>
                            <option value="N">Não</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do contrato, inclusive os que não aparecem na grid">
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
        </div>
        <div class="card tn-card-grid">
            <div class="card-body">
                <div class="d-flex justify-content-end mb-2">
                    <button type="button" class="btn btn-outline-danger btn-sm" <?= $pode_excluir ? 'data-toggle="modal" data-target="#modalDelete" id="btnAbrirRemover" disabled' : bloqueio_permissao('448.04') ?>>
                        <i class="fas fa-trash-alt mr-1"></i> Remover selecionados
                    </button>
                </div>
                <div id="datatable-list-contracts"></div>
            </div>
        </div>
    </div>
</div>

<?php if ($pode_excluir): ?>
    <?= $this->section('delete_content') ?>
    <div class="row col-sm-12">
        <p class="mb-2">Remover definitivamente o(s) contrato(s) selecionado(s), com a lista de repasse, os lançamentos extras e os anexos?</p>
        <p class="text-muted small mb-0">Contratos com lançamentos nas ordens de repasse ou com extra faturado não podem ser removidos; nesse caso nenhum é removido. O caminho é cancelar o contrato.</p>
    </div>
    <?= $this->endSection() ?>
    <?= $this->include('includes/modals/delete') ?>
<?php endif ?>

<?= $this->endSection() ?>
