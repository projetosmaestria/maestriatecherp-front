<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Mala direta de clientes</h1>
                <p>Etiquetas de endereçamento para clientes ou para os sócios dos clientes, com os filtros do cadastro, das atividades, das regiões e das compras.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-mala-direta-de-clientes', 'a mala direta de clientes') ?>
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

<style>
    /* select2 múltiplo iniciado com o painel fechado: o campo de busca ficava sem largura e o texto de ajuda sumia */
    #painel_mais_filtros .select2-search--inline, #painel_mais_filtros .select2-search--inline .select2-search__field { width: 100% !important; }
</style>

<div class="content tela">
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-mala" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Nome, apelido ou CPF/CNPJ">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo">Listar</label>
                        <select id="filtro_tipo" class="form-control" data-segmentos>
                            <option value="CLIENTES">Clientes</option>
                            <option value="SOCIOS" data-rotulo="Sócios">Sócios dos clientes</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_endereco">Endereço</label>
                        <select id="filtro_endereco" class="form-control" data-segmentos>
                            <option value="PRINCIPAL">Principal</option>
                            <option value="COBRANCA">Cobrança</option>
                            <option value="ENTREGA">Entrega</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_ativo">Ativos</label>
                        <select id="filtro_ativo" class="form-control" data-segmentos>
                            <option value="TODOS">Todos</option>
                            <option value="S">Sim</option>
                            <option value="N">Não</option>
                        </select>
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
                        <div class="form-group col-md-6 col-xl-4">
                            <label for="filtro_cliente_texto">Cliente</label>
                            <div class="input-group">
                                <input type="text" id="filtro_cliente_texto" class="form-control" readonly placeholder="Todos os clientes">
                                <input type="hidden" id="filtro_cliente">
                                <div class="input-group-append">
                                    <button type="button" class="btn btn-outline-secondary" id="btnBuscarCliente" title="Escolher o cliente"><i class="fas fa-search"></i></button>
                                    <button type="button" class="btn btn-outline-secondary d-none" id="btnLimparCliente" title="Todos os clientes"><i class="fas fa-times"></i></button>
                                </div>
                            </div>
                        </div>
                        <div class="form-group col-6 col-md-3 col-xl-2">
                            <label for="filtro_codigo_de">Código de</label>
                            <input type="number" id="filtro_codigo_de" class="form-control" min="1" step="1">
                        </div>
                        <div class="form-group col-6 col-md-3 col-xl-2">
                            <label for="filtro_codigo_ate">Código até</label>
                            <input type="number" id="filtro_codigo_ate" class="form-control" min="1" step="1">
                        </div>
                        <div class="form-group col-md-6 col-xl-4">
                            <label for="filtro_vendedor_texto">Vendedor</label>
                            <div class="input-group">
                                <input type="text" id="filtro_vendedor_texto" class="form-control" readonly placeholder="Todos os vendedores">
                                <input type="hidden" id="filtro_vendedor">
                                <div class="input-group-append">
                                    <button type="button" class="btn btn-outline-secondary" id="btnBuscarVendedor" title="Escolher o vendedor"><i class="fas fa-search"></i></button>
                                    <button type="button" class="btn btn-outline-secondary d-none" id="btnLimparVendedor" title="Todos os vendedores"><i class="fas fa-times"></i></button>
                                </div>
                            </div>
                        </div>
                        <div class="form-group col-md-6 col-xl-3">
                            <label for="filtro_rede_grupo">Rede/grupo</label>
                            <select id="filtro_rede_grupo" class="form-control"><option value="">Todas</option></select>
                        </div>
                        <div class="form-group col-md-6 col-xl-3">
                            <label for="filtro_forma_pagamento">Forma de pagamento</label>
                            <select id="filtro_forma_pagamento" class="form-control"><option value="">Todas</option></select>
                        </div>
                        <div class="form-group col-8 col-md-4 col-xl-4">
                            <label for="filtro_cidade">Cidade</label>
                            <select id="filtro_cidade" class="form-control"><option value="">Todas</option></select>
                        </div>
                        <div class="form-group col-4 col-md-2 col-xl-2">
                            <label for="filtro_estado">Estado</label>
                            <select id="filtro_estado" class="form-control"><option value="">Todos</option></select>
                        </div>
                        <div class="form-group col-md-6">
                            <label for="filtro_atividades">Atividades</label>
                            <select id="filtro_atividades" class="form-control" multiple data-placeholder="Todas as atividades"></select>
                            <div class="ajuda">Qualquer atividade do cliente. "Sem atividade" traz quem não tem nenhuma.</div>
                        </div>
                        <div class="form-group col-md-6">
                            <label for="filtro_regioes">Regiões e sub-regiões</label>
                            <select id="filtro_regioes" class="form-control" multiple data-placeholder="Todas as regiões"></select>
                            <div class="ajuda">A região traz todas as sub-regiões dela. "Sem sub-região" traz quem não tem nenhuma.</div>
                        </div>
                        <div class="form-group col-md-6 col-xl-3">
                            <label for="filtro_pessoa">Pessoa</label>
                            <select id="filtro_pessoa" class="form-control" data-segmentos>
                                <option value="TODAS">Todas</option>
                                <option value="FISICA">Física</option>
                                <option value="JURIDICA">Jurídica</option>
                            </select>
                        </div>
                        <div class="form-group col-6 col-md-3 col-xl-2">
                            <label for="filtro_aniversario_de">Aniversário de</label>
                            <input type="text" id="filtro_aniversario_de" class="form-control" placeholder="dd/mm" maxlength="5" inputmode="numeric" autocomplete="off">
                        </div>
                        <div class="form-group col-6 col-md-3 col-xl-2">
                            <label for="filtro_aniversario_ate">Aniversário até</label>
                            <input type="text" id="filtro_aniversario_ate" class="form-control" placeholder="dd/mm" maxlength="5" inputmode="numeric" autocomplete="off">
                        </div>
                        <div class="form-group col-md-6 col-xl-3">
                            <label for="filtro_compra">Compras</label>
                            <select id="filtro_compra" class="form-control">
                                <option value="TODOS">Todos</option>
                                <option value="COMPROU_APOS">Comprou a partir da data</option>
                                <option value="NAO_COMPROU_APOS">Não comprou depois da data</option>
                            </select>
                        </div>
                        <div class="form-group col-md-6 col-xl-2">
                            <label for="filtro_compra_data">Data das compras</label>
                            <input type="date" id="filtro_compra_data" class="form-control" disabled>
                        </div>
                        <div class="form-group col-md-6 col-xl-3">
                            <label for="filtro_ordem">Ordem</label>
                            <select id="filtro_ordem" class="form-control">
                                <option value="NOME">Nome</option>
                                <option value="CODIGO">Código</option>
                                <option value="CIDADE">Estado, cidade e nome</option>
                            </select>
                        </div>
                        <div class="form-group col-md-6 col-xl-9 d-flex align-items-end flex-wrap" style="gap:1.5rem">
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input" id="filtro_so_contatos">
                                <label class="custom-control-label" for="filtro_so_contatos">Só os cadastrados como contato</label>
                            </div>
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input" id="filtro_nunca_faturou">
                                <label class="custom-control-label" for="filtro_nunca_faturou">Nunca faturou (sem nenhuma nota)</label>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <div class="card tn-card-grid">
            <div class="card-body">
                <div class="d-flex flex-wrap align-items-center justify-content-between mb-2" style="gap:.5rem">
                    <div class="small text-muted" id="mala_resumo" aria-live="polite">Use os filtros e clique em Pesquisar.</div>
                    <div class="d-flex flex-wrap" style="gap:.5rem">
                        <button type="button" id="btnAdicionarCliente" class="btn btn-sm btn-outline-secondary" title="Acrescenta um cliente (ou os sócios dele) à lista, sem os filtros">
                            <i class="fas fa-user-plus mr-1"></i> Acrescentar cliente
                        </button>
                        <button type="button" id="btnPreencherMarcados" class="btn btn-sm btn-outline-secondary" disabled title="Cópias, quantidade e dados adicionais de uma vez nos marcados">
                            <i class="fas fa-fill-drip mr-1"></i> Preencher marcados
                        </button>
                    </div>
                </div>
                <div class="table-responsive">
                    <table id="grid-mala" class="table table-sm table-hover table-striped w-100 text-nowrap">
                        <thead>
                            <tr>
                                <th class="text-center" style="width:2rem"><input type="checkbox" id="mala_marcar_todos" aria-label="Marcar ou desmarcar todos" checked></th>
                                <th>Código</th>
                                <th>Nome</th>
                                <th>Apelido</th>
                                <th class="col-socio">Sócio</th>
                                <th title="Etiquetas deste cliente">Cópias</th>
                                <th title="Sai na variável Quantidade da etiqueta">Quantidade</th>
                                <th>Dados adicionais 1</th>
                                <th>Dados adicionais 2</th>
                                <th>Dados adicionais 3</th>
                                <th>Contato</th>
                                <th>CPF/CNPJ</th>
                                <th>RG/IE</th>
                                <th>Endereço</th>
                                <th>Complemento</th>
                                <th>Bairro</th>
                                <th>CEP</th>
                                <th>Cidade - UF</th>
                                <th>País</th>
                                <th>Telefone</th>
                                <th>Vendedor</th>
                                <th>Nascimento</th>
                                <th class="col-socio">CPF do sócio</th>
                                <th class="col-socio">Nascimento do sócio</th>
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
