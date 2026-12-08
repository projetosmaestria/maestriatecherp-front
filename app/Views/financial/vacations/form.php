<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * Lançar e alterar férias (TFRM_CadastroFerias do desktop): colaborador, período aquisitivo (fim e data limite
 * calculados), gozo e abono pecuniário com os dias e a situação calculados na hora, os demais períodos do
 * colaborador e o próximo período aquisitivo quando este fica completo. Dados e gravação pela API (/ferias);
 * os campos são ligados pelo form.js.
 */
?>
<style>
    .ferias-resumo { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
    .ferias-resumo > div { border: 1px solid #e3e6ea; border-radius: 6px; padding: .45rem .6rem; background: #fafbfc; }
    .ferias-resumo small { display: block; color: #6c757d; font-size: .75rem; }
    .ferias-resumo b { font-variant-numeric: tabular-nums; font-size: 1.05rem; }
    .ferias-colaborador { border-left: 3px solid #3d5170; padding-left: .75rem; }
    .ferias-colaborador dl { display: grid; grid-template-columns: max-content 1fr; gap: .15rem .75rem; margin: 0; font-size: .9rem; }
    .ferias-colaborador dt { color: #6c757d; font-weight: 400; }
    .ferias-periodos { font-size: .875rem; }
    .ferias-periodos tr.atual td { background: #eaf1fb; }
    .ferias-dias { font-variant-numeric: tabular-nums; }
    @media (max-width: 767.98px) { .ferias-resumo { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1><?= esc($pagetitle) ?></h1>
                <p>Escolha o colaborador e o período aquisitivo; marque o gozo (e o abono pecuniário, se houver). Dias, data limite e situação são calculados.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-controle-de-ferias', 'o controle de férias') ?>
                <?php if ($codigo) : ?>
                    <a <?= bloqueio_permissao('204.05') ?> href="<?= base_url('financial/vacations/aviso/' . (int) $codigo) ?>" target="_blank" rel="noopener" class="btn btn-outline-secondary d-none" id="btnAviso">
                        <i class="fas fa-file-pdf text-danger mr-1"></i> Aviso de férias
                    </a>
                <?php endif ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('204.04', 'data-aviso-excluir') ?> <?= bloqueio_permissao('204.05', 'data-aviso-relatorios') ?>>
    <div class="container-fluid">
        <form id="form-ferias" novalidate onsubmit="return false" data-codigo="<?= (int) $codigo ?>" data-colaborador="<?= (int) $colaborador ?>">
            <div class="row">
                <div class="col-12 col-xl-8">
                    <div class="card">
                        <div class="card-header"><h2 class="card-title">Colaborador</h2></div>
                        <div class="card-body pb-1">
                            <div class="form-group">
                                <label for="colaborador_texto" class="obrigatorio">Colaborador</label>
                                <div class="input-group">
                                    <input type="text" id="colaborador_texto" class="form-control" readonly placeholder="Clique para escolher o colaborador" aria-describedby="ajuda_colaborador">
                                    <input type="hidden" id="colaborador">
                                    <div class="input-group-append">
                                        <button type="button" class="btn btn-outline-secondary" id="btnBuscarColaborador" title="Buscar colaborador (F2)"><i class="fas fa-search"></i></button>
                                    </div>
                                </div>
                                <div class="ajuda" id="ajuda_colaborador">Só colaboradores ativos e não desligados, como no desktop.</div>
                            </div>
                            <div class="ferias-colaborador mb-3 d-none" id="dados_colaborador"><dl></dl></div>
                        </div>
                    </div>

                    <div class="card">
                        <div class="card-header"><h2 class="card-title">Período aquisitivo</h2></div>
                        <div class="card-body pb-1">
                            <div class="row">
                                <div class="col-12 col-sm-4">
                                    <div class="form-group">
                                        <label for="aquisicao_inicial" class="obrigatorio">Início</label>
                                        <input type="date" id="aquisicao_inicial" class="form-control">
                                    </div>
                                </div>
                                <div class="col-12 col-sm-4">
                                    <div class="form-group">
                                        <label for="aquisicao_final">Fim</label>
                                        <input type="date" id="aquisicao_final" class="form-control">
                                        <div class="ajuda">Preenchido com o início + 12 meses − 1 dia.</div>
                                    </div>
                                </div>
                                <div class="col-12 col-sm-4">
                                    <div class="form-group">
                                        <label for="data_limite">Data limite</label>
                                        <input type="date" id="data_limite" class="form-control" readonly tabindex="-1">
                                        <div class="ajuda">Início + 23 meses: até quando as férias precisam ser concedidas.</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="card">
                        <div class="card-header"><h2 class="card-title">Gozo e abono pecuniário</h2></div>
                        <div class="card-body pb-1">
                            <div class="row">
                                <div class="col-6 col-sm-4">
                                    <div class="form-group">
                                        <label for="ferias_inicial">Gozo de</label>
                                        <input type="date" id="ferias_inicial" class="form-control" aria-describedby="ajuda_gozo">
                                    </div>
                                </div>
                                <div class="col-6 col-sm-4">
                                    <div class="form-group">
                                        <label for="ferias_final">até</label>
                                        <input type="date" id="ferias_final" class="form-control">
                                    </div>
                                </div>
                                <div class="col-12 col-sm-4">
                                    <div class="form-group">
                                        <label>Dias de gozo</label>
                                        <div class="form-control-plaintext ferias-dias" id="dias_ferias" aria-live="polite">—</div>
                                    </div>
                                </div>
                                <div class="col-12"><div class="ajuda mt-n2 mb-2" id="ajuda_gozo">O gozo não pode começar de quinta a domingo. Conta o primeiro e o último dia; o retorno é no dia seguinte ao fim.</div></div>
                                <div class="col-6 col-sm-4">
                                    <div class="form-group">
                                        <label for="abono_inicial">Abono de</label>
                                        <input type="date" id="abono_inicial" class="form-control">
                                    </div>
                                </div>
                                <div class="col-6 col-sm-4">
                                    <div class="form-group">
                                        <label for="abono_final">até</label>
                                        <input type="date" id="abono_final" class="form-control">
                                    </div>
                                </div>
                                <div class="col-12 col-sm-4">
                                    <div class="form-group">
                                        <label>Dias de abono</label>
                                        <div class="form-control-plaintext ferias-dias" id="dias_abono" aria-live="polite">—</div>
                                    </div>
                                </div>
                            </div>
                            <div class="ferias-resumo mb-3" aria-live="polite">
                                <div><small>Outros lançamentos do período</small><b id="resumo_outros">0 dias</b></div>
                                <div><small>Este lançamento</small><b id="resumo_este">0 dias</b></div>
                                <div><small>Restam no período</small><b id="resumo_restam">30 dias</b></div>
                                <div><small>Situação do período</small><b id="resumo_situacao">Aberto</b></div>
                            </div>
                            <div class="custom-control custom-checkbox mb-3 d-none" id="grupo_proximo">
                                <input type="checkbox" class="custom-control-input" id="proximo_periodo">
                                <label class="custom-control-label" for="proximo_periodo">Cadastrar o próximo período aquisitivo (<span id="texto_proximo"></span>)</label>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="col-12 col-xl-4">
                    <div class="card">
                        <div class="card-header"><h2 class="card-title">Férias do colaborador</h2></div>
                        <div class="card-body p-0">
                            <div class="table-responsive">
                                <table class="table table-sm mb-0 ferias-periodos">
                                    <thead><tr><th>Período aquisitivo / gozo</th><th class="text-right">Dias</th><th>Situação</th></tr></thead>
                                    <tbody id="lista_periodos"><tr><td colspan="3" class="text-muted small p-3">Escolha o colaborador para ver os períodos já lançados.</td></tr></tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="barra-acoes justify-content-between">
                <div>
                    <?php if ($codigo) : ?>
                        <button type="button" class="btn btn-outline-danger" id="btnExcluir" <?= bloqueio_permissao('204.04') ?>><i class="fas fa-trash-alt mr-1"></i> Excluir</button>
                    <?php endif ?>
                </div>
                <div class="d-flex flex-wrap" style="gap:.5rem">
                    <a href="<?= base_url('financial/vacations') ?>" class="btn btn-light border">Voltar</a>
                    <?php if (!$codigo) : ?>
                        <button type="button" class="btn btn-outline-primary" id="btnSalvarNovo"><i class="fas fa-plus mr-1"></i> Salvar e lançar outro</button>
                    <?php endif ?>
                    <button type="button" class="btn btn-primary" id="btnSalvar"><i class="fas fa-save mr-1"></i> Salvar</button>
                </div>
            </div>
        </form>
    </div>
</div>

<?= $this->endSection() ?>
