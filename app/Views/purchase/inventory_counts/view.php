<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$avisos = ['consultar' => '088.01', 'novo' => '088.02', 'encerrar' => '088.03', 'cancelar' => '088.04', 'relatorios' => '088.05', 'contagem' => '089.01',
    'recontagem' => '090.01', 'formulario' => '091.01', 'final' => '094.01', 'diferenca' => '095.01', 'inventario' => '096.02'];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigo) => bloqueio_permissao($codigo, 'data-aviso-' . $acao), array_keys($avisos), $avisos)));
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Balanço <small class="text-muted">nº <?= esc($id) ?></small></h1>
                <p id="balanco_subtitulo">Carregando…</p>
            </div>
            <div class="tela-acoes" id="selos_balanco"></div>
        </div>
    </div>
</div>

<div class="content tela" <?= $atributosAvisos ?>>
    <div class="container-fluid">
        <input type="hidden" id="id" value="<?= esc($id) ?>">

        <div class="card">
            <div class="card-header"><h2 class="card-title">Andamento</h2></div>
            <div class="card-body pb-1">
                <div class="row" id="cartoes_balanco">
                    <div class="col-12 text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando…</div>
                </div>
                <div class="d-flex flex-wrap mb-2" style="gap:.5rem" id="acoes_contagem">
                    <a <?= bloqueio_permissao('089.01') ?> href="<?= base_url('purchase/inventory_counts/count/' . (int) $id) ?>" class="btn btn-primary d-none" id="btn_contagem"><i class="fas fa-barcode mr-1"></i> Lançar contagem</a>
                    <a <?= bloqueio_permissao('090.01') ?> href="<?= base_url('purchase/inventory_counts/count/' . (int) $id . '?etapa=recontagem') ?>" class="btn btn-outline-primary d-none" id="btn_recontagem"><i class="fas fa-redo mr-1"></i> Lançar recontagem</a>
                    <button <?= bloqueio_permissao('089.01') ?> type="button" class="btn btn-outline-secondary d-none" id="btn_importar"><i class="fas fa-file-import mr-1"></i> Importar planilha</button>
                    <button <?= bloqueio_permissao('090.01') ?> type="button" class="btn btn-outline-warning d-none" id="btn_divergencias"><i class="fas fa-not-equal mr-1"></i> Resolver divergências</button>
                </div>
            </div>
        </div>

        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros_itens" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar produto</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Descrição, código, referência, código de barras ou local">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Mostrar</label>
                        <select id="filtro_situacao" class="form-control">
                            <option value="" selected>Todos os produtos</option>
                            <option value="nao_contados">Não contados</option>
                            <option value="contados">Contados</option>
                            <option value="recontados">Recontados</option>
                            <option value="divergentes">Contagem ≠ recontagem</option>
                            <option value="com_diferenca">Com diferença no estoque</option>
                            <option value="sem_diferenca">Sem diferença no estoque</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_itens" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar os filtros"><i class="fas fa-eraser mr-1"></i> Limpar</button>
                    </div>
                </form>
            </div>
        </div>

        <div class="card tn-card-grid">
            <div class="card-body">
                <div id="grid-itens"></div>
                <p class="ajuda mb-0 mt-2">Saldo: estoque atual do produto no setor (no balanço encerrado, o de antes do encerramento). Final: a recontagem, quando há, senão a contagem. Diferença: final + separado em pedidos ainda não faturados − saldo; é o que o encerramento lança no estoque.</p>
            </div>
        </div>

        <div class="secoes-recolhiveis">
            <?= $this->include('includes/historico_alteracoes') ?>
        </div>

        <div class="barra-acoes">
            <a href="<?= base_url('purchase/inventory_counts') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
            <div class="btn-group dropup">
                <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_mais_acoes"></div>
            </div>
            <button <?= bloqueio_permissao('088.02') ?> type="button" id="btn_editar" class="btn btn-outline-secondary d-none"><i class="fas fa-pen mr-1"></i> Previsão e colaboradores</button>
            <button <?= bloqueio_permissao('088.03') ?> type="button" id="btn_encerrar" class="btn btn-primary d-none"><i class="fas fa-flag-checkered mr-1"></i> Encerrar</button>
            <button <?= bloqueio_permissao('088.04') ?> type="button" id="btn_estornar" class="btn btn-primary d-none"><i class="fas fa-undo mr-1"></i> Estornar</button>
        </div>
    </div>
</div>
<?= $this->endSection() ?>
