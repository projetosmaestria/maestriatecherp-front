<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Ações da linha, da prévia e do menu "Mais ações": sem a permissão o item aparece e o clique mostra o aviso
$avisosAcoes = ['novo' => '085.02', 'copiar' => '085.02', 'exportar' => '085.01', 'alterar' => '085.03', 'situacao' => '085.03', 'padrao' => '085.03', 'excluir' => '085.04'];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigos) => bloqueio_permissao($codigos, 'data-aviso-' . $acao), array_keys($avisosAcoes), $avisosAcoes)));
?>
<!-- Fontes com as medidas das fontes do PDF (Helvetica, Times, Courier) para a miniatura da etiqueta -->
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Arimo:ital,wght@0,400;0,700;1,400;1,700&family=Cousine:ital,wght@0,400;0,700;1,400;1,700&family=Tinos:ital,wght@0,400;0,700;1,400;1,700&display=swap">

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Configurações de etiquetas</h1>
                <p>Modelos de etiqueta de pedidos, faturamentos e caixas da separação</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-configuracoes-de-etiquetas', 'as configurações de etiquetas') ?>
                <div class="btn-group tn-exportar">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a <?= bloqueio_permissao('085.05') ?> class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a <?= bloqueio_permissao('085.05') ?> class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a <?= bloqueio_permissao('085.05') ?> class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                        <div class="dropdown-divider"></div>
                        <h6 class="dropdown-header">Configuração para outra base</h6>
                        <a <?= bloqueio_permissao('085.01') ?> class="dropdown-item" href="#" id="btnExportarConfiguracao" title="Arquivo .json com o layout e a mídia dos modelos, para importar em outra base"><i class="fas fa-file-code text-primary mr-2"></i><span>Configuração dos modelos filtrados (.json)</span></a>
                    </div>
                </div>
                <button type="button" class="btn btn-outline-danger tn-remover" <?= $permissoes['pode_excluir'] ? 'id="btnAbrirRemover" disabled' : bloqueio_permissao('085.04') ?>>
                    <i class="fas fa-trash-alt mr-1"></i> Remover selecionados
                </button>
                <button type="button" class="btn btn-outline-secondary" id="btnImportarConfiguracao" <?= bloqueio_permissao('085.02') ?> title="Criar modelos a partir de um arquivo exportado de outra base">
                    <i class="fas fa-file-import mr-1"></i> Importar configuração
                </button>
                <a <?= bloqueio_permissao('085.02') ?> href="<?= base_url('param/label_models/create') ?>" class="btn btn-primary tn-novo">
                    <i class="fas fa-plus mr-1"></i> Novo modelo
                </a>
            </div>
        </header>
    </div>
</div>

<div class="content tela" <?= $atributosAvisos ?>>
    <div class="container-fluid">
        <section class="card tn-card-filtros" aria-label="Filtros">
            <div class="card-body pb-2">
                <form id="filtros-modelos" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Nome ou descrição do modelo">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_origem">Etiquetas de</label>
                        <select id="filtro_origem" class="form-control">
                            <option value="">Todas</option>
                            <option value="PEDIDO">Pedidos</option>
                            <option value="FATURAMENTO">Faturamentos</option>
                            <option value="CAIXA">Caixas da separação</option>
                            <option value="ENDERECO">Endereços do estoque</option>
                            <option value="CLIENTE">Clientes (mala direta)</option>
                            <option value="PRODUTO">Produtos (mala direta)</option>
                            <option value="GRADE">Grades (mala direta)</option>
                            <option value="SERIE_LOTE">Séries/lotes (mala direta)</option>
                            <option value="VEICULO">Veículos (mala direta)</option>
                            <option value="ORDEM_SERVICO">Ordens de serviço</option>
                            <option value="RECEBIMENTO">Recebimentos (títulos)</option>
                            <option value="ENTRADA">Entradas da operação (produção)</option>
                            <option value="APONTAMENTO">Apontamentos da operação (produção)</option>
                            <option value="ORDEM_PRODUCAO">Ordens / lotes de produção</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_unidade">Quantidade</label>
                        <select id="filtro_unidade" class="form-control">
                            <option value="">Todas</option>
                            <option value="DOCUMENTO">Uma por documento</option>
                            <option value="VOLUME">Uma por volume</option>
                            <option value="ITEM">Uma por item</option>
                            <option value="QUANTIDADE">Uma por unidade do item</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_ativo">Situação</label>
                        <select id="filtro_ativo" class="form-control" data-segmentos>
                            <option value="S">Ativos</option>
                            <option value="N">Inativos</option>
                            <option value="">Todos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_sistema">Tipo</label>
                        <select id="filtro_sistema" class="form-control" data-segmentos>
                            <option value="">Todos</option>
                            <option value="S" data-rotulo="Do sistema">Prontos do sistema</option>
                            <option value="N" data-rotulo="Da empresa">Criados pela empresa</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do modelo, inclusive os que não aparecem na grid">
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
        </section>
        <section class="card tn-card-grid" aria-label="Modelos de etiqueta">
            <div class="card-body">
                <div id="datatable-list-label_models"></div>
            </div>
        </section>
    </div>
</div>

<?= $this->endSection() ?>
