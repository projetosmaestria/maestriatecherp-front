<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    /* Cards de recebimento (exclusivo desta tela): o essencial para cobrar e receber */
    .recebimentos-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 12px; }
    .recebimento-card { border: 1px solid var(--tn-borda, #e3e8ee); border-left: 4px solid var(--tn-borda-forte, #cfd8e2); border-radius: var(--tn-raio, 12px); background: var(--tn-cartao, #fff); box-shadow: var(--tn-sombra); padding: 14px 16px; display: flex; flex-direction: column; gap: .55rem; }
    .recebimento-card.vencido { border-left-color: var(--tn-erro, #b42318); }
    .recebimento-card.vence-hoje { border-left-color: #d97706; }
    .recebimento-card.recebido { border-left-color: var(--tn-ok, #157f3d); opacity: .85; }
    .recebimento-card .rc-topo { display: flex; justify-content: space-between; align-items: flex-start; gap: .5rem; }
    .recebimento-card .rc-valores { display: flex; justify-content: space-between; align-items: flex-end; gap: .5rem; }
    .recebimento-card .rc-valor { font-size: 1.25rem; font-weight: 600; color: var(--tn-escuro, #1e1d3f); font-variant-numeric: tabular-nums; }
    .recebimento-card .rc-vencimento { font-size: 0.9375rem; font-weight: 500; font-variant-numeric: tabular-nums; }
    .recebimento-card .rc-acoes { display: flex; flex-wrap: wrap; gap: .4rem; margin-top: auto; }
    .recebimento-card .rc-acoes .btn { flex: 1 1 auto; }
    .alternar-visao .btn.active { background: var(--tn-principal, #1e1d3f); color: #fff; border-color: var(--tn-principal, #1e1d3f); }
    @media (max-width: 575.98px) {
        .recebimentos-cards { grid-template-columns: 1fr; }
    }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Contas a receber</h1>
                <p>Lançamentos e baixas de recebimentos</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-contas-a-receber', 'a tela de contas a receber') ?>
                <button type="button" class="btn btn-outline-success" <?= has_permission('102.08') ? 'id="btnBaixarSelecionados" disabled' : bloqueio_permissao('102.08') ?> title="Receber os títulos selecionados em dinheiro, Pix, cheque, cartão ou crédito do cliente (no caixa aberto ou na conta)">
                    <i class="fas fa-hand-holding-usd mr-1"></i> Baixar selecionados
                </button>
                <button type="button" class="btn btn-outline-primary" <?= $pode_alterar_lote ? 'id="btnAlterarSelecionados"' : bloqueio_permissao('153.01') ?> title="Alteração dinâmica: trocar tipo, plano, centro de custo, vendedor, projeto ou vencimento dos marcados ou de todos os filtrados">
                    <i class="fas fa-random mr-1"></i> Alterar
                </button>
                <div class="btn-group">
                    <button type="button" id="btnSituacoes" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false" disabled title="Cartório, protesto, caução e perdido dos títulos selecionados">
                        <i class="fas fa-gavel mr-1"></i> Situação
                    </button>
                    <div class="dropdown-menu dropdown-menu-right" id="menuSituacoes"></div>
                </div>
                <button type="button" class="btn btn-outline-secondary" <?= has_permission('102.28') ? 'id="btnTarefas" disabled' : bloqueio_permissao('102.28') ?> title="Criar uma tarefa para cada título selecionado, com responsável e prazo">
                    <i class="fas fa-tasks mr-1"></i> Tarefa
                </button>
                <div class="btn-group">
                    <button type="button" id="btnCobranca" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false" disabled title="Boleto (2ª via), envio por e-mail ou WhatsApp e duplicata dos títulos selecionados">
                        <i class="fas fa-barcode mr-1"></i> Cobrança
                    </button>
                    <div class="dropdown-menu dropdown-menu-right" id="menuCobranca"></div>
                </div>
                <button type="button" class="btn btn-outline-secondary" id="btnVerMarcados" disabled title="Conferir os títulos marcados em todas as páginas: quantidade, total, desmarcar, baixar ou gerar PDF">
                    <i class="fas fa-tasks mr-1"></i> Ver marcados
                </button>
                <button type="button" class="btn btn-outline-danger" <?= $pode_excluir ? 'id="btnAbrirRemover" disabled' : bloqueio_permissao('102.04') ?>>
                    <i class="fas fa-trash-alt mr-1"></i> Remover selecionados
                </button>
                <div class="btn-group">
                    <?php // O menu abre com a exportação (102.05) ou com o RGBsys (102.27); sem as duas, o botão mostra o aviso
                    $sem_relatorio = bloqueio_permissao('102.05'); ?>
                    <button <?= has_permission('102.27') ? '' : $sem_relatorio ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <?php foreach ([['xlsx', '', 'fa-file-excel text-success', 'Planilha Excel (XLSX)'], ['csv', '', 'fa-file-csv text-secondary', 'CSV'], ['pdf', '', 'fa-file-pdf text-danger', 'Relatório em PDF'],
                            ['xlsx', 'rateios', 'fa-file-excel text-success', 'Excel com rateios (XLSX)'], ['csv', 'rateios', 'fa-file-csv text-secondary', 'CSV com rateios']] as [$formato, $planilha, $icone, $texto]): ?>
                            <a class="dropdown-item<?= $sem_relatorio ? '' : ' btn-exportar' ?>" href="#" <?= $sem_relatorio ?> data-formato="<?= $formato ?>" data-planilha="<?= $planilha ?>"><i class="fas <?= $icone ?> mr-2"></i><?= $texto ?></a>
                        <?php endforeach ?>
                        <h6 class="dropdown-header">Só os títulos marcados</h6>
                        <a class="dropdown-item" href="#" <?= has_permission('102.27') ? 'id="btnRgbsys"' : bloqueio_permissao('102.27') ?>><i class="fas fa-file-alt text-secondary mr-2"></i>Layout RGBsys (TXT)</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('102.02') ?> href="<?= base_url('financial/receipts/create') ?>" class="btn btn-primary">
                    <i class="fas fa-plus mr-1"></i> Novo recebimento
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela"
     <?= bloqueio_permissao('102.03', 'data-aviso-alterar') ?>
     <?php // Mais ações (linha e prévia): sem a permissão o item aparece e o clique mostra o aviso
     foreach (['baixa' => '120.08', 'agrupamento' => '102.07', 'cobranca' => '102.06', 'faturamento' => '102.19', 'duplicar' => '102.02',
         'baixar' => '102.08', 'estornar-baixa' => '102.09', 'historico-cliente' => '001.01', 'promessas' => '001.30', 'tarefa' => '102.28', 'agrupar' => '135.01', 'cancelar-agrupamento' => '102.12', 'cancelar-desconto' => '102.10', 'estornar-cancelamento-desconto' => '102.10', 'cartorio' => '102.16', 'caucao' => '102.18', 'perdido' => '102.11', 'anexos' => '102.26', 'contabilidade' => '102.08', 'gerar-faturamento' => '019.16', 'simular-indice' => '102.29', 'ver-indice' => '102.30', 'atualizacao-monetaria' => '102.32'] as $acao => $codigo) echo bloqueio_permissao($codigo, 'data-aviso-' . $acao) . ' '; ?>
     <?= bloqueio_permissao('102.38', 'data-aviso-projuris-alterar') ?>
     <?= bloqueio_permissao('1027.07', 'data-aviso-link-pagamento') ?> <?= bloqueio_permissao('1027.06', 'data-aviso-cartao-link') ?>
     <?php // Boleto no banco (cobrança registrada pelo Maestria ERP): itens do "Mais ações" do título
     foreach (['registrar-banco' => '113.03', 'historico-banco' => '113.01', 'segunda-via-banco' => '113.01', 'prorrogar-banco' => '113.04', 'baixar-banco' => '102.34'] as $acao => $codigo) echo bloqueio_permissao($codigo, 'data-aviso-' . $acao) . ' '; ?>
     <?php // Cobrança (../utils/cobranca.js): boleto e duplicata com a 102.20 ou a 113.01 (tela de Cobranças); e-mail com a 033.20
     $documento_cobranca = has_permission('113.01') || has_permission('102.20');
     echo $documento_cobranca ? '' : bloqueio_permissao('102.20', 'data-aviso-cobranca-documento') . ' ';
     echo $documento_cobranca || has_permission('033.20') ? '' : bloqueio_permissao('102.20', 'data-aviso-cobranca-enviar') . ' ';
     echo bloqueio_permissao('033.20', 'data-aviso-email-boleto') . ' ' . bloqueio_permissao('142.02', 'data-aviso-comprovante'); ?>
     <?= bloqueio_permissao('102.05', 'data-aviso-relatorio') ?>
     <?= bloqueio_permissao('151.01', 'data-aviso-etiquetas') ?>
     data-recibo-baixado="<?= has_permission('142.02') ? '' : esc(aviso_permissao('142.02'), 'attr') ?>"
     data-recibo-aberto="<?= has_permission('102.15') ? '' : esc(aviso_permissao('102.15'), 'attr') ?>"
     data-pode-excluir="<?= $pode_excluir ? 1 : 0 ?>"
     data-abrir-alteracao="<?= !empty($abrir_alteracao) ? 1 : 0 ?>">
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-recebimentos" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-destaque">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <option value="pendentes" selected>A receber</option>
                            <option value="recebidos">Recebidos</option>
                            <option value="todos">Todos</option>
                        </select>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Cliente, CNPJ/CPF, documento, bloqueto ou valor (ex.: 1.250,00)">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="filtro_tipo_data">Período por</label>
                        <select id="filtro_tipo_data" class="form-control">
                            <option value="vencimento" selected>Vencimento</option>
                            <option value="lancamento">Lançamento</option>
                            <option value="recebimento">Recebimento</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicial">De</label>
                        <input type="date" id="filtro_data_inicial" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_final">Até</label>
                        <input type="date" id="filtro_data_final" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_agrupamento">Agrupamento</label>
                        <select id="filtro_agrupamento" class="form-control" title="Títulos agrupados/desmembrados em outro título">
                            <option value="gerado" selected>Sem os agrupados</option>
                            <option value="originadores">Só os agrupados</option>
                            <option value="todos">Todos</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do título, inclusive os que não aparecem na grade (cartório, caução, perdidos, vendedor, plano...)">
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
            </div>
        </div>
        <section id="painel_alteracao" class="card d-none" aria-label="Alteração dinâmica dos títulos"></section>
        <div class="card tn-card-grid">
            <div class="card-body">
                <div class="d-flex flex-wrap justify-content-end align-items-center mb-2" style="gap:.5rem">
                    <div class="btn-group btn-group-sm alternar-visao" role="group" aria-label="Forma de exibição">
                        <button type="button" class="btn btn-outline-secondary" data-visao="grade"><i class="fas fa-table mr-1"></i> Grade</button>
                        <button type="button" class="btn btn-outline-secondary" data-visao="cards"><i class="fas fa-th-large mr-1"></i> Cards</button>
                    </div>
                </div>
                <div id="visao_grade">
                    <div id="datatable-list-recebimentos"></div>
                </div>
                <div id="visao_cards" class="d-none">
                    <div class="recebimentos-cards" id="lista_cards"></div>
                    <p class="text-muted text-center my-4 d-none" id="cards_vazio">Nenhum título encontrado com esses filtros.</p>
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
