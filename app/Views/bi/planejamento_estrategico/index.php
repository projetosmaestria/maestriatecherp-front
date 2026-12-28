<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Planejamento estratégico</h1>
                <p>O que cada nível de gestão acompanha e como o resultado de um nível depende do outro</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-planejamento-estrategico', 'o planejamento estratégico') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Indicadores da empresa e do mês</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx" <?= bloqueio_permissao('1078.02') ?>><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv" <?= bloqueio_permissao('1078.02') ?>><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf" <?= bloqueio_permissao('1078.02') ?>><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <a class="btn btn-primary" href="<?= base_url('bi/planejamento_estrategico/metas') ?>" id="pe_link_metas" <?= bloqueio_permissao('1080.01') ?>>
                    <i class="fas fa-bullseye mr-1"></i> Metas e indicadores
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela pe-tela" id="pe_painel"
     data-url-metas="<?= base_url('bi/planejamento_estrategico/metas') ?>"
     data-url-parametros="<?= base_url('param/companies/parameters') ?>"
     <?= bloqueio_permissao('1080.01', 'data-aviso-metas') ?>>
    <div class="container-fluid">
        <section class="card tn-card-filtros" aria-label="Filtros">
            <div class="card-body pb-2">
                <form id="pe_filtros" class="tela-filtros" onsubmit="return false">
                    <div class="form-group filtro-largo">
                        <label for="pe_filial">Empresa</label>
                        <select id="pe_filial" class="form-control"></select>
                    </div>
                    <div class="form-group">
                        <label for="pe_competencia">Mês</label>
                        <select id="pe_competencia" class="form-control"></select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="pe_resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="pe_limpar" class="btn btn-light border" title="Voltar para o mês atual">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
            </div>
        </section>

        <div class="pe-abas" role="tablist" aria-label="Visões do planejamento estratégico" id="pe_abas">
            <button type="button" role="tab" data-aba="mapa" aria-selected="true">Mapa de indicadores</button>
            <button type="button" role="tab" data-aba="nivel" aria-selected="false">Por nível de gestão</button>
            <button type="button" role="tab" data-aba="catalogo" aria-selected="false">Catálogo de indicadores</button>
        </div>

        <div id="pe_vista" aria-live="polite">
            <div class="pe-estado"><i class="fas fa-circle-notch fa-spin" aria-hidden="true"></i><p>Carregando os indicadores…</p></div>
        </div>
    </div>
</div>

<aside class="painel-detalhe pe-detalhe" id="pe_detalhe" aria-label="Detalhe do indicador" aria-hidden="true"></aside>

<?= $this->endSection() ?>
