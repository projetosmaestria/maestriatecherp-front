<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova oportunidade', 'edit' => 'Editar oportunidade', 'view' => 'Oportunidade'][$method] ?? 'Oportunidade';

/** Campo escolhido pela busca padrão: código oculto + texto + botões de buscar e remover. */
$busca = function (string $campo, string $rotulo, string $placeholder, bool $obrigatorio = false, string $ajuda = '', bool $remover = true) use ($leitura) {
    $botoes = $leitura ? '' : '<div class="input-group-append">'
        . '<button type="button" class="btn btn-outline-secondary btn-buscar" data-campo="' . $campo . '" title="Buscar"><i class="fas fa-search"></i></button>'
        . ($remover ? '<button type="button" class="btn btn-outline-secondary btn-limpar" data-campo="' . $campo . '" title="Remover seleção"><i class="fas fa-times"></i></button>' : '')
        . '</div>';
    return '<div class="form-group">'
        . '<label for="' . $campo . '_texto"' . ($obrigatorio ? ' class="obrigatorio"' : '') . '>' . esc($rotulo) . '</label>'
        . '<input type="hidden" id="' . $campo . '" name="' . $campo . '">'
        . '<div class="input-group"><input type="text" class="form-control campo-busca" id="' . $campo . '_texto" data-campo="' . $campo . '" readonly placeholder="' . esc($placeholder, 'attr') . '"' . ($leitura ? ' disabled' : '') . '>' . $botoes . '</div>'
        . ($ajuda ? '<div class="ajuda" id="' . $campo . '_ajuda">' . $ajuda . '</div>' : '')
        . '</div>';
};
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?> <span id="selo_situacao"></span></h1>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('190.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('190.05', 'data-aviso-nota') ?> <?= bloqueio_permissao('017.05', 'data-aviso-gerar') ?>
    <?= bloqueio_permissao('190.08', 'data-aviso-colaborador') ?> <?= bloqueio_permissao('190.09', 'data-aviso-responsavel') ?>
    data-modo="<?= esc($method, 'attr') ?>">
    <div class="container-fluid">
        <div id="aviso_bloqueio" class="alert alert-warning d-none" role="alert"></div>
        <div id="aviso_lead" class="alert alert-info d-none" role="status"></div>
        <form id="form-oportunidade" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <!-- Oportunidade -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Oportunidade</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-6">
                            <?= $busca('cliente', 'Cliente', 'Selecione o cliente', true, '', false) ?>
                        </div>
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="probabilidade" class="obrigatorio">Probabilidade</label>
                                <select id="probabilidade" class="form-control" data-segmentos <?= $bloqueio ?>>
                                    <option value="QUENTE">Quente</option>
                                    <option value="MEDIA">Média</option>
                                    <option value="FRIA">Fria</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-12">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <textarea id="descricao" class="form-control" rows="3" maxlength="20000" placeholder="O que o cliente procura: produto, obra, serviço, prazo..." <?= $bloqueio ?>></textarea>
                                <div class="ajuda d-none" id="descricao_rtf">Este texto foi gravado com formatação pelo SAX desktop: se você não mudar, a formatação é mantida.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-4">
                            <div class="form-group">
                                <label for="estrategia" class="obrigatorio">Estratégia</label>
                                <select id="estrategia" class="form-control" <?= $bloqueio ?>><option value="">Selecione</option></select>
                                <div class="ajuda">Sequência de fases da empresa. Trocar a estratégia volta para a primeira fase dela.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-4">
                            <div class="form-group">
                                <label for="fase" class="obrigatorio">Fase</label>
                                <select id="fase" class="form-control" <?= $bloqueio ?>><option value="">Escolha a estratégia</option></select>
                                <div class="campo-alerta d-none" id="fase_encerra"><i class="fas fa-flag-checkered mr-1"></i>Esta fase encerra a oportunidade: ao salvar, grava o término efetivo e o status de encerramento dos parâmetros do CRM.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-4">
                            <div class="form-group">
                                <label for="status" class="obrigatorio">Status</label>
                                <select id="status" class="form-control" <?= $bloqueio ?>><option value="">Selecione</option></select>
                                <div class="ajuda">Na inclusão, o primeiro status aberto.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-4">
                            <div class="form-group">
                                <label for="evento" class="obrigatorio">Evento</label>
                                <select id="evento" class="form-control" <?= $bloqueio ?>><option value="">Selecione</option></select>
                                <div class="ajuda">Onde surgiu a oportunidade (feira, anúncio, site...). Vem o evento padrão dos parâmetros do CRM da empresa.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-4">
                            <?= $busca('colaborador', 'Colaborador', 'Selecione o colaborador', true, 'Quem atende a oportunidade.', false) ?>
                        </div>
                        <div class="col-12 col-md-6 col-lg-4">
                            <?= $busca('responsavel', 'Responsável', 'Sem responsável', false, 'Opcional; diferente do colaborador.') ?>
                        </div>
                        <div class="col-6 col-md-4 col-lg-3">
                            <div class="form-group">
                                <label for="data_inicio" class="obrigatorio">Início</label>
                                <input type="date" id="data_inicio" class="form-control" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-4 col-lg-3">
                            <div class="form-group">
                                <label for="data_termino" class="obrigatorio">Previsão de término</label>
                                <input type="date" id="data_termino" class="form-control" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-4 col-lg-3 d-none" id="grupo_termino_efetivo">
                            <div class="form-group">
                                <label for="termino_efetivo">Término efetivo</label>
                                <input type="text" id="termino_efetivo" class="form-control" disabled>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Produtos -->
            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                    <h2 class="card-title mb-0">Produtos</h2>
                    <?php if (!$leitura): ?>
                        <div class="d-flex flex-wrap align-items-center" style="gap:.5rem">
                            <label for="tabela_padrao" class="mb-0 small text-muted">Tabela de preço</label>
                            <select id="tabela_padrao" class="form-control form-control-sm" style="width:auto;min-width:12rem"></select>
                            <button type="button" class="btn btn-sm btn-outline-primary" id="btn_add_produto"><i class="fas fa-plus mr-1"></i>Adicionar produto</button>
                        </div>
                    <?php endif ?>
                </div>
                <div class="card-body">
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao mb-0 tabela-itens" id="tabela_produtos">
                            <thead><tr>
                                <th>Produto</th><th style="min-width:9rem">Tabela</th><th style="min-width:6rem">Unidade</th>
                                <th class="text-right" style="min-width:6.5rem">Quantidade</th><th class="text-right" style="min-width:7.5rem">Valor unit.</th>
                                <th class="text-right" style="min-width:5.5rem">Desc. %</th><th class="text-right" style="min-width:7rem">Desc. R$</th>
                                <th class="text-right">Total</th><th></th>
                            </tr></thead>
                            <tbody></tbody>
                        </table>
                    </div>
                    <p class="text-muted mb-0 lista-vazia" id="produtos_vazio">Nenhum produto.</p>
                </div>
            </div>

            <!-- Serviços -->
            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                    <h2 class="card-title mb-0">Serviços</h2>
                    <?php if (!$leitura): ?>
                        <button type="button" class="btn btn-sm btn-outline-primary" id="btn_add_servico"><i class="fas fa-plus mr-1"></i>Adicionar serviço</button>
                    <?php endif ?>
                </div>
                <div class="card-body">
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao mb-0 tabela-itens" id="tabela_servicos">
                            <thead><tr>
                                <th>Serviço</th><th class="text-right" style="min-width:7.5rem">Valor</th>
                                <th class="text-right" style="min-width:5.5rem">Desc. %</th><th class="text-right" style="min-width:7rem">Desc. R$</th>
                                <th class="text-right">Total</th><th></th>
                            </tr></thead>
                            <tbody></tbody>
                        </table>
                    </div>
                    <p class="text-muted mb-0 lista-vazia" id="servicos_vazio">Nenhum serviço.</p>
                    <div class="d-flex flex-wrap justify-content-end mt-3 text-right" style="gap:1.5rem" id="totais_form"></div>
                </div>
            </div>

            <!-- Concorrentes -->
            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                    <h2 class="card-title mb-0">Concorrentes</h2>
                    <?php if (!$leitura): ?>
                        <button type="button" class="btn btn-sm btn-outline-primary" id="btn_add_concorrente"><i class="fas fa-plus mr-1"></i>Adicionar concorrente</button>
                    <?php endif ?>
                </div>
                <div class="card-body">
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao mb-0 tabela-itens" id="tabela_concorrentes">
                            <thead><tr><th>Concorrente</th><th class="text-right" style="min-width:8rem">Proposta (R$)</th><th class="text-right">Diferença</th><th></th></tr></thead>
                            <tbody></tbody>
                        </table>
                    </div>
                    <p class="text-muted mb-0 lista-vazia" id="concorrentes_vazio">Nenhum concorrente informado.</p>
                    <div class="ajuda mt-2">Diferença: proposta do concorrente menos o total desta oportunidade (negativa = o concorrente está mais barato).</div>
                </div>
            </div>

            <div class="secoes-recolhiveis">
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_observacao" role="button" aria-expanded="false" aria-controls="secao_observacao">
                            <span>Observação <small class="d-none d-md-inline">· anotações gerais da oportunidade</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_observacao" class="collapse">
                        <div class="card-body">
                            <textarea id="observacao" class="form-control" rows="4" maxlength="20000" <?= $bloqueio ?>></textarea>
                        </div>
                    </div>
                </div>

                <?php if ($method != 'create'): ?>
                    <div class="card">
                        <div class="card-header">
                            <a data-toggle="collapse" href="#secao_notas" role="button" aria-expanded="true" aria-controls="secao_notas">
                                <span>Notas <small class="d-none d-md-inline">· ligações, visitas, e-mails e os registros automáticos <span id="resumo_notas"></span></small></span>
                                <i class="fas fa-angle-down"></i>
                            </a>
                        </div>
                        <div id="secao_notas" class="collapse show">
                            <div class="card-body">
                                <button type="button" class="btn btn-sm btn-outline-primary mb-3" <?= bloqueio_permissao('190.05') ?: 'id="btn_incluir_nota"' ?>><i class="fas fa-comment-medical mr-1"></i>Incluir nota</button>
                                <div id="lista_notas"><p class="text-muted mb-0">Carregando...</p></div>
                            </div>
                        </div>
                    </div>
                    <div class="card">
                        <div class="card-header">
                            <a data-toggle="collapse" href="#secao_tarefas" role="button" aria-expanded="true" aria-controls="secao_tarefas">
                                <span>Tarefas <small class="d-none d-md-inline">· o que falta fazer nesta oportunidade, com responsável e prazo <span id="resumo_tarefas"></span></small></span>
                                <i class="fas fa-angle-down"></i>
                            </a>
                        </div>
                        <div id="secao_tarefas" class="collapse show">
                            <div class="card-body">
                                <a href="#" class="btn btn-sm btn-outline-primary mb-3" <?= bloqueio_permissao('190.03') ?: 'id="btn_nova_tarefa"' ?>><i class="fas fa-plus mr-1"></i>Nova tarefa</a>
                                <div id="lista_tarefas"><p class="text-muted mb-0">Carregando...</p></div>
                                <div class="ajuda mt-2">As tarefas também aparecem em CRM e BI &gt; Minhas tarefas, para o responsável e os participantes.</div>
                            </div>
                        </div>
                    </div>
                    <?= $this->include('includes/historico_alteracoes') ?>
                <?php endif ?>
            </div>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('crm/oportunidades') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup" id="grupo_mais_acoes"></div>
                    <a <?= bloqueio_permissao('190.03') ?> href="<?= base_url('crm/oportunidades/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('crm/oportunidades') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<style>
    /* Itens da oportunidade (produtos, serviços e concorrentes) editados na lista: no celular cada item vira um cartão */
    @media (max-width: 767.98px) {
        .tabela-itens thead { display: none; }
        .tabela-itens, .tabela-itens tbody { display: block; }
        .tabela-itens tbody tr { display: grid; grid-template-columns: 1fr 1fr; gap: .25rem .75rem; padding: .6rem 0; border-bottom: 1px solid #e5e7eb; }
        .tabela-itens tbody td { display: block; border: 0 !important; padding: 0 !important; text-align: left !important; }
        .tabela-itens tbody td.item-nome { grid-column: 1 / -1; }
        .tabela-itens tbody td.item-remover { grid-column: 2; text-align: right !important; }
        .tabela-itens tbody td[data-rotulo]::before { content: attr(data-rotulo); display: block; font-size: .75rem; color: #6b7280; }
        .tabela-itens + .lista-vazia, .tabela-itens.d-none { margin: 0; }
    }
</style>
<?= $this->endSection() ?>
