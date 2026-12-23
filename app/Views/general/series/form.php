<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova série', 'edit' => 'Editar série', 'view' => 'Série'][$method] ?? 'Série';

// Campo numérico inteiro
$numero = fn(string $id, string $rotulo, int $min, int $max, string $ajuda = '', string $padrao = '') => '
    <div class="form-group">
        <label for="' . $id . '">' . $rotulo . '</label>
        <input type="number" class="form-control" id="' . $id . '" name="' . $id . '" min="' . $min . '" max="' . $max . '" step="1" value="' . $padrao . '" ' . $bloqueio . '>
        ' . ($ajuda ? '<div class="ajuda">' . $ajuda . '</div>' : '') . '
    </div>';
// Caixa de marcação S/N
$marca = fn(string $id, string $rotulo, string $ajuda = '') => '
    <div class="custom-control custom-checkbox mb-2" id="grupo_' . $id . '">
        <input type="checkbox" class="custom-control-input" id="' . $id . '" name="' . $id . '" ' . $bloqueio . '>
        <label class="custom-control-label" for="' . $id . '">' . $rotulo . '</label>
        ' . ($ajuda ? '<div class="ajuda">' . $ajuda . '</div>' : '') . '
    </div>';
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
        <form id="form-serie" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>
            <input type="hidden" id="ult_nf_lido" value="">

            <div class="alert alert-info d-none" id="aviso_faturada" role="status">
                <i class="fas fa-lock mr-1"></i> Esta série já foi usada em faturamentos: a empresa, o modelo do documento e a série não podem mais ser alterados.
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Identificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-5">
                            <div class="form-group">
                                <label for="filial" class="obrigatorio">Empresa</label>
                                <select class="form-control campo-documento" id="filial" name="filial" <?= $bloqueio ?>></select>
                            </div>
                        </div>
                        <div class="col-6 col-lg-2">
                            <div class="form-group">
                                <label for="nome" class="obrigatorio">Nome</label>
                                <input type="text" class="form-control text-uppercase" id="nome" name="nome" maxlength="2" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Sigla de 2 letras, sem repetir na empresa.</div>
                            </div>
                        </div>
                        <div class="col-6 col-lg-2">
                            <div class="form-group">
                                <label for="serie" class="obrigatorio">Série</label>
                                <input type="text" class="form-control text-uppercase campo-documento" id="serie" name="serie" maxlength="3" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda" id="ajuda_serie">Até 3 caracteres.</div>
                            </div>
                        </div>
                        <div class="col-12 col-lg-3">
                            <div class="form-group">
                                <label for="origem">Origem da N.F.</label>
                                <select class="form-control" id="origem" name="origem" <?= $bloqueio ?>></select>
                            </div>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-12 col-lg-7">
                            <div class="form-group">
                                <label for="mod_sintegra" class="obrigatorio">Modelo do documento</label>
                                <select class="form-control campo-documento" id="mod_sintegra" name="mod_sintegra" <?= $bloqueio ?>></select>
                                <div class="ajuda">Também usado na exportação de dados do SINTEGRA.</div>
                            </div>
                        </div>
                        <div class="col-6 col-lg-2">
                            <div class="form-group">
                                <label for="modelo">Modelo</label>
                                <input type="text" class="form-control text-uppercase" id="modelo" name="modelo" maxlength="2" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Digitado só na NF-e, CT-e e NFS-e.</div>
                            </div>
                        </div>
                        <div class="col-6 col-lg-3" id="grupo_num_ecf">
                            <?= $numero('num_ecf', 'N.º da ECF', 1, 999, 'Número do emissor de cupom fiscal na empresa.', '1') ?>
                        </div>
                    </div>
                    <div class="row" id="grupo_emissao_nfe">
                        <div class="col-12 col-lg-7">
                            <div class="form-group">
                                <label for="emissao_nfe">Transmissão da NF-e em modo</label>
                                <select class="form-control" id="emissao_nfe" name="emissao_nfe" <?= $bloqueio ?>></select>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Numeração</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-6 col-lg-2">
                            <div class="form-group">
                                <label for="gerar">Gerar?</label>
                                <select class="form-control" id="gerar" name="gerar" <?= $bloqueio ?>>
                                    <option value="N">Não</option>
                                    <option value="S">Sim</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-6 col-lg-4">
                            <div class="form-group">
                                <label for="num_auto">Tipo de numeração</label>
                                <select class="form-control" id="num_auto" name="num_auto" <?= $bloqueio ?>></select>
                            </div>
                        </div>
                        <div class="col-12 col-lg-3">
                            <div class="form-group">
                                <label for="repetir">Permitir número repetido?</label>
                                <select class="form-control" id="repetir" name="repetir" <?= $bloqueio ?>></select>
                            </div>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-6 col-lg-3"><?= $numero('prim_nf', 'Primeiro número', 0, 999999999, '', '0') ?></div>
                        <div class="col-6 col-lg-3">
                            <?= $numero('ult_nf', 'Último número', 0, 999999999, 'Último número usado. Só é gravado se você o alterar, e não volta abaixo de uma nota já emitida.', '0') ?>
                        </div>
                    </div>
                    <?php if ($leitura): ?>
                        <button type="button" class="btn btn-outline-secondary mb-3" <?= bloqueio_permissao('037.07') ?> data-acao-serie="inutilizar" data-codigo="<?= esc($id) ?>">
                            <i class="fas fa-ban mr-1"></i> Inutilizar numeração
                        </button>
                    <?php endif ?>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Limites por documento</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-6 col-lg-3"><?= $numero('max_vend', 'Máximo de vendedores', 1, 999, '', '999') ?></div>
                        <div class="col-6 col-lg-3"><?= $numero('max_prod', 'Máximo de produtos', 1, 999, '', '999') ?></div>
                        <div class="col-6 col-lg-3"><?= $numero('max_serv', 'Máximo de serviços', 1, 999, '', '999') ?></div>
                        <div class="col-6 col-lg-3"><?= $numero('max_parc', 'Máximo de parcelas', 1, 999, '', '999') ?></div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Impressão</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="serie_impr">Série da impressora</label>
                                <input type="text" class="form-control text-uppercase" id="serie_impr" name="serie_impr" maxlength="20" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="modelo_impr">Modelo da impressora</label>
                                <input type="text" class="form-control" id="modelo_impr" name="modelo_impr" maxlength="20" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <?php if ($method != 'create'): ?>
                            <div class="col-12 col-lg-6">
                                <div class="form-group">
                                    <label>Tipo de impressão</label>
                                    <div class="form-control-plaintext" id="impressora">—</div>
                                    <div class="ajuda">Definido no SAX desktop em "Configurar impressão". Muda sozinho só se o modelo, a origem ou a transmissão mudarem.</div>
                                </div>
                            </div>
                        <?php endif ?>
                    </div>
                    <?= $marca('dados_adicionais_servico', 'Adicionar os dados do referenciamento') ?>
                    <?= $marca('imprimir_nota_manual', 'Imprimir no faturamento manual') ?>
                    <?= $marca('imprimir_convenio', 'Imprimir Convênio 93/2015') ?>
                    <?= $marca('item_lista_obrigatorio', 'Item da lista de tributação obrigatório') ?>
                </div>
            </div>

            <div class="card" id="cartao_cfops">
                <div class="card-header"><h2 class="card-title">CFOPs do Convênio 93/2015</h2></div>
                <div class="card-body pb-2">
                    <?php if (!$leitura): ?>
                        <div class="form-row align-items-end">
                            <div class="col-8 col-lg-3">
                                <div class="form-group">
                                    <label for="cfop_novo">CFOP</label>
                                    <input type="text" class="form-control" id="cfop_novo" inputmode="numeric" maxlength="5" autocomplete="off" placeholder="Ex.: 6108">
                                </div>
                            </div>
                            <div class="col-4 col-lg-2">
                                <div class="form-group">
                                    <button type="button" class="btn btn-outline-primary btn-block" id="cfop_incluir"><i class="fas fa-plus mr-1"></i> Incluir</button>
                                </div>
                            </div>
                        </div>
                    <?php endif ?>
                    <div id="lista_cfops" class="d-flex flex-wrap" aria-live="polite"></div>
                    <div class="ajuda">CFOPs em que a série imprime as informações do Convênio ICMS 93/2015.</div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Dados adicionais</h2></div>
                <div class="card-body pb-1">
                    <?php for ($i = 1; $i <= 5; $i++): ?>
                        <div class="form-group">
                            <label for="dados_adicionais<?= $i ?>" class="sr-only">Linha <?= $i ?></label>
                            <input type="text" class="form-control text-uppercase" id="dados_adicionais<?= $i ?>" name="dados_adicionais<?= $i ?>" maxlength="300" autocomplete="off" placeholder="Linha <?= $i ?>" <?= $bloqueio ?>>
                        </div>
                    <?php endfor ?>
                    <div class="ajuda mb-2">Textos impressos nos documentos desta série (até 300 caracteres por linha).</div>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/series') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('037.03') ?> href="<?= base_url('general/series/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/series') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
