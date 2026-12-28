<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova tarefa', 'edit' => 'Editar tarefa', 'view' => 'Tarefa'][$method] ?? 'Tarefa';

/** Campo escolhido pela busca padrão: código oculto + texto + botões de buscar e remover. */
$busca = function (string $campo, string $rotulo, string $placeholder, string $ajuda = '', bool $obrigatorio = false) use ($leitura) {
    $botoes = $leitura ? '' : '<div class="input-group-append">'
        . '<button type="button" class="btn btn-outline-secondary btn-buscar" data-campo="' . $campo . '" title="Buscar" aria-label="Buscar ' . esc($rotulo, 'attr') . '"><i class="fas fa-search"></i></button>'
        . '<button type="button" class="btn btn-outline-secondary btn-limpar" data-campo="' . $campo . '" title="Remover seleção" aria-label="Remover ' . esc($rotulo, 'attr') . '"><i class="fas fa-times"></i></button>'
        . '</div>';
    return '<div class="form-group" id="grupo_' . $campo . '">'
        . '<label for="' . $campo . '_texto"' . ($obrigatorio ? ' class="obrigatorio"' : '') . '>' . esc($rotulo) . '</label>'
        . '<input type="hidden" id="' . $campo . '" name="' . $campo . '">'
        . '<div class="input-group"><input type="text" class="form-control campo-busca" id="' . $campo . '_texto" data-campo="' . $campo . '" readonly placeholder="' . esc($leitura ? '' : $placeholder, 'attr') . '"' . ($leitura ? ' disabled' : '') . '>' . $botoes . '</div>'
        . ($ajuda ? '<div class="ajuda">' . esc($ajuda) . '</div>' : '')
        . '</div>';
};
$data = function (string $campo, string $rotulo) use ($bloqueio) {
    return '<div class="form-group" id="grupo_' . $campo . '"><label for="' . $campo . '">' . esc($rotulo) . '</label>'
        . '<input type="date" class="form-control" id="' . $campo . '" name="' . $campo . '" ' . $bloqueio . '></div>';
};
$numero = function (string $campo, string $rotulo, string $placeholder) use ($bloqueio, $leitura) {
    return '<div class="form-group" id="grupo_' . $campo . '"><label for="' . $campo . '">' . esc($rotulo) . '</label>'
        . '<input type="text" class="form-control text-right" id="' . $campo . '" name="' . $campo . '" inputmode="decimal" autocomplete="off" placeholder="' . esc($leitura ? '' : $placeholder, 'attr') . '" ' . $bloqueio . '></div>';
};
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
                <div id="selos_tarefa" class="mt-1"></div>
            </div>
            <div class="tela-acoes" id="acoes_tarefa"></div>
        </div>
    </div>
</div>

<div class="content tela" data-modo="<?= esc($method, 'attr') ?>"
    <?= bloqueio_permissao('1045.03', 'data-aviso-alterar') ?>
    <?= bloqueio_permissao('1045.02', 'data-aviso-novo') ?>
    <?= bloqueio_permissao('1023.01', 'data-aviso-projeto') ?>
    <?= bloqueio_permissao('1046.01', 'data-aviso-proprias') ?>
    <?= bloqueio_permissao('1046.04', 'data-aviso-custo') ?>>
    <div class="container-fluid">
        <?php // Dono que não é projeto (oportunidade, lead, recebimento ou pagamento): data-<dono> na inclusão; data-voltar leva de volta a ele ao salvar ?>
        <form id="form-cadastro" novalidate onsubmit="return false" data-pai="<?= esc($pai ?? '') ?>" data-projeto="<?= esc($projeto ?? '') ?>"
            data-oportunidade="<?= esc($oportunidade ?? '') ?>" data-lead="<?= esc($lead ?? '') ?>" data-recebimento="<?= esc($recebimento ?? '') ?>" data-pagamento="<?= esc($pagamento ?? '') ?>" data-voltar="<?= esc($voltar ?? '', 'attr') ?>">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
                <input type="hidden" id="versao">
            <?php endif ?>

            <div class="alert alert-info d-none" id="aviso_mae" role="status">
                <i class="fas fa-sitemap mr-1"></i> Esta tarefa tem subtarefas: o previsto, as horas e o % concluído são calculados a partir delas.
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Identificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-8">
                            <div class="form-group">
                                <label for="titulo" class="obrigatorio">Título</label>
                                <input type="text" class="form-control" id="titulo" name="titulo" maxlength="200" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">O que precisa ser feito, em poucas palavras (até 200 caracteres).</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-4 so-projeto">
                            <div class="form-group">
                                <label for="tipo">Tipo</label>
                                <select class="form-control" id="tipo" name="tipo" data-segmentos <?= $bloqueio ?>>
                                    <option value="T">Tarefa</option>
                                    <option value="M">Marco</option>
                                </select>
                                <div class="ajuda">Marco é uma data importante do projeto (entrega, aprovação), sem horas nem subtarefas.</div>
                            </div>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-12 col-md-8 d-none" id="grupo_oportunidade">
                            <div class="form-group">
                                <label for="oportunidade_texto">Oportunidade</label>
                                <div class="input-group">
                                    <input type="text" class="form-control" id="oportunidade_texto" readonly disabled>
                                    <div class="input-group-append">
                                        <a class="btn btn-outline-secondary" id="link_oportunidade" href="#" title="Abrir a oportunidade" aria-label="Abrir a oportunidade"><i class="fas fa-external-link-alt"></i></a>
                                    </div>
                                </div>
                                <div class="ajuda" id="ajuda_oportunidade">Tarefa da oportunidade do CRM: quem pode alterar a oportunidade cria e altera as tarefas dela. Sem atividade, predecessoras, horas e portal do cliente (só nas tarefas de projeto).</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-4 so-projeto">
                            <?= $busca('projeto_id', 'Projeto', 'Escolha o projeto', 'Só projetos ativos de que você participa.', true) ?>
                        </div>
                        <div class="col-12 col-md-4 so-projeto">
                            <?= $busca('atividade_id', 'Atividade (fase)', 'Sem atividade', 'Fase do projeto (cadastro de atividades), opcional.') ?>
                        </div>
                        <div class="col-12 col-md-4">
                            <?= $busca('pai_id', 'Tarefa-mãe', 'Nenhuma (tarefa principal)', 'Escolha para que esta seja uma subtarefa (até 3 níveis). Projeto e atividade vêm da tarefa-mãe.') ?>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="descricao">Descrição</label>
                        <textarea class="form-control" id="descricao" name="descricao" rows="4" <?= $bloqueio ?>></textarea>
                        <div class="ajuda">Detalhes, critérios de aceite e orientações para quem vai executar.</div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Pessoas</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6">
                            <?= $busca('responsavel_id', 'Responsável', 'Sem responsável', 'Quem responde pela tarefa: recebe o aviso no sino e pode concluí-la.') ?>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-12 col-lg-7">
                            <div class="form-group">
                                <label>Auxiliares</label>
                                <div id="lista_auxiliares" class="mb-2"></div>
                                <?php if (!$leitura): ?>
                                    <button type="button" class="btn btn-sm btn-outline-secondary" id="btnIncluirAuxiliar"><i class="fas fa-user-plus mr-1"></i> Incluir auxiliar</button>
                                <?php endif ?>
                                <div class="ajuda">Ajudam a executar a tarefa e podem atualizá-la (exceto concluir ou cancelar). Informe as horas reservadas de cada um, se quiser.</div>
                            </div>
                        </div>
                        <div class="col-12 col-lg-5">
                            <div class="form-group">
                                <label>Interessados</label>
                                <div id="lista_interessados" class="mb-2"></div>
                                <?php if (!$leitura): ?>
                                    <button type="button" class="btn btn-sm btn-outline-secondary" id="btnIncluirInteressado"><i class="fas fa-user-plus mr-1"></i> Incluir interessado</button>
                                <?php endif ?>
                                <div class="ajuda">Acompanham a tarefa: veem e recebem os avisos, sem alterar.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Prazos e esforço</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-6 col-md-3"><?= $data('inicio_previsto', 'Início previsto') ?></div>
                        <div class="col-6 col-md-3"><?= $data('fim_previsto', 'Fim previsto') ?></div>
                        <div class="col-6 col-md-3"><?= $data('inicio_real', 'Início real') ?></div>
                        <div class="col-6 col-md-3"><?= $data('fim_real', 'Fim real') ?></div>
                    </div>
                    <div class="row">
                        <div class="col-6 col-md-3"><?= $numero('horas_previstas', 'Horas previstas', '0') ?></div>
                        <div class="col-6 col-md-3"><?= $numero('percentual', 'Concluído (%)', '0') ?></div>
                    </div>
                    <div class="ajuda mb-3" id="ajuda_prazos">O fim não pode ser antes do início. Ao iniciar, o início real é preenchido com a data de hoje; ao concluir, o fim real e 100%.</div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Situação e prioridade</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="situacao">Situação</label>
                                <select class="form-control" id="situacao" name="situacao" <?= $bloqueio ?>>
                                    <?php foreach ($situacoes as $codigo => $nome): ?>
                                        <option value="<?= $codigo ?>"><?= esc($nome) ?></option>
                                    <?php endforeach ?>
                                </select>
                                <div class="ajuda">Use "Impedida" quando a tarefa estiver parada por algum motivo (anote o motivo na descrição). Só o responsável, quem criou a tarefa ou o responsável do projeto conclui ou cancela.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="prioridade">Prioridade</label>
                                <select class="form-control" id="prioridade" name="prioridade" data-segmentos <?= $bloqueio ?>>
                                    <?php foreach ($prioridades as $codigo => $nome): ?>
                                        <option value="<?= $codigo ?>" <?= $codigo == 2 ? 'selected' : '' ?>><?= esc($nome) ?></option>
                                    <?php endforeach ?>
                                </select>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <?php // Portal do cliente (etapa 7a): o que o cliente vê pelo link do Painel do projeto e o pedido de aprovação ?>
            <div class="card so-projeto" id="card_portal_cliente">
                <div class="card-header"><h2 class="card-title">Portal do cliente</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <div class="custom-control custom-switch">
                                    <input type="checkbox" class="custom-control-input" id="visivel_cliente" name="visivel_cliente" <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="visivel_cliente">Visível ao cliente</label>
                                </div>
                                <div class="ajuda">A tarefa aparece no portal do cliente (título, situação, datas e andamento; a descrição, as horas e os valores nunca aparecem).</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6" id="grupo_pede_aprovacao">
                            <div class="form-group">
                                <div class="custom-control custom-switch">
                                    <input type="checkbox" class="custom-control-input" id="pede_aprovacao" name="pede_aprovacao" <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="pede_aprovacao">Pede aprovação do cliente</label>
                                </div>
                                <div class="ajuda">Quando a tarefa estiver "Em revisão", o cliente aprova ou pede ajuste pelo portal (o pedido de ajuste volta a tarefa para "Em andamento"). Exige "Visível ao cliente".</div>
                                <div class="small mt-1" id="situacao_aprovacao"></div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card so-projeto" id="card_dependencias">
                <div class="card-header"><h2 class="card-title">Dependências</h2></div>
                <div class="card-body pb-1">
                    <div class="form-group">
                        <label>Predecessoras <small class="text-muted">· tarefas que precisam andar antes desta</small></label>
                        <div id="lista_predecessoras" class="mb-2"></div>
                        <?php if (!$leitura): ?>
                            <button type="button" class="btn btn-sm btn-outline-secondary" id="btnIncluirPredecessora"><i class="fas fa-link mr-1"></i> Incluir predecessora</button>
                        <?php endif ?>
                        <div class="ajuda">Só tarefas do mesmo projeto, sem formar ciclo. "Término → início": esta começa quando a outra termina (a mais comum). A defasagem soma (ou, negativa, antecipa) dias. Quando a predecessora é concluída, o responsável desta recebe o aviso de que ela está liberada.</div>
                    </div>
                    <div id="bloco_sucessoras" class="form-group d-none">
                        <label>Sucessoras <small class="text-muted">· tarefas que esperam por esta</small></label>
                        <div id="lista_sucessoras"></div>
                    </div>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="card linha-tempo" id="secao_linha_tempo">
                    <div class="card-header d-flex align-items-center flex-wrap">
                        <h2 class="card-title mb-0 mr-auto">Linha do tempo <small class="text-muted" id="lt_resumo"></small></h2>
                        <select id="lt_filtro" class="form-control form-control-sm lt-filtro" aria-label="Mostrar na linha do tempo" data-segmentos>
                            <option value="">Tudo</option>
                            <option value="C">Comentários</option>
                            <option value="E">Eventos</option>
                        </select>
                    </div>
                    <div class="card-body">
                        <div class="lt-novo" id="lt_novo">
                            <label for="lt_texto" class="sr-only">Comentário</label>
                            <div class="position-relative">
                                <textarea id="lt_texto" class="form-control" rows="3" maxlength="5000" placeholder="Escreva um comentário. Use @ para mencionar alguém do projeto."></textarea>
                                <div class="dropdown-menu lt-sugestoes" id="lt_sugestoes"></div>
                            </div>
                            <div class="lt-arquivos-novos" id="lt_arquivos"></div>
                            <div class="lt-novo-acoes">
                                <button type="button" class="btn btn-outline-secondary btn-sm" id="lt_anexar"><i class="fas fa-paperclip mr-1"></i>Anexar</button>
                                <button type="button" class="btn btn-outline-secondary btn-sm d-md-none" id="lt_foto"><i class="fas fa-camera mr-1"></i>Tirar foto</button>
                                <input type="file" id="lt_arquivo" class="d-none" multiple>
                                <input type="file" id="lt_camera" class="d-none" accept="image/*" capture="environment">
                                <div class="custom-control custom-checkbox lt-visivel-cliente" title="O comentário e os arquivos dele aparecem no portal do cliente (exige a tarefa visível ao cliente)">
                                    <input type="checkbox" class="custom-control-input" id="lt_visivel_cliente">
                                    <label class="custom-control-label small" for="lt_visivel_cliente">Visível ao cliente</label>
                                </div>
                                <span class="ajuda d-none d-md-inline mr-auto">**negrito**, _itálico_, "- " para lista · arraste ou cole imagens · Ctrl+Enter envia</span>
                                <button type="button" class="btn btn-primary btn-sm ml-auto" id="lt_enviar"><i class="fas fa-paper-plane mr-1"></i>Comentar</button>
                            </div>
                        </div>
                        <div id="lt_lista" class="lt-lista"><span class="text-muted">Carregando…</span></div>
                    </div>
                </div>
            <?php endif ?>

            <div class="secoes-recolhiveis">
                <?php if ($method != 'create'): ?>
                    <div class="card">
                        <div class="card-header">
                            <a data-toggle="collapse" href="#secao_subtarefas" role="button" aria-expanded="false" aria-controls="secao_subtarefas">
                                <span>Subtarefas <small class="text-muted" id="resumo_subtarefas"></small></span>
                                <i class="fas fa-angle-down"></i>
                            </a>
                        </div>
                        <div id="secao_subtarefas" class="collapse">
                            <div class="card-body">
                                <div id="lista_subtarefas"></div>
                                <a <?= bloqueio_permissao('1045.02') ?> href="<?= base_url('project/tasks/create?pai=' . (int) ($id ?? 0)) ?>" class="btn btn-sm btn-outline-secondary mt-2" id="btnNovaSubtarefa"><i class="fas fa-level-down-alt mr-1"></i> Nova subtarefa</a>
                            </div>
                        </div>
                    </div>
                    <div class="card so-projeto" id="card_horas">
                        <div class="card-header">
                            <a data-toggle="collapse" href="#secao_horas" role="button" aria-expanded="false" aria-controls="secao_horas">
                                <span>Horas <small class="text-muted" id="resumo_horas"></small></span>
                                <i class="fas fa-angle-down"></i>
                            </a>
                        </div>
                        <div id="secao_horas" class="collapse">
                            <div class="card-body">
                                <div id="horas_totais" class="horas-totais horas-totais-tarefa"></div>
                                <div id="lista_horas"><span class="text-muted">Carregando…</span></div>
                                <div class="d-flex flex-wrap mt-2" style="gap:.5rem">
                                    <button type="button" class="btn btn-sm btn-outline-secondary" id="btnLancarHorasTarefa"><i class="fas fa-plus mr-1"></i> Lançar horas</button>
                                    <button type="button" class="btn btn-sm btn-outline-secondary" id="btnCronometroTarefa"><i class="fas fa-stopwatch mr-1"></i> Iniciar cronômetro</button>
                                </div>
                            </div>
                        </div>
                    </div>
                    <?= $this->include('includes/historico_alteracoes') ?>
                <?php endif ?>
            </div>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('project/tasks') ?>" class="btn btn-outline-secondary btn-voltar"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('1045.03') ?> href="<?= base_url('project/tasks/edit/' . (int) $id) ?>" class="btn btn-primary" id="btnEditar"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('project/tasks') ?>" class="btn btn-outline-secondary btn-voltar">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->include('includes/modelo_historico') ?>

<?= $this->endSection() ?>
