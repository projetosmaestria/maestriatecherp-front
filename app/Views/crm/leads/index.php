<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Leads</h1>
                <p>Contatos interessados ainda não clientes: origem, estratégia e fase, responsáveis, retornos, tarefas e notas.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda($ajuda, 'os leads do CRM') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a <?= bloqueio_permissao('191.17') ?> class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a <?= bloqueio_permissao('191.17') ?> class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a <?= bloqueio_permissao('191.17') ?> class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                        <div class="dropdown-divider"></div>
                        <a <?= bloqueio_permissao('191.17') ?> class="dropdown-item" href="#" id="btnRelatorioLeads"><i class="fas fa-file-alt text-primary mr-2"></i>Relatório de leads…</a>
                    </div>
                </div>
                <a href="<?= base_url('crm/leads/funil') ?>" class="btn btn-outline-secondary">
                    <i class="fas fa-filter mr-1"></i> Funil de leads
                </a>
                <a <?= bloqueio_permissao(\App\Controllers\Crm\Leads::faltaImportar() ?? '191.14') ?> href="<?= base_url('crm/leads/importar') ?>" class="btn btn-outline-secondary">
                    <i class="fas fa-file-import mr-1"></i> Importar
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
    <?= bloqueio_permissao('191.03', 'data-aviso-tarefa') ?> <?= bloqueio_permissao('191.06', 'data-aviso-compromisso') ?>
    data-pode-excluir="<?= $permissoes['pode_excluir'] ? 1 : 0 ?>" data-pode-atribuir="<?= $permissoes['pode_atribuir'] ? 1 : 0 ?>">
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-leads" class="tela-filtros" onsubmit="return false" role="search">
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
                        <label for="filtro_midia">Mídia</label>
                        <select id="filtro_midia" class="form-control"><option value="">Todas</option></select>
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
                        <label for="filtro_responsaveis_modo">Responsáveis</label>
                        <select id="filtro_responsaveis_modo" class="form-control" data-segmentos title="Com mais de um responsável escolhido: o lead precisa ter todos ou qualquer um deles">
                            <option value="todos" data-rotulo="Todos">Todos os escolhidos</option>
                            <option value="qualquer" data-rotulo="Qualquer um">Qualquer um</option>
                        </select>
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
                    <div class="form-group">
                        <label for="filtro_duplicado">Possível duplicado</label>
                        <select id="filtro_duplicado" class="form-control" data-segmentos>
                            <option value="">Todos</option>
                            <option value="S" data-rotulo="Sim">Só duplicados</option>
                            <option value="N" data-rotulo="Não">Sem duplicidade</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_sem_tarefas">Tarefas</label>
                        <select id="filtro_sem_tarefas" class="form-control" data-segmentos>
                            <option value="">Todos</option>
                            <option value="1" data-rotulo="Sem tarefas">Sem tarefas abertas</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do lead, inclusive os que não aparecem na grid">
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
                <div class="d-flex flex-wrap mb-2" style="gap:.5rem" id="acoes_selecionados">
                    <button type="button" class="btn btn-sm btn-outline-primary" <?= $permissoes['pode_atribuir'] ? 'id="btnAtribuirVendedor" disabled' : bloqueio_permissao('191.13') ?>>
                        <i class="fas fa-user-tie mr-1"></i> <span>Atribuir vendedor</span>
                    </button>
                    <button type="button" class="btn btn-sm btn-outline-primary" <?= $permissoes['pode_atribuir'] ? 'id="btnAtribuirOperador" disabled' : bloqueio_permissao('191.13') ?>>
                        <i class="fas fa-headset mr-1"></i> <span>Atribuir operador/captador</span>
                    </button>
                    <button type="button" class="btn btn-sm btn-outline-danger" <?= $permissoes['pode_excluir'] ? 'data-toggle="modal" data-target="#modalDelete" id="btnAbrirRemover" disabled' : bloqueio_permissao('191.04') ?>>
                        <i class="fas fa-trash-alt mr-1"></i> <span>Remover selecionados</span>
                    </button>
                </div>
                <div id="datatable-list-leads"></div>
            </div>
        </div>
    </div>
</div>

<?php if ($permissoes['pode_excluir']): ?>
    <?= $this->section('delete_content') ?>
    <div class="row col-sm-12">
        <p class="mb-2">Remover definitivamente o(s) lead(s) selecionado(s)?</p>
        <p class="text-muted small mb-0">Os contatos, eventos e notas saem junto; se houver tarefas ligadas, a quantidade é mostrada para você confirmar, e elas saem junto também. Lead convertido em cliente, com oportunidade, orçamento, agenda, chamadas, tarefas antigas do SAX desktop ou que indicou outros leads não pode ser removido: se algum selecionado estiver nesse caso, nenhum é removido.</p>
    </div>
    <?= $this->endSection() ?>
    <?= $this->include('includes/modals/delete') ?>
<?php endif ?>

<?= $this->endSection() ?>
