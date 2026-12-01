<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    .fluxo-status .status-ponto { display: inline-block; width: .75rem; height: .75rem; border-radius: 50%; border: 1px solid rgba(0, 0, 0, .2); vertical-align: middle; }
    .fluxo-status .status-linha { border-bottom: 1px solid #eef0f3; padding: .9rem 0; }
    .fluxo-status .status-linha:last-child { border-bottom: 0; }
    .fluxo-status .status-linha.inativo .status-nome { opacity: .6; }
    .fluxo-status .proximos { display: flex; flex-wrap: wrap; gap: .4rem; margin-top: .5rem; }
    .fluxo-status .proximo { border: 1px solid #d5d9e0; border-radius: 999px; padding: .2rem .7rem; background: #fff; cursor: pointer; user-select: none; font-size: .85rem; line-height: 1.6; }
    .fluxo-status .proximo input { display: none; }
    .fluxo-status .proximo.marcado { background: #1f3b57; border-color: #1f3b57; color: #fff; }
    .fluxo-status .proximo.mesmo { border-style: dashed; }
    .fluxo-status .acoes-linha .btn { padding: .1rem .5rem; font-size: .8rem; }
    .fluxo-matriz { overflow: auto; max-height: 70vh; }
    .fluxo-matriz table { border-collapse: separate; border-spacing: 0; font-size: .8rem; }
    .fluxo-matriz th, .fluxo-matriz td { border-bottom: 1px solid #eef0f3; padding: .35rem .5rem; text-align: center; white-space: nowrap; background: #fff; }
    .fluxo-matriz thead th { position: sticky; top: 0; z-index: 2; writing-mode: vertical-rl; transform: rotate(180deg); vertical-align: bottom; height: 12rem; }
    .fluxo-matriz th.fixo, .fluxo-matriz td.fixo { position: sticky; left: 0; z-index: 1; text-align: left; }
    .fluxo-matriz thead th.fixo { z-index: 3; writing-mode: horizontal-tb; transform: none; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Status da ordem de serviço</h1>
                <p>Para cada status, os próximos status para os quais a ordem de serviço pode ir. Fora destas transições, a troca no SAX desktop exige a permissão 395.05.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-status-da-ordem-de-servico', 'a parametrização de status da ordem de serviço') ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela fluxo-status">
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar status</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Nome do status">
                        </div>
                    </div>
                    <div class="form-group">
                        <label class="d-block">&nbsp;</label>
                        <div class="custom-control custom-switch mt-2">
                            <input type="checkbox" class="custom-control-input" id="mostrar_inativos">
                            <label class="custom-control-label" for="mostrar_inativos">Mostrar status inativos</label>
                        </div>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group" role="group" aria-label="Visão">
                            <button type="button" class="btn btn-outline-secondary active" data-visao="lista" title="Um bloco por status"><i class="fas fa-list mr-1"></i> Lista</button>
                            <button type="button" class="btn btn-outline-secondary" data-visao="matriz" title="Grade como a do desktop"><i class="fas fa-th mr-1"></i> Matriz</button>
                        </div>
                    </div>
                </form>
            </div>
        </div>

        <div class="card">
            <div class="card-body">
                <div id="visao_lista"><p class="text-muted mb-0">Carregando...</p></div>
                <div id="visao_matriz" class="fluxo-matriz d-none"></div>
            </div>
        </div>

        <div class="secoes-recolhiveis">
            <?= $this->include('includes/historico_alteracoes') ?>
        </div>

        <div class="barra-acoes">
            <span class="text-muted small mr-auto" id="pendentes"></span>
            <button type="button" id="btn_desfazer" class="btn btn-outline-secondary" disabled>Desfazer alterações</button>
            <button type="button" id="btn_salvar" class="btn btn-primary" disabled><i class="fas fa-save mr-1"></i> Salvar</button>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
