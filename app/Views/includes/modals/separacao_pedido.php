<?php /* Modais de separação de produtos do pedido e de novo endereço de entrega (usados com public/dist/js/general/sales/utils/separacao.js). */ ?>
<style>
    /* Estilos para o Modal de Separação de Produtos */
    #sep_produtos_table th,
    #sep_produtos_table td {
        vertical-align: middle !important;
    }
    #sep_produtos_table .input-qtd-separar {
        font-weight: 600;
        font-size: 0.95rem;
    }

    /* Cards de Produto para Visualização Mobile */
    .sep-card-item {
        border-radius: 8px;
        border: 1px solid #e3e6f0;
        background: #fff;
        box-shadow: 0 2px 4px rgba(0,0,0,0.06);
        margin-bottom: 12px;
        transition: border-color 0.2s, box-shadow 0.2s;
        overflow: hidden;
    }
    .sep-card-item.sep-status-complete {
        border-left: 5px solid #28a745 !important;
        background-color: #fbfdfb;
    }
    .sep-card-item.sep-status-partial {
        border-left: 5px solid #ffc107 !important;
        background-color: #fffefb;
    }
    .sep-card-item.sep-status-pending {
        border-left: 5px solid #6c757d !important;
    }
    .sep-card-item.sep-status-faturado {
        border-left: 5px solid #17a2b8 !important;
        background-color: #f7fcfd;
    }
    .table-faturado {
        background-color: #f7fcfd !important;
    }
    .sep-card-header {
        padding: 10px 12px;
        background: rgba(0,0,0,0.02);
        border-bottom: 1px solid #f0f0f0;
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 8px;
    }
    .sep-card-body {
        padding: 12px;
    }
    .sep-metric-box {
        background: #f8f9fa;
        border-radius: 6px;
        padding: 6px 4px;
        text-align: center;
        border: 1px solid #edf0f2;
    }
    .sep-metric-title {
        font-size: 0.72rem;
        color: #6c757d;
        text-transform: uppercase;
        font-weight: 600;
        margin-bottom: 2px;
    }
    .sep-metric-value {
        font-size: 0.95rem;
        font-weight: 700;
        color: #333;
    }
    .sep-progress-wrapper {
        height: 6px;
        background-color: #e9ecef;
        border-radius: 3px;
        overflow: hidden;
    }
    .sep-progress-bar {
        height: 100%;
        transition: width 0.3s ease;
    }
    .sep-card-actions {
        margin-top: 10px;
        padding-top: 10px;
        border-top: 1px dashed #e5e5e5;
    }

    /* Responsividade do Modal de Separação para Telas Mobile */
    @media (max-width: 767.98px) {
        .modal-sep-dialog {
            margin: 0.25rem !important;
            max-width: calc(100% - 0.5rem) !important;
            width: calc(100% - 0.5rem) !important;
        }
        .modal-sep-dialog .modal-content {
            max-height: calc(100vh - 0.5rem);
            border-radius: 8px;
        }
        .modal-sep-dialog .modal-header {
            padding: 0.75rem 1rem;
        }
        .modal-sep-dialog .modal-title {
            font-size: 1.05rem;
        }
        .modal-sep-dialog .modal-body {
            padding: 0.75rem !important;
        }
        .sep-actions-bar {
            flex-direction: column;
            align-items: stretch !important;
            gap: 8px;
        }
        .sep-btn-group-header {
            width: 100%;
            display: flex;
        }
        .sep-btn-group-header .btn {
            flex: 1 1 auto;
            padding: 6px 10px;
        }
        .w-100-mobile {
            width: 100% !important;
        }
    }

    /* Estilos para Modal de Novo Endereço e Seleção de Endereço */
    #modalNovoEnderecoCliente {
        z-index: 1060 !important;
    }
    .modal-backdrop.novo-endereco-backdrop {
        z-index: 1055 !important;
    }
    .sep-address-highlight {
        transition: all 0.25s ease;
        border-left: 4px solid #007bff !important;
        background: #fdfdfe !important;
    }
    .sep-address-highlight:hover {
        background: #f8faff !important;
    }
    .section-separator {
        border-bottom: 2px solid #e9ecef;
        padding-bottom: 5px;
        margin-bottom: 12px;
        color: #0056b3;
        font-size: 0.85rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.5px;
    }
    #sep_select_endereco {
        height: calc(2.25rem + 2px);
        font-weight: 500;
        cursor: pointer;
    }
    #sep_select_endereco option {
        padding: 6px;
    }
</style>

<div class="modal fade" id="modalSepProdutos" tabindex="-1" role="dialog" aria-labelledby="modalSepProdutosLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl modal-dialog-scrollable modal-sep-dialog" role="document">
        <div class="modal-content">
            <div class="modal-header bg-primary text-white">
                <h5 class="modal-title font-weight-bold" id="modalSepProdutosLabel">
                    <i class="fas fa-boxes mr-2"></i>Separação de Produtos - Pedido <span id="sep_pedido_id"></span>
                </h5>
                <button type="button" class="close text-white" data-dismiss="modal" aria-label="Fechar">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body p-3">
                <!-- Loading -->
                <div id="sep_loading" class="text-center py-5">
                    <div class="spinner-border text-primary" role="status" style="width: 3rem; height: 3rem;">
                        <span class="sr-only">Carregando produtos...</span>
                    </div>
                    <div class="mt-3 font-weight-bold text-muted">Carregando produtos do pedido...</div>
                </div>

                <!-- Conteúdo -->
                <div id="sep_conteudo" style="display: none;">
                    <!-- Aviso de Liberação Pendente (quando exigir liberação) -->
                    <div id="sep_aviso_liberacao" class="alert alert-warning d-none">
                        <h5><i class="icon fas fa-exclamation-triangle"></i> Atenção!</h5>
                        Existem <strong id="sep_aviso_liberacao_qtd">0</strong> separação(ões) aguardando liberação neste pedido.
                    </div>

                    <!-- Cabeçalho de informações do pedido -->
                    <div class="card card-outline card-info mb-3">
                        <div class="card-body p-2 p-md-3">
                            <div class="row align-items-center">
                                <div class="col-md-7 col-12 mb-2 mb-md-0">
                                    <span class="text-muted"><i class="fas fa-user mr-1"></i> Cliente:</span>
                                    <strong id="sep_cliente" class="text-dark ml-1"></strong>
                                </div>
                                <div class="col-md-5 col-12 text-md-right">
                                    <span class="text-muted"><i class="fas fa-calendar-alt mr-1"></i> Data:</span>
                                    <strong id="sep_data" class="text-dark ml-1"></strong>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Seleção de Endereço de Separação / Entrega -->
                    <div class="card card-outline card-primary mb-3 shadow-sm" id="sep_card_endereco">
                        <div class="card-header py-2 px-3 bg-light">
                            <div class="d-flex justify-content-between align-items-center w-100">
                                <div class="font-weight-bold text-dark" style="font-size: 0.95rem;">
                                    <i class="fas fa-map-marked-alt text-primary mr-2" style="font-size: 1.1rem;"></i>
                                    <span>Endereço para Separação / Entrega</span>
                                </div>
                                <button type="button" class="btn btn-sm btn-primary shadow-sm font-weight-bold" id="btnNovoEnderecoSep">
                                    <i class="fas fa-plus-circle mr-1"></i> Novo Endereço
                                </button>
                            </div>
                        </div>
                        <div class="card-body p-2 p-md-3">
                            <div class="row align-items-stretch">
                                <div class="col-lg-5 col-md-6 col-12 mb-2 mb-md-0 d-flex flex-column justify-content-center">
                                    <label for="sep_select_endereco" class="font-weight-bold mb-1 text-secondary small text-uppercase">
                                        <i class="fas fa-list-ul mr-1"></i> Selecionar Endereço do Cliente:
                                    </label>
                                    <select class="form-control custom-select" id="sep_select_endereco" style="width: 100%;">
                                        <option value="padrao">Carregando endereços...</option>
                                    </select>
                                </div>
                                <div class="col-lg-7 col-md-6 col-12">
                                    <div class="p-2 px-3 border rounded bg-white shadow-sm h-100 sep-address-highlight" id="sep_box_endereco_detalhes" style="font-size: 0.88rem; min-height: 70px;">
                                        <div class="text-muted py-2"><i class="fas fa-spinner fa-spin mr-1 text-primary"></i> Carregando detalhes do endereço...</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Barra de Ações Rápidas -->
                    <div class="d-flex justify-content-between align-items-center flex-wrap mb-2 sep-actions-bar">
                        <div id="sep_resumo_itens" class="mb-2 mb-md-0 text-muted"></div>
                        <div class="btn-group sep-btn-group-header">
                            <button type="button" class="btn btn-sm btn-outline-success" id="btnSepTudoGeral" title="Marcar todos os produtos como totalmente separados">
                                <i class="fas fa-check-double mr-1"></i>Separar Todos
                            </button>
                            <button type="button" class="btn btn-sm btn-outline-secondary" id="btnRestaurarOriginal" title="Restaurar quantidades para o estado original">
                                <i class="fas fa-undo mr-1"></i>Restaurar
                            </button>
                        </div>
                    </div>

                    <!-- Visualização em Tabela para Desktop e Tablets -->
                    <div class="table-responsive d-none d-md-block" id="sep_desktop_table_wrapper">
                        <table class="table table-bordered table-hover table-striped mb-0" id="sep_produtos_table">
                            <thead class="thead-light">
                                <tr>
                                    <th style="width: 10%;" class="text-center">Código</th>
                                    <th style="width: 35%;">Descrição</th>
                                    <th style="width: 10%;" class="text-center">Quantidade</th>
                                    <th style="width: 15%;" class="text-center">Qtd. Separada</th>
                                    <th style="width: 10%;" class="text-center">Qtd. Faturada</th>
                                    <th style="width: 20%;" class="text-center">Separação / Ações</th>
                                </tr>
                            </thead>
                            <tbody id="sep_produtos_tbody">
                            </tbody>
                        </table>
                    </div>

                    <!-- Visualização em Cards para Dispositivos Móveis -->
                    <div class="d-block d-md-none" id="sep_produtos_cards">
                    </div>
                </div>
            </div>
            <div class="modal-footer justify-content-end">
                <button type="button" class="btn btn-secondary mr-2" data-dismiss="modal">Fechar</button>
                <button type="button" class="btn btn-success" id="btnSalvarSeparacao">
                    <i class="fas fa-check mr-1"></i>Confirmar Separação
                </button>
            </div>
        </div>
    </div>
</div>


<!-- Modal Cadastro de Novo Endereço / Contato (cli_cont) -->
<div class="modal fade" id="modalNovoEnderecoCliente" tabindex="-1" role="dialog" aria-labelledby="modalNovoEnderecoLabel" aria-hidden="true" data-backdrop="static">
    <div class="modal-dialog modal-lg modal-dialog-scrollable" role="document">
        <div class="modal-content shadow-lg border-primary">
            <div class="modal-header bg-primary text-white">
                <h5 class="modal-title font-weight-bold" id="modalNovoEnderecoLabel">
                    <i class="fas fa-map-marker-alt mr-2"></i>Cadastrar Novo Endereço / Contato
                </h5>
                <button type="button" class="close text-white" id="btnFecharNovoEnderecoHeader" aria-label="Fechar">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body p-3 p-md-4">
                <form id="formNovoEnderecoCliente" novalidate>
                    <input type="hidden" id="cli_cont_cliente_id" name="cliente_id" value="">
                    <input type="hidden" id="cli_cont_sequencia" name="sequencia" value="0">
                    <input type="hidden" id="cli_cont_sincronizado" name="sincronizado" value="0">

                    <!-- Alerta de Cliente Vinculado -->
                    <div class="alert alert-light border mb-3 py-2 px-3 d-flex align-items-center">
                        <i class="fas fa-user-circle text-primary mr-2 fa-lg"></i>
                        <div>
                            <span class="text-muted small d-block">Cliente Vinculado:</span>
                            <strong id="cli_cont_cliente_nome_info" class="text-dark"></strong>
                        </div>
                    </div>



                    <div class="form-row">
                        <div class="form-group col-md-4 col-sm-6 col-12">
                            <label for="cli_cont_cep" class="font-weight-bold">
                                CEP <span class="text-danger">*</span>
                            </label>
                            <div class="input-group">
                                <input type="text" class="form-control" id="cli_cont_cep" name="cep" placeholder="00000-000" maxlength="9" required>
                                <div class="input-group-append">
                                    <button class="btn btn-outline-secondary" type="button" id="btnBuscarCepManual" title="Buscar CEP">
                                        <i class="fas fa-search" id="iconBuscarCep"></i>
                                        <i class="fas fa-spinner fa-spin text-primary d-none" id="iconBuscarCepLoading"></i>
                                    </button>
                                </div>
                            </div>
                            <small class="form-text text-muted" id="cli_cont_cep_help">Digite o CEP para buscar o endereço automaticamente.</small>
                        </div>

                        <div class="form-group col-md-8 col-sm-6 col-12">
                            <label for="cli_cont_endereco" class="font-weight-bold">
                                Logradouro / Endereço <span class="text-danger">*</span>
                            </label>
                            <input type="text" class="form-control" id="cli_cont_endereco" name="endereco" placeholder="Rua, Avenida, Estrada..." maxlength="100" required>
                        </div>
                    </div>

                    <div class="form-row">
                        <div class="form-group col-md-3 col-sm-4 col-12">
                            <label for="cli_cont_numero" class="font-weight-bold">
                                Número <span class="text-danger">*</span>
                            </label>
                            <input type="text" class="form-control" id="cli_cont_numero" name="numero" placeholder="Nº ou S/N" maxlength="10" required>
                        </div>

                        <div class="form-group col-md-5 col-sm-8 col-12">
                            <label for="cli_cont_complemento">Complemento</label>
                            <input type="text" class="form-control" id="cli_cont_complemento" name="complemento" placeholder="Apto, Sala, Bloco, Galpão..." maxlength="255">
                        </div>

                        <div class="form-group col-md-4 col-sm-6 col-12">
                            <label for="cli_cont_bairro" class="font-weight-bold">
                                Bairro <span class="text-danger">*</span>
                            </label>
                            <input type="text" class="form-control" id="cli_cont_bairro" name="bairro" placeholder="Bairro" maxlength="100" required>
                        </div>
                    </div>

                    <div class="form-row">
                        <div class="form-group col-md-4 col-sm-6 col-12">
                            <label for="cli_cont_cidade" class="font-weight-bold">
                                Cidade <span class="text-danger">*</span>
                            </label>
                            <input type="text" class="form-control" id="cli_cont_cidade" name="cidade" placeholder="Cidade" maxlength="50" required>
                        </div>

                        <div class="form-group col-md-2 col-sm-3 col-6">
                            <label for="cli_cont_estado" class="font-weight-bold">
                                UF <span class="text-danger">*</span>
                            </label>
                            <input type="text" class="form-control text-uppercase" id="cli_cont_estado" name="estado" placeholder="UF" maxlength="2" required>
                        </div>

                        <div class="form-group col-md-3 col-sm-4 col-6">
                            <label for="cli_cont_codigo_cidade_ibge">Cód. IBGE</label>
                            <input type="text" class="form-control" id="cli_cont_codigo_cidade_ibge" name="codigo_cidade_ibge" placeholder="IBGE">
                        </div>

                        <div class="form-group col-md-3 col-sm-5 col-12">
                            <label for="cli_cont_pais">País</label>
                            <input type="text" class="form-control" id="cli_cont_pais" name="pais" value="1058" maxlength="4">
                        </div>
                    </div>



                    <div class="form-row">
                        <div class="form-group col-md-6 col-12">
                            <label for="cli_cont_identificador" class="font-weight-bold">
                                Identificador / Apelido do Endereço
                            </label>
                            <input type="text" class="form-control" id="cli_cont_identificador" name="identificador" placeholder="Ex: Galpão 02, Obra Centro, Matriz, Entrega Secundária..." maxlength="100">
                            <small class="form-text text-muted">Facilita a identificação rápida deste endereço no pedido.</small>
                        </div>

                        <div class="form-group col-md-6 col-12">
                            <label for="cli_cont_nome" class="font-weight-bold">
                                Nome do Contato / Responsável <span class="text-danger">*</span>
                            </label>
                            <input type="text" class="form-control" id="cli_cont_nome" name="nome" placeholder="Nome da pessoa ou departamento" maxlength="50" required>
                        </div>
                    </div>

                    <div class="form-row">
                        <div class="form-group col-md-6 col-sm-6 col-12">
                            <label for="cli_cont_setor">Setor</label>
                            <input type="text" class="form-control" id="cli_cont_setor" name="setor" placeholder="Ex: Logística, Compras..." maxlength="20">
                        </div>

                        <div class="form-group col-md-6 col-sm-6 col-12">
                            <label for="cli_cont_ativo" class="font-weight-bold">Status do Registro</label>
                            <select class="form-control custom-select" id="cli_cont_ativo" name="ativo">
                                <option value="S" selected>Ativo</option>
                                <option value="N">Inativo</option>
                            </select>
                        </div>
                    </div>



                    <div class="form-row">
                        <div class="form-group col-md-4 col-sm-6 col-12">
                            <label for="cli_cont_telefone">Telefone</label>
                            <input type="text" class="form-control" id="cli_cont_telefone" name="telefone" placeholder="(00) 0000-0000" maxlength="15">
                        </div>

                        <div class="form-group col-md-2 col-sm-3 col-6">
                            <label for="cli_cont_ramal">Ramal</label>
                            <input type="text" class="form-control" id="cli_cont_ramal" name="ramal" placeholder="Ramal" maxlength="5">
                        </div>

                        <div class="form-group col-md-3 col-sm-6 col-6">
                            <label for="cli_cont_celular">Celular</label>
                            <input type="text" class="form-control" id="cli_cont_celular" name="celular" placeholder="(00) 00000-0000" maxlength="15">
                        </div>

                        <div class="form-group col-md-3 col-sm-6 col-12">
                            <label for="cli_cont_fax">Fax</label>
                            <input type="text" class="form-control" id="cli_cont_fax" name="fax" placeholder="(00) 0000-0000" maxlength="15">
                        </div>
                    </div>

                    <div class="form-row">
                        <div class="form-group col-md-6 col-12">
                            <label for="cli_cont_email">E-mail Principal</label>
                            <input type="email" class="form-control" id="cli_cont_email" name="email" placeholder="contato@empresa.com.br" maxlength="200">
                        </div>

                        <div class="form-group col-md-6 col-12">
                            <label for="cli_cont_email_endereco">E-mail para Envio / NFe do Endereço</label>
                            <input type="email" class="form-control" id="cli_cont_email_endereco" name="email_endereco" placeholder="xml.nfe@empresa.com.br" maxlength="100">
                        </div>
                    </div>

                    <!-- Observações -->
                    <div class="form-group mt-3">
                        <label for="cli_cont_observacoes" class="font-weight-bold">
                            <i class="fas fa-sticky-note mr-1 text-primary"></i> Observações do Endereço / Contato
                        </label>
                        <textarea class="form-control" id="cli_cont_observacoes" name="observacoes" rows="2" placeholder="Informações adicionais, horários de recebimento, pontos de referência..." maxlength="255"></textarea>
                    </div>
                </form>
            </div>
            <div class="modal-footer justify-content-between bg-light">
                <button type="button" class="btn btn-secondary font-weight-bold" id="btnCancelarNovoEndereco">
                    <i class="fas fa-times mr-1"></i> Cancelar
                </button>
                <button type="button" class="btn btn-success font-weight-bold" id="btnSalvarNovoEndereco">
                    <i class="fas fa-save mr-1" id="iconSalvarEndereco"></i>
                    <i class="fas fa-spinner fa-spin mr-1 d-none" id="iconSalvarEnderecoLoading"></i>
                    Salvar Endereço
                </button>
            </div>
        </div>
    </div>
</div>
