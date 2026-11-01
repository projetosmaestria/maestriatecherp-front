<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Empresas</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-cadastro-de-empresas', 'o cadastro de empresas') ?>
                <button type="button" class="btn btn-outline-danger" <?= $permissoes['pode_excluir'] ? 'data-toggle="modal" data-target="#modalDelete" id="btnAbrirRemover" disabled' : bloqueio_permissao('315.04') ?>>
                    <i class="fas fa-trash-alt mr-1"></i> Remover selecionadas
                </button>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('315.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <!-- A criação de empresa é feita pelo suporte (SAX desktop): o clique explica -->
                <button type="button" id="btnNovaEmpresa" class="btn btn-primary">
                    <i class="fas fa-plus mr-1"></i> Nova empresa
                </button>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('315.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('315.03', 'data-aviso-parametros') ?> <?= bloqueio_permissao('102.01', 'data-aviso-receber') ?> <?= bloqueio_permissao('115.01', 'data-aviso-pagar') ?> <?= bloqueio_permissao('033.01', 'data-aviso-faturamentos') ?> data-pode-excluir="<?= $permissoes['pode_excluir'] ? 1 : 0 ?>">
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros-empresas" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Nome, razão social, CNPJ, cidade ou código">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <option value="">Todas</option>
                            <option value="A">Ativas</option>
                            <option value="I">Inativas</option>
                        </select>
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="filtro_estado">UF</label>
                        <select id="filtro_estado" class="form-control">
                            <option value="">Todas</option>
                            <?php foreach ($estados as $uf => $nome): ?>
                                <option value="<?= esc($uf, 'attr') ?>"><?= esc($uf) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_cidade">Cidade</label>
                        <input type="search" id="filtro_cidade" class="form-control" autocomplete="off" placeholder="Qualquer">
                    </div>
                    <div class="form-group">
                        <label for="filtro_regime">Regime tributário</label>
                        <select id="filtro_regime" class="form-control">
                            <option value="">Todos</option>
                            <?php foreach ($regimes as $valor => $nome): ?>
                                <option value="<?= esc($valor, 'attr') ?>"><?= esc($nome) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo da empresa, inclusive os que não aparecem na grid">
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
            <div class="card-body pt-0">
                <div id="datatable-list-companies"></div>
            </div>
        </div>
    </div>
</div>

<?php if ($permissoes['pode_excluir']): ?>
    <?= $this->section('delete_content') ?>
    <div class="row col-sm-12">
        <p class="mb-2">Remover definitivamente a(s) empresa(s) selecionada(s)?</p>
        <p class="text-muted small mb-0">Empresa com notas, títulos, pedidos, séries, transações, usuários liberados ou integrações configuradas não pode ser removida: nesse caso, peça a um supervisor para inativá-la.</p>
    </div>
    <?= $this->endSection() ?>
    <?= $this->include('includes/modals/delete') ?>
<?php endif ?>

<?= $this->endSection() ?>
