<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$inclusao = $method == 'create';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova ordem IRPF', 'edit' => 'Alterar ordem IRPF', 'view' => 'Ordem IRPF'][$method] ?? 'Ordem IRPF';
$subtitulo = [
    'create' => 'Uma ordem por empresa e ano-calendário. Depois de gravar, gere o movimento da Dimob e do informe de rendimentos.',
    'edit' => 'Empresa e ano-calendário não mudam numa ordem com movimento gerado.',
    'view' => '',
][$method] ?? '';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
                <small class="text-muted" id="irpf_subtitulo"><?= esc($subtitulo) ?></small>
            </div>
        </div>
    </div>
</div>

<div class="content tela" data-modo="<?= esc($method) ?>" <?= bloqueio_permissao('458.02', 'data-aviso-alterar') ?> <?= bloqueio_permissao('458.03', 'data-aviso-excluir') ?>
    <?= bloqueio_permissao('458.04', 'data-aviso-gerar') ?> <?= bloqueio_permissao('462.01', 'data-aviso-informe') ?>>
    <div class="container-fluid">
        <form id="form-irpf" novalidate onsubmit="return false">
            <?php if (!$inclusao): ?>
                <input type="hidden" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Ordem</h2></div>
                <div class="card-body pb-1">
                    <div class="alert alert-info d-none" id="aviso_movimento" role="status"></div>
                    <div class="row">
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="filial" class="obrigatorio">Empresa</label>
                                <select class="form-control" id="filial" <?= $bloqueio ?>>
                                    <option value="">Escolha a empresa</option>
                                </select>
                                <div class="ajuda">Só as empresas liberadas para você. O movimento é o dos recebimentos e pagamentos desta empresa.</div>
                            </div>
                        </div>
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="ano" class="obrigatorio">Ano-calendário</label>
                                <input type="number" class="form-control" id="ano" min="2000" max="<?= date('Y') ?>" step="1" inputmode="numeric" <?= $bloqueio ?>>
                                <div class="ajuda">Ano dos aluguéis recebidos e repassados.</div>
                            </div>
                        </div>
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="exercicio_ir">Exercício</label>
                                <input type="number" class="form-control" id="exercicio_ir" readonly tabindex="-1">
                                <div class="ajuda">Ano da declaração: o seguinte ao ano-calendário.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <?php if ($leitura): ?>
                <div class="card" id="card_totais">
                    <div class="card-header d-flex flex-wrap justify-content-between align-items-center" style="gap:.5rem">
                        <h2 class="card-title mb-0">Movimento do ano</h2>
                        <div class="btn-group btn-group-sm">
                            <button type="button" class="btn btn-outline-primary" id="btn_gerar" <?= bloqueio_permissao('458.04') ?>><i class="fas fa-cogs mr-1"></i>Gerar movimento</button>
                            <a href="#" class="btn btn-outline-secondary" id="btn_informe" <?= bloqueio_permissao('462.01') ?>><i class="fas fa-file-invoice mr-1"></i>Informe de rendimentos</a>
                        </div>
                    </div>
                    <div class="card-body">
                        <div class="row">
                            <div class="col-12 col-lg-4 mb-3 mb-lg-0" id="resultado_movimento"><p class="text-muted mb-0">Carregando...</p></div>
                            <div class="col-12 col-lg-4 mb-3 mb-lg-0" id="resultado_totais"></div>
                            <div class="col-12 col-lg-4">
                                <h3 class="h6 text-muted">Última geração</h3>
                                <div id="resultado_geracao"></div>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="card" id="card_pares">
                    <div class="card-header"><h2 class="card-title mb-0">Proprietários × Locatários</h2></div>
                    <div class="card-body" id="pares_lista"><div class="modal-body p-0"></div></div>
                </div>
            <?php endif ?>

            <?php if (!$inclusao): ?>
                <div class="secoes-recolhiveis mt-3">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <!-- Barra de ações: fica fixa no rodapé enquanto a tela rola -->
            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('realty/income_tax_orders') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('458.02') ?> href="<?= base_url('realty/income_tax_orders/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('realty/income_tax_orders') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>

<?= $this->endSection() ?>
