<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?= parcial('editora/cabecalho', [
    'titulo'    => 'Panorama financeiro',
    'descricao' => 'Contratado, faturado e recebido dos contratos cadastrados no período',
    'ajuda'     => 'saxweb-panorama-financeiro-da-editora',
    'formatos'  => ['xlsx', 'csv', 'pdf'],
]) ?>
<div class="content tela">
    <div class="container-fluid">
        <section class="card tn-card-filtros" aria-label="Filtros">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo" style="min-width:min(20rem, 100%)"><?= parcial('editora/periodo', ['nome' => 'cadastro', 'rotulo' => 'Contratos cadastrados', 'obrigatorio' => true]) ?></div>
                    <div class="form-group"><?= parcial('editora/seletor', ['nome' => 'sintetico', 'rotulo' => 'Modelo', 'opcoes' => ['N' => 'Detalhado', 'S' => 'Sintético'], 'segmentos' => true]) ?></div>
                    <div class="form-group"><?= parcial('editora/seletor', ['nome' => 'empresa', 'rotulo' => 'Empresa', 'vazio' => 'Todas']) ?></div>
                    <?= parcial('param/mailing/filtros_botoes') ?>
                </form>
                <div id="painel_mais_filtros" class="border-top pt-3 mt-1 d-none">
                    <div class="form-row">
                        <div class="form-group col-lg-6"><label for="filtro_situacoes" class="obrigatorio">Situações do contrato</label><select id="filtro_situacoes" class="form-control" multiple></select></div>
                        <div class="form-group col-lg-6"><label for="filtro_grupos" class="obrigatorio">Grupos</label><select id="filtro_grupos" class="form-control" multiple></select></div>
                        <div class="form-group col-lg-6"><label for="filtro_transacoes">Transações das notas</label><select id="filtro_transacoes" class="form-control" multiple></select></div>
                        <div class="form-group col-lg-6" id="grupo_itens">
                            <?= parcial('editora/seletor', ['nome' => 'itens', 'rotulo' => 'Produtos e serviços', 'opcoes' => ['N' => 'Não mostrar', 'S' => 'Mostrar'], 'segmentos' => true]) ?>
                        </div>
                    </div>
                </div>
            </div>
        </section>
        <?= parcial('editora/resultado', ['instrucao' => 'Informe o período e clique em Pesquisar.']) ?>
    </div>
</div>
<?= $this->endSection() ?>
