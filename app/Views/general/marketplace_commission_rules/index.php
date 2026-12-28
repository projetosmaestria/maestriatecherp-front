<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
/*
 * Vendas > Regras Comissão Marketplace (TFrmConsultaRegraComissaoMarketplace do desktop): lista com busca, filtros,
 * colunas, prévia e exportação. O cadastro fica em form.php (nova, alterar e ver).
 */
?>

<style>
    .prioridade-rcm { display: inline-flex; align-items: center; justify-content: center; width: 1.6rem; height: 1.6rem; border-radius: 50%; font-weight: 600; font-size: .8rem; }
    .prioridade-rcm.p1 { background: #fde8e8; color: #b42318; }
    .prioridade-rcm.p2 { background: #fff4e0; color: #9a5b00; }
    .prioridade-rcm.p3 { background: #e8f1fb; color: #1d5fa8; }
    .prioridade-rcm.p4 { background: #eef0f3; color: #6b7280; }
    .selo-situacao { display: inline-block; padding: .05rem .45rem; border-radius: 1rem; font-size: .72rem; font-weight: 600; }
    .selo-situacao.vigente { background: #e6f4ea; color: #1e7b34; }
    .selo-situacao.futura { background: #e8f1fb; color: #1d5fa8; }
    .selo-situacao.vencida { background: #fff4e0; color: #9a5b00; }
    .selo-situacao.inativa { background: #eef0f3; color: #6b7280; }
    #datatable-rcm tbody tr.regra-fora td { opacity: .55; }
    .aplic-especifica { color: #1d5fa8; font-weight: 600; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Regras de Comissão Marketplace</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-regras-de-comissao-marketplace', 'as regras de comissão marketplace') ?>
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
                <a <?= bloqueio_permissao('695.02') ?> href="<?= base_url('general/marketplace_commission_rules/create') ?>" class="btn btn-primary"><i class="fas fa-plus mr-1"></i> Nova regra</a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('695.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('695.02', 'data-aviso-copiar') ?> <?= bloqueio_permissao('695.04', 'data-aviso-excluir') ?>>
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Código ou descrição">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo_regra">Tipo</label>
                        <select id="filtro_tipo_regra" class="custom-select filtro-recarrega">
                            <option value="">Todos</option><option value="PRODUTO">Produto</option><option value="FRETE">Frete</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="custom-select filtro-recarrega">
                            <option value="">Todas</option><option value="vigente">Vigentes hoje</option><option value="futura">Ainda não vigentes</option>
                            <option value="vencida">Vencidas</option><option value="inativa">Inativas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_aplic_produto">Aplicação em produtos</label>
                        <select id="filtro_aplic_produto" class="custom-select filtro-recarrega">
                            <option value="">Todas</option><option value="E">Específica</option><option value="C">Condicional</option><option value="G">Geral</option><option value="N">Não aplicável</option>
                        </select>
                    </div>
                    <div class="tela-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com campos da regra, da validade, da aplicação e dos itens">
                                <i class="fas fa-sliders-h mr-1"></i> Filtro avançado <span class="badge badge-primary fa-qtd d-none"></span>
                            </button>
                            <button type="button" class="btn btn-outline-primary dropdown-toggle dropdown-toggle-split" data-toggle="dropdown" aria-expanded="false" title="Filtros salvos e prontos">
                                <span class="sr-only">Filtros salvos</span>
                            </button>
                            <div class="dropdown-menu dropdown-menu-right" id="menu_filtros_salvos"></div>
                        </div>
                        <button type="button" id="btnColunasGrid" class="btn btn-outline-secondary" title="Escolher as colunas da grid (vale só para você)"><i class="fas fa-columns mr-1"></i> Colunas</button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar os filtros"><i class="fas fa-eraser mr-1"></i> Limpar</button>
                    </div>
                </form>
                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
                <p class="ajuda mb-0 mt-1">A regra diz o % de comissão que o marketplace cobra sobre os produtos ou o frete dos pedidos, na validade informada. No cálculo vale primeiro a regra
                    específica por produto (prioridade 1), depois a condicional (2) e por último a geral (3); a regra com produtos "não aplicável" fica fora do cálculo.</p>
            </div>
            <div class="card-body pt-0">
                <div id="grid-lista"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
