<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova locação', 'edit' => 'Editar contrato de locação', 'view' => 'Contrato de locação'][$method] ?? 'Contrato de locação';
// Campo de busca (cliente): texto só de leitura + botão de busca, escondido na visualização
$campoBusca = function (string $id, string $rotulo, string $placeholder, bool $obrigatorio = false, string $ajuda = '') use ($leitura) {
    $botao = $leitura ? '' : '<div class="input-group-append"><button type="button" class="btn btn-outline-secondary btn-buscar" data-campo="' . $id . '" id="btn_buscar_' . $id . '" title="Buscar"><i class="fas fa-search"></i></button></div>';
    return '<div class="form-group"><label for="' . $id . '_texto"' . ($obrigatorio ? ' class="obrigatorio"' : '') . '>' . $rotulo . '</label>'
        . '<div class="input-group"><input type="text" class="form-control campo-busca" data-campo="' . $id . '" id="' . $id . '_texto" readonly placeholder="' . $placeholder . '">'
        . '<input type="hidden" id="' . $id . '" value="0">' . $botao . '</div>'
        . ($ajuda ? '<div class="ajuda">' . $ajuda . '</div>' : '') . '</div>';
};
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
            </div>
        </div>
    </div>
</div>

<div class="content tela" data-modo="<?= esc($method) ?>" <?= bloqueio_permissao('449.12', 'data-aviso-valor_parcela') ?>>
    <div class="container-fluid">
        <form id="form-locacao" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="alert alert-warning d-none" id="aviso_situacao"></div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Contrato</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6 col-lg-4">
                            <div class="form-group">
                                <label for="filial" class="obrigatorio">Empresa</label>
                                <select class="form-control" id="filial" <?= $bloqueio ?>>
                                    <option value="">Carregando...</option>
                                </select>
                                <div class="ajuda">Só aparecem as empresas liberadas para você.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-5">
                            <?= $campoBusca('locatario', 'Locatário', 'Escolha o cliente', true) ?>
                        </div>
                        <div class="col-12 col-md-6 col-lg-3">
                            <div class="form-group">
                                <label class="d-block">Situação</label>
                                <div class="custom-control custom-switch mt-2">
                                    <input class="custom-control-input" id="ativo" type="checkbox" checked <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="ativo">Locação ativa</label>
                                </div>
                                <div class="ajuda">Para encerrar com data e motivo, use "Cancelar a locação" na listagem.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-5">
                            <?= $campoBusca('representante', 'Representante legal', 'Nenhum', false, 'Quem assina pelo locatário, quando é empresa.') ?>
                        </div>
                        <div class="col-6 col-md-4 col-lg-2">
                            <div class="form-group">
                                <label for="vigencia_inicial" class="obrigatorio">Início da vigência</label>
                                <input type="date" class="form-control" id="vigencia_inicial" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-2 col-lg-1">
                            <div class="form-group">
                                <label for="duracao">Anos</label>
                                <input type="number" class="form-control" id="duracao" min="1" max="99" step="1" inputmode="numeric" value="1" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-4 col-lg-2">
                            <div class="form-group">
                                <label for="vigencia_final" class="obrigatorio">Fim da vigência</label>
                                <input type="date" class="form-control" id="vigencia_final" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-2 col-lg-2">
                            <div class="form-group">
                                <label for="valor_multa">Multa (R$)</label>
                                <input type="number" class="form-control" id="valor_multa" min="0" step="0.01" inputmode="decimal" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12">
                            <p class="ajuda mt-n2 mb-2">Ao informar o início ou os anos, o fim é calculado (início + anos − 1 dia); o fim pode ser ajustado à mão.</p>
                        </div>
                        <div class="col-6 col-md-3 col-lg-2">
                            <div class="form-group">
                                <label for="dia_fechamento" class="obrigatorio">Dia de fechamento</label>
                                <input type="number" class="form-control" id="dia_fechamento" min="1" max="31" step="1" inputmode="numeric" <?= $bloqueio ?>>
                                <div class="ajuda">Último dia do período de cada parcela.</div>
                            </div>
                        </div>
                        <div class="col-6 col-md-3 col-lg-2">
                            <div class="form-group">
                                <label for="dia_vencimento" class="obrigatorio">Dia de vencimento</label>
                                <input type="number" class="form-control" id="dia_vencimento" min="1" max="31" step="1" inputmode="numeric" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-3">
                            <div class="form-group">
                                <label for="tipo_recebimento" class="obrigatorio">Tipo de recebimento</label>
                                <select class="form-control" id="tipo_recebimento" <?= $bloqueio ?>><option value="">Carregando...</option></select>
                                <div class="ajuda">Como o locatário paga as parcelas (boleto, depósito...).</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-3">
                            <div class="form-group">
                                <label for="indice_financeiro">Índice de reajuste</label>
                                <select class="form-control" id="indice_financeiro" <?= $bloqueio ?>><option value="0">Nenhum</option></select>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-2">
                            <div class="form-group">
                                <label for="relatorio">Modelo do contrato</label>
                                <select class="form-control" id="relatorio" <?= $bloqueio ?>><option value="0">Indefinido</option></select>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-4">
                            <div class="form-group mb-2">
                                <div class="custom-control custom-checkbox">
                                    <input class="custom-control-input" id="agrupar_boleto" type="checkbox" <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="agrupar_boleto">Agrupar os boletos do locatário</label>
                                </div>
                                <div class="custom-control custom-checkbox">
                                    <input class="custom-control-input" id="calcular_irrf" type="checkbox" checked <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="calcular_irrf">Calcular o IRRF</label>
                                </div>
                                <div class="custom-control custom-checkbox">
                                    <input class="custom-control-input" id="unificar_imoveis" type="checkbox" <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="unificar_imoveis">Faturar os imóveis juntos</label>
                                </div>
                            </div>
                        </div>
                        <?php if ($method != 'create'): ?>
                            <div class="col-6 col-md-3 col-lg-2">
                                <div class="form-group">
                                    <label>Aprovação</label>
                                    <div class="form-control-plaintext" id="data_aprovacao">—</div>
                                </div>
                            </div>
                            <div class="col-6 col-md-3 col-lg-2">
                                <div class="form-group">
                                    <label>Data de cadastro</label>
                                    <div class="form-control-plaintext" id="data_cadastro">—</div>
                                </div>
                            </div>
                            <div class="col-6 col-md-3 col-lg-2">
                                <div class="form-group">
                                    <label>Última alteração</label>
                                    <div class="form-control-plaintext" id="data_alteracao">—</div>
                                </div>
                            </div>
                        <?php endif ?>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Imóveis locados</h2></div>
                <div class="card-body pb-1">
                    <?php if (!$leitura): ?>
                        <div class="row align-items-end" id="linha_imovel">
                            <div class="col-12 col-lg-6">
                                <div class="form-group">
                                    <label for="imovel_texto">Imóvel</label>
                                    <div class="input-group">
                                        <input type="text" class="form-control" id="imovel_texto" readonly placeholder="Escolha o imóvel">
                                        <div class="input-group-append">
                                            <button type="button" class="btn btn-outline-secondary" id="btn_buscar_imovel" title="Buscar imóvel"><i class="fas fa-search"></i></button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div class="col-6 col-md-4 col-lg-3">
                                <div class="form-group">
                                    <label for="imovel_valor">Valor da locação (R$)</label>
                                    <input type="number" class="form-control" id="imovel_valor" min="0" step="0.01" inputmode="decimal">
                                </div>
                            </div>
                            <div class="col-6 col-md-4 col-lg-3">
                                <div class="form-group">
                                    <button type="button" class="btn btn-outline-primary btn-block" id="btn_adicionar_imovel"><i class="fas fa-plus mr-1"></i><span>Adicionar</span></button>
                                </div>
                            </div>
                        </div>
                        <p class="ajuda mb-2">Valor mensal do aluguel de cada imóvel. Um imóvel não pode estar em outra locação ativa no mesmo período.</p>
                    <?php endif ?>
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao mb-1" id="tabela_imoveis">
                            <thead>
                                <tr>
                                    <th>Imóvel</th>
                                    <th class="text-right">Valor da locação</th>
                                    <th>Último reajuste</th>
                                    <?php if (!$leitura): ?><th></th><?php endif ?>
                                </tr>
                            </thead>
                            <tbody></tbody>
                            <tfoot>
                                <tr>
                                    <th>Total mensal</th>
                                    <th class="text-right grid-numero" id="total_imoveis">R$ 0,00</th>
                                    <th colspan="<?= $leitura ? 1 : 2 ?>"></th>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Descontos concedidos</h2></div>
                <div class="card-body pb-1">
                    <?php if (!$leitura): ?>
                        <div class="row align-items-end" id="linha_desconto">
                            <div class="col-12 col-md-6 col-lg-3">
                                <div class="form-group">
                                    <label for="desconto_imovel">Imóvel</label>
                                    <select class="form-control" id="desconto_imovel"><option value="">Inclua os imóveis primeiro</option></select>
                                </div>
                            </div>
                            <div class="col-6 col-md-3 col-lg-2">
                                <div class="form-group">
                                    <label for="desconto_inicio">De</label>
                                    <input type="date" class="form-control" id="desconto_inicio">
                                </div>
                            </div>
                            <div class="col-6 col-md-3 col-lg-2">
                                <div class="form-group">
                                    <label for="desconto_fim">Até</label>
                                    <input type="date" class="form-control" id="desconto_fim">
                                </div>
                            </div>
                            <div class="col-6 col-md-3 col-lg-2">
                                <div class="form-group">
                                    <label for="desconto_valor">Valor mensal (R$)</label>
                                    <input type="number" class="form-control" id="desconto_valor" min="0" step="0.01" inputmode="decimal">
                                </div>
                            </div>
                            <div class="col-6 col-md-3 col-lg-1">
                                <div class="form-group">
                                    <label for="desconto_perc">ou %</label>
                                    <input type="number" class="form-control" id="desconto_perc" min="0" max="100" step="0.01" inputmode="decimal">
                                </div>
                            </div>
                            <div class="col-12 col-md-6 col-lg-2">
                                <div class="form-group">
                                    <button type="button" class="btn btn-outline-primary btn-block" id="btn_adicionar_desconto"><i class="fas fa-plus mr-1"></i>Adicionar</button>
                                </div>
                            </div>
                        </div>
                        <p class="ajuda mb-2">O desconto é mensal: cada parcela recebe a parte proporcional aos dias do seu período dentro do período do desconto. Informe o valor ou o percentual. Os períodos de desconto de um imóvel não podem se sobrepor.</p>
                    <?php endif ?>
                    <div id="lista_descontos"></div>
                </div>
            </div>

            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center" style="gap:.5rem">
                    <h2 class="card-title mr-auto">Parcelas do aluguel</h2>
                    <?php if ($leitura): ?>
                        <a <?= bloqueio_permissao('449.03') ?> href="<?= base_url('realty/leases/parcels/' . $id) ?>" class="btn btn-outline-primary btn-sm" id="btn_alterar_parcelas" title="Alterar vencimento, desconto, valor, número e tipo de recebimento das parcelas em aberto"><i class="fas fa-edit mr-1"></i> Alterar parcelas</a>
                    <?php endif ?>
                    <?php if (!$leitura): ?>
                        <button type="button" class="btn btn-outline-primary btn-sm" id="btn_calcular"><i class="fas fa-calculator mr-1"></i> Calcular parcelas</button>
                    <?php endif ?>
                </div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-6 col-md-3 col-lg-2">
                            <div class="form-group">
                                <label for="qtde_parcelas">Quantidade</label>
                                <input type="number" class="form-control" id="qtde_parcelas" min="1" max="600" step="1" inputmode="numeric" value="12" <?= $bloqueio ?>>
                                <div class="ajuda">Normalmente 12 por ano de contrato.</div>
                            </div>
                        </div>
                    </div>
                    <div class="alert alert-warning d-none" id="aviso_recalcular"><i class="fas fa-exclamation-triangle mr-1"></i> <span></span></div>
                    <div id="avisos_calculo"></div>
                    <div id="lista_parcelas"><p class="text-muted mb-2">Inclua os imóveis, informe a vigência e os dias e clique em "Calcular parcelas".</p></div>
                    <p class="ajuda mb-2">Parcelas faturadas ou em prévia ficam travadas: o cálculo só refaz as que estão em aberto.</p>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">13º salário (décimo terceiro aluguel)</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <div class="custom-control custom-switch mt-md-4">
                                    <input class="custom-control-input" id="calcular_13" type="checkbox" checked <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="calcular_13">Cobrar o 13º aluguel</label>
                                </div>
                            </div>
                        </div>
                        <div class="col-6 col-md-4">
                            <div class="form-group">
                                <label for="taxa_repasse_13">% repassada ao proprietário</label>
                                <input type="number" class="form-control" id="taxa_repasse_13" min="0" max="100" step="0.01" inputmode="decimal" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-4">
                            <div class="form-group">
                                <label for="fatur_loja_decimo">Faturamento da loja no 13º</label>
                                <select class="form-control" id="fatur_loja_decimo" data-segmentos <?= $bloqueio ?>>
                                    <option value="S">Simples</option>
                                    <option value="D">Dobrado</option>
                                </select>
                            </div>
                        </div>
                    </div>
                    <p class="ajuda mb-2">O 13º é calculado junto com as parcelas: vence em janeiro, com o valor da parcela de janeiro.</p>
                    <div id="lista_decimos"></div>
                </div>
            </div>

            <div class="secoes-recolhiveis">
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_fiadores" role="button" aria-expanded="true" aria-controls="secao_fiadores">
                            <span>Fiadores <small class="d-none d-md-inline">· garantia do contrato e bens apresentados</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_fiadores" class="collapse show">
                        <div class="card-body pb-1">
                            <div class="row">
                                <div class="col-12 col-lg-6">
                                    <?= $campoBusca('fiador1', 'Fiador 1', 'Nenhum') ?>
                                    <div class="form-group">
                                        <label for="bens_fiador1">Bens e garantias do fiador 1</label>
                                        <textarea class="form-control" id="bens_fiador1" rows="3" maxlength="5000" <?= $bloqueio ?>></textarea>
                                    </div>
                                </div>
                                <div class="col-12 col-lg-6">
                                    <?= $campoBusca('fiador2', 'Fiador 2', 'Nenhum') ?>
                                    <div class="form-group">
                                        <label for="bens_fiador2">Bens e garantias do fiador 2</label>
                                        <textarea class="form-control" id="bens_fiador2" rows="3" maxlength="5000" <?= $bloqueio ?>></textarea>
                                    </div>
                                </div>
                            </div>
                            <p class="ajuda mb-2">O fiador não pode ser o próprio locatário, e os dois fiadores devem ser pessoas diferentes. Os bens são pedidos quando há fiador.</p>
                        </div>
                    </div>
                </div>
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_loja" role="button" aria-expanded="false" aria-controls="secao_loja" class="collapsed">
                            <span>Faturamento da loja <small class="d-none d-md-inline">· aluguel sobre o faturamento do locatário</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_loja" class="collapse">
                        <div class="card-body pb-1">
                            <div class="row">
                                <div class="col-12 col-md-4">
                                    <div class="form-group">
                                        <label for="valor_minimo_fatur">Faturamento mínimo (R$)</label>
                                        <input type="number" class="form-control" id="valor_minimo_fatur" min="0" step="0.01" inputmode="decimal" <?= $bloqueio ?>>
                                    </div>
                                </div>
                                <div class="col-6 col-md-4">
                                    <div class="form-group">
                                        <label for="perc_fatur">% sobre o faturamento</label>
                                        <input type="number" class="form-control" id="perc_fatur" min="0" max="100" step="0.01" inputmode="decimal" <?= $bloqueio ?>>
                                    </div>
                                </div>
                                <div class="col-6 col-md-4">
                                    <div class="form-group">
                                        <label for="data_carencia_fatur">Carência até</label>
                                        <input type="date" class="form-control" id="data_carencia_fatur" <?= $bloqueio ?>>
                                        <div class="ajuda">Dentro da vigência.</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_res_sperata" role="button" aria-expanded="false" aria-controls="secao_res_sperata" class="collapsed">
                            <span>Res Sperata <span class="badge badge-light border ml-1" id="qtd_luvas">0</span> <small class="d-none d-md-inline">· luvas pagas pelo ponto comercial</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_res_sperata" class="collapse">
                        <div class="card-body pb-1">
                            <p class="mb-2">Valor da Res Sperata: <b id="valor_res_sperata">R$ 0,00</b></p>
                            <div id="lista_luvas"></div>
                            <p class="ajuda mt-2 mb-2">Nesta versão do Maestria ERP a Res Sperata é só consultada; para gerar, alterar ou estornar as parcelas use o SAX desktop.</p>
                        </div>
                    </div>
                </div>
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_anexos" role="button" aria-expanded="true" aria-controls="secao_anexos">
                            <span>Anexos <span class="badge badge-light border ml-1" id="qtd_anexos">0</span> <small class="d-none d-md-inline">· contrato assinado, documentos do locatário e dos fiadores</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_anexos" class="collapse show">
                        <div class="card-body pb-1">
                            <?php if (!$leitura): ?>
                                <div class="row align-items-end">
                                    <div class="col-12 col-md-5">
                                        <div class="form-group">
                                            <label for="anexo_descricao">Descrição</label>
                                            <input type="text" class="form-control" id="anexo_descricao" maxlength="50" placeholder="Ex.: Contrato assinado, RG do fiador">
                                        </div>
                                    </div>
                                    <div class="col-12 col-md-5">
                                        <div class="form-group">
                                            <label for="anexo_arquivo">Arquivo</label>
                                            <input type="file" class="form-control-file" id="anexo_arquivo" accept=".jpg,.jpeg,.pdf,image/jpeg,application/pdf">
                                        </div>
                                    </div>
                                    <div class="col-12 col-md-2">
                                        <div class="form-group">
                                            <button type="button" class="btn btn-outline-primary btn-block" id="btn_adicionar_anexo"><i class="fas fa-paperclip mr-1"></i>Anexar</button>
                                        </div>
                                    </div>
                                </div>
                                <p class="ajuda mb-2">JPG, JPEG ou PDF de até 1,5 MB. O arquivo só é gravado ao salvar o contrato.</p>
                            <?php endif ?>
                            <div id="lista_anexos"></div>
                            <div id="previa_anexo" class="mt-2 d-none text-center"></div>
                        </div>
                    </div>
                </div>
                <?php if ($method != 'create'): ?>
                    <div class="card">
                        <div class="card-header">
                            <a data-toggle="collapse" href="#secao_observacoes" role="button" aria-expanded="false" aria-controls="secao_observacoes" class="collapsed">
                                <span>Histórico de observações <span class="badge badge-light border ml-1" id="qtd_observacoes">…</span> <small class="d-none d-md-inline">· aprovação, cancelamento e observações registradas</small></span>
                                <i class="fas fa-angle-down"></i>
                            </a>
                        </div>
                        <div id="secao_observacoes" class="collapse">
                            <div class="card-body" id="lista_observacoes"><p class="text-muted mb-0">Carregando...</p></div>
                        </div>
                    </div>
                    <?= $this->include('includes/historico_alteracoes') ?>
                <?php endif ?>
            </div>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('realty/leases') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('449.03') ?> href="<?= base_url('realty/leases/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('realty/leases') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
