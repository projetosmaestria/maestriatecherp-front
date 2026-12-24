<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1><?= $espelho ? 'Alterar tributos do espelho' : 'Alterar tributos' ?> <small class="text-muted" id="titulo_nota"></small></h1>
                <p id="subtitulo_nota">Impostos dos produtos da nota</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-gerenciador-de-faturamentos', 'o gerenciador de faturamentos') ?>
                <button type="button" class="btn btn-outline-secondary d-none" id="btnRecalcular"><i class="fas fa-calculator mr-1"></i> Recalcular pelas regras</button>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <input type="hidden" id="id" value="<?= esc($id) ?>">

        <input type="hidden" id="espelho" value="<?= $espelho ? 'S' : 'N' ?>">
        <?php if ($espelho): ?>
            <p class="ajuda">As alterações valem só para a cópia da nota no espelho fiscal, usada no SPED. O faturamento e as parcelas não mudam, e &quot;Atualizar do faturamento&quot;, no Contábil, desfaz o que foi alterado aqui.</p>
        <?php endif ?>

        <div id="carregando" class="text-center text-muted py-5"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando os tributos da nota...</div>

        <div id="conteudo" class="d-none">
            <div id="aviso_nota"></div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Totais da nota</h2></div>
                <div class="card-body pb-1"><div class="row" id="totais_nota"></div></div>
            </div>

            <div class="card" id="card_itens">
                <div class="card-header"><h2 class="card-title">Produtos <small class="text-muted" id="total_itens"></small></h2></div>
                <div class="card-body">
                    <p class="ajuda" id="ajuda_itens">Abra um produto, mude o CST ou as alíquotas e use Calcular. As bases e os valores também podem ser digitados.</p>
                    <div id="lista_itens"></div>
                </div>
            </div>

            <div class="barra-acoes">
                <a href="<?= $voltar ?>" class="btn btn-outline-secondary" id="btnVoltar">Cancelar</a>
                <button type="button" class="btn btn-primary" id="btnSalvar"><i class="fas fa-save mr-1"></i> Salvar</button>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
