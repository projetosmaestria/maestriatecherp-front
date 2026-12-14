<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    /* Itens exclusivos desta tela: contagens da prévia, tabelas com rolagem e o aviso de "gerar de novo" */
    .nf-contagens { display: grid; grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)); gap: .4rem; margin: 0 0 .75rem; }
    .nf-contagens div { border: 1px solid var(--tn-borda-suave, #e3e8ee); border-radius: 8px; padding: .35rem .55rem; }
    .nf-contagens small { display: block; color: var(--tn-texto-2, #5b6b7c); font-size: .72rem; }
    .nf-contagens strong { font-variant-numeric: tabular-nums; }
    .nf-tabela { max-height: 440px; overflow: auto; }
    .nf-campo-busca { display: flex; gap: .35rem; }
    .nf-campo-busca input[readonly] { background: #fff; cursor: pointer; }
    .nf-nota-aviso td:first-child { box-shadow: inset 3px 0 0 #ffc107; }
    .nf-nome-arquivo { font-family: var(--font-mono, monospace); }
    .nf-destino { min-width: 220px; }
    .nf-tabela .badge { white-space: normal; text-align: left; }
    .nf-acoes .btn { padding: .2rem .45rem; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Geração do arquivo NOTFIS</h1>
                <p>Monta o arquivo com as notas fiscais que a transportadora vai levar, no layout PROCEDA 3.1 ou 5.0</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-geracao-do-arquivo-notfis', 'a geração do arquivo NOTFIS') ?>
            </div>
        </header>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <section class="card" id="nf_card_form" aria-labelledby="nf_titulo_form">
            <div class="card-body">
                <h2 class="h6 mb-3" id="nf_titulo_form">1. Notas do arquivo</h2>
                <div class="alert alert-info py-2 small d-none" id="nf_regerando" role="status"></div>
                <form id="nf_form" onsubmit="return false" novalidate>
                    <div class="form-row">
                        <div class="form-group col-lg-3 col-md-6">
                            <label for="nf_empresa">Empresa <span class="text-danger">*</span></label>
                            <select id="nf_empresa" class="form-control"><option value="">Carregando…</option></select>
                        </div>
                        <div class="form-group col-lg-4 col-md-6">
                            <span class="d-block mb-2 font-weight-bold" id="nf_origem_titulo">Notas</span>
                            <div role="radiogroup" aria-labelledby="nf_origem_titulo">
                                <div class="custom-control custom-radio custom-control-inline">
                                    <input type="radio" class="custom-control-input" name="nf_origem" id="nf_origem_periodo" value="periodo" checked>
                                    <label class="custom-control-label" for="nf_origem_periodo">Da transportadora no período</label>
                                </div>
                                <div class="custom-control custom-radio custom-control-inline">
                                    <input type="radio" class="custom-control-input" name="nf_origem" id="nf_origem_expedicao" value="expedicao">
                                    <label class="custom-control-label" for="nf_origem_expedicao">De uma expedição</label>
                                </div>
                            </div>
                        </div>
                        <div class="form-group col-lg-2 col-md-6">
                            <label for="nf_versao">Layout <span class="text-danger">*</span></label>
                            <select id="nf_versao" class="form-control"><option value="31">PROCEDA 3.1</option><option value="50">PROCEDA 5.0</option></select>
                        </div>
                        <div class="form-group col-lg-3 col-md-6">
                            <label for="nf_sequencia">Sequencial do arquivo <span class="text-danger">*</span></label>
                            <input type="number" id="nf_sequencia" class="form-control" min="1" max="999" step="1" inputmode="numeric">
                            <small class="ajuda">Próximo número sugerido; vai no nome do arquivo.</small>
                        </div>
                    </div>
                    <div class="form-row" id="nf_grupo_periodo">
                        <div class="form-group col-lg-5 col-md-12">
                            <label for="nf_transportadora_texto">Transportadora <span class="text-danger">*</span></label>
                            <div class="nf-campo-busca">
                                <input type="hidden" id="nf_transportadora">
                                <input type="text" id="nf_transportadora_texto" class="form-control" readonly placeholder="Escolha a transportadora">
                                <button type="button" class="btn btn-outline-secondary" id="nf_buscar_transportadora" aria-label="Buscar transportadora"><i class="fas fa-search"></i></button>
                            </div>
                        </div>
                        <div class="form-group col-lg-2 col-md-4">
                            <label for="nf_data_inicial">Saída de <span class="text-danger">*</span></label>
                            <input type="date" id="nf_data_inicial" class="form-control">
                        </div>
                        <div class="form-group col-lg-2 col-md-4">
                            <label for="nf_data_final">até <span class="text-danger">*</span></label>
                            <input type="date" id="nf_data_final" class="form-control">
                        </div>
                    </div>
                    <div class="form-row d-none" id="nf_grupo_expedicao">
                        <div class="form-group col-lg-7 col-md-12">
                            <label for="nf_expedicao">Expedição <span class="text-danger">*</span></label>
                            <select id="nf_expedicao" class="form-control"><option value="">Escolha a empresa</option></select>
                            <small class="ajuda">As 30 expedições mais recentes com notas da empresa. A transportadora e as datas vêm da expedição.</small>
                        </div>
                        <div class="form-group col-lg-2 col-md-4">
                            <label for="nf_expedicao_codigo">Buscar pelo código</label>
                            <input type="number" id="nf_expedicao_codigo" class="form-control" min="1" inputmode="numeric" placeholder="Código">
                        </div>
                    </div>
                </form>
            </div>
        </section>

        <section class="card" id="nf_card_previa" aria-labelledby="nf_titulo_previa">
            <div class="card-body">
                <div class="d-flex flex-wrap justify-content-between align-items-start mb-2" style="gap:.5rem">
                    <div>
                        <h2 class="h6 mb-0" id="nf_titulo_previa">2. Prévia do arquivo</h2>
                        <div class="grid-subtitulo" id="nf_previa_info">Escolha a empresa, a transportadora e o período (ou a expedição) para ver as notas.</div>
                    </div>
                    <button type="button" class="btn btn-primary" id="nf_gerar" disabled><i class="fas fa-file-download mr-1"></i>Gerar e baixar</button>
                </div>
                <div id="nf_previa" aria-live="polite"></div>
            </div>
        </section>

        <section class="card" id="nf_card_historico" aria-labelledby="nf_titulo_historico">
            <div class="card-body">
                <h2 class="h6 mb-3" id="nf_titulo_historico">Arquivos gerados</h2>
                <div class="alert alert-warning py-2 small d-none" id="nf_sem_historico" role="status">
                    O histórico do NOTFIS ainda não existe neste banco (script <code>script_cad_notfis.sql</code>): os arquivos são gerados e baixados,
                    mas não ficam guardados. Peça ao suporte para rodar o script.
                </div>
                <form id="nf_filtros" class="form-row" onsubmit="return false">
                    <div class="form-group col-lg-4 col-md-6">
                        <label for="nf_f_texto">Buscar</label>
                        <input type="search" id="nf_f_texto" class="form-control" placeholder="Arquivo, transportadora, código ou sequencial" maxlength="60">
                    </div>
                    <div class="form-group col-lg-3 col-md-6">
                        <label for="nf_f_empresa">Empresa</label>
                        <select id="nf_f_empresa" class="form-control"><option value="">Todas</option></select>
                    </div>
                    <div class="form-group col-lg-2 col-md-4">
                        <label for="nf_f_data_inicial">Gerado de</label>
                        <input type="date" id="nf_f_data_inicial" class="form-control">
                    </div>
                    <div class="form-group col-lg-2 col-md-4">
                        <label for="nf_f_data_final">até</label>
                        <input type="date" id="nf_f_data_final" class="form-control">
                    </div>
                    <div class="form-group col-lg-1 col-md-4 d-flex align-items-end">
                        <button type="submit" class="btn btn-outline-secondary btn-block" id="nf_f_buscar" aria-label="Buscar arquivos gerados"><i class="fas fa-search"></i></button>
                    </div>
                </form>
                <div id="nf_historico"></div>
                <div class="d-flex justify-content-between align-items-center mt-2" id="nf_paginacao"></div>
            </div>
        </section>
    </div>
</div>

<?= $this->endSection() ?>
