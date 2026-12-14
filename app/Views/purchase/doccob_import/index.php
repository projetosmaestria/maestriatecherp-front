<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    /* Itens exclusivos desta tela: contagens da prévia, documentos com os conhecimentos e impressão do resultado */
    .dc-contagens { display: grid; grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)); gap: .4rem; margin: 0 0 .75rem; }
    .dc-contagens div { border: 1px solid var(--tn-borda-suave, #e3e8ee); border-radius: 8px; padding: .35rem .55rem; }
    .dc-contagens small { display: block; color: var(--tn-texto-2, #5b6b7c); font-size: .72rem; }
    .dc-contagens strong { font-variant-numeric: tabular-nums; }
    .dc-documento { border: 1px solid var(--tn-borda-suave, #e3e8ee); border-radius: 8px; margin-bottom: .75rem; }
    .dc-documento-cabecalho { display: flex; flex-wrap: wrap; gap: .5rem 1.25rem; align-items: flex-end; padding: .6rem .75rem; background: var(--tn-fundo-2, #f6f8fa); border-radius: 8px 8px 0 0; }
    .dc-documento-cabecalho small { display: block; color: var(--tn-texto-2, #5b6b7c); font-size: .72rem; }
    .dc-documento-cabecalho strong { font-variant-numeric: tabular-nums; }
    .dc-documento-cabecalho input[type=date] { max-width: 160px; }
    .dc-tabela { max-height: 420px; overflow: auto; }
    .dc-campo-busca { display: flex; gap: .35rem; }
    .dc-campo-busca input[readonly] { background: #fff; cursor: pointer; }
    .dc-cte-pendente td:first-child { box-shadow: inset 3px 0 0 #dc3545; }
    @media print {
        .main-sidebar, .main-header, .main-footer, .tela-acoes, #dc_card_dados, #dc_card_previa, .dc-sem-impressao { display: none !important; }
        .content-wrapper { margin-left: 0 !important; }
        .dc-tabela { max-height: none; overflow: visible; }
    }
</style>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Importação do arquivo DOCCOB</h1>
                <p>Lança a cobrança dos fretes enviada pela transportadora como contas a pagar, com os conhecimentos cobrados</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-importacao-do-arquivo-doccob', 'a importação do arquivo DOCCOB') ?>
            </div>
        </header>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <section class="card" id="dc_card_dados" aria-labelledby="dc_titulo_dados">
            <div class="card-body">
                <h2 class="h6 mb-3" id="dc_titulo_dados">1. Arquivo e dados do pagamento</h2>
                <form id="dc_form" onsubmit="return false" novalidate>
                    <div class="form-row">
                        <div class="form-group col-lg-6">
                            <label for="dc_arquivo">Arquivo DOCCOB (.txt)</label>
                            <div class="custom-file">
                                <input type="file" class="custom-file-input" id="dc_arquivo" accept=".txt,.TXT,text/plain">
                                <label class="custom-file-label" for="dc_arquivo" data-browse="Escolher">Escolha o arquivo da transportadora</label>
                            </div>
                            <small class="ajuda">Layout PROCEDA 3.0A, até 5 MB. Nada é gravado ao escolher: primeiro aparece a prévia.</small>
                        </div>
                        <div class="form-group col-lg-2 col-md-4">
                            <label for="dc_empresa">Empresa <span class="text-danger">*</span></label>
                            <select id="dc_empresa" class="form-control"><option value="">Carregando…</option></select>
                        </div>
                        <div class="form-group col-lg-4 col-md-8">
                            <label for="dc_fornecedor_texto">Transportadora <span class="text-danger">*</span></label>
                            <div class="dc-campo-busca">
                                <input type="hidden" id="dc_fornecedor">
                                <input type="text" id="dc_fornecedor_texto" class="form-control" readonly placeholder="Sugerida pelo CNPJ do arquivo">
                                <button type="button" class="btn btn-outline-secondary" id="dc_buscar_fornecedor" aria-label="Buscar transportadora"><i class="fas fa-search"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-row">
                        <div class="form-group col-lg-3 col-md-6">
                            <label for="dc_plano">Plano financeiro <span class="text-danger">*</span></label>
                            <select id="dc_plano" class="form-control"><option value="">Carregando…</option></select>
                        </div>
                        <div class="form-group col-lg-3 col-md-6">
                            <label for="dc_centro">Centro de custo</label>
                            <select id="dc_centro" class="form-control"><option value="">Carregando…</option></select>
                        </div>
                        <div class="form-group col-lg-2 col-md-4">
                            <label for="dc_tipo_pagamento">Tipo de pagamento <span class="text-danger">*</span></label>
                            <select id="dc_tipo_pagamento" class="form-control"><option value="">Carregando…</option></select>
                        </div>
                        <div class="form-group col-lg-2 col-md-4">
                            <label for="dc_data_lancamento">Data de lançamento <span class="text-danger">*</span></label>
                            <input type="date" id="dc_data_lancamento" class="form-control">
                        </div>
                        <div class="form-group col-lg-2 col-md-4">
                            <label for="dc_competencia">Competência <span class="text-danger">*</span></label>
                            <input type="text" id="dc_competencia" class="form-control" placeholder="MM/AAAA" maxlength="7" inputmode="numeric">
                        </div>
                    </div>
                </form>
            </div>
        </section>

        <section class="card" id="dc_card_previa" aria-labelledby="dc_titulo_previa">
            <div class="card-body">
                <div class="d-flex flex-wrap justify-content-between align-items-start mb-2" style="gap:.5rem">
                    <div>
                        <h2 class="h6 mb-0" id="dc_titulo_previa">2. Documentos de cobrança do arquivo</h2>
                        <div class="grid-subtitulo" id="dc_arquivo_info">Escolha o arquivo para ver a prévia.</div>
                    </div>
                    <button type="button" class="btn btn-primary" id="dc_importar" disabled><i class="fas fa-check mr-1"></i>Lançar</button>
                </div>
                <div id="dc_previa"></div>
            </div>
        </section>

        <section class="card d-none" id="dc_card_resultado" aria-labelledby="dc_titulo_resultado">
            <div class="card-body">
                <div class="d-flex flex-wrap justify-content-between align-items-start mb-2" style="gap:.5rem">
                    <div>
                        <h2 class="h6 mb-0" id="dc_titulo_resultado">Resultado da importação</h2>
                        <div class="grid-subtitulo" id="dc_resultado_info"></div>
                    </div>
                    <div class="dc-sem-impressao">
                        <button type="button" class="btn btn-outline-secondary" id="dc_imprimir"><i class="fas fa-print mr-1"></i>Imprimir</button>
                        <button type="button" class="btn btn-primary" id="dc_novo"><i class="fas fa-file-upload mr-1"></i>Importar outro arquivo</button>
                    </div>
                </div>
                <div id="dc_resultado"></div>
            </div>
        </section>
    </div>
</div>

<?= $this->endSection() ?>
