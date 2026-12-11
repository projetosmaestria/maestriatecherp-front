<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php $nome = $etapa === 'recontagem' ? 'Recontagem' : 'Contagem'; ?>

<style>
    /* Contagem: campo de leitura e quantidade grandes, para leitor de código de barras e celular */
    .contagem-leitura .form-control { font-size: 1.15rem; height: 48px; }
    .contagem-produto { border: 1px solid var(--tn-borda); border-radius: var(--tn-raio-campo); padding: .75rem; background: var(--tn-cartao); }
    .contagem-produto .quantidade { font-size: 1.4rem; height: 52px; text-align: right; }
    .contagem-recentes li { border-bottom: 1px solid var(--tn-borda); padding: .4rem 0; }
    /* Somar/Substituir: no celular ocupa a linha inteira, sem quebrar a palavra */
    .contagem-modo { flex: 1 1 220px; max-width: 320px; }
    .contagem-modo .tn-segmento { white-space: nowrap; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1><?= $nome ?> <small class="text-muted">balanço nº <?= esc($id) ?></small></h1>
                <p id="contagem_subtitulo">Carregando…</p>
            </div>
            <div class="tela-acoes">
                <a href="<?= base_url('purchase/inventory_counts/view/' . (int) $id) ?>" class="btn btn-outline-secondary"><i class="fas fa-list mr-1"></i> Ver o balanço</a>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <input type="hidden" id="id" value="<?= esc($id) ?>">
        <input type="hidden" id="etapa" value="<?= esc($etapa) ?>">
        <div class="row">
            <div class="col-12 col-lg-7">
                <div class="card">
                    <div class="card-body">
                        <form id="form_leitura" class="contagem-leitura" onsubmit="return false" role="search">
                            <label for="busca" class="mb-1">Código de barras, código, referência ou descrição</label>
                            <div class="input-group">
                                <input type="search" id="busca" class="form-control" autocomplete="off" inputmode="search" enterkeyhint="search" placeholder="Leia ou digite e tecle Enter" autofocus>
                                <div class="input-group-append"><button type="submit" class="btn btn-primary" id="btn_buscar" aria-label="Buscar"><i class="fas fa-search"></i></button></div>
                            </div>
                        </form>
                        <div class="d-flex flex-wrap align-items-center mt-2" style="gap:1rem">
                            <div class="contagem-modo">
                                <label for="modo" class="small mb-0 d-block">Ao lançar</label>
                                <select id="modo" class="form-control" data-segmentos>
                                    <option value="somar" selected>Somar</option>
                                    <option value="substituir">Substituir</option>
                                </select>
                            </div>
                            <div class="custom-control custom-switch mt-3">
                                <input type="checkbox" class="custom-control-input" id="leitura_rapida">
                                <label class="custom-control-label" for="leitura_rapida">Leitura rápida: cada leitura soma 1</label>
                            </div>
                        </div>
                        <p class="ajuda mb-0 mt-2">Somar: a quantidade lançada é somada à já contada (vários lançamentos do mesmo produto, em lugares diferentes). Substituir: a quantidade lançada passa a ser a contada. Na leitura rápida, cada código lido soma 1 na unidade do setor (produtos com lote/série e unidades não encontradas pedem a quantidade).</p>
                    </div>
                </div>

                <div id="resultado" aria-live="polite"></div>
            </div>

            <div class="col-12 col-lg-5">
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Lançados nesta tela <small class="text-muted" id="qtd_recentes"></small></h2></div>
                    <div class="card-body">
                        <ul class="list-unstyled mb-0 contagem-recentes" id="recentes"><li class="text-muted">Nenhum lançamento ainda.</li></ul>
                    </div>
                </div>
                <div class="card">
                    <div class="card-body py-2" id="progresso_contagem"></div>
                </div>
            </div>
        </div>
    </div>
</div>
<?= $this->endSection() ?>
