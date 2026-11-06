<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Créditos de fornecedores</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-creditos-de-fornecedores', 'os créditos de fornecedores') ?>
                <button type="button" class="btn btn-outline-danger" <?= $pode_excluir ? 'data-toggle="modal" data-target="#modalDelete" id="btnAbrirRemover" disabled' : bloqueio_permissao('111.04') ?>>
                    <i class="fas fa-trash-alt mr-1"></i> Remover selecionados
                </button>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('111.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Extrato em PDF</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('111.02') ?> href="<?= base_url('financial/provider_credits/create') ?>" class="btn btn-primary" id="btnNovo">
                    <i class="fas fa-plus mr-1"></i> Novo lançamento
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('111.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('111.02', 'data-aviso-novo') ?>
    <?= bloqueio_permissao('133.01', 'data-aviso-recalcular') ?> <?= bloqueio_permissao('002.01', 'data-aviso-fornecedor') ?>
    <?= bloqueio_permissao('115.01', 'data-aviso-titulo') ?> data-pode-excluir="<?= $pode_excluir ? 1 : 0 ?>">
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Histórico, fornecedor, CNPJ/CPF, valor ou código">
                        </div>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_fornecedor_texto">Fornecedor</label>
                        <div class="input-group">
                            <input type="text" id="filtro_fornecedor_texto" class="form-control" readonly placeholder="Todos os fornecedores">
                            <input type="hidden" id="filtro_fornecedor">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary" id="btnBuscarFornecedor" title="Escolher o fornecedor"><i class="fas fa-search"></i></button>
                                <button type="button" class="btn btn-outline-secondary d-none" id="btnLimparFornecedor" title="Todos os fornecedores"><i class="fas fa-times"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicial">Lançados de</label>
                        <input type="date" id="filtro_data_inicial" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_final">até</label>
                        <input type="date" id="filtro_data_final" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo">Tipo</label>
                        <select id="filtro_tipo" class="form-control" data-segmentos>
                            <option value="" selected>Todos</option>
                            <option value="C">Créditos</option>
                            <option value="D">Débitos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_origem">Origem</label>
                        <select id="filtro_origem" class="form-control">
                            <option value="" selected>Todas</option>
                            <option value="manual">Manual ou sem vínculo</option>
                            <option value="baixa">Baixa de pagamento</option>
                            <option value="nota">Nota fiscal</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_valor_inicial">Valor de</label>
                        <input type="text" id="filtro_valor_inicial" class="form-control text-right" inputmode="decimal" placeholder="0,00" autocomplete="off">
                    </div>
                    <div class="form-group">
                        <label for="filtro_valor_final">até</label>
                        <input type="text" id="filtro_valor_final" class="form-control text-right" inputmode="decimal" placeholder="0,00" autocomplete="off">
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do lançamento ou do fornecedor, inclusive os que não aparecem na grid">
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

            <!-- Saldos com os filtros aplicados, como o extrato do desktop (Saldo anterior, do período e atual) -->
            <div class="card-body pt-0 pb-2">
                <div class="row creditos-saldos" id="saldos" aria-live="polite">
                    <div class="col-6 col-lg-3"><div class="border rounded p-2 mb-2"><div class="grid-subtitulo">Saldo anterior ao período</div><div class="grid-titulo" id="saldo_anterior">—</div></div></div>
                    <div class="col-6 col-lg-3"><div class="border rounded p-2 mb-2"><div class="grid-subtitulo">Créditos no período</div><div class="grid-titulo text-success" id="saldo_creditos">—</div></div></div>
                    <div class="col-6 col-lg-3"><div class="border rounded p-2 mb-2"><div class="grid-subtitulo">Débitos no período</div><div class="grid-titulo text-danger" id="saldo_debitos">—</div></div></div>
                    <div class="col-6 col-lg-3"><div class="border rounded p-2 mb-2"><div class="grid-subtitulo">Saldo final</div><div class="grid-titulo" id="saldo_final">—</div></div></div>
                </div>
                <div class="alert alert-light border d-none mb-2" id="saldo_fornecedor" role="status"></div>
            </div>

            <div class="card-body pt-0">
                <div id="grid-lista"></div>
            </div>
        </div>
    </div>
</div>

<?php if ($pode_excluir): ?>
    <?= $this->section('delete_content') ?>
    <div class="row col-sm-12">
        <p class="mb-2">Excluir definitivamente o(s) lançamento(s) selecionado(s)? O saldo de crédito do fornecedor é ajustado pelo valor de cada lançamento.</p>
        <p class="text-muted small mb-0">Crédito gerado ou usado numa baixa de pagamento sai pelo estorno da baixa em Contas a pagar. Se algum selecionado não puder ser excluído, nenhum é excluído.</p>
    </div>
    <?= $this->endSection() ?>
    <?= $this->include('includes/modals/delete') ?>
<?php endif ?>

<?= $this->endSection() ?>
