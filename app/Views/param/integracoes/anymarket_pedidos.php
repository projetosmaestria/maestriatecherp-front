<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * Integrações > AnyMarket > Pedidos importados: pedidos lidos da AnyMarket (de todos os marketplaces), a situação de cada
 * um no Maestria ERP e as pendências. Consultar 1014.01 (ou 315.01); sincronizar e reprocessar 433.51; descartar pendência 433.52.
 * A API confere de novo.
 */
?>
<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Pedidos da AnyMarket</h1>
                <p>Pedidos dos marketplaces lidos da AnyMarket, o pedido ou orçamento gerado no Maestria ERP e as pendências para resolver.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-integracao-anymarket', 'a integração com a AnyMarket') ?>
                <a href="<?= base_url('param/integracoes/anymarket') ?>" class="btn btn-outline-secondary" id="btn_configuracao"><i class="fas fa-cog mr-1"></i> Configuração</a>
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
                <button type="button" class="btn btn-primary" id="btnSincronizar" <?= $bloqueio_sincronizar ?>><i class="fas fa-sync-alt mr-1"></i> Sincronizar pedidos</button>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('433.51', 'data-aviso-reprocessar') ?> <?= bloqueio_permissao('433.52', 'data-aviso-descartar') ?>>
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-pedidos" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_busca">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_busca" class="form-control" autocomplete="off" placeholder="Número do pedido, código na AnyMarket, cliente, CPF/CNPJ, pendência ou código no Maestria ERP">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control">
                            <option value="">Todas</option>
                            <option value="IMPORTADO">Importados</option>
                            <option value="COM_ERRO,AGUARDANDO">Com erro ou aguardando</option>
                            <option value="CANCELADO">Cancelados</option>
                            <option value="DESCARTADO">Descartados</option>
                        </select>
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="filtro_pendencia">Pendência</label>
                        <select id="filtro_pendencia" class="form-control" data-segmentos>
                            <option value="">Todos</option>
                            <option value="1" data-rotulo="Com">Com pendência</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_marketplace">Marketplace</label>
                        <select id="filtro_marketplace" class="form-control"><option value="">Todos</option></select>
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="filtro_full">Full</label>
                        <select id="filtro_full" class="form-control" data-segmentos>
                            <option value="">Todos</option>
                            <option value="S" data-rotulo="Só Full">Só os do Full</option>
                            <option value="N" data-rotulo="Sem Full">Sem os do Full</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_empresa">Empresa</label>
                        <select id="filtro_empresa" class="form-control"><option value="">Todas</option></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicial">De</label>
                        <input type="date" id="filtro_data_inicial" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_final">Até</label>
                        <input type="date" id="filtro_data_final" class="form-control">
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do pedido, inclusive os que não aparecem na grid">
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
        <div class="card tn-card-grid" id="lista_pedidos_am">
            <div class="card-body">
                <div class="d-flex flex-wrap mb-2" style="gap:.5rem">
                    <button type="button" class="btn btn-outline-primary" id="btnReprocessar" <?= $bloqueio_sincronizar ?: 'disabled' ?>><i class="fas fa-redo mr-1"></i> Reprocessar</button>
                    <button type="button" class="btn btn-outline-danger" id="btnDescartar" <?= $bloqueio_descartar ?: 'disabled' ?>><i class="fas fa-ban mr-1"></i> Descartar pendência</button>
                    <small class="text-muted align-self-center">Reprocessar lê o pedido de novo na AnyMarket (depois de corrigir o cadastro); no pedido do Full ainda não faturado, fatura (o mesmo que "Faturar agora"). Descartar tira o aviso; pedido com erro descartado não entra no Maestria ERP.</small>
                </div>
                <div id="grid_pedidos"></div>
            </div>
        </div>
    </div>
</div>
<?= $this->endSection() ?>
