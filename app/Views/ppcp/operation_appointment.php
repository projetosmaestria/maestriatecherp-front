<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * PPCP > Apontamento direto (terminal de chão de fábrica). Uma página: leitura do código de barras, dados da operação
 * com cronômetros e botões grandes (atalhos do desktop F4, F5, F6, F7, F9, F10) e as seções Entradas, Apontamentos,
 * Paradas, Observações e Histórico. Lógica em public/dist/js/ppcp/operation_appointment.js; CSS exclusivo em
 * public/dist/css/ppcp_apontamento.css.
 */
?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Apontamento direto</h1>
                <p>Leia o código de barras da operação para apontar a produção no chão de fábrica</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-apontamento-direto', 'o apontamento direto') ?>
                <a href="<?= base_url('ppcp/operations_panel') ?>" class="btn btn-outline-secondary" title="Consulta das operações e dos apontamentos">
                    <i class="fas fa-list-ul mr-1"></i> Operações/Apontamentos
                </a>
            </div>
        </header>
    </div>
</div>

<div class="content tela ap-terminal" <?= $atributosAvisos ?>>
    <div class="container-fluid">

        <!-- Leitura do código de barras -->
        <div class="card ap-leitura">
            <div class="card-body">
                <form id="form_leitura" novalidate onsubmit="return false">
                    <label for="cod_barras" class="mb-1"><i class="fas fa-barcode mr-1"></i> Código de barras da operação</label>
                    <div class="ap-leitura-linha">
                        <input type="text" id="cod_barras" class="form-control form-control-lg ap-leitura-campo" inputmode="numeric" autocomplete="off"
                            placeholder="Leia ou digite o código e tecle Enter" aria-describedby="ajuda_leitura">
                        <button type="submit" class="btn btn-primary btn-lg" id="btn_ler"><i class="fas fa-search mr-1"></i> Abrir</button>
                        <button type="button" class="btn btn-outline-secondary btn-lg" id="btn_limpar" title="Limpar e ler outra operação"><i class="fas fa-times"></i><span class="d-none d-sm-inline ml-1">Limpar</span></button>
                    </div>
                    <small id="ajuda_leitura" class="ajuda d-none d-md-block">Atalhos: F4 iniciar · F5 finalizar apontamento · F6 pausar · F7 retomar · F9 observações · F10 finalizar operação</small>
                </form>
            </div>
        </div>

        <!-- Operação lida -->
        <div class="card ap-operacao d-none" id="card_operacao">
            <div class="card-body">
                <div class="ap-operacao-topo">
                    <div class="ap-operacao-titulo">
                        <h2 id="op_produto">-</h2>
                        <div class="ap-operacao-sub" id="op_subtitulo"></div>
                    </div>
                    <span class="badge ap-selo" id="op_situacao">-</span>
                </div>

                <div class="ap-aviso d-none" id="op_aviso" role="status"></div>

                <dl class="ap-dados">
                    <div><dt>Ordem de produção</dt><dd id="op_producao">-</dd></div>
                    <div><dt>Quantidade</dt><dd id="op_quantidade" class="grid-numero">-</dd></div>
                    <div><dt>Célula de trabalho</dt><dd><span id="op_celula">-</span> <span class="badge" id="op_celula_tipo"></span>
                        <button type="button" class="btn btn-link btn-sm p-0 ml-1 ap-trocar" id="btn_trocar_celula" title="Alterar a célula desta operação"><i class="fas fa-pen"></i><span class="sr-only">Alterar célula</span></button></dd></div>
                    <div><dt>Recurso</dt><dd><span id="op_recurso">-</span>
                        <button type="button" class="btn btn-link btn-sm p-0 ml-1 ap-trocar" id="btn_trocar_recurso" title="Alterar o recurso desta operação"><i class="fas fa-pen"></i><span class="sr-only">Alterar recurso</span></button></dd></div>
                    <div><dt>Tempo previsto</dt><dd id="op_tempo_previsto" class="grid-numero">-</dd></div>
                    <div><dt>Produzido / perdido</dt><dd id="op_produzido" class="grid-numero">-</dd></div>
                </dl>

                <div class="ap-cronometros" aria-live="off">
                    <div class="ap-cronometro">
                        <span class="ap-cronometro-rotulo">Tempo decorrido</span>
                        <span class="ap-cronometro-valor" id="crono_decorrido">00:00:00</span>
                        <small>desde o início da operação</small>
                    </div>
                    <div class="ap-cronometro">
                        <span class="ap-cronometro-rotulo">Tempo de esforço</span>
                        <span class="ap-cronometro-valor" id="crono_esforco">00:00:00</span>
                        <small>soma dos apontamentos</small>
                    </div>
                    <div class="ap-cronometro" id="crono_celula_bloco">
                        <span class="ap-cronometro-rotulo">Tempo restante da célula</span>
                        <span class="ap-cronometro-valor" id="crono_restante">--:--:--</span>
                        <small id="crono_celula_total">tempo da célula não informado</small>
                    </div>
                </div>

                <div class="ap-botoes">
                    <button type="button" class="btn btn-success btn-lg" id="btn_iniciar" data-acao="apontar"><i class="fas fa-play"></i><span>Iniciar</span><kbd>F4</kbd></button>
                    <button type="button" class="btn btn-warning btn-lg" id="btn_pausar" data-acao="apontar"><i class="fas fa-pause"></i><span>Pausar</span><kbd>F6</kbd></button>
                    <button type="button" class="btn btn-info btn-lg" id="btn_retomar" data-acao="apontar"><i class="fas fa-play-circle"></i><span>Retomar</span><kbd>F7</kbd></button>
                    <button type="button" class="btn btn-primary btn-lg" id="btn_finalizar_apontamento" data-acao="apontar"><i class="fas fa-flag-checkered"></i><span>Finalizar apontamento</span><kbd>F5</kbd></button>
                    <button type="button" class="btn btn-outline-success btn-lg" id="btn_finalizar_operacao" data-acao="apontar"><i class="fas fa-check-double"></i><span>Finalizar operação</span><kbd>F10</kbd></button>
                </div>
            </div>
        </div>

        <div class="d-none" id="secoes_operacao">
            <!-- Entradas -->
            <div class="card">
                <div class="card-header"><h2 class="card-title"><i class="fas fa-dolly mr-1"></i> Entradas <small class="text-muted" id="total_entradas"></small></h2></div>
                <div class="card-body">
                    <form id="form_entrada" class="ap-form-linha" novalidate onsubmit="return false">
                        <div class="form-group">
                            <label for="entrada_quantidade" class="obrigatorio">Quantidade</label>
                            <input type="number" step="any" min="0" inputmode="decimal" class="form-control" id="entrada_quantidade">
                        </div>
                        <div class="form-group ap-fornecedor d-none">
                            <label for="entrada_fornecedor_texto" class="obrigatorio">Fornecedor</label>
                            <div class="input-group">
                                <input type="hidden" id="entrada_fornecedor">
                                <input type="text" class="form-control" id="entrada_fornecedor_texto" readonly placeholder="Escolha o fornecedor">
                                <div class="input-group-append">
                                    <button type="button" class="btn btn-outline-secondary" id="btn_entrada_fornecedor" title="Buscar fornecedor"><i class="fas fa-search"></i></button>
                                </div>
                            </div>
                            <small class="ajuda">Célula externa (terceirizada): informe quem vai produzir.</small>
                        </div>
                        <div class="form-group ap-form-botao">
                            <button type="submit" class="btn btn-success btn-block" id="btn_add_entrada" data-acao="apontar"><i class="fas fa-plus mr-1"></i> Registrar entrada</button>
                        </div>
                    </form>
                    <div class="table-responsive">
                        <table class="table grid-padrao ap-tabela">
                            <thead><tr><th>Data</th><th class="text-right">Quantidade</th><th class="ap-col-externa">Fornecedor</th><th>Cód. barras</th><th class="text-right">Ações</th></tr></thead>
                            <tbody id="lista_entradas"></tbody>
                        </table>
                    </div>
                </div>
            </div>

            <!-- Apontamentos -->
            <div class="card">
                <div class="card-header"><h2 class="card-title"><i class="fas fa-stopwatch mr-1"></i> Apontamentos <small class="text-muted" id="total_apontamentos"></small></h2></div>
                <div class="card-body">
                    <div class="table-responsive">
                        <table class="table grid-padrao ap-tabela">
                            <thead><tr><th>Início</th><th>Término</th><th class="text-right">Duração</th><th class="text-right">Produzido</th><th class="text-right">Perdido</th><th class="ap-col-externa">Fornecedor</th><th>Situação</th><th class="text-right">Ações</th></tr></thead>
                            <tbody id="lista_apontamentos"></tbody>
                        </table>
                    </div>

                    <div class="ap-manual">
                        <a class="ap-manual-abrir" data-toggle="collapse" href="#bloco_manual" role="button" aria-expanded="false" aria-controls="bloco_manual" id="link_manual">
                            <i class="fas fa-keyboard mr-1"></i> Apontamento manual <small class="text-muted">· informar início, término e quantidades</small> <i class="fas fa-angle-down ml-1"></i>
                        </a>
                        <div class="collapse" id="bloco_manual">
                            <form id="form_manual" novalidate onsubmit="return false">
                                <div class="row">
                                    <div class="col-6 col-md-3 form-group">
                                        <label for="manual_data_inicio" class="obrigatorio">Data de início</label>
                                        <input type="date" class="form-control" id="manual_data_inicio">
                                    </div>
                                    <div class="col-6 col-md-3 form-group">
                                        <label for="manual_hora_inicio" class="obrigatorio">Hora de início</label>
                                        <input type="time" step="1" class="form-control" id="manual_hora_inicio">
                                    </div>
                                    <div class="col-6 col-md-3 form-group">
                                        <label for="manual_data_fim" class="obrigatorio">Data de término</label>
                                        <input type="date" class="form-control" id="manual_data_fim">
                                    </div>
                                    <div class="col-6 col-md-3 form-group">
                                        <label for="manual_hora_fim" class="obrigatorio">Hora de término</label>
                                        <input type="time" step="1" class="form-control" id="manual_hora_fim">
                                    </div>
                                    <div class="col-6 col-md-3 form-group">
                                        <label for="manual_produzido">Produzido</label>
                                        <input type="number" step="any" min="0" inputmode="decimal" class="form-control" id="manual_produzido">
                                    </div>
                                    <div class="col-6 col-md-3 form-group">
                                        <label for="manual_perdido">Perdido</label>
                                        <input type="number" step="any" min="0" inputmode="decimal" class="form-control" id="manual_perdido" value="0">
                                    </div>
                                    <div class="col-12 col-md-6 form-group ap-fornecedor d-none">
                                        <label for="manual_fornecedor_texto" class="obrigatorio">Fornecedor</label>
                                        <div class="input-group">
                                            <input type="hidden" id="manual_fornecedor">
                                            <input type="text" class="form-control" id="manual_fornecedor_texto" readonly placeholder="Escolha o fornecedor">
                                            <div class="input-group-append">
                                                <button type="button" class="btn btn-outline-secondary" id="btn_manual_fornecedor" title="Buscar fornecedor"><i class="fas fa-search"></i></button>
                                            </div>
                                        </div>
                                    </div>
                                    <div class="col-12 col-md-6 form-group" id="grupo_manual_entrada">
                                        <label for="manual_entrada" id="rotulo_manual_entrada">Entrada</label>
                                        <select class="form-control" id="manual_entrada"></select>
                                        <small class="ajuda">A entrada (lote recebido na operação) a que este apontamento se refere.</small>
                                    </div>
                                </div>
                                <div class="text-right">
                                    <button type="submit" class="btn btn-primary" id="btn_add_manual" data-acao="manual"><i class="fas fa-save mr-1"></i> Gravar apontamento manual</button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Paradas -->
            <div class="card">
                <div class="card-header"><h2 class="card-title"><i class="fas fa-pause-circle mr-1"></i> Paradas <small class="text-muted" id="total_paradas"></small></h2></div>
                <div class="card-body">
                    <div class="table-responsive">
                        <table class="table grid-padrao ap-tabela">
                            <thead><tr><th>Motivo</th><th>Início</th><th>Término</th><th>Situação</th><th class="text-right">Ações</th></tr></thead>
                            <tbody id="lista_paradas"></tbody>
                        </table>
                    </div>
                </div>
            </div>

            <div class="secoes-recolhiveis">
                <!-- Observações (F9) -->
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_observacoes" role="button" aria-expanded="false" aria-controls="secao_observacoes" id="link_observacoes">
                            <span>Observações <small class="d-none d-md-inline">· anotações da operação (F9) <span id="obs_indicador"></span></small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_observacoes" class="collapse">
                        <div class="card-body">
                            <textarea class="form-control" id="observacao" rows="4" maxlength="5000" placeholder="Anotações sobre a operação (problemas, ajustes, avisos para o próximo turno)"></textarea>
                            <div class="d-flex justify-content-between align-items-center mt-2">
                                <small class="ajuda" id="obs_status"></small>
                                <button type="button" class="btn btn-primary" id="btn_gravar_obs" data-acao="apontar"><i class="fas fa-save mr-1"></i> Gravar observação</button>
                            </div>
                        </div>
                    </div>
                </div>

                <?= $this->include('includes/historico_alteracoes') ?>
            </div>
        </div>
    </div>
</div>

<!-- Finalizar apontamento (F5) -->
<div class="modal fade" id="modal_finalizar" tabindex="-1" role="dialog" aria-labelledby="titulo_finalizar" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered" role="document">
        <div class="modal-content">
            <form id="form_finalizar" novalidate onsubmit="return false">
                <div class="modal-header">
                    <h5 class="modal-title" id="titulo_finalizar"><i class="fas fa-flag-checkered mr-1"></i> Finalizar apontamento</h5>
                    <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
                </div>
                <div class="modal-body">
                    <p class="ajuda mt-0" id="finalizar_resumo"></p>
                    <div class="row">
                        <div class="col-6 form-group">
                            <label for="finalizar_produzido">Produzido</label>
                            <input type="number" step="any" min="0" inputmode="decimal" class="form-control form-control-lg ap-campo-grande" id="finalizar_produzido">
                        </div>
                        <div class="col-6 form-group">
                            <label for="finalizar_perdido">Perdido</label>
                            <input type="number" step="any" min="0" inputmode="decimal" class="form-control form-control-lg ap-campo-grande" id="finalizar_perdido" value="0">
                        </div>
                    </div>
                    <div class="form-group ap-fornecedor d-none">
                        <label for="finalizar_fornecedor_texto" class="obrigatorio">Fornecedor</label>
                        <div class="input-group">
                            <input type="hidden" id="finalizar_fornecedor">
                            <input type="text" class="form-control" id="finalizar_fornecedor_texto" readonly placeholder="Escolha o fornecedor">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary" id="btn_finalizar_fornecedor" title="Buscar fornecedor"><i class="fas fa-search"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="custom-control custom-checkbox">
                        <input type="checkbox" class="custom-control-input" id="finalizar_operacao">
                        <label class="custom-control-label" for="finalizar_operacao">Finalizar também a operação</label>
                    </div>
                    <small class="ajuda">Desmarque se ainda vai apontar mais tempo nesta operação.</small>
                    <div class="campo-alerta" id="finalizar_alerta" aria-live="polite"></div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Cancelar</button>
                    <button type="submit" class="btn btn-primary" id="btn_confirmar_finalizar"><i class="fas fa-check mr-1"></i> Finalizar</button>
                </div>
            </form>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
