<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Necessidade para produção</h1>
                <p>O que produzir e o que comprar para fabricar os produtos da lista, pela engenharia de cada um</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-necessidade-de-compra-para-producao', 'a necessidade de compra para produção') ?>
                <div class="btn-group tn-exportar">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Cálculo da lista atual</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                    </div>
                </div>
            </div>
        </header>
    </div>
</div>

<?php // Gerar cotação (029.02): sem a permissão o botão aparece e o clique mostra o aviso; a API confere de novo ?>
<div class="content tela" <?= bloqueio_permissao('029.02', 'data-aviso-cotacao') ?>>
    <div class="container-fluid">
        <section class="card tn-card-filtros" aria-label="Produtos a produzir">
            <div class="card-body">
                <form id="form-necessidade-producao" class="tela-filtros" onsubmit="return false">
                    <div class="form-group np-setor">
                        <label for="np_setor" class="obrigatorio">Setor de estoque</label>
                        <select id="np_setor" class="form-control" data-placeholder="Escolha o setor"></select>
                    </div>
                    <div class="form-group np-descontar">
                        <label class="d-block">Estoque</label>
                        <div class="custom-control custom-switch">
                            <input type="checkbox" class="custom-control-input" id="np_descontar" checked>
                            <label class="custom-control-label" for="np_descontar">Descontar o estoque real do setor</label>
                        </div>
                    </div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnAdicionarProduto" class="btn btn-outline-primary">
                            <i class="fas fa-plus mr-1"></i> Adicionar produto
                        </button>
                        <button type="button" id="btnCalcular" class="btn btn-primary">
                            <i class="fas fa-calculator mr-1"></i> Calcular
                        </button>
                        <button type="button" id="btnLimparLista" class="btn btn-light border" title="Tirar todos os produtos da lista">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
                <div class="table-responsive np-lista">
                    <table class="table table-sm grid-padrao mb-0" id="np_produtos">
                        <thead><tr><th>Produto a produzir</th><th class="text-nowrap">Unid.</th><th class="text-right np-col-qtd">Quantidade</th><th class="text-right np-col-acao"><span class="sr-only">Remover</span></th></tr></thead>
                        <tbody></tbody>
                    </table>
                </div>
            </div>
        </section>

        <section class="card tn-card-grid" aria-label="Resultado">
            <div class="card-body">
                <div id="np_vazio" class="np-aviso" role="status">Adicione os produtos a produzir com as quantidades, escolha o setor e clique em <b>Calcular</b>.</div>
                <div id="np_resultado" class="d-none">
                    <div id="np_avisos"></div>
                    <div id="np_totais" class="np-totais" aria-live="polite"></div>
                    <ul class="nav nav-tabs" role="tablist">
                        <li class="nav-item"><a class="nav-link active" id="aba-mp" data-toggle="tab" href="#painel-mp" role="tab" aria-controls="painel-mp" aria-selected="true">Matérias-primas a comprar <span class="badge badge-light" id="np_qtd_mp"></span></a></li>
                        <li class="nav-item"><a class="nav-link" id="aba-sub" data-toggle="tab" href="#painel-sub" role="tab" aria-controls="painel-sub" aria-selected="false">Subprodutos a produzir <span class="badge badge-light" id="np_qtd_sub"></span></a></li>
                    </ul>
                    <div class="tab-content pt-2">
                        <div class="tab-pane fade show active" id="painel-mp" role="tabpanel" aria-labelledby="aba-mp">
                            <div class="np-barra">
                                <div class="custom-control custom-switch">
                                    <input type="checkbox" class="custom-control-input" id="np_so_comprar" checked>
                                    <label class="custom-control-label" for="np_so_comprar">Só o que precisa comprar</label>
                                </div>
                                <button type="button" id="btnGerarCotacao" class="btn btn-outline-primary btn-sm">
                                    <i class="fas fa-balance-scale mr-1"></i> Gerar cotação com as marcadas <span class="badge badge-primary" id="np_marcadas"></span>
                                </button>
                            </div>
                            <div id="np_grid_mp"></div>
                        </div>
                        <div class="tab-pane fade" id="painel-sub" role="tabpanel" aria-labelledby="aba-sub">
                            <div id="np_grid_sub"></div>
                        </div>
                    </div>
                    <p class="np-notas">
                        Quantidades na unidade base de cada produto, com a perda da engenharia. <b>Necessário</b> soma o que todos os
                        produtos acima pedem; o estoque real positivo do setor é descontado uma vez de cada item, e o subproduto só
                        explode para os componentes no que falta produzir.
                    </p>
                </div>
            </div>
        </section>
    </div>
</div>

<style>
    /* Só desta tela: lista de produtos a produzir, totais, avisos e barra das matérias-primas */
    body.tela-nova .tela .tela-filtros .np-setor { flex: 2 1 16rem; min-width: min(14rem, 100%); max-width: 26rem; }
    body.tela-nova .tela .tela-filtros .np-descontar { flex: 1 1 15rem; min-width: min(14rem, 100%); }
    .np-lista { margin-top: .5rem; }
    .np-lista .np-col-qtd { width: 11rem; }
    .np-lista .np-col-acao { width: 3rem; }
    .np-lista input.np-qtd { max-width: 10rem; margin-left: auto; text-align: right; }
    .np-lista tr.np-sem-produtos td { color: #64748b; text-align: center; padding: 1rem; }
    .np-aviso { padding: 1.25rem; text-align: center; color: #475569; border: 1px dashed #cbd5e1; border-radius: 12px; }
    .np-totais { display: flex; flex-wrap: wrap; gap: .5rem 1.25rem; margin-bottom: .5rem; font-size: .85rem; color: #475569; }
    .np-totais b { color: #1f2937; }
    .np-barra { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: .5rem; margin-bottom: .5rem; }
    .np-notas { margin: .75rem 0 0; font-size: .78rem; color: #64748b; }
    .np-origens { font-size: .78rem; color: #64748b; }
    @media (max-width: 767.98px) {
        body.tela-nova .tela .tela-filtros .np-setor,
        body.tela-nova .tela .tela-filtros .np-descontar { flex-basis: 100%; max-width: none; }
        .np-lista .np-col-qtd { width: 7.5rem; }
        .np-origens { display: none; }
    }
</style>
<?= $this->endSection() ?>
