<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Mala direta de produtos</h1>
                <p>Etiquetas de produtos com preço, código de barras e local, a partir do cadastro (com as cópias pelo estoque) ou dos itens de um orçamento, pedido, nota de saída ou lote de montagem.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-mala-direta-de-produtos', 'a mala direta de produtos') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                    </div>
                </div>
                <button type="button" id="btnImprimirEtiquetas" class="btn btn-primary" disabled>
                    <i class="fas fa-tags mr-1"></i> Imprimir etiquetas
                </button>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-mala" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group">
                        <label for="filtro_origem">Produtos de</label>
                        <select id="filtro_origem" class="form-control"></select>
                    </div>
                    <div class="form-group filtro-largo grupo-cadastro">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Descrição, código, código de barras ou nº original">
                        </div>
                    </div>
                    <div class="form-group filtro-largo grupo-documento d-none">
                        <label for="filtro_documento_texto" class="obrigatorio" id="rotulo_documento">Documento</label>
                        <div class="input-group">
                            <input type="text" id="filtro_documento_texto" class="form-control" autocomplete="off" inputmode="numeric">
                            <input type="hidden" id="filtro_documento">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary" id="btnBuscarDocumento" title="Procurar o documento"><i class="fas fa-search"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_copias">Cópias por linha</label>
                        <div class="input-group">
                            <select id="filtro_copias" class="form-control"></select>
                            <input type="number" id="filtro_copias_fixo" class="form-control" min="1" max="999" step="1" value="1" style="max-width:5.5rem" aria-label="Número fixo de cópias">
                        </div>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnMaisFiltros" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_mais_filtros">
                            <i class="fas fa-sliders-h mr-1"></i> Mais filtros <span class="badge badge-primary d-none" id="qtd_mais_filtros"></span>
                        </button>
                        <button type="button" id="btnPesquisar" class="btn btn-primary"><i class="fas fa-search mr-1"></i> Pesquisar</button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar todos os filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>

                <div id="painel_mais_filtros" class="border-top pt-3 mt-1 d-none">
                    <div class="form-row">
                        <div class="form-group col-md-6 col-xl-3 grupo-cadastro">
                            <label for="filtro_grupo">Grupo</label>
                            <select id="filtro_grupo" class="form-control"><option value="">Todos</option></select>
                        </div>
                        <div class="form-group col-md-6 col-xl-3 grupo-cadastro">
                            <label for="filtro_subgrupo">Subgrupo</label>
                            <select id="filtro_subgrupo" class="form-control" disabled><option value="">Todos</option></select>
                            <div class="ajuda">Escolha o grupo antes: o código do subgrupo se repete entre grupos.</div>
                        </div>
                        <div class="form-group col-md-6 col-xl-3 grupo-cadastro">
                            <label for="filtro_marca">Marca</label>
                            <select id="filtro_marca" class="form-control"><option value="">Todas</option></select>
                        </div>
                        <div class="form-group col-md-6 col-xl-3 grupo-cadastro">
                            <label for="filtro_grade">Grade</label>
                            <select id="filtro_grade" class="form-control"><option value="">Todas</option></select>
                        </div>
                        <div class="form-group col-md-6 col-xl-3 grupo-cadastro">
                            <label for="filtro_situacao">Situação</label>
                            <select id="filtro_situacao" class="form-control" data-segmentos>
                                <option value="TODOS">Todos</option>
                                <option value="S">Ativos</option>
                                <option value="N">Inativos</option>
                            </select>
                        </div>
                        <div class="form-group col-md-6 col-xl-3 grupo-cadastro">
                            <label for="filtro_indexado">Indexado</label>
                            <select id="filtro_indexado" class="form-control" data-segmentos>
                                <option value="TODOS">Todos</option>
                                <option value="S">Sim</option>
                                <option value="N">Não</option>
                            </select>
                        </div>
                        <div class="form-group col-md-6 col-xl-3">
                            <label for="filtro_setor">Setor (local e estoque)</label>
                            <select id="filtro_setor" class="form-control"></select>
                            <div class="ajuda">O local do produto sai deste setor. Sem setor, o estoque soma os seus setores; o estoque real exige um.</div>
                        </div>
                        <div class="form-group col-md-6 col-xl-3 grupo-cadastro">
                            <label for="filtro_tabela">Tabela de preços</label>
                            <select id="filtro_tabela" class="form-control"></select>
                            <div class="ajuda" id="ajuda_tabela"></div>
                        </div>
                        <div class="form-group col-md-6 col-xl-3 grupo-cadastro">
                            <label for="filtro_ordem">Ordem</label>
                            <select id="filtro_ordem" class="form-control"></select>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <div class="card tn-card-grid">
            <div class="card-body">
                <div class="d-flex flex-wrap align-items-center justify-content-between mb-2" style="gap:.5rem">
                    <div class="small text-muted" id="mala_resumo" aria-live="polite">Use os filtros e clique em Pesquisar, ou acrescente os produtos um a um.</div>
                    <div class="d-flex flex-wrap" style="gap:.5rem">
                        <button type="button" id="btnAdicionarProduto" class="btn btn-sm btn-outline-secondary" title="Acrescenta um produto à lista com a unidade, a tabela, a série/lote e as cópias escolhidas">
                            <i class="fas fa-plus mr-1"></i> Acrescentar produto
                        </button>
                        <button type="button" id="btnPreencherMarcados" class="btn btn-sm btn-outline-secondary" disabled title="Cópias, quantidade e dados adicionais de uma vez nos marcados">
                            <i class="fas fa-fill-drip mr-1"></i> Preencher marcados
                        </button>
                        <button type="button" id="btnRemoverMarcados" class="btn btn-sm btn-outline-danger" disabled title="Tira os marcados da lista">
                            <i class="fas fa-trash-alt mr-1"></i> Remover marcados
                        </button>
                    </div>
                </div>
                <div class="table-responsive">
                    <table id="grid-mala" class="table table-sm table-hover table-striped w-100 text-nowrap">
                        <thead>
                            <tr>
                                <th class="text-center" style="width:2rem"><input type="checkbox" id="mala_marcar_todos" aria-label="Marcar ou desmarcar todos" checked></th>
                                <th>Código</th>
                                <th>Descrição</th>
                                <th>Código de barras</th>
                                <th>Referência</th>
                                <th>Un.</th>
                                <th title="Etiquetas desta linha">Cópias</th>
                                <th title="Sai na variável Quantidade da etiqueta">Quantidade</th>
                                <th>Dados adicionais</th>
                                <th class="text-right">Preço</th>
                                <th class="text-right">Promoção</th>
                                <th class="text-right" title="A promoção dentro da validade; senão, o preço">Vigente</th>
                                <th>Tabela</th>
                                <th>Local</th>
                                <th>Série/lote</th>
                                <th class="text-right">Estoque</th>
                                <th>Grade</th>
                                <th>Documento</th>
                                <th>Complemento</th>
                            </tr>
                        </thead>
                        <tbody></tbody>
                    </table>
                </div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
