<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Sem pedido: a busca. Com pedido: a conferência (public/dist/js/purchase/receiving_check/principal.js)
$comPedido = !empty($id);
?>

<style>
    /* Exclusivo desta tela: campo de leitura grande, retorno da leitura e a grade dos itens virando cartões no celular */
    .cr-leitura .form-control { height: 56px; font-size: 1.35rem; letter-spacing: .02em; }
    .cr-leitura .btn { min-width: 56px; }
    .cr-retorno { min-height: 48px; border-radius: 8px; padding: .65rem .9rem; font-weight: 500; display: flex; align-items: center; gap: .6rem; }
    .cr-retorno.ok { background: #e7f6ec; color: #14532d; }
    .cr-retorno.erro { background: #fdecec; color: #7f1d1d; }
    .cr-retorno.neutro { background: var(--tn-claro, #eef2f6); color: var(--tn-texto-2, #5b6b7c); }
    #tabela_itens .cr-qtd { width: 6.5rem; text-align: right; }
    #tabela_itens tr.cr-lido > td { animation: cr-lido 1.4s ease-out; }
    #tabela_itens tr.cr-recusado > td { animation: cr-recusado 1.4s ease-out; }
    @keyframes cr-lido { from { background: #bbf7d0; } to { background: transparent; } }
    @keyframes cr-recusado { from { background: #fecaca; } to { background: transparent; } }
    body.tela-nova #tabela_itens tbody td.cr-acoes { white-space: normal; min-width: 5.5rem; }
    #tabela_itens .cr-acoes .btn { margin: 1px 0; min-width: 40px; }
    #tabela_itens .cr-rotulo { display: none; }
    #tabela_itens .cr-col-produto .badge { white-space: normal; text-align: left; }
    .cr-lotes-linha .form-control { min-width: 0; }
    .cr-fotos { display: flex; flex-wrap: wrap; gap: .5rem; }
    .cr-foto { position: relative; width: 96px; height: 96px; border-radius: 8px; overflow: hidden; border: 1px solid var(--tn-borda, #d9dee5); }
    .cr-foto img { width: 100%; height: 100%; object-fit: cover; }
    .cr-foto .btn { position: absolute; top: 2px; right: 2px; padding: 0 .35rem; }
    @media (max-width: 767.98px) {
        .cr-leitura .form-control { font-size: 1.15rem; }
    }
    /* Até o tablet a grade vira um cartão por item */
    @media (max-width: 1279.98px) {
        #tabela_itens thead { display: none; }
        #tabela_itens, #tabela_itens tbody, #tabela_itens tr, #tabela_itens td { display: block; width: 100%; }
        #tabela_itens tr { border: 1px solid var(--tn-borda, #d9dee5); border-radius: 10px; margin-bottom: .75rem; padding: .5rem .75rem; }
        #tabela_itens td { border: 0; padding: .2rem 0; text-align: left !important; }
        #tabela_itens td[data-rotulo]:not([data-rotulo=""])::before { content: attr(data-rotulo) ": "; color: var(--tn-texto-2, #5b6b7c); font-size: .8rem; }
        #tabela_itens td.cr-col-qtd { display: inline-block; width: 32%; }
        #tabela_itens .cr-qtd { width: 100%; height: 44px; font-size: 1.1rem; }
        #tabela_itens .cr-acoes { white-space: normal; display: flex; flex-wrap: wrap; gap: .4rem; }
        #tabela_itens .cr-acoes .btn { flex: 1 1 30%; min-height: 44px; }
        #tabela_itens .cr-rotulo { display: inline; margin-left: .35rem; }
    }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Conferência do recebimento<?= $comPedido ? ' <small class="text-muted">pedido nº ' . esc($id) . '</small>' : '' ?></h1>
                <p id="cr_subtitulo"><?= $comPedido ? 'Carregando o pedido…' : 'Confira o que chegou do fornecedor antes de lançar a nota de entrada' ?></p>
            </div>
            <div class="tela-acoes">
                <span id="cr_selo"></span>
                <?= botao_ajuda('saxweb-conferencia-do-recebimento', 'a conferência do recebimento') ?>
                <?php if ($comPedido): ?>
                    <a href="<?= base_url('purchase/receiving_check') ?>" id="btn_outro_pedido" class="btn btn-outline-secondary"><i class="fas fa-search mr-1"></i> Outro pedido</a>
                <?php endif ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= $aviso_setor ?? '' ?>>
    <div class="container-fluid">
        <input type="hidden" id="id" value="<?= esc($id ?? 0) ?>">

        <?php if (!$comPedido): ?>
            <div class="card">
                <div class="card-header"><h2 class="card-title">Qual pedido chegou?</h2></div>
                <div class="card-body">
                    <form id="form_busca" onsubmit="return false" class="cr-leitura">
                        <label for="numero_pedido">Pedido de compra</label>
                        <div class="input-group">
                            <input type="text" id="numero_pedido" class="form-control" inputmode="numeric" autocomplete="off" enterkeyhint="go"
                                placeholder="Leia ou digite o número do pedido" aria-describedby="ajuda_pedido" autofocus>
                            <div class="input-group-append">
                                <button type="button" class="btn btn-primary" id="btn_abrir_pedido" title="Abrir o pedido"><i class="fas fa-arrow-right"></i><span class="d-none d-sm-inline ml-1">Abrir</span></button>
                                <button type="button" class="btn btn-outline-secondary" id="btn_buscar_pedido" title="Procurar o pedido pelo fornecedor"><i class="fas fa-search"></i><span class="d-none d-sm-inline ml-1">Procurar</span></button>
                            </div>
                        </div>
                        <div class="ajuda" id="ajuda_pedido">Só aparecem pedidos aprovados, aprovados em parte ou faturados em parte com produtos a receber, das empresas liberadas para você. "Procurar" busca pelo fornecedor, pelo nº do pedido no fornecedor ou pela identificação interna.</div>
                        <div class="campo-alerta d-none" id="alerta_pedido"></div>
                    </form>
                </div>
            </div>
        <?php else: ?>
            <div class="card card-body py-2 mb-3 d-none" id="cr_aviso" role="status"></div>

            <div class="card" id="card_leitura">
                <div class="card-body pb-2">
                    <div class="row">
                        <div class="col-12 col-lg-8">
                            <div class="form-group cr-leitura mb-2">
                                <label for="leitura">Ler código de barras</label>
                                <div class="input-group">
                                    <input type="text" id="leitura" class="form-control" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"
                                        enterkeyhint="enter" placeholder="Leia ou digite o código e tecle Enter" aria-describedby="cr_retorno" disabled>
                                    <div class="input-group-append">
                                        <button type="button" class="btn btn-primary" id="btn_ler" title="Somar a leitura"><i class="fas fa-plus"></i></button>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div class="col-12 col-lg-4">
                            <div class="form-group mb-2">
                                <label for="setor" id="setor_rotulo">Setor</label>
                                <div id="setor_area"><select id="setor" class="form-control" disabled><option value="">Carregando…</option></select></div>
                            </div>
                        </div>
                    </div>
                    <div class="cr-retorno neutro" id="cr_retorno" role="status" aria-live="polite">
                        <i class="fas fa-barcode"></i><span>Cada leitura soma a quantidade da embalagem lida no item do pedido.</span>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                    <h2 class="card-title mb-0">Itens do pedido <small class="text-muted" id="cr_resumo"></small></h2>
                </div>
                <div class="card-body">
                    <table class="table grid-padrao" id="tabela_itens">
                        <thead>
                            <tr>
                                <th>Produto</th>
                                <th>Unid.</th>
                                <th class="text-right cr-col-saldo">Pedido</th>
                                <th class="text-right cr-col-saldo">Já recebido</th>
                                <th class="text-right cr-col-saldo">Saldo</th>
                                <th class="text-right">Conferido</th>
                                <th>Situação</th>
                                <th class="text-right">Ações</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr><td colspan="8" class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando…</td></tr>
                        </tbody>
                    </table>
                    <p class="ajuda mb-0" id="cr_ajuda_itens">Altere o conferido à mão quando não houver código para ler. Produto com lote/série pede os lotes do que chegou (a soma tem de ser igual ao conferido).</p>
                </div>
            </div>

            <div class="barra-acoes">
                <button type="button" class="btn btn-outline-secondary" id="btn_cancelar">Cancelar</button>
                <button type="button" class="btn btn-outline-primary d-none" id="btn_salvar"><i class="fas fa-save mr-1"></i> Salvar</button>
                <button type="button" class="btn btn-primary d-none" id="btn_encerrar"><i class="fas fa-check-double mr-1"></i> Encerrar conferência</button>
            </div>
        <?php endif ?>
    </div>
</div>
<?= $this->endSection() ?>
