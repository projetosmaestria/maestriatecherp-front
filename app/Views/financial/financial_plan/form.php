<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo plano financeiro', 'edit' => 'Editar plano financeiro', 'view' => 'Plano financeiro'][$method] ?? 'Plano financeiro';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?> <small class="text-muted" id="titulo_codigo"></small></h1>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('064.02', 'data-aviso-novo') ?>>
    <div class="container-fluid">
        <form id="form-plano" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Posição no plano</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-8">
                            <div class="form-group">
                                <label for="superior-buscar">Plano superior</label>
                                <input type="hidden" id="superior_cod" name="superior_cod">
                                <div class="input-group">
                                    <span id="superior-texto" class="form-control" data-placeholder="Nenhum (primeiro nível)"></span>
                                    <?php if ($method != 'view'): ?>
                                        <div class="input-group-append">
                                            <button type="button" id="superior-buscar" class="btn btn-outline-secondary" title="Escolher o plano superior">
                                                <i class="fa fa-search"></i>
                                            </button>
                                        </div>
                                    <?php endif ?>
                                </div>
                                <div class="ajuda">
                                    <?= $method == 'create'
                                        ? 'Escolha o plano titular onde este ficará. Sem plano superior, ele entra no primeiro nível. O tipo de conta vem do superior.'
                                        : ($method == 'edit'
                                            ? 'Para mudar de lugar, escolha outro plano titular: o código é sugerido abaixo dele e o ID do plano continua o mesmo.'
                                            : 'Definido pelo código (01.01.001 fica abaixo de 01.01).') ?>
                                </div>
                            </div>
                        </div>
                        <div class="col-12 col-sm-6 col-md-4">
                            <div class="form-group">
                                <label for="cod_contabil" class="obrigatorio">Código</label>
                                <input type="text" class="form-control" id="cod_contabil" name="cod_contabil" maxlength="50" autocomplete="off" placeholder="00.00.000" <?= $method == 'create' ? '' : ($method == 'edit' ? 'readonly' : 'disabled') ?>>
                                <div class="ajuda" id="cod_ajuda"><?= $method == 'create' ? 'Sugerido pelo próximo da sequência; pode ser alterado.' : ($method == 'edit' ? 'Pode ser alterado com cuidado: os lançamentos continuam ligados a este plano.' : '') ?></div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Identificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-8">
                            <div class="form-group">
                                <label for="nome" class="obrigatorio">Descrição</label>
                                <input type="text" class="form-control" id="nome" name="nome" maxlength="50" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Até 50 caracteres.</div>
                            </div>
                        </div>
                        <div class="col-12 col-sm-6 col-md-4">
                            <div class="form-group">
                                <label>Situação</label>
                                <div class="custom-control custom-switch mt-1">
                                    <input type="checkbox" class="custom-control-input" id="ativo" name="ativo" checked <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="ativo">Plano ativo</label>
                                </div>
                                <div class="ajuda">Inativo não aparece para escolha em lançamentos e cadastros.</div>
                            </div>
                        </div>
                        <div class="col-12 col-sm-6 col-md-4">
                            <div class="form-group">
                                <label for="tipo" class="obrigatorio">Tipo</label>
                                <select id="tipo" name="tipo" class="form-control" <?= $bloqueio ?>>
                                    <option value="O">Operacional</option>
                                    <option value="T">Titular</option>
                                </select>
                                <div class="ajuda">Titular agrupa outros planos; operacional recebe os lançamentos.</div>
                            </div>
                        </div>
                        <div class="col-12 col-sm-6 col-md-4">
                            <div class="form-group">
                                <label for="tipo_conta" class="obrigatorio">Tipo de conta</label>
                                <select id="tipo_conta" name="tipo_conta" class="form-control" <?= $bloqueio ?>>
                                    <option value="A">Ativo</option>
                                    <option value="P">Passivo</option>
                                    <option value="R">Resultado</option>
                                </select>
                                <div class="ajuda">Herdado do plano superior. Receita/despesa só vale para Resultado.</div>
                            </div>
                        </div>
                        <div class="col-12 col-sm-6 col-md-4">
                            <div class="form-group">
                                <label for="receita_despesa">Receita / despesa</label>
                                <select id="receita_despesa" name="receita_despesa" class="form-control" <?= $bloqueio ?>>
                                    <option value="">Não se aplica</option>
                                    <option value="R">Receita</option>
                                    <option value="D">Despesa</option>
                                </select>
                                <div class="ajuda" id="rd_ajuda">Só para conta de Resultado.</div>
                                <div class="campo-alerta d-none" id="rd_alerta" role="status"></div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <!-- Planos logo abaixo deste -->
                <div class="card">
                    <div class="card-header d-flex flex-wrap align-items-center justify-content-between">
                        <h2 class="card-title">Subplanos <small class="text-muted ml-1" id="resumo_subplanos"></small></h2>
                        <a id="btn_novo_subplano" href="#" class="btn btn-sm btn-outline-primary ml-auto">
                            <i class="fas fa-plus mr-1"></i> Novo plano abaixo
                        </a>
                    </div>
                    <div class="card-body">
                        <p class="ajuda mb-0" id="subplanos_status">Carregando...</p>
                        <table class="table grid-padrao mb-0 d-none" id="tabela_subplanos">
                            <thead><tr><th>Código</th><th>Plano</th><th>Situação</th></tr></thead>
                            <tbody></tbody>
                        </table>
                    </div>
                </div>
            <?php endif ?>

            <?= $this->include('includes/campo_projuris') ?>

            <div class="secoes-recolhiveis">
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_outros" role="button" aria-expanded="false" aria-controls="secao_outros">
                            <span>Outras informações <small class="d-none d-md-inline">· plano de contas, relatório de previsão, código relacional</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_outros" class="collapse">
                        <div class="card-body pb-1">
                            <div class="row">
                                <div class="col-12 col-sm-6 col-md-4">
                                    <div class="form-group">
                                        <label for="plano_contas">Plano de contas</label>
                                        <select id="plano_contas" name="plano_contas" class="form-control" <?= $bloqueio ?>>
                                            <option value="P">Padrão</option>
                                            <option value="A">Alternativo</option>
                                        </select>
                                    </div>
                                </div>
                                <div class="col-12 col-sm-6 col-md-4">
                                    <div class="form-group">
                                        <label for="cod_relacional">Código relacional</label>
                                        <input type="text" class="form-control" id="cod_relacional" name="cod_relacional" maxlength="20" autocomplete="off" <?= $bloqueio ?>>
                                    </div>
                                </div>
                                <div class="col-12 col-md-4">
                                    <div class="form-group">
                                        <label>Relatório de previsão</label>
                                        <div class="custom-control custom-checkbox mt-1">
                                            <input type="checkbox" class="custom-control-input" id="total_result" name="total_result" checked <?= $bloqueio ?>>
                                            <label class="custom-control-label" for="total_result">Totalizar no relatório de previsão</label>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_contabil" role="button" aria-expanded="false" aria-controls="secao_contabil">
                            <span>Dados contábeis <small class="d-none d-md-inline">· conta do plano contábil e da Receita Federal</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_contabil" class="collapse">
                        <div class="card-body pb-1">
                            <div class="row">
                                <div class="col-12 col-md-6">
                                    <div class="form-group">
                                        <label>Conta contábil</label>
                                        <div class="form-control-plaintext" id="conta_contabil"><?= $method == 'create' ? 'Ligada ao gravar o plano' : '—' ?></div>
                                        <div class="ajuda">Ligada pelo plano contábil (Contábil e Escrita &gt; Plano contábil); aqui é só consulta.</div>
                                    </div>
                                </div>
                                <div class="col-12 col-md-6">
                                    <div class="form-group">
                                        <label for="receita-buscar">Conta da Receita Federal</label>
                                        <input type="hidden" id="receita_id" name="receita_id">
                                        <div class="input-group">
                                            <span id="receita-texto" class="form-control text-truncate">Sem conta da Receita</span>
                                            <?php if ($method != 'view'): ?>
                                                <div class="input-group-append">
                                                    <button type="button" id="receita-buscar" class="btn btn-outline-secondary" title="Escolher a conta da Receita Federal">
                                                        <i class="fa fa-search"></i>
                                                    </button>
                                                </div>
                                            <?php endif ?>
                                        </div>
                                        <div class="ajuda">Conta equivalente no plano de contas referencial da Receita Federal (SPED); só contas analíticas.
                                            Consulte o plano em Contábil e Escrita &gt; Cadastros &gt; Plano contábil Receita Federal.</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <?php if ($method != 'create'): ?>
                    <?= $this->include('includes/historico_alteracoes') ?>
                <?php endif ?>
            </div>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('financial/financial_plan') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('064.03') ?> href="<?= base_url('financial/financial_plan/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('financial/financial_plan') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
