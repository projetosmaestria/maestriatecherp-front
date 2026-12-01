<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo roteiro de produção', 'edit' => 'Editar roteiro de produção', 'view' => 'Roteiro de produção'][$method] ?? 'Roteiro de produção';

/** Campo escolhido pela busca padrão: código oculto + texto + botões de buscar e remover. */
$busca = function (string $campo, string $rotulo, string $placeholder, bool $obrigatorio = false, string $ajuda = '', bool $travado = false) use ($leitura) {
    $somenteLeitura = $leitura || $travado;
    $botoes = $somenteLeitura ? '' : '<div class="input-group-append">'
        . '<button type="button" class="btn btn-outline-secondary btn-buscar" data-campo="' . $campo . '" title="Buscar"><i class="fas fa-search"></i></button>'
        . '</div>';
    return '<div class="form-group">'
        . '<label for="' . $campo . '_texto"' . ($obrigatorio ? ' class="obrigatorio"' : '') . '>' . esc($rotulo) . '</label>'
        . '<input type="hidden" id="' . $campo . '" name="' . $campo . '">'
        . '<div class="input-group"><input type="text" class="form-control campo-busca" id="' . $campo . '_texto" data-campo="' . $campo . '" readonly placeholder="' . esc($placeholder, 'attr') . '"' . ($somenteLeitura ? ' disabled' : '') . '>' . $botoes . '</div>'
        . ($ajuda ? '<div class="ajuda">' . $ajuda . '</div>' : '')
        . '</div>';
};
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

<div class="content tela" data-modo="<?= esc($method, 'attr') ?>" data-copiar="<?= esc($copiar ?? '', 'attr') ?>">
    <div class="container-fluid">
        <form id="form-roteiro" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div id="aviso_ops" class="alert alert-light border d-none" role="status"></div>
            <div id="aviso_copia" class="alert alert-info d-none" role="status"></div>

            <!-- Roteiro -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Roteiro</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12">
                            <div class="form-group">
                                <label for="tipo"<?= $method == 'create' ? ' class="obrigatorio"' : '' ?>>Roteiro para</label>
                                <select id="tipo" name="tipo" class="form-control" data-segmentos <?= $method != 'create' ? 'disabled' : '' ?>>
                                    <option value="P">Produto</option>
                                    <option value="G">Grupo de produtos</option>
                                </select>
                                <div class="ajuda" id="ajuda_tipo"><?= $method == 'create'
                                    ? 'O roteiro de grupo vale para os produtos do grupo que não têm roteiro próprio. Depois de gravado, não muda (para outro produto ou grupo, use "Duplicar").'
                                    : 'Não muda depois de gravado (para outro produto ou grupo, use "Duplicar").' ?></div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6" id="bloco_produto">
                            <?= $busca('produto_id', 'Produto', 'Selecione o produto fabricado', true,
                                $method == 'create' ? 'Produto que este roteiro fabrica.' : 'O produto não muda depois de gravado.',
                                $method != 'create') ?>
                        </div>
                        <div class="col-12 col-md-6 d-none" id="bloco_grupo">
                            <?= $busca('grupo_id', 'Grupo de produtos', 'Selecione o grupo', true,
                                $method == 'create' ? 'Vale para os produtos do grupo que não têm roteiro próprio (só grupos ativos).' : 'O grupo não muda depois de gravado.',
                                $method != 'create') ?>
                        </div>
                        <div class="col-6 col-md-2">
                            <div class="form-group">
                                <label for="roteiro" class="obrigatorio">Nº do roteiro</label>
                                <input type="number" class="form-control" id="roteiro" name="roteiro" min="1" max="9999" step="1" inputmode="numeric" <?= $bloqueio ?>>
                                <div class="ajuda" id="ajuda_roteiro">Um produto pode ter vários roteiros (ex.: um processo alternativo).</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <?= $busca('setor_id', 'Setor de estoque', 'Selecione o setor', true, 'Setor de onde sai o estoque das operações deste roteiro.') ?>
                        </div>
                    </div>
                    <div id="info_padrao" class="ajuda mb-3 d-none"></div>
                    <div id="info_grupo" class="alert alert-light border mb-3 d-none" role="status"></div>
                </div>
            </div>

            <!-- Etapas -->
            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                    <h2 class="card-title mb-0">Etapas <small class="text-muted" id="resumo_etapas"></small></h2>
                    <?php if (!$leitura): ?>
                        <div class="d-flex flex-wrap" style="gap:.5rem">
                            <button type="button" id="btn_copiar_etapas" class="btn btn-sm btn-outline-secondary" title="Substitui as etapas da tela pelas de outro roteiro">
                                <i class="fas fa-copy mr-1"></i> Copiar etapas de outro roteiro
                            </button>
                            <button type="button" id="btn_incluir_etapa" class="btn btn-sm btn-primary">
                                <i class="fas fa-plus mr-1"></i> Incluir etapa
                            </button>
                        </div>
                    <?php endif ?>
                </div>
                <div class="card-body">
                    <p class="ajuda mt-0">
                        As etapas são executadas na ordem da lista<?= $leitura ? '' : ' (arraste pela alça <i class="fas fa-grip-vertical"></i> ou use as setas para mudar a ordem)' ?>.
                        O <b>tempo previsto</b> é o tempo da etapa na OP (como no SAX desktop, não é multiplicado pela quantidade) e o <b>setup</b> é o preparo; a previsão de cada operação da OP soma os dois. Use horas:minutos:segundos (ou só os minutos).
                    </p>
                    <div id="lista_etapas" class="etapas-roteiro" aria-live="polite"></div>
                    <p id="sem_etapas" class="text-muted mb-0 d-none">Nenhuma etapa. <?= $leitura ? '' : 'Use "Incluir etapa" para montar o roteiro.' ?></p>
                    <div id="alerta_etapas" class="campo-alerta d-none"></div>
                </div>
            </div>

            <?php if ($method == 'view' || $method == 'edit'): ?>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('ppcp/routings') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('1007.02') ?> href="<?= base_url('ppcp/routings/create?copiar=' . $id) ?>" class="btn btn-outline-secondary"><i class="fas fa-copy mr-1"></i> Duplicar</a>
                    <a <?= bloqueio_permissao('1007.03') ?> href="<?= base_url('ppcp/routings/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('ppcp/routings') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>

<style>
    /* Grade de etapas editável (exclusiva desta tela): um cartão por etapa, campos em grade que quebra no celular */
    .etapas-roteiro .etapa { display: flex; gap: .5rem; border: 1px solid var(--tn-borda, #e3e8ee); border-radius: var(--tn-raio-campo, 10px); padding: .6rem .6rem .1rem; margin-bottom: .6rem; background: #fff; }
    .etapas-roteiro .etapa.arrastando { opacity: .5; }
    .etapas-roteiro .etapa.alvo { border-color: var(--tn-principal, #375265); box-shadow: 0 0 0 2px rgba(55, 82, 101, .2); }
    .etapas-roteiro .etapa-ordem { display: flex; flex-direction: column; align-items: center; gap: .25rem; min-width: 2.2rem; }
    .etapas-roteiro .etapa-numero { font-weight: 600; color: var(--tn-escuro, #2b3a4a); }
    .etapas-roteiro .etapa-alca { cursor: grab; color: var(--tn-texto-3, #8796a5); padding: .2rem; }
    .etapas-roteiro .etapa-campos { flex: 1; min-width: 0; }
    .etapas-roteiro .etapa-campos .form-group { margin-bottom: .5rem; }
    .etapas-roteiro .etapa-botoes { display: flex; flex-direction: column; gap: .25rem; }
    @media (max-width: 575.98px) {
        .etapas-roteiro .etapa { flex-wrap: wrap; }
        .etapas-roteiro .etapa-ordem { flex-direction: row; min-width: 0; width: 100%; justify-content: space-between; }
        .etapas-roteiro .etapa-botoes { flex-direction: row; width: 100%; justify-content: flex-end; margin-bottom: .5rem; }
        .etapas-roteiro .etapa-botoes .btn { min-width: 2.75rem; min-height: 2.5rem; }
    }
</style>
<?= $this->endSection() ?>
