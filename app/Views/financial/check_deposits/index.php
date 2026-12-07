<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Depósitos de cheques</h1>
                <p>Cheques em carteira levados ao banco: monte o depósito, efetue para lançar os créditos na conta ou estorne.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-depositos-de-cheques', 'os depósitos de cheques') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false" id="btnSelecionados" disabled>
                        <i class="fas fa-check-square mr-1"></i> <span>Selecionados</span>
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <a class="dropdown-item text-danger" href="#" id="btnExcluirSelecionados" <?= bloqueio_permissao('126.06') ?>><i class="fas fa-trash-alt fa-fw mr-2"></i>Excluir depósitos</a>
                    </div>
                </div>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('126.07') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item" href="#" id="btnRelatorio"><i class="fas fa-layer-group text-primary mr-2"></i>Relatório simples ou com os cheques (PDF)</a>
                        <div class="dropdown-divider"></div>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Lista em PDF</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('126.02') ?> href="<?= base_url('financial/check_deposits/create') ?>" class="btn btn-primary" id="btnNovo">
                    <i class="fas fa-plus mr-1"></i> Novo depósito
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('126.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('126.04', 'data-aviso-efetuar') ?>
    <?= bloqueio_permissao('126.05', 'data-aviso-estornar') ?> <?= bloqueio_permissao('126.06', 'data-aviso-excluir') ?>
    <?= bloqueio_permissao('103.01', 'data-aviso-cheque') ?>>
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Código, conta, histórico, nº do cheque ou valor">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <option value="">Todas</option>
                            <?php foreach ($situacoes as $codigo => $nome): ?>
                                <option value="<?= $codigo ?>"><?= esc($nome) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_conta_texto">Conta</label>
                        <div class="input-group">
                            <input type="text" id="filtro_conta_texto" class="form-control" readonly placeholder="Todas as contas">
                            <input type="hidden" id="filtro_conta">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary" id="btnBuscarConta" title="Escolher a conta"><i class="fas fa-search"></i></button>
                                <button type="button" class="btn btn-outline-secondary d-none" id="btnLimparConta" title="Todas as contas"><i class="fas fa-times"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_deposito_inicial">Depósito de</label>
                        <input type="date" id="filtro_deposito_inicial" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_deposito_final">até</label>
                        <input type="date" id="filtro_deposito_final" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_cadastro_inicial">Cadastro de</label>
                        <input type="date" id="filtro_cadastro_inicial" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_cadastro_final">até</label>
                        <input type="date" id="filtro_cadastro_final" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_valor_inicial">Valor de</label>
                        <input type="text" id="filtro_valor_inicial" class="form-control text-right" inputmode="decimal" placeholder="0,00" autocomplete="off">
                    </div>
                    <div class="form-group">
                        <label for="filtro_valor_final">até</label>
                        <input type="text" id="filtro_valor_final" class="form-control text-right" inputmode="decimal" placeholder="0,00" autocomplete="off">
                    </div>
                    <div class="form-group filtro-largo d-none" id="grupo_filtro_filial">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control"><option value="">(Todas)</option></select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do depósito e dos cheques">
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
                <div id="grid-lista"></div>
            </div>
        </div>
    </div>
</div>

<!-- Relatório (Imprimir do desktop: simples ou com os cheques, na ordem escolhida) -->
<div class="modal fade" id="modalRelatorio" tabindex="-1" role="dialog" aria-labelledby="tituloRelatorio" aria-hidden="true">
    <div class="modal-dialog" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="tituloRelatorio">Relatório de depósitos de cheques</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <p class="ajuda mt-0">Usa os filtros marcados na tela.</p>
                <div class="form-group">
                    <label for="rel_ordem">Ordem</label>
                    <select id="rel_ordem" class="form-control">
                        <?php foreach ($ordens as $chave => $rotulo): ?>
                            <option value="<?= $chave ?>"><?= esc($rotulo) ?></option>
                        <?php endforeach ?>
                    </select>
                </div>
                <div class="form-group mb-0">
                    <label for="rel_tipo">Tipo</label>
                    <select id="rel_tipo" class="form-control" data-segmentos>
                        <option value="simples" selected>Simples</option>
                        <option value="detalhado" data-rotulo="Com os cheques">Com os cheques de cada depósito</option>
                    </select>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
                <button type="button" class="btn btn-primary" id="btnGerarRelatorio"><i class="fas fa-file-pdf mr-1"></i> Gerar PDF</button>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
