<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Oportunidades</h1>
                <p>Negócios em andamento com os clientes: estratégia e fase, produtos e serviços, concorrentes e notas.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda($ajuda, 'as oportunidades do CRM') ?>
                <button type="button" class="btn btn-outline-danger" <?= $permissoes['pode_excluir'] ? 'data-toggle="modal" data-target="#modalDelete" id="btnAbrirRemover" disabled' : bloqueio_permissao('190.04') ?>>
                    <i class="fas fa-trash-alt mr-1"></i> Remover selecionadas
                </button>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a <?= bloqueio_permissao('190.11') ?> class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a <?= bloqueio_permissao('190.11') ?> class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a <?= bloqueio_permissao('190.11') ?> class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                        <div class="dropdown-divider"></div>
                        <a <?= bloqueio_permissao('190.11') ?> class="dropdown-item" href="#" id="btnRelatorioOportunidades"><i class="fas fa-file-alt text-primary mr-2"></i>Relatório de oportunidades…</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('190.07') ?> href="<?= base_url('crm/oportunidades/funil') ?>" class="btn btn-outline-secondary">
                    <i class="fas fa-filter mr-1"></i> Funil de vendas
                </a>
                <a <?= bloqueio_permissao('190.02') ?> href="<?= base_url('crm/oportunidades/create') ?>" class="btn btn-primary">
                    <i class="fas fa-plus mr-1"></i> Nova oportunidade
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('190.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('190.05', 'data-aviso-nota') ?> <?= bloqueio_permissao('017.05', 'data-aviso-gerar') ?> <?= bloqueio_permissao('190.06', 'data-aviso-detalhes') ?> data-pode-excluir="<?= $permissoes['pode_excluir'] ? 1 : 0 ?>">
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-oportunidades" class="tela-filtros" onsubmit="return false" role="search">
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
                        <label for="filtro_estrategia">Estratégia</label>
                        <select id="filtro_estrategia" class="form-control"><option value="">Todas</option></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_fase">Fase</label>
                        <select id="filtro_fase" class="form-control"><option value="">Todas</option></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_status">Status</label>
                        <select id="filtro_status" class="form-control"><option value="">Todos</option></select>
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
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo da oportunidade, inclusive os que não aparecem na grid">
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
                <div id="datatable-list-oportunidades"></div>
                <div class="d-flex flex-wrap justify-content-end mt-2 text-right" style="gap:1.5rem" id="totais_oportunidades" aria-live="polite"></div>
            </div>
        </div>
    </div>
</div>

<?php if ($permissoes['pode_excluir']): ?>
    <?= $this->section('delete_content') ?>
    <div class="row col-sm-12">
        <p class="mb-2">Remover definitivamente a(s) oportunidade(s) selecionada(s)?</p>
        <p class="text-muted small mb-0">Os produtos, serviços, concorrentes e notas saem junto; se houver tarefas ligadas, a quantidade é mostrada para você confirmar, e elas saem junto também. Oportunidade que já gerou orçamento ou pedido, ou que tem tarefas antigas do SAX desktop, chamadas ou contatos registrados, não pode ser removida: se alguma selecionada estiver nesse caso, nenhuma é removida.</p>
    </div>
    <?= $this->endSection() ?>
    <?= $this->include('includes/modals/delete') ?>
<?php endif ?>

<?= $this->endSection() ?>
