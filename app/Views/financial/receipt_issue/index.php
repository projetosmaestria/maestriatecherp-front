<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Bloco de quem paga / quem recebe, com os botões de preencher a partir de um cadastro (F4-F7 do desktop)
$pessoa = function (string $p, string $titulo, string $ajuda) {
    $campo = fn($id, $rotulo, $classe, $extra = '') => '<div class="' . $classe . '"><div class="form-group"><label for="' . $p . '_' . $id . '"' . ($id === 'nome' ? ' class="obrigatorio"' : '') . '>' . $rotulo . '</label>'
        . '<input type="text" id="' . $p . '_' . $id . '" class="form-control" autocomplete="off" ' . $extra . '></div></div>';
    return '<div class="card"><div class="card-header d-flex flex-wrap align-items-center"><h2 class="card-title mr-auto">' . $titulo . '</h2>'
        . '<div class="btn-group btn-group-sm flex-wrap" role="group" aria-label="Preencher com">'
        . '<button type="button" class="btn btn-outline-secondary btn-preencher" data-pessoa="' . $p . '" data-origem="empresa"><i class="fas fa-building mr-1"></i>Empresa</button>'
        . '<button type="button" class="btn btn-outline-secondary btn-preencher" data-pessoa="' . $p . '" data-origem="cliente"><i class="fas fa-user mr-1"></i>Cliente</button>'
        . '<button type="button" class="btn btn-outline-secondary btn-preencher" data-pessoa="' . $p . '" data-origem="fornecedor"><i class="fas fa-truck mr-1"></i>Fornecedor</button>'
        . '<button type="button" class="btn btn-outline-secondary btn-preencher" data-pessoa="' . $p . '" data-origem="colaborador"><i class="fas fa-id-badge mr-1"></i>Colaborador</button>'
        . '</div></div><div class="card-body pb-1"><p class="ajuda mt-0">' . $ajuda . '</p><div class="row">'
        . $campo('nome', 'Nome / razão social', 'col-12 col-md-6', 'maxlength="120"')
        . $campo('documento', 'CPF / CNPJ', 'col-6 col-md-3', 'maxlength="20"')
        . $campo('rg_ie', 'RG / inscrição estadual', 'col-6 col-md-3', 'maxlength="30"')
        . $campo('endereco', 'Endereço (logradouro, número, complemento)', 'col-12 col-md-6', 'maxlength="160"')
        . $campo('bairro', 'Bairro', 'col-6 col-md-3', 'maxlength="60"')
        . $campo('cep', 'CEP', 'col-6 col-md-3', 'maxlength="10"')
        . $campo('cidade', 'Cidade', 'col-8 col-md-4', 'maxlength="60"')
        . $campo('uf', 'UF', 'col-4 col-md-2', 'maxlength="2"')
        . '</div></div></div>';
};
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Emissão de recibo</h1>
                <p>Recibo avulso em PDF, para qualquer pessoa ou empresa, sem lançar título. Para recibo de um título, use o Mais ações de Recebimentos ou Pagamentos.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-emissao-de-recibo', 'a emissão de recibo') ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-recibo" novalidate onsubmit="return false">
            <div class="card">
                <div class="card-header"><h2 class="card-title">Recibo</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6 col-xl-4">
                            <div class="form-group">
                                <label for="empresa">Empresa</label>
                                <select id="empresa" class="form-control"><option value="">Selecione</option></select>
                                <div class="ajuda">Usada na logo e para preencher quem recebe.</div>
                            </div>
                        </div>
                        <div class="col-6 col-md-3 col-xl-2">
                            <div class="form-group">
                                <label for="valor" class="obrigatorio">Valor</label>
                                <input type="text" id="valor" class="form-control text-right" inputmode="decimal" placeholder="0,00" autocomplete="off">
                            </div>
                        </div>
                        <div class="col-6 col-md-3 col-xl-2">
                            <div class="form-group">
                                <label for="data" class="obrigatorio">Data do recibo</label>
                                <input type="date" id="data" class="form-control">
                            </div>
                        </div>
                        <div class="col-12 col-xl-4">
                            <div class="form-group">
                                <label for="data_extenso">Data por extenso</label>
                                <input type="text" id="data_extenso" class="form-control" maxlength="80">
                            </div>
                        </div>
                        <div class="col-12">
                            <div class="form-group">
                                <label for="extenso">Valor por extenso</label>
                                <input type="text" id="extenso" class="form-control" maxlength="250">
                                <div class="ajuda">Preenchido ao digitar o valor; pode ser ajustado.</div>
                            </div>
                        </div>
                        <div class="col-12">
                            <div class="form-group">
                                <label for="referente" class="obrigatorio">Referente a</label>
                                <textarea id="referente" class="form-control" rows="3" maxlength="1000" placeholder="Ex.: pagamento do serviço de manutenção do mês de novembro"></textarea>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <?= $pessoa('pagador', 'Quem paga (recebi de)', 'A pessoa ou empresa que entregou o valor. Preencha com um cadastro pelos botões ou digite.') ?>
            <div class="text-center mb-3">
                <button type="button" class="btn btn-sm btn-outline-secondary" id="btnInverter" title="Trocar quem paga e quem recebe"><i class="fas fa-exchange-alt fa-rotate-90 mr-1"></i> Trocar quem paga e quem recebe</button>
            </div>
            <?= $pessoa('recebedor', 'Quem recebe (assina o recibo)', 'Quem emite e assina o recibo. Começa com a empresa escolhida acima.') ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Impressão</h2></div>
                <div class="card-body pb-1">
                    <div class="custom-control custom-checkbox mb-3 d-none" id="grupo_configurado">
                        <input type="checkbox" class="custom-control-input" id="configurado">
                        <label class="custom-control-label" for="configurado">Usar o recibo configurado</label>
                        <div class="ajuda">O texto desta empresa em Parâmetros e Configurações &gt; Configuração do recibo. Desmarcado, o recibo sai no modelo padrão.</div>
                    </div>
                    <div class="row">
                        <div class="col-12 col-md-4" id="grupo_logo">
                            <div class="form-group">
                                <label for="logo">Logomarca da empresa</label>
                                <select id="logo" class="form-control" data-segmentos>
                                    <option value="S" selected>Com logo</option>
                                    <option value="N">Sem logo</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="vias">Vias</label>
                                <select id="vias" class="form-control" data-segmentos>
                                    <option value="1" selected>Uma via</option>
                                    <option value="2">Duas vias</option>
                                </select>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="barra-acoes">
                <button type="button" class="btn btn-outline-secondary" id="btnLimpar"><i class="fas fa-eraser mr-1"></i> Limpar</button>
                <button type="button" class="btn btn-primary" id="btnGerar"><i class="fas fa-file-pdf mr-1"></i> Gerar recibo (PDF)</button>
            </div>
        </form>
        <form id="form-pdf" method="post" action="<?= base_url('financial/receipt_issue/pdf') ?>" target="_blank" class="d-none">
            <?= csrf_field() ?>
            <input type="hidden" name="dados" id="dados_pdf">
        </form>
    </div>
</div>

<?= $this->endSection() ?>
