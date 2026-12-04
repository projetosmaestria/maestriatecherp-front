<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Desbloqueio de produtos</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-desbloqueio-de-produtos', 'o desbloqueio de produtos') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Prévia (custo e preços, antes → depois)</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="content tela tela-desbloqueio" <?= bloqueio_permissao('065.01', 'data-aviso-log') ?> <?= bloqueio_permissao('009.03', 'data-aviso-produto') ?>>
    <div class="container-fluid">

        <!-- Passo 1: produtos -->
        <div class="card">
            <div class="card-header">
                <h3 class="card-title"><span class="badge badge-primary mr-2">1</span>Escolha os produtos</h3>
            </div>
            <div class="card-body pb-2">
                <p class="ajuda mb-2">O produto fica bloqueado quando entra numa nota de compra cuja transação manda bloquear (no SAX desktop, Transações &gt; "Bloquear produto"). Bloqueado, ele não entra em venda, orçamento, pedido nem nota até ser liberado aqui.</p>
                <form id="filtros-produtos" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Descrição, código, referência ou marca">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <option value="B" selected>Bloqueados</option>
                            <option value="L">Liberados</option>
                            <option value="T">Todos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_compra_inicio">Última compra de</label>
                        <input type="date" id="filtro_compra_inicio" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_compra_fim">até</label>
                        <input type="date" id="filtro_compra_fim" class="form-control">
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do produto (os mesmos filtros salvos da tela de produtos)">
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
            <div class="card-body pt-0">
                <div id="grid-desbloqueio"></div>
                <fieldset class="ad-alcance mt-3">
                    <legend class="sr-only">Produtos que serão processados</legend>
                    <div class="custom-control custom-radio">
                        <input type="radio" id="alcance_selecionados" name="alcance" value="selecionados" class="custom-control-input" checked>
                        <label class="custom-control-label" for="alcance_selecionados">Só os produtos marcados na grid <strong id="qtd_selecionados">(nenhum)</strong></label>
                    </div>
                    <div class="custom-control custom-radio">
                        <input type="radio" id="alcance_filtrados" name="alcance" value="filtrados" class="custom-control-input">
                        <label class="custom-control-label" for="alcance_filtrados">Todos os produtos filtrados <strong id="qtd_filtrados"></strong></label>
                    </div>
                    <p class="ajuda mb-0">Clique no produto para ver a prévia dos preços em cada tabela e ajustar os valores. Até 500 produtos a gravação é na hora; acima disso, vai para segundo plano e o sino avisa quando terminar.</p>
                </fieldset>
            </div>
        </div>

        <!-- Passo 2: o que fazer -->
        <div class="card">
            <div class="card-header">
                <h3 class="card-title"><span class="badge badge-primary mr-2">2</span>O que fazer</h3>
            </div>
            <div class="card-body">
                <div class="dp-modos">
                    <label class="dp-modo" for="modo_atualizar">
                        <span class="custom-control custom-radio">
                            <input type="radio" id="modo_atualizar" name="modo" value="atualizar" class="custom-control-input" checked>
                            <span class="custom-control-label font-weight-bold">Desbloquear e atualizar</span>
                        </span>
                        <small class="ajuda d-block">Grava o custo novo (pela última compra, com a regra da transação), recalcula o preço de todas as tabelas do produto (inclusive as que usam outra como base), os descontos máximos e libera o produto.</small>
                    </label>
                    <label class="dp-modo" for="modo_desbloquear">
                        <span class="custom-control custom-radio">
                            <input type="radio" id="modo_desbloquear" name="modo" value="desbloquear" class="custom-control-input">
                            <span class="custom-control-label font-weight-bold">Apenas desbloquear</span>
                        </span>
                        <small class="ajuda d-block">Só libera o produto. Custo e preços continuam como estão.</small>
                    </label>
                </div>
                <div class="custom-control custom-checkbox mt-3" id="opcao_compostos">
                    <input type="checkbox" class="custom-control-input" id="ajustar_compostos">
                    <label class="custom-control-label" for="ajustar_compostos">Ajustar também o custo e os preços dos produtos compostos que usam estes produtos</label>
                    <small class="ajuda d-block">Como no SAX desktop: o custo do composto é a soma dos componentes; com o parâmetro "Custo dos compostos pelo serviço do Maestria ERP", o ajuste fica na fila do serviço.</small>
                </div>
                <div id="resumo_ajustes" class="mt-3"></div>
            </div>
        </div>

        <!-- Barra de ações: fica fixa no rodapé enquanto a tela rola -->
        <div class="barra-acoes">
            <button type="button" id="btnRecomecar" class="btn btn-outline-secondary"><i class="fas fa-undo mr-1"></i> Recomeçar</button>
            <button type="button" id="btnEfetivar" class="btn btn-primary"><i class="fas fa-unlock-alt mr-1"></i> Efetivar</button>
        </div>
    </div>
</div>

<!-- Só o que é exclusivo desta tela (o restante vem de telas.css) -->
<style>
    .tela-desbloqueio .card-title .badge { font-size: .8rem; vertical-align: middle; }
    .ad-alcance { border-top: 1px solid var(--tn-borda); padding-top: .75rem; }
    .dp-modos { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 1rem; }
    .dp-modo { border: 1px solid var(--tn-borda); border-radius: var(--tn-raio-campo); padding: .75rem; cursor: pointer; margin: 0; font-weight: normal; }
    .dp-modo:has(input:checked) { border-color: var(--tn-principal); box-shadow: 0 0 0 1px var(--tn-principal) inset; }
    .dp-variacao-alta { color: #b45309; font-weight: 600; }
    .dp-variacao-baixa { color: #047857; font-weight: 600; }
    .dp-de { color: var(--tn-texto-3); text-decoration: line-through; }
    .dp-previa table { width: 100%; font-size: .875rem; }
    .dp-previa th, .dp-previa td { padding: .35rem .4rem; border-bottom: 1px solid var(--tn-borda); vertical-align: middle; }
    .dp-previa th { font-weight: 600; color: var(--tn-texto-2); text-align: left; }
    .dp-previa .num { text-align: right; white-space: nowrap; }
    .dp-previa input.form-control { max-width: 9rem; margin-left: auto; text-align: right; }
    .dp-compra { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: .5rem; margin-bottom: .75rem; }
    .dp-compra div { border: 1px solid var(--tn-borda); border-radius: var(--tn-raio-campo); padding: .4rem .6rem; }
    .dp-compra strong { display: block; }
    @media (max-width: 576px) { .dp-previa .dp-ocultar-celular { display: none; } }
</style>

<?= $this->endSection() ?>
