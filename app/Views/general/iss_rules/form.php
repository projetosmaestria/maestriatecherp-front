<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova regra de ISS', 'edit' => 'Editar regra de ISS', 'view' => 'Regra de ISS'][$method] ?? 'Regra de ISS';
if (isset($origem)) {
    $titulo = 'Nova regra de ISS <small class="text-muted">a partir da nº ' . esc($origem) . '</small>';
}
// Selects preenchidos pelo JS com GET /regra_iss/opcoes
$select = fn(string $id, string $rotulo, string $ajuda = '') =>
    '<div class="form-group"><label for="' . $id . '">' . $rotulo . '</label><select class="form-control" id="' . $id . '" name="' . $id . '" ' . $bloqueio . '></select>'
    . ($ajuda !== '' ? '<div class="ajuda">' . $ajuda . '</div>' : '') . '</div>';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-regra-iss" novalidate onsubmit="return false" <?= isset($origem) ? 'data-origem="' . esc($origem, 'attr') . '"' : '' ?>>
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Identificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-8">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" class="form-control" id="descricao" name="descricao" maxlength="100" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <?php if ($method != 'create'): ?>
                            <div class="col-12 col-lg-4">
                                <div class="form-group">
                                    <label>Última alteração</label>
                                    <div class="form-control-plaintext" id="data_regra">—</div>
                                </div>
                            </div>
                        <?php endif ?>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Condições</h2></div>
                <div class="card-body pb-1">
                    <p class="ajuda mt-0 mb-3">A regra vale para o serviço que atende a todas as condições. "(Indiferente)" aceita qualquer valor.</p>
                    <div class="row">
                        <div class="col-12 col-md-4"><?= $select('tipo_trans', 'Tipo de transação') ?></div>
                    </div>
                    <h3 class="h6 text-muted mt-1">Emitente (prestador)</h3>
                    <div class="row">
                        <div class="col-6 col-md-3"><?= $select('uf_emit', 'UF') ?></div>
                        <div class="col-6 col-md-3"><?= $select('regime_emit', 'Regime tributário') ?></div>
                        <div class="col-6 col-md-3"><?= $select('sufr_emit', 'Suframa') ?></div>
                        <div class="col-6 col-md-3"><?= $select('ativ_emit', 'Atividade') ?></div>
                    </div>
                    <h3 class="h6 text-muted mt-1">Destinatário (tomador)</h3>
                    <div class="row">
                        <div class="col-6 col-md-2"><?= $select('uf_dest', 'UF') ?></div>
                        <div class="col-6 col-md-2"><?= $select('consum_final', 'Consumidor final') ?></div>
                        <div class="col-6 col-md-2"><?= $select('contrib', 'Contribuinte') ?></div>
                        <div class="col-6 col-md-2"><?= $select('sufr_dest', 'Suframa') ?></div>
                        <div class="col-12 col-md-4"><?= $select('ativ_dest', 'Atividade') ?></div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Serviços</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6"><?= $select('aplic_serv', 'Aplicação', 'Com aplicação específica, a regra tem prioridade sobre as gerais.') ?></div>
                        <div class="col-12 col-md-6 especifica-servicos d-none"><?= $select('subaplic_serv', 'Aplicar a') ?></div>
                    </div>
                    <div class="especifica-servicos d-none mb-3">
                        <div class="d-flex flex-wrap align-items-center justify-content-between mb-2">
                            <strong id="titulo_itens">Itens</strong>
                            <?php if (!$leitura): ?>
                                <div class="d-flex align-items-center">
                                    <select id="filial_incluir" class="form-control form-control-sm mr-2 d-none" style="min-width: 260px" aria-label="Filial a incluir"></select>
                                    <button type="button" id="btn_incluir_item" class="btn btn-sm btn-outline-primary"><i class="fas fa-plus mr-1"></i> Incluir</button>
                                </div>
                            <?php endif ?>
                        </div>
                        <div class="table-responsive">
                            <table class="table table-sm table-hover mb-0" id="tabela_itens">
                                <thead><tr><th style="width: 110px">Código</th><th>Nome</th><th>Detalhe</th><?= $leitura ? '' : '<th style="width: 50px"></th>' ?></tr></thead>
                                <tbody></tbody>
                            </table>
                        </div>
                        <p class="ajuda d-none" id="aviso_itens_ocultos"></p>
                    </div>
                </div>
            </div>

            <div class="card" id="secao_cidades">
                <div class="card-header"><h2 class="card-title">Cidades</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6"><?= $select('aplicacao_cidade', 'Aplicação', 'Com cidades específicas, a regra vale só para os serviços prestados nelas.') ?></div>
                    </div>
                    <div class="especifica-cidades d-none mb-3">
                        <div class="d-flex flex-wrap align-items-center justify-content-between mb-2">
                            <strong>Cidades da regra <span class="badge badge-light border" id="qtd_cidades">0</span></strong>
                            <?php if (!$leitura): ?>
                                <button type="button" id="btn_incluir_cidade" class="btn btn-sm btn-outline-primary"><i class="fas fa-plus mr-1"></i> Incluir cidade</button>
                            <?php endif ?>
                        </div>
                        <div class="table-responsive">
                            <table class="table table-sm table-hover mb-0" id="tabela_cidades">
                                <thead><tr><th style="width: 100px">IBGE</th><th>Cidade</th><th style="width: 170px">Cód. serviço no município</th><th style="width: 190px">Cód. benefício no município</th><?= $leitura ? '' : '<th style="width: 50px"></th>' ?></tr></thead>
                                <tbody></tbody>
                            </table>
                        </div>
                        <div class="ajuda">Códigos que a prefeitura usa na NFS-e para esse serviço e benefício (opcionais).</div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Tributação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="aliq_issqn">Alíquota do ISS (%)</label>
                                <input type="text" class="form-control text-right" id="aliq_issqn" name="aliq_issqn" inputmode="decimal" maxlength="6" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-3"><?= $select('resp_retencao_iss', 'Recolhimento pelo') ?></div>
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label>Reter ISS</label>
                                <div class="form-control-plaintext" id="reter_issqn">—</div>
                                <div class="ajuda">Definido pelo responsável: o tomador retém.</div>
                            </div>
                        </div>
                        <div class="col-6 col-md-3"><?= $select('situacao_iss_londrina', 'Situação do ISS (Londrina)') ?></div>
                    </div>
                    <div class="row">
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="item_lista_texto">Item da lista de serviços (LC 116)</label>
                                <div class="input-group">
                                    <input type="text" class="form-control" id="item_lista_texto" readonly placeholder="Nenhum" <?= $bloqueio ?>>
                                    <input type="hidden" id="item_lista_servico" value="0">
                                    <?php if (!$leitura): ?>
                                        <div class="input-group-append">
                                            <button type="button" class="btn btn-outline-secondary" id="btn_item_lista" title="Buscar na lista de serviços"><i class="fas fa-search"></i></button>
                                            <button type="button" class="btn btn-outline-secondary" id="btn_limpar_item_lista" title="Sem item"><i class="fas fa-times"></i></button>
                                        </div>
                                    <?php endif ?>
                                </div>
                            </div>
                        </div>
                        <div class="col-12 col-lg-6" id="grupo_tributacao">
                            <?= $select('tributacao_municipio_id', 'Tributação do município', 'Códigos de tributação do município do item escolhido.') ?>
                        </div>
                    </div>
                </div>
            </div>

            <?php if (!$leitura): ?>
                <?= $this->include('includes/regra_imposto_vigencia') ?>
            <?php endif ?>

            <?php if ($method != 'create'): ?>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/iss_rules') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('1020.02') ?> href="<?= base_url('general/iss_rules/duplicate/' . $id) ?>" class="btn btn-outline-primary"><i class="fas fa-copy mr-1"></i> Duplicar</a>
                    <a <?= bloqueio_permissao('1020.03') ?> href="<?= base_url('general/iss_rules/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/iss_rules') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_simular_regra" class="btn btn-outline-primary d-none"><i class="fas fa-calculator mr-1"></i> Simular</button>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
