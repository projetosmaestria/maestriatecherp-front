<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Prévia do novo visual das telas (general/providers/nova), só para testes. Mesmos ids e classes da listagem atual
// (index.php), para o mesmo JS (dist/js/general/providers/index.js) funcionar igual; o visual fica em
// dist/css/telas_nova.css (escopado em body.tela-nova) e a situação ganha um seletor segmentado ligado ao
// <select id="filtro_ativo"> (dist/js/general/providers/nova/previa.js).
$atividades = [
    'D' => 'Distribuidora',
    'I' => 'Indústria',
    'R' => 'Revendedora',
    'P' => 'Prestadora de serviços',
    'O' => 'O.N.G.',
    'M' => 'Órgão público municipal',
    'E' => 'Órgão público estadual',
    'F' => 'Órgão público federal',
    'U' => 'Outro',
];
// Só os tipos que o colaborador pode visualizar (permissões 002.12 a 002.18)
$atividades = array_intersect_key($atividades, array_flip($permissoes['tipos_visiveis']));

// Ações do menu "Mais ações" (linha e prévia): sem a permissão o item aparece e o clique mostra o aviso
$avisosAcoes = [
    'alterar' => '002.03', 'credito' => '002.07', 'produtos' => '002.09', 'vinculados' => '002.09', 'servicos' => '002.10',
    'pagar' => '115.01', 'notas' => '033.01', 'compras' => '027.01', 'novo-cliente' => ['002.19', '001.02'],
];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigos) => bloqueio_permissao($codigos, 'data-aviso-' . $acao), array_keys($avisosAcoes), $avisosAcoes)));
?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Fornecedores</h1>
                <p>Cadastro de fornecedores e prestadores de serviço</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-cadastro-de-fornecedores', 'o cadastro de fornecedores') ?>
                <div class="btn-group tn-exportar">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a <?= bloqueio_permissao('341.01') ?> class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a <?= bloqueio_permissao('341.01') ?> class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a <?= bloqueio_permissao('002.05') ?> class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <button type="button" class="btn btn-outline-danger tn-remover" <?= $permissoes['pode_excluir'] ? 'data-toggle="modal" data-target="#modalDelete" id="btnAbrirRemover" disabled' : bloqueio_permissao('002.04') ?>>
                    <i class="fas fa-trash-alt mr-1"></i> Remover selecionados
                </button>
                <a <?= bloqueio_permissao('002.02') ?> href="<?= base_url('general/providers/create') ?>" class="btn btn-primary tn-novo">
                    <i class="fas fa-plus mr-1"></i> Novo fornecedor
                </a>
            </div>
        </header>
    </div>
</div>

<div class="content tela" <?= $atributosAvisos ?>>
    <div class="container-fluid">
        <section class="card tn-card-filtros" aria-label="Filtros">
            <div class="card-body">
                <form id="filtros-fornecedor" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Nome, fantasia, CNPJ/CPF, cidade ou código">
                        </div>
                    </div>
                    <div class="form-group filtro-segmentos">
                        <span class="tn-rotulo" id="rotulo_filtro_ativo">Situação</span>
                        <div class="tn-segmentos" role="group" aria-labelledby="rotulo_filtro_ativo" data-segmentos-para="filtro_ativo">
                            <button type="button" class="tn-segmento" data-valor="S" aria-pressed="true">Ativos</button>
                            <button type="button" class="tn-segmento" data-valor="N" aria-pressed="false">Inativos</button>
                            <button type="button" class="tn-segmento" data-valor="" aria-pressed="false">Todos</button>
                        </div>
                        <!-- O JS da listagem lê e grava este select; o seletor acima só o espelha -->
                        <select id="filtro_ativo" class="form-control sr-only" tabindex="-1" aria-hidden="true">
                            <option value="S" selected>Ativos</option>
                            <option value="N">Inativos</option>
                            <option value="">Todos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_ativ_empr">Atividade</label>
                        <select id="filtro_ativ_empr" class="form-control">
                            <option value="">Todas</option>
                            <?php foreach ($atividades as $codigo => $descricao): ?>
                                <option value="<?= $codigo ?>"><?= $descricao ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="filtro_estado">UF</label>
                        <select id="filtro_estado" class="form-control">
                            <option value="">Todas</option>
                            <?php foreach (get_uf() as $sigla => $nome): ?>
                                <option value="<?= $sigla ?>"><?= $sigla ?> - <?= $nome ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do fornecedor, inclusive os que não aparecem na grid">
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

        <section class="card tn-card-grid" aria-label="Fornecedores">
            <div class="card-body">
                <div id="datatable-list-providers"></div>
            </div>
        </section>
    </div>
</div>

<?= $this->section('delete_content') ?>
<div class="row col-sm-12">
    <p class="mb-2">Remover definitivamente o(s) fornecedor(es) selecionado(s)?</p>
    <p class="text-muted small mb-0">A remoção não pode ser desfeita. Para fornecedores com compras, notas ou contas a pagar, prefira inativar o cadastro.</p>
</div>
<?= $this->endSection() ?>
<?= $this->include('includes/modals/delete') ?>

<?= $this->endSection() ?>
