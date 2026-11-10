<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Alteração dinâmica de produtos</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-alteracao-dinamica-de-produtos', 'a alteração dinâmica de produtos') ?>
                <div class="btn-group d-none" id="grupo_pendencias">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false" title="Reenviar os produtos escolhidos para uma integração">
                        <i class="fas fa-sync-alt mr-1"></i> Gerar pendências
                    </button>
                    <div class="dropdown-menu dropdown-menu-right" id="menu_pendencias"></div>
                </div>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Prévia da alteração (de → para)</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<?php
// Sem a permissão o campo continua na tela e o clique mostra o aviso; a API confere de novo ao gravar
$avisos = ['alterar' => '009.03', 'log' => '065.01'];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigo) => bloqueio_permissao($codigo, 'data-aviso-' . $acao), array_keys($avisos), $avisos)));
$campoBusca = function (string $campo, string $rotulo, string $placeholder, string $ajuda = '', bool $remover = false, string $rotuloRemover = '') {
    ob_start(); ?>
    <div class="ad-campo" data-campo="<?= $campo ?>">
        <div class="custom-control custom-checkbox">
            <input type="checkbox" class="custom-control-input ad-marcar" id="marcar_<?= $campo ?>">
            <label class="custom-control-label" for="marcar_<?= $campo ?>"><?= esc($rotulo) ?></label>
        </div>
        <div class="input-group">
            <input type="text" id="novo_<?= $campo ?>_texto" class="form-control ad-texto-busca" readonly placeholder="<?= esc($placeholder) ?>" aria-label="<?= esc($rotulo) ?> (novo)">
            <input type="hidden" id="novo_<?= $campo ?>">
            <div class="input-group-append">
                <button type="button" class="btn btn-outline-secondary btn-buscar" data-busca="<?= $campo ?>" title="Buscar"><i class="fas fa-search"></i></button>
            </div>
        </div>
        <?php if ($remover): ?>
            <div class="custom-control custom-checkbox mt-1">
                <input type="checkbox" class="custom-control-input ad-remover" id="remover_<?= $campo ?>" data-campo="<?= $campo ?>">
                <label class="custom-control-label" for="remover_<?= $campo ?>"><?= esc($rotuloRemover) ?></label>
            </div>
        <?php endif ?>
        <?php if ($ajuda): ?><small class="ajuda d-block"><?= $ajuda ?></small><?php endif ?>
    </div>
    <?php return ob_get_clean();
};
?>
<div class="content tela tela-alteracao-dinamica" <?= $atributosAvisos ?>>
    <div class="container-fluid">

        <!-- Passo 1: produtos -->
        <div class="card">
            <div class="card-header">
                <h3 class="card-title"><span class="badge badge-primary mr-2">1</span>Escolha os produtos</h3>
            </div>
            <div class="card-body pb-2">
                <form id="filtros-produtos" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Descrição, referência, código de barras ou código">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_grupo">Grupo</label>
                        <select id="filtro_grupo" class="form-control"><option value="">Todos</option></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_subgrupo">Subgrupo</label>
                        <select id="filtro_subgrupo" class="form-control"><option value="">Todos</option></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_marca">Marca</label>
                        <select id="filtro_marca" class="form-control"><option value="">Todas</option><option value="0">Sem marca</option></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_grade">Grade</label>
                        <select id="filtro_grade" class="form-control">
                            <option value="">Todos</option>
                            <option value="S">Com grade</option>
                            <option value="N">Sem grade</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_ativo">Situação</label>
                        <select id="filtro_ativo" class="form-control" data-segmentos>
                            <option value="S" selected>Ativos</option>
                            <option value="N">Inativos</option>
                            <option value="">Todos</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do produto (NCM, categoria, datas, lote/série, características... os mesmos filtros salvos da tela Produtos)">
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
                <div id="grid-produtos-alteracao"></div>
                <fieldset class="ad-alcance mt-3">
                    <legend class="sr-only">Produtos que serão alterados</legend>
                    <div class="custom-control custom-radio">
                        <input type="radio" id="alcance_selecionados" name="alcance" value="selecionados" class="custom-control-input" checked>
                        <label class="custom-control-label" for="alcance_selecionados">Só os produtos marcados na grid <strong id="qtd_selecionados">(nenhum)</strong></label>
                    </div>
                    <div class="custom-control custom-radio">
                        <input type="radio" id="alcance_filtrados" name="alcance" value="filtrados" class="custom-control-input">
                        <label class="custom-control-label" for="alcance_filtrados">Todos os produtos filtrados <strong id="qtd_filtrados"></strong></label>
                    </div>
                    <p class="ajuda mb-0">Até 1.000 produtos por vez. Para mais, divida pelos filtros (grupo, marca, grade...).</p>
                </fieldset>
            </div>
        </div>

        <!-- Passo 2: o que alterar -->
        <div class="card">
            <div class="card-header">
                <h3 class="card-title"><span class="badge badge-primary mr-2">2</span>O que alterar</h3>
            </div>
            <div class="card-body">
                <p class="ajuda">Marque um ou mais campos e escolha o novo valor. O que não for marcado continua como está em cada produto.</p>

                <h4 class="ad-secao">Classificação</h4>
                <div class="ad-campos">
                    <?= $campoBusca('grupo', 'Grupo', 'Escolha o novo grupo', 'O subgrupo atual continua se existir no grupo novo; senão, o produto fica sem subgrupo.') ?>
                    <?= $campoBusca('subgrupo', 'Subgrupo', 'Escolha o novo subgrupo', 'O código do subgrupo vale dentro do grupo: produto de outro grupo bloqueia a alteração.', true, 'Remover o subgrupo') ?>
                    <?= $campoBusca('categoria', 'Categoria', 'Escolha a nova categoria', '', true, 'Remover a categoria') ?>
                    <?= $campoBusca('marca', 'Marca', 'Escolha a nova marca', '', true, 'Remover a marca') ?>
                    <div id="campo_modelo_wrap"><?= $campoBusca('modelo', 'Modelo', 'Escolha o novo modelo', '', true, 'Remover o modelo') ?></div>
                    <div class="ad-campo" data-campo="class_fiscal">
                        <div class="custom-control custom-checkbox">
                            <input type="checkbox" class="custom-control-input ad-marcar" id="marcar_class_fiscal">
                            <label class="custom-control-label" for="marcar_class_fiscal">Classificação fiscal (NCM)</label>
                        </div>
                        <div class="input-group">
                            <input type="text" id="novo_class_fiscal_texto" class="form-control ad-texto-busca" readonly placeholder="Escolha o novo NCM" aria-label="Novo NCM">
                            <input type="hidden" id="novo_class_fiscal">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary btn-buscar" data-busca="class_fiscal" title="Buscar NCM"><i class="fas fa-search"></i></button>
                            </div>
                        </div>
                        <div class="custom-control custom-checkbox mt-1">
                            <input type="checkbox" class="custom-control-input" id="limpar_cest">
                            <label class="custom-control-label" for="limpar_cest">Limpar o CEST que não for do NCM novo</label>
                        </div>
                        <small class="ajuda d-block">Sem esta opção, o produto com CEST de outro NCM bloqueia a alteração.</small>
                    </div>
                </div>

                <h4 class="ad-secao">Situação e compras</h4>
                <div class="ad-campos">
                    <div class="ad-campo" data-campo="ativo">
                        <div class="custom-control custom-checkbox">
                            <input type="checkbox" class="custom-control-input ad-marcar" id="marcar_ativo">
                            <label class="custom-control-label" for="marcar_ativo">Situação</label>
                        </div>
                        <select id="novo_ativo" class="form-control" aria-label="Nova situação">
                            <option value="">Escolha a situação</option>
                            <option value="S">Ativo</option>
                            <option value="N">Inativo</option>
                        </select>
                    </div>
                    <div class="ad-campo" data-campo="compra_automatica" id="campo_compra_automatica">
                        <div class="custom-control custom-checkbox">
                            <input type="checkbox" class="custom-control-input ad-marcar" id="marcar_compra_automatica">
                            <label class="custom-control-label" for="marcar_compra_automatica">Compra automática</label>
                        </div>
                        <select id="novo_compra_automatica" class="form-control mb-2" aria-label="Compra automática">
                            <option value="S">Habilitada</option>
                            <option value="N">Desabilitada</option>
                        </select>
                        <div class="input-group">
                            <input type="text" id="novo_fornecedor_texto" class="form-control ad-texto-busca" readonly placeholder="Fornecedor da compra automática" aria-label="Fornecedor da compra automática">
                            <input type="hidden" id="novo_fornecedor">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary btn-buscar" data-busca="fornecedor" title="Buscar fornecedor"><i class="fas fa-search"></i></button>
                            </div>
                        </div>
                        <small class="ajuda d-block">Habilitada exige o fornecedor. Desabilitada sem fornecedor limpa o fornecedor.</small>
                    </div>
                </div>

                <h4 class="ad-secao">Estrutura (composição)</h4>
                <div class="ad-campos">
                    <div class="ad-campo ad-campo-largo" data-campo="estrutura">
                        <div class="custom-control custom-checkbox">
                            <input type="checkbox" class="custom-control-input ad-marcar" id="marcar_estrutura">
                            <label class="custom-control-label" for="marcar_estrutura">Incluir ou remover um componente</label>
                        </div>
                        <div class="d-flex flex-wrap ad-linha">
                            <select id="estrutura_acao" class="form-control" aria-label="Incluir ou remover">
                                <option value="inserir">Incluir o componente</option>
                                <option value="remover">Remover o componente</option>
                            </select>
                            <div class="input-group ad-flex">
                                <input type="text" id="novo_estrutura_texto" class="form-control ad-texto-busca" readonly placeholder="Escolha o componente" aria-label="Componente">
                                <input type="hidden" id="novo_estrutura">
                                <div class="input-group-append">
                                    <button type="button" class="btn btn-outline-secondary btn-buscar" data-busca="estrutura" title="Buscar componente"><i class="fas fa-search"></i></button>
                                </div>
                            </div>
                            <input type="text" id="estrutura_quantidade" class="form-control ad-qtd" inputmode="decimal" placeholder="Quantidade" aria-label="Quantidade do componente">
                        </div>
                        <small class="ajuda d-block">O custo médio de cada produto é recalculado pela nova composição (e o dos produtos que o usam na estrutura). Produto que já tem o componente é ignorado; quem já está na estrutura do componente bloqueia (ficaria circular).</small>
                    </div>
                </div>

                <div id="secao_descricao">
                    <h4 class="ad-secao">Descrição</h4>
                    <div class="ad-campos">
                        <div class="ad-campo ad-campo-largo" data-campo="descricao">
                            <div class="custom-control custom-checkbox">
                                <input type="checkbox" class="custom-control-input ad-marcar" id="marcar_descricao">
                                <label class="custom-control-label" for="marcar_descricao">Montar a descrição por um modelo</label>
                            </div>
                            <textarea id="novo_descricao" class="form-control" rows="2" maxlength="500" placeholder="Ex.: [GRADE.DESCRIÇÃO] [COR.VALOR] [TAMANHO.VALOR]" aria-label="Modelo da descrição"></textarea>
                            <div class="ad-variaveis" id="variaveis_descricao" aria-label="Variáveis do modelo"></div>
                            <small class="ajuda d-block">Clique numa variável para incluí-la. Cada produto usa a própria grade, grupo, subgrupo e características; o que o produto não tiver bloqueia a alteração. A descrição anterior fica guardada e vai para o registro 0205 do SPED.</small>
                        </div>
                    </div>
                </div>

                <div id="secao_precode" class="d-none">
                    <h4 class="ad-secao">Precode</h4>
                    <div class="ad-campos">
                        <div class="ad-campo ad-campo-largo" data-campo="cross_docking">
                            <div class="custom-control custom-checkbox">
                                <input type="checkbox" class="custom-control-input ad-marcar" id="marcar_cross_docking">
                                <label class="custom-control-label" for="marcar_cross_docking">Cross-docking na filial</label>
                            </div>
                            <div class="ad-grade-campos">
                                <div><label for="cd_empresa">Filial</label><select id="cd_empresa" class="form-control"></select></div>
                                <div><label for="cd_sincronizar">Sincronizar estoque</label>
                                    <select id="cd_sincronizar" class="form-control">
                                        <option value="ESTOQUE_REAL">Estoque real</option>
                                        <option value="ESTOQUE_ATUAL" selected>Estoque atual</option>
                                        <option value="ESTOQUE_CUSTOMIZADO">Estoque customizado</option>
                                    </select></div>
                                <div><label for="cd_saldo">Saldo disponível</label>
                                    <select id="cd_saldo" class="form-control"><option value="CALCULADO">Calculado</option><option value="FIXO">Fixo</option></select></div>
                                <div><label for="cd_saldo_fixo">Saldo fixo</label><input type="text" id="cd_saldo_fixo" class="form-control" inputmode="decimal" disabled></div>
                                <div class="cd-prazo"><label for="cd_prazo">Prazo adicional (dias)</label><input type="number" id="cd_prazo" class="form-control" min="0" max="999"></div>
                                <div class="cd-tipo"><label for="cd_tipo">Tipo de estoque Precode</label>
                                    <select id="cd_tipo" class="form-control"><option value="AUTOMATICO">Automático</option><option value="FIXO">Fixo</option><option value="BAIXANDO">Baixando</option></select></div>
                            </div>
                            <div class="d-flex flex-wrap mt-2 ad-linha">
                                <div class="custom-control custom-switch"><input type="checkbox" class="custom-control-input" id="cd_integrar" checked><label class="custom-control-label" for="cd_integrar">Integrar com a Precode</label></div>
                                <div class="custom-control custom-switch"><input type="checkbox" class="custom-control-input" id="cd_site"><label class="custom-control-label" for="cd_site">Ativo no site (gera também as pendências de estoque)</label></div>
                            </div>
                            <div class="mt-2"><span class="d-block small font-weight-bold">Centros de distribuição</span><div id="cd_centros" class="ad-centros"></div></div>
                        </div>
                        <div class="ad-campo ad-campo-largo" data-campo="skus_precode">
                            <div class="custom-control custom-checkbox">
                                <input type="checkbox" class="custom-control-input ad-marcar" id="marcar_skus_precode">
                                <label class="custom-control-label" for="marcar_skus_precode">IDs (SKUs) Precode</label>
                            </div>
                            <div id="skus_lista"></div>
                            <button type="button" class="btn btn-sm btn-outline-secondary mt-1" id="btnAddSku"><i class="fas fa-plus mr-1"></i> Incluir ID</button>
                            <small class="ajuda d-block">Os IDs dos produtos escolhidos (em todas as filiais) são trocados por esta lista. Sem nenhuma linha, os IDs são removidos.</small>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- Passo 3: prévia -->
        <div class="card">
            <div class="card-header d-flex flex-wrap align-items-center justify-content-between">
                <h3 class="card-title"><span class="badge badge-primary mr-2">3</span>Prévia</h3>
                <button type="button" id="btnPrevia" class="btn btn-outline-primary ml-auto"><i class="fas fa-eye mr-1"></i> Ver prévia</button>
            </div>
            <div class="card-body">
                <div id="previa_vazia" class="text-muted">Escolha os produtos e o que alterar e clique em <strong>Ver prévia</strong> para conferir produto a produto o que vai mudar. Nada é gravado antes de você confirmar.</div>
                <div id="previa" class="d-none">
                    <div class="ad-resumo" id="previa_resumo" aria-live="polite"></div>
                    <div id="previa_bloqueados"></div>
                    <div class="custom-control custom-switch my-2">
                        <input type="checkbox" class="custom-control-input" id="previa_so_alterar">
                        <label class="custom-control-label" for="previa_so_alterar">Mostrar só os que serão alterados</label>
                    </div>
                    <div id="grid-previa"></div>
                </div>
            </div>
        </div>

        <div class="barra-acoes">
            <button type="button" id="btnRecomecar" class="btn btn-outline-secondary"><i class="fas fa-undo mr-1"></i> Recomeçar</button>
            <button type="button" id="btnEfetuar" class="btn btn-primary" disabled title="Veja a prévia antes de efetuar"><i class="fas fa-check mr-1"></i> Efetuar alteração</button>
        </div>
    </div>
</div>

<style>
    /* Alteração dinâmica de produtos: só o que é exclusivo desta tela (o restante vem de telas.css / telas_nova.css) */
    .tela-alteracao-dinamica .card-title .badge { font-size: .8rem; vertical-align: middle; }
    .ad-alcance { border-top: 1px solid var(--tn-borda); padding-top: .75rem; }
    .ad-secao { font-size: .95rem; font-weight: 600; margin: 1.25rem 0 .5rem; color: var(--tn-texto-2, inherit); }
    .ad-campos { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 1rem; }
    .ad-campo { border: 1px solid var(--tn-borda); border-radius: var(--tn-raio-campo); padding: .75rem; min-width: 0; }
    .ad-campo-largo { grid-column: 1 / -1; }
    .ad-campo.ad-marcado { border-color: var(--tn-principal); box-shadow: 0 0 0 1px var(--tn-principal) inset; }
    .ad-campo > .custom-checkbox:first-child { margin-bottom: .5rem; font-weight: 600; }
    .ad-linha { gap: .5rem; }
    .ad-linha > select { flex: 0 0 13rem; }
    .ad-flex { flex: 1 1 16rem; min-width: 0; }
    .ad-qtd { flex: 0 0 8rem; }
    .ad-grade-campos { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: .5rem; }
    .ad-grade-campos label { font-size: .8rem; margin-bottom: .15rem; }
    .ad-variaveis { display: flex; flex-wrap: wrap; gap: .35rem; margin: .5rem 0 .25rem; }
    .ad-variaveis .ad-grupo-var { font-size: .75rem; color: var(--tn-texto-3); width: 100%; margin-top: .25rem; }
    .ad-variaveis button { font-size: .75rem; padding: .1rem .45rem; }
    .ad-centros { display: flex; flex-wrap: wrap; gap: .25rem 1rem; }
    .ad-sku { display: flex; gap: .5rem; margin-bottom: .35rem; }
    .ad-sku select { flex: 0 0 12rem; }
    .ad-resumo { display: flex; flex-wrap: wrap; gap: .5rem; margin-bottom: .75rem; }
    .ad-resumo .ad-numero { border: 1px solid var(--tn-borda); border-radius: var(--tn-raio-campo); padding: .4rem .75rem; min-width: 8rem; }
    .ad-resumo .ad-numero strong { display: block; font-size: 1.25rem; line-height: 1.2; }
    .ad-de { color: var(--tn-texto-3); text-decoration: line-through; }
    .ad-para { font-weight: 600; }
    .ad-lista { max-height: 14rem; overflow-y: auto; margin: .5rem 0; padding-left: 1.1rem; }
    .ad-lista .ad-detalhe { opacity: .85; }
    @media (max-width: 575.98px) {
        .ad-linha > select, .ad-qtd, .ad-sku select { flex: 1 1 100%; }
    }
</style>

<?= $this->endSection() ?>
