<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<style>
    /* Tabela do DRE: exclusiva desta tela (meses em colunas, subtotais em destaque, valores digitados) */
    .tabela-dre th, .tabela-dre td { white-space: nowrap; vertical-align: middle; }
    .tabela-dre .col-linha { min-width: 220px; white-space: normal; }
    .tabela-dre .valor { text-align: right; font-variant-numeric: tabular-nums; }
    .tabela-dre .valor-negativo { color: var(--tn-erro, #b42318); }
    .tabela-dre .pct { display: block; font-size: 0.6875rem; font-weight: 400; color: var(--tn-texto-2, #5b6b7c); }
    .tabela-dre .linha-titulos { cursor: pointer; }
    .tabela-dre .linha-titulos:hover .nome-linha { text-decoration: underline; }
    .tabela-dre .celula-titulos { cursor: pointer; }
    .tabela-dre .celula-titulos:hover { background: var(--tn-fundo, #f4f6f8); }
    .tabela-dre input.variavel-input { width: 120px; text-align: right; display: inline-block; }
    .tabela-dre .col-linha { position: sticky; left: 0; background: var(--tn-cartao, #fff); z-index: 1; }
    /* Fundo sólido na coluna fixa e nos subtotais: telas_nova.css deixa as linhas pares da grid transparentes, e os
       valores apareciam por trás do nome ao rolar para o lado */
    body.tela-nova table.tabela-dre tbody tr > td.col-linha { white-space: normal; background: var(--tn-cartao, #fff); }
    body.tela-nova table.tabela-dre tbody tr:hover > td.col-linha { background: #f6f9fb; }
    /* Níveis: bloco (pai) em faixa com barra lateral e negrito; subtotal do modelo com faixa mais forte; conta com subcontas
       em seminegrito; contas e variáveis (filhos) menores e recuadas, em fundo branco */
    body.tela-nova table.tabela-dre { --dre-faixa: #eef3f7; --dre-faixa-hover: #e4ecf2; }
    body.tela-nova table.tabela-dre tbody tr.destaque { --dre-faixa: #d6e1ea; --dre-faixa-hover: #cbd9e4; }
    body.tela-nova table.tabela-dre tbody tr.linha-bloco > td, body.tela-nova table.tabela-dre tbody tr.linha-bloco > td.col-linha { background: var(--dre-faixa); border-top: 1px solid var(--tn-borda-forte, #cfd8e2); font-weight: 600; }
    body.tela-nova table.tabela-dre tbody tr.linha-bloco:hover > td, body.tela-nova table.tabela-dre tbody tr.linha-bloco:hover > td.col-linha { background: var(--dre-faixa-hover); }
    body.tela-nova table.tabela-dre tbody tr.linha-bloco > td.col-linha { box-shadow: inset 4px 0 0 var(--tn-principal, #375265); }
    body.tela-nova table.tabela-dre tbody tr.linha-bloco .nome-linha { font-size: 0.9375rem; font-weight: 700; color: var(--tn-escuro, #2b3a4a); }
    body.tela-nova table.tabela-dre tbody tr.linha-bloco .grid-subtitulo { font-weight: 400; }
    .tabela-dre .linha-bloco .btn-arvore { color: var(--tn-principal, #375265); font-size: 0.8125rem; }
    /* Nome em mais de uma linha continua alinhado ao texto, e não embaixo da seta (--dre-seta: largura da seta) */
    body.tela-nova table.tabela-dre tbody td.col-linha { text-indent: calc(-1 * var(--dre-seta, 26px)); }
    body.tela-nova table.tabela-dre tbody tr.linha-bloco > td.col-linha { padding-left: calc(1rem + var(--dre-seta, 26px)); }
    .tabela-dre .col-linha .grid-subtitulo, .tabela-dre .btn-arvore, .tabela-dre .btn-arvore-vazio, .tabela-dre .col-linha .badge { text-indent: 0; }
    body.tela-nova table.tabela-dre tbody td.valor-negativo { color: var(--tn-erro, #b42318); }
    /* Celular: a coluna fixa ocupa 40% da tela, com o nome em mais de uma linha, para os valores aparecerem */
    @media (max-width: 767.98px) {
        body.tela-nova table.tabela-dre { --dre-recuo: .5rem; --dre-seta: 22px; }
        .tabela-dre .col-linha { width: 40vw; min-width: 40vw; max-width: 40vw; overflow-wrap: break-word; }
        body.tela-nova table.tabela-dre tbody tr.linha-bloco > td.col-linha { padding-left: calc(.625rem + var(--dre-seta)); }
    }
    /* Janela de títulos no celular e no tablet: um cartão por título (dois por linha no tablet), com o cliente e o valor no
       DRE em destaque, sem rolar para o lado */
    @media (max-width: 1199.98px) {
        .dre-titulos table { display: block; width: 100%; }
        .dre-titulos thead { display: none; }
        .dre-titulos tbody { display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; }
        .dre-titulos tbody tr { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-content: start; gap: 6px 12px; padding: 12px; border: 1px solid var(--tn-borda, #dde4ea); border-radius: var(--tn-raio, 12px); }
        body.tela-nova .dre-titulos table tbody tr td { display: block; padding: 0 !important; border: 0; min-width: 0; white-space: normal; overflow-wrap: break-word; text-align: left !important; }
        /* O cliente e o plano, na mesma coluna da tabela, ocupam lugares separados no cartão */
        body.tela-nova .dre-titulos table tbody tr td.tit-pessoa { display: contents; }
        .dre-titulos .tit-nome { grid-row: 1; grid-column: 1; font-weight: 600; min-width: 0; }
        .dre-titulos .tit-plano, .dre-titulos td.tit-codigo { grid-column: 1 / -1; }
        body.tela-nova .dre-titulos table tbody tr td.tit-dre { grid-row: 1; grid-column: 2; font-weight: 600; text-align: right !important; }
        .dre-titulos td[data-rotulo]::before { content: attr(data-rotulo); display: block; font-size: 0.6875rem; font-weight: 400; color: var(--tn-texto-2, #5b6b7c); }
    }
    @media (min-width: 768px) and (max-width: 1199.98px) {
        .dre-titulos .modal-dialog { max-width: calc(100vw - 32px); }
        .dre-titulos tbody { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
    }
    @media (max-width: 767.98px) {
        .dre-titulos .modal-footer { display: grid; grid-template-columns: 1fr 1fr; padding: 10px 12px; }
        .dre-titulos .modal-footer .btn { width: 100%; padding-left: 8px; padding-right: 8px; white-space: nowrap; }
    }
    /* No computador, colunas mais juntas: valores de milhão com juros e desconto cabem sem rolar */
    @media (min-width: 1200px) {
        body.tela-nova .dre-titulos table thead th, body.tela-nova .dre-titulos table tbody td { padding-left: 10px !important; padding-right: 10px !important; }
    }
    /* Árvore das contas do plano financeiro dentro dos blocos */
    .tabela-dre .btn-arvore, .tabela-dre .btn-arvore-vazio { display: inline-flex; align-items: center; justify-content: center; width: calc(var(--dre-seta, 26px) - 4px); height: 22px; margin-right: 4px; vertical-align: middle; }
    .tabela-dre .btn-arvore { border: 0; background: transparent; color: var(--tn-texto-2, #5b6b7c); border-radius: 4px; padding: 0; cursor: pointer; font-size: 0.6875rem; }
    .tabela-dre .btn-arvore:hover { background: var(--tn-fundo, #f4f6f8); color: var(--tn-primaria, #375265); }
    body.tela-nova table.tabela-dre tbody tr.linha-conta > td { font-size: 0.8125rem; padding-top: .4rem; padding-bottom: .4rem; }
    body.tela-nova table.tabela-dre tbody tr.linha-conta > td:not(.valor-negativo) { color: var(--tn-texto-2, #5b6b7c); }
    body.tela-nova table.tabela-dre tbody tr.linha-pai > td { font-weight: 600; }
    body.tela-nova table.tabela-dre tbody tr.linha-pai > td:not(.valor-negativo) { color: var(--tn-texto, #1f2a37); }
    .tabela-dre tr.linha-conta .conta-titulos, .tabela-dre tr.linha-conta .celula-conta { cursor: pointer; }
    .tabela-dre tr.linha-conta .conta-titulos:hover .nome-conta { text-decoration: underline; }
    .tabela-dre tr.linha-conta .celula-conta:hover { background: var(--tn-fundo, #f4f6f8); }
</style>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>DRE Gerencial</h1>
                <p>Demonstração do resultado por modelo, mês a mês, com acumulado e % sobre a receita líquida</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-dre-gerencial', 'o DRE gerencial') ?>
                <a <?= bloqueio_permissao('1005.01') ?> href="<?= base_url('financial/dre_models') ?>" class="btn btn-outline-secondary">
                    <i class="fas fa-layer-group mr-1"></i> Modelos de DRE
                </a>
                <a <?= bloqueio_permissao('1006.01') ?> href="<?= base_url('financial/dre_variables') ?>" class="btn btn-outline-secondary">
                    <i class="fas fa-cubes mr-1"></i> Variáveis
                </a>
                <div class="btn-group tn-exportar">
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
                <button type="button" class="btn btn-primary tn-novo" id="btn-gerar">
                    <i class="fas fa-play mr-1"></i> Gerar DRE
                </button>
            </div>
        </header>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <section class="card tn-card-filtros" aria-label="Filtros do DRE">
            <div class="card-body">
                <form id="filtros-dre" class="tela-filtros" onsubmit="return false">
                    <div class="form-group filtro-largo">
                        <label for="modelo" class="obrigatorio">Modelo de DRE</label>
                        <select class="form-control" id="modelo"><option value="">Carregando...</option></select>
                    </div>
                    <div class="form-group">
                        <label for="de" class="obrigatorio">De</label>
                        <input type="month" class="form-control" id="de">
                    </div>
                    <div class="form-group">
                        <label for="ate" class="obrigatorio">Até</label>
                        <input type="month" class="form-control" id="ate">
                    </div>
                    <div class="form-group">
                        <label for="regime">Regime</label>
                        <select class="form-control" id="regime" data-segmentos>
                            <option value="competencia">Competência</option>
                            <option value="pagamento" data-rotulo="Caixa">Pagamento (caixa)</option>
                            <option value="vencimento">Vencimento</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="situacao">Títulos</label>
                        <select class="form-control" id="situacao" data-segmentos>
                            <option value="todos">Todos</option>
                            <option value="pagos">Pagos</option>
                            <option value="abertos">Em aberto</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="exibir_zeradas" title="Contas do plano financeiro sem valor em nenhum mês do período">Contas zeradas</label>
                        <select class="form-control" id="exibir_zeradas" data-segmentos>
                            <option value="N">Ocultar</option>
                            <option value="S">Exibir</option>
                        </select>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filial">Empresas <span class="badge badge-info ml-1 selo-modelo d-none" data-campo="filial" title="Preenchido pelos filtros padrão do modelo">do modelo</span></label>
                        <select class="form-control" id="filial" multiple></select>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="projeto">Projetos <span class="badge badge-info ml-1 selo-modelo d-none" data-campo="projeto" title="Preenchido pelos filtros padrão do modelo">do modelo</span></label>
                        <select class="form-control" id="projeto" multiple></select>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="centro_custo">Centros de custo <span class="badge badge-info ml-1 selo-modelo d-none" data-campo="centro_custo" title="Preenchido pelos filtros padrão do modelo">do modelo</span></label>
                        <select class="form-control" id="centro_custo" multiple></select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" class="btn btn-outline-secondary" id="btn-opcoes-cmv" data-toggle="collapse" data-target="#opcoes-cmv" aria-expanded="false" aria-controls="opcoes-cmv"
                            title="Transações de venda, custo e devoluções usados no CMV, no faturamento e no frete calculados pelo sistema">
                            <i class="fas fa-boxes mr-1"></i> Opções do CMV
                        </button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar os filtros ao padrão">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
                <div class="collapse mt-2" id="opcoes-cmv">
                    <div class="tela-filtros">
                        <div class="form-group filtro-largo">
                            <label for="transacoes">Transações de venda (CMV, faturamento e frete)</label>
                            <select class="form-control" id="transacoes" multiple></select>
                            <div class="ajuda">Notas destas transações entram no CMV, no faturamento (produtos e serviços) e no frete. Só aparecem as transações de saída marcadas com "Gerar BI" (cadastro de transações), as mesmas dos painéis de vendas.</div>
                        </div>
                        <div class="form-group">
                            <label for="custo">Custo do CMV</label>
                            <select class="form-control" id="custo" data-segmentos>
                                <option value="medio">Custo médio</option>
                                <option value="ultimo">Último custo</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label class="d-block">Devoluções</label>
                            <div class="custom-control custom-switch mt-2">
                                <input type="checkbox" class="custom-control-input" id="descontar_devolucoes" checked>
                                <label class="custom-control-label font-weight-normal" for="descontar_devolucoes">Abater devoluções de venda</label>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>

        <section class="card tn-card-grid" aria-label="Demonstração do resultado">
            <div class="card-body">
                <div class="d-flex flex-wrap justify-content-between align-items-center mb-2" style="gap:.5rem">
                    <div class="grid-subtitulo" id="legenda-dre">Escolha o modelo e o período e clique em <strong>Gerar DRE</strong>.</div>
                    <div class="d-flex flex-wrap" style="gap:.5rem">
                    <div class="btn-group d-none" id="acoes-arvore" role="group" aria-label="Contas dos blocos">
                        <button type="button" class="btn btn-outline-secondary btn-sm" id="btn-expandir-contas" title="Mostrar todas as contas e subcontas"><i class="fas fa-sitemap mr-1"></i> Expandir contas</button>
                        <button type="button" class="btn btn-outline-secondary btn-sm" id="btn-recolher-contas" title="Mostrar só os blocos"><i class="fas fa-compress-alt mr-1"></i> Recolher</button>
                    </div>
                    <button type="button" class="btn btn-primary d-none" id="btn-salvar-valores">
                        <i class="fas fa-save mr-1"></i> Salvar valores digitados
                    </button>
                    </div>
                </div>
                <div class="table-responsive">
                    <table class="table grid-padrao tabela-dre mb-0">
                        <thead id="cabecalho-dre"></thead>
                        <tbody id="tabela-dre-body">
                            <tr><td class="text-center text-muted py-4"><i class="fas fa-info-circle mr-1"></i> O resultado aparece aqui.</td></tr>
                        </tbody>
                    </table>
                </div>
                <div id="notas-dre" class="mt-2"></div>
            </div>
        </section>
    </div>
</div>

<?= $this->endSection() ?>
