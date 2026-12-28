<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Ordens de produção</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-ordens-de-producao', 'as ordens de produção') ?>
                <button type="button" class="btn btn-outline-danger" id="btnAbrirRemover" <?= has_permission('424.11') ? 'disabled' : bloqueio_permissao('424.11') ?>>
                    <i class="fas fa-trash-alt mr-1"></i> Excluir selecionadas
                </button>
                <button type="button" class="btn btn-outline-secondary" id="btnEtiquetas" <?= bloqueio_permissao('400.08') ?> title="Imprimir etiquetas das ordens marcadas (Parâmetros &gt; Configurações de etiquetas)">
                    <i class="fas fa-tags mr-1"></i> Etiquetas
                </button>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('424.04') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf" data-relatorio="periodo" title="Ordens do período com pedido, cliente, vendedor e os totais por unidade"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório por período (PDF)</a>
                        <div class="dropdown-divider"></div>
                        <a class="dropdown-item" href="#" id="btnPlanilhaDiaria" title="Ordens de um período com cliente, marca, pedido, célula de trabalho e os totais por unidade"><i class="fas fa-calendar-day text-info mr-2"></i>Planilha diária de controle…</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('424.02') ?> href="<?= base_url('ppcp/op_generator') ?>" class="btn btn-outline-primary" title="Gerador de OPs: gera as ordens a partir de um pedido de venda, pela árvore da estrutura">
                    <i class="fas fa-sitemap mr-1"></i> Gerar a partir de pedido
                </a>
                <a <?= bloqueio_permissao('424.02') ?> href="<?= base_url('ppcp/production_orders/create') ?>" class="btn btn-primary" title="Nova ordem de produção, como no SAX desktop (com ou sem pedido de venda)">
                    <i class="fas fa-plus mr-1"></i> Nova ordem
                </a>
            </div>
        </div>
    </div>
</div>

<?php
// Ações do menu "Mais ações" (linha e prévia): sem a permissão o item aparece e o clique mostra o aviso
$avisosAcoes = [
    'encerrar' => '424.06', 'parcial' => '424.08', 'estornar_parcial' => '424.09', 'estornar' => '424.07', 'separar' => '424.05',
    'relatorio' => '424.04', 'imprimir_modelo' => '424.04', 'etiquetas' => '400.08', 'etiquetas_operacao' => '400.08', 'etiquetas_modelo' => '400.08', 'operacoes' => '400.01', 'apontamentos' => '400.01', 'painel' => '400.01', 'excluir' => '424.11',
    'etiquetas_acima' => '703.01', 'saldo' => '424.02', 'editar' => '424.03', 'duplicar' => '424.02', 'ajuste_empenho' => '1038.01',
];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigo) => bloqueio_permissao($codigo, 'data-aviso-' . $acao), array_keys($avisosAcoes), $avisosAcoes)));
?>
<div class="content tela" <?= $atributosAvisos ?> data-pode-excluir="<?= has_permission('424.11') ? 1 : 0 ?>">
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Nº da ordem, produto, referência, pedido ou cliente">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control">
                            <?php foreach ($situacoes as $valor => $nome): ?>
                                <option value="<?= esc($valor) ?>"<?= $valor === 'abertas' ? ' selected' : '' ?>><?= esc($nome) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicial">Início de</label>
                        <input type="date" id="filtro_data_inicial" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_final">Início até</label>
                        <input type="date" id="filtro_data_final" class="form-control">
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnBuscar" class="btn btn-primary" title="Buscar agora com os filtros informados (também funciona com Enter no campo de busca)">
                            <i class="fas fa-search mr-1"></i> Buscar
                        </button>
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo da ordem, inclusive os que não aparecem na grid">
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
                <div id="grid-lista"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
