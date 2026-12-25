<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Clientes</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-cadastro-de-clientes', 'o cadastro de clientes') ?>
                <button type="button" class="btn btn-outline-danger" <?= $pode_excluir ? 'data-toggle="modal" data-target="#modalDelete" id="btnAbrirRemover" disabled' : bloqueio_permissao('001.04') ?>>
                    <i class="fas fa-trash-alt mr-1"></i> Remover selecionados
                </button>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('001.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                        <div class="dropdown-divider"></div>
                        <a class="dropdown-item" href="<?= base_url('general/clients/relatorio') ?>" id="btn_relatorio_personalizado"><i class="fas fa-print text-primary mr-2"></i>Relatório personalizado…<small class="d-block text-muted">Tipos e filtros do Imprimir do desktop</small></a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('001.02') ?> href="<?= base_url('general/clients/create') ?>" class="btn btn-primary">
                    <i class="fas fa-plus mr-1"></i> Novo cliente
                </a>
            </div>
        </div>
    </div>
</div>

<?php
// Ações do menu "Mais ações" (linha e prévia): sem a permissão o item aparece e o clique mostra o aviso
$avisosAcoes = [
    'alterar' => '001.03', 'posicao' => '001.27', 'produtos' => '001.11', 'servicos' => '001.16', 'saldos' => '001.17',
    'historicos' => '001.10', 'promessas' => '001.30', 'vendedor' => '001.36', 'conta-corrente' => '001.05', 'credito' => '364.01', 'correios' => '433.110', 'novo-fornecedor' => ['001.28', '002.02'],
    'orcamentos' => '017.03', 'os' => '017.04', 'veiculos' => '006.01',
    'catalogos' => '479.06', 'catalogos-lote' => '480.01', 'catalogos-vincular' => '479.07', 'catalogos-etiqueta' => '480.06',
    // Efetuar contato (Gestão de Vendas > Contatos efetuados): consultar, novo, excluir e clientes de outros vendedores
    'contatos' => '482.01', 'contatos-novo' => '482.02', 'contatos-excluir' => '482.04', 'contatos-outros' => '482.10',
];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigos) => bloqueio_permissao($codigos, 'data-aviso-' . $acao), array_keys($avisosAcoes), $avisosAcoes)));
// Pedidos de venda: basta uma das consultas (origem orçamento ou OS)
if (!has_permission('019.03') && !has_permission('019.04')) {
    $atributosAvisos .= ' ' . bloqueio_permissao('019.03', 'data-aviso-pedidos');
}
?>
<div class="content tela" <?= $atributosAvisos ?> data-pode-excluir="<?= $pode_excluir ? 1 : 0 ?>">
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros-clientes" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Nome, fantasia, CPF/CNPJ, cidade ou código">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo">Pessoa</label>
                        <select id="filtro_tipo" class="form-control" data-segmentos>
                            <option value="">Todas</option>
                            <option value="J">Jurídica</option>
                            <option value="F">Física</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_estado">UF</label>
                        <select id="filtro_estado" class="form-control">
                            <option value="">Todas</option>
                            <?php foreach ($estados as $sigla => $nome): ?>
                                <option value="<?= esc($sigla) ?>"><?= esc($sigla) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_vendedor_id">Vendedor</label>
                        <select id="filtro_vendedor_id" class="form-control" <?= $ve_outros ? '' : 'disabled title="Você vê apenas os clientes da sua carteira"' ?>>
                            <option value=""><?= $ve_outros ? 'Todos' : 'Minha carteira' ?></option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_rede_grupo_id">Rede/grupo</label>
                        <select id="filtro_rede_grupo_id" class="form-control">
                            <option value="">Todas</option>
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
                                title="Combine condições com qualquer campo do cliente, inclusive os que não aparecem na grid">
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
                <div id="datatable-list-clients"></div>
            </div>
        </div>
    </div>
</div>

<?php if ($pode_excluir): ?>
    <?= $this->section('delete_content') ?>
    <div class="row col-sm-12">
        <p class="mb-2">Remover definitivamente o(s) cliente(s) selecionado(s)?</p>
        <p class="text-muted small mb-0">Clientes com notas, pedidos, financeiro, contratos ou outros movimentos não podem ser removidos; nesses casos, inative o cadastro.</p>
    </div>
    <?= $this->endSection() ?>
    <?= $this->include('includes/modals/delete') ?>
<?php endif ?>

<?= $this->endSection() ?>
