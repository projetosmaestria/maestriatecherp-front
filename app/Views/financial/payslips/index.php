<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Holerites</h1>
                <p>Holerites dos funcionários com os vencimentos e descontos, a geração do pagamento (título a pagar para o cadastro de fornecedor do funcionário) e o pagamento em lote.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-holerites', 'a consulta de holerites') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf" data-itens="1"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF com os vencimentos/descontos</a>
                    </div>
                </div>
                <a class="btn btn-outline-secondary" href="<?= base_url('financial/payslips_import') ?>" <?= has_permission('138.02') ? '' : bloqueio_permissao('138.02') ?>>
                    <i class="fas fa-file-import mr-1"></i> Importar da folha
                </a>
                <button type="button" id="btnPagamentoLote" class="btn btn-outline-primary" <?= has_permission('138.07') ? '' : bloqueio_permissao('138.07') ?>>
                    <i class="fas fa-layer-group mr-1"></i> Pagamento em lote
                </button>
                <button type="button" id="btnNovoHolerite" class="btn btn-primary" <?= has_permission('138.02') ? '' : bloqueio_permissao('138.02') ?>>
                    <i class="fas fa-plus mr-1"></i> Novo holerite
                </button>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('138.03', 'data-aviso-alterar') ?>>
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-holerites" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Funcionário, observação, fornecedor, plano, código, título ou CPF">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_competencia">Competência</label>
                        <input type="month" id="filtro_competencia" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Pagamento</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <option value="TODOS">Todos</option>
                            <option value="SEM_PAGAMENTO" data-rotulo="Sem pagamento">Sem pagamento gerado</option>
                            <option value="COM_PAGAMENTO" data-rotulo="Gerado">Com pagamento gerado</option>
                            <option value="PAGOS" data-rotulo="Pago">Pagamento baixado</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo, inclusive os que não aparecem na grid">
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
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar todos os filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
            </div>
        </div>
        <div class="row hl-totais" id="totais_holerites" aria-live="polite"></div>
        <div class="card tn-card-grid">
            <div class="card-body">
                <div id="datatable-list-payslips"></div>
            </div>
        </div>
    </div>
</div>

<!-- Holerite: cadastro, alteração e consulta (com o pagamento gerado) -->
<div class="modal fade" id="modalHolerite" tabindex="-1" role="dialog" aria-labelledby="modalHoleriteTitulo" aria-hidden="true" data-backdrop="static">
    <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <div>
                    <h5 class="modal-title" id="modalHoleriteTitulo">Holerite</h5>
                    <div class="small text-muted" id="hl_subtitulo"></div>
                </div>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <div id="hl_aviso" class="alert alert-info py-2 d-none" role="status"></div>
                <form id="formHolerite" autocomplete="off" novalidate onsubmit="return false">
                    <div class="row">
                        <div class="form-group col-lg-6">
                            <label for="hl_funcionario_texto">Funcionário <span class="text-danger">*</span></label>
                            <div class="input-group">
                                <input type="text" id="hl_funcionario_texto" class="form-control" readonly placeholder="Escolha o funcionário">
                                <input type="hidden" id="hl_funcionario">
                                <div class="input-group-append">
                                    <button type="button" class="btn btn-outline-secondary hl-editavel" id="hl_buscar_funcionario" title="Buscar funcionário"><i class="fas fa-search"></i></button>
                                </div>
                            </div>
                            <small class="form-text" id="hl_funcionario_info"></small>
                        </div>
                        <div class="form-group col-6 col-lg-3">
                            <label for="hl_competencia">Competência <span class="text-danger">*</span></label>
                            <input type="month" id="hl_competencia" class="form-control hl-editavel" required>
                        </div>
                        <div class="form-group col-6 col-lg-3">
                            <label for="hl_data_cadastro">Cadastro</label>
                            <input type="date" id="hl_data_cadastro" class="form-control hl-editavel">
                        </div>
                    </div>
                    <fieldset class="border rounded px-3 pt-2 mb-3">
                        <legend class="w-auto px-2 small text-muted mb-0">Valores do funcionário</legend>
                        <div class="row">
                            <div class="form-group col-6 col-md-4 col-lg-2"><label for="hl_salario_base">Salário base</label><input type="text" inputmode="decimal" id="hl_salario_base" class="form-control text-right hl-valor hl-editavel"></div>
                            <div class="form-group col-6 col-md-4 col-lg-2"><label for="hl_inss">INSS</label><input type="text" inputmode="decimal" id="hl_inss" class="form-control text-right hl-valor hl-editavel"></div>
                            <div class="form-group col-6 col-md-4 col-lg-2"><label for="hl_fgts">FGTS</label><input type="text" inputmode="decimal" id="hl_fgts" class="form-control text-right hl-valor hl-editavel"></div>
                            <div class="form-group col-6 col-md-4 col-lg-2"><label for="hl_fgts_mes">FGTS do mês</label><input type="text" inputmode="decimal" id="hl_fgts_mes" class="form-control text-right hl-valor hl-editavel"></div>
                            <div class="form-group col-6 col-md-4 col-lg-2"><label for="hl_base_irrf">Base do IRRF</label><input type="text" inputmode="decimal" id="hl_base_irrf" class="form-control text-right hl-valor hl-editavel"></div>
                            <div class="form-group col-6 col-md-4 col-lg-2">
                                <label for="hl_valor_irrf">IRRF <small class="text-muted" id="hl_faixa_texto"></small></label>
                                <div class="input-group">
                                    <input type="text" inputmode="decimal" id="hl_valor_irrf" class="form-control text-right hl-valor hl-editavel">
                                    <input type="hidden" id="hl_faixa_irrf" value="0">
                                    <div class="input-group-append"><button type="button" class="btn btn-outline-secondary hl-editavel" id="hl_calcular_irrf" title="Calcular o IRRF pela tabela vigente"><i class="fas fa-calculator"></i></button></div>
                                </div>
                            </div>
                        </div>
                        <div class="custom-control custom-switch mb-2">
                            <input type="checkbox" class="custom-control-input hl-editavel" id="hl_somar">
                            <label class="custom-control-label" for="hl_somar">Somar o salário base nos vencimentos e INSS, IRRF e FGTS nos descontos</label>
                        </div>
                    </fieldset>
                    <div class="d-flex flex-wrap justify-content-between align-items-end mb-2" style="gap:.5rem">
                        <h6 class="mb-0">Vencimentos/descontos</h6>
                        <div class="d-flex flex-wrap flex-md-nowrap hl-editavel-bloco" style="gap:.5rem;flex:0 1 38rem" id="hl_novo_item">
                            <div class="input-group input-group-sm" style="flex:1 1 16rem">
                                <input type="text" id="hl_item_evento_texto" class="form-control" readonly placeholder="Vencimento/desconto">
                                <input type="hidden" id="hl_item_evento"><input type="hidden" id="hl_item_tipo">
                                <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="hl_buscar_evento" title="Buscar vencimento/desconto"><i class="fas fa-search"></i></button></div>
                            </div>
                            <input type="text" inputmode="decimal" id="hl_item_valor" class="form-control form-control-sm text-right" style="width:8rem" placeholder="Valor" aria-label="Valor do item">
                            <button type="button" class="btn btn-sm btn-primary" id="hl_adicionar_item"><i class="fas fa-plus mr-1"></i>Adicionar</button>
                        </div>
                    </div>
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao mb-2" id="hl_itens">
                            <thead><tr><th style="width:3rem">Item</th><th>Vencimento/desconto</th><th class="text-right">Vencimento</th><th class="text-right">Desconto</th><th style="width:3rem"></th></tr></thead>
                            <tbody></tbody>
                        </table>
                    </div>
                    <div class="row hl-resumo-valores">
                        <div class="col-4"><div class="small text-muted">Vencimentos</div><div class="h5 mb-0" id="hl_total_vencimentos">R$ 0,00</div></div>
                        <div class="col-4"><div class="small text-muted">Descontos</div><div class="h5 mb-0 text-danger" id="hl_total_descontos">R$ 0,00</div></div>
                        <div class="col-4"><div class="small text-muted">Líquido</div><div class="h5 mb-0 font-weight-bold" id="hl_liquido">R$ 0,00</div></div>
                    </div>
                    <div class="form-group mt-3">
                        <label for="hl_observacao">Observação</label>
                        <textarea id="hl_observacao" class="form-control hl-editavel" rows="2" maxlength="200"></textarea>
                    </div>
                    <div id="hl_pagamento" class="d-none"></div>
                </form>
            </div>
            <div class="modal-footer justify-content-between">
                <div class="btn-group dropup" id="hl_mais_acoes"></div>
                <div>
                    <button type="button" class="btn btn-light border" data-dismiss="modal">Fechar</button>
                    <button type="button" class="btn btn-primary" id="hl_salvar"><i class="fas fa-save mr-1"></i>Salvar</button>
                </div>
            </div>
        </div>
    </div>
</div>

<!-- Gerar o pagamento de um holerite -->
<div class="modal fade" id="modalPagamento" tabindex="-1" role="dialog" aria-labelledby="modalPagamentoTitulo" aria-hidden="true" data-backdrop="static">
    <div class="modal-dialog modal-lg modal-dialog-scrollable" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <div>
                    <h5 class="modal-title" id="modalPagamentoTitulo">Gerar o pagamento</h5>
                    <div class="small text-muted" id="pg_subtitulo"></div>
                </div>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <div id="pg_aviso" class="alert alert-warning py-2 d-none" role="status"></div>
                <form id="formPagamento" autocomplete="off" novalidate onsubmit="return false">
                    <div class="row">
                        <div class="form-group col-md-8">
                            <label for="pg_fornecedor_texto">Fornecedor (o funcionário) <span class="text-danger">*</span></label>
                            <div class="input-group">
                                <input type="text" id="pg_fornecedor_texto" class="form-control" readonly>
                                <input type="hidden" id="pg_fornecedor">
                                <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="pg_buscar_fornecedor" title="Buscar fornecedor"><i class="fas fa-search"></i></button></div>
                            </div>
                        </div>
                        <div class="form-group col-md-4">
                            <label for="pg_valor">Valor</label>
                            <input type="text" id="pg_valor" class="form-control text-right font-weight-bold" readonly>
                        </div>
                    </div>
                    <div class="row hl-campos-titulo" data-prefixo="pg"></div>
                    <div class="row">
                        <div class="form-group col-md-4">
                            <label for="pg_documento">Documento <span class="text-danger">*</span></label>
                            <input type="text" id="pg_documento" class="form-control" maxlength="30">
                        </div>
                        <div class="form-group col-md-8">
                            <label for="pg_historico">Histórico</label>
                            <input type="text" id="pg_historico" class="form-control" maxlength="500">
                        </div>
                    </div>
                </form>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
                <button type="button" class="btn btn-primary" id="pg_gerar"><i class="fas fa-file-invoice-dollar mr-1"></i>Gerar o pagamento</button>
            </div>
        </div>
    </div>
</div>

<!-- Pagamento em lote -->
<div class="modal fade" id="modalLote" tabindex="-1" role="dialog" aria-labelledby="modalLoteTitulo" aria-hidden="true" data-backdrop="static">
    <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <div>
                    <h5 class="modal-title" id="modalLoteTitulo">Pagamento em lote</h5>
                    <div class="small text-muted">Um título a pagar para cada holerite marcado, no cadastro de fornecedor com o CPF do funcionário.</div>
                </div>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <form id="formLote" autocomplete="off" novalidate onsubmit="return false">
                    <div class="row">
                        <div class="form-group col-6 col-md-3">
                            <label for="lt_competencia">Competência <span class="text-danger">*</span></label>
                            <input type="month" id="lt_competencia" class="form-control">
                        </div>
                        <div class="form-group col-md-6">
                            <label for="lt_projeto_texto">Projeto (opcional)</label>
                            <div class="input-group">
                                <input type="text" id="lt_projeto_texto" class="form-control" readonly placeholder="Todos os funcionários">
                                <input type="hidden" id="lt_projeto">
                                <div class="input-group-append">
                                    <button type="button" class="btn btn-outline-secondary" id="lt_buscar_projeto" title="Buscar projeto"><i class="fas fa-search"></i></button>
                                    <button type="button" class="btn btn-outline-secondary" id="lt_limpar_projeto" title="Todos os funcionários"><i class="fas fa-times"></i></button>
                                </div>
                            </div>
                        </div>
                        <div class="form-group col-6 col-md-3 d-flex align-items-end">
                            <button type="button" class="btn btn-outline-primary btn-block" id="lt_filtrar"><i class="fas fa-search mr-1"></i>Buscar holerites</button>
                        </div>
                    </div>
                    <div class="row hl-campos-titulo" data-prefixo="lt"></div>
                </form>
                <div class="d-flex flex-wrap justify-content-between align-items-center mb-2" style="gap:.5rem">
                    <div class="custom-control custom-checkbox">
                        <input type="checkbox" class="custom-control-input" id="lt_todos">
                        <label class="custom-control-label" for="lt_todos">Marcar todos os que podem gerar</label>
                    </div>
                    <div class="small" id="lt_resumo" aria-live="polite"></div>
                </div>
                <div class="table-responsive">
                    <table class="table table-sm grid-padrao" id="lt_holerites">
                        <thead><tr><th style="width:2.5rem"></th><th>Funcionário</th><th>Fornecedor</th><th class="text-right">Valor líquido</th></tr></thead>
                        <tbody><tr><td colspan="4" class="text-muted">Escolha a competência e clique em "Buscar holerites".</td></tr></tbody>
                    </table>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-light border" data-dismiss="modal">Fechar</button>
                <button type="button" class="btn btn-primary" id="lt_gerar" disabled><i class="fas fa-file-invoice-dollar mr-1"></i>Gerar os pagamentos</button>
            </div>
        </div>
    </div>
</div>

<style>
    .hl-totais .hl-total { background: #fff; border: 1px solid #e5e7eb; border-radius: .5rem; padding: .5rem .75rem; margin-bottom: .75rem; }
    .hl-totais .hl-total .rotulo { font-size: .75rem; color: #6b7280; }
    .hl-totais .hl-total .valor { font-size: 1.05rem; font-weight: 600; white-space: nowrap; }
    #hl_itens td, #lt_holerites td { vertical-align: middle; }
    .hl-pagamento-card { background: #f8fafc; border: 1px solid #e5e7eb; border-radius: .5rem; padding: .75rem; margin-top: .5rem; }
    .hl-pagamento-card dt { font-weight: 500; color: #6b7280; font-size: .8rem; }
    .hl-pagamento-card dd { margin-bottom: .4rem; }
    #lt_holerites tr.hl-bloqueado { color: #6b7280; }
    @media (max-width: 575.98px) {
        .hl-resumo-valores .h5 { font-size: 1rem; }
    }
</style>

<?= $this->endSection() ?>
