<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?= view('param/mailing/cabecalho', [
    'titulo' => 'Mala direta de grades',
    'descricao' => 'Etiquetas de grades com referência, marca e preços, a partir do cadastro ou das grades de um orçamento, pedido ou nota de saída.',
    'slug' => 'saxweb-mala-direta-de-grades',
]) ?>

<div class="content tela">
    <div class="container-fluid">
        <?= view('param/mailing/origem', ['rotulo' => 'Grades de', 'busca' => 'Descrição, código, referência ou código de barras', 'com_tabelas' => true]) ?>
        <?= view('param/mailing/lista', ['instrucao' => 'Use os filtros e clique em Pesquisar, ou acrescente as grades uma a uma.', 'acrescentar' => 'Acrescentar grade']) ?>
    </div>
</div>

<?= $this->endSection() ?>
