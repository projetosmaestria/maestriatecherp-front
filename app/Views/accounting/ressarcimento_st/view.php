<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Ressarcimento de ST <span id="titulo_mes"></span></h1>
                <p id="subtitulo_apuracao">&nbsp;</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-ressarcimento-de-st', 'o ressarcimento de ST') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Itens com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx" <?= bloqueio_permissao('1066.04') ?>><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv" <?= bloqueio_permissao('1066.04') ?>><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf" <?= bloqueio_permissao('1066.04') ?>><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <button type="button" class="btn btn-outline-secondary" id="btnApurarDeNovo" disabled <?= bloqueio_permissao('1066.02') ?>>
                    <i class="fas fa-sync-alt mr-1"></i> Apurar de novo
                </button>
            </div>
        </div>
    </div>
</div>

<?php $avisos = [bloqueio_permissao('1066.02', 'data-aviso-apurar'), bloqueio_permissao('1066.03', 'data-aviso-fechar'), bloqueio_permissao('1066.04', 'data-aviso-exportar')]; ?>
<div class="content tela" <?= implode(' ', array_filter($avisos)) ?>>
    <div class="container-fluid">
        <input type="hidden" id="id" value="<?= esc($id) ?>">
        <div id="avisos_apuracao" role="status"></div>

        <div class="card">
            <div class="card-header"><h2 class="card-title">Resumo <span id="selo_situacao"></span></h2></div>
            <div class="card-body"><div class="row" id="resumo_apuracao"></div></div>
        </div>

        <div class="card d-none" id="card_compras">
            <div class="card-header"><h2 class="card-title">Compras sem o valor do ST <small class="text-muted" id="resumo_compras"></small></h2></div>
            <div class="card-body">
                <p class="ajuda mt-0" id="ajuda_compras">A nota de compra não traz o ST destacado e o XML não foi encontrado. Informe a base e a alíquota que estão na nota do fornecedor e apure de novo.</p>
                <div id="lista_compras"></div>
            </div>
        </div>

        <?php // Só empresas do Paraná: o JS mostra o card (utils/arquivo.js) ?>
        <div class="card d-none" id="card_arquivo">
            <div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                <h2 class="card-title mb-0">Arquivo ADRC-ST</h2><div id="arquivo_acoes" class="ml-auto"></div>
            </div>
            <div class="card-body">
                <p class="ajuda mt-0">Gere o arquivo, envie no portal da Receita Estadual do Paraná e informe aqui o protocolo. Só depois feche o mês.</p>
                <div id="lista_arquivos"></div>
            </div>
        </div>

        <div class="card">
            <div class="card-header"><h2 class="card-title">Itens de saída e compras usadas</h2></div>
            <div class="card-body">
                <form class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="item_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="item_texto" class="form-control" autocomplete="off" placeholder="Nota de saída ou produto">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="item_situacao">Itens</label>
                        <select id="item_situacao" class="form-control" data-segmentos>
                            <option value="">Todos</option>
                            <option value="CALCULADO">Calculados</option>
                            <option value="PENDENTE" data-rotulo="Pendentes">Com pendência</option>
                            <option value="SEM_ICMS_DESTACADO" data-rotulo="Sem ICMS">Venda sem ICMS destacado</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="item_motivo">Motivo</label>
                        <select id="item_motivo" class="form-control">
                            <option value="">Todos</option>
                            <option value="SAIDA_OUTRA_UF">Venda para outra UF</option>
                            <option value="EXPORTACAO">Exportação</option>
                            <option value="SAIDA_INTERNA_NOVA_ST">Saída interna com nova ST</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_itens" aria-live="polite"></div>
                </form>
                <div id="lista_itens"></div>
                <div class="text-center mt-2"><button type="button" class="btn btn-light border d-none" id="btnMaisItens">Carregar mais</button></div>
            </div>
        </div>

        <div class="secoes-recolhiveis">
            <div class="card">
                <div class="card-header">
                    <a data-toggle="collapse" href="#secao_compras_usadas" role="button" aria-expanded="false" aria-controls="secao_compras_usadas">
                        <span>Compras usadas no cálculo <small class="d-none d-md-inline">· base, alíquota e origem do valor de cada uma</small></span>
                        <i class="fas fa-angle-down"></i>
                    </a>
                </div>
                <div id="secao_compras_usadas" class="collapse">
                    <div class="card-body">
                        <div id="lista_compras_usadas" class="text-muted">Carregando...</div>
                        <div class="text-center mt-2"><button type="button" class="btn btn-light border d-none" id="btnMaisCompras">Carregar mais</button></div>
                    </div>
                </div>
            </div>
            <?= $this->include('includes/historico_alteracoes') ?>
        </div>

        <div class="barra-acoes">
            <a href="<?= base_url('accounting/ressarcimento_st') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
            <button type="button" id="btnFechar" class="btn btn-primary" disabled <?= bloqueio_permissao('1066.03') ?>><i class="fas fa-lock mr-1"></i> Fechar o mês</button>
        </div>
    </div>
</div>
<?= $this->endSection() ?>
