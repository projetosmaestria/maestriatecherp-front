<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
// O "Salvar" só fica bloqueado para quem não pode alterar nenhuma das três partes; cada parte tem o seu aviso
$pode_salvar = has_permission('1080.02') || has_permission('1080.03') || has_permission('1080.04');
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Metas e indicadores</h1>
                <p>O que a empresa acompanha, quem responde por cada indicador, as metas do ano e os pesos de influência</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-planejamento-estrategico', 'as metas e os indicadores do planejamento estratégico', 'metas-e-indicadores') ?>
                <a class="btn btn-outline-secondary" href="<?= base_url('bi/planejamento_estrategico') ?>" id="pe_link_painel" <?= bloqueio_permissao('1078.01') ?>>
                    <i class="fas fa-sitemap mr-1"></i> Painel de indicadores
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela pe-tela" id="pe_metas"
     data-url-parametros="<?= base_url('param/companies/parameters') ?>"
     <?= bloqueio_permissao('1080.02', 'data-aviso-indicadores') ?>
     <?= bloqueio_permissao('1080.03', 'data-aviso-metas') ?>
     <?= bloqueio_permissao('1080.04', 'data-aviso-pesos') ?>>
    <div class="container-fluid">
        <section class="card tn-card-filtros" aria-label="Filtros">
            <div class="card-body pb-2">
                <form id="pm_filtros" class="tela-filtros" onsubmit="return false">
                    <div class="form-group filtro-largo">
                        <label for="pm_filial">Empresa</label>
                        <select id="pm_filial" class="form-control"></select>
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="pm_ano">Ano das metas</label>
                        <select id="pm_ano" class="form-control"></select>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="pm_busca">Buscar indicador</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="pm_busca" class="form-control" autocomplete="off" placeholder="Nome do indicador ou do responsável">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="pm_nivel">Nível de gestão</label>
                        <select id="pm_nivel" class="form-control"><option value="">Todos</option></select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="pm_resumo" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="pm_limpar" class="btn btn-light border" title="Limpar a busca e o nível">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
            </div>
        </section>

        <div id="pm_lista" aria-live="polite">
            <div class="pe-estado"><i class="fas fa-circle-notch fa-spin" aria-hidden="true"></i><p>Carregando os indicadores…</p></div>
        </div>

        <div class="barra-acoes" id="pm_barra">
            <span class="pm-pendentes mr-auto" id="pm_pendentes" aria-live="polite"></span>
            <button type="button" id="pm_cancelar" class="btn btn-outline-secondary" disabled>Cancelar</button>
            <button type="button" id="pm_salvar" class="btn btn-primary" <?= $pode_salvar ? 'disabled' : bloqueio_permissao('1080.02') ?>><i class="fas fa-save mr-1"></i> Salvar</button>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
