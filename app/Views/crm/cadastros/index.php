<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Listagem de CRM e BI > Mídias, Campanhas, Eventos, Estratégias ou Status de oportunidades (App\Controllers\Crm\CadastroCrm)
$a = $textos['artigo'];
$p = $permissao;
?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1><?= esc($textos['titulo']) ?></h1>
                <p><?= esc($textos['subtitulo']) ?></p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda($ajuda, $ajuda_assunto) ?>
                <div class="btn-group tn-exportar">
                    <button <?= bloqueio_permissao($p . '.' . $funcao_exportar) ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao($p . '.02') ?> href="<?= base_url($rota . '/create') ?>" class="btn btn-primary tn-novo">
                    <i class="fas fa-plus mr-1"></i> <?= esc($textos['novo']) ?>
                </a>
            </div>
        </header>
    </div>
</div>

<div class="content tela" data-tipo="<?= esc($tipo) ?>" data-rota="<?= esc($rota) ?>" data-pode-excluir="<?= $pode_excluir ? 1 : 0 ?>"
    <?= bloqueio_permissao($p . '.03', 'data-aviso-alterar') ?>
    <?= bloqueio_permissao('195.01', 'data-aviso-eventos') ?>
    <?= bloqueio_permissao('001.01', 'data-aviso-clientes') ?>>
    <div class="container-fluid">
        <section class="card tn-card-filtros" aria-label="Filtros">
            <div class="card-body">
                <form id="filtros-cadastro" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off"
                                placeholder="<?= $tipo === 'evento' ? 'Descrição, descrição reduzida ou código' : ($tipo === 'status_oportunidade' ? 'Nome ou código' : 'Descrição ou código') ?>">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <!-- data-segmentos: vira seletor segmentado (dist/js/helpers/segmentos.js); o JS da listagem continua lendo este select -->
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <?php if ($tipo === 'status_oportunidade'): ?>
                                <!-- Status de oportunidade não é inativado: a situação é se ele mantém a oportunidade aberta ou a encerra -->
                                <option value="" selected>Todos</option>
                                <option value="A">Abertos</option>
                                <option value="E" data-rotulo="Encerram">Encerram a oportunidade</option>
                            <?php else: ?>
                                <option value="S" selected>Ativ<?= $a ?>s</option>
                                <option value="N">Inativ<?= $a ?>s</option>
                                <option value="">Tod<?= $a ?>s</option>
                            <?php endif ?>
                        </select>
                    </div>
                    <?php if ($tipo === 'estrategia'): ?>
                        <div class="form-group">
                            <label for="filtro_empresa">Empresa</label>
                            <select id="filtro_empresa" class="form-control">
                                <option value="">Todas as empresas</option>
                            </select>
                        </div>
                    <?php endif ?>
                    <?php if (in_array($tipo, ['campanha', 'evento'], true)): ?>
                        <div class="form-group">
                            <label for="filtro_vigencia">Vigência</label>
                            <select id="filtro_vigencia" class="form-control">
                                <option value="">Qualquer período</option>
                                <option value="vigente">Em andamento</option>
                                <option value="futuro">Ainda não começou</option>
                                <option value="encerrado">Encerrad<?= $a ?>s</option>
                            </select>
                        </div>
                    <?php endif ?>
                    <?php if ($tipo === 'evento'): ?>
                        <div class="form-group">
                            <label for="filtro_midia">Mídia</label>
                            <select id="filtro_midia" class="form-control">
                                <option value="">Todas as mídias</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label for="filtro_campanha">Campanha</label>
                            <select id="filtro_campanha" class="form-control">
                                <option value="">Todas as campanhas</option>
                                <option value="sem">Sem campanha</option>
                            </select>
                        </div>
                    <?php endif ?>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do cadastro, inclusive os que não aparecem na grid">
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

        <section class="card tn-card-grid" aria-label="<?= esc($textos['titulo']) ?>">
            <div class="card-body">
                <!-- Ações sobre os registros marcados na primeira coluna da grid -->
                <div class="d-flex flex-wrap align-items-center justify-content-end px-3 pt-2 mb-2">
                    <button type="button" class="btn btn-sm btn-outline-danger tn-remover" <?= $pode_excluir ? 'data-toggle="modal" data-target="#modalDelete" id="btnAbrirRemover" disabled' : bloqueio_permissao($p . '.04') ?>>
                        <i class="fas fa-trash-alt mr-1"></i> Remover selecionad<?= $a ?>s
                    </button>
                </div>
                <div id="datatable-list-cadastro"></div>
            </div>
        </section>
    </div>
</div>

<?= $this->section('delete_content') ?>
<div class="row col-sm-12">
    <p class="mb-2">Remover definitivamente <?= $a ?>s <?= esc(mb_strtolower($textos['titulo'])) ?> selecionad<?= $a ?>s?</p>
    <p class="text-muted small mb-0">
        <?php if ($tipo === 'midia'): ?>
            Mídias usadas em eventos, clientes, orçamentos, pedidos ou notas não podem ser removidas.
        <?php elseif ($tipo === 'campanha'): ?>
            Campanhas usadas em eventos, clientes, orçamentos, pedidos ou notas não podem ser removidas.
        <?php elseif ($tipo === 'evento'): ?>
            Eventos com leads, oportunidades, clientes, orçamentos, pedidos ou notas não podem ser removidos.
        <?php elseif ($tipo === 'estrategia'): ?>
            Estratégias com leads ou oportunidades, ou escolhidas nos parâmetros do CRM, não podem ser removidas. As fases saem junto com a estratégia.
        <?php else: ?>
            Status usados em oportunidades ou nos parâmetros do CRM não podem ser removidos.
        <?php endif ?>
        Se algum dos selecionados estiver em uso, nenhum é removido.<?= $tipo === 'status_oportunidade' ? '' : ' Nesses casos, inative o cadastro.' ?>
    </p>
</div>
<?= $this->endSection() ?>
<?= $this->include('includes/modals/delete') ?>

<?= $this->endSection() ?>
