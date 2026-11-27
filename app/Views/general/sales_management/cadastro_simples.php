<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
/*
 * Catálogos e Frotas da Gestão de Vendas (cadastro simples: código, descrição e ativo). A mesma página serve às duas
 * telas; a configuração vai em data-tela e o resto é montado por cadastro_simples.js.
 */
$p = $cfg['permissoes'];
$configTela = ['tela' => $tela, 'titulo' => $cfg['titulo'], 'singular' => $cfg['singular'], 'artigo' => $cfg['artigo'], 'api' => $cfg['api']];
?>

<style>
    #datatable-simples tbody tr { cursor: pointer; }
    .selo-ativo { display: inline-block; padding: .1rem .5rem; border-radius: 1rem; font-size: .75rem; font-weight: 600; }
    .selo-ativo.sim { background: #e6f4ea; color: #1e7b34; }
    .selo-ativo.nao { background: #f1f1f1; color: #666; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1><?= esc($cfg['titulo']) ?></h1>
            <div class="tela-acoes">
                <?= botao_ajuda($cfg['ajuda'], 'os ' . mb_strtolower($cfg['titulo'])) ?>
                <?php if (has_permission($p['relatorio'])): ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Lista em PDF</a>
                    </div>
                </div>
                <?php endif; ?>
                <button type="button" id="btnNovo" class="btn btn-primary" <?= bloqueio_permissao($p['novo']) ?>><i class="fas fa-plus mr-1"></i> Nov<?= $cfg['artigo'] ?> <?= esc($cfg['singular']) ?></button>
            </div>
        </div>
    </div>
</div>

<div class="content tela" id="tela-simples" data-tela="<?= esc(json_encode($configTela), 'attr') ?>">
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Descrição ou código">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_ativo">Situação</label>
                        <select id="filtro_ativo" class="form-control filtro-recarrega">
                            <option value="S">Ativos</option>
                            <option value="N">Inativos</option>
                            <option value="">Todos</option>
                        </select>
                    </div>
                    <div class="tela-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar aos filtros iniciais"><i class="fas fa-eraser mr-1"></i> Limpar</button>
                    </div>
                </form>
                <p class="ajuda mb-0 mt-1"><?= esc($cfg['texto']) ?></p>
            </div>
            <div class="card-body pt-0">
                <div id="grid-lista"></div>
            </div>
        </div>
    </div>
</div>

<div class="modal fade" id="modal-cadastro" tabindex="-1" role="dialog" aria-labelledby="titulo_cadastro" aria-hidden="true" data-backdrop="static">
    <div class="modal-dialog" role="document">
        <form class="modal-content" id="form-cadastro" onsubmit="return false" novalidate>
            <div class="modal-header">
                <h5 class="modal-title" id="titulo_cadastro"></h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <div class="form-group">
                    <label for="descricao" class="font-weight-bold">Descrição</label>
                    <input type="text" id="descricao" class="form-control text-uppercase" maxlength="100" autocomplete="off" required>
                    <div class="invalid-feedback">Informe a descrição.</div>
                </div>
                <div class="custom-control custom-switch">
                    <input type="checkbox" class="custom-control-input" id="ativo" checked>
                    <label class="custom-control-label" for="ativo">Ativo</label>
                </div>
                <small class="form-text text-muted" id="info_cadastro"></small>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
                <button type="submit" class="btn btn-primary" id="btnGravar"><i class="fas fa-check mr-1"></i> Gravar</button>
            </div>
        </form>
    </div>
</div>

<?= $this->endSection() ?>
