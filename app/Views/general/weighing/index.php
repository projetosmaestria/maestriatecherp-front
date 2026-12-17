<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
/*
 * Pesagem (Balança) (TfrmPesagem do desktop): filtros, lista das pesagens, prévia, o cadastro da pesagem (entrada,
 * saída, tara ou alteração da finalizada) com o peso da balança ou manual, o ticket e a exportação. Montado por index.js.
 */
?>

<style>
    .selo-pesagem { display: inline-block; padding: .1rem .5rem; border-radius: 1rem; font-size: .75rem; font-weight: 600; white-space: nowrap; background: #eef0f2; color: #5f6b76; }
    .selo-pesagem.ENTRADA, .selo-pesagem.SAIDA { background: #fff4e0; color: #9a5b00; }
    .selo-pesagem.ENTRADA_SAIDA { background: #e6f4ea; color: #1e7b34; }
    .selo-pesagem.TARA { background: #e8f1fb; color: #1d5fa8; }
    .situacoes-pesagem { display: flex; flex-wrap: wrap; gap: .25rem .9rem; padding-top: .35rem; }
    #datatable-pesagem tbody tr { cursor: pointer; }
    .peso-num { font-variant-numeric: tabular-nums; white-space: nowrap; }
    .visor-peso { border: 1px solid #dee2e6; border-radius: .5rem; padding: .75rem 1rem; background: #f8f9fa; }
    .visor-peso .valor { font-size: 2.2rem; font-weight: 700; font-variant-numeric: tabular-nums; line-height: 1.1; }
    .visor-peso .valor small { font-size: 1rem; font-weight: 600; color: #6c757d; }
    .visor-peso .estado { font-size: .8rem; font-weight: 600; }
    .visor-peso .estado.estavel { color: #1e7b34; }
    .visor-peso .estado.oscilando { color: #b02a37; }
    .visor-peso input.peso-manual { font-size: 1.8rem; font-weight: 700; font-variant-numeric: tabular-nums; height: auto; }
    .pesos-anteriores { display: flex; flex-wrap: wrap; gap: .5rem 1.5rem; }
    .pesos-anteriores div small { display: block; color: #6c757d; }
    .pesos-anteriores div strong { font-variant-numeric: tabular-nums; }
    .campo-busca-grupo .form-control[readonly] { background: #fff; }
    #modal-pesagem .secao-titulo { font-size: .8rem; font-weight: 700; text-transform: uppercase; letter-spacing: .03em; color: #6c757d; margin: 1rem 0 .5rem; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Pesagem (Balança)</h1>
                <p>Entrada, saída e tara dos veículos na balança rodoviária, com o ticket e o relatório.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-pesagem-balanca', 'a pesagem') ?>
                <button type="button" id="btnExcluirSelecionadas" class="btn btn-outline-danger" disabled>
                    <i class="fas fa-trash-alt mr-1"></i> Excluir selecionadas
                </button>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx" data-completo="1" title="Com todas as informações da pesagem, e não só as colunas da grid"><i class="fas fa-file-excel text-success mr-2"></i>Planilha com todos os dados</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório de Pesagem (PDF)</a>
                    </div>
                </div>
                <button type="button" id="btnNova" class="btn btn-primary"><i class="fas fa-plus mr-1"></i> Nova pesagem</button>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('001.06', 'data-aviso-contatos') ?> <?= bloqueio_permissao('203.04', 'data-aviso-excluir') ?> <?= bloqueio_permissao('203.05', 'data-aviso-relatorio') ?> <?= bloqueio_permissao('203.06', 'data-aviso-ticket') ?>>
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Placa ou número do ticket">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_de">Entrada de</label>
                        <input type="date" id="filtro_de" class="form-control filtro-recarrega">
                    </div>
                    <div class="form-group">
                        <label for="filtro_ate">até</label>
                        <input type="date" id="filtro_ate" class="form-control filtro-recarrega">
                    </div>
                    <div class="form-group filtro-largo">
                        <label>Situação</label>
                        <div class="situacoes-pesagem" id="filtro_situacoes"></div>
                    </div>
                    <div class="form-group mais-filtros d-none">
                        <label for="filtro_saida_de">Saída de</label>
                        <input type="date" id="filtro_saida_de" class="form-control filtro-recarrega">
                    </div>
                    <div class="form-group mais-filtros d-none">
                        <label for="filtro_saida_ate">até</label>
                        <input type="date" id="filtro_saida_ate" class="form-control filtro-recarrega">
                    </div>
                    <div class="form-group mais-filtros d-none">
                        <label for="filtro_produto_nome">Produto</label>
                        <div class="input-group campo-busca-grupo" data-filtro="produto" data-busca="produto" data-titulo="Selecionar produto">
                            <input type="text" id="filtro_produto_nome" class="form-control" readonly placeholder="Todos">
                            <input type="hidden" id="filtro_produto">
                            <div class="input-group-append"><button type="button" class="btn btn-outline-secondary btn-buscar" aria-label="Buscar produto"><i class="fas fa-search"></i></button></div>
                        </div>
                    </div>
                    <div class="form-group mais-filtros d-none">
                        <label for="filtro_cliente_nome">Cliente</label>
                        <div class="input-group campo-busca-grupo" data-filtro="cliente" data-busca="cliente" data-titulo="Selecionar cliente">
                            <input type="text" id="filtro_cliente_nome" class="form-control" readonly placeholder="Todos">
                            <input type="hidden" id="filtro_cliente">
                            <div class="input-group-append"><button type="button" class="btn btn-outline-secondary btn-buscar" aria-label="Buscar cliente"><i class="fas fa-search"></i></button></div>
                        </div>
                    </div>
                    <div class="form-group mais-filtros d-none">
                        <label for="filtro_contato">Origem/destino</label>
                        <select id="filtro_contato" class="custom-select filtro-recarrega" disabled><option value="">Todos</option></select>
                    </div>
                    <div class="form-group mais-filtros d-none">
                        <label for="filtro_operador_nome">Operador</label>
                        <div class="input-group campo-busca-grupo" data-filtro="operador" data-busca="operador" data-titulo="Selecionar operador">
                            <input type="text" id="filtro_operador_nome" class="form-control" readonly placeholder="Todos">
                            <input type="hidden" id="filtro_operador">
                            <div class="input-group-append"><button type="button" class="btn btn-outline-secondary btn-buscar" aria-label="Buscar operador"><i class="fas fa-search"></i></button></div>
                        </div>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo da pesagem, inclusive os que não aparecem na grid">
                                <i class="fas fa-sliders-h mr-1"></i> Filtro avançado <span class="badge badge-primary fa-qtd d-none"></span>
                            </button>
                            <button type="button" class="btn btn-outline-primary dropdown-toggle dropdown-toggle-split" data-toggle="dropdown" aria-expanded="false" title="Filtros salvos e prontos">
                                <span class="sr-only">Filtros salvos</span>
                            </button>
                            <div class="dropdown-menu dropdown-menu-right" id="menu_filtros_salvos"></div>
                        </div>
                        <button type="button" id="btnColunasGrid" class="btn btn-outline-secondary" title="Escolher as colunas da grid (vale só para você)">
                            <i class="fas fa-columns mr-1"></i> Colunas
                        </button>
                        <button type="button" id="btnMaisFiltros" class="btn btn-light border" aria-expanded="false"><i class="fas fa-chevron-down mr-1"></i> <span>Mais filtros</span></button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar aos filtros iniciais"><i class="fas fa-eraser mr-1"></i> Limpar</button>
                    </div>
                </form>
                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
                <p class="ajuda mb-0 mt-1">As pesagens da balança rodoviária. As que estão em aberto (só com a entrada ou só com a saída) aparecem sempre, fora do período.
                    Clique numa pesagem para ver os dados; dê dois cliques para fazer a próxima pesagem ou alterar.</p>
            </div>
        </div>
        <div class="card tn-card-grid">
            <div class="card-body">
                <div id="grid-lista"></div>
            </div>
        </div>
    </div>
</div>

<div class="modal fade" id="modal-pesagem" tabindex="-1" role="dialog" aria-labelledby="titulo_pesagem" aria-hidden="true" data-backdrop="static">
    <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="titulo_pesagem">Pesagem</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <form id="form-pesagem" onsubmit="return false" autocomplete="off">
                    <div class="row">
                        <div class="col-lg-5">
                            <div id="bloco_etapa" class="form-group">
                                <label for="p_etapa">Pesagem de</label>
                                <select id="p_etapa" class="custom-select"></select>
                            </div>
                            <div id="aviso_veiculo" class="alert alert-info small py-2 d-none" role="status"></div>
                            <div id="bloco_pesar">
                                <div class="visor-peso mb-2">
                                    <div class="d-flex justify-content-between align-items-center mb-1">
                                        <span class="small font-weight-bold text-muted" id="rotulo_peso">Peso</span>
                                        <div class="btn-group btn-group-sm btn-group-toggle" id="modo_peso" role="group" aria-label="Forma do peso">
                                            <button type="button" class="btn btn-outline-secondary" data-modo="AUTOMATICO"><i class="fas fa-weight mr-1"></i>Balança</button>
                                            <button type="button" class="btn btn-outline-secondary" data-modo="MANUAL"><i class="fas fa-keyboard mr-1"></i>Manual</button>
                                        </div>
                                    </div>
                                    <div id="leitura_balanca">
                                        <div class="valor"><span id="peso_lido">—</span> <small>kg</small></div>
                                        <div class="estado" id="estado_balanca" aria-live="polite"></div>
                                    </div>
                                    <div id="leitura_manual" class="d-none">
                                        <div class="input-group">
                                            <input type="number" id="p_peso" class="form-control peso-manual" min="0" step="1" inputmode="numeric" aria-label="Peso em kg">
                                            <div class="input-group-append"><span class="input-group-text">kg</span></div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div class="pesos-anteriores mb-2" id="pesos_anteriores"></div>
                            <div id="bloco_datas" class="d-none">
                                <div class="secao-titulo">Datas e horas</div>
                                <div class="form-row">
                                    <div class="form-group col-7"><label for="p_data_ent">Entrada</label><input type="date" id="p_data_ent" class="form-control"></div>
                                    <div class="form-group col-5"><label for="p_hora_ent">Hora</label><input type="time" id="p_hora_ent" class="form-control"></div>
                                    <div class="form-group col-7"><label for="p_data_sai">Saída</label><input type="date" id="p_data_sai" class="form-control"></div>
                                    <div class="form-group col-5"><label for="p_hora_sai">Hora</label><input type="time" id="p_hora_sai" class="form-control"></div>
                                </div>
                                <p class="ajuda small mb-0" id="ajuda_datas"></p>
                            </div>
                            <div class="secao-titulo">Pesos da nota</div>
                            <div class="form-row">
                                <div class="form-group col-6"><label for="p_nota">Nota</label><input type="text" id="p_nota" class="form-control" maxlength="10"></div>
                                <div class="form-group col-6"><label for="p_peso_nota">Peso da nota (kg)</label><input type="number" id="p_peso_nota" class="form-control" min="0" step="1"></div>
                                <div class="form-group col-6"><label for="p_tara_desconto" id="rotulo_tara">Tara/desconto (kg)</label><input type="number" id="p_tara_desconto" class="form-control" min="0" step="1"></div>
                                <div class="form-group col-6"><label for="p_valor_ticket">Valor do ticket (R$)</label><input type="number" id="p_valor_ticket" class="form-control" min="0" step="0.01"></div>
                                <div class="form-group col-12 d-none" id="bloco_empresa"><label for="p_empresa">Empresa do título a receber</label><select id="p_empresa" class="custom-select"></select></div>
                            </div>
                            <p class="ajuda small mb-0" id="ajuda_ticket"></p>
                        </div>
                        <div class="col-lg-7">
                            <div class="secao-titulo mt-lg-0">Veículo e motorista</div>
                            <div class="form-row">
                                <div class="form-group col-sm-6">
                                    <label for="p_placa">Placa</label>
                                    <div class="input-group">
                                        <input type="text" id="p_placa" class="form-control text-uppercase" maxlength="8" placeholder="AAA-9A99">
                                        <input type="hidden" id="p_veiculo">
                                        <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btnBuscarVeiculo" aria-label="Buscar veículo"><i class="fas fa-search"></i></button></div>
                                    </div>
                                    <small class="text-muted" id="nome_veiculo"></small>
                                </div>
                                <div class="form-group col-sm-6">
                                    <label for="p_placa_cavalo">Cavalo</label>
                                    <div class="input-group">
                                        <input type="text" id="p_placa_cavalo" class="form-control text-uppercase" maxlength="8" placeholder="AAA-9A99">
                                        <input type="hidden" id="p_cavalo">
                                        <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btnBuscarCavalo" aria-label="Buscar cavalo"><i class="fas fa-search"></i></button></div>
                                    </div>
                                </div>
                                <div class="form-group col-sm-6">
                                    <label for="p_motorista_nome">Motorista</label>
                                    <div class="input-group">
                                        <input type="text" id="p_motorista_nome" class="form-control text-uppercase" maxlength="150" placeholder="Escolha ou digite o nome">
                                        <input type="hidden" id="p_motorista">
                                        <div class="input-group-append">
                                            <button type="button" class="btn btn-outline-secondary" id="btnBuscarMotorista" aria-label="Buscar motorista"><i class="fas fa-search"></i></button>
                                        </div>
                                    </div>
                                </div>
                                <div class="form-group col-sm-6">
                                    <label for="p_operador_nome">Operador</label>
                                    <div class="input-group campo-busca-grupo" data-campo="operador" data-busca="operador" data-titulo="Selecionar operador">
                                        <input type="text" id="p_operador_nome" class="form-control" readonly>
                                        <input type="hidden" id="p_operador">
                                        <div class="input-group-append"><button type="button" class="btn btn-outline-secondary btn-buscar" aria-label="Buscar operador"><i class="fas fa-search"></i></button></div>
                                    </div>
                                </div>
                            </div>
                            <div class="secao-titulo">Carga</div>
                            <div class="form-row">
                                <div class="form-group col-sm-6">
                                    <label for="p_cliente_nome">Cliente</label>
                                    <div class="input-group campo-busca-grupo" data-campo="cliente" data-busca="cliente" data-titulo="Selecionar cliente">
                                        <input type="text" id="p_cliente_nome" class="form-control" readonly>
                                        <input type="hidden" id="p_cliente">
                                        <div class="input-group-append"><button type="button" class="btn btn-outline-secondary btn-buscar" aria-label="Buscar cliente"><i class="fas fa-search"></i></button></div>
                                    </div>
                                </div>
                                <div class="form-group col-sm-6">
                                    <label for="p_contato">Origem/destino</label>
                                    <div class="input-group">
                                        <select id="p_contato" class="custom-select" disabled><option value="">Sem origem/destino</option></select>
                                        <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btnNovoContato" title="Cadastrar uma origem/destino do cliente" aria-label="Cadastrar origem/destino"><i class="fas fa-plus"></i></button></div>
                                    </div>
                                </div>
                                <div class="form-group col-sm-6">
                                    <label for="p_produto_nome">Produto</label>
                                    <div class="input-group campo-busca-grupo" data-campo="produto" data-busca="produto" data-titulo="Selecionar produto">
                                        <input type="text" id="p_produto_nome" class="form-control" readonly>
                                        <input type="hidden" id="p_produto">
                                        <div class="input-group-append"><button type="button" class="btn btn-outline-secondary btn-buscar" aria-label="Buscar produto"><i class="fas fa-search"></i></button></div>
                                    </div>
                                </div>
                                <div class="form-group col-sm-6">
                                    <label for="p_fornecedor_nome">Fornecedor</label>
                                    <div class="input-group campo-busca-grupo" data-campo="fornecedor" data-busca="fornecedor" data-titulo="Selecionar fornecedor">
                                        <input type="text" id="p_fornecedor_nome" class="form-control" readonly>
                                        <input type="hidden" id="p_fornecedor">
                                        <div class="input-group-append"><button type="button" class="btn btn-outline-secondary btn-buscar" aria-label="Buscar fornecedor"><i class="fas fa-search"></i></button></div>
                                    </div>
                                </div>
                                <div class="form-group col-sm-6 campo-opcional" data-parametro="transportadora">
                                    <label for="p_transportadora_nome">Transportadora</label>
                                    <div class="input-group campo-busca-grupo" data-campo="transportadora" data-busca="fornecedor" data-titulo="Selecionar transportadora">
                                        <input type="text" id="p_transportadora_nome" class="form-control" readonly>
                                        <input type="hidden" id="p_transportadora">
                                        <div class="input-group-append"><button type="button" class="btn btn-outline-secondary btn-buscar" aria-label="Buscar transportadora"><i class="fas fa-search"></i></button></div>
                                    </div>
                                </div>
                                <div class="form-group col-4 col-sm-2 campo-opcional" data-parametro="revisao"><label for="p_revisao">Revisão</label><input type="text" id="p_revisao" class="form-control text-uppercase" maxlength="10"></div>
                                <div class="form-group col-4 col-sm-2 campo-opcional" data-parametro="traco"><label for="p_traco">Traço</label><input type="text" id="p_traco" class="form-control text-uppercase" maxlength="10"></div>
                                <div class="form-group col-4 col-sm-2 campo-opcional" data-parametro="temperatura"><label for="p_temperatura">Temp. (°C)</label><input type="number" id="p_temperatura" class="form-control" step="0.1"></div>
                                <div class="form-group col-12"><label for="p_observacao">Observação</label><textarea id="p_observacao" class="form-control" rows="2" maxlength="5000"></textarea></div>
                            </div>
                        </div>
                    </div>
                </form>
                <div class="secoes-recolhiveis mt-2 d-none" id="bloco_historico">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            </div>
            <div class="modal-footer justify-content-between">
                <div class="d-flex flex-wrap align-items-center" style="gap:.5rem">
                    <div class="custom-control custom-checkbox">
                        <input type="checkbox" class="custom-control-input" id="p_imprimir" checked>
                        <label class="custom-control-label" for="p_imprimir">Imprimir o ticket ao gravar</label>
                    </div>
                    <select id="p_formato_ticket" class="custom-select custom-select-sm w-auto" aria-label="Papel do ticket" title="Fica lembrado neste computador">
                        <option value="80">Bobina 80 mm</option>
                        <option value="A5">Folha A5</option>
                    </select>
                </div>
                <div>
                    <button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
                    <button type="button" class="btn btn-primary" id="btnGravar"><i class="fas fa-check mr-1"></i> Gravar</button>
                </div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
