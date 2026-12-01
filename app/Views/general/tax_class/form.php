<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova classificação fiscal', 'edit' => 'Editar classificação fiscal', 'view' => 'Classificação fiscal'][$method] ?? 'Classificação fiscal';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?> <small class="text-muted" id="titulo_ncm"></small></h1>
                <small class="text-muted" id="subtitulo_uso"></small>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-classificacao" novalidate onsubmit="return false">
            <?php if (isset($id)): ?>
                <input type="hidden" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <!-- NCM -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Classificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-8 col-md-4 col-xl-3">
                            <div class="form-group">
                                <label for="ncm" class="obrigatorio">NCM</label>
                                <input type="text" id="ncm" class="form-control" inputmode="numeric" maxlength="10" autocomplete="off" placeholder="0000.00.00" <?= $bloqueio ?>>
                                <div class="ajuda">8 dígitos da Nomenclatura Comum do Mercosul.</div>
                                <div class="campo-alerta d-none" id="alerta_ncm"></div>
                            </div>
                        </div>
                        <div class="col-4 col-md-2">
                            <div class="form-group">
                                <label for="ex">EX</label>
                                <input type="text" id="ex" class="form-control" inputmode="numeric" maxlength="2" autocomplete="off" value="00" <?= $bloqueio ?>>
                                <div class="ajuda">Exceção da TIPI; 00 quando não há.</div>
                            </div>
                        </div>
                        <div class="col-12">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <textarea id="descricao" class="form-control" rows="4" maxlength="5000" <?= $bloqueio ?>></textarea>
                                <div class="ajuda">Na tabela oficial a descrição vem do capítulo ao item, separada por ponto e vírgula; o último trecho é o que aparece em destaque na listagem e nas buscas.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="secoes-recolhiveis">
                <!-- Vigência e ato legal -->
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_vigencia" role="button" aria-expanded="false" aria-controls="secao_vigencia">
                            <span>Vigência e ato legal <small class="d-none d-md-inline text-muted" id="resumo_vigencia"></small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_vigencia" class="collapse">
                        <div class="card-body pb-1">
                            <div class="row">
                                <div class="col-6 col-md-3">
                                    <div class="form-group">
                                        <label for="data_inicio">Início da vigência</label>
                                        <input type="date" id="data_inicio" class="form-control" <?= $bloqueio ?>>
                                    </div>
                                </div>
                                <div class="col-6 col-md-3">
                                    <div class="form-group">
                                        <label for="data_fim">Fim da vigência</label>
                                        <input type="date" id="data_fim" class="form-control" <?= $bloqueio ?>>
                                        <div class="ajuda">Vazio = sem data de término.</div>
                                    </div>
                                </div>
                                <div class="col-6 col-md-3">
                                    <div class="form-group">
                                        <label for="numero_ato">Número do ato</label>
                                        <input type="text" id="numero_ato" class="form-control" maxlength="10" autocomplete="off" <?= $bloqueio ?>>
                                    </div>
                                </div>
                                <div class="col-6 col-md-3">
                                    <div class="form-group">
                                        <label for="ano_ato">Ano do ato</label>
                                        <input type="text" id="ano_ato" class="form-control" inputmode="numeric" maxlength="4" autocomplete="off" <?= $bloqueio ?>>
                                    </div>
                                </div>
                            </div>
                            <p class="ajuda mb-3">Ato legal (resolução Camex/Gecex) que criou ou alterou a classificação.</p>
                        </div>
                    </div>
                </div>

                <!-- EFD-Contribuições -->
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_efd" role="button" aria-expanded="false" aria-controls="secao_efd">
                            <span>EFD-Contribuições <small class="d-none d-md-inline text-muted" id="resumo_efd"></small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_efd" class="collapse">
                        <div class="card-body pb-1">
                            <div class="row">
                                <div class="col-12 col-md-4">
                                    <div class="form-group">
                                        <label for="codigo_efd">Código da atividade (tabela 4.3.11)</label>
                                        <input type="number" id="codigo_efd" class="form-control" min="0" step="1" inputmode="numeric" <?= $bloqueio ?>>
                                    </div>
                                </div>
                                <div class="col-12 col-md-8">
                                    <div class="form-group pt-md-4">
                                        <div class="custom-control custom-checkbox">
                                            <input type="checkbox" class="custom-control-input" id="gerar_efd" <?= $bloqueio ?>>
                                            <label class="custom-control-label" for="gerar_efd">Gera contribuição previdenciária sobre a receita bruta (bloco P)</label>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <?php if ($method != 'create'): ?>
                    <!-- Produtos que usam -->
                    <div class="card">
                        <div class="card-header">
                            <a data-toggle="collapse" href="#secao_produtos" role="button" aria-expanded="false" aria-controls="secao_produtos">
                                <span>Onde é usada <small class="text-muted" id="resumo_produtos"></small></span>
                                <i class="fas fa-angle-down"></i>
                            </a>
                        </div>
                        <div id="secao_produtos" class="collapse">
                            <div class="card-body pb-2" id="lista_usos"></div>
                        </div>
                    </div>

                    <?= $this->include('includes/historico_alteracoes') ?>
                <?php endif ?>
            </div>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/tax_class') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('087.03') ?> href="<?= base_url('general/tax_class/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/tax_class') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
