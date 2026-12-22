<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?= view('param/mailing/cabecalho', [
    'titulo' => 'Mala direta de faturamentos',
    'descricao' => 'Etiquetas de envio, por volume, e DANFE simplificado das notas, pelo período, pela expedição e pelo que já foi impresso.',
    'slug' => 'saxweb-mala-direta-de-faturamentos',
]) ?>

<?php
// Filtros sim/não: nome => rótulo
$filtrosSimNao = [
    'danfe_impressa' => 'DANFE simplificado impresso',
    'etiqueta_impressa' => 'Etiqueta de marketplace impressa',
    'etiqueta_marketplace' => 'Tem etiqueta de marketplace',
    'etiqueta_correios' => 'Etiqueta dos Correios impressa',
];
?>
<div class="content tela">
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-mala" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group">
                        <label for="filtro_emissao_de">Emissão de</label>
                        <input type="date" id="filtro_emissao_de" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_emissao_ate">até</label>
                        <input type="date" id="filtro_emissao_ate" class="form-control">
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Número da nota, pedido ou destinatário">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control"><option value="">Todas</option></select>
                    </div>
                    <?= view('param/mailing/filtros_botoes') ?>
                </form>

                <div id="painel_mais_filtros" class="border-top pt-3 mt-1 d-none">
                    <div class="form-row">
                        <div class="form-group col-6 col-md-3 col-xl-2">
                            <label for="filtro_vencimento_de">Vencimento de</label>
                            <input type="date" id="filtro_vencimento_de" class="form-control">
                        </div>
                        <div class="form-group col-6 col-md-3 col-xl-2">
                            <label for="filtro_vencimento_ate">até</label>
                            <input type="date" id="filtro_vencimento_ate" class="form-control">
                        </div>
                        <div class="form-group col-md-6 col-xl-2">
                            <label for="filtro_expedicao">Expedição</label>
                            <input type="number" id="filtro_expedicao" class="form-control" min="1" step="1" placeholder="Número">
                        </div>
                        <div class="form-group col-md-6 col-xl-3">
                            <label for="filtro_transacao">Transação</label>
                            <select id="filtro_transacao" class="form-control"><option value="">Todas</option></select>
                        </div>
                        <div class="form-group col-md-6 col-xl-3">
                            <label for="filtro_serie">Série</label>
                            <select id="filtro_serie" class="form-control"><option value="">Todas</option></select>
                        </div>
                        <div class="form-group col-md-6 col-xl-4">
                            <?= view('param/mailing/campo_busca', ['nome' => 'vendedor', 'rotulo' => 'Vendedor', 'vazio' => 'Todos os vendedores']) ?>
                        </div>
                        <div class="form-group col-md-6 col-xl-4">
                            <?= view('param/mailing/campo_busca', ['nome' => 'transportadora', 'rotulo' => 'Transportadora', 'vazio' => 'Todas as transportadoras']) ?>
                        </div>
                        <div class="form-group col-md-6 col-xl-4">
                            <label for="filtro_ordem">Ordem</label>
                            <select id="filtro_ordem" class="form-control"></select>
                        </div>
                        <div class="form-group col-md-4 col-xl-3">
                            <label for="filtro_localidade">Cidade/estado</label>
                            <select id="filtro_localidade" class="form-control"></select>
                        </div>
                        <div class="form-group col-8 col-md-5 col-xl-3">
                            <label for="filtro_cidade">Cidade</label>
                            <select id="filtro_cidade" class="form-control"><option value="">Todas</option></select>
                        </div>
                        <div class="form-group col-4 col-md-3 col-xl-2">
                            <label for="filtro_estado">Estado</label>
                            <select id="filtro_estado" class="form-control"><option value="">Todos</option></select>
                        </div>
                    </div>
                    <div class="form-row">
                        <?php foreach ($filtrosSimNao as $nome => $rotulo): ?>
                            <div class="form-group col-md-6 col-xl-3">
                                <label for="filtro_<?= $nome ?>"><?= esc($rotulo) ?></label>
                                <select id="filtro_<?= $nome ?>" class="form-control filtro-sim-nao"></select>
                            </div>
                        <?php endforeach; ?>
                    </div>
                </div>
            </div>
        </div>

        <?= view('param/mailing/lista', ['instrucao' => 'Informe o período e clique em Pesquisar.']) ?>
    </div>
</div>

<?= $this->endSection() ?>
