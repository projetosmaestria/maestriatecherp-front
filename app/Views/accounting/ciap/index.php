<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>CIAP</h1>
                <p>Crédito do ICMS do ativo imobilizado: os bens comprados, as parcelas mensais e o que já foi apropriado no SPED Fiscal.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-ciap', 'o CIAP') ?>
                <button type="button" class="btn btn-outline-danger" id="btnRemover" disabled <?= bloqueio_permissao('398.04') ?>>
                    <i class="fas fa-trash-alt mr-1"></i> Remover
                </button>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-tasks mr-1"></i> Crédito e parcelas
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Bens selecionados <span id="qtd_selecionados"></span></h6>
                        <a class="dropdown-item acao-lote" href="#" data-lote="ativar" <?= bloqueio_permissao('398.03') ?>><i class="fas fa-toggle-on fa-fw text-muted mr-2"></i>Ativar o crédito</a>
                        <a class="dropdown-item acao-lote" href="#" data-lote="desativar" <?= bloqueio_permissao('398.03') ?>><i class="fas fa-toggle-off fa-fw text-muted mr-2"></i>Desativar o crédito</a>
                        <a class="dropdown-item acao-lote" href="#" data-lote="gerar"><i class="fas fa-calendar-alt fa-fw text-muted mr-2"></i>Gerar as parcelas</a>
                        <div class="dropdown-divider"></div>
                        <h6 class="dropdown-header">Empresa</h6>
                        <a class="dropdown-item" href="#" id="btnGerarTodos" <?= bloqueio_permissao('399.06') ?>><i class="fas fa-calendar-plus fa-fw text-muted mr-2"></i>Gerar para todos sem parcelas</a>
                        <a class="dropdown-item" href="#" id="btnPeriodo" <?= bloqueio_permissao('399.01') ?>><i class="fas fa-percentage fa-fw text-muted mr-2"></i>CIAP do mês (índice e crédito)</a>
                    </div>
                </div>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx" <?= bloqueio_permissao('398.05') ?>><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv" <?= bloqueio_permissao('398.05') ?>><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf" <?= bloqueio_permissao('398.05') ?>><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <button type="button" class="btn btn-outline-secondary" id="btnSincronizar" title="Incluir os bens das notas de compra do espelho fiscal" <?= bloqueio_permissao('398.02') ?>>
                    <i class="fas fa-sync-alt mr-1"></i> Buscar no espelho
                </button>
                <a href="<?= base_url('accounting/ciap/create') ?>" class="btn btn-primary" <?= bloqueio_permissao('398.02') ?>>
                    <i class="fas fa-plus mr-1"></i> Novo bem
                </a>
            </div>
        </div>
    </div>
</div>

<?php
// Sem a permissão, o item do menu continua visível e o clique mostra o caminho (data-aviso-* lidos pelo JS)
$avisos = [];
foreach (['alterar' => '398.03', 'creditar' => '398.03', 'gerar' => '399.05', 'gerar-todos' => '399.06', 'baixa' => '399.02', 'desfazer-baixa' => '399.04',
    'duplicar' => '399.02', 'parcela' => '399.03', 'excluir-parcela' => '399.04', 'indice' => '399.03'] as $acao => $codigo) {
    $avisos[] = bloqueio_permissao($codigo, 'data-aviso-' . $acao);
}
?>
<div class="content tela" <?= implode(' ', array_filter($avisos)) ?>>
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-ciap" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Bem, número da nota, chave ou fornecedor">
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
                        <select id="filtro_situacao" class="form-control">
                            <option value="">Todas</option>
                            <option value="N">Sem crédito</option>
                            <option value="P">Sem parcelas</option>
                            <option value="A">Apropriando</option>
                            <option value="E">Encerrado</option>
                            <option value="B">Baixado</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicial">Entrada de</label>
                        <input type="date" id="filtro_data_inicial" class="form-control" min="1996-01-01" max="2099-12-31">
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_final">Até</label>
                        <input type="date" id="filtro_data_final" class="form-control" min="1996-01-01" max="2099-12-31">
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do bem, inclusive os que não aparecem na grid">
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
                <div id="datatable-list-ciap"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
