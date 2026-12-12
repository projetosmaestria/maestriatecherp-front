<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Funil de vendas</h1>
                <p>As oportunidades em cada fase da estratégia, com a quantidade e o valor. Arraste um cartão para mudar a fase.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda($ajuda, 'o funil de vendas das oportunidades') ?>
                <a href="<?= base_url('crm/oportunidades') ?>" class="btn btn-outline-secondary">
                    <i class="fas fa-list mr-1"></i> Lista de oportunidades
                </a>
                <a <?= bloqueio_permissao('190.02') ?> href="<?= base_url('crm/oportunidades/create') ?>" class="btn btn-primary">
                    <i class="fas fa-plus mr-1"></i> Nova oportunidade
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('190.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('190.05', 'data-aviso-nota') ?> <?= bloqueio_permissao('190.06', 'data-aviso-detalhes') ?> <?= bloqueio_permissao('017.05', 'data-aviso-gerar') ?>>
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-funil" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group">
                        <label for="filtro_estrategia" class="obrigatorio">Estratégia</label>
                        <select id="filtro_estrategia" class="form-control"></select>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Descrição, cliente, CPF/CNPJ ou código">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <option value="A">Abertas</option>
                            <option value="E">Encerradas</option>
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_probabilidade">Probabilidade</label>
                        <select id="filtro_probabilidade" class="form-control" data-segmentos>
                            <option value="">Todas</option>
                            <option value="QUENTE">Quente</option>
                            <option value="MEDIA">Média</option>
                            <option value="FRIA">Fria</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_status">Status</label>
                        <select id="filtro_status" class="form-control"><option value="">Todos</option></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_colaborador">Colaborador</label>
                        <select id="filtro_colaborador" class="form-control"><option value="">Todos</option></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_responsavel">Responsável</label>
                        <select id="filtro_responsavel" class="form-control"><option value="">Todos</option></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_campo">Período</label>
                        <select id="filtro_data_campo" class="form-control">
                            <option value="termino">Previsão de término</option>
                            <option value="inicio">Início</option>
                            <option value="cadastro">Cadastro</option>
                            <option value="termino_efetivo">Término efetivo</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_de">De</label>
                        <input type="date" id="filtro_data_de" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_ate">Até</label>
                        <input type="date" id="filtro_data_ate" class="form-control">
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnAtualizarFunil" class="btn btn-outline-secondary" title="Buscar de novo">
                            <i class="fas fa-sync-alt mr-1"></i> Atualizar
                        </button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar os filtros (a estratégia continua)">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
            </div>
        </div>

        <div id="funil_quadro" class="funil-quadro" aria-live="polite">
            <div class="text-muted p-3"><i class="fas fa-spinner fa-spin mr-1"></i> Carregando o funil...</div>
        </div>
    </div>
</div>

<?= $this->include('crm/funil_estilos') ?>

<?= $this->endSection() ?>
