<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Ações do menu "Mais ações" (linha e prévia): sem a permissão o item aparece e o clique mostra o aviso
$avisosAcoes = [
    'transferir' => '155.02', 'encerrar' => '155.02', 'estornar' => '155.03', 'excluir' => '155.04', 'relatorios' => '155.01',
];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigo) => bloqueio_permissao($codigo, 'data-aviso-' . $acao), array_keys($avisosAcoes), $avisosAcoes)));
?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Resumo de caixa/balcão</h1>
                <p>Sessões de caixa com os saldos por espécie, transferências e encerramento</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-resumo-de-caixa-balcao', 'o resumo de caixa/balcão') ?>
                <div class="btn-group tn-exportar">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Saldo dos caixas (PDF)</a>
                        <a class="dropdown-item" href="#" id="btnTipoRecebimento"><i class="fas fa-file-pdf text-danger mr-2"></i>Por tipo de recebimento (PDF)</a>
                    </div>
                </div>
                <button type="button" class="btn btn-outline-danger tn-remover" <?= $pode_excluir ? 'id="btnAbrirRemover" disabled' : bloqueio_permissao('155.04') ?>>
                    <i class="fas fa-trash-alt mr-1"></i> Remover selecionados
                </button>
                <a href="<?= base_url('financial/cash_movement') ?>" class="btn btn-primary tn-novo">
                    <i class="fas fa-cash-register mr-1"></i> Meu caixa
                </a>
            </div>
        </header>
    </div>
</div>

<div class="content tela" <?= $atributosAvisos ?> data-pode-excluir="<?= $pode_excluir ? 1 : 0 ?>" data-usuario="<?= (int) (session()->get('user_data')['id'] ?? 0) ?>">
    <div class="container-fluid">
        <section class="card tn-card-filtros" aria-label="Filtros">
            <div class="card-body">
                <form id="filtros-caixas" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Caixa, operador ou nº da sessão">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <option value="" selected>Todos</option>
                            <option value="A">Abertos</option>
                            <option value="F">Fechados</option>
                            <option value="E">Encerrados</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo_data">Data de</label>
                        <select id="filtro_tipo_data" class="form-control">
                            <option value="abertura" selected>Abertura</option>
                            <option value="fechamento">Fechamento</option>
                            <option value="encerramento">Encerramento</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicial">De</label>
                        <input type="date" id="filtro_data_inicial" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_final">Até</label>
                        <input type="date" id="filtro_data_final" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control"><option value="">Todas</option></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_operador">Operador</label>
                        <select id="filtro_operador" class="form-control"><option value="">Todos</option></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_caixa">Caixa</label>
                        <select id="filtro_caixa" class="form-control"><option value="">Todos</option></select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do caixa, inclusive os que não aparecem na grid">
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

        <section class="kpis mb-3" id="kpis_caixas" aria-label="Totais por espécie dos caixas filtrados" aria-live="polite"></section>

        <section class="card tn-card-grid" aria-label="Caixas">
            <div class="card-body">
                <div id="datatable-list-caixas"></div>
            </div>
        </section>
    </div>
</div>

<?= $this->endSection() ?>
