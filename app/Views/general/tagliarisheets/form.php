<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
/** Dado da planilha (só leitura, em todos os modos). */
$dado = fn(string $campo, string $rotulo, string $colunas = 'col-6 col-md-4 col-lg-3') => '<div class="' . $colunas . ' mb-3"><div class="ajuda">' . esc($rotulo) . '</div><div class="text-break" data-dado="' . $campo . '">—</div></div>';
?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1><?= $leitura ? 'Emplacamento' : 'Alterar emplacamento' ?></h1>
                <p id="subtitulo">&nbsp;</p>
            </div>
            <div class="tela-acoes" id="selos"></div>
        </header>
    </div>
</div>

<div class="content tela" data-modo="<?= esc($method, 'attr') ?>" data-id="<?= esc($id ?? '', 'attr') ?>">
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <div class="card">
                <div class="card-header"><h2 class="card-title">Acompanhamento</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6 col-lg-4">
                            <div class="form-group">
                                <label for="situacao" class="obrigatorio">Situação</label>
                                <select id="situacao" class="form-control" data-segmentos <?= $bloqueio ?>>
                                    <option value="0">Pendente</option>
                                    <option value="1">Vendido</option>
                                    <option value="2">Perdido</option>
                                </select>
                                <div class="ajuda">Vendido: a venda foi da empresa. Perdido: foi de um concorrente.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-4 d-none" id="grupo_motivo">
                            <div class="form-group">
                                <label for="motivo" class="obrigatorio">Motivo da venda perdida</label>
                                <select id="motivo" class="form-control" <?= $bloqueio ?>><option value="">Selecione</option></select>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-4">
                            <div class="form-group">
                                <label for="subregiao">Sub-região</label>
                                <select id="subregiao" class="form-control" <?= $bloqueio ?>><option value="">Sem sub-região</option></select>
                            </div>
                        </div>
                        <div class="col-12">
                            <div class="form-group">
                                <label for="observacoes">Observações</label>
                                <textarea id="observacoes" class="form-control" rows="3" maxlength="5000" placeholder="Contatos feitos, proposta, concorrente…" <?= $bloqueio ?>></textarea>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <div class="card">
                <div class="card-header"><h2 class="card-title">Proprietário</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <?= $dado('proprietario', 'Nome', 'col-12 col-md-8 col-lg-6') ?>
                        <?= $dado('documento', 'CPF/CNPJ') ?>
                        <?= $dado('atividade', 'Atividade econômica', 'col-12 col-lg-6') ?>
                        <?= $dado('endereco_completo', 'Endereço', 'col-12 col-lg-6') ?>
                        <?= $dado('telefones', 'Telefones', 'col-12 col-md-6') ?>
                        <?= $dado('emails', 'E-mails', 'col-12 col-md-6') ?>
                    </div>
                </div>
            </div>
            <div class="card">
                <div class="card-header"><h2 class="card-title">Veículo e emplacamento</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <?= $dado('produto', 'Produto') . $dado('marca_modelo', 'Marca/Modelo') . $dado('fabricante', 'Fabricante') . $dado('familia', 'Família') ?>
                        <?= $dado('tipo_veiculo', 'Tipo de veículo') . $dado('chassi', 'Chassi') . $dado('placa', 'Placa') . $dado('quantidade', 'Quantidade') ?>
                        <?= $dado('distribuidor', 'Distribuidor') . $dado('mes_texto', 'Mês do emplacamento') . $dado('municipio_uf', 'Município do emplacamento') . $dado('regiao', 'Região') ?>
                    </div>
                    <p class="ajuda">Os dados do proprietário e do veículo vêm da planilha e não são alterados por aqui.</p>
                </div>
            </div>
            <div class="secoes-recolhiveis">
                <?= $this->include('includes/historico_alteracoes') ?>
            </div>
            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/TagliariSheets') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('1075.03') ?> href="<?= base_url('general/TagliariSheets/edit/' . rawurlencode($id ?? '')) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/TagliariSheets/view/' . rawurlencode($id ?? '')) ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
