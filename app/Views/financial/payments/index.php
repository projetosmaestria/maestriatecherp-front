<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    /* Cards de pagamento (exclusivo desta tela): o essencial para pagar agora */
    .pagamentos-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(330px, 1fr)); gap: 12px; }
    .pagamento-card { border: 1px solid var(--tn-borda, #e3e8ee); border-left: 4px solid var(--tn-borda-forte, #cfd8e2); border-radius: var(--tn-raio, 12px); background: var(--tn-cartao, #fff); box-shadow: var(--tn-sombra); padding: 14px 16px; display: flex; flex-direction: column; gap: .55rem; }
    .pagamento-card.vencido { border-left-color: var(--tn-erro, #b42318); }
    .pagamento-card.vence-hoje { border-left-color: #d97706; }
    .pagamento-card.perdido { border-left-color: #475467; }
    .pagamento-card.pago { border-left-color: var(--tn-ok, #157f3d); opacity: .85; }
    .pagamento-card .pc-topo { display: flex; justify-content: space-between; align-items: flex-start; gap: .5rem; }
    .pagamento-card .pc-valores { display: flex; justify-content: space-between; align-items: flex-end; gap: .5rem; }
    .pagamento-card .pc-valor { font-size: 1.25rem; font-weight: 600; color: var(--tn-escuro, #2b3a4a); font-variant-numeric: tabular-nums; }
    .pagamento-card .pc-vencimento { font-size: 0.9375rem; font-weight: 500; font-variant-numeric: tabular-nums; }
    .pagamento-card .pc-pix { display: flex; align-items: center; gap: .5rem; background: var(--tn-fundo, #f4f6f8); border: 1px dashed var(--tn-borda-forte, #cfd8e2); border-radius: var(--tn-raio-campo, 10px); padding: .35rem .5rem; }
    .pagamento-card .pc-pix code { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; color: var(--tn-texto, #1f2a37); font-size: 0.8125rem; }
    .pagamento-card .pc-aprovacao { display: flex; flex-wrap: wrap; align-items: center; gap: .4rem; }
    .pagamento-card .pc-acoes { display: flex; flex-wrap: wrap; gap: .4rem; margin-top: auto; }
    .pagamento-card .pc-acoes .btn { flex: 1 1 auto; }
    .alternar-visao .btn.active { background: var(--tn-principal, #375265); color: #fff; border-color: var(--tn-principal, #375265); }
    @media (max-width: 575.98px) {
        .pagamentos-cards { grid-template-columns: 1fr; }
    }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Pagamentos</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-pagamentos', 'a tela de pagamentos') ?>
                <button type="button" class="btn btn-outline-success" <?= has_permission('115.07') ? 'id="btnBaixarSelecionados" disabled' : bloqueio_permissao('115.07') ?> title="Baixar os títulos selecionados: dinheiro, crédito do fornecedor e cheques (no caixa aberto ou na conta)">
                    <i class="fas fa-hand-holding-usd mr-1"></i> Baixar selecionados
                </button>
                <button type="button" class="btn btn-outline-primary" <?= $pode_alterar_lote ? 'id="btnAlterarSelecionados"' : bloqueio_permissao('152.01') ?> title="Alteração dinâmica: trocar tipo de pagamento, plano, centro de custo, projeto ou vencimento dos marcados ou de todos os filtrados">
                    <i class="fas fa-random mr-1"></i> Alterar
                </button>
                <div class="btn-group">
                    <button type="button" id="btnSituacoes" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false" disabled title="Aceite e perdido dos títulos selecionados">
                        <i class="fas fa-gavel mr-1"></i> Situação
                    </button>
                    <div class="dropdown-menu dropdown-menu-right" id="menuSituacoes"></div>
                </div>
                <button type="button" class="btn btn-outline-secondary" <?= has_permission('115.21') ? 'id="btnRecalcularRateios"' : bloqueio_permissao('115.21') ?> title="Títulos em que a soma do rateio não bate com o valor">
                    <i class="fas fa-calculator mr-1"></i> Recalcular rateios
                </button>
                <button type="button" class="btn btn-outline-secondary" <?= has_permission('115.19') ? 'id="btnTarefas" disabled' : bloqueio_permissao('115.19') ?> title="Criar uma tarefa para cada título selecionado, com responsável e prazo">
                    <i class="fas fa-tasks mr-1"></i> Tarefa
                </button>
                <button type="button" class="btn btn-outline-danger" <?= $pode_excluir ? 'id="btnAbrirRemover" disabled' : bloqueio_permissao('115.04') ?>>
                    <i class="fas fa-trash-alt mr-1"></i> Remover selecionados
                </button>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('115.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                        <h6 class="dropdown-header">Uma linha por parte do rateio</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx" data-planilha="rateios"><i class="fas fa-file-excel text-success mr-2"></i>Excel com rateios (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv" data-planilha="rateios"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV com rateios</a>
                        <h6 class="dropdown-header">Pagos com cheque, uma linha por cheque</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx" data-planilha="cheques"><i class="fas fa-file-excel text-success mr-2"></i>Excel de cheques (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv" data-planilha="cheques"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV de cheques</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('115.02') ?> href="<?= base_url('financial/payments/create') ?>" class="btn btn-primary">
                    <i class="fas fa-plus mr-1"></i> Novo pagamento
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela"
     <?= bloqueio_permissao('115.03', 'data-aviso-alterar') ?>
     <?= bloqueio_permissao('115.21', 'data-aviso-recalcular-rateio') ?>
     <?= bloqueio_permissao('115.07', 'data-aviso-contabilidade') ?>
     <?= bloqueio_permissao('115.16', 'data-aviso-aprovar') ?>
     <?= bloqueio_permissao('1022.02', 'data-aviso-reenviar') ?>
     <?php // Mais ações (linha e prévia): sem a permissão o item aparece e o clique mostra o aviso
     foreach (['baixa' => '120.08', 'tarefa' => '115.19', 'agrupamento' => '115.06', 'faturamento' => '102.19', 'duplicar' => '115.02', 'recibo' => '115.12', 'baixar' => '115.07', 'estornar-baixa' => '115.08', 'agrupar' => '136.01', 'cancelar-agrupamento' => '115.10', 'comissoes' => '072.01', 'aceite' => '115.09', 'perdido' => '102.11', 'anexos' => '115.17', 'exportar-cheques' => '115.20', 'atualizacao-monetaria' => '143.08'] as $acao => $codigo) echo bloqueio_permissao($codigo, 'data-aviso-' . $acao) . ' '; ?>
     data-pode-excluir="<?= $pode_excluir ? 1 : 0 ?>"
     data-abrir-alteracao="<?= !empty($abrir_alteracao) ? 1 : 0 ?>">
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros-pagamentos" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Fornecedor, documento ou código">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <option value="pendentes" selected>A pagar</option>
                            <option value="pagos">Pagos</option>
                            <option value="perdidos">Perdidos</option>
                            <option value="todos">Todos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_aprovado">Aprovação</label>
                        <select id="filtro_aprovado" class="form-control">
                            <option value="">Todos</option>
                            <option value="N">Aguardando aprovação</option>
                            <option value="S">Aprovados</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_agrupamento">Agrupamento</label>
                        <select id="filtro_agrupamento" class="form-control" title="Títulos agrupados/desmembrados em outro título">
                            <option value="gerado" selected>Sem os agrupados</option>
                            <option value="originadores">Só os agrupados</option>
                            <option value="todos">Todos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicial">Vencimento de</label>
                        <input type="date" id="filtro_data_inicial" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_final">Vencimento até</label>
                        <input type="date" id="filtro_data_final" class="form-control">
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do título, inclusive os que não aparecem na grade">
                                <i class="fas fa-sliders-h mr-1"></i> Filtro avançado <span class="badge badge-primary fa-qtd d-none"></span>
                            </button>
                            <button type="button" class="btn btn-outline-primary dropdown-toggle dropdown-toggle-split" data-toggle="dropdown" aria-expanded="false" title="Filtros salvos e prontos">
                                <span class="sr-only">Filtros salvos</span>
                            </button>
                            <div class="dropdown-menu dropdown-menu-right" id="menu_filtros_salvos"></div>
                        </div>
                        <button type="button" id="btnColunasGrid" class="btn btn-outline-secondary" title="Escolher as colunas da grade (vale só para você)">
                            <i class="fas fa-columns mr-1"></i> Colunas
                        </button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar todos os filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
                <div class="alert alert-warning mt-2 mb-0 d-none" id="aviso_listagem" role="status"></div>
                <div class="d-flex flex-wrap justify-content-end align-items-center mt-2" style="gap:.5rem">
                    <div class="btn-group btn-group-sm alternar-visao" role="group" aria-label="Forma de exibição">
                        <button type="button" class="btn btn-outline-secondary" data-visao="grade"><i class="fas fa-table mr-1"></i> Grade</button>
                        <button type="button" class="btn btn-outline-secondary" data-visao="cards"><i class="fas fa-th-large mr-1"></i> Cards</button>
                    </div>
                </div>
            </div>
            <section id="painel_alteracao" class="card d-none mx-3" aria-label="Alteração dinâmica dos títulos"></section>
            <div class="card-body pt-0">
                <div id="visao_grade">
                    <div id="datatable-list-pagamentos"></div>
                </div>
                <div id="visao_cards" class="d-none">
                    <div class="pagamentos-cards" id="lista_cards"></div>
                    <p class="text-muted text-center my-4 d-none" id="cards_vazio">Nenhum pagamento encontrado com esses filtros.</p>
                    <div class="text-center mt-3">
                        <button type="button" class="btn btn-outline-secondary d-none" id="cards_mais">Carregar mais</button>
                    </div>
                </div>
                <div class="barra-totais" id="totais_grade" aria-live="polite"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
