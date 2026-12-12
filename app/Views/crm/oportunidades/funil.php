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

<style>
    /* Funil de vendas: colunas lado a lado (rolagem dentro do quadro); no celular, uma fase abaixo da outra */
    .funil-quadro { display: flex; gap: .75rem; overflow-x: auto; padding-bottom: .75rem; align-items: flex-start; }
    .funil-coluna { flex: 0 0 280px; background: #f4f6f8; border-radius: 12px; display: flex; flex-direction: column; max-height: calc(100vh - 220px); border: 2px solid transparent; }
    .funil-coluna.funil-alvo { border-color: #375265; background: #eaf0f4; }
    .funil-cabecalho { padding: .65rem .75rem .5rem; border-top: 4px solid var(--funil-cor, #9aa5b1); border-radius: 12px 12px 0 0; }
    .funil-cabecalho h2 { font-size: .95rem; font-weight: 600; margin: 0; display: flex; justify-content: space-between; gap: .5rem; }
    .funil-cabecalho .funil-valor { font-size: .85rem; color: #375265; font-weight: 600; }
    .funil-barra { height: 4px; background: #dde3e8; border-radius: 2px; margin-top: .4rem; overflow: hidden; }
    .funil-barra span { display: block; height: 100%; background: #375265; }
    .funil-lista { padding: .25rem .5rem .5rem; overflow-y: auto; flex: 1 1 auto; min-height: 60px; }
    .funil-cartao { background: #fff; border-radius: 10px; padding: .55rem .65rem; margin-bottom: .5rem; box-shadow: 0 1px 2px rgba(0, 0, 0, .08); cursor: pointer; border-left: 3px solid transparent; }
    .funil-cartao:hover, .funil-cartao:focus { box-shadow: 0 2px 6px rgba(0, 0, 0, .15); outline: none; }
    .funil-cartao.funil-ativo { border-left-color: #375265; }
    .funil-cartao[draggable="true"] { cursor: grab; }
    .funil-cartao .grid-titulo { font-size: .88rem; }
    .funil-cartao .funil-rodape { display: flex; justify-content: space-between; align-items: center; gap: .5rem; font-size: .8rem; margin-top: .35rem; flex-wrap: wrap; }
    .funil-mais { font-size: .8rem; text-align: center; color: #6c757d; padding: .25rem; }
    @media (max-width: 767.98px) {
        .funil-quadro { flex-direction: column; overflow-x: visible; }
        .funil-coluna { flex: 1 1 auto; width: 100%; max-height: none; }
        .funil-coluna.funil-recolhida .funil-lista { display: none; }
        .funil-cabecalho { cursor: pointer; }
    }
</style>

<?= $this->endSection() ?>
