<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Colaboradores</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-colaboradores', 'o cadastro de colaboradores') ?>
                <button type="button" class="btn btn-outline-danger" <?= $permissoes['pode_excluir'] ? 'data-toggle="modal" data-target="#modalDelete" id="btnAbrirRemover" disabled' : bloqueio_permissao('003.04') ?>>
                    <i class="fas fa-trash-alt mr-1"></i> Remover selecionados
                </button>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('003.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('003.02') ?> href="<?= base_url('general/collaborators/create') ?>" class="btn btn-primary">
                    <i class="fas fa-plus mr-1"></i> Novo colaborador
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('003.03', 'data-aviso-alterar') ?> <?= $permissoes['aviso_supervisor'] ?>
    <?= bloqueio_permissao('396.01', 'data-aviso-tabelas') ?> <?= bloqueio_permissao('002.20', 'data-aviso-fornecedores') ?>
    <?= bloqueio_permissao('002.02', 'data-aviso-copiar') ?> <?= bloqueio_permissao('464.01', 'data-aviso-conta-corrente') ?>
    <?= bloqueio_permissao('003.08', 'data-aviso-aprovacao') ?> <?= bloqueio_permissao('202.01', 'data-aviso-historicos') ?>
    <?= bloqueio_permissao('202.02', 'data-aviso-historico-incluir') ?> <?= bloqueio_permissao('202.03', 'data-aviso-historico-excluir') ?>
    <?= bloqueio_permissao('1073.03', 'data-aviso-configurar-ia') ?>
    data-supervisor="<?= $permissoes['supervisor'] ? 1 : 0 ?>" data-pode-excluir="<?= $permissoes['pode_excluir'] ? 1 : 0 ?>"
    data-acessar-como="<?= !empty($permissoes['pode_acessar_como']) ? 1 : 0 ?>"
    data-restrito="<?= !empty($permissoes['restrito']) ? 1 : 0 ?>"
    data-usuario-atual="<?= esc((string) (session()->get('user_data')['id'] ?? ''), 'attr') ?>">
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros-colaboradores" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Nome, apelido, CPF, telefone ou código">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo">Tipo</label>
                        <select id="filtro_tipo" class="form-control">
                            <option value="">Todos</option>
                            <?php foreach ($tipos as $valor => $nome): ?>
                                <option value="<?= esc($valor, 'attr') ?>"><?= esc($nome) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_ativo">Situação</label>
                        <select id="filtro_ativo" class="form-control" data-segmentos>
                            <option value="S">Ativos</option>
                            <option value="N">Inativos</option>
                            <option value="">Todos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_acesso">Acesso ao sistema</label>
                        <select id="filtro_acesso" class="form-control" data-segmentos>
                            <option value="">Todos</option>
                            <option value="S" data-rotulo="Com">Com acesso</option>
                            <option value="N" data-rotulo="Sem">Sem acesso</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_bloqueado">Bloqueio</label>
                        <select id="filtro_bloqueado" class="form-control" data-segmentos>
                            <option value="">Todos</option>
                            <option value="S" data-rotulo="Sim">Bloqueados</option>
                            <option value="N" data-rotulo="Não">Não bloqueados</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_supervisor">Supervisor</label>
                        <select id="filtro_supervisor" class="form-control" data-segmentos>
                            <option value="">Todos</option>
                            <option value="S" data-rotulo="Sim">Supervisores</option>
                            <option value="N" data-rotulo="Não">Não supervisores</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_grupo">Grupo de usuário</label>
                        <select id="filtro_grupo" class="form-control"><option value="">Todos</option></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_departamento">Departamento</label>
                        <select id="filtro_departamento" class="form-control"><option value="">Todos</option></select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do colaborador, inclusive os que não aparecem na grid">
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
                <div id="datatable-list-collaborators"></div>
            </div>
        </div>
    </div>
</div>

<?php if ($permissoes['pode_excluir']): ?>
    <?= $this->section('delete_content') ?>
    <div class="row col-sm-12">
        <p class="mb-2">Remover definitivamente o(s) colaborador(es) selecionado(s)?</p>
        <p class="text-muted small mb-0">Colaboradores com clientes na carteira, notas, pedidos, compras ou comissões não podem ser removidos: inative o cadastro. O usuário XKEYSTI e o seu próprio usuário também não são removidos. As permissões, empresas liberadas, setores, contas e tabelas de preço saem junto.</p>
    </div>
    <?= $this->endSection() ?>
    <?= $this->include('includes/modals/delete') ?>
<?php endif ?>

<?= $this->endSection() ?>
