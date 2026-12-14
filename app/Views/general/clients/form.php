<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo cliente', 'edit' => 'Editar cliente', 'view' => 'Cliente'][$method] ?? 'Cliente';

/** Campo escolhido pela busca padrão: código oculto + texto + botões de buscar e remover. */
$busca = function (string $campo, string $rotulo, string $placeholder, string $ajuda = '', string $permissao = '') use ($leitura) {
    $botoes = $leitura ? '' : '<div class="input-group-append">'
        . '<button type="button" class="btn btn-outline-secondary btn-buscar" data-campo="' . $campo . '" title="Buscar"><i class="fas fa-search"></i></button>'
        . '<button type="button" class="btn btn-outline-secondary btn-limpar" data-campo="' . $campo . '" title="Remover seleção"><i class="fas fa-times"></i></button>'
        . '</div>';
    return '<div class="form-group"' . ($permissao ? ' data-permissao="' . $permissao . '"' : '') . '>'
        . '<label for="' . $campo . '_texto">' . esc($rotulo) . '</label>'
        . '<input type="hidden" id="' . $campo . '" name="' . $campo . '" value="0">'
        . '<div class="input-group"><input type="text" class="form-control campo-busca" id="' . $campo . '_texto" data-campo="' . $campo . '" readonly placeholder="' . esc($placeholder, 'attr') . '"' . ($leitura ? ' disabled' : '') . '>' . $botoes . '</div>'
        . ($ajuda ? '<div class="ajuda">' . esc($ajuda) . '</div>' : '')
        . '</div>';
};

/** Campo de texto/número/data com rótulo e dica opcional. */
$entrada = function (string $campo, string $rotulo, string $classe, string $attrs = '', string $ajuda = '', string $tipo = 'text') use ($bloqueio) {
    return '<div class="' . $classe . '"><div class="form-group">'
        . '<label for="' . $campo . '">' . $rotulo . '</label>'
        . '<input type="' . $tipo . '" class="form-control" id="' . $campo . '" name="' . $campo . '" autocomplete="off" ' . $attrs . ' ' . $bloqueio . '>'
        . ($ajuda ? '<div class="ajuda">' . $ajuda . '</div>' : '')
        . '</div></div>';
};
/** Lista de opções (valor => texto) com rótulo e dica opcional. */
$lista = function (string $campo, string $rotulo, array $opcoes, string $classe, string $ajuda = '') use ($bloqueio) {
    $html = '';
    foreach ($opcoes as $valor => $texto) {
        $html .= '<option value="' . esc((string) $valor, 'attr') . '">' . esc($texto) . '</option>';
    }
    return '<div class="' . $classe . '"><div class="form-group">'
        . '<label for="' . $campo . '">' . $rotulo . '</label>'
        . '<select class="form-control" id="' . $campo . '" name="' . $campo . '" ' . $bloqueio . '>' . $html . '</select>'
        . ($ajuda ? '<div class="ajuda">' . $ajuda . '</div>' : '')
        . '</div></div>';
};
$simNao = ['N' => 'Não', 'S' => 'Sim'];
/** Endereço de entrega (_e) ou cobrança (_c): mesmos campos do principal, com busca pelo CEP e cópia do principal. */
$endereco = function (string $s) use ($bloqueio, $leitura, $estados, $entrada) {
    $ufs = '<option value=""></option>';
    foreach ($estados as $sigla => $nome) {
        $ufs .= '<option value="' . esc($sigla) . '">' . esc($sigla) . '</option>';
    }
    $ufs .= '<option value="EX">EX</option>';
    return '<div class="row">'
        . '<div class="col-12 col-md-3"><div class="form-group"><label for="cep_' . $s . '">CEP</label><div class="input-group">'
        . '<input type="text" class="form-control campo-cep" id="cep_' . $s . '" name="cep_' . $s . '" data-sufixo="_' . $s . '" inputmode="numeric" maxlength="9" autocomplete="off" ' . $bloqueio . '>'
        . ($leitura ? '' : '<div class="input-group-append"><button type="button" class="btn btn-outline-secondary btn-cep" data-sufixo="_' . $s . '" title="Buscar endereço pelo CEP"><i class="fas fa-search"></i></button></div>')
        . '</div></div></div>'
        . $entrada('endereco_' . $s, 'Endereço', 'col-12 col-md-7', 'maxlength="100"')
        . $entrada('numero_' . $s, 'Número', 'col-4 col-md-2', 'maxlength="10"')
        . $entrada('complemento_' . $s, 'Complemento', 'col-8 col-md-5', 'maxlength="255"')
        . $entrada('bairro_' . $s, 'Bairro', 'col-12 col-md-7', 'maxlength="100"')
        . $entrada('cidade_' . $s, 'Cidade', 'col-8 col-md-5', 'maxlength="50"')
        . '<div class="col-4 col-md-2"><div class="form-group"><label for="estado_' . $s . '">UF</label><select class="form-control" id="estado_' . $s . '" name="estado_' . $s . '" ' . $bloqueio . '>' . $ufs . '</select></div></div>'
        . $entrada('codigo_ibge_' . $s, 'Código IBGE', 'col-6 col-md-2', 'inputmode="numeric" maxlength="7"')
        . $entrada('pais_' . $s, 'País (código)', 'col-6 col-md-3', 'maxlength="4"')
        . $entrada('email_' . $s, 'E-mail', 'col-12 col-md-5', 'maxlength="500"', 'Separe vários e-mails com ponto e vírgula.')
        . '</div>';
};
/** Lista vinculada (formas, tipos, tabelas, atividades): itens desenhados no JS e escolha de um item para incluir. */
$vinculos = function (string $nome, string $rotulo, string $ajuda, bool $comPadrao = true) use ($leitura) {
    return '<div class="col-12 col-lg-4"><div class="form-group lista-vinculo" data-lista="' . $nome . '">'
        . '<label id="rotulo_' . $nome . '">' . $rotulo . '</label>'
        . '<div class="border rounded"><table class="table table-sm mb-0"><tbody id="lista_' . $nome . '"></tbody></table></div>'
        . ($leitura ? '' : '<div class="input-group input-group-sm mt-2"><select class="form-control form-control-sm" id="incluir_' . $nome . '" aria-label="Incluir em ' . esc($rotulo, 'attr') . '"><option value="">Incluir…</option></select>'
            . '<div class="input-group-append"><button type="button" class="btn btn-outline-primary btn-incluir-vinculo" data-lista="' . $nome . '"><i class="fas fa-plus"></i></button></div></div>')
        . '<div class="ajuda">' . $ajuda . ($comPadrao && !$leitura ? ' Marque a opção padrão em <i class="far fa-dot-circle"></i>.' : '') . '</div>'
        . '</div></div>';
};
// Dados adicionais (condições comerciais, CRM, dados pessoais, referências, Serasa...): trechos em $adicionais
include __DIR__ . '/form_dados_adicionais.php';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?> <small class="text-muted" id="titulo_codigo"></small></h1>
            </div>
            <div class="custom-control custom-switch">
                <input type="checkbox" class="custom-control-input" id="ativo" name="ativo" checked <?= $bloqueio ?>>
                <label class="custom-control-label" for="ativo">Cliente ativo</label>
            </div>
        </div>
    </div>
</div>

<div class="content tela"
    data-pode-vendedor="<?= has_permission('001.14') ? 1 : 0 ?>"
    data-pode-documento="<?= has_permission('001.15') ? 1 : 0 ?>"
    data-pode-rede="<?= has_permission('001.35') ? 1 : 0 ?>"
    data-pode-contatos="<?= has_permission('001.06') ? 1 : 0 ?>"
    <?= bloqueio_permissao('001.14', 'data-aviso-vendedor') ?>
    <?= bloqueio_permissao('001.15', 'data-aviso-documento') ?>
    <?= bloqueio_permissao('001.35', 'data-aviso-rede') ?>
    <?= bloqueio_permissao('001.06', 'data-aviso-contatos') ?>
    <?= bloqueio_permissao('001.23', 'data-aviso-avalistas') ?>
    <?= bloqueio_permissao('001.12', 'data-aviso-descontos') ?>
    <?= bloqueio_permissao('001.25', 'data-aviso-recadastro') ?>
    <?= bloqueio_permissao('001.37', 'data-aviso-desconto-financeiro') ?>
    <?= bloqueio_permissao('482.08', 'data-aviso-ult-contato') ?>
    <?= bloqueio_permissao('001.21', 'data-aviso-credito') ?>>
    <div class="container-fluid">
        <form id="form-cliente" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <!-- Identificação -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Identificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-3">
                            <div class="form-group">
                                <label class="obrigatorio">Tipo de pessoa</label>
                                <div>
                                    <div class="custom-control custom-radio custom-control-inline">
                                        <input type="radio" id="tipo_j" name="tipo" value="J" class="custom-control-input" checked <?= $bloqueio ?>>
                                        <label class="custom-control-label" for="tipo_j">Jurídica</label>
                                    </div>
                                    <div class="custom-control custom-radio custom-control-inline">
                                        <input type="radio" id="tipo_f" name="tipo" value="F" class="custom-control-input" <?= $bloqueio ?>>
                                        <label class="custom-control-label" for="tipo_f">Física</label>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="doc" class="obrigatorio"><span class="rotulo-pj">CNPJ</span><span class="rotulo-pf d-none">CPF</span></label>
                                <div class="input-group">
                                    <input type="text" class="form-control" id="doc" name="doc" inputmode="numeric" autocomplete="off" maxlength="18" <?= $bloqueio ?>>
                                    <?php if (!$leitura): ?>
                                        <div class="input-group-append rotulo-pj">
                                            <button type="button" class="btn btn-outline-secondary" id="btn_receita" title="Consultar CNPJ na Receita"><i class="fas fa-search mr-1"></i> Receita</button>
                                        </div>
                                    <?php endif ?>
                                </div>
                                <div class="campo-alerta" id="doc_alerta"></div>
                            </div>
                        </div>
                        <div class="col-12 col-md-5">
                            <div class="form-group">
                                <label for="rg"><span class="rotulo-pj">Inscrição estadual</span><span class="rotulo-pf d-none">RG</span></label>
                                <input type="text" class="form-control" id="rg" name="rg" maxlength="20" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda rotulo-pj">Deixe "ISENTO" quando o cliente não tiver inscrição.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-7">
                            <div class="form-group">
                                <label for="nome" class="obrigatorio"><span class="rotulo-pj">Razão social</span><span class="rotulo-pf d-none">Nome</span></label>
                                <input type="text" class="form-control" id="nome" name="nome" maxlength="100" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-md-5">
                            <div class="form-group">
                                <label for="apelido"><span class="rotulo-pj">Nome fantasia</span><span class="rotulo-pf d-none">Apelido</span></label>
                                <input type="text" class="form-control" id="apelido" name="apelido" maxlength="100" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Fiscal -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Fiscal</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <?= $lista('consumidor_final', 'Consumidor final', $simNao, 'col-6 col-md-3 col-xl-2', 'Não contribuinte que compra para uso próprio.') ?>
                        <?= $lista('contrib', 'Contribuinte de ICMS', $simNao, 'col-6 col-md-3 col-xl-2') ?>
                        <?= $lista('ativ_empr', 'Tipo de empresa', ['U' => 'Outro', 'D' => 'Distribuidora', 'I' => 'Indústria', 'R' => 'Revendedora', 'P' => 'Prestadora de serviços', 'O' => 'O.N.G.', 'M' => 'Órgão público municipal', 'E' => 'Órgão público estadual', 'F' => 'Órgão público federal'], 'col-12 col-md-6 col-xl-3') ?>
                        <?= $lista('atac_varejo', 'Atacado/varejo', ['V' => 'Varejo', 'A' => 'Atacado'], 'col-6 col-md-3 col-xl-2') ?>
                        <?= $lista('regime_tribut', 'Regime tributário', ['N' => 'Normal', 'S' => 'Simples Nacional', 'SE' => 'Simples Nacional (excesso de sublimite)'], 'col-6 col-md-5 col-xl-3') ?>
                        <?= $adicionais['simples'] ?>
                        <?= $entrada('data_nasc', '<span class="rotulo-pj">Data de fundação</span><span class="rotulo-pf d-none">Data de nascimento</span>', 'col-6 col-md-4 col-xl-2', '', '', 'date') ?>
                        <?= $entrada('cmc', 'Inscrição municipal', 'col-6 col-md-4 col-xl-3', 'maxlength="15"') ?>
                        <?= $entrada('suframa', 'Inscrição SUFRAMA', 'col-6 col-md-4 col-xl-2', 'maxlength="9"') ?>
                        <?= $lista('estrangeiro', 'Estrangeiro', $simNao, 'col-6 col-md-3 col-xl-2') ?>
                        <?= $lista('indicador_presenca', 'Indicador de presença (NF-e)', ['-1' => 'Padrão da empresa', '0' => '0 - Não se aplica', '1' => '1 - Operação presencial', '2' => '2 - Não presencial, pela internet', '3' => '3 - Não presencial, teleatendimento', '4' => '4 - NFC-e com entrega a domicílio', '5' => '5 - Presencial, fora do estabelecimento', '6' => '9 - Não presencial, outros'], 'col-12 col-md-6 col-xl-4') ?>
                        <?= $lista('frete', 'Modalidade do frete', ['' => 'Nenhuma', 'C' => 'Por conta do emitente (CIF)', 'F' => 'Por conta do destinatário (FOB)', 'T' => 'Por conta de terceiros', 'R' => 'Próprio remetente', 'D' => 'Próprio destinatário', 'S' => 'Sem frete'], 'col-12 col-md-6 col-xl-4', 'Sugerida nas vendas e na NF-e deste cliente.') ?>
                        <?= $adicionais['fiscal'] ?>
                    </div>
                </div>
            </div>

            <!-- Contato -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Contato</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="telefone">Telefone comercial</label>
                                <input type="tel" class="form-control campo-telefone" id="telefone" name="telefone" maxlength="15" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-4">
                            <div class="form-group">
                                <label for="celular">Celular</label>
                                <input type="tel" class="form-control campo-telefone" id="celular" name="celular" maxlength="15" autocomplete="off" <?= $bloqueio ?>>
                                <div class="custom-control custom-checkbox mt-1">
                                    <input type="checkbox" class="custom-control-input" id="nao_receber_whatsapp" <?= $bloqueio ?>>
                                    <label class="custom-control-label small" for="nao_receber_whatsapp">Não receber mensagens por WhatsApp</label>
                                </div>
                                <div class="campo-alerta d-none" id="aviso_nao_receber_whatsapp">O cliente não recebe cobranças, boletos, pedidos nem avisos pelo WhatsApp (MaestriaTech Chat), nem os automáticos.</div>
                            </div>
                        </div>
                        <div class="col-6 col-md-4">
                            <div class="form-group">
                                <label for="telefone_res">Telefone residencial</label>
                                <input type="tel" class="form-control campo-telefone" id="telefone_res" name="telefone_res" maxlength="15" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="email">E-mail</label>
                                <input type="email" class="form-control text-lowercase" id="email" name="email" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="email_fiscal">E-mail fiscal (NF-e)</label>
                                <input type="text" class="form-control text-lowercase" id="email_fiscal" name="email_fiscal" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Recebe o XML e o DANFE. Separe vários e-mails com ponto e vírgula.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="site">Site</label>
                                <input type="text" class="form-control text-lowercase" id="site" name="site" maxlength="50" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <?= $adicionais['contato'] ?>
                    </div>
                </div>
            </div>

            <!-- Endereço -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Endereço</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-3">
                            <div class="form-group">
                                <label for="cep">CEP</label>
                                <div class="input-group">
                                    <input type="text" class="form-control" id="cep" name="cep" inputmode="numeric" maxlength="9" autocomplete="off" <?= $bloqueio ?>>
                                    <?php if (!$leitura): ?>
                                        <div class="input-group-append">
                                            <button type="button" class="btn btn-outline-secondary" id="btn_cep" title="Buscar endereço pelo CEP"><i class="fas fa-search"></i></button>
                                        </div>
                                    <?php endif ?>
                                </div>
                            </div>
                        </div>
                        <div class="col-12 col-md-7">
                            <div class="form-group">
                                <label for="endereco">Endereço</label>
                                <input type="text" class="form-control" id="endereco" name="endereco" maxlength="100" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-4 col-md-2">
                            <div class="form-group">
                                <label for="numero">Número</label>
                                <input type="text" class="form-control" id="numero" name="numero" maxlength="10" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-8 col-md-5">
                            <div class="form-group">
                                <label for="complemento">Complemento</label>
                                <input type="text" class="form-control" id="complemento" name="complemento" maxlength="100" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-md-7">
                            <div class="form-group">
                                <label for="bairro">Bairro</label>
                                <input type="text" class="form-control" id="bairro" name="bairro" maxlength="50" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-8 col-md-5">
                            <div class="form-group">
                                <label for="cidade">Cidade</label>
                                <input type="text" class="form-control" id="cidade" name="cidade" maxlength="50" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-4 col-md-2">
                            <div class="form-group">
                                <label for="estado">UF</label>
                                <select class="form-control" id="estado" name="estado" <?= $bloqueio ?>>
                                    <option value=""></option>
                                    <?php foreach ($estados as $sigla => $nome): ?>
                                        <option value="<?= esc($sigla) ?>"><?= esc($sigla) ?></option>
                                    <?php endforeach ?>
                                    <option value="EX">EX</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-6 col-md-2">
                            <div class="form-group">
                                <label for="codigo_ibge">Código IBGE</label>
                                <input type="text" class="form-control" id="codigo_ibge" name="codigo_ibge" inputmode="numeric" maxlength="7" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="pais">País (código)</label>
                                <input type="text" class="form-control" id="pais" name="pais" maxlength="50" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">1058 = Brasil.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Endereço de entrega -->
            <div class="card">
                <div class="card-header d-flex align-items-center">
                    <h2 class="card-title">Endereço de entrega</h2>
                    <?php if (!$leitura): ?>
                        <button type="button" class="btn btn-sm btn-outline-secondary ml-auto btn-copiar-endereco" data-sufixo="_e"><i class="fas fa-copy mr-1"></i> Copiar do endereço principal</button>
                    <?php endif ?>
                </div>
                <div class="card-body pb-1">
                    <p class="ajuda mt-0">Deixe em branco quando a entrega for no endereço principal.</p>
                    <?= $endereco('e') ?>
                    <div class="row">
                        <?= $entrada('janela_inicio', 'Janela de entrega: início', 'col-6 col-md-3', '', '', 'time') ?>
                        <?= $entrada('janela_fim', 'Janela de entrega: término', 'col-6 col-md-3', '', '', 'time') ?>
                    </div>
                </div>
            </div>

            <!-- Comercial -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Comercial</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6"><?= $busca('vendedor_id', 'Vendedor', 'Sem vendedor', 'Alterar o vendedor exige a permissão Alterar vendedor (001.14).') ?></div>
                        <div class="col-12 col-md-6"><?= $busca('rede_grupo_id', 'Rede/grupo', 'Sem rede/grupo', 'Alterar a rede/grupo exige a permissão 001.35.') ?></div>
                        <div class="col-12 col-md-6"><?= $busca('transportadora_id', 'Transportadora', 'Sem transportadora') ?></div>
                        <?= $entrada('dia_venc_padrao', 'Dia de vencimento', 'col-6 col-md-3', 'inputmode="numeric" min="0" max="31"', 'Dia do mês sugerido para os vencimentos. 0 = sem dia fixo.', 'number') ?>
                        <div class="col-12">
                            <div class="form-group">
                                <label>Sub-regiões</label>
                                <div id="lista_subregioes" class="d-flex flex-wrap align-items-center" style="gap:.4rem">
                                    <span class="text-muted" id="subregioes_vazio">Nenhuma sub-região.</span>
                                </div>
                                <?php if (!$leitura): ?>
                                    <button type="button" class="btn btn-sm btn-outline-secondary mt-2" id="btn_add_subregiao"><i class="fas fa-plus mr-1"></i> Adicionar sub-região</button>
                                <?php endif ?>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Condições de venda -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Condições de venda</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <?= $vinculos('formas', 'Formas de pagamento', 'As formas que o cliente pode usar nas vendas.') ?>
                        <?= $vinculos('tipos', 'Tipos de recebimento', 'Boleto, cartão, depósito… aceitos para o cliente.') ?>
                        <?= $vinculos('tabelas', 'Tabelas de preço', 'Tabelas de preço que o cliente pode usar.') ?>
                    </div>
                </div>
            </div>

            <!-- Crédito e bloqueio -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Crédito e bloqueio</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <?= $entrada('limite_credito', 'Limite de crédito (R$)', 'col-6 col-md-3', 'inputmode="decimal" min="0" step="0.01"', 'Alterar exige a permissão 001.21.', 'number') ?>
                        <?= $entrada('dias_bloqueio', 'Dias para bloqueio financeiro', 'col-6 col-md-3', 'inputmode="numeric" min="0"', 'Atraso, em dias, que bloqueia novas vendas. 0 = usa a regra da empresa.', 'number') ?>
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label class="d-block">Bloqueado</label>
                                <div class="custom-control custom-switch">
                                    <input type="checkbox" class="custom-control-input" id="bloqueado" name="bloqueado" <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="bloqueado">Cliente bloqueado para vendas</label>
                                </div>
                                <textarea class="form-control mt-2 d-none" id="bloq_motivo" name="bloq_motivo" rows="2" maxlength="5000" placeholder="Motivo do bloqueio" <?= $bloqueio ?>></textarea>
                                <div class="ajuda">O motivo aparece para quem tentar vender para o cliente (também no Força de Vendas).</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <?= $adicionais['comercial'] ?>

            <!-- Cobrança e atividades (recolhidos: pouco usados) -->
            <div class="secoes-recolhiveis mb-3">
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_cobranca" role="button" aria-expanded="false" aria-controls="secao_cobranca">
                            <span>Endereço de cobrança <small class="d-none d-md-inline">· quando a cobrança vai para outro endereço</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_cobranca" class="collapse">
                        <div class="card-body pb-1">
                            <?php if (!$leitura): ?>
                                <button type="button" class="btn btn-sm btn-outline-secondary mb-3 btn-copiar-endereco" data-sufixo="_c"><i class="fas fa-copy mr-1"></i> Copiar do endereço principal</button>
                            <?php endif ?>
                            <?= $endereco('c') ?>
                        </div>
                    </div>
                </div>
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_atividades" role="button" aria-expanded="false" aria-controls="secao_atividades">
                            <span>Atividades / CNAE <small class="d-none d-md-inline">· ramos de atuação do cliente</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_atividades" class="collapse">
                        <div class="card-body pb-1">
                            <div class="d-flex flex-wrap align-items-center" id="lista_atividades" style="gap:.4rem">
                                <span class="text-muted" id="atividades_vazio">Nenhuma atividade.</span>
                            </div>
                            <?php if (!$leitura): ?>
                                <button type="button" class="btn btn-sm btn-outline-secondary mt-2 mb-3" id="btn_add_atividade"><i class="fas fa-plus mr-1"></i> Adicionar atividade</button>
                            <?php endif ?>
                        </div>
                    </div>
                </div>
                <?= $this->include('general/clients/form_listas') ?>
            </div>

            <?= $adicionais['recolhiveis'] ?>

            <!-- Contatos -->
            <div class="card">
                <div class="card-header d-flex align-items-center">
                    <h2 class="card-title">Contatos</h2>
                    <?php if (!$leitura): ?>
                        <button type="button" class="btn btn-sm btn-outline-primary ml-auto" id="btn_add_contato"><i class="fas fa-plus mr-1"></i> Adicionar contato</button>
                    <?php endif ?>
                </div>
                <div class="card-body pb-1">
                    <p class="text-muted mb-2" id="contatos_vazio">Nenhum contato cadastrado.</p>
                    <div id="lista_contatos"></div>
                    <?php if (!$leitura): ?>
                        <p class="ajuda">Incluir, alterar ou remover contatos exige a permissão Contatos (001.06).</p>
                    <?php endif ?>
                </div>
            </div>

            <?= $this->include('includes/campo_projuris') ?>

            <?= $this->include('general/clients/form_arquivos') ?>

            <?php if ($method != 'create'): ?>
                <div class="secoes-recolhiveis">
                    <!-- Todas as informações (somente leitura) -->
                    <div class="card">
                        <div class="card-header">
                            <a data-toggle="collapse" href="#secao_informacoes" role="button" aria-expanded="false" aria-controls="secao_informacoes">
                                <span>Todas as informações <small class="d-none d-md-inline">· crédito, fiscal, cobrança, entrega e demais (somente consulta)</small></span>
                                <i class="fas fa-angle-down"></i>
                            </a>
                        </div>
                        <div id="secao_informacoes" class="collapse">
                            <div class="card-body">
                                <div class="campo-busca-icone mb-3" style="max-width:420px">
                                    <i class="fas fa-search" aria-hidden="true"></i>
                                    <input type="search" id="busca_informacao" class="form-control" autocomplete="off" placeholder="Buscar informação">
                                </div>
                                <p class="text-muted mb-0" id="informacoes_status">Carregando...</p>
                                <div id="lista_informacoes"></div>
                            </div>
                        </div>
                    </div>
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/clients') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <button type="button" id="btn_empresa" class="btn btn-outline-secondary d-none" <?= bloqueio_permissao('001.03') ?>><i class="fas fa-building mr-1"></i> Transformar em empresa</button>
                    <a <?= bloqueio_permissao('001.03') ?> href="<?= base_url('general/clients/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/clients') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
