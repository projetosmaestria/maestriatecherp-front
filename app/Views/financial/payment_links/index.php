<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Links de pagamento</h1>
                <p>Links do MaestriaTech Pagamentos, PIX Sicredi e BB Pay gerados pelo contas a receber ou por orçamento/pedido</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-links-de-pagamento', 'os links de pagamento') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false" id="btnSelecionados" disabled>
                        <i class="fas fa-check-square mr-1"></i> <span>Selecionados</span>
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <a class="dropdown-item text-danger" href="#" id="btnExcluirSelecionados" <?= bloqueio_permissao('1027.04') ?>><i class="fas fa-trash-alt fa-fw mr-2"></i>Excluir links</a>
                    </div>
                </div>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('1027.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="content tela" data-link-inicial="<?= (int) ($link ?? 0) ?>"
    <?= bloqueio_permissao('1027.02', 'data-aviso-atualizar') ?> <?= bloqueio_permissao('1027.03', 'data-aviso-enviar') ?>
    <?= bloqueio_permissao('1027.04', 'data-aviso-excluir') ?> <?= bloqueio_permissao('1027.06', 'data-aviso-cartao') ?>
    <?= bloqueio_permissao('102.01', 'data-aviso-titulo') ?>>
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <!-- Situações (os botões de atalho do desktop), com a quantidade de cada uma nos outros filtros -->
                <div class="d-flex flex-wrap align-items-center mb-2" style="gap:.4rem" id="situacoes" role="radiogroup" aria-label="Situação">
                    <button type="button" class="btn btn-sm btn-outline-secondary chip-situacao" data-situacao="" role="radio" aria-checked="true">
                        Todos <span class="badge badge-light ml-1 qtd" data-qtd="todos">0</span>
                    </button>
                    <?php foreach ($situacoes as $codigo => $nome): ?>
                        <button type="button" class="btn btn-sm btn-outline-secondary chip-situacao" data-situacao="<?= $codigo ?>" role="radio" aria-checked="false">
                            <span class="selo-situacao selo-<?= $codigo ?>"></span><?= esc($nome) ?> <span class="badge badge-light ml-1 qtd" data-qtd="<?= $codigo ?>">0</span>
                        </button>
                    <?php endforeach ?>
                </div>
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Cód. do título ou orçamento, documento, cliente ou descrição">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicial">Criados de</label>
                        <input type="date" id="filtro_data_inicial" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_final">até</label>
                        <input type="date" id="filtro_data_final" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo">Tipo</label>
                        <select id="filtro_tipo" class="form-control" data-segmentos>
                            <option value="">Todos</option>
                            <option value="pix" data-rotulo="PIX">PIX Sicredi</option>
                            <option value="gateway" data-rotulo="Link">Link de pagamento</option>
                            <option value="bbpay">BB Pay</option>
                        </select>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_liquidacao">Liquidação (links pagos)</label>
                        <select id="filtro_liquidacao" class="form-control">
                            <option value="">Todas</option>
                            <option value="pendente">Aguardando liquidação</option>
                            <option value="erro">Erro na liquidação</option>
                            <option value="liquidado">Liquidado</option>
                            <option value="agrupado">Título agrupado em outro</option>
                            <option value="sem_titulo">Título não encontrado</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do link, do título ou do pagamento">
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

<style>
    .selo-situacao { display: inline-block; width: .65rem; height: .65rem; border-radius: 50%; margin-right: .35rem; vertical-align: middle; }
    .selo-WAITING { background: #d97706; } .selo-SUCCESS { background: #16a34a; } .selo-CANCELED { background: #dc2626; }
    body.tela-nova .tela .chip-situacao[aria-checked="true"], .chip-situacao[aria-checked="true"] { background: #e8eef6; border-color: #3d5170; color: #1f2d3d; font-weight: 600; box-shadow: inset 0 0 0 1px #3d5170; }
    #modal-acao-registro .obrigatorio::after { content: " *"; color: #dc3545; }
    .lp-qr { display: flex; gap: .75rem; align-items: flex-start; flex-wrap: wrap; }
    .lp-qr-imagem { width: 168px; height: 168px; flex: 0 0 168px; border: 1px solid #e5e7eb; border-radius: 8px; padding: 6px; background: #fff; }
    .lp-qr-imagem svg, .lp-qr-imagem img { width: 100%; height: 100%; }
    .lp-qr-texto { flex: 1 1 180px; min-width: 0; }
    .lp-qr-texto code { display: block; word-break: break-all; white-space: normal; font-size: .78rem; max-height: 6.5em; overflow: auto; background: #f8fafc; padding: .35rem .5rem; border-radius: 6px; }
    .lp-acoes { display: flex; flex-wrap: wrap; gap: .4rem; margin-top: .5rem; }
</style>

<?= $this->endSection() ?>
