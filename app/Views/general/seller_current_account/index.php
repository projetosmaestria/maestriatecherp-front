<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    #barra_totais { position: sticky; bottom: 0; z-index: 5; background: #fff; border-top: 1px solid #dee2e6; padding: .5rem 1.25rem; gap: .25rem 1.5rem; }
    #datatable-conta-corrente tbody tr.nao-aceito td { background: #fff4e5; }
    #datatable-conta-corrente tbody tr.verificado td { background: #fdecf3; }
    #datatable-conta-corrente tbody tr.nao-aceito td:first-child { box-shadow: inset 4px 0 0 #f0a33a; }
    #datatable-conta-corrente tbody tr.verificado td:first-child { box-shadow: inset 4px 0 0 #d6589a; }
    .valor-debito, .saldo-negativo, .grid-numero.valor-debito, .grid-numero.saldo-negativo { color: #c0392b !important; }
    .selo-cc { display: inline-block; padding: .1rem .5rem; border-radius: 1rem; font-size: .75rem; font-weight: 600; white-space: nowrap; background: #e6f4ea; color: #1e7b34; }
    .selo-cc.pendente { background: #fff4e5; color: #9a5b00; }
    .selo-cc.verificado { background: #fdecf3; color: #a3266a; }
    .vendedor-saldo { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem 1.5rem; }
    .vendedor-saldo .limite { min-width: 220px; flex: 1 1 220px; max-width: 420px; }
    .vendedor-saldo .progress { height: .6rem; }
    #saldo_anterior { font-variant-numeric: tabular-nums; }
    .legenda-cc { display: inline-flex; align-items: center; gap: .35rem; margin-right: 1rem; }
    .legenda-cc i { width: .8rem; height: .8rem; border-radius: .2rem; display: inline-block; }
    #barra_selecao { gap: .5rem; }
    .tabela-produtos td, .tabela-produtos th { font-size: .8rem; padding: .25rem .35rem; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Conta Corrente do Vendedor</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-conta-corrente-do-vendedor', 'a conta corrente do vendedor') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false" id="btnExportar">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Extrato em PDF</a>
                    </div>
                </div>
                <button type="button" class="btn btn-primary d-none" id="btnNovo"><i class="fas fa-plus mr-1"></i> Lançamento direto</button>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <div class="card mb-3 d-none" id="card_vendedor">
            <div class="card-body py-2 vendedor-saldo">
                <div><div class="small text-muted">Vendedor</div><b id="vendedor_nome"></b></div>
                <div><div class="small text-muted">Saldo atual da conta corrente</div><b id="vendedor_saldo"></b></div>
                <div class="limite" id="vendedor_limite"></div>
            </div>
        </div>

        <div class="card mb-0">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group">
                        <label for="filtro_vendedor_texto">Vendedor</label>
                        <div class="input-group">
                            <input type="text" id="filtro_vendedor_texto" class="form-control" readonly placeholder="Todos">
                            <input type="hidden" id="filtro_vendedor">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary" id="btnBuscarVendedor" title="Escolher o vendedor"><i class="fas fa-search"></i></button>
                                <button type="button" class="btn btn-outline-secondary" id="btnTodosVendedores" title="Todos os vendedores"><i class="fas fa-times"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_empresa">Empresa</label>
                        <select id="filtro_empresa" class="custom-select filtro-recarrega"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data">Período pela</label>
                        <select id="filtro_data" class="custom-select filtro-recarrega"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_de">De</label>
                        <input type="date" id="filtro_de" class="form-control filtro-recarrega">
                    </div>
                    <div class="form-group">
                        <label for="filtro_ate">Até</label>
                        <input type="date" id="filtro_ate" class="form-control filtro-recarrega">
                    </div>
                    <div class="form-group">
                        <label for="filtro_aceite">Aceite</label>
                        <select id="filtro_aceite" class="custom-select filtro-recarrega"></select>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Faturamento, pedido, cliente/fornecedor, descrição ou observação">
                        </div>
                    </div>
                    <div class="tela-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnMaisFiltros" class="btn btn-outline-secondary" data-toggle="collapse" data-target="#mais_filtros" aria-expanded="false" aria-controls="mais_filtros">
                            <i class="fas fa-filter mr-1"></i> Mais filtros <span class="badge badge-secondary d-none" id="qtd_mais_filtros"></span>
                        </button>
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com campos do lançamento, do vendedor, da situação e do faturamento">
                                <i class="fas fa-sliders-h mr-1"></i> Filtro avançado <span class="badge badge-primary fa-qtd d-none"></span>
                            </button>
                            <button type="button" class="btn btn-outline-primary dropdown-toggle dropdown-toggle-split" data-toggle="dropdown" aria-expanded="false" title="Filtros salvos e prontos">
                                <span class="sr-only">Filtros salvos</span>
                            </button>
                            <div class="dropdown-menu dropdown-menu-right" id="menu_filtros_salvos"></div>
                        </div>
                        <button type="button" id="btnColunasGrid" class="btn btn-outline-secondary" title="Escolher as colunas da grid (vale só para você)"><i class="fas fa-columns mr-1"></i> Colunas</button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar aos filtros iniciais"><i class="fas fa-eraser mr-1"></i> Limpar</button>
                    </div>
                </form>

                <div class="collapse" id="mais_filtros">
                    <div class="border rounded p-2 mb-2">
                        <div class="row">
                            <div class="col-md-6 col-lg-4 mb-2">
                                <div class="small text-muted mb-1">Tipos de documento</div>
                                <div id="filtro_tipos"></div>
                            </div>
                            <div class="col-md-6 col-lg-2 mb-2">
                                <div class="small text-muted mb-1">Lançamentos a</div>
                                <div id="filtro_movimentos"></div>
                            </div>
                            <div class="col-md-12 col-lg-6 mb-2">
                                <div class="form-row">
                                    <div class="form-group col-sm-6 mb-2">
                                        <label for="filtro_cliente_texto" class="small mb-1">Cliente</label>
                                        <div class="input-group input-group-sm">
                                            <input type="text" id="filtro_cliente_texto" class="form-control" readonly placeholder="Todos"><input type="hidden" id="filtro_cliente">
                                            <div class="input-group-append">
                                                <button type="button" class="btn btn-outline-secondary" id="btnBuscarCliente" title="Escolher o cliente"><i class="fas fa-search"></i></button>
                                                <button type="button" class="btn btn-outline-secondary btn-limpar-busca" data-campo="cliente" title="Todos os clientes"><i class="fas fa-times"></i></button>
                                            </div>
                                        </div>
                                    </div>
                                    <div class="form-group col-sm-6 mb-2">
                                        <label for="filtro_fornecedor_texto" class="small mb-1">Fornecedor/transportador</label>
                                        <div class="input-group input-group-sm">
                                            <input type="text" id="filtro_fornecedor_texto" class="form-control" readonly placeholder="Todos"><input type="hidden" id="filtro_fornecedor">
                                            <div class="input-group-append">
                                                <button type="button" class="btn btn-outline-secondary" id="btnBuscarFornecedor" title="Escolher o fornecedor"><i class="fas fa-search"></i></button>
                                                <button type="button" class="btn btn-outline-secondary btn-limpar-busca" data-campo="fornecedor" title="Todos os fornecedores"><i class="fas fa-times"></i></button>
                                            </div>
                                        </div>
                                    </div>
                                    <div class="form-group col-sm-4 mb-2">
                                        <label for="filtro_numero_faturamento" class="small mb-1">Nº do faturamento</label>
                                        <input type="text" id="filtro_numero_faturamento" class="form-control form-control-sm filtro-mais" inputmode="numeric">
                                    </div>
                                    <div class="form-group col-sm-4 mb-2">
                                        <label class="small mb-1" for="filtro_entrada_de">Créditos de/até (R$)</label>
                                        <div class="d-flex"><input type="text" id="filtro_entrada_de" class="form-control form-control-sm filtro-mais filtro-valor" inputmode="decimal" placeholder="0,00"><input type="text" id="filtro_entrada_ate" class="form-control form-control-sm filtro-mais filtro-valor ml-1" inputmode="decimal" placeholder="máximo" aria-label="Créditos até"></div>
                                    </div>
                                    <div class="form-group col-sm-4 mb-2">
                                        <label class="small mb-1" for="filtro_saida_de">Débitos de/até (R$)</label>
                                        <div class="d-flex"><input type="text" id="filtro_saida_de" class="form-control form-control-sm filtro-mais filtro-valor" inputmode="decimal" placeholder="0,00"><input type="text" id="filtro_saida_ate" class="form-control form-control-sm filtro-mais filtro-valor ml-1" inputmode="decimal" placeholder="máximo" aria-label="Débitos até"></div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>

                <div class="d-flex flex-wrap align-items-center justify-content-between small mb-1" style="gap:.5rem">
                    <div><span class="text-muted">Saldo anterior</span> <span id="saldo_anterior_data"></span>: <b id="saldo_anterior">R$ 0,00</b></div>
                    <div class="text-muted">
                        <span class="legenda-cc"><i style="background:#fff4e5;border:1px solid #f0a33a"></i>Não aceito</span>
                        <span class="legenda-cc"><i style="background:#fdecf3;border:1px solid #d6589a"></i>Com verificação financeira</span>
                    </div>
                </div>
                <div class="alert alert-light border py-2 d-none align-items-center flex-wrap" id="barra_selecao" role="status">
                    <span id="resumo_selecao" class="mr-2"></span>
                    <button type="button" class="btn btn-sm btn-primary btn-acao-lote d-none" data-acao="aceitar"><i class="fas fa-check mr-1"></i>Aceitar</button>
                    <button type="button" class="btn btn-sm btn-light border btn-acao-lote d-none" data-acao="estornar_aceite"><i class="fas fa-undo mr-1"></i>Estornar aceite</button>
                    <button type="button" class="btn btn-sm btn-light border btn-acao-lote d-none" data-acao="verificar"><i class="fas fa-clipboard-check mr-1"></i>Verificação financeira</button>
                    <button type="button" class="btn btn-sm btn-light border btn-acao-lote d-none" data-acao="estornar_verificacao"><i class="fas fa-undo mr-1"></i>Estornar verificação</button>
                    <button type="button" class="btn btn-sm btn-link" id="btnDesmarcar">Desmarcar</button>
                </div>
            </div>
            <div class="card-body pt-0">
                <div id="grid-lista"></div>
            </div>
            <div id="barra_totais" class="d-flex flex-wrap align-items-center justify-content-end small">
                <span><span class="text-muted">Créditos:</span> <b id="total_creditos">R$ 0,00</b></span>
                <span><span class="text-muted">Débitos:</span> <b id="total_debitos" class="valor-debito">R$ 0,00</b></span>
                <span><span class="text-muted">Saldo final do período:</span> <b id="saldo_final">R$ 0,00</b></span>
            </div>
        </div>
        <p class="ajuda mt-2 mb-0">O recálculo dos lançamentos e os relatórios personalizados continuam no SAX desktop (Vendas &gt; Conta Corrente do Vendedor).</p>
    </div>
</div>

<div class="modal fade" id="modal_lancamento" tabindex="-1" role="dialog" aria-labelledby="titulo_lancamento" aria-hidden="true">
    <div class="modal-dialog modal-lg" role="document">
        <form class="modal-content" id="form_lancamento" novalidate>
            <div class="modal-header">
                <div><h5 class="modal-title" id="titulo_lancamento">Lançamento direto</h5><div class="grid-subtitulo">Entra no saldo do vendedor depois do aceite.</div></div>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <input type="hidden" id="lanc_id">
                <div class="form-row">
                    <div class="form-group col-md-6">
                        <label for="lanc_empresa">Empresa <span class="text-danger">*</span></label>
                        <select id="lanc_empresa" class="custom-select" required></select>
                    </div>
                    <div class="form-group col-md-6">
                        <label for="lanc_vendedor_texto">Vendedor <span class="text-danger">*</span></label>
                        <div class="input-group">
                            <input type="text" id="lanc_vendedor_texto" class="form-control" readonly required><input type="hidden" id="lanc_vendedor">
                            <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btnLancVendedor" title="Escolher o vendedor"><i class="fas fa-search"></i></button></div>
                        </div>
                    </div>
                    <div class="form-group col-md-4">
                        <label for="lanc_movimento">Débito/crédito <span class="text-danger">*</span></label>
                        <select id="lanc_movimento" class="custom-select" required></select>
                    </div>
                    <div class="form-group col-md-4">
                        <label for="lanc_valor">Valor (R$) <span class="text-danger">*</span></label>
                        <input type="text" id="lanc_valor" class="form-control text-right" inputmode="decimal" required placeholder="0,00">
                    </div>
                    <div class="form-group col-md-4">
                        <label for="lanc_data">Data do lançamento <span class="text-danger">*</span></label>
                        <input type="date" id="lanc_data" class="form-control" required>
                    </div>
                    <div class="form-group col-12">
                        <label for="lanc_descricao">Descrição <span class="text-danger">*</span></label>
                        <input type="text" id="lanc_descricao" class="form-control" maxlength="255" required>
                    </div>
                    <div class="form-group col-12 mb-0">
                        <label for="lanc_observacao">Observação</label>
                        <textarea id="lanc_observacao" class="form-control" rows="3" maxlength="5000"></textarea>
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
                <button type="submit" class="btn btn-primary"><i class="fas fa-save mr-1"></i>Gravar</button>
            </div>
        </form>
    </div>
</div>

<?= $this->include('includes/modelo_historico') ?>

<?= $this->endSection() ?>
