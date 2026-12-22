<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?= parcial('editora/cabecalho', [
    'titulo'    => 'Exportar contratos',
    'descricao' => 'Contratos e notas de serviço do período, com os contatos do cliente, para trabalhar na planilha',
    'ajuda'     => 'saxweb-exportar-contratos',
    'formatos'  => ['xlsx', 'csv'],
]) ?>
<div class="content tela">
    <div class="container-fluid">
        <section class="card tn-card-filtros" aria-label="Filtros">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo" style="min-width:min(20rem, 100%)"><?= parcial('editora/periodo', ['nome' => 'cadastro', 'rotulo' => 'Cadastro']) ?></div>
                    <div class="form-group"><?= parcial('editora/seletor', ['nome' => 'periodico', 'rotulo' => 'Periódico', 'vazio' => 'Todos']) ?></div>
                    <div class="form-group"><?= parcial('editora/seletor', ['nome' => 'status', 'rotulo' => 'Status', 'vazio' => 'Todos']) ?></div>
                    <?= parcial('param/mailing/filtros_botoes') ?>
                </form>
                <div id="painel_mais_filtros" class="border-top pt-3 mt-1 d-none">
                    <div class="form-row">
                        <div class="form-group col-lg-6"><label for="filtro_produtos">Produtos</label><select id="filtro_produtos" class="form-control" multiple></select></div>
                        <div class="form-group col-lg-6"><label for="filtro_servicos">Serviços</label><select id="filtro_servicos" class="form-control" multiple></select></div>
                        <div class="form-group col-md-6 col-xl-4"><?= parcial('param/mailing/campo_busca', ['nome' => 'vendedor_contrato', 'rotulo' => 'Vendedor do contrato', 'vazio' => 'Todos']) ?></div>
                        <div class="form-group col-md-6 col-xl-4"><?= parcial('param/mailing/campo_busca', ['nome' => 'vendedor_cliente', 'rotulo' => 'Vendedor do cliente', 'vazio' => 'Todos']) ?></div>
                        <div class="form-group col-md-6 col-xl-4" id="grupo_curso"><?= parcial('editora/seletor', ['nome' => 'curso', 'rotulo' => 'Curso', 'vazio' => 'Todos']) ?></div>
                    </div>
                    <p class="ajuda">Com periódico, status, curso ou produto escolhido, as notas de serviço sem contrato não entram.</p>
                </div>
            </div>
        </section>
        <?= parcial('editora/resultado', ['instrucao' => 'Informe o período e clique em Pesquisar para conferir antes de exportar.']) ?>
    </div>
</div>
<?= $this->endSection() ?>
