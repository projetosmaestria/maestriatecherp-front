<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
/*
 * Consulta CTE (TFRM_ConsultaCTE do desktop): filtros, lista dos CT-e emitidos e a prévia com as abas do desktop.
 * As operações em lote (471) agem nos CT-e marcados.
 * Montado por index.js; transmitir, consultar na SEFAZ, DACTE, cancelar e carta de correção pelo SysNF (empresa habilitada); e-mail e recuperação do XML para qualquer CT-e autorizado.
 */
?>

<style>
    .selo-cte { display: inline-block; padding: .1rem .5rem; border-radius: 1rem; font-size: .75rem; font-weight: 600; white-space: nowrap; background: #eef0f2; color: #5f6b76; }
    .selo-cte.A { background: #e6f4ea; color: #1e7b34; }
    .selo-cte.C, .selo-cte.D { background: #fdecea; color: #a93226; }
    .selo-cte.R { background: #fff4e0; color: #9a5b00; }
    .selo-cte.T, .selo-cte.P { background: #e8f1fb; color: #1d5fa8; }
    .situacoes-cte { display: flex; flex-wrap: wrap; gap: .25rem .9rem; padding-top: .35rem; }
    .chave-acesso { font-variant-numeric: tabular-nums; word-break: break-all; }
    #datatable-cte tbody tr { cursor: pointer; }
    .lote-cte .progress { height: .5rem; }
    #modal-acao-registro.lote-cte .grid-padrao td { white-space: normal; overflow-wrap: anywhere; vertical-align: top; }
    #modal-acao-registro.lote-cte .grid-padrao td:first-child { width: 38%; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Consulta CT-e</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-consulta-de-ct-e', 'a consulta de CT-e') ?>
                <div class="btn-group">
                    <button type="button" id="btnLote" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-layer-group mr-1"></i> Em lote<span id="qtd_lote"></span>
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os CT-e marcados na lista</h6>
                        <a class="dropdown-item btn-lote" href="#" data-operacao="transmitir"><i class="fas fa-paper-plane mr-2"></i>Transmitir</a>
                        <a class="dropdown-item btn-lote" href="#" data-operacao="consultar"><i class="fas fa-sync-alt mr-2"></i>Consultar na SEFAZ</a>
                        <a class="dropdown-item btn-lote" href="#" data-operacao="recuperar_xml"><i class="fas fa-file-download mr-2"></i>Recuperar XML</a>
                        <div class="dropdown-divider"></div>
                        <a class="dropdown-item btn-lote" href="#" data-operacao="divergencias"><i class="fas fa-file-pdf text-danger mr-2"></i>Relação de divergências</a>
                    </div>
                </div>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Lista em PDF</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('1065.01') ?> href="<?= base_url('general/cte_consultation/lote_notas') ?>" class="btn btn-outline-secondary"><i class="fas fa-file-invoice mr-1"></i> Gerar das notas</a>
                <a <?= bloqueio_permissao('1065.01') ?> href="<?= base_url('general/cte_consultation/create') ?>" class="btn btn-primary"><i class="fas fa-plus mr-1"></i> Novo CT-e</a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao(['033.04', '033.09'], 'data-aviso-excluir') ?> <?= bloqueio_permissao('033.20', 'data-aviso-transmitir') ?> <?= bloqueio_permissao('033.02', 'data-aviso-dacte') ?> <?= bloqueio_permissao('033.03', 'data-aviso-cancelar') ?> <?= bloqueio_permissao('1065.01', 'data-aviso-incluir') ?> <?= bloqueio_permissao('1065.02', 'data-aviso-alterar') ?>
    <?= bloqueio_permissao(['471.01', '033.20'], 'data-aviso-lote') ?> <?= bloqueio_permissao(['471.01', '471.02', '033.20'], 'data-aviso-lote-transmitir') ?> <?= bloqueio_permissao(['471.01', '471.03'], 'data-aviso-lote-divergencias') ?>>
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Número, tomador, remetente, destinatário, cidade, transação ou chave">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_empresa">Empresa</label>
                        <select id="filtro_empresa" class="custom-select filtro-recarrega"><option value="">Todas</option></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_de">Saída de</label>
                        <input type="date" id="filtro_de" class="form-control filtro-recarrega">
                    </div>
                    <div class="form-group">
                        <label for="filtro_ate">até</label>
                        <input type="date" id="filtro_ate" class="form-control filtro-recarrega">
                    </div>
                    <div class="form-group">
                        <label for="filtro_transacao">Transação</label>
                        <select id="filtro_transacao" class="custom-select filtro-recarrega"><option value="">Todas</option></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_serie">Série</label>
                        <select id="filtro_serie" class="custom-select filtro-recarrega"><option value="">Todas</option></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_cancelamento">Cancelamento</label>
                        <select id="filtro_cancelamento" class="custom-select filtro-recarrega"></select>
                    </div>
                    <div class="form-group filtro-largo">
                        <label>Situação na SEFAZ</label>
                        <div class="situacoes-cte" id="filtro_situacoes"></div>
                    </div>
                    <div class="tela-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar aos filtros iniciais"><i class="fas fa-eraser mr-1"></i> Limpar</button>
                    </div>
                </form>
                <p class="ajuda mb-0 mt-1">Os CT-e emitidos pelo Maestria ERP. Pendentes e transmitidos aguardando retorno sempre aparecem. Clique num CT-e para ver os dados, baixar o XML e,
                    se ainda não foi transmitido ou foi rejeitado, excluir. Se a empresa emite CT-e pelo SysNF (Empresas &gt; Parâmetros da empresa), dá para transmitir, consultar na SEFAZ,
                    abrir o DACTE, enviar carta de correção e cancelar (só modal rodoviário). O CT-e autorizado pode ser enviado por e-mail ao tomador.
                    Marque vários CT-e e use "Em lote" para transmitir, consultar ou recuperar o XML de todos.</p>
            </div>
            <div class="card-body pt-0">
                <div id="grid-lista"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
