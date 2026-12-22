<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1><?= esc($pagetitle) ?></h1>
                <p>Deixa as tabelas espelho do SPED com a mesma estrutura das tabelas de origem, sem apagar as notas.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-atualizar-tabelas-espelho', 'esta tela') ?>
                <button type="button" id="btnConferir" class="btn btn-outline-secondary"><i class="fas fa-search mr-1"></i> Conferir de novo</button>
                <button type="button" id="btnAtualizar" class="btn btn-primary" disabled><i class="fas fa-sync-alt mr-1"></i> Atualizar tabelas</button>
            </div>
        </header>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <div class="card">
            <div class="card-body">
                <p class="mb-1">O espelho fiscal guarda uma cópia das notas para o SPED. Quando uma atualização do sistema cria ou muda colunas nas tabelas das notas, o espelho precisa receber as mesmas mudanças.</p>
                <p class="ajuda mb-0">Confira abaixo o que falta e atualize. Em bases grandes pode levar alguns minutos, e o faturamento pode ficar lento: prefira um horário de pouco movimento e tenha o backup em dia.</p>
            </div>
        </div>
        <section class="card tn-card-grid" aria-label="Tabelas espelho">
            <div class="card-header"><h2 class="card-title">Tabelas <small class="text-muted" id="resumo_tabelas" aria-live="polite">Conferindo…</small></h2></div>
            <div class="card-body">
                <div class="table-responsive">
                    <table class="table grid-padrao mb-0" id="tabela_espelho">
                        <thead><tr><th>Tabela</th><th>Situação</th><th>O que falta</th></tr></thead>
                        <tbody></tbody>
                    </table>
                </div>
            </div>
        </section>
    </div>
</div>
<?= $this->endSection() ?>
