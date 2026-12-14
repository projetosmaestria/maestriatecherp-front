<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1><?= esc($titulo) ?></h1>
                <p>Livro de registro de <?= esc($nome_livro) ?> do período: notas por CFOP, CST e alíquota, com os impostos, os subtotais e os resumos.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-livro-fiscal', 'o livro fiscal') ?>
                <a class="btn btn-outline-secondary" href="<?= base_url('accounting/fiscal_book_term') ?>" <?= bloqueio_permissao('067.01') ?>>
                    <i class="fas fa-file-signature mr-1"></i> Termo de abertura/encerramento
                </a>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right" id="menu_exportar" style="min-width: 290px">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX, com os resumos)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Livro em PDF</a>
                        <div class="dropdown-divider"></div>
                        <h6 class="dropdown-header">Resumos no fim do PDF</h6>
                        <div class="px-4 pb-2" id="resumos_pdf">
                            <div class="custom-control custom-checkbox">
                                <input type="checkbox" class="custom-control-input" id="resumo_cfop" value="cfop" checked>
                                <label class="custom-control-label" for="resumo_cfop">Por CFOP</label>
                            </div>
                            <div class="custom-control custom-checkbox">
                                <input type="checkbox" class="custom-control-input" id="resumo_cst" value="cst">
                                <label class="custom-control-label" for="resumo_cst">Por CST, CFOP e alíquota</label>
                            </div>
                            <div class="custom-control custom-checkbox">
                                <input type="checkbox" class="custom-control-input" id="resumo_uf" value="uf">
                                <label class="custom-control-label" for="resumo_uf">Por UF, CST, CFOP e alíquota</label>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="content tela" data-livro="<?= esc($livro, 'attr') ?>" data-chave="<?= esc($chave, 'attr') ?>" data-titulo="<?= esc($titulo, 'attr') ?>">
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-livro" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group">
                        <label for="filtro_filial" class="obrigatorio">Empresa</label>
                        <select id="filtro_filial" class="form-control"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_inicio" class="obrigatorio">De</label>
                        <input type="date" id="filtro_inicio" class="form-control" min="1990-01-01" max="2099-12-31">
                    </div>
                    <div class="form-group">
                        <label for="filtro_fim" class="obrigatorio">Até</label>
                        <input type="date" id="filtro_fim" class="form-control" min="1990-01-01" max="2099-12-31">
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="filtro_numero">Livro nº</label>
                        <input type="number" id="filtro_numero" class="form-control" min="0" max="999999" step="1" inputmode="numeric" placeholder="—">
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="filtro_cfop">CFOP</label>
                        <input type="text" id="filtro_cfop" class="form-control" maxlength="5" inputmode="numeric" autocomplete="off" placeholder="Todos">
                    </div>
                    <div class="form-group">
                        <label for="filtro_origem" title="De onde o livro lê as notas: do espelho fiscal (o que vai para a apuração e o SPED) ou direto das notas do faturamento">Origem</label>
                        <select id="filtro_origem" class="form-control" data-segmentos>
                            <option value="espelho" data-rotulo="Espelho">Espelho fiscal</option>
                            <option value="notas" data-rotulo="Notas">Notas do faturamento</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_agrupar">Agrupar por</label>
                        <select id="filtro_agrupar" class="form-control"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_suprimir" title="Zera a base e o ICMS das linhas com CFOP 1.403 e 2.403 (substituição tributária)">Suprimir ICMS 1.403/2.403</label>
                        <select id="filtro_suprimir" class="form-control" data-segmentos>
                            <option value="N">Não</option>
                            <option value="S">Sim</option>
                        </select>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Número da nota, <?= $livro === 'E' ? 'fornecedor' : 'cliente' ?>, CFOP ou natureza da operação">
                        </div>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="dropdown">
                            <button type="button" id="btnSeries" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false" data-boundary="viewport"
                                title="Séries que entram no livro (nenhuma marcada: todas as que geram livro fiscal)">
                                <i class="fas fa-layer-group mr-1"></i> Séries <span class="badge badge-secondary" id="qtd_series"></span>
                            </button>
                            <div class="dropdown-menu dropdown-menu-right p-2 menu-marcar" id="menu_series" style="min-width: 280px; max-height: 340px; overflow-y: auto">
                                <div class="d-flex justify-content-between mb-2">
                                    <button type="button" class="btn btn-sm btn-link p-0" id="series_todas">Marcar todas</button>
                                    <button type="button" class="btn btn-sm btn-link p-0" id="series_nenhuma">Desmarcar todas</button>
                                </div>
                                <p class="ajuda mb-2">Nenhuma marcada: entram todas as séries que geram livro fiscal.</p>
                                <div id="lista_series"></div>
                            </div>
                        </div>
                        <div class="dropdown">
                            <button type="button" id="btnSituacoes" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false" data-boundary="viewport"
                                title="Situações das notas eletrônicas que entram no livro">
                                <i class="fas fa-filter mr-1"></i> Situações <span class="badge badge-secondary" id="qtd_situacoes"></span>
                            </button>
                            <div class="dropdown-menu dropdown-menu-right p-2 menu-marcar" id="menu_situacoes" style="min-width: 260px">
                                <div id="lista_situacoes"></div>
                            </div>
                        </div>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar aos filtros padrão">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
            </div>
        </div>

        <div class="alert alert-warning d-none mb-3" id="alerta_livro" role="alert"></div>
        <div class="alert alert-warning d-none mb-3" id="aviso_espelho" role="status"></div>
        <div class="alert alert-info d-none mb-3" id="aviso_rateio" role="status"></div>
        <div class="alert alert-warning d-none mb-3" id="aviso_divergentes" role="status"></div>

        <div class="card tn-card-grid">
            <div class="card-body">
                <div class="row mb-2 mx-0 px-2 pt-3" id="cabecalho_livro">
                    <div class="col-6 col-md-4 col-xl-2 mb-2">
                        <div class="text-muted small">Valor contábil</div>
                        <div id="total_valor_contabil" class="grid-numero">—</div>
                    </div>
                    <div class="col-6 col-md-4 col-xl-2 mb-2">
                        <div class="text-muted small">Base do ICMS</div>
                        <div id="total_base_icms" class="grid-numero">—</div>
                    </div>
                    <div class="col-6 col-md-4 col-xl-2 mb-2">
                        <div class="text-muted small">ICMS</div>
                        <div id="total_icms" class="grid-numero">—</div>
                    </div>
                    <div class="col-6 col-md-4 col-xl-2 mb-2">
                        <div class="text-muted small">ICMS ST</div>
                        <div id="total_st" class="grid-numero">—</div>
                    </div>
                    <div class="col-6 col-md-4 col-xl-2 mb-2">
                        <div class="text-muted small">IPI</div>
                        <div id="total_ipi" class="grid-numero">—</div>
                    </div>
                    <div class="col-6 col-md-4 col-xl-2 mb-2">
                        <div class="text-muted small">Notas</div>
                        <div id="total_notas" class="grid-numero">—</div>
                        <div id="total_canceladas" class="small text-muted"></div>
                    </div>
                </div>

                <ul class="nav nav-tabs px-2" role="tablist" id="abas_livro">
                    <li class="nav-item"><a class="nav-link active" data-toggle="tab" href="#aba_livro" role="tab">Livro</a></li>
                    <li class="nav-item"><a class="nav-link" data-toggle="tab" href="#aba_cfop" role="tab">Por CFOP</a></li>
                    <li class="nav-item"><a class="nav-link" data-toggle="tab" href="#aba_cst" role="tab">Por CST</a></li>
                    <li class="nav-item"><a class="nav-link" data-toggle="tab" href="#aba_uf" role="tab">Por UF</a></li>
                </ul>
                <div class="tab-content pt-3">
                    <div class="tab-pane fade show active" id="aba_livro" role="tabpanel">
                        <table id="tabela_livro" class="table grid-padrao w-100">
                            <thead>
                                <tr>
                                    <th>Nota</th>
                                    <th><?= $livro === 'E' ? 'Fornecedor / remetente' : 'Cliente / destinatário' ?></th>
                                    <th>CFOP / CST</th>
                                    <th class="text-right">Valor contábil</th>
                                    <th class="text-right">Base do ICMS</th>
                                    <th class="text-right">ICMS</th>
                                    <th class="text-right">Base do ICMS ST</th>
                                    <th class="text-right">ICMS ST</th>
                                    <th class="text-right">IPI</th>
                                    <th class="text-right">Outras</th>
                                    <th class="text-right">ISS</th>
                                </tr>
                            </thead>
                            <tbody></tbody>
                        </table>
                    </div>
                    <div class="tab-pane fade" id="aba_cfop" role="tabpanel"><div id="grid_cfop"></div></div>
                    <div class="tab-pane fade" id="aba_cst" role="tabpanel"><div id="grid_cst"></div></div>
                    <div class="tab-pane fade" id="aba_uf" role="tabpanel"><div id="grid_uf"></div></div>
                </div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
