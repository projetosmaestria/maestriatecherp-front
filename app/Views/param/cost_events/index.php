<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?= view('param/events/lista', [
    'titulo'         => $pagetitle,
    'descricao'      => 'Cada alteração de custo, margem e preço dos produtos, por tabela de preços, com o que a originou.',
    'ajuda'          => 'saxweb-eventos-de-custos-e-precos',
    'busca'          => 'Produto (nome ou código) ou tabela de preços',
    'filtros'        => 'param/cost_events/filtros',
    'aviso_exportar' => $aviso_exportar,
]) ?>
<?= $this->endSection() ?>
