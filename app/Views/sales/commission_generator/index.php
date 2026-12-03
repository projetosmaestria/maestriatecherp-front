<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Gerador de comissões</h1>
                <p id="subtitulo_gerador">Calcula de novo as comissões dos faturamentos pelas regras de comissão de hoje: confira a diferença antes de gravar</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-gerador-de-comissoes', 'o gerador de comissões') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <button type="button" class="btn btn-outline-primary" id="btnSimular" title="Calcula sem gravar e mostra a diferença por faturamento e vendedor">
                    <i class="fas fa-search-dollar mr-1"></i> <span class="rotulo-simular">Simular</span>
                </button>
                <button type="button" class="btn btn-primary" id="btnGerar" title="Simula e, depois da sua confirmação, grava as comissões">
                    <i class="fas fa-cogs mr-1"></i> <span class="rotulo-gerar">Gerar comissões</span>
                </button>
            </div>
        </header>
    </div>
</div>

<div class="content tela" data-hoje="<?= esc($hoje, 'attr') ?>">
    <div class="container-fluid">
        <section class="card tn-card-filtros" aria-label="Filtros">
            <div class="card-body">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group d-none" id="grupo_modo">
                        <label for="filtro_modo">Gerar sobre</label>
                        <select id="filtro_modo" class="form-control" data-segmentos title="Com a comissão calculada sobre o pedido, o modo Pedidos recalcula os pedidos e leva a comissão às notas deles; o modo Faturamentos trata só as notas sem pedido e as devoluções">
                            <option value="pedidos">Pedidos</option>
                            <option value="faturamentos">Faturamentos</option>
                        </select>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Nº do faturamento, código ou nome do cliente">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicial" class="obrigatorio" id="rotulo_data_inicial">Saída de</label>
                        <input type="date" id="filtro_data_inicial" class="form-control" required>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_final" class="obrigatorio">Até</label>
                        <input type="date" id="filtro_data_final" class="form-control" required>
                    </div>
                    <div class="form-group">
                        <label for="filtro_vendedor_texto">Vendedor</label>
                        <div class="input-group">
                            <input type="text" id="filtro_vendedor_texto" class="form-control" readonly placeholder="Todos">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-default" id="btnFiltroVendedor" title="Escolher o vendedor (gera só as comissões dele)"><i class="fa fa-search"></i></button>
                            </div>
                        </div>
                        <input type="hidden" id="filtro_vendedor">
                    </div>
                    <div class="form-group">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_comissao">Comissão gravada</label>
                        <select id="filtro_comissao" class="form-control" title="Comissão gravada no faturamento (no modo Pedidos: nos itens do pedido; paga: em alguma nota do pedido)">
                            <option value="">Todas</option>
                            <?php foreach ($comissoes as $valor => $rotulo): ?>
                                <option value="<?= esc($valor, 'attr') ?>"><?= esc($rotulo) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar os filtros (volta ao mês corrente)">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
            </div>
        </section>

        <div class="alert alert-warning d-none" id="aviso_gerador" role="status"></div>
        <div class="painel-indicadores" id="totais_filtrados" aria-live="polite" aria-label="Totais dos faturamentos filtrados"></div>

        <section class="card tn-card-grid" aria-label="Faturamentos ou pedidos">
            <div class="card-body">
                <div class="tela-resumo mt-0 mb-2" id="resumo_selecionados" aria-live="polite"></div>
                <div id="grid-lista"></div>
            </div>
        </section>
    </div>
</div>

<?= $this->endSection() ?>
