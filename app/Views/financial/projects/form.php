<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo projeto', 'edit' => 'Editar projeto', 'view' => 'Projeto'][$method] ?? 'Projeto';

/** Campo escolhido pela busca padrão: código oculto + texto + botões de buscar e remover. */
$busca = function (string $campo, string $rotulo, string $placeholder, string $ajuda = '') use ($leitura) {
    $botoes = $leitura ? '' : '<div class="input-group-append">'
        . '<button type="button" class="btn btn-outline-secondary btn-buscar" data-campo="' . $campo . '" title="Buscar"><i class="fas fa-search"></i></button>'
        . '<button type="button" class="btn btn-outline-secondary btn-limpar" data-campo="' . $campo . '" title="Remover seleção"><i class="fas fa-times"></i></button>'
        . '</div>';
    return '<div class="form-group">'
        . '<label for="' . $campo . '_texto" id="' . $campo . '_rotulo">' . esc($rotulo) . '</label>'
        . '<input type="hidden" id="' . $campo . '" name="' . $campo . '">'
        . '<div class="input-group"><input type="text" class="form-control campo-busca" id="' . $campo . '_texto" data-campo="' . $campo . '" readonly placeholder="' . esc($placeholder, 'attr') . '"' . ($leitura ? ' disabled' : '') . '>' . $botoes . '</div>'
        . ($ajuda ? '<div class="ajuda">' . esc($ajuda) . '</div>' : '')
        . '</div>';
};
$data = function (string $campo, string $rotulo) use ($bloqueio) {
    return '<div class="form-group"><label for="' . $campo . '">' . esc($rotulo) . '</label>'
        . '<input type="date" class="form-control" id="' . $campo . '" name="' . $campo . '" ' . $bloqueio . '></div>';
};
$numero = function (string $campo, string $rotulo, string $passo = '0.01', string $minimo = '0') use ($bloqueio) {
    return '<div class="form-group mb-2"><label for="' . $campo . '">' . esc($rotulo) . '</label>'
        . '<input type="number" class="form-control" id="' . $campo . '" name="' . $campo . '" step="' . $passo . '"' . ($minimo !== '' ? ' min="' . $minimo . '"' : '') . ' inputmode="decimal" ' . $bloqueio . '></div>';
};
/** Seção recolhível (card) com o resumo ao lado do título. */
$secao = function (string $id, string $tituloSecao, string $resumo) {
    return '<div class="card-header"><a data-toggle="collapse" href="#' . $id . '" role="button" aria-expanded="false" aria-controls="' . $id . '">'
        . '<span>' . esc($tituloSecao) . ' <small id="' . $id . '_resumo">· ' . esc($resumo) . '</small></span><i class="fas fa-angle-down"></i></a></div>';
};
/** Lista vinculada ao projeto (interessados, clientes, cidades): itens + botão de incluir. */
$lista = function (string $nome, string $botao, string $vazio, string $ajuda) use ($leitura) {
    return '<p class="text-muted mb-2" id="' . $nome . '_vazio">' . esc($vazio) . '</p>'
        . '<ul class="list-group mb-2" id="lista_' . $nome . '"></ul>'
        . ($leitura ? '' : '<button type="button" class="btn btn-outline-primary btn-sm btn-incluir" data-lista="' . $nome . '"><i class="fas fa-plus mr-1"></i> ' . esc($botao) . '</button>'
            . '<div class="ajuda">' . esc($ajuda) . '</div>');
};
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
                <p>Projetos (obras): planejamento, interessados, clientes, cidades e acompanhamento</p>
            </div>
            <div class="d-flex flex-wrap" style="gap: .25rem 1.25rem">
                <div class="custom-control custom-switch">
                    <input type="checkbox" class="custom-control-input" id="ativo" name="ativo" checked <?= $bloqueio ?>>
                    <label class="custom-control-label" for="ativo">Projeto ativo</label>
                </div>
                <!-- Modelo de projeto (1023.06): sem a permissão o clique mostra o aviso; some só se a base ainda não tem os modelos -->
                <div class="custom-control custom-switch d-none" id="modelo_grupo" <?= $leitura ? '' : bloqueio_permissao('1023.06') ?>
                    title="Modelo de projeto: fica fora das listagens e serve de base para novos projetos">
                    <input type="checkbox" class="custom-control-input" id="modelo" name="modelo" <?= $bloqueio ?>>
                    <label class="custom-control-label" for="modelo">Modelo de projeto</label>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="content tela" data-rota="<?= esc($rota, 'attr') ?>">
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="alert alert-info d-none" id="aviso_modelo" role="status">
                <i class="fas fa-clone mr-1"></i>
                <strong>Modelo de projeto.</strong> Não aparece na listagem de projetos nem nas buscas das outras telas (use "Modelos" no filtro da listagem).
                Para usá-lo, abra "Mais ações" &gt; "Novo projeto a partir deste modelo": as atividades, tarefas, dependências e pessoas são copiadas com os prazos contados a partir da data de início escolhida.
            </div>
            <div class="alert alert-light border d-none" id="aviso_origem_modelo" role="status">
                <i class="fas fa-clone mr-1 text-muted"></i> Criado a partir do modelo <a href="#" id="link_origem_modelo"></a>.
            </div>

            <div class="alert alert-warning d-none" id="aviso_sem_status" role="alert">
                <i class="fas fa-exclamation-triangle mr-1"></i>
                <strong>Não há status de projeto cadastrado.</strong> O status é obrigatório: cadastre um em
                <a href="<?= base_url('general/status') ?>">Cadastros &gt; Status</a> marcando "Projetos" (em "Outros módulos") e volte para gravar o projeto.
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Dados principais</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-8">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" class="form-control" id="descricao" name="descricao" maxlength="100" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Nome da obra ou do projeto, até 100 caracteres. Não pode repetir a de outro projeto. Aparece nas contas a pagar, nas alçadas de aprovação e nos relatórios.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="status_id" class="obrigatorio">Status</label>
                                <select class="form-control" id="status_id" name="status_id" <?= $bloqueio ?>>
                                    <option value="">Carregando...</option>
                                </select>
                                <div class="ajuda">Etapa em que o projeto está. A lista traz os status marcados como "Projetos" em Cadastros &gt; Status.</div>
                            </div>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-12 col-md-4">
                            <?= $busca('cliente_id', 'Cliente', 'Sem cliente', 'Cliente para quem a obra é feita (opcional).') ?>
                        </div>
                        <div class="col-12 col-md-4">
                            <?= $busca('responsavel_id', 'Responsável', 'Sem responsável', 'Colaborador responsável pelo projeto.') ?>
                        </div>
                        <div class="col-12 col-md-4">
                            <?= $busca('centro_custo_id', 'Centro de custo', 'Sem centro de custo', 'Centro de custo do projeto (opcional).') ?>
                        </div>
                    </div>
                    <?php if ($method != 'create'): ?>
                        <div class="form-group">
                            <label>Em uso</label>
                            <div class="form-control-plaintext py-0" id="uso">—</div>
                        </div>
                    <?php endif ?>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Prazos</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-6 col-md-3"><?= $data('data_inicio_estimado', 'Início estimado') ?></div>
                        <div class="col-6 col-md-3"><?= $data('data_fim_estimado', 'Fim estimado') ?></div>
                        <div class="col-6 col-md-3"><?= $data('data_inicio_real', 'Início real') ?></div>
                        <div class="col-6 col-md-3"><?= $data('data_fim_real', 'Fim real') ?></div>
                    </div>
                    <div class="ajuda mb-3">O fim não pode ser antes do início. Deixe o fim real em branco enquanto o projeto estiver em andamento.</div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Implantação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-6 col-md-3"><?= $data('data_visita_tecnica', 'Visita técnica (VT)') ?></div>
                        <div class="col-6 col-md-3"><?= $data('data_survey', 'Survey') ?></div>
                        <div class="col-6 col-md-3"><?= $data('data_projeto', 'Projeto concluído') ?></div>
                    </div>
                    <div class="ajuda mb-3">Datas em que a visita técnica, o survey (levantamento no local) e o projeto foram feitos. Em branco = ainda não feito. Valem para todos os pedidos ligados a este projeto e aparecem na Previsão de carregamento do PPCP.</div>
                </div>
            </div>

            <?= $this->include('includes/campo_projuris') ?>

            <div class="secoes-recolhiveis">
                <div class="card">
                    <?= $secao('secao_planejamento', 'Planejamento', 'esforço, custo e receita estimados × reais') ?>
                    <div id="secao_planejamento" class="collapse">
                        <div class="card-body">
                            <div class="row">
                                <div class="col-12 col-lg-7">
                                    <div class="row">
                                        <div class="col-6"><?= $numero('esforco_estimado', 'Esforço estimado (horas)') ?></div>
                                        <div class="col-6"><?= $numero('esforco_real', 'Esforço real (horas)') ?></div>
                                        <div class="col-6"><?= $numero('custo_estimado', 'Custo estimado (R$)') ?></div>
                                        <div class="col-6"><?= $numero('custo_real', 'Custo real (R$)') ?></div>
                                        <div class="col-6"><?= $numero('receita_estimada', 'Receita estimada (%)', '0.01', '') ?></div>
                                        <div class="col-6"><?= $numero('receita_real', 'Receita real (%)', '0.01', '') ?></div>
                                    </div>
                                    <div class="ajuda mb-3">Valores digitados, como no SAX desktop. O realizado ao lado é calculado e não é gravado.</div>
                                </div>
                                <div class="col-12 col-lg-5">
                                    <label class="d-block">Realizado <small class="text-muted">(calculado, só leitura)</small></label>
                                    <div id="realizado" class="mb-2">
                                        <p class="text-muted mb-0"><?= $method == 'create' ? 'Aparece depois de gravar, com as contas a pagar e a receber lançadas para o projeto.' : 'Carregando...' ?></p>
                                    </div>
                                    <div class="ajuda">Contas a pagar e a receber com este projeto, só das empresas liberadas para você: pago/recebido = títulos com valor pago.</div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="card">
                    <?= $secao('secao_textos', 'Textos', 'justificativa, premissas e restrições') ?>
                    <div id="secao_textos" class="collapse">
                        <div class="card-body">
                            <?php foreach (['justificativa' => 'Justificativa', 'premissas' => 'Premissas', 'restricoes' => 'Restrições'] as $campo => $rotulo): ?>
                                <div class="form-group">
                                    <label for="<?= $campo ?>"><?= $rotulo ?></label>
                                    <textarea class="form-control" id="<?= $campo ?>" name="<?= $campo ?>" rows="4" <?= $bloqueio ?>></textarea>
                                    <div class="campo-alerta text-warning d-none" id="<?= $campo ?>_formatado">
                                        <i class="fas fa-exclamation-triangle mr-1"></i>Este texto foi gravado com formatação no SAX desktop (negrito, cores, listas...). Aqui ele aparece como texto simples; se for alterado, a formatação se perde.
                                    </div>
                                </div>
                            <?php endforeach ?>
                        </div>
                    </div>
                </div>

                <div class="card">
                    <?= $secao('secao_outras', 'Outras informações', 'fornecedor, grupos, estimativas e aprovação') ?>
                    <div id="secao_outras" class="collapse">
                        <div class="card-body pb-1">
                            <div class="row">
                                <div class="col-12 col-md-4"><?= $busca('fornecedor_id', 'Fornecedor', 'Sem fornecedor', 'Fornecedor principal do projeto (opcional).') ?></div>
                                <div class="col-12 col-md-4"><?= $busca('grupo_cliente_id', 'Grupo de clientes', 'Sem grupo', 'Rede ou grupo de clientes do projeto.') ?></div>
                                <div class="col-12 col-md-4"><?= $busca('grupo_produto_id', 'Grupo de produtos', 'Sem grupo', 'Grupo de produtos do projeto.') ?></div>
                            </div>
                            <div class="row">
                                <div class="col-6 col-md-3"><?= $numero('qtde_clientes_estimado', 'Clientes estimados', '1') ?></div>
                                <div class="col-6 col-md-3"><?= $numero('faturamento_estimado', 'Faturamento estimado (R$)') ?></div>
                                <div class="col-6 col-md-3"><?= $data('data_aprovacao', 'Aprovação/assinatura') ?></div>
                                <div class="col-6 col-md-3">
                                    <div class="form-group">
                                        <label for="simulador_texto">Simulador</label>
                                        <input type="text" class="form-control" id="simulador_texto" readonly disabled placeholder="Sem simulador">
                                        <div class="ajuda">Só leitura: a simulação é feita no SAX desktop.</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="card">
                    <?= $secao('secao_interessados', 'Interessados', 'nenhum') ?>
                    <div id="secao_interessados" class="collapse">
                        <div class="card-body">
                            <?= $lista('interessados', 'Incluir interessado', 'Nenhum interessado no projeto.', 'Colaboradores que acompanham o projeto. O mesmo colaborador não entra duas vezes.') ?>
                        </div>
                    </div>
                </div>

                <div class="card">
                    <?= $secao('secao_clientes_vinculados', 'Clientes vinculados', 'nenhum') ?>
                    <div id="secao_clientes_vinculados" class="collapse">
                        <div class="card-body">
                            <?= $lista('clientes_vinculados', 'Incluir cliente', 'Nenhum cliente vinculado.', 'Clientes atendidos pelo projeto, além do cliente principal. O mesmo cliente não entra duas vezes.') ?>
                        </div>
                    </div>
                </div>

                <div class="card">
                    <?= $secao('secao_cidades', 'Cidades', 'nenhuma') ?>
                    <div id="secao_cidades" class="collapse">
                        <div class="card-body">
                            <?= $lista('cidades', 'Incluir cidade', 'Nenhuma cidade no projeto.', 'Cidades atendidas pelo projeto, do cadastro de localidades. A mesma cidade não entra duas vezes.') ?>
                            <div class="ajuda d-none" id="cidades_regra">Pelos Parâmetros do sistema, uma cidade só pode estar em um projeto: a gravação avisa se ela já estiver em outro.</div>
                        </div>
                    </div>
                </div>

                <div class="card">
                    <?= $secao('secao_observacao', 'Observação', 'anotações sobre o projeto') ?>
                    <div id="secao_observacao" class="collapse">
                        <div class="card-body">
                            <div class="form-group mb-1">
                                <label for="observacao" class="sr-only">Observação</label>
                                <textarea class="form-control" id="observacao" name="observacao" rows="4" <?= $bloqueio ?>></textarea>
                                <div class="ajuda">É a mesma observação da aba "Descrição" do cadastro de projetos do SAX desktop.</div>
                            </div>
                        </div>
                    </div>
                </div>
                <?php if ($method != 'create'): ?>
                    <div class="card">
                        <?= $secao('secao_atividades', 'Atividades do projeto', 'etapas do projeto') ?>
                        <div id="secao_atividades" class="collapse">
                            <div class="card-body">
                                <ul class="list-unstyled mb-2" id="lista_atividades"><li class="text-muted">Carregando...</li></ul>
                                <div>
                                    <a <?= bloqueio_permissao('1033.01') ?> href="<?= base_url(\App\Controllers\Financial\Projects::rota('project_activities') . '?projeto=' . $id) ?>" class="btn btn-outline-secondary btn-sm mr-2 mb-1"><i class="fas fa-list mr-1"></i> Ver todas</a>
                                    <a <?= bloqueio_permissao('1033.02') ?> href="<?= base_url(\App\Controllers\Financial\Projects::rota('project_activities') . '/create?projeto=' . $id) ?>" class="btn btn-outline-primary btn-sm mb-1"><i class="fas fa-plus mr-1"></i> Nova atividade</a>
                                </div>
                            </div>
                        </div>
                    </div>
                    <?= $this->include('includes/historico_alteracoes') ?>
                <?php endif ?>
            </div>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url($rota) ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a href="<?= base_url('project/project_panel?projeto=' . $id) ?>" class="btn btn-outline-secondary"><i class="fas fa-chart-line mr-1"></i> Painel do projeto</a>
                    <a <?= bloqueio_permissao('1023.03') ?> href="<?= base_url($rota . '/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url($rota) ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
