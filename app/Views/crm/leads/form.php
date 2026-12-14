<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo lead', 'edit' => 'Editar lead', 'view' => 'Lead'][$method] ?? 'Lead';

/** Campo escolhido pela busca padrão: código oculto + texto + botões de buscar e remover. */
$busca = function (string $campo, string $rotulo, string $placeholder, bool $obrigatorio = false, string $ajuda = '') use ($leitura) {
    $botoes = $leitura ? '' : '<div class="input-group-append">'
        . '<button type="button" class="btn btn-outline-secondary btn-buscar" data-campo="' . $campo . '" title="Buscar"><i class="fas fa-search"></i></button>'
        . '<button type="button" class="btn btn-outline-secondary btn-limpar" data-campo="' . $campo . '" title="Remover seleção"><i class="fas fa-times"></i></button>'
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
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?> <span id="selos_lead"></span></h1>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('191.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('191.13', 'data-aviso-atribuir') ?>
    <?= bloqueio_permissao('191.16', 'data-aviso-retorno') ?> <?= bloqueio_permissao('191.07', 'data-aviso-converter') ?> <?= bloqueio_permissao('191.02', 'data-aviso-incluir') ?>
    <?= bloqueio_permissao('191.03', 'data-aviso-tarefa') ?> <?= bloqueio_permissao('191.06', 'data-aviso-compromisso') ?>
    data-modo="<?= esc($method, 'attr') ?>">
    <div class="container-fluid">
        <div id="aviso_convertido" class="alert alert-success d-none" role="status"></div>
        <div id="aviso_duplicado" class="alert alert-warning d-none" role="status"></div>
        <form id="form-lead" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <!-- Lead -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Lead</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="nome" class="obrigatorio">Nome</label>
                                <input type="text" id="nome" class="form-control" maxlength="150" autocomplete="off" placeholder="Nome da pessoa ou da empresa" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-3">
                            <div class="form-group">
                                <label class="d-block">Tipo de pessoa</label>
                                <div class="custom-control custom-radio custom-control-inline mt-2">
                                    <input type="radio" id="tipo_f" name="tipo_pessoa" value="F" class="custom-control-input" checked <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="tipo_f">Física</label>
                                </div>
                                <div class="custom-control custom-radio custom-control-inline mt-2">
                                    <input type="radio" id="tipo_j" name="tipo_pessoa" value="J" class="custom-control-input" <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="tipo_j">Jurídica</label>
                                </div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-3">
                            <div class="form-group">
                                <label for="cpf_cnpj"><span class="rotulo-pf">CPF</span><span class="rotulo-pj d-none">CNPJ</span></label>
                                <input type="text" id="cpf_cnpj" class="form-control" inputmode="numeric" maxlength="14" autocomplete="off" <?= $bloqueio ?>>
                                <div class="campo-alerta" id="cpf_cnpj_alerta"></div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-6">
                            <div class="form-group">
                                <label for="email">E-mail</label>
                                <input type="email" id="email" class="form-control" maxlength="150" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-3 col-lg-3">
                            <div class="form-group">
                                <label for="nascimento"><span class="rotulo-pf">Nascimento</span><span class="rotulo-pj d-none">Fundação</span></label>
                                <input type="date" id="nascimento" class="form-control" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-3 col-lg-3">
                            <div class="form-group">
                                <label for="vencimento" class="obrigatorio">Vencimento</label>
                                <input type="date" id="vencimento" class="form-control" <?= $bloqueio ?>>
                                <div class="ajuda" id="vencimento_ajuda">Até quando o lead deve ser trabalhado.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-4">
                            <div class="form-group">
                                <label for="evento" class="obrigatorio">Evento</label>
                                <select id="evento" class="form-control" <?= $bloqueio ?>><option value="">Selecione</option></select>
                                <div class="ajuda" id="evento_midia">Onde o lead surgiu (feira, anúncio, site...).</div>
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
                                <div class="campo-alerta d-none" id="fase_encerra"><i class="fas fa-flag-checkered mr-1"></i>Esta fase encerra a estratégia: ao salvar, grava o término e a situação de encerramento dos parâmetros do CRM.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-4">
                            <div class="form-group">
                                <label for="situacao">Situação</label>
                                <select id="situacao" class="form-control" <?= $bloqueio ?>><option value="">Sem situação</option></select>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-4">
                            <div class="form-group">
                                <label for="probabilidade">Probabilidade</label>
                                <select id="probabilidade" class="form-control" data-segmentos <?= $bloqueio ?>>
                                    <option value="FRIA">Fria</option>
                                    <option value="MEDIA">Média</option>
                                    <option value="QUENTE">Quente</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-4">
                            <?= $busca('indicado_por', 'Indicado por', 'Nenhum', false, 'Outro lead que indicou este.') ?>
                        </div>
                        <div class="col-12 col-md-4">
                            <?= $busca('vendedor', 'Vendedor', 'Sem vendedor') ?>
                        </div>
                        <div class="col-12 col-md-4">
                            <?= $busca('operador', 'Operador', 'Sem operador') ?>
                        </div>
                        <div class="col-12 col-md-4">
                            <?= $busca('captador', 'Captador', 'Sem captador') ?>
                        </div>
                        <div class="col-12 d-none" id="grupo_retorno">
                            <div class="form-group">
                                <label>Próximo retorno</label>
                                <div id="info_retorno"></div>
                                <div class="ajuda">O retorno é agendado em Mais ações &gt; Agendar retorno.</div>
                            </div>
                        </div>
                        <div class="col-12">
                            <div class="form-group">
                                <label for="observacao">Observação</label>
                                <textarea id="observacao" class="form-control" rows="3" maxlength="20000" <?= $bloqueio ?>></textarea>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Contatos -->
            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                    <h2 class="card-title mb-0">Contatos</h2>
                    <?php if (!$leitura): ?>
                        <button type="button" class="btn btn-sm btn-outline-primary" id="btn_add_contato"><i class="fas fa-plus mr-1"></i>Adicionar telefone</button>
                    <?php endif ?>
                </div>
                <div class="card-body">
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao mb-0 tabela-itens" id="tabela_contatos">
                            <thead><tr><th style="min-width:10rem">Tipo</th><th style="min-width:11rem">Telefone</th><th>Observação</th><th></th></tr></thead>
                            <tbody></tbody>
                        </table>
                    </div>
                    <p class="text-muted mb-0 lista-vazia" id="contatos_vazio">Nenhum telefone.</p>
                </div>
            </div>

            <!-- Endereço -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Endereço</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-6 col-md-3 col-lg-2">
                            <div class="form-group">
                                <label for="cep">CEP</label>
                                <div class="input-group">
                                    <input type="text" id="cep" class="form-control" inputmode="numeric" maxlength="9" autocomplete="off" <?= $bloqueio ?>>
                                    <?php if (!$leitura): ?>
                                        <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btn_cep" title="Buscar o endereço do CEP (substitui o endereço)"><i class="fas fa-search"></i></button></div>
                                    <?php endif ?>
                                </div>
                            </div>
                        </div>
                        <div class="col-12 col-md-9 col-lg-5">
                            <div class="form-group">
                                <label for="endereco">Endereço</label>
                                <input type="text" id="endereco" class="form-control" maxlength="150" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-md-4 col-lg-5">
                            <div class="form-group">
                                <label for="bairro">Bairro</label>
                                <input type="text" id="bairro" class="form-control" maxlength="100" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-8 col-md-6 col-lg-5">
                            <div class="form-group">
                                <label for="cidade">Cidade</label>
                                <div class="input-group">
                                    <input type="text" id="cidade" class="form-control" maxlength="100" <?= $bloqueio ?>>
                                    <?php if (!$leitura): ?>
                                        <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btn_cidade" title="Buscar a cidade"><i class="fas fa-search"></i></button></div>
                                    <?php endif ?>
                                </div>
                            </div>
                        </div>
                        <div class="col-4 col-md-2 col-lg-2">
                            <div class="form-group">
                                <label for="uf">UF</label>
                                <input type="text" id="uf" class="form-control" maxlength="2" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                    </div>
                    <div class="ajuda mb-2">O CEP só preenche os campos vazios; o botão de busca do CEP substitui o endereço.</div>
                </div>
            </div>

            <div class="secoes-recolhiveis">
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_eventos" role="button" aria-expanded="false" aria-controls="secao_eventos">
                            <span>Eventos adicionais <small class="d-none d-md-inline">· outros eventos em que o lead apareceu <span id="resumo_eventos"></span></small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_eventos" class="collapse">
                        <div class="card-body">
                            <?php if (!$leitura): ?>
                                <div class="d-flex flex-wrap mb-3" style="gap:.5rem">
                                    <select id="evento_adicional" class="form-control" style="max-width:24rem"><option value="">Escolha o evento</option></select>
                                    <button type="button" class="btn btn-outline-primary" id="btn_add_evento"><i class="fas fa-plus mr-1"></i>Adicionar evento</button>
                                </div>
                            <?php endif ?>
                            <div id="lista_eventos"><p class="text-muted mb-0">Nenhum evento adicional.</p></div>
                        </div>
                    </div>
                </div>

                <?php if ($method != 'create'): ?>
                    <div class="card">
                        <div class="card-header">
                            <a data-toggle="collapse" href="#secao_notas" role="button" aria-expanded="true" aria-controls="secao_notas">
                                <span>Notas <small class="d-none d-md-inline">· contatos, combinados e o histórico automático <span id="resumo_notas"></span></small></span>
                                <i class="fas fa-angle-down"></i>
                            </a>
                        </div>
                        <div id="secao_notas" class="collapse show">
                            <div class="card-body">
                                <button type="button" class="btn btn-sm btn-outline-primary mb-3" <?= bloqueio_permissao('191.03') ?: 'id="btn_nova_nota"' ?>><i class="fas fa-comment-medical mr-1"></i>Nova nota</button>
                                <div id="lista_notas"><p class="text-muted mb-0">Carregando...</p></div>
                            </div>
                        </div>
                    </div>
                    <div class="card">
                        <div class="card-header">
                            <a data-toggle="collapse" href="#secao_tarefas" role="button" aria-expanded="true" aria-controls="secao_tarefas">
                                <span>Tarefas <small class="d-none d-md-inline">· o que falta fazer com este lead, com responsável e prazo <span id="resumo_tarefas"></span></small></span>
                                <i class="fas fa-angle-down"></i>
                            </a>
                        </div>
                        <div id="secao_tarefas" class="collapse show">
                            <div class="card-body">
                                <a href="#" class="btn btn-sm btn-outline-primary mb-3" <?= bloqueio_permissao('191.03') ?: 'id="btn_nova_tarefa"' ?>><i class="fas fa-plus mr-1"></i>Nova tarefa</a>
                                <div id="lista_tarefas"><p class="text-muted mb-0">Carregando...</p></div>
                                <div class="ajuda mt-2">As tarefas também aparecem em CRM e BI &gt; Minhas tarefas, para o responsável e os participantes. Ao criar a oportunidade a partir do lead, as tarefas abertas passam para ela.</div>
                            </div>
                        </div>
                    </div>
                    <div class="card">
                        <div class="card-header">
                            <a data-toggle="collapse" href="#secao_compromissos" role="button" aria-expanded="true" aria-controls="secao_compromissos">
                                <span>Compromissos <small class="d-none d-md-inline">· reuniões e visitas marcadas na Agenda com este lead</small></span>
                                <i class="fas fa-angle-down"></i>
                            </a>
                        </div>
                        <div id="secao_compromissos" class="collapse show">
                            <div class="card-body">
                                <div id="lista_compromissos"><p class="text-muted mb-0">Carregando...</p></div>
                                <div class="ajuda mt-2">O compromisso é criado e alterado na Agenda (Vendas &gt; Utilitários &gt; Agenda), onde aparece para o responsável e os envolvidos.</div>
                            </div>
                        </div>
                    </div>
                    <?= $this->include('includes/historico_alteracoes') ?>
                <?php endif ?>
            </div>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('crm/leads') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup" id="grupo_mais_acoes"></div>
                    <a <?= bloqueio_permissao('191.03') ?> href="<?= base_url('crm/leads/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('crm/leads') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<style>
    /* Telefones do lead editados na lista: no celular cada um vira um cartão */
    @media (max-width: 767.98px) {
        .tabela-itens thead { display: none; }
        .tabela-itens, .tabela-itens tbody { display: block; }
        .tabela-itens tbody tr { display: grid; grid-template-columns: 1fr 1fr; gap: .25rem .75rem; padding: .6rem 0; border-bottom: 1px solid #e5e7eb; }
        .tabela-itens tbody td { display: block; border: 0 !important; padding: 0 !important; text-align: left !important; }
        .tabela-itens tbody td.item-nome { grid-column: 1 / -1; }
        .tabela-itens tbody td.item-remover { grid-column: 2; text-align: right !important; }
        .tabela-itens tbody td[data-rotulo]::before { content: attr(data-rotulo); display: block; font-size: .75rem; color: #6b7280; }
    }
</style>
<?= $this->endSection() ?>
