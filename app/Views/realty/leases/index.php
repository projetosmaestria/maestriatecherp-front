<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Contratos de locação</h1>
                <p>Contratos entre a imobiliária e o locatário: imóveis locados, vigência, parcelas do aluguel, descontos, 13º e Res Sperata.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-contratos-de-locacao', 'os contratos de locação') ?>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('449.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('449.02') ?> href="<?= base_url('realty/leases/create') ?>" class="btn btn-primary">
                    <i class="fas fa-plus mr-1"></i> Nova locação
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('449.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('449.03', 'data-aviso-alterar_parcelas') ?>
    <?= bloqueio_permissao('449.06', 'data-aviso-cancelar') ?> <?= bloqueio_permissao('449.06', 'data-aviso-ativar') ?>
    <?= bloqueio_permissao('449.06', 'data-aviso-desativar') ?> <?= bloqueio_permissao(['449.07', '449.02'], 'data-aviso-duplicar') ?>
    <?= bloqueio_permissao('449.08', 'data-aviso-observacao') ?> <?= bloqueio_permissao('449.09', 'data-aviso-observacoes') ?>
    data-pode-excluir="<?= $pode_excluir ? 1 : 0 ?>">
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-locacoes" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Número do contrato, locatário, CPF/CNPJ ou imóvel">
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
                        <label for="filtro_aprovacao">Aprovação</label>
                        <select id="filtro_aprovacao" class="form-control" data-segmentos>
                            <option value="">Todos</option>
                            <option value="S">Aprovados</option>
                            <option value="N" data-rotulo="Pendentes">Aprovação pendente</option>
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
                    <button type="button" class="btn btn-outline-danger btn-sm" <?= $pode_excluir ? 'data-toggle="modal" data-target="#modalDelete" id="btnAbrirRemover" disabled' : bloqueio_permissao('449.04') ?>>
                        <i class="fas fa-trash-alt mr-1"></i> Remover selecionados
                    </button>
                </div>
                <div id="datatable-list-leases"></div>
            </div>
        </div>
    </div>
</div>

<?php if ($pode_excluir): ?>
    <?= $this->section('delete_content') ?>
    <div class="row col-sm-12">
        <p class="mb-2">Remover definitivamente o(s) contrato(s) de locação selecionado(s), com imóveis, parcelas, descontos, 13º, Res Sperata e anexos?</p>
        <p class="text-muted small mb-0">Contratos com Res Sperata ou extras faturados, ou com movimento definitivo nas ordens de aluguel, não podem ser removidos; nesse caso nenhum é removido. O caminho é cancelar o contrato.</p>
    </div>
    <?= $this->endSection() ?>
    <?= $this->include('includes/modals/delete') ?>
<?php endif ?>

<?= $this->endSection() ?>
