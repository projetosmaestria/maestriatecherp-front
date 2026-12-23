<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Estoque do bloco K <span id="titulo_mes"></span></h1>
                <p id="subtitulo_apuracao">&nbsp;</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-estoque-do-bloco-k', 'o estoque do bloco K') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Saldos com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx" <?= bloqueio_permissao('1067.04') ?>><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv" <?= bloqueio_permissao('1067.04') ?>><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf" <?= bloqueio_permissao('1067.04') ?>><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                        <h6 class="dropdown-header exportar-producao d-none">Produção do mês</h6>
                        <a class="dropdown-item btn-exportar exportar-producao d-none" href="#" data-dados="producao" data-formato="xlsx" <?= bloqueio_permissao('1067.04') ?>><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar exportar-producao d-none" href="#" data-dados="producao" data-formato="csv" <?= bloqueio_permissao('1067.04') ?>><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar exportar-producao d-none" href="#" data-dados="producao" data-formato="pdf" <?= bloqueio_permissao('1067.04') ?>><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <button type="button" class="btn btn-outline-secondary" id="btnApurarDeNovo" disabled <?= bloqueio_permissao('1067.02') ?>>
                    <i class="fas fa-sync-alt mr-1"></i> Apurar de novo
                </button>
            </div>
        </div>
    </div>
</div>

<?php $avisos = [bloqueio_permissao('1067.02', 'data-aviso-apurar'), bloqueio_permissao('1067.03', 'data-aviso-fechar'), bloqueio_permissao('1067.04', 'data-aviso-exportar')]; ?>
<div class="content tela" <?= implode(' ', array_filter($avisos)) ?>>
    <div class="container-fluid">
        <input type="hidden" id="id" value="<?= esc($id) ?>">
        <div id="avisos_apuracao" role="status"></div>

        <div class="card">
            <div class="card-header"><h2 class="card-title">Resumo <span id="selo_situacao"></span></h2></div>
            <div class="card-body"><div class="row" id="resumo_apuracao"></div></div>
        </div>

        <div class="card d-none" id="card_correcoes">
            <div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                <h2 class="card-title mb-0">Correções de meses já transmitidos <small class="text-muted" id="resumo_correcoes"></small></h2>
                <div class="ml-auto">
                    <button type="button" class="btn btn-sm btn-outline-secondary btn-todas" data-incluir="S" <?= bloqueio_permissao('1067.02') ?>>Levar todas</button>
                    <button type="button" class="btn btn-sm btn-light border btn-todas" data-incluir="N" <?= bloqueio_permissao('1067.02') ?>>Tirar todas</button>
                </div>
            </div>
            <div class="card-body">
                <p class="ajuda mt-0">O estoque destes dias mudou depois do envio, por movimento lançado com data antiga ou cancelado. Marque as diferenças que devem ir neste arquivo.</p>
                <div id="lista_correcoes"></div>
                <div class="text-center mt-2"><button type="button" class="btn btn-light border d-none" id="btnMaisCorrecoes">Carregar mais</button></div>
            </div>
        </div>

        <div class="card">
            <div class="card-header"><h2 class="card-title">Saldos do fim do mês</h2></div>
            <div class="card-body">
                <form class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="saldo_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="saldo_texto" class="form-control" autocomplete="off" placeholder="Código ou descrição do produto">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="saldo_situacao">Saldos</label>
                        <select id="saldo_situacao" class="form-control" data-segmentos>
                            <option value="">Todos</option>
                            <option value="ARQUIVO">No arquivo</option>
                            <option value="NEGATIVO">Negativos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="saldo_estoque">Onde está</label>
                        <select id="saldo_estoque" class="form-control">
                            <option value="">Todos</option>
                            <?php foreach ($tipos_estoque as $valor => $nome): ?>
                                <option value="<?= $valor ?>"><?= esc($nome) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="saldo_item">Tipo do item</label>
                        <select id="saldo_item" class="form-control">
                            <option value="">Todos</option>
                            <?php foreach ($tipos_item as $valor => $nome): ?>
                                <option value="<?= $valor ?>"><?= $valor ?> <?= esc($nome) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_saldos" aria-live="polite"></div>
                </form>
                <div id="lista_saldos"></div>
                <div class="text-center mt-2"><button type="button" class="btn btn-light border d-none" id="btnMaisSaldos">Carregar mais</button></div>
            </div>
        </div>

        <div class="card d-none" id="card_producao">
            <div class="card-header"><h2 class="card-title">Produção do mês</h2></div>
            <div class="card-body">
                <p class="ajuda mt-0">Ordens de produção e lotes de montagem com movimento no mês. A quantidade é a que entrou no estoque.</p>
                <form class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="producao_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="producao_texto" class="form-control" autocomplete="off" placeholder="Número da ordem, código ou descrição do produto">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="producao_situacao">Ordens</label>
                        <select id="producao_situacao" class="form-control" data-segmentos>
                            <option value="">Todas</option>
                            <option value="ARQUIVO">No arquivo</option>
                            <option value="FORA">De fora</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_producao" aria-live="polite"></div>
                </form>
                <div id="lista_producao"></div>
                <div class="text-center mt-2"><button type="button" class="btn btn-light border d-none" id="btnMaisProducao">Carregar mais</button></div>
            </div>
        </div>

        <div class="card d-none" id="card_reclassificacoes">
            <div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                <h2 class="card-title mb-0">Reclassificações</h2>
                <div class="ml-auto"><button type="button" class="btn btn-sm btn-outline-secondary" id="btnReclassificar" <?= bloqueio_permissao('1067.02') ?>><i class="fas fa-plus mr-1"></i> Incluir reclassificação</button></div>
            </div>
            <div class="card-body">
                <p class="ajuda mt-0">Quando parte do estoque de um código passou para outro no mês, como um produto com defeito vendido com outro código. Informe aqui para ir no arquivo.</p>
                <div id="lista_reclassificacoes"></div>
            </div>
        </div>

        <div class="secoes-recolhiveis">
            <?= $this->include('includes/historico_alteracoes') ?>
        </div>

        <div class="barra-acoes">
            <a href="<?= base_url('accounting/estoque_sped') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
            <button type="button" id="btnFechar" class="btn btn-primary" disabled <?= bloqueio_permissao('1067.03') ?>><i class="fas fa-lock mr-1"></i> Fechar o mês</button>
        </div>
    </div>
</div>
<?= $this->endSection() ?>
