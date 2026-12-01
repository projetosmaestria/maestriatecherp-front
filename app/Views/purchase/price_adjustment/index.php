<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Reajuste de preços</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-reajuste-de-precos', 'o reajuste de preços') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Prévia (antes → depois)</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                        <div class="dropdown-divider"></div>
                        <h6 class="dropdown-header">Resultado da última efetivação</h6>
                        <a class="dropdown-item btn-exportar-resultado" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar-resultado" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="content tela tela-reajuste" <?= bloqueio_permissao('009.11', 'data-aviso-custos') ?> <?= bloqueio_permissao('009.22', 'data-aviso-precos') ?>
    <?= bloqueio_permissao('009.03', 'data-aviso-produto') ?> <?= bloqueio_permissao('065.01', 'data-aviso-log') ?>>
    <div class="container-fluid">

        <!-- Passo 1: tabela e produtos -->
        <div class="card">
            <div class="card-header">
                <h3 class="card-title"><span class="badge badge-primary mr-2">1</span>Escolha a tabela e os produtos</h3>
            </div>
            <div class="card-body pb-2">
                <form id="filtros-reajuste" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group">
                        <label for="filtro_tabela" class="obrigatorio">Tabela de preços</label>
                        <select id="filtro_tabela" class="form-control"><option value="">Carregando...</option></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_unidade_modo">Unidade</label>
                        <select id="filtro_unidade_modo" class="form-control">
                            <option value="S" selected>Padrão de saída</option>
                            <option value="E">Padrão de entrada</option>
                            <option value="U">Uma unidade...</option>
                        </select>
                    </div>
                    <div class="form-group d-none" id="grupo_unidade">
                        <label for="filtro_unidade" class="obrigatorio">Qual unidade</label>
                        <select id="filtro_unidade" class="form-control"></select>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Descrição, código, referência ou marca">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_nota_texto">NF de entrada</label>
                        <div class="input-group">
                            <input type="text" id="filtro_nota_texto" class="form-control" readonly placeholder="Todas">
                            <input type="hidden" id="filtro_nota">
                            <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btnBuscarNota" title="Buscar a nota de entrada"><i class="fas fa-search"></i></button></div>
                        </div>
                    </div>
                    <div class="form-group"><label for="filtro_marca">Marca</label><select id="filtro_marca" class="form-control"></select></div>
                    <div class="form-group"><label for="filtro_grupo">Grupo</label><select id="filtro_grupo" class="form-control"></select></div>
                    <div class="form-group"><label for="filtro_subgrupo">Subgrupo</label><select id="filtro_subgrupo" class="form-control"></select></div>
                    <div class="form-group"><label for="filtro_categoria">Categoria</label><select id="filtro_categoria" class="form-control"></select></div>
                    <div class="form-group"><label for="filtro_ncm">NCM</label><input type="text" id="filtro_ncm" class="form-control" inputmode="numeric" placeholder="Início do NCM"></div>
                    <div class="form-group"><label for="filtro_nivel">Nível</label><select id="filtro_nivel" class="form-control"></select></div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação do produto</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <option value="S" selected>Ativos</option>
                            <option value="N">Inativos</option>
                            <option value="T">Todos</option>
                        </select>
                    </div>
                    <div class="form-group"><label for="filtro_ident1">Identificação 1</label><input type="text" id="filtro_ident1" class="form-control" placeholder="Referência"></div>
                    <div class="form-group"><label for="filtro_ident2">Identificação 2</label><input type="text" id="filtro_ident2" class="form-control"></div>
                    <div class="form-group rp-checks">
                        <div class="custom-control custom-checkbox">
                            <input type="checkbox" class="custom-control-input" id="filtro_so_preco">
                            <label class="custom-control-label" for="filtro_so_preco">Só com preço</label>
                        </div>
                        <div class="custom-control custom-checkbox">
                            <input type="checkbox" class="custom-control-input" id="filtro_so_promocao">
                            <label class="custom-control-label" for="filtro_so_promocao">Somente em promoção</label>
                        </div>
                    </div>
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
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar todos os filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
                <div class="rp-carregar">
                    <button type="button" id="btnCarregar" class="btn btn-primary"><i class="fas fa-download mr-1"></i> Carregar produtos</button>
                    <div class="btn-group">
                        <button type="button" id="btnImportar" class="btn btn-outline-primary"><i class="fas fa-file-upload mr-1"></i> Importar planilha</button>
                        <button type="button" class="btn btn-outline-primary dropdown-toggle dropdown-toggle-split" data-toggle="dropdown" aria-expanded="false"><span class="sr-only">Mais</span></button>
                        <div class="dropdown-menu dropdown-menu-right">
                            <a class="dropdown-item" href="#" id="btnModelo"><i class="fas fa-file-excel text-success mr-2"></i>Baixar a planilha modelo</a>
                        </div>
                    </div>
                    <input type="file" id="arquivo_planilha" accept=".xlsx,.xls,.csv" class="d-none">
                    <span class="ajuda" id="resumo_carga" aria-live="polite">Escolha a tabela e os filtros e clique em "Carregar produtos". Nada é gravado até "Efetivar".</span>
                </div>
            </div>
        </div>

        <!-- Passo 2: ajustes e prévia -->
        <div class="card d-none" id="card_previa">
            <div class="card-header">
                <h3 class="card-title"><span class="badge badge-primary mr-2">2</span>Ajuste os valores e confira a prévia</h3>
            </div>
            <div class="card-body pb-2">
                <div class="rp-lote" id="painel_lote">
                    <div class="form-group">
                        <label for="lote_ajuste">Ajuste em lote</label>
                        <select id="lote_ajuste" class="form-control"></select>
                    </div>
                    <div class="form-group d-none" id="grupo_lote_modo">
                        <label for="lote_modo">Como</label>
                        <select id="lote_modo" class="form-control"></select>
                    </div>
                    <div class="form-group" id="grupo_lote_valor">
                        <label for="lote_valor" id="rotulo_lote_valor">Valor</label>
                        <input type="text" id="lote_valor" class="form-control" inputmode="decimal" autocomplete="off">
                    </div>
                    <div class="form-group d-none" id="grupo_lote_data">
                        <label for="lote_data">Validade</label>
                        <input type="date" id="lote_data" class="form-control">
                    </div>
                    <div class="form-group d-none filtro-largo" id="grupo_lote_margens">
                        <label for="lote_margens">Margens adicionais da tabela</label>
                        <select id="lote_margens" class="form-control" multiple></select>
                    </div>
                    <div class="form-group">
                        <label for="lote_alcance">Em quais linhas</label>
                        <select id="lote_alcance" class="form-control">
                            <option value="todas">Todas as carregadas</option>
                            <option value="selecionadas">Só as marcadas na grid</option>
                        </select>
                    </div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnAplicarLote" class="btn btn-primary"><i class="fas fa-magic mr-1"></i> Aplicar na prévia</button>
                    </div>
                </div>
                <p class="ajuda mb-2" id="ajuda_lote"></p>
                <div id="lista_ajustes" class="rp-ajustes" aria-live="polite"></div>
                <div class="rp-barra-grid">
                    <div class="campo-busca-icone">
                        <i class="fas fa-search" aria-hidden="true"></i>
                        <input type="search" id="localizar" class="form-control form-control-sm" autocomplete="off" placeholder="Localizar na prévia" aria-label="Localizar na prévia">
                    </div>
                    <div class="custom-control custom-switch">
                        <input type="checkbox" class="custom-control-input" id="so_alteradas">
                        <label class="custom-control-label" for="so_alteradas">Só as linhas alteradas</label>
                    </div>
                    <button type="button" id="btnColunasGrid" class="btn btn-sm btn-outline-secondary" title="Escolher as colunas da grid (vale só para você)">
                        <i class="fas fa-columns mr-1"></i> Colunas
                    </button>
                </div>
                <div class="tela-resumo" id="resumo_previa" aria-live="polite"></div>
            </div>
            <div class="card-body pt-0">
                <div id="grid-reajuste"></div>
                <p class="ajuda mt-2 mb-0">Clique na linha para editar os valores daquele produto. Em verde o valor novo; riscado, o de hoje.</p>
            </div>
        </div>

        <!-- Passo 3: opções -->
        <div class="card d-none" id="card_opcoes">
            <div class="card-header">
                <h3 class="card-title"><span class="badge badge-primary mr-2">3</span>Opções e efetivação</h3>
            </div>
            <div class="card-body">
                <div class="custom-control custom-checkbox d-none" id="opcao_dependentes">
                    <input type="checkbox" class="custom-control-input" id="atualizar_dependentes" checked>
                    <label class="custom-control-label" for="atualizar_dependentes" id="rotulo_dependentes">Atualizar também as tabelas dependentes</label>
                    <small class="ajuda d-block" id="ajuda_dependentes"></small>
                </div>
                <div class="custom-control custom-checkbox mt-2">
                    <input type="checkbox" class="custom-control-input" id="ajustar_compostos">
                    <label class="custom-control-label" for="ajustar_compostos">Quando o custo mudar, ajustar também o custo e os preços dos produtos compostos que usam estes produtos</label>
                    <small class="ajuda d-block">Como no SAX desktop: o custo do composto é a soma dos componentes.</small>
                </div>
                <p class="ajuda mt-3 mb-0">Quando o custo muda, as outras tabelas do produto seguem a regra de ajuste de cada uma (mantém o preço ou mantém o LBV) e os descontos máximos acompanham o preço. Até 1.000 produtos a gravação é na hora e é tudo ou nada; acima disso vai para segundo plano e o sino avisa quando terminar.</p>
            </div>
        </div>

        <div class="barra-acoes">
            <button type="button" id="btnRecomecar" class="btn btn-outline-secondary"><i class="fas fa-undo mr-1"></i> Recomeçar</button>
            <button type="button" id="btnEfetivar" class="btn btn-primary" <?= bloqueio_permissao('009.22') ?>><i class="fas fa-check mr-1"></i> Efetivar</button>
        </div>
    </div>
</div>

<!-- Só o que é exclusivo desta tela (o restante vem de telas.css) -->
<style>
    .tela-reajuste .card-title .badge { font-size: .8rem; vertical-align: middle; }
    .rp-checks { display: flex; flex-direction: column; justify-content: flex-end; gap: .25rem; }
    .rp-carregar { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; border-top: 1px solid var(--tn-borda); padding-top: .75rem; margin-top: .5rem; }
    .rp-lote { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 0 .75rem; align-items: end; }
    .rp-ajustes { display: flex; flex-wrap: wrap; gap: .35rem; margin-bottom: .5rem; }
    .rp-ajustes .badge { font-size: .8rem; font-weight: 500; padding: .4rem .55rem; }
    .rp-barra-grid { display: flex; flex-wrap: wrap; gap: .75rem; align-items: center; margin: .5rem 0; }
    .rp-barra-grid .campo-busca-icone { flex: 1 1 220px; max-width: 360px; }
    .rp-de { color: var(--tn-texto-3); text-decoration: line-through; font-size: .8rem; display: block; }
    .rp-para { color: #047857; font-weight: 600; }
    .rp-sobe { color: #b45309; font-weight: 600; }
    .rp-desce { color: #047857; font-weight: 600; }
    .rp-cadeado { color: var(--tn-texto-3); cursor: pointer; }
    .rp-linha-alterada td { background: #f0fdf4; }
    .rp-edicao table { width: 100%; font-size: .875rem; }
    .rp-edicao th, .rp-edicao td { padding: .3rem .35rem; border-bottom: 1px solid var(--tn-borda); vertical-align: middle; text-align: left; }
    .rp-edicao .num { text-align: right; white-space: nowrap; }
    .rp-edicao input.form-control { max-width: 9rem; margin-left: auto; text-align: right; }
    .rp-conferencia { max-height: 50vh; overflow: auto; text-align: left; font-size: .85rem; }
    .rp-conferencia table { width: 100%; }
    .rp-conferencia td, .rp-conferencia th { padding: .25rem .35rem; border-bottom: 1px solid var(--tn-borda); }
    @media (max-width: 576px) { .rp-edicao .rp-ocultar-celular { display: none; } .rp-carregar .btn { flex: 1 1 100%; } }
</style>

<?= $this->endSection() ?>
