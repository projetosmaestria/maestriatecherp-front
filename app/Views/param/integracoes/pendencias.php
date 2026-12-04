<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * Parâmetros e Configurações > Pendências de integração: fila pendencias_integracao (a mesma do painel Integrações Maestria ERP do
 * desktop). Lista as de qualquer integração; pela web, enviar de novo (433.108) e excluir (433.112) só as do ProJuris.
 */
?>
<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Pendências de integração</h1>
                <p>O que ainda não foi enviado às integrações (ou deu erro) e o motivo de cada um.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-pendencias-de-integracao', 'as pendências de integração') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <input type="hidden" id="api_inicial" value="<?= esc($api_inicial ?? '') ?>">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-pendencias" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_busca">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_busca" class="form-control" autocomplete="off" placeholder="Código do título, documento, cliente ou mensagem">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_api">Integração</label>
                        <select id="filtro_api" class="form-control"><option value="">Todas</option></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <option value="">Todas</option>
                            <option value="erro">Com erro</option>
                            <option value="aguardando" data-rotulo="Aguardando">Aguardando envio</option>
                        </select>
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="filtro_empresa">Empresa</label>
                        <input type="text" id="filtro_empresa" class="form-control" inputmode="numeric" maxlength="5" autocomplete="off" placeholder="Todas">
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo da pendência e do título, inclusive os que não aparecem na grid">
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
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar todos os filtros"><i class="fas fa-eraser mr-1"></i> Limpar</button>
                    </div>
                </form>
                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
            </div>
        </div>
        <div class="card tn-card-grid">
            <div class="card-body">
                <div class="d-flex flex-wrap mb-2" style="gap:.5rem">
                    <button type="button" class="btn btn-outline-primary" id="btnReprocessar" <?= $bloqueio_reprocessar ?: 'disabled' ?>><i class="fas fa-paper-plane mr-1"></i> Enviar de novo</button>
                    <button type="button" class="btn btn-outline-danger" id="btnExcluir" <?= $bloqueio_excluir ?: 'disabled' ?>><i class="fas fa-trash-alt mr-1"></i> Excluir</button>
                    <?php $nomesWeb = $integracoes_web ?? ['ProJuris']; $ultimo = array_pop($nomesWeb); $listaWeb = $nomesWeb ? implode(', ', $nomesWeb) . ' e ' . $ultimo : $ultimo; ?>
                    <small class="text-muted align-self-center">Pelo Maestria ERP, só as pendências <?= count($integracoes_web ?? ['ProJuris']) > 1 ? 'das integrações' : 'do' ?> <?= esc($listaWeb) ?> são enviadas e excluídas (uma integração por vez); as das outras integrações continuam no SAX desktop (Integrações Maestria ERP).</small>
                </div>
                <div id="grid_pendencias"></div>
            </div>
        </div>
    </div>
</div>
<?= $this->endSection() ?>
