<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Ações do menu "Mais ações" (linha e prévia): sem a permissão o item aparece e o clique mostra o aviso
$avisosAcoes = ['fechar' => '1035.07', 'reabrir' => '1035.07', 'pagar' => '1035.08', 'pdf' => '1035.05', 'conferir' => '1035.09', 'cartao' => '1035.01', 'titulo' => '115.01'];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigos) => bloqueio_permissao($codigos, 'data-aviso-' . $acao), array_keys($avisosAcoes), $avisosAcoes)));
?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Faturas do cartão corporativo</h1>
                <p>Faturas dos cartões da empresa: fechar, pagar e conferir com o arquivo do banco</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-faturas-cartao-corporativo', 'as faturas do cartão corporativo') ?>
                <div class="btn-group tn-exportar">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header" id="exportar_cabecalho">Com os filtros aplicados</h6>
                        <a <?= bloqueio_permissao('1035.05') ?> class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a <?= bloqueio_permissao('1035.05') ?> class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a <?= bloqueio_permissao('1035.05') ?> class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('1035.01') ?> href="<?= base_url('financial/corporate_cards') ?>" class="btn btn-outline-secondary">
                    <i class="far fa-credit-card mr-1"></i> Cartões
                </a>
            </div>
        </header>
    </div>
</div>

<div class="content tela" <?= $atributosAvisos ?>>
    <div class="container-fluid">
        <section class="card tn-card-filtros" aria-label="Filtros">
            <div class="card-body">
                <form id="filtros-faturas" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Cartão, final, competência (MM/AAAA) ou código">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_cartao">Cartão</label>
                        <select id="filtro_cartao" class="form-control">
                            <option value="">Todos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <option value="" selected>Todas</option>
                            <option value="aberta" data-rotulo="Abertas">Aberta</option>
                            <option value="fechada" data-rotulo="Fechadas">Fechada</option>
                            <option value="parcial" data-rotulo="Em parte">Paga em parte</option>
                            <option value="paga" data-rotulo="Pagas">Paga</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_vencimento_inicial">Vencimento de</label>
                        <input type="date" id="filtro_vencimento_inicial" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_vencimento_final">até</label>
                        <input type="date" id="filtro_vencimento_final" class="form-control">
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo da fatura ou do cartão, inclusive os que não aparecem na grid">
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

        <section class="card tn-card-grid" aria-label="Faturas">
            <div class="card-body">
                <div id="grid-lista"></div>
            </div>
        </section>
    </div>
</div>

<?= $this->endSection() ?>
