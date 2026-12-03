<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Ações da tela: sem a permissão o botão/item continua visível e o clique mostra o aviso com o caminho de liberação
$avisosAcoes = [
    'importar' => '120.02', 'alterar' => '120.03', 'excluir' => '120.04', 'relatorios' => '120.05', 'conciliar' => '120.06', 'desconciliar' => '120.07',
    'detalhes' => '120.08', 'origem' => '120.09', 'data' => '120.10', 'documento' => '120.13', 'regras' => '122.03', 'transferencia' => '125.01',
    'receber' => '001.01', 'pagar' => '115.01', 'recebimentos' => '102.01',
    // aba Saldos: informar e buscar saldo (120.02), excluir saldo informado à mão (120.04), recalcular saldos da conta (131.01)
    'informar_saldo' => '120.02', 'excluir_saldo' => '120.04', 'recalcular' => '131.01',
];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigo) => bloqueio_permissao($codigo, 'data-aviso-' . $acao), array_keys($avisosAcoes), $avisosAcoes)));
?>
<style>
    /* Exclusivo desta tela: barra de saldos, célula da sugestão e cartões do extrato no celular */
    .conc-abas .nav-link { font-weight: 500; }
    .conc-saldos { display: flex; flex-wrap: wrap; gap: 8px 22px; align-items: baseline; font-size: 0.8125rem; color: var(--tn-texto-2, #5b6b7c); }
    .conc-saldos strong { color: var(--tn-escuro, #2b3a4a); font-variant-numeric: tabular-nums; font-size: 0.9375rem; }
    .conc-saldos .conc-diferenca.ruim strong { color: var(--tn-erro, #b42318); }
    .conc-saldos .conc-diferenca.boa strong { color: var(--tn-ok, #157f3d); }
    .conc-saldo-lanc { display: flex; flex-wrap: wrap; gap: 2px 18px; margin-top: 4px; }
    .conc-saldo-lanc strong { color: var(--tn-escuro, #2b3a4a); font-variant-numeric: tabular-nums; }
    .conc-saldo-lanc strong.text-danger { color: var(--tn-erro, #b42318) !important; }
    .conc-of { font-size: 0.7812rem; color: var(--tn-texto-2, #5b6b7c); }
    .conc-sug { display: flex; gap: .45rem; align-items: flex-start; }
    .conc-sug .conc-ic { width: 18px; text-align: center; margin-top: 2px; }
    .conc-sug.S .conc-ic { color: var(--tn-ok, #157f3d); }
    .conc-sug.V .conc-ic { color: #b45309; }
    .conc-sug.N .conc-ic, .conc-sug.I .conc-ic { color: var(--tn-texto-2, #8a97a6); }
    .conc-sug.C .conc-ic { color: var(--tn-principal, #375265); }
    .conc-valor.C { color: var(--tn-ok, #157f3d); }
    .conc-valor.D { color: var(--tn-erro, #b42318); }
    .conc-selecao { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .conc-cards { display: none; }
    .conc-card { border: 1px solid var(--tn-borda, #e3e8ee); border-left: 4px solid var(--tn-borda-forte, #cfd8e2); border-radius: var(--tn-raio, 12px); padding: 12px 14px; margin-bottom: 10px; background: var(--tn-cartao, #fff); }
    .conc-card.sugerida { border-left-color: var(--tn-ok, #157f3d); }
    .conc-card.revisar { border-left-color: #d97706; }
    .conc-card.conciliada { opacity: .85; border-left-color: var(--tn-principal, #375265); }
    .conc-card .cc-topo { display: flex; justify-content: space-between; gap: .5rem; align-items: flex-start; }
    .conc-card .cc-valor { font-size: 1.125rem; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .conc-card .cc-acoes { display: flex; gap: 6px; margin-top: 10px; }
    .conc-card .cc-acoes .btn-confirmar { flex: 1 1 auto; min-height: 44px; font-weight: 600; }
    /* aba Saldos: resumo, causas da prévia do dia e cartões do celular */
    .sld-resumo { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: .6rem; }
    .sld-causa { border: 1px solid var(--tn-borda, #e3e8ee); border-radius: 10px; padding: .5rem .65rem; margin-bottom: .5rem; }
    .sld-itens { list-style: none; padding: 0; margin: .4rem 0; font-size: .85rem; }
    .sld-itens li { padding: .25rem 0; border-top: 1px dashed #e5e9f0; }
    .sld-cards { display: none; }
    .sld-grade .badge { white-space: normal; text-align: left; }
    .sld-card { cursor: pointer; }
    /* Situação do extrato (6 opções com contagem): abaixo de 1200 px ocupa a linha inteira e os botões quebram, sem passar da tela */
    @media (max-width: 1199.98px) {
        #filtros-conciliacao .conc-situacao-extrato { flex: 1 1 100%; grid-column: 1 / -1; min-width: 0; max-width: 100%; }
        #filtros-conciliacao .conc-situacao-extrato > .tn-segmentos { width: 100%; max-width: 100%; height: auto; min-height: var(--tn-altura, 40px); flex-wrap: wrap; }
        #filtros-conciliacao .conc-situacao-extrato > .tn-segmentos > .tn-segmento { flex: 1 1 auto; min-height: 32px; white-space: nowrap; }
    }
    @media (max-width: 991.98px) { .sld-resumo { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    @media (max-width: 767.98px) {
        .sld-grade { display: none; }
        .sld-cards { display: block; }
        #filtros-conciliacao .tn-segmentos { flex-wrap: wrap; }
        #filtros-conciliacao .tn-segmento { flex: 1 1 30%; white-space: nowrap; }
        .conc-extrato-grade { display: none; }
        .conc-cards { display: block; }
        .conc-selecao .btn { flex: 1 1 auto; }
    }
</style>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Conciliação bancária</h1>
                <p>Extrato do banco (arquivo OFX e Open Finance), lançamentos da conta e saldos dia a dia</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-conciliacao-bancaria', 'a conciliação bancária') ?>
                <button type="button" class="btn btn-outline-secondary" id="btnRegras" title="Regras de texto do extrato (textos padrão): tarifas, rendimentos...">
                    <i class="fas fa-magic mr-1"></i> Regras de texto
                </button>
                <div class="btn-group tn-exportar">
                    <button <?= bloqueio_permissao('120.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Aba atual, com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <button type="button" class="btn btn-outline-primary" <?= has_permission('120.02') ? 'id="btnSincronizar"' : bloqueio_permissao('120.02') ?> title="Trazer o extrato que a sincronização automática do Open Finance já buscou no banco (às 04:00, 10:00 e 14:00). Não consulta o banco na hora.">
                    <i class="fas fa-sync-alt mr-1"></i> Sincronizar
                </button>
                <button type="button" class="btn btn-primary" <?= has_permission('120.02') ? 'id="btnImportarOfx"' : bloqueio_permissao('120.02') ?>>
                    <i class="fas fa-file-upload mr-1"></i> Importar OFX
                </button>
                <input type="file" id="arquivo_ofx" accept=".ofx,.OFX,application/x-ofx" class="d-none">
            </div>
        </header>
    </div>
</div>

<?php // Filtros da tela guardados no navegador por empresa e usuário (continuar de onde parou em outra aba ou outro dia) ?>
<div class="content tela" <?= $atributosAvisos ?> data-chave-filtros="<?= esc(empresa_cnpj() . ':' . (int) ((session()->get('user_data') ?? [])['id'] ?? 0), 'attr') ?>">
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <ul class="nav nav-tabs conc-abas mb-3" role="tablist">
                    <li class="nav-item"><a class="nav-link active" href="#" data-aba="lancamentos" role="tab" aria-selected="true"><i class="fas fa-list mr-1"></i> Lançamentos da conta</a></li>
                    <li class="nav-item"><a class="nav-link" href="#" data-aba="extrato" role="tab" aria-selected="false"><i class="fas fa-file-invoice-dollar mr-1"></i> Extrato do banco</a></li>
                    <li class="nav-item"><a class="nav-link" href="#" data-aba="saldos" role="tab" aria-selected="false"><i class="fas fa-balance-scale mr-1"></i> Saldos</a></li>
                </ul>
                <form id="filtros-conciliacao" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_conta">Conta</label>
                        <select id="filtro_conta" class="form-control"></select>
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="filtro_data_inicial">De</label>
                        <input type="date" id="filtro_data_inicial" class="form-control">
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="filtro_data_final">Até</label>
                        <input type="date" id="filtro_data_final" class="form-control">
                    </div>
                    <div class="form-group filtro-largo nao-saldos">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Histórico, documento, CPF/CNPJ ou valor (ex.: 1.250,00)">
                        </div>
                    </div>
                    <div class="form-group so-extrato conc-situacao-extrato d-none">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <option value="pendentes" selected>Pendentes</option>
                            <option value="sugeridas">Sugeridas</option>
                            <option value="revisar">Revisar</option>
                            <option value="sem_par">Sem par</option>
                            <option value="conciliadas">Conciliadas</option>
                            <option value="ignoradas">Ignoradas</option>
                        </select>
                    </div>
                    <div class="form-group so-lancamentos">
                        <label for="filtro_situacao_lanc">Situação</label>
                        <select id="filtro_situacao_lanc" class="form-control" data-segmentos>
                            <option value="pendentes" selected>Não conciliados</option>
                            <option value="conciliados">Conciliados</option>
                            <option value="todos">Todos</option>
                        </select>
                    </div>
                    <div class="form-group filtro-curto so-lancamentos">
                        <label for="filtro_tipo">Entrada/saída</label>
                        <select id="filtro_tipo" class="form-control">
                            <option value="">Todas</option>
                            <option value="C">Entradas</option>
                            <option value="D">Saídas</option>
                        </select>
                    </div>
                    <div class="form-group so-saldos d-none">
                        <label for="filtro_so_diferenca">Mostrar</label>
                        <select id="filtro_so_diferenca" class="form-control" data-segmentos>
                            <option value="" selected>Todos os dias</option>
                            <option value="1">Com diferença</option>
                        </select>
                    </div>
                    <div class="form-group so-saldos d-none">
                        <label for="filtro_comparar">Comparar com</label>
                        <select id="filtro_comparar" class="form-control" data-segmentos>
                            <option value="conciliado" selected>Conciliado</option>
                            <option value="lancado">Lançado</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <?php foreach (['extrato' => 'linha do extrato (CPF/CNPJ do Pix, origem, como foi conciliada, motivo de ignorar...)', 'lancamentos' => 'lançamento (plano, centro de custo, título, cliente/fornecedor...)'] as $aba => $dica): ?>
                        <div class="btn-group so-<?= $aba ?><?= $aba === 'extrato' ? ' d-none' : '' ?>">
                            <button type="button" id="btnFiltroAvancado_<?= $aba ?>" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado_<?= $aba ?>"
                                title="Combine condições com qualquer campo da <?= esc($dica, 'attr') ?>">
                                <i class="fas fa-sliders-h mr-1"></i> Filtro avançado <span class="badge badge-primary fa-qtd d-none"></span>
                            </button>
                            <button type="button" class="btn btn-outline-primary dropdown-toggle dropdown-toggle-split" data-toggle="dropdown" aria-expanded="false" title="Filtros salvos e prontos">
                                <span class="sr-only">Filtros salvos</span>
                            </button>
                            <div class="dropdown-menu dropdown-menu-right" id="menu_filtros_salvos_<?= $aba ?>"></div>
                        </div>
                        <?php endforeach; ?>
                        <button type="button" id="btnColunasGrid" class="btn btn-outline-secondary" title="Escolher as colunas da grade (vale só para você)">
                            <i class="fas fa-columns mr-1"></i> Colunas
                        </button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar os filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
                <div class="so-extrato d-none">
                    <div id="painel_filtro_avancado_extrato" class="filtro-avancado"></div>
                    <div id="etiquetas_filtro_avancado_extrato" class="fa-etiquetas d-none"></div>
                </div>
                <div class="so-lancamentos">
                    <div id="painel_filtro_avancado_lancamentos" class="filtro-avancado"></div>
                    <div id="etiquetas_filtro_avancado_lancamentos" class="fa-etiquetas d-none"></div>
                </div>
                <div class="alert alert-warning mt-2 mb-0 d-none" id="aviso_listagem" role="status"></div>
                <div class="border-top mt-3 pt-2">
                    <div class="conc-saldos nao-saldos" id="barra_saldos" aria-live="polite"></div>
                    <div class="conc-of mt-1" id="barra_open_finance"></div>
                </div>
            </div>
        </div>

        <div class="card tn-card-grid">
            <div class="card-body">
                <div class="conc-selecao mb-2 so-extrato d-none">
                    <span class="text-muted small" id="qtd_selecionadas">Marque as linhas na primeira coluna</span>
                    <button type="button" class="btn btn-success btn-sm" id="btnConfirmarSelecionadas" disabled><i class="fas fa-check mr-1"></i> Confirmar sugestões</button>
                    <button type="button" class="btn btn-outline-primary btn-sm" id="btnNovoSelecionadas" disabled title="Um título novo para cada linha marcada (ex.: tarifas), criado, baixado e conciliado de uma vez"><i class="fas fa-plus mr-1"></i> Criar títulos</button>
                    <button type="button" class="btn btn-outline-secondary btn-sm" id="btnIgnorarSelecionadas" disabled><i class="fas fa-eye-slash mr-1"></i> Ignorar</button>
                    <button type="button" class="btn btn-outline-danger btn-sm" id="btnDesfazerSelecionadas" disabled><i class="fas fa-undo mr-1"></i> Desfazer</button>
                    <button type="button" class="btn btn-link btn-sm ml-auto" id="btnRecalcular" title="Procurar de novo os pares das linhas pendentes do período filtrado"><i class="fas fa-redo mr-1"></i> Atualizar sugestões</button>
                    <button type="button" class="btn btn-link btn-sm" id="btnReprocessar" title="Identificar de novo as linhas pendentes já importadas (de qualquer data): reconhece as que já foram conciliadas e refaz as sugestões, sem buscar no banco"><i class="fas fa-sync mr-1"></i> Reprocessar extrato</button>
                </div>
                <div class="conc-selecao mb-2 so-lancamentos">
                    <span class="text-muted small" id="qtd_selecionados_lanc">Marque os lançamentos na primeira coluna</span>
                    <label for="data_conciliacao" class="small mb-0 ml-2">Conciliar em</label>
                    <input type="date" id="data_conciliacao" class="form-control form-control-sm" style="width:auto" <?= has_permission('120.10') ? '' : 'readonly title="Sem a permissão 120.10 a conciliação é sempre na data de hoje"' ?>>
                    <button type="button" class="btn btn-success btn-sm" id="btnConciliarLanc" disabled><i class="fas fa-check mr-1"></i> Conciliar</button>
                    <button type="button" class="btn btn-outline-danger btn-sm" id="btnDesconciliarLanc" disabled><i class="fas fa-undo mr-1"></i> Desconciliar</button>
                </div>
                <div id="area_extrato" class="d-none">
                    <div class="conc-extrato-grade" id="grade_extrato"></div>
                    <div class="conc-cards" id="cards_extrato"></div>
                </div>
                <div id="area_lancamentos">
                    <div id="grade_lancamentos"></div>
                </div>
                <div class="conc-selecao mb-2 so-saldos d-none">
                    <span class="text-muted small" id="qtd_selecionados_saldos">Clique no dia para ver as causas da diferença</span>
                    <button type="button" class="btn btn-outline-primary btn-sm ml-auto" <?= has_permission('120.02') ? 'id="btnInformarSaldo"' : bloqueio_permissao('120.02') ?> title="Informar o saldo do banco de um dia (extrato, internet banking)">
                        <i class="fas fa-edit mr-1"></i> Informar saldo do banco
                    </button>
                    <button type="button" class="btn btn-outline-primary btn-sm" <?= has_permission('120.02') ? 'id="btnBuscarSaldo"' : bloqueio_permissao('120.02') ?> title="Saldo que a sincronização automática do Open Finance trouxe do banco (não consulta o banco na hora)">
                        <i class="fas fa-cloud-download-alt mr-1"></i> Saldo do Open Finance
                    </button>
                </div>
                <div id="area_saldos" class="d-none" aria-busy="false">
                    <div class="sld-resumo mb-3" id="saldos_resumo" aria-live="polite"></div>
                    <div class="alert alert-warning d-none" id="saldos_aviso_gravado" role="status"></div>
                    <div class="sld-grade" id="grade_saldos"></div>
                    <div class="sld-cards" id="cards_saldos"></div>
                    <div class="secoes-recolhiveis mt-3">
                        <div class="card mb-0">
                            <div class="card-header p-0">
                                <button class="btn btn-link btn-block text-left collapsed" type="button" data-toggle="collapse" data-target="#secao_saldos_informados" aria-expanded="false" aria-controls="secao_saldos_informados">
                                    <i class="fas fa-university mr-1"></i> Saldos informados no período <span class="badge badge-light border" id="saldos_informados_qtd">0</span>
                                </button>
                            </div>
                            <div id="secao_saldos_informados" class="collapse">
                                <div class="card-body">
                                    <p class="small text-muted">Pontos de partida do saldo do banco: arquivo OFX (contábil e disponível), Open Finance (disponível, lido depois de cada sincronização) e saldos informados à mão. Só o informado à mão pode ser excluído.</p>
                                    <div id="saldos_informados"></div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<?php if (has_permission('065.01')): ?>
<template id="modelo_historico">
    <div class="secoes-recolhiveis"><?= $this->include('includes/historico_alteracoes') ?></div>
</template>
<?php endif; ?>

<?= $this->endSection() ?>
