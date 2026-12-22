<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?= view('param/events/lista', [
    'titulo'         => $pagetitle,
    'descricao'      => 'Quem imprimiu cada relatório, quando e em qual computador, no SAX desktop e no Maestria ERP.',
    'ajuda'          => 'saxweb-eventos-de-impressao-de-usuario',
    'busca'          => 'Relatório, código do registro ou computador',
    'filtros'        => 'param/print_events/filtros',
    'aviso_exportar' => $aviso_exportar,
]) ?>
<?= $this->endSection() ?>
