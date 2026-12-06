<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Cheques recebidos</h1>
                <p>Cheques de clientes em carteira, no caixa, depositados, descontados ou usados em pagamentos.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-cheques-recebidos', 'os cheques recebidos') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false" id="btnSelecionados">
                        <i class="fas fa-check-square mr-1"></i> <span>Selecionados</span>
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <!-- Sem seleção, a exportação leva os cheques filtrados (até 500) -->
                        <a class="dropdown-item" href="#" id="btnRgbsys" <?= bloqueio_permissao('103.09') ?>><i class="fas fa-file-export fa-fw mr-2 text-muted"></i><span>Exportar para o RGBsys (TXT)</span></a>
                        <div class="dropdown-divider"></div>
                        <a class="dropdown-item text-danger" href="#" id="btnExcluirSelecionados" <?= bloqueio_permissao('103.04') ?>><i class="fas fa-trash-alt fa-fw mr-2"></i>Excluir cheques</a>
                    </div>
                </div>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('103.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item" href="#" id="btnRelatorio"><i class="fas fa-layer-group text-primary mr-2"></i>Relatório simples ou detalhado (PDF)</a>
                        <div class="dropdown-divider"></div>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Lista em PDF</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('103.02') ?> href="<?= base_url('financial/received_checks/create') ?>" class="btn btn-primary" id="btnNovo">
                    <i class="fas fa-plus mr-1"></i> Novo cheque
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('103.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('103.04', 'data-aviso-excluir') ?>
    <?= bloqueio_permissao('103.06', 'data-aviso-devolver') ?> <?= bloqueio_permissao('103.06', 'data-aviso-desfazer') ?>
    <?= bloqueio_permissao('103.06', 'data-aviso-trocar') ?> <?= bloqueio_permissao('103.07', 'data-aviso-origem_destino') ?>
    <?= bloqueio_permissao('103.08', 'data-aviso-cancelar_desconto') ?> <?= bloqueio_permissao('103.08', 'data-aviso-estornar_cancelamento') ?>
    <?= bloqueio_permissao('103.09', 'data-aviso-exportar_rgbsys') ?> <?= bloqueio_permissao('001.01', 'data-aviso-cliente') ?>>
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <!-- Situações (as caixas de marcar do desktop), com a quantidade de cada uma nos outros filtros -->
                <div class="d-flex flex-wrap align-items-center mb-2" style="gap:.4rem" id="situacoes" role="group" aria-label="Situações">
                    <?php foreach ($situacoes as $codigo => $nome): ?>
                        <button type="button" class="btn btn-sm btn-outline-secondary chip-situacao" data-situacao="<?= $codigo ?>" aria-pressed="false">
                            <span class="selo-situacao selo-<?= $codigo ?>"></span><?= esc($nome) ?> <span class="badge badge-light ml-1 qtd">0</span>
                        </button>
                    <?php endforeach ?>
                </div>
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Número, conta, emitente, cliente, destino ou valor">
                        </div>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_cliente_texto">Cliente</label>
                        <div class="input-group">
                            <input type="text" id="filtro_cliente_texto" class="form-control" readonly placeholder="Todos os clientes">
                            <input type="hidden" id="filtro_cliente">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary" id="btnBuscarCliente" title="Escolher o cliente"><i class="fas fa-search"></i></button>
                                <button type="button" class="btn btn-outline-secondary d-none" id="btnLimparCliente" title="Todos os clientes"><i class="fas fa-times"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_vencimento_inicial">Vencimento de</label>
                        <input type="date" id="filtro_vencimento_inicial" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_vencimento_final">até</label>
                        <input type="date" id="filtro_vencimento_final" class="form-control">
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
                        <label for="filtro_baixa_inicial">Baixa de</label>
                        <input type="date" id="filtro_baixa_inicial" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_baixa_final">até</label>
                        <input type="date" id="filtro_baixa_final" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_valor_inicial">Valor de</label>
                        <input type="text" id="filtro_valor_inicial" class="form-control text-right" inputmode="decimal" placeholder="0,00" autocomplete="off">
                    </div>
                    <div class="form-group">
                        <label for="filtro_valor_final">até</label>
                        <input type="text" id="filtro_valor_final" class="form-control text-right" inputmode="decimal" placeholder="0,00" autocomplete="off">
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_historico">Histórico</label>
                        <input type="search" id="filtro_historico" class="form-control" autocomplete="off" placeholder="Parte do histórico">
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_alinea">Última alínea de devolução</label>
                        <select id="filtro_alinea" class="form-control"><option value="">(Todas)</option></select>
                    </div>
                    <div class="form-group filtro-largo d-none" id="grupo_filtro_filial">
                        <label for="filtro_filial">Empresa do cheque</label>
                        <select id="filtro_filial" class="form-control"><option value="">(Todas)</option></select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do cheque, do cliente ou do destino">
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

<!-- Relatório (Imprimir do desktop: simples ou detalhado) -->
<div class="modal fade" id="modalRelatorio" tabindex="-1" role="dialog" aria-labelledby="tituloRelatorio" aria-hidden="true">
    <div class="modal-dialog" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="tituloRelatorio">Relatório de cheques recebidos</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <p class="ajuda mt-0">Usa os filtros e as situações marcados na tela.</p>
                <div class="form-group">
                    <label for="rel_agrupar">Agrupar por</label>
                    <select id="rel_agrupar" class="form-control">
                        <?php foreach ($agrupamentos as $chave => [$rotulo]): ?>
                            <option value="<?= $chave ?>"<?= $chave === 'vencimento' ? ' selected' : '' ?>><?= esc($rotulo) ?></option>
                        <?php endforeach ?>
                    </select>
                </div>
                <div class="form-group mb-0">
                    <label for="rel_tipo">Tipo</label>
                    <select id="rel_tipo" class="form-control" data-segmentos>
                        <option value="simples" selected>Simples</option>
                        <option value="detalhado" data-rotulo="Detalhado">Detalhado (com os títulos recebidos e pagos)</option>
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

<style>
    .selo-situacao { display: inline-block; width: .65rem; height: .65rem; border-radius: 50%; margin-right: .35rem; vertical-align: middle; }
    .selo-C { background: #3b82f6; } .selo-X { background: #0891b2; } .selo-D { background: #16a34a; }
    .selo-P { background: #d97706; } .selo-T { background: #7c3aed; } .selo-S { background: #6b7280; }
    .chip-situacao[aria-pressed="false"] { opacity: .55; }
    .chip-situacao[aria-pressed="true"] { background: #e8eef6; border-color: #3d5170; color: #1f2d3d; font-weight: 600; box-shadow: inset 0 0 0 1px #3d5170; }
    #modal-acao-registro .obrigatorio::after { content: " *"; color: #dc3545; }
</style>

<?= $this->endSection() ?>
