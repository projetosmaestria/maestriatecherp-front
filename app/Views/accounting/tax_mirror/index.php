<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Espelho fiscal</h1>
                <p>Cópia das notas do faturamento que o SPED Fiscal lê: sincronize o mês, confira as notas que faltam e as que mudaram depois da sincronização.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-espelho-fiscal', 'o espelho fiscal') ?>
                <button type="button" class="btn btn-outline-danger" id="btnRemover" disabled <?= bloqueio_permissao('382.03') ?>>
                    <i class="fas fa-trash-alt mr-1"></i> Remover selecionadas
                </button>
                <button type="button" class="btn btn-outline-secondary" id="btnAtualizarSelecionadas" disabled <?= bloqueio_permissao('382.05') ?>>
                    <i class="fas fa-redo mr-1"></i> Atualizar do faturamento
                </button>
                <button type="button" class="btn btn-outline-secondary" id="btnRecalcular" disabled title="Compara os impostos das notas selecionadas com o recálculo pelas regras atuais">
                    <i class="fas fa-calculator mr-1"></i> Recalcular
                </button>
                <button type="button" class="btn btn-outline-secondary" id="btnAuditoria" title="Notas do mês com problema para o SPED">
                    <i class="fas fa-clipboard-check mr-1"></i> Auditoria
                </button>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relação em PDF</a>
                        <div class="dropdown-divider"></div>
                        <a class="dropdown-item text-danger" href="#" id="btnExcluirPeriodo" <?= bloqueio_permissao('382.02') ?>><i class="fas fa-calendar-times mr-2"></i>Excluir o mês do espelho</a>
                    </div>
                </div>
                <button type="button" class="btn btn-primary" id="btnSincronizar" <?= bloqueio_permissao('381.01') ?>>
                    <i class="fas fa-sync-alt mr-1"></i> Sincronizar o mês
                </button>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('381.01', 'data-aviso-sincronizar') ?> <?= bloqueio_permissao('382.05', 'data-aviso-atualizar') ?> <?= bloqueio_permissao('382.03', 'data-aviso-excluir') ?> <?= bloqueio_permissao('033.35', 'data-aviso-corrigir') ?> <?= bloqueio_permissao('382.04', 'data-aviso-recalcular') ?> data-historico="<?= has_permission('065.01') ? 'S' : 'N' ?>">
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-espelho" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Número, chave de acesso, data ou cliente/fornecedor">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_mes">Mês</label>
                        <input type="month" id="filtro_mes" class="form-control" min="2000-01" max="2099-12">
                    </div>
                    <div class="form-group">
                        <label for="filtro_ent_sai">Tipo</label>
                        <select id="filtro_ent_sai" class="form-control" data-segmentos>
                            <option value="">Todas</option>
                            <option value="E">Entradas</option>
                            <option value="S">Saídas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <option value="">Todas</option>
                            <option value="N">Normais</option>
                            <option value="C">Canceladas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_faturamento">Faturamento</label>
                        <select id="filtro_faturamento" class="form-control" data-segmentos>
                            <option value="">Todas</option>
                            <option value="I">Iguais</option>
                            <option value="DX" data-rotulo="Diferentes">Diferentes ou excluídas</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo da nota, inclusive os que não aparecem na grid (modelo, natureza, UF, bases, quantidade de itens...)">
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
        <div class="card" id="faixa_situacao" aria-live="polite">
            <div class="card-body py-2 text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Conferindo o mês…</div>
        </div>
        <div class="card tn-card-grid">
            <div class="card-body">
                <div id="datatable-list-espelho"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
