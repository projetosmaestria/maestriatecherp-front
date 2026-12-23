<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    /* Grupos da prévia (exclusivo desta tela): contagem e valor de cada situação, clicáveis */
    .conc-grupos { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: .5rem; margin-top: .75rem; }
    .conc-grupo { display: flex; flex-direction: column; align-items: flex-start; gap: .1rem; padding: .55rem .75rem; border: 1px solid var(--tn-borda, #e3e8ee); border-left: 4px solid var(--cor); border-radius: var(--tn-raio-campo, 10px); background: var(--tn-cartao, #fff); text-align: left; color: var(--tn-texto, #1f2a37); font-family: inherit; min-width: 0; }
    .conc-grupo:hover { background: var(--tn-fundo, #f4f6f8); }
    .conc-grupo.ativo { background: var(--tn-claro, #e3f5f4); box-shadow: 0 0 0 2px var(--tn-medio, #06afa8); }
    .conc-grupo-titulo { font-size: 0.75rem; font-weight: 500; color: var(--tn-texto-2, #5b6b7c); }
    .conc-grupo-qtd { font-size: 1.25rem; font-weight: 600; color: var(--tn-escuro, #1e1d3f); line-height: 1.1; font-variant-numeric: tabular-nums; }
    .conc-grupo-valor { font-size: 0.75rem; color: var(--tn-texto-3, #8796a5); font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
    .conc-selo { display: inline-block; font-size: .75rem; font-weight: 600; padding: .15rem .5rem; border-radius: 1rem; color: #fff; white-space: nowrap; }
    #origem_arquivo:not(.d-none) { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; overflow-wrap: anywhere; }
    .conc-comparacao th { width: 34%; font-weight: 600; color: var(--tn-texto-2, #5b6b7c); font-size: 0.7812rem; }
    .conc-comparacao td { font-size: 0.8125rem; overflow-wrap: anywhere; }
    .conc-difere { color: var(--tn-erro, #b42318); font-weight: 600; }
    @media (max-width: 991.98px) { .conc-grupos { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
    @media (max-width: 575.98px) { .conc-grupos { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>Conciliação de cartões</h1>
                <small class="text-muted">Pagamentos informados pela Conciliadora ou pela planilha da Iugu e o lançamento de cartão do Maestria ERP de cada um. Marque os prontos e concilie.</small>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-conciliacao-de-cartoes', 'a conciliação de cartões') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false" id="btnExportar" disabled>
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <button type="button" id="btnImportar" class="btn btn-outline-secondary" disabled title="Importar a planilha de movimento da Iugu">
                    <i class="fas fa-file-import mr-1"></i> Importar planilha
                </button>
                <button type="button" id="btnConciliacoes" class="btn btn-outline-secondary" title="Conciliações já gravadas (estorno)">
                    <i class="fas fa-history mr-1"></i> Conciliações feitas
                </button>
                <button type="button" id="btnAtualizar" class="btn btn-outline-primary" title="Consultar a Conciliadora de novo">
                    <i class="fas fa-sync-alt mr-1"></i> Consultar de novo
                </button>
                <button type="button" id="btnConciliar" class="btn btn-primary" disabled>
                    <i class="fas fa-check-double mr-1"></i> Conciliar selecionados
                </button>
                <button type="button" id="btnLancarAjustes" class="btn btn-primary d-none" disabled title="Lançar os ajustes da adquirente marcados como despesa na conta de cartão">
                    <i class="fas fa-file-invoice-dollar mr-1"></i> Lançar despesa
                </button>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao(['433.88', '158.03'], 'data-aviso-estornar') ?> <?= bloqueio_permissao('433.87', 'data-aviso-lancar') ?>
    <?= bloqueio_permissao('102.01', 'data-aviso-receber') ?> <?= bloqueio_permissao('159.01', 'data-aviso-cartoes') ?> <?= bloqueio_permissao('115.01', 'data-aviso-pagar') ?>>
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros-conciliacao" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="NSU, código, autorização, documento, cartão ou conta">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_empresa">Empresa</label>
                        <select id="filtro_empresa" class="form-control"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicial">Pagamento de</label>
                        <input type="date" id="filtro_data_inicial" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_final">até</label>
                        <input type="date" id="filtro_data_final" class="form-control">
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group">
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>

                <div class="alert alert-light border d-none mt-3 mb-0 py-2" id="origem_arquivo" role="status"></div>

                <div class="conc-grupos" id="grupos" role="group" aria-label="Situação">
                    <button type="button" class="conc-grupo" data-grupo="prontos" style="--cor:#16a34a">
                        <span class="conc-grupo-titulo">Prontos para conciliar</span>
                        <span class="conc-grupo-qtd">–</span><span class="conc-grupo-valor">&nbsp;</span>
                    </button>
                    <button type="button" class="conc-grupo" data-grupo="atencao" style="--cor:#d97706">
                        <span class="conc-grupo-titulo">Atenção</span>
                        <span class="conc-grupo-qtd">–</span><span class="conc-grupo-valor">&nbsp;</span>
                    </button>
                    <button type="button" class="conc-grupo" data-grupo="nao_localizados" style="--cor:#dc2626">
                        <span class="conc-grupo-titulo">Não localizados</span>
                        <span class="conc-grupo-qtd">–</span><span class="conc-grupo-valor">&nbsp;</span>
                    </button>
                    <button type="button" class="conc-grupo" data-grupo="ajustes" style="--cor:#7c3aed" title="Ajustes e cobranças da adquirente, sem venda (ex.: taxas e encargos por maquininha)">
                        <span class="conc-grupo-titulo">Ajustes da adquirente</span>
                        <span class="conc-grupo-qtd">–</span><span class="conc-grupo-valor">&nbsp;</span>
                    </button>
                    <button type="button" class="conc-grupo" data-grupo="baixados" style="--cor:#6b7280">
                        <span class="conc-grupo-titulo">Já baixados</span>
                        <span class="conc-grupo-qtd">–</span><span class="conc-grupo-valor">&nbsp;</span>
                    </button>
                    <button type="button" class="conc-grupo" data-grupo="" style="--cor:#1e1d3f">
                        <span class="conc-grupo-titulo">Todos</span>
                        <span class="conc-grupo-qtd">–</span><span class="conc-grupo-valor">&nbsp;</span>
                    </button>
                </div>

                <div class="alert alert-warning small py-2 mt-3 mb-0 d-none" id="aviso_previa" role="status"></div>
            </div>
            <div class="card-body pt-0">
                <div id="grid-conciliacao"></div>
            </div>
        </div>
    </div>
</div>

<!-- Histórico na prévia do pagamento e nos lotes (permissão 065.01 do Log de usuário) -->
<?= $this->include('includes/modelo_historico') ?>

<?= $this->endSection() ?>
