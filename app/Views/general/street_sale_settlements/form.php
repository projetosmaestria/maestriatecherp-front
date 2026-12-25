<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    #tabela_produtos td, #tabela_produtos th, #tabela_despesas td, #tabela_despesas th { vertical-align: middle; font-size: .85rem; padding: .3rem .4rem; }
    #tabela_produtos input, #tabela_despesas input { max-width: 7.5rem; text-align: right; margin-left: auto; }
    #tabela_produtos tr.vendido td { background: #f3faf5; }
    #tabela_produtos tr.erro td { background: #fdecea; }
    .totais-acerto .valor { font-size: 1.05rem; font-weight: 600; font-variant-numeric: tabular-nums; }
    .totais-acerto .saldo { font-size: 1.35rem; }
    .saldo-negativo { color: #c0392b; }
    .selo-acerto { display: inline-block; padding: .1rem .55rem; border-radius: 1rem; font-size: .75rem; font-weight: 600; background: #fff4e5; color: #9a5b00; }
    .selo-acerto.I { background: #e6f0fa; color: #1f5f99; }
    .selo-acerto.F { background: #e6f4ea; color: #1e7b34; }
</style>

<div id="tela_acerto" data-codigo="<?= (int) $codigo ?>"></div>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1><?= $codigo ? 'Acerto de venda ambulante ' . (int) $codigo : 'Novo acerto de venda ambulante' ?> <span id="selo_situacao"></span></h1>
            <div class="tela-acoes">
                <a href="<?= base_url('general/street_sale_settlements') ?>" class="btn btn-light border"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                <div class="btn-group d-none" id="grupo_relatorios">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-print mr-1"></i> Relatórios</button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <a class="dropdown-item" target="_blank" rel="noopener" href="<?= base_url('general/street_sale_settlements/relatorio/' . (int) $codigo . '/acerto/pdf') ?>"><i class="fas fa-file-pdf text-danger mr-2"></i>Acerto em PDF</a>
                        <a class="dropdown-item" href="<?= base_url('general/street_sale_settlements/relatorio/' . (int) $codigo . '/acerto/xlsx') ?>"><i class="fas fa-file-excel text-success mr-2"></i>Acerto em Excel</a>
                        <a class="dropdown-item" target="_blank" rel="noopener" href="<?= base_url('general/street_sale_settlements/relatorio/' . (int) $codigo . '/contagem/pdf') ?>"><i class="fas fa-clipboard-list mr-2"></i>Formulário de contagem</a>
                    </div>
                </div>
                <button type="button" class="btn btn-outline-primary d-none" id="btnFinalizar"><i class="fas fa-flag-checkered mr-1"></i> Finalizar</button>
                <button type="button" class="btn btn-outline-secondary d-none" id="btnEstornar"><i class="fas fa-undo mr-1"></i> Estornar</button>
                <button type="button" class="btn btn-primary" id="btnGravar"><i class="fas fa-save mr-1"></i> Gravar</button>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <div class="alert alert-info py-2 d-none" id="aviso_situacao"></div>
        <div class="card">
            <div class="card-body pb-1">
                <div class="form-row">
                    <div class="form-group col-md-2">
                        <label for="acerto_data">Data <span class="text-danger">*</span></label>
                        <input type="date" id="acerto_data" class="form-control campo-cabecalho">
                    </div>
                    <div class="form-group col-md-5">
                        <label for="acerto_vendedor_texto">Vendedor <span class="text-danger">*</span></label>
                        <div class="input-group">
                            <input type="text" id="acerto_vendedor_texto" class="form-control" readonly><input type="hidden" id="acerto_vendedor">
                            <div class="input-group-append"><button type="button" class="btn btn-outline-secondary campo-cabecalho" id="btnVendedor" title="Escolher o vendedor"><i class="fas fa-search"></i></button></div>
                        </div>
                    </div>
                    <div class="form-group col-md-5">
                        <label for="acerto_setor">Setor <span class="text-danger">*</span></label>
                        <select id="acerto_setor" class="custom-select campo-cabecalho"></select>
                    </div>
                </div>
            </div>
        </div>

        <div class="row">
            <div class="col-xl-8">
                <div class="card">
                    <div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                        <h2 class="h6 mb-0">Produtos do setor <small class="text-muted" id="resumo_produtos"></small></h2>
                        <input type="search" id="busca_produto" class="form-control form-control-sm" style="max-width:16rem" placeholder="Pesquisar produto" aria-label="Pesquisar produto">
                    </div>
                    <div class="card-body p-0">
                        <p class="small text-muted px-3 pt-2 mb-1">A <b>contagem</b> é o que voltou: começa igual ao estoque levado. A quantidade vendida é estoque − contagem.</p>
                        <div class="table-responsive" style="max-height:60vh">
                            <table class="table table-sm mb-0" id="tabela_produtos">
                                <thead class="thead-light"><tr>
                                    <th>Código</th><th>Descrição</th><th class="text-right">Estoque</th><th class="text-right">Contagem</th>
                                    <th class="text-right">Quantidade</th><th class="text-right">Preço</th><th class="text-right">Desconto</th><th class="text-right">Total</th>
                                </tr></thead>
                                <tbody></tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>
            <div class="col-xl-4">
                <div class="card">
                    <div class="card-header"><h2 class="h6 mb-0">Outros dados (despesas e créditos)</h2></div>
                    <div class="card-body p-0">
                        <table class="table table-sm mb-0" id="tabela_despesas">
                            <thead class="thead-light"><tr><th>Descrição</th><th>Tipo</th><th class="text-right">Valor</th></tr></thead>
                            <tbody></tbody>
                        </table>
                    </div>
                </div>
                <div class="card totais-acerto">
                    <div class="card-body">
                        <div class="form-row">
                            <div class="form-group col-6">
                                <label for="total_produtos" class="small mb-1">Total de produtos</label>
                                <input type="text" id="total_produtos" class="form-control text-right" inputmode="decimal">
                            </div>
                            <div class="form-group col-6">
                                <label for="total_descontos" class="small mb-1">Total de descontos</label>
                                <input type="text" id="total_descontos" class="form-control text-right" inputmode="decimal">
                            </div>
                        </div>
                        <small class="form-text text-muted mt-n2 mb-2" id="ajuda_totais"></small>
                        <div class="d-flex justify-content-between"><span>Total líquido</span><span class="valor" id="total_liquido">R$ 0,00</span></div>
                        <div class="d-flex justify-content-between"><span>Outros dados</span><span class="valor" id="total_outros">R$ 0,00</span></div>
                        <hr class="my-2">
                        <div class="d-flex justify-content-between align-items-baseline"><span>Saldo final</span><span class="valor saldo" id="saldo_final">R$ 0,00</span></div>
                        <div class="form-group mt-3 mb-0">
                            <label for="acerto_observacao">Observações</label>
                            <textarea id="acerto_observacao" class="form-control" rows="3" maxlength="5000"></textarea>
                        </div>
                    </div>
                </div>
            </div>
        </div>
        <?php if ($codigo): ?>
            <div class="secoes-recolhiveis"><?= $this->include('includes/historico_alteracoes') ?></div>
        <?php endif ?>
    </div>
</div>

<?= $this->endSection() ?>
