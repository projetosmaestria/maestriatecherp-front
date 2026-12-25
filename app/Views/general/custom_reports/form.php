<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php $edicao = $method === 'edit'; ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1><?= $edicao ? 'Editar relatório' : 'Novo relatório' ?></h1>
                <p>Escolha o assunto e o que mostrar. A prévia muda junto com a montagem.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-meus-relatorios', 'Meus relatórios') ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('1071.06', 'data-aviso-compartilhar') ?>>
    <div class="container-fluid">
        <form id="form-relatorio" novalidate onsubmit="return false">
            <?php if ($edicao): ?>
                <input type="hidden" id="id" value="<?= esc($id, 'attr') ?>">
            <?php endif ?>
            <div class="row">
                <div class="col-12 col-xl-5">
                    <div class="card">
                        <div class="card-header"><h2 class="card-title">Relatório</h2></div>
                        <div class="card-body pb-1">
                            <div class="form-group">
                                <label for="nome" class="obrigatorio">Nome</label>
                                <input type="text" id="nome" class="form-control" maxlength="80" autocomplete="off" placeholder="Ex.: Vendas por cliente no mês">
                            </div>
                            <div class="form-group">
                                <label for="fonte" class="obrigatorio">Assunto</label>
                                <select id="fonte" class="form-control"></select>
                                <div class="ajuda" id="ajuda_fonte">De onde vêm os dados. Aparecem só os registros que você já pode ver no sistema.</div>
                                <div class="alert alert-info py-2 mt-2 mb-0 d-none" id="aviso_fonte"></div>
                            </div>
                            <div class="form-group">
                                <label for="descricao">Descrição</label>
                                <input type="text" id="descricao" class="form-control" maxlength="250" autocomplete="off">
                            </div>
                            <div class="form-group">
                                <div class="custom-control custom-checkbox">
                                    <input type="checkbox" class="custom-control-input" id="compartilhado">
                                    <label class="custom-control-label" for="compartilhado">Compartilhar com todos</label>
                                </div>
                                <div class="ajuda">Cada pessoa vê só os dados que as próprias permissões liberam. Só você (ou um supervisor) altera.</div>
                                <div class="custom-control custom-checkbox mt-2 <?= $edicao ? '' : 'd-none' ?>">
                                    <input type="checkbox" class="custom-control-input" id="ativo" checked>
                                    <label class="custom-control-label" for="ativo">Relatório ativo</label>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div id="montagem" class="d-none">
                        <div class="card" id="card_periodo">
                            <div class="card-header"><h2 class="card-title">Período</h2></div>
                            <div class="card-body pb-1">
                                <div id="campos_periodo"></div>
                                <div class="form-group">
                                    <div class="custom-control custom-checkbox">
                                        <input type="checkbox" class="custom-control-input" id="perguntar_periodo">
                                        <label class="custom-control-label" for="perguntar_periodo">Perguntar o período ao abrir</label>
                                    </div>
                                    <div class="ajuda">Já vem com o período escolhido aqui. Até 24 meses por vez.</div>
                                </div>
                            </div>
                        </div>

                        <div class="card">
                            <div class="card-header"><h2 class="card-title">Grupos e totais</h2></div>
                            <div class="card-body">
                                <label>Agrupar por</label>
                                <ul class="cr-lista" id="lista_grupos"></ul>
                                <button type="button" class="btn btn-sm btn-link px-0" id="add_grupo"><i class="fas fa-plus mr-1"></i>Adicionar grupo</button>
                                <div class="custom-control custom-checkbox mb-2 d-none" id="cr_detalhe">
                                    <input type="checkbox" class="custom-control-input" id="detalhe">
                                    <label class="custom-control-label" for="detalhe">Mostrar também as linhas de cada grupo</label>
                                </div>
                                <label class="mt-2">Totais</label>
                                <ul class="cr-lista" id="lista_totais"></ul>
                                <button type="button" class="btn btn-sm btn-link px-0" id="add_total"><i class="fas fa-plus mr-1"></i>Adicionar total</button>
                            </div>
                        </div>

                        <div class="card d-none" id="card_grafico">
                            <div class="card-header"><h2 class="card-title">Gráfico</h2></div>
                            <div class="card-body pb-1">
                                <div class="form-row">
                                    <div class="form-group col-12 col-sm-6">
                                        <label for="grafico_tipo">Tipo</label>
                                        <select id="grafico_tipo" class="form-control"></select>
                                    </div>
                                    <div class="form-group col-12 col-sm-6 d-none" id="cr_grafico_total">
                                        <label for="grafico_total">Total mostrado</label>
                                        <select id="grafico_total" class="form-control"></select>
                                    </div>
                                </div>
                                <p class="ajuda" id="ajuda_grafico">Aparece acima da tabela, com um ponto para cada item do primeiro grupo.</p>
                            </div>
                        </div>

                        <div class="card">
                            <div class="card-header"><h2 class="card-title">Colunas das linhas</h2></div>
                            <div class="card-body">
                                <p class="ajuda mb-0 d-none" id="cr_sem_colunas">O relatório mostra só os grupos e os totais. Para ver as linhas, marque "Mostrar também as linhas de cada grupo".</p>
                                <div id="cr_colunas">
                                    <ul class="cr-lista" id="lista_colunas"></ul>
                                    <select id="add_coluna" class="form-control" aria-label="Adicionar coluna"></select>
                                </div>
                                <div id="cr_ordem" class="mt-3">
                                    <label>Ordenar as linhas por</label>
                                    <ul class="cr-lista" id="lista_ordem"></ul>
                                    <button type="button" class="btn btn-sm btn-link px-0" id="add_ordem"><i class="fas fa-plus mr-1"></i>Adicionar ordem</button>
                                </div>
                            </div>
                        </div>

                        <div class="card">
                            <div class="card-header"><h2 class="card-title">Filtros</h2></div>
                            <div class="card-body">
                                <p class="ajuda">Use <i class="fas fa-question"></i> para pedir o valor cada vez que o relatório for aberto.</p>
                                <div id="filtro_relatorio" class="filtro-avancado"></div>
                                <div id="card_opcoes" class="mt-3"><div id="lista_opcoes"></div></div>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="col-12 col-xl-7">
                    <?php if (!$edicao): ?>
                        <div class="card d-none" id="card_modelos">
                            <div class="card-header"><h2 class="card-title">Modelos prontos</h2></div>
                            <div class="card-body">
                                <p class="ajuda">Comece por um modelo e ajuste o que quiser, ou escolha um assunto para montar do zero.</p>
                                <div id="lista_modelos"></div>
                            </div>
                        </div>
                    <?php endif ?>
                    <div class="card cr-previa" id="card_previa">
                        <div class="card-header d-flex align-items-center justify-content-between">
                            <h2 class="card-title">Prévia</h2>
                            <small class="text-muted ml-auto" id="previa_estado" aria-live="polite"></small>
                            <?php if (!$edicao): ?>
                                <button type="button" class="btn btn-sm btn-link py-0 pr-0 ml-2" id="btn_modelos">Modelos prontos</button>
                            <?php endif ?>
                        </div>
                        <div class="card-body" id="previa_relatorio">
                            <p class="cr-vazio"><i class="fas fa-chart-bar mr-1"></i>Escolha o assunto para ver os dados aqui.</p>
                        </div>
                    </div>
                </div>
            </div>

            <?php if ($edicao): ?>
                <div class="secoes-recolhiveis mt-3">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <a href="<?= base_url('general/custom_reports') ?>" class="btn btn-outline-secondary">Cancelar</a>
                <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
