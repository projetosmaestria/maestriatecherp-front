<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Cadastro de CRM e BI > Cadastros > Mídias, Campanhas ou Eventos (App\Controllers\Crm\CadastroCrm)
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$a = $textos['artigo'];
$singular = $textos['singular'];
$titulo = ['create' => $textos['novo'], 'edit' => 'Editar ' . $singular, 'view' => ucfirst($singular)][$method] ?? ucfirst($singular);
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= esc($titulo) ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
            </div>
            <div class="custom-control custom-switch">
                <input type="checkbox" class="custom-control-input" id="ativo" name="ativo" checked <?= $bloqueio ?>>
                <label class="custom-control-label" for="ativo"><?= ucfirst($singular) ?> ativ<?= $a ?></label>
            </div>
        </div>
    </div>
</div>

<div class="content tela" data-tipo="<?= esc($tipo) ?>" data-rota="<?= esc($rota) ?>" data-tabela="<?= esc($tabela) ?>"
    <?= bloqueio_permissao('195.01', 'data-aviso-eventos') ?>>
    <div class="container-fluid">
        <!-- Registro criado pela integração antiga do Maestria ERP: só a situação pode mudar (como no desktop) -->
        <div id="aviso_integracao" class="alert alert-info d-none" role="status">
            <i class="fas fa-lock mr-1"></i>
            Est<?= $a === 'a' ? 'a' : 'e' ?> <?= esc($singular) ?> veio da integração antiga do Maestria ERP e fica só para consulta, como no SAX desktop.
            É possível apenas ativar ou inativar.
        </div>

        <form id="form-cadastro" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Identificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 <?= $tipo === 'evento' ? 'col-md-8' : 'col-md-9' ?>">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" class="form-control campo-dado" id="descricao" name="descricao" maxlength="255" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">
                                    <?php if ($tipo === 'midia'): ?>Ex.: Instagram, Google, Feira, Indicação. Não pode repetir outra mídia.
                                    <?php elseif ($tipo === 'campanha'): ?>Ex.: Black Friday 2026, Volta às aulas. Não pode repetir outra campanha.
                                    <?php else: ?>Ex.: Live de lançamento, Anúncio de pesquisa. Não pode repetir outro evento da mesma mídia.<?php endif ?>
                                </div>
                            </div>
                        </div>
                        <?php if ($tipo === 'evento'): ?>
                            <div class="col-12 col-md-4">
                                <div class="form-group">
                                    <label for="descricao_reduzida">Descrição reduzida</label>
                                    <input type="text" class="form-control campo-dado" id="descricao_reduzida" name="descricao_reduzida" maxlength="20" autocomplete="off" <?= $bloqueio ?>>
                                    <div class="ajuda">Até 20 caracteres, para listas e relatórios curtos.</div>
                                </div>
                            </div>
                        <?php endif ?>
                        <?php if ($tipo === 'midia' && $method !== 'create'): ?>
                            <div class="col-12 col-md-3">
                                <div class="form-group">
                                    <label for="data_cadastro">Data de cadastro</label>
                                    <input type="text" class="form-control" id="data_cadastro" disabled>
                                </div>
                            </div>
                        <?php endif ?>
                    </div>

                    <?php if ($tipo === 'evento'): ?>
                        <div class="row">
                            <div class="col-12 col-md-6">
                                <div class="form-group">
                                    <label for="midia_texto" class="obrigatorio">Mídia</label>
                                    <div class="input-group">
                                        <input type="text" class="form-control" id="midia_texto" readonly placeholder="Escolha a mídia" <?= $bloqueio ?>>
                                        <input type="hidden" id="midia" name="midia">
                                        <div class="input-group-append">
                                            <button type="button" class="btn btn-outline-secondary campo-dado" id="btn_midia" title="Buscar mídia" <?= $bloqueio ?>><i class="fas fa-search"></i></button>
                                        </div>
                                    </div>
                                    <div class="ajuda">Canal de onde vêm os leads deste evento. Na escolha aparecem só as mídias ativas.</div>
                                </div>
                            </div>
                            <div class="col-12 col-md-6">
                                <div class="form-group">
                                    <label for="campanha_texto">Campanha</label>
                                    <div class="input-group">
                                        <input type="text" class="form-control" id="campanha_texto" readonly placeholder="Sem campanha" <?= $bloqueio ?>>
                                        <input type="hidden" id="campanha" name="campanha">
                                        <div class="input-group-append">
                                            <button type="button" class="btn btn-outline-secondary campo-dado" id="btn_campanha" title="Buscar campanha" <?= $bloqueio ?>><i class="fas fa-search"></i></button>
                                        </div>
                                    </div>
                                    <div class="ajuda">Opcional. Na escolha aparecem só as campanhas ativas.</div>
                                </div>
                            </div>
                        </div>
                    <?php endif ?>
                </div>
            </div>

            <?php if ($tipo !== 'midia'): ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Período</h2></div>
                    <div class="card-body pb-1">
                        <div class="row">
                            <div class="col-6 col-md-3">
                                <div class="form-group">
                                    <label for="data_inicial" class="obrigatorio">Início</label>
                                    <input type="date" class="form-control campo-dado" id="data_inicial" name="data_inicial" <?= $bloqueio ?>>
                                </div>
                            </div>
                            <div class="col-6 col-md-3">
                                <div class="form-group">
                                    <label for="data_final" class="obrigatorio"><?= $tipo === 'evento' ? 'Fim' : 'Término' ?></label>
                                    <input type="date" class="form-control campo-dado" id="data_final" name="data_final" <?= $bloqueio ?>>
                                </div>
                            </div>
                            <div class="col-12 col-md-6">
                                <div class="form-group">
                                    <label>&nbsp;</label>
                                    <div id="vigencia" class="pt-2"></div>
                                </div>
                            </div>
                        </div>
                        <p class="ajuda mb-2">
                            <?= $tipo === 'evento' ? 'Um evento novo começa hoje e vai até daqui a um mês' : 'Uma campanha nova começa hoje e vai até daqui a um ano' ?>; ajuste se precisar.
                            O início não pode ser depois do <?= $tipo === 'evento' ? 'fim' : 'término' ?>.
                        </p>
                    </div>
                </div>
            <?php endif ?>

            <?php if ($tipo === 'campanha'): ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Observação</h2></div>
                    <div class="card-body pb-1">
                        <div class="form-group">
                            <label for="observacao" class="sr-only">Observação</label>
                            <textarea class="form-control campo-dado" id="observacao" name="observacao" rows="4" <?= $bloqueio ?>></textarea>
                            <div class="ajuda" id="ajuda_observacao">Objetivo, público e outras anotações da campanha.</div>
                        </div>
                    </div>
                </div>
            <?php endif ?>

            <?php if ($tipo === 'evento'): ?>
                <div class="card d-none" id="card_rdstation">
                    <div class="card-header"><h2 class="card-title">Integração RD Station</h2></div>
                    <div class="card-body pb-1">
                        <div class="row">
                            <div class="col-12 col-md-6">
                                <div class="form-group">
                                    <label for="rdstation_id">Tag RD Station</label>
                                    <input type="text" class="form-control campo-dado" id="rdstation_id" name="rdstation_id" maxlength="100" autocomplete="off" <?= $bloqueio ?>>
                                    <div class="ajuda">Tag (ou evento) do RD Station que identifica os leads deste evento na integração.</div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            <?php endif ?>

            <?php if ($method != 'create'): ?>
                <div class="secoes-recolhiveis mt-3">
                    <?php if ($tipo !== 'evento'): ?>
                        <div class="card">
                            <div class="card-header">
                                <a data-toggle="collapse" href="#secao_eventos" role="button" aria-expanded="true" aria-controls="secao_eventos">
                                    <span>Eventos d<?= $a ?> <?= esc($singular) ?> <small class="d-none d-md-inline" id="qtd_eventos"></small></span>
                                    <i class="fas fa-angle-down"></i>
                                </a>
                            </div>
                            <div id="secao_eventos" class="collapse show">
                                <div class="card-body" id="lista_eventos"><span class="text-muted">Carregando…</span></div>
                            </div>
                        </div>
                    <?php endif ?>
                    <?php if ($tipo === 'evento'): ?>
                        <div class="card" id="card_padroes_leads">
                            <div class="card-header">
                                <a data-toggle="collapse" href="#secao_padroes_leads" role="button" aria-expanded="false" aria-controls="secao_padroes_leads">
                                    <span>Padrões para leads <small class="d-none d-md-inline" id="resumo_padroes_leads">· usados na importação de leads</small></span>
                                    <i class="fas fa-angle-down"></i>
                                </a>
                            </div>
                            <div id="secao_padroes_leads" class="collapse">
                                <div class="card-body pb-1">
                                    <p class="ajuda mb-3">Na importação de leads deste evento (CRM e BI &gt; Leads &gt; Importar), a estratégia, a fase e a situação já vêm escolhidas e só as colunas marcadas abaixo vêm ligadas. Sem estratégia, o evento fica sem padrões.</p>
                                    <div class="row">
                                        <div class="col-12 col-md-4">
                                            <div class="form-group">
                                                <label for="pl_estrategia">Estratégia</label>
                                                <select id="pl_estrategia" class="form-control" <?= $bloqueio ?>><option value="">Sem padrões</option></select>
                                            </div>
                                        </div>
                                        <div class="col-12 col-md-4">
                                            <div class="form-group">
                                                <label for="pl_fase">Fase</label>
                                                <select id="pl_fase" class="form-control" <?= $bloqueio ?>><option value="">Escolha a estratégia</option></select>
                                            </div>
                                        </div>
                                        <div class="col-12 col-md-4">
                                            <div class="form-group">
                                                <label for="pl_situacao">Situação</label>
                                                <select id="pl_situacao" class="form-control" <?= $bloqueio ?>><option value="">Selecione</option></select>
                                            </div>
                                        </div>
                                    </div>
                                    <label class="d-block">Colunas da importação</label>
                                    <div id="pl_campos" class="row mb-2"><span class="col-12 text-muted">Carregando…</span></div>
                                </div>
                            </div>
                        </div>
                    <?php endif ?>
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url($rota) ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao($permissao . '.03') ?> href="<?= base_url($rota . '/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url($rota) ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
