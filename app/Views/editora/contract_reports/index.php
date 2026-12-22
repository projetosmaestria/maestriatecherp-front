<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?= parcial('editora/cabecalho', [
    'titulo'    => 'Relatórios de contrato',
    'descricao' => 'Contratos de assinatura em modelo analítico, para o primeiro envio ou resumidos por data e por cliente',
    'ajuda'     => 'saxweb-relatorios-de-contrato',
    'formatos'  => ['xlsx', 'csv', 'pdf'],
]) ?>
<?php
$periodos = ['aprovacao' => 'Aprovação', 'cancelamento' => 'Cancelamento', 'vigencia' => 'Vigência', 'assinatura' => 'Vigência do periódico'];
$pessoas = ['cliente' => 'Cliente', 'responsavel' => 'Responsável financeiro', 'vendedor' => 'Vendedor', 'captador' => 'Captador', 'operador' => 'Operador'];
?>
<div class="content tela">
    <div class="container-fluid">
        <section class="card tn-card-filtros" aria-label="Filtros">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group"><?= parcial('editora/seletor', ['nome' => 'modelo', 'rotulo' => 'Modelo']) ?></div>
                    <div class="form-group"><?= parcial('editora/seletor', ['nome' => 'agrupar', 'rotulo' => 'Agrupar por']) ?></div>
                    <div class="form-group"><?= parcial('editora/seletor', ['nome' => 'ordenar', 'rotulo' => 'Ordem', 'opcoes' => ['codigo' => 'Número do contrato', 'nome' => 'Nome do cliente', 'cliente' => 'Código do cliente']]) ?></div>
                    <div class="form-group filtro-largo" style="min-width:min(20rem, 100%)"><?= parcial('editora/periodo', ['nome' => 'cadastro', 'rotulo' => 'Cadastro']) ?></div>
                    <div class="form-group"><?= parcial('editora/seletor', ['nome' => 'periodico', 'rotulo' => 'Periódico', 'vazio' => 'Todos']) ?></div>
                    <div class="form-group"><?= parcial('editora/seletor', ['nome' => 'empresa', 'rotulo' => 'Empresa', 'vazio' => 'Todas']) ?></div>
                    <?= parcial('param/mailing/filtros_botoes') ?>
                </form>
                <div id="painel_mais_filtros" class="border-top pt-3 mt-1 d-none">
                    <div class="form-row">
                        <div class="form-group col-lg-6" id="grupo_exibir">
                            <label for="filtro_exibir">Mostrar em cada contrato</label>
                            <select id="filtro_exibir" class="form-control" multiple></select>
                        </div>
                        <div class="form-group col-lg-6"><label for="filtro_situacoes">Situações</label><select id="filtro_situacoes" class="form-control" multiple></select></div>
                        <div class="form-group col-lg-6"><label for="filtro_status">Status</label><select id="filtro_status" class="form-control" multiple></select></div>
                        <div class="form-group col-lg-6">
                            <?= parcial('editora/seletor', ['nome' => 'inadimplentes', 'rotulo' => 'Parcelas vencidas', 'opcoes' => ['N' => 'Todos os contratos', 'S' => 'Só com parcela vencida'], 'segmentos' => true]) ?>
                        </div>
                        <?php foreach ($periodos as $nome => $rotulo): ?>
                            <div class="form-group col-md-6 col-xl-3"><?= parcial('editora/periodo', ['nome' => $nome, 'rotulo' => $rotulo]) ?></div>
                        <?php endforeach ?>
                        <?php foreach ($pessoas as $nome => $rotulo): ?>
                            <div class="form-group col-md-6 col-xl-4"><?= parcial('param/mailing/campo_busca', ['nome' => $nome, 'rotulo' => $rotulo, 'vazio' => 'Todos']) ?></div>
                        <?php endforeach ?>
                    </div>
                </div>
            </div>
        </section>
        <?= parcial('editora/resultado', ['instrucao' => 'Escolha o modelo e o período e clique em Pesquisar.']) ?>
    </div>
</div>
<?= $this->endSection() ?>
