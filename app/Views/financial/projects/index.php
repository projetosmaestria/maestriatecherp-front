<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Ações do menu "Mais ações" (linha e prévia), com a permissão da tela de destino: sem ela o item aparece e o clique mostra o aviso
$avisosAcoes = [
    'alterar' => '1023.03', 'pagar' => '115.01', 'receber' => '102.01', 'orcamentos' => '017.03', 'pedidos' => '019.03',
    'ops' => '424.01', 'atividades' => '1033.01', 'nova-atividade' => '1033.02', 'cronograma' => '1045.01', 'tarefas' => '1045.01',
    // Modelos de projeto: "Salvar como modelo" (1023.06) e "Novo projeto a partir deste modelo" (1023.02)
    'modelos' => '1023.06', 'novo' => '1023.02',
];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigo) => bloqueio_permissao($codigo, 'data-aviso-' . $acao), array_keys($avisosAcoes), $avisosAcoes)));
?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Projetos</h1>
                <p>Projetos (obras): status, prazos, planejamento, interessados e o financeiro de cada um</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-cadastro-de-projetos-obras', 'o cadastro de projetos (obras)') ?>
                <div class="btn-group tn-exportar">
                    <button <?= bloqueio_permissao('1023.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <button <?= bloqueio_permissao('1023.02') ?> type="button" id="btnNovoDoModelo" class="btn btn-outline-primary" title="Cria um projeto copiando as atividades, tarefas e pessoas de um modelo de projeto">
                    <i class="fas fa-copy mr-1"></i> Novo a partir de modelo
                </button>
                <a <?= bloqueio_permissao('1023.02') ?> href="<?= base_url($rota . '/create') ?>" class="btn btn-primary tn-novo">
                    <i class="fas fa-plus mr-1"></i> Novo projeto
                </a>
            </div>
        </header>
    </div>
</div>

<div class="content tela" data-rota="<?= esc($rota, 'attr') ?>" <?= $atributosAvisos ?> data-pode-excluir="<?= $pode_excluir ? 1 : 0 ?>">
    <div class="container-fluid">
        <section class="card tn-card-filtros" aria-label="Filtros">
            <div class="card-body">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Descrição ou código (12* = código exato)">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_modelo">Mostrar</label>
                        <select id="filtro_modelo" class="form-control" data-segmentos>
                            <option value="" selected>Projetos</option>
                            <option value="S">Modelos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_ativo">Situação</label>
                        <select id="filtro_ativo" class="form-control" data-segmentos>
                            <option value="S" selected>Ativos</option>
                            <option value="N">Inativos</option>
                            <option value="">Todos</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do projeto (cliente, responsável, prazos, movimento...), inclusive os que não aparecem na grid">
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

        <section class="card tn-card-grid" aria-label="Projetos">
            <div class="card-body">
                <!-- Ação sobre os selecionados na grid (caixas da primeira coluna) -->
                <div class="d-flex justify-content-end px-3 pt-2 pb-1">
                    <button type="button" class="btn btn-sm btn-outline-danger" <?= $pode_excluir ? 'data-toggle="modal" data-target="#modalDelete" id="btnAbrirRemover" disabled' : bloqueio_permissao('1023.04') ?>>
                        <i class="fas fa-trash-alt mr-1"></i> Remover selecionados
                    </button>
                </div>
                <div id="grid-lista"></div>
            </div>
        </section>
    </div>
</div>

<?php if ($pode_excluir): ?>
    <?= $this->section('delete_content') ?>
    <div class="row col-sm-12">
        <p class="mb-2">Remover definitivamente o(s) projeto(s) selecionado(s)?</p>
        <p class="text-muted small mb-0">Projetos usados em contas a pagar/receber, rateios, orçamentos, alçadas de aprovação, atividades ou outros cadastros não podem ser removidos; nesses casos, inative o cadastro. Se algum selecionado estiver em uso, nenhum é removido.</p>
    </div>
    <?= $this->endSection() ?>
    <?= $this->include('includes/modals/delete') ?>
<?php endif ?>

<?= $this->endSection() ?>
