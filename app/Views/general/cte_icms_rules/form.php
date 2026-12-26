<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$novo = $method == 'create';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova regra de ICMS do CT-e', 'edit' => 'Alterar regra de ICMS do CT-e', 'view' => 'Regra de ICMS do CT-e'][$method] ?? '';

/** Select vazio que o JS preenche com as opções da API (GET /regra_icms_cte/filtros). */
$select = fn(string $id, string $rotulo, string $classe = 'col-12 col-md-4') => '<div class="' . $classe . '"><div class="form-group">
    <label for="' . $id . '">' . $rotulo . '</label>
    <select id="' . $id . '" class="form-control" ' . $bloqueio . '></select>
</div></div>';

/** Campo percentual. */
$percentual = fn(string $id, string $rotulo, string $classe = 'col-6 col-md-3') => '<div class="' . $classe . '"><div class="form-group">
    <label for="' . $id . '">' . $rotulo . '</label>
    <div class="input-group">
        <input type="text" id="' . $id . '" class="form-control text-right numero" inputmode="decimal" placeholder="0,00" autocomplete="off" ' . $bloqueio . '>
        <div class="input-group-append"><span class="input-group-text">%</span></div>
    </div>
</div></div>';

/** Grade de UFs com "todas" e "nenhuma". */
$ufs = fn(string $id, string $tituloCard, string $ajuda) => '<div class="card">
    <div class="card-header d-flex justify-content-between align-items-center flex-wrap">
        <h2 class="card-title obrigatorio">' . $tituloCard . '</h2>
        <span class="small text-muted ml-auto mr-2" id="qtd_' . $id . '"></span>
        ' . ($leitura ? '' : '<div class="btn-group btn-group-sm"><button type="button" class="btn btn-outline-secondary ufs-todas" data-grade="' . $id . '">Todas</button><button type="button" class="btn btn-outline-secondary ufs-nenhuma" data-grade="' . $id . '">Nenhuma</button></div>') . '
    </div>
    <div class="card-body pb-1">
        <div class="ufs-grade mb-2" id="' . $id . '"></div>
        <p class="ajuda mt-0">' . $ajuda . '</p>
    </div>
</div>';
?>

<style>
    .ufs-grade { display: grid; grid-template-columns: repeat(auto-fill, minmax(4.2rem, 1fr)); gap: .1rem .5rem; }
    .tela .obrigatorio::after { content: " *"; color: #d33; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div><h1><?= $titulo ?> <small class="text-muted" id="titulo_codigo"></small></h1></div>
            <div class="tela-acoes" id="selos_regra"></div>
        </div>
    </div>
</div>

<div class="content tela" data-modo="<?= esc($method) ?>" data-id="<?= esc($id ?? '') ?>" data-copiar="<?= (int) ($copiar ?? 0) ?>"
    <?= bloqueio_permissao('712.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('712.02', 'data-aviso-copiar') ?> <?= bloqueio_permissao('712.04', 'data-aviso-excluir') ?>>
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <div class="alert alert-info py-2 small d-none" id="aviso_banco">Este banco ainda não tem os campos de CST, benefício fiscal e destinatário contribuinte: eles valem o padrão e não são gravados. Atualize o SAX desktop para usá-los.</div>
            <div class="card">
                <div class="card-header"><h2 class="card-title">Regra</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-8">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" id="descricao" class="form-control" maxlength="100" autocomplete="off" placeholder="Ex.: FRETE INTERESTADUAL 12%" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <?= $select('empresa', 'Empresa', 'col-12 col-lg-4') ?>
                    </div>
                    <div class="row">
                        <?= $select('destinatario_contribuinte', 'Destinatário contribuinte', 'col-12 col-md-4') ?>
                    </div>
                    <p class="ajuda mt-0">A regra de uma empresa vale antes da regra de todas as empresas. "Indiferente" vale para destinatário contribuinte ou não.</p>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">ICMS</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <?= $select('cst', 'CST', 'col-12 col-lg-6') ?>
                        <?= $percentual('aliquota', 'Alíquota') ?>
                        <?= $percentual('incidencia', 'Incidência (base)') ?>
                    </div>
                    <div class="row">
                        <div class="col-12 col-md-4"><div class="form-group">
                            <label for="codigo_beneficio_fiscal">Código de benefício fiscal</label>
                            <input type="text" id="codigo_beneficio_fiscal" class="form-control text-uppercase" maxlength="10" autocomplete="off" placeholder="Ex.: PR800001" <?= $bloqueio ?>>
                        </div></div>
                    </div>
                    <p class="ajuda mt-0">O conhecimento calcula o ICMS sobre o valor da prestação multiplicado pela incidência (100% = base integral) e copia o CST e o benefício fiscal.</p>
                </div>
            </div>

            <div class="row">
                <div class="col-12 col-xl-6"><?= $ufs('ufs_origem', 'UFs de início da prestação', 'A UF de envio do conhecimento precisa estar marcada. EX é o exterior.') ?></div>
                <div class="col-12 col-xl-6"><?= $ufs('ufs_destino', 'UFs de fim da prestação', 'A UF de término do conhecimento precisa estar marcada.') ?></div>
            </div>

            <?php if (!$leitura): ?>
                <?= $this->include('includes/regra_imposto_vigencia') ?>
            <?php endif ?>

            <?php if (!$novo): ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Uso</h2></div>
                    <div class="card-body"><p class="mb-0" id="texto_uso"></p></div>
                </div>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/cte_icms_rules') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-light border dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_regra"></div>
                    </div>
                    <a <?= bloqueio_permissao('712.03') ?> href="<?= base_url('general/cte_icms_rules/edit/' . ($id ?? '')) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Alterar</a>
                <?php else: ?>
                    <?php if ($novo): ?>
                        <button type="button" class="btn btn-outline-secondary mr-auto" id="btn_copiar_regra"><i class="fas fa-copy mr-1"></i> Copiar de outra regra</button>
                    <?php endif ?>
                    <a href="<?= base_url('general/cte_icms_rules' . ($novo ? '' : '/view/' . ($id ?? ''))) ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_simular_regra" class="btn btn-outline-primary d-none"><i class="fas fa-calculator mr-1"></i> Simular</button>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
