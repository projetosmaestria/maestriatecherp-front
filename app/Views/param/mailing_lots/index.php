<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?= view('param/mailing/cabecalho', [
    'titulo' => 'Mala direta de séries/lotes',
    'descricao' => 'Etiquetas com série, lote, fabricação e validade dos produtos, a partir do cadastro ou dos itens de um orçamento, pedido, nota de saída ou lote de montagem.',
    'slug' => 'saxweb-mala-direta-de-series-lotes',
]) ?>

<div class="content tela">
    <div class="container-fluid">
        <?= view('param/mailing/origem', ['rotulo' => 'Séries/lotes de', 'busca' => 'Produto, código de barras, lote ou série', 'com_setor' => true]) ?>
        <?= view('param/mailing/lista', ['instrucao' => 'Use os filtros e clique em Pesquisar, ou acrescente as séries/lotes uma a uma.', 'acrescentar' => 'Acrescentar série/lote']) ?>
    </div>
</div>

<?= $this->endSection() ?>
