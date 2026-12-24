<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Lotes de montagem</h1>
                <p>Produtos montados a partir dos componentes: o estoque do produto entra e o dos componentes sai quando o lote é finalizado</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-lote-de-montagem', 'os lotes de montagem') ?>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('063.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Lista em PDF</a>
                        <div class="dropdown-divider"></div>
                        <h6 class="dropdown-header">Um produto por linha, com subtotais</h6>
                        <a class="dropdown-item btn-relacao" href="#"><i class="fas fa-list-alt text-primary mr-2"></i>Relação de lotes…</a>
                        <div class="dropdown-divider"></div>
                        <h6 class="dropdown-header">Ficha de cada lote (selecionados, até 10)</h6>
                        <a class="dropdown-item btn-imprimir-selecionados" href="#"><i class="fas fa-print text-danger mr-2"></i>Imprimir os selecionados</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('335.01') ?> href="<?= base_url('purchase/assembly_needs') ?>" class="btn btn-outline-secondary" title="Itens de pedidos de venda a montar: gere um lote com eles ou acrescente a um lote aberto">
                    <i class="fas fa-tasks mr-1"></i> Nova necessidade
                </a>
                <a <?= bloqueio_permissao('063.02') ?> href="<?= base_url('purchase/assembly_batch/create') ?>" class="btn btn-primary">
                    <i class="fas fa-plus mr-1"></i> Novo lote
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('063.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('063.04', 'data-aviso-excluir') ?>
    <?= bloqueio_permissao('063.05', 'data-aviso-imprimir') ?> <?= bloqueio_permissao('063.07', 'data-aviso-finalizar') ?>
    <?= bloqueio_permissao('063.08', 'data-aviso-reabrir') ?> <?= bloqueio_permissao('009.01', 'data-aviso-produto') ?>
    <?= bloqueio_permissao('017.01', 'data-aviso-pedido') ?> <?= bloqueio_permissao('051.01', 'data-aviso-estoque') ?>
    data-chave-preferencias="<?= esc($chave_preferencias, 'attr') ?>">
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Nº do lote, pedido, usuário, responsável ou produto">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <option value="A" selected data-rotulo="Abertos">Aberto</option>
                            <option value="F" data-rotulo="Finalizados">Finalizado</option>
                            <option value="">Todos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_automaticos" title="Lotes gerados automaticamente por uma rotina do sistema (ex.: produção na venda)">Automáticos</label>
                        <select id="filtro_automaticos" class="form-control" data-segmentos>
                            <option value="" selected>Ocultar</option>
                            <option value="T">Mostrar</option>
                            <option value="S" data-rotulo="Só eles">Só automáticos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_setor">Setor</label>
                        <select id="filtro_setor" class="form-control">
                            <option value="" selected>Todos os setores</option>
                            <option value="0">Sem setor (automático do faturamento)</option>
                            <?php foreach ($setores as $codigo => $nome): ?>
                                <option value="<?= esc($codigo) ?>"><?= esc($codigo . ' - ' . $nome) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_produto_texto">Produto</label>
                        <div class="input-group">
                            <input type="text" id="filtro_produto_texto" class="form-control" readonly placeholder="Todos os produtos">
                            <div class="input-group-append"><button type="button" class="btn btn-default" id="btn_filtro_produto" title="Escolher o produto"><i class="fa fa-search"></i></button></div>
                        </div>
                        <input type="hidden" id="filtro_produto">
                    </div>
                    <div class="form-group">
                        <label for="filtro_responsavel">Responsável</label>
                        <select id="filtro_responsavel" class="form-control">
                            <option value="" selected>Todos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo_data">Período por</label>
                        <select id="filtro_tipo_data" class="form-control" data-segmentos>
                            <option value="abertura" selected>Abertura</option>
                            <option value="finalizacao">Finalização</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicial">De</label>
                        <input type="date" id="filtro_data_inicial" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_final">Até</label>
                        <input type="date" id="filtro_data_final" class="form-control">
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do lote, inclusive os que não aparecem na grid">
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
                        <button <?= bloqueio_permissao('063.07') ?> type="button" id="btnFinalizarSelecionados" class="btn btn-outline-primary" disabled title="Finalizar os lotes marcados: movimenta o estoque de cada um">
                            <i class="fas fa-check-double mr-1"></i> <span>Finalizar</span>
                        </button>
                        <button <?= bloqueio_permissao('063.04') ?> type="button" id="btnRemover" class="btn btn-outline-danger" disabled title="Excluir os lotes marcados (só abertos e sem produção)">
                            <i class="fas fa-trash-alt mr-1"></i> <span>Excluir</span>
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
                <div id="grid-lista"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
