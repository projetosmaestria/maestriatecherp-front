<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    /* Itens exclusivos desta tela: contagens da prévia, notas de cada conhecimento e impressão do resultado */
    .ce-contagens { display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: .4rem; margin: 0 0 .75rem; }
    .ce-contagens div { border: 1px solid var(--tn-borda-suave, #e3e8ee); border-radius: 8px; padding: .35rem .55rem; }
    .ce-contagens small { display: block; color: var(--tn-texto-2, #5b6b7c); font-size: .72rem; }
    .ce-contagens strong { font-variant-numeric: tabular-nums; }
    .ce-tabela { max-height: 460px; overflow: auto; }
    .ce-notas { display: flex; flex-wrap: wrap; gap: .25rem; }
    .ce-campo-busca { display: flex; gap: .35rem; }
    .ce-campo-busca input[readonly] { background: #fff; cursor: pointer; }
    @media print {
        .main-sidebar, .main-header, .main-footer, .tela-acoes, #ce_card_dados, #ce_card_previa, .ce-sem-impressao { display: none !important; }
        .content-wrapper { margin-left: 0 !important; }
        .ce-tabela { max-height: none; overflow: visible; }
    }
</style>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Importação do arquivo CONEMB</h1>
                <p>Lança os conhecimentos de frete enviados pela transportadora como notas de entrada, com as contas a pagar e as notas transportadas</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-importacao-do-arquivo-conemb', 'a importação do arquivo CONEMB') ?>
            </div>
        </header>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <section class="card" id="ce_card_dados" aria-labelledby="ce_titulo_dados">
            <div class="card-body">
                <h2 class="h6 mb-3" id="ce_titulo_dados">1. Arquivo e dados do faturamento</h2>
                <form id="ce_form" onsubmit="return false" novalidate>
                    <div class="form-row">
                        <div class="form-group col-lg-6">
                            <label for="ce_arquivo">Arquivo CONEMB (.txt)</label>
                            <div class="custom-file">
                                <input type="file" class="custom-file-input" id="ce_arquivo" accept=".txt,.TXT,text/plain">
                                <label class="custom-file-label" for="ce_arquivo" data-browse="Escolher">Escolha o arquivo da transportadora</label>
                            </div>
                            <small class="ajuda">Layout PROCEDA 3.1, até 5 MB. Nada é gravado ao escolher: primeiro aparece a prévia.</small>
                        </div>
                        <div class="form-group col-lg-3 col-md-6">
                            <label for="ce_empresa">Empresa <span class="text-danger">*</span></label>
                            <select id="ce_empresa" class="form-control"><option value="">Carregando…</option></select>
                        </div>
                        <div class="form-group col-lg-3 col-md-6">
                            <label for="ce_transacao">Transação <span class="text-danger">*</span></label>
                            <select id="ce_transacao" class="form-control" disabled><option value="">Escolha a empresa</option></select>
                            <small class="ajuda" id="ce_transacao_ajuda"></small>
                        </div>
                    </div>
                    <div class="form-row">
                        <div class="form-group col-lg-2 col-md-4">
                            <label for="ce_serie">Série <span class="text-danger">*</span></label>
                            <select id="ce_serie" class="form-control" disabled><option value="">Escolha a transação</option></select>
                        </div>
                        <div class="form-group col-lg-4 col-md-8">
                            <label for="ce_fornecedor_texto">Fornecedor (emitente) <span class="text-danger">*</span></label>
                            <div class="ce-campo-busca">
                                <input type="hidden" id="ce_fornecedor">
                                <input type="text" id="ce_fornecedor_texto" class="form-control" readonly placeholder="Sugerido pelo CNPJ do arquivo">
                                <button type="button" class="btn btn-outline-secondary" id="ce_buscar_fornecedor" aria-label="Buscar fornecedor"><i class="fas fa-search"></i></button>
                            </div>
                        </div>
                        <div class="form-group col-lg-3 col-md-6">
                            <label for="ce_remetente_texto">Embarcador (remetente)</label>
                            <div class="ce-campo-busca">
                                <input type="hidden" id="ce_remetente">
                                <input type="text" id="ce_remetente_texto" class="form-control" readonly placeholder="Sugerido pelo CNPJ do arquivo">
                                <button type="button" class="btn btn-outline-secondary" id="ce_buscar_remetente" aria-label="Buscar embarcador"><i class="fas fa-search"></i></button>
                            </div>
                        </div>
                        <div class="form-group col-lg-3 col-md-6">
                            <label for="ce_vendedor_texto">Comprador <span class="text-danger">*</span></label>
                            <div class="ce-campo-busca">
                                <input type="hidden" id="ce_vendedor">
                                <input type="text" id="ce_vendedor_texto" class="form-control" readonly placeholder="Escolha o comprador">
                                <button type="button" class="btn btn-outline-secondary" id="ce_buscar_vendedor" aria-label="Buscar comprador"><i class="fas fa-search"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-row" id="ce_financeiro">
                        <div class="form-group col-lg-3 col-md-6">
                            <label for="ce_plano">Plano de contas <span class="text-danger ce-obrigatorio-fin">*</span></label>
                            <select id="ce_plano" class="form-control"><option value="">Carregando…</option></select>
                        </div>
                        <div class="form-group col-lg-3 col-md-6">
                            <label for="ce_centro">Centro de custo</label>
                            <select id="ce_centro" class="form-control"><option value="">Carregando…</option></select>
                        </div>
                        <div class="form-group col-lg-3 col-md-6">
                            <label for="ce_forma">Forma de pagamento <span class="text-danger ce-obrigatorio-fin">*</span></label>
                            <select id="ce_forma" class="form-control"><option value="">Carregando…</option></select>
                        </div>
                        <div class="form-group col-lg-3 col-md-6">
                            <label for="ce_tipo_pagamento">Tipo de pagamento <span class="text-danger ce-obrigatorio-fin">*</span></label>
                            <select id="ce_tipo_pagamento" class="form-control"><option value="">Carregando…</option></select>
                        </div>
                    </div>
                </form>
            </div>
        </section>

        <section class="card" id="ce_card_previa" aria-labelledby="ce_titulo_previa">
            <div class="card-body">
                <div class="d-flex flex-wrap justify-content-between align-items-start mb-2" style="gap:.5rem">
                    <div>
                        <h2 class="h6 mb-0" id="ce_titulo_previa">2. Conhecimentos do arquivo</h2>
                        <div class="grid-subtitulo" id="ce_arquivo_info">Escolha o arquivo para ver a prévia.</div>
                    </div>
                    <button type="button" class="btn btn-primary" id="ce_importar" disabled><i class="fas fa-check mr-1"></i>Importar</button>
                </div>
                <div id="ce_previa"></div>
            </div>
        </section>

        <section class="card d-none" id="ce_card_resultado" aria-labelledby="ce_titulo_resultado">
            <div class="card-body">
                <div class="d-flex flex-wrap justify-content-between align-items-start mb-2" style="gap:.5rem">
                    <div>
                        <h2 class="h6 mb-0" id="ce_titulo_resultado">Resultado da importação</h2>
                        <div class="grid-subtitulo" id="ce_resultado_info"></div>
                    </div>
                    <div class="ce-sem-impressao">
                        <button type="button" class="btn btn-outline-secondary" id="ce_imprimir"><i class="fas fa-print mr-1"></i>Imprimir</button>
                        <button type="button" class="btn btn-primary" id="ce_novo"><i class="fas fa-file-upload mr-1"></i>Importar outro arquivo</button>
                    </div>
                </div>
                <div id="ce_resultado"></div>
            </div>
        </section>
    </div>
</div>

<?= $this->endSection() ?>
