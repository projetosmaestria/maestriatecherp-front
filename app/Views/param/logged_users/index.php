<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1><?= esc($pagetitle) ?></h1>
                <p>Quem está usando o SAX desktop, o limite de usuários de cada módulo e as conexões abertas no banco de dados.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-usuarios-logados', 'esta tela') ?>
                <button type="button" id="btnAtualizar" class="btn btn-outline-secondary"><i class="fas fa-sync-alt mr-1"></i> Atualizar</button>
                <button type="button" id="btnLimparAcessos" class="btn btn-outline-danger" <?= $bloqueio ?>><i class="fas fa-eraser mr-1"></i> Limpar acessos</button>
            </div>
        </header>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <section class="kpis mb-3" id="modulos" aria-label="Usuários por módulo"></section>

        <section class="card tn-card-grid" aria-label="Acessos">
            <div class="card-header"><h2 class="card-title">Acessos do SAX desktop <small class="text-muted" id="resumo_acessos" aria-live="polite"></small></h2></div>
            <div class="card-body">
                <p class="ajuda px-3 pt-2">O acesso é gravado pelo SAX desktop em cada computador. Quem usa só o Maestria ERP não aparece aqui nem conta no limite por módulo.</p>
                <div id="grid-acessos"></div>
            </div>
        </section>

        <section class="card tn-card-grid" aria-label="Conexões do banco de dados">
            <div class="card-header d-flex flex-wrap align-items-center justify-content-between">
                <h2 class="card-title">Conexões do banco de dados <small class="text-muted" id="resumo_conexoes" aria-live="polite"></small></h2>
                <button type="button" id="btnEncerrar" class="btn btn-sm btn-outline-danger ml-auto" <?= $bloqueio ?: 'disabled' ?>><i class="fas fa-plug mr-1"></i> Encerrar marcadas</button>
            </div>
            <div class="card-body">
                <p class="ajuda px-3 pt-2">Só as conexões dos bancos desta empresa. As do próprio Maestria ERP aparecem marcadas e não podem ser encerradas.</p>
                <div class="custom-control custom-switch mb-2 ml-3">
                    <input type="checkbox" class="custom-control-input" id="ocultar_web" checked>
                    <label class="custom-control-label" for="ocultar_web">Esconder as conexões do Maestria ERP</label>
                </div>
                <div id="grid-conexoes"></div>
            </div>
        </section>
    </div>
</div>
<?= $this->endSection() ?>
