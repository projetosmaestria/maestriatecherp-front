<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Etiquetas de faturamento: 112.01 Etiquetas - Faturamentos ou 033.11 Gerenciador > Etiquetas
$avisoEtiquetas = has_permission('112.01') || has_permission('033.11') ? '' : bloqueio_permissao('033.11');
// Etiquetas dos Correios e da Precode: só aparecem com a integração ligada na empresa
$empresasCorreios = \App\Controllers\Param\Integracoes::empresasCom('correios');
$empresasPrecode = \App\Controllers\Param\Integracoes::empresasCom('precode');
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Gerenciador de faturamentos</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-gerenciador-de-faturamentos', 'o gerenciador de faturamentos') ?>
                <button type="button" class="btn btn-outline-danger" <?= $pode_excluir ? 'data-toggle="modal" data-target="#modalDelete" id="btnAbrirRemover" disabled' : bloqueio_permissao('033.09') ?>>
                    <i class="fas fa-trash-alt mr-1"></i> Excluir selecionados
                </button>
                <!-- Transmissão de NF-e/NFS-e em lote das notas marcadas (471.02 + 033.20) -->
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary" id="btnTransmitirLote" <?= bloqueio_permissao(['471.02', '033.20']) ?> title="Transmitir as notas marcadas na grid, uma a uma">
                        <i class="fas fa-paper-plane mr-1"></i> Transmitir
                    </button>
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle dropdown-toggle-split" data-toggle="dropdown" aria-haspopup="true" aria-expanded="false" aria-label="Outras transmissões"></button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <!-- Transmissão de GNRe em lote do desktop: notas marcadas ou, sem marcar, as filtradas -->
                        <a class="dropdown-item" href="#" id="btnGnreLote" <?= bloqueio_permissao('710.01') ?>><i class="fas fa-file-invoice text-secondary mr-2"></i>Guias GNRE das notas filtradas</a>
                    </div>
                </div>
                <button type="button" class="btn btn-outline-secondary" id="btnSituacaoSefaz" <?= bloqueio_permissao('033.20') ?> title="Ver se a SEFAZ está recebendo a NF-e e a NFC-e">
                    <i class="fas fa-satellite-dish mr-1"></i> Situação da SEFAZ
                </button>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary" id="btnEtiquetas" <?= $avisoEtiquetas ?> title="Imprimir etiquetas das notas selecionadas (Parâmetros &gt; Configurações de etiquetas)">
                        <i class="fas fa-tags mr-1"></i> Etiquetas
                    </button>
                    <?php if ($empresasCorreios || $empresasPrecode): ?>
                        <button type="button" class="btn btn-outline-secondary dropdown-toggle dropdown-toggle-split" data-toggle="dropdown" aria-haspopup="true" aria-expanded="false" aria-label="Outras etiquetas"></button>
                        <div class="dropdown-menu dropdown-menu-right">
                            <?php if ($empresasCorreios): ?>
                                <a class="dropdown-item" href="#" id="btnCorreiosLote" <?= bloqueio_permissao('433.20') ?>><i class="fas fa-mail-bulk text-secondary mr-2"></i>Etiquetas dos Correios das notas marcadas</a>
                            <?php endif ?>
                            <?php if ($empresasPrecode): ?>
                                <a class="dropdown-item" href="#" id="btnPrecodeLote" <?= bloqueio_permissao('433.01') ?>><i class="fas fa-shipping-fast text-secondary mr-2"></i>Etiquetas da Precode das notas marcadas</a>
                            <?php endif ?>
                        </div>
                    <?php endif ?>
                </div>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('033.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                        <div class="dropdown-divider"></div>
                        <h6 class="dropdown-header">Itens das notas filtradas</h6>
                        <a class="dropdown-item" href="#" id="btnExportarFiscais"><i class="fas fa-file-invoice text-secondary mr-2"></i>Informações fiscais dos produtos</a>
                        <div class="dropdown-divider"></div>
                        <a class="dropdown-item" href="<?= base_url('general/billing_report') ?>"><i class="fas fa-file-invoice-dollar text-secondary mr-2"></i>Relatório gerenciador de faturamento</a>
                        <div class="dropdown-divider"></div>
                        <a class="dropdown-item" href="#" id="btnImpostosXml"><i class="fas fa-file-import text-secondary mr-2"></i>Atualizar impostos via XML</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('031.01') ?> href="<?= base_url('financial/billings/exit_note') ?>" class="btn btn-primary">
                    <i class="fas fa-plus mr-1"></i> Nova nota de saída
                </a>
                <a <?= bloqueio_permissao('032.01') ?> href="<?= base_url('financial/billings/entry_note') ?>" class="btn btn-primary">
                    <i class="fas fa-plus mr-1"></i> Nova nota de entrada
                </a>
            </div>
        </div>
    </div>
</div>

<?php
// Ações do menu "Mais ações" (linha e prévia): sem a permissão o item aparece e o clique mostra o aviso
$avisosAcoes = [
    'correios' => '433.20', 'precode' => '433.01', 'transmitir' => '033.20', 'cancelar' => '033.03', 'xml' => '033.20', 'xml-cancelamento' => '033.20', 'email' => '033.20', 'pagar' => '115.01',
    'vendedor-alterar' => '033.06', 'vendedor-excluir' => '033.13', 'chave' => '033.07',
    'imprimir' => '033.02', 'declaracao' => '033.18', 'remessa' => '033.02', 'envio' => '033.02', 'email-faturamento' => '033.20',
    'tributos' => '033.19', 'tributos-espelho' => '033.35', 'gnre-gerar' => '033.34', 'gnre-alterar' => '033.40', 'gnre-transmitir' => '033.37', 'gnre-consultar' => '033.39', 'gnre-imprimir' => '033.38', 'gnre-divergencias' => '710.02', 'impostos-xml' => '033.44', 'exportar-fiscais' => '033.05', 'transmitir-lote' => ['471.02', '033.20'],
];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigos) => bloqueio_permissao($codigos, 'data-aviso-' . $acao), array_keys($avisosAcoes), $avisosAcoes)));
if ($avisoEtiquetas !== '') $atributosAvisos .= ' ' . bloqueio_permissao('033.11', 'data-aviso-etiquetas');
?>
<div class="content tela" data-correios-empresas="<?= implode(',', $empresasCorreios) ?>" data-precode-empresas="<?= implode(',', $empresasPrecode) ?>" <?= $atributosAvisos ?>>
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros-faturamentos" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Número da nota, fornecedor ou cliente">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_ent_sai">Tipo</label>
                        <select id="filtro_ent_sai" class="form-control">
                            <option value="">Entradas e saídas</option>
                            <option value="E">Entradas</option>
                            <option value="S">Saídas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_serie">Série</label>
                        <select id="filtro_serie" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao_nfe">Situação da NF-e</label>
                        <select id="filtro_situacao_nfe" class="form-control">
                            <option value="">Todas</option>
                            <?php foreach ($situacoes as $codigo => $nome): ?>
                                <option value="<?= $codigo ?>"><?= esc($nome) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicial">Data de</label>
                        <input type="date" id="filtro_data_inicial" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_final">Data até</label>
                        <input type="date" id="filtro_data_final" class="form-control">
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo da nota, inclusive os que não aparecem na grid">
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
                <div id="datatable-list-faturamentos"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->include('includes/modals/transmitir') ?>

<?= $this->section('delete_content') ?>
<div class="row col-sm-12">
    <p class="mb-2">Excluir definitivamente o(s) faturamento(s) selecionado(s)?</p>
    <p class="text-muted small mb-0">Saem junto os itens (o estoque é devolvido), as fotos e as contas a pagar ou a receber em aberto geradas pela nota. Nota com NF-e transmitida, título pago ou outro movimento não é excluída: se alguma selecionada estiver nessa situação, nenhuma é excluída.</p>
</div>
<?= $this->endSection() ?>
<?= $this->include('includes/modals/delete') ?>

<?= $this->endSection() ?>
