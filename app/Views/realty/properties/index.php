<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Imóveis</h1>
                <p>Lojas, salas e boxes da imobiliária, com os proprietários, o valor sugerido para locação e a locação atual.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-cadastro-de-imoveis', 'o cadastro de imóveis') ?>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('445.05|704.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                        <div class="dropdown-divider"></div>
                        <h6 class="dropdown-header">Relatórios (selecionados ou filtrados)</h6>
                        <a class="dropdown-item btn-relatorio" href="#" data-modelo="imoveis"><i class="fas fa-building text-primary mr-2"></i>Relação de imóveis</a>
                        <a class="dropdown-item btn-relatorio" href="#" data-modelo="proprietarios"><i class="fas fa-user-tie text-primary mr-2"></i>Imóveis por proprietário</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('445.02|704.02') ?> href="<?= base_url('realty/properties/create') ?>" class="btn btn-primary">
                    <i class="fas fa-plus mr-1"></i> Novo imóvel
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('445.03|704.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('445.03|704.03', 'data-aviso-situacao') ?>
    <?= bloqueio_permissao('454.01', 'data-aviso-reajustes') ?> <?= bloqueio_permissao('705.01', 'data-aviso-historico') ?> <?= bloqueio_permissao('707.07', 'data-aviso-faturar-extras') ?>
    data-pode-excluir="<?= $pode_excluir ? 1 : 0 ?>">
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-imoveis" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Identificação, código, proprietário ou locatário">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_ativo">Situação</label>
                        <select id="filtro_ativo" class="form-control" data-segmentos>
                            <option value="">Todos</option>
                            <option value="S">Ativos</option>
                            <option value="N">Inativos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_locacao">Locação</label>
                        <select id="filtro_locacao" class="form-control" data-segmentos>
                            <option value="">Todos</option>
                            <option value="S" data-rotulo="Locados">Com locação ativa</option>
                            <option value="N" data-rotulo="Disponíveis">Sem locação ativa</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo">Tipo</label>
                        <select id="filtro_tipo" class="form-control" data-segmentos>
                            <option value="">Todos</option>
                            <option value="P">Própria</option>
                            <option value="A">Administrada</option>
                            <option value="sem" data-rotulo="Sem tipo">Sem tipo</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do imóvel, inclusive os que não aparecem na grid">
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
        <div class="card tn-card-grid">
            <div class="card-body">
                <div class="d-flex justify-content-end mb-2">
                    <button type="button" class="btn btn-outline-danger btn-sm" <?= $pode_excluir ? 'data-toggle="modal" data-target="#modalDelete" id="btnAbrirRemover" disabled' : bloqueio_permissao('445.04|704.04') ?>>
                        <i class="fas fa-trash-alt mr-1"></i> Remover selecionados
                    </button>
                </div>
                <div id="datatable-list-properties"></div>
            </div>
        </div>
    </div>
</div>

<div class="modal fade" id="modal_relatorio" tabindex="-1" role="dialog" aria-labelledby="titulo_relatorio" aria-hidden="true">
    <div class="modal-dialog" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <div>
                    <h5 class="modal-title" id="titulo_relatorio">Relatório</h5>
                    <div class="grid-subtitulo" id="subtitulo_relatorio"></div>
                </div>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <div class="form-group">
                    <label class="d-block">Imóveis</label>
                    <div class="custom-control custom-radio">
                        <input type="radio" class="custom-control-input" id="rel_filtrados" name="rel_abrangencia" value="filtrados" checked>
                        <label class="custom-control-label" for="rel_filtrados">Todos os filtrados <span class="text-muted" id="rel_qtd_filtrados"></span></label>
                    </div>
                    <div class="custom-control custom-radio">
                        <input type="radio" class="custom-control-input" id="rel_selecionados" name="rel_abrangencia" value="selecionados">
                        <label class="custom-control-label" for="rel_selecionados">Só os selecionados na grid <span class="text-muted" id="rel_qtd_selecionados"></span></label>
                    </div>
                </div>
                <div class="form-group">
                    <label for="rel_proprietario_texto">Proprietário <span class="text-muted font-weight-normal">(opcional)</span></label>
                    <div class="input-group">
                        <input type="text" class="form-control" id="rel_proprietario_texto" readonly placeholder="Todos os proprietários">
                        <input type="hidden" id="rel_proprietario">
                        <div class="input-group-append">
                            <button type="button" class="btn btn-outline-secondary" id="rel_buscar_proprietario" title="Buscar fornecedor"><i class="fas fa-search"></i></button>
                            <button type="button" class="btn btn-outline-secondary" id="rel_limpar_proprietario" title="Todos os proprietários"><i class="fas fa-times"></i></button>
                        </div>
                    </div>
                    <div class="ajuda">Só os imóveis em que o fornecedor é proprietário.</div>
                </div>
                <div id="rel_opcoes_imoveis">
                    <div class="custom-control custom-checkbox mb-1">
                        <input type="checkbox" class="custom-control-input" id="rel_mostrar_proprietarios" checked>
                        <label class="custom-control-label" for="rel_mostrar_proprietarios">Mostrar os proprietários de cada imóvel (quota, taxa do 13º e principal)</label>
                    </div>
                    <div class="custom-control custom-checkbox mb-1 d-none" id="rel_linha_coeficientes">
                        <input type="checkbox" class="custom-control-input" id="rel_mostrar_coeficientes" checked>
                        <label class="custom-control-label" for="rel_mostrar_coeficientes">Mostrar os coeficientes de condomínio e de publicidade</label>
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Cancelar</button>
                <button type="button" class="btn btn-primary" id="btn_gerar_relatorio"><i class="fas fa-file-pdf mr-1"></i> Gerar PDF</button>
            </div>
        </div>
    </div>
</div>

<?php if ($pode_excluir): ?>
    <?= $this->section('delete_content') ?>
    <div class="row col-sm-12">
        <p class="mb-2">Remover definitivamente o(s) imóvel(is) selecionado(s), com os proprietários e os anexos?</p>
        <p class="text-muted small mb-0">Imóveis com contrato, locação, parcela, reajuste ou outro movimento não podem ser removidos; nesse caso nenhum é removido. O caminho é inativar.</p>
    </div>
    <?= $this->endSection() ?>
    <?= $this->include('includes/modals/delete') ?>
<?php endif ?>

<?= $this->endSection() ?>
