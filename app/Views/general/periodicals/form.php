<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo periódico', 'edit' => 'Editar periódico', 'view' => 'Periódico'][$method] ?? '';

/** Campo escolhido pela busca padrão: código oculto + texto + botões de buscar e remover. */
$busca = function (string $campo, string $rotulo, string $placeholder, string $ajuda = '', string $classe = '') use ($leitura) {
    $botoes = $leitura ? '' : '<div class="input-group-append">'
        . '<button type="button" class="btn btn-outline-secondary btn-buscar" data-campo="' . $campo . '" title="Buscar"><i class="fas fa-search"></i></button>'
        . '<button type="button" class="btn btn-outline-secondary btn-limpar" data-campo="' . $campo . '" title="Remover seleção"><i class="fas fa-times"></i></button>'
        . '</div>';
    return '<div class="form-group">'
        . '<label for="' . $campo . '_texto"' . ($classe ? ' class="' . $classe . '"' : '') . '>' . esc($rotulo) . '</label>'
        . '<input type="hidden" id="' . $campo . '" value="0">'
        . '<div class="input-group"><input type="text" class="form-control campo-busca" id="' . $campo . '_texto" data-campo="' . $campo . '" readonly placeholder="' . esc($placeholder, 'attr') . '"' . ($leitura ? ' disabled' : '') . '>' . $botoes . '</div>'
        . ($ajuda ? '<div class="ajuda">' . esc($ajuda) . '</div>' : '')
        . '</div>';
};
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
            </div>
            <div class="custom-control custom-switch">
                <input type="checkbox" class="custom-control-input" id="ativo" checked <?= $bloqueio ?>>
                <label class="custom-control-label" for="ativo">Periódico ativo</label>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <?php if (isset($id)): ?>
                <input type="hidden" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Identificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12">
                            <div class="form-group">
                                <label for="nome" class="obrigatorio">Periódico</label>
                                <input type="text" class="form-control" id="nome" maxlength="255" autocomplete="off" placeholder="Nome da publicação" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="tipo_id" class="obrigatorio">Tipo de periódico</label>
                                <select class="form-control" id="tipo_id" <?= $bloqueio ?>><option value="">Carregando...</option></select>
                                <div class="ajuda">Cadastrados em Editora &gt; Cadastro &gt; Tipos de periódico.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="periodicidade_id" class="obrigatorio">Periodicidade</label>
                                <select class="form-control" id="periodicidade_id" <?= $bloqueio ?>><option value="">Carregando...</option></select>
                                <div class="ajuda">De quanto em quanto tempo sai uma edição.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Publicação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6">
                            <?= $busca('editor_id', 'Editor responsável', 'Buscar colaborador') ?>
                        </div>
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="dia_publicacao">Dia de publicação</label>
                                <input type="number" class="form-control" id="dia_publicacao" min="1" max="31" step="1" inputmode="numeric" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="valor_exemplar">Valor do exemplar</label>
                                <input type="text" class="form-control text-right" id="valor_exemplar" inputmode="decimal" placeholder="0,00" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="data_inicio">Data de início</label>
                                <input type="date" class="form-control" id="data_inicio" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="data_fim">Data final</label>
                                <input type="date" class="form-control" id="data_fim" <?= $bloqueio ?>>
                                <div class="campo-alerta d-none" id="alerta_data_fim">A data final é anterior à de início.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                    <h2 class="card-title">Assinaturas <small class="text-muted ml-1" id="planos_qtd"></small></h2>
                    <div class="custom-control custom-switch">
                        <input type="checkbox" class="custom-control-input" id="permitir_assinaturas" <?= $bloqueio ?>>
                        <label class="custom-control-label" for="permitir_assinaturas">Permitir assinaturas</label>
                    </div>
                </div>
                <div class="card-body pb-1">
                    <p class="ajuda" id="assinaturas_desligadas">Marque "Permitir assinaturas" para vender o periódico por assinatura. Os planos gravados antes ficam guardados.</p>
                    <div id="area_planos" class="d-none">
                        <p class="ajuda">Cada plano combina a tabela de preço, a periodicidade da cobrança, a mídia e a quantidade de edições. Ao menos um plano é obrigatório.</p>
                        <p class="text-muted mb-2 d-none" id="planos_vazio">Nenhum plano de assinatura.</p>
                        <div id="lista_planos"></div>
                        <?php if (!$leitura): ?>
                            <button type="button" class="btn btn-sm btn-outline-primary mb-3" id="btn_add_plano"><i class="fas fa-plus mr-1"></i> Adicionar plano</button>
                        <?php endif ?>
                    </div>
                </div>
            </div>

            <div class="secoes-recolhiveis">
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_servico" role="button" aria-expanded="false" aria-controls="secao_servico">
                            <span>Periódico como serviço <small class="d-none d-md-inline">· vender o periódico como um serviço, sem edições</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_servico" class="collapse">
                        <div class="card-body pb-1">
                            <div class="custom-control custom-switch mb-3">
                                <input type="checkbox" class="custom-control-input" id="definir_como_servico" <?= $bloqueio ?>>
                                <label class="custom-control-label" for="definir_como_servico">Definir o periódico como serviço</label>
                                <div class="ajuda">Periódico definido como serviço não gera edições.</div>
                            </div>
                            <div class="row" id="campos_servico">
                                <div class="col-12 col-md-8">
                                    <?= $busca('servico_id', 'Serviço', 'Buscar serviço', '', 'obrigatorio') ?>
                                </div>
                                <div class="col-12 col-md-4">
                                    <div class="form-group">
                                        <label for="valor_servico">Valor do serviço</label>
                                        <input type="text" class="form-control text-right" id="valor_servico" inputmode="decimal" placeholder="0,00" <?= $bloqueio ?>>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <?php if ($method != 'create'): ?>
                    <div class="card">
                        <div class="card-header">
                            <a data-toggle="collapse" href="#secao_uso" role="button" aria-expanded="false" aria-controls="secao_uso">
                                <span>Edições e uso <small class="d-none d-md-inline">· últimas edições e onde o periódico é usado</small></span>
                                <i class="fas fa-angle-down"></i>
                            </a>
                        </div>
                        <div id="secao_uso" class="collapse">
                            <div class="card-body">
                                <p class="ajuda mb-2" id="uso_texto">Carregando...</p>
                                <div id="lista_edicoes"></div>
                            </div>
                        </div>
                    </div>
                    <?= $this->include('includes/historico_alteracoes') ?>
                <?php endif ?>
            </div>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/periodicals') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('403.03') ?> href="<?= base_url('general/periodicals/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/periodicals') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
