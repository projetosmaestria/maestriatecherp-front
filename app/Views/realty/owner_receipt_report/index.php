<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Relatório recibo do proprietário</h1>
                <p>Recibo do repasse de aluguéis de uma ordem, para um proprietário ou para todos, em PDF ou por e-mail.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-relatorio-recibo-do-proprietario', 'o relatório recibo do proprietário') ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela" id="tela_relatorio_recibo" data-ordem="<?= (int) ($ordem ?? 0) ?>" data-proprietario="<?= (int) ($proprietario ?? 0) ?>">
    <div class="container-fluid">
        <form id="form_relatorio_recibo" novalidate onsubmit="return false">
            <div class="card">
                <div class="card-header"><h2 class="card-title">Ordem de repasse</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-5 col-xl-4">
                            <div class="form-group">
                                <label for="empresa">Empresa</label>
                                <select id="empresa" class="form-control"><option value="">Todas as liberadas</option></select>
                                <div class="ajuda">Filtra a busca da ordem. Ao escolher a ordem, fica a empresa dela.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-7 col-xl-8">
                            <div class="form-group">
                                <label for="ordem_texto" class="obrigatorio">Ordem de repasse</label>
                                <div class="input-group">
                                    <input type="text" id="ordem_texto" class="form-control" readonly placeholder="Busque a ordem (prévias e faturadas)">
                                    <div class="input-group-append">
                                        <button type="button" class="btn btn-outline-secondary" id="btn_buscar_ordem" title="Buscar a ordem de repasse" aria-label="Buscar a ordem de repasse"><i class="fas fa-search"></i></button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div id="ordem_info" class="mb-3 d-none" aria-live="polite"></div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Recibo</h2></div>
                <div class="card-body pb-1" id="area_recibo"></div>
            </div>

            <div class="secoes-recolhiveis">
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_email" role="button" aria-expanded="false" aria-controls="secao_email">
                            <span>E-mail <small class="d-none d-md-inline">· modelo, mensagem e quem não tem e-mail</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_email" class="collapse">
                        <div class="card-body pt-1" id="area_email">
                            <div id="aviso_sem_email" class="mt-2" aria-live="polite"></div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="barra-acoes">
                <button type="button" class="btn btn-outline-secondary" id="btn_enviar"><i class="fas fa-envelope mr-1"></i> Enviar por e-mail</button>
                <button type="button" class="btn btn-primary" id="btn_gerar"><i class="fas fa-file-pdf mr-1"></i> Gerar PDF</button>
            </div>
        </form>
    </div>
</div>

<?= $this->endSection() ?>
