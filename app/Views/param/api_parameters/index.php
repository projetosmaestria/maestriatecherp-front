<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Parâmetros da API</h1>
                <p>Tokens de acesso à API Maestria ERP usados pelas integrações: o que cada token pode consultar e alterar, de quais empresas, marcas, fornecedores e setores, e como a fila de integração e o faturamento de pedidos de compra funcionam.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-parametros-da-api', 'os parâmetros da API') ?>
                <a <?= bloqueio_permissao('470.02') ?> href="<?= base_url('param/api_parameters/create') ?>" class="btn btn-primary">
                    <i class="fas fa-plus mr-1"></i> Novo parâmetro
                </a>
            </div>
        </header>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('470.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('470.04', 'data-aviso-excluir') ?>>
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-parametros-api" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Código, descrição, usuário ou o token completo">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_ativo">Situação</label>
                        <select id="filtro_ativo" class="form-control" data-segmentos>
                            <option value="">Todos</option>
                            <option value="S">Ativos</option>
                            <option value="N">Inativos</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar os filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
            </div>
        </div>
        <div class="card tn-card-grid">
            <div class="card-body">
                <table id="grid-parametros-api" class="table grid-padrao w-100">
                    <thead><tr><th>Cód.</th><th>Descrição</th><th>Token</th><th>Situação</th><th>Fila</th><th></th></tr></thead>
                    <tbody></tbody>
                </table>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
