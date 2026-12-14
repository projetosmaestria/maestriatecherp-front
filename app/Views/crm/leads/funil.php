<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Funil de leads</h1>
                <p>Os leads em cada fase da estratégia, os mais quentes primeiro. Arraste um cartão para mudar a fase.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda($ajuda, 'o funil de leads') ?>
                <a href="<?= base_url('crm/leads') ?>" class="btn btn-outline-secondary">
                    <i class="fas fa-list mr-1"></i> Lista de leads
                </a>
                <a <?= bloqueio_permissao('191.02') ?> href="<?= base_url('crm/leads/create') ?>" class="btn btn-primary">
                    <i class="fas fa-plus mr-1"></i> Novo lead
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('191.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('191.13', 'data-aviso-atribuir') ?>
    <?= bloqueio_permissao('191.16', 'data-aviso-retorno') ?> <?= bloqueio_permissao('191.07', 'data-aviso-converter') ?> <?= bloqueio_permissao('191.02', 'data-aviso-incluir') ?>
    <?= bloqueio_permissao('191.03', 'data-aviso-tarefa') ?> <?= bloqueio_permissao('191.06', 'data-aviso-compromisso') ?>>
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
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Nome, código, telefone ou e-mail">
                        </div>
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
                        <label for="filtro_convertido">Convertidos</label>
                        <select id="filtro_convertido" class="form-control" data-segmentos>
                            <option value="">Todos</option>
                            <option value="N" data-rotulo="Não">Não convertidos</option>
                            <option value="S" data-rotulo="Sim">Convertidos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_evento">Evento</label>
                        <select id="filtro_evento" class="form-control"><option value="">Todos</option></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control"><option value="">Todas</option></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_vendedor">Vendedor</label>
                        <select id="filtro_vendedor" class="form-control"><option value="">Todos</option></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_operador">Operador</label>
                        <select id="filtro_operador" class="form-control"><option value="">Todos</option></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_captador">Captador</label>
                        <select id="filtro_captador" class="form-control"><option value="">Todos</option></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_campo">Período</label>
                        <select id="filtro_data_campo" class="form-control">
                            <option value="cadastro">Cadastro</option>
                            <option value="vencimento">Vencimento</option>
                            <option value="atribuicao">Atribuição</option>
                            <option value="retorno">Retorno</option>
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
                    <div class="form-group">
                        <label for="filtro_vencidos">Vencidos</label>
                        <select id="filtro_vencidos" class="form-control" data-segmentos>
                            <option value="">Todos</option>
                            <option value="N" data-rotulo="Em dia">Em dia</option>
                            <option value="S" data-rotulo="Vencidos">Só vencidos</option>
                        </select>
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
