<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Campo de data com rótulo; $nome vira o id/name
$data = fn(string $nome, string $rotulo) => '<div class="form-group"><label for="' . $nome . '">' . $rotulo . '</label><input type="date" class="form-control" id="' . $nome . '" name="' . $nome . '"></div>';
$lista = fn(string $nome, string $rotulo, string $vazio = 'Todos') => '<div class="form-group"><label for="' . $nome . '">' . $rotulo . '</label><select class="form-control rel-lista" id="' . $nome . '" name="' . $nome . '" data-vazio="' . $vazio . '"><option value="">' . $vazio . '</option></select></div>';
?>
<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>Relatório de clientes</h1>
                <small class="text-muted">Os mesmos filtros e tipos do botão Imprimir do SAX desktop.</small>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-relatorio-de-clientes', 'o relatório de clientes') ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-relatorio" novalidate onsubmit="return false" data-limite="<?= (int) $limite_imediato ?>">

            <div class="alert alert-light border d-none" id="rel_listagem">
                <div class="d-flex flex-wrap align-items-center" style="gap: .5rem">
                    <i class="fas fa-filter text-primary"></i>
                    <div class="flex-grow-1"><strong>Filtros trazidos da listagem:</strong> <span id="rel_listagem_texto"></span></div>
                    <button type="button" class="btn btn-sm btn-outline-secondary" id="rel_listagem_remover"><i class="fas fa-times mr-1"></i>Remover</button>
                </div>
            </div>

            <!-- Tipo de relatório -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Tipo de relatório</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6 col-xl-3">
                            <div class="form-group">
                                <label for="tipo_relatorio">Tipo</label>
                                <select class="form-control" id="tipo_relatorio" name="tipo_relatorio">
                                    <option value="simples">Listagem simples</option>
                                    <option value="detalhada">Listagem detalhada</option>
                                    <option value="ficha">Ficha de cadastro</option>
                                    <option value="contatos">Contatos</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-6 col-md-6 col-xl-3">
                            <div class="form-group">
                                <label for="agrupar">Agrupar por</label>
                                <select class="form-control" id="agrupar" name="agrupar">
                                    <option value="">Nenhum</option>
                                    <option value="cidade">Cidade</option>
                                    <option value="vendedor">Vendedor</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-6 col-md-6 col-xl-3">
                            <div class="form-group">
                                <label for="ordem">Ordem</label>
                                <select class="form-control" id="ordem" name="ordem">
                                    <option value="nome">Alfabética</option>
                                    <option value="codigo">Código</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-xl-3">
                            <div class="form-group">
                                <label for="nome_por">Nome em destaque</label>
                                <select class="form-control" id="nome_por" name="nome_por">
                                    <option value="razao">Razão social / nome</option>
                                    <option value="fantasia">Nome fantasia / apelido</option>
                                </select>
                                <small class="ajuda">Também vale para a ordem alfabética e o intervalo de nomes.</small>
                            </div>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-12">
                            <div class="custom-control custom-checkbox mb-2" id="opcao_contatos">
                                <input type="checkbox" class="custom-control-input" id="incluir_contatos" name="incluir_contatos">
                                <label class="custom-control-label" for="incluir_contatos">Imprimir os contatos de cada cliente</label>
                            </div>
                            <div class="custom-control custom-checkbox mb-2" id="opcao_credito">
                                <input type="checkbox" class="custom-control-input" id="incluir_credito" name="incluir_credito">
                                <label class="custom-control-label" for="incluir_credito">Exibir as consultas de crédito</label>
                            </div>
                        </div>
                        <div class="col-12" id="opcao_produtos">
                            <div class="custom-control custom-checkbox mb-2">
                                <input type="checkbox" class="custom-control-input" id="incluir_produtos" name="incluir_produtos" <?= $pode_produtos ? '' : 'data-sem-permissao="' . esc(aviso_permissao('001.11'), 'attr') . '"' ?>>
                                <label class="custom-control-label" for="incluir_produtos">Exibir os produtos comprados pelo cliente no período</label>
                            </div>
                            <div class="row d-none" id="produtos_periodo">
                                <div class="col-6 col-md-4"><?= $data('produtos_de', 'Compras de') ?></div>
                                <div class="col-6 col-md-4"><?= $data('produtos_ate', 'até') ?></div>
                                <div class="col-12 col-md-4"><?= $lista('tabela_preco', 'Preço da tabela', 'Nenhuma') ?></div>
                            </div>
                        </div>
                    </div>
                    <p class="ajuda mb-3" id="dica_tipo"></p>
                </div>
            </div>

            <!-- Filtros -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Filtros</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-6 col-md-3 col-xl-2">
                            <div class="form-group">
                                <label for="uf">UF</label>
                                <select class="form-control" id="uf" name="uf"><option value="">Todas</option></select>
                            </div>
                        </div>
                        <div class="col-6 col-md-5 col-xl-4"><?= $lista('cidade', 'Cidade', 'Todas') ?></div>
                        <div class="col-4 col-md-4 col-xl-2">
                            <div class="form-group">
                                <label for="pessoa">Pessoa</label>
                                <select class="form-control" id="pessoa" name="pessoa">
                                    <option value="">Todas</option><option value="F">Física</option><option value="J">Jurídica</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-4 col-md-6 col-xl-2">
                            <div class="form-group">
                                <label for="ativo">Ativo</label>
                                <select class="form-control" id="ativo" name="ativo">
                                    <option value="">Todos</option><option value="S">Sim</option><option value="N">Não</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-4 col-md-6 col-xl-2">
                            <div class="form-group">
                                <label for="bloqueado">Bloqueado</label>
                                <select class="form-control" id="bloqueado" name="bloqueado">
                                    <option value="">Todos</option><option value="N">Não</option><option value="S">Sim</option>
                                </select>
                            </div>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-6 col-md-3 col-xl-2">
                            <div class="form-group"><label for="codigo_de">Código de</label><input type="number" min="1" class="form-control" id="codigo_de" name="codigo_de"></div>
                        </div>
                        <div class="col-6 col-md-3 col-xl-2">
                            <div class="form-group"><label for="codigo_ate">até</label><input type="number" min="1" class="form-control" id="codigo_ate" name="codigo_ate"></div>
                        </div>
                        <div class="col-6 col-md-3 col-xl-4">
                            <div class="form-group"><label for="nome_de">Nome de</label><input type="text" class="form-control" id="nome_de" name="nome_de" maxlength="100" placeholder="Ex.: A"></div>
                        </div>
                        <div class="col-6 col-md-3 col-xl-4">
                            <div class="form-group"><label for="nome_ate">até</label><input type="text" class="form-control" id="nome_ate" name="nome_ate" maxlength="100" placeholder="Ex.: M"></div>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-12 col-md-6 col-xl-4"><?= $lista('vendedor', 'Vendedor') ?></div>
                        <div class="col-12 col-md-6 col-xl-4"><?= $lista('rede_grupo', 'Rede/grupo') ?></div>
                        <div class="col-12 col-md-6 col-xl-4"><?= $lista('subregiao', 'Sub-região', 'Todas') ?></div>
                        <div class="col-12 col-md-6 col-xl-4"><?= $lista('atividade', 'Atividade/profissão', 'Todas') ?></div>
                        <div class="col-12 col-md-6 col-xl-4"><?= $lista('forma_pagamento', 'Forma de pagamento', 'Todas') ?></div>
                        <div class="col-6 col-md-3 col-xl-2"><?= $data('cadastro_de', 'Cadastro de') ?></div>
                        <div class="col-6 col-md-3 col-xl-2"><?= $data('cadastro_ate', 'até') ?></div>
                    </div>
                </div>
            </div>

            <!-- Compras -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Compras</h2></div>
                <div class="card-body pb-1">
                    <div class="row align-items-end">
                        <div class="col-12 col-md-7">
                            <div class="form-group">
                                <label for="compra">Somente clientes que</label>
                                <select class="form-control" id="compra" name="compra">
                                    <option value="">Todos (sem filtro de compra)</option>
                                    <option value="apos">Compraram a partir de</option>
                                    <option value="nao_apos">Não compraram a partir de</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-12 col-md-5"><?= $data('compra_data', 'Data') ?></div>
                    </div>
                    <div class="custom-control custom-checkbox mb-2">
                        <input type="checkbox" class="custom-control-input" id="nunca_comprou" name="nunca_comprou">
                        <label class="custom-control-label" for="nunca_comprou">Exibir apenas clientes que nunca compraram</label>
                    </div>
                    <p class="ajuda mb-3">Contam as notas de venda não canceladas.</p>
                </div>
            </div>

            <!-- Gestão de vendas / CRM (recolhido) -->
            <div class="secoes-recolhiveis">
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_gestao" role="button" aria-expanded="false" aria-controls="secao_gestao">
                            <span>Gestão de vendas / CRM <small class="d-none d-md-inline">· mídia, campanha, evento, contatos, catálogos, frota, falecimento</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_gestao" class="collapse">
                        <div class="card-body pb-1">
                            <div class="custom-control custom-checkbox mb-3">
                                <input type="checkbox" class="custom-control-input" id="cliente_contato" name="cliente_contato">
                                <label class="custom-control-label" for="cliente_contato">Exibir somente clientes do tipo contato</label>
                            </div>
                            <div class="row">
                                <div class="col-12 col-md-4"><?= $lista('midia', 'Mídia (CRM)', 'Todas') ?></div>
                                <div class="col-12 col-md-4"><?= $lista('campanha', 'Campanha (CRM)', 'Todas') ?></div>
                                <div class="col-12 col-md-4"><?= $lista('evento', 'Evento (CRM)') ?></div>
                                <div class="col-6 col-md-3"><?= $data('contato_de', 'Último contato de') ?></div>
                                <div class="col-6 col-md-3"><?= $data('contato_ate', 'até') ?></div>
                                <div class="col-6 col-md-3"><?= $data('catalogo_de', 'Envio de catálogo de') ?></div>
                                <div class="col-6 col-md-3"><?= $data('catalogo_ate', 'até') ?></div>
                                <div class="col-12 col-md-6"><?= $lista('frota', 'Frota', 'Todas') ?></div>
                                <div class="col-6 col-md-3"><?= $data('falecimento_de', 'Falecimento de') ?></div>
                                <div class="col-6 col-md-3"><?= $data('falecimento_ate', 'até') ?></div>
                            </div>
                            <p class="ajuda mb-3">"Último contato" considera os contatos registrados no histórico do cliente (telefone, WhatsApp, Skype, e-mail ou outro).</p>
                        </div>
                    </div>
                </div>
            </div>

            <div class="tela-resumo mb-2" id="rel_resumo" aria-live="polite"></div>

            <div class="barra-acoes">
                <a href="<?= base_url('general/clients') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                <button type="button" class="btn btn-outline-secondary" id="btn_limpar"><i class="fas fa-eraser mr-1"></i> Limpar</button>
                <div class="btn-group dropup">
                    <button type="button" class="btn btn-primary btn-gerar" data-formato="pdf"><i class="fas fa-file-pdf mr-1"></i> Gerar PDF</button>
                    <button type="button" class="btn btn-primary dropdown-toggle dropdown-toggle-split" data-toggle="dropdown" aria-expanded="false" aria-label="Outros formatos"></button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <a class="dropdown-item btn-gerar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-gerar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                    </div>
                </div>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
