<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['edit' => 'Editar empresa', 'view' => 'Empresa'][$method] ?? 'Empresa';
$opcoes = function (array $lista, string $vazio = '') {
    $html = $vazio !== '' ? '<option value="">' . esc($vazio) . '</option>' : '';
    foreach ($lista as $valor => $nome) {
        $html .= '<option value="' . esc((string) $valor, 'attr') . '">' . esc($nome) . '</option>';
    }
    return $html;
};
$ufs = $opcoes(array_combine(array_keys($estados), array_keys($estados)), 'Selecione');
/** Campo de texto padrão da tela. */
$campo = function (string $id, string $rotulo, array $o = []) use ($bloqueio) {
    $attrs = ($o['max'] ?? null) ? ' maxlength="' . $o['max'] . '"' : '';
    $attrs .= ($o['tipo'] ?? '') === 'email' ? ' type="email"' : ' type="text"';
    $attrs .= isset($o['modo']) ? ' inputmode="' . $o['modo'] . '"' : '';
    $attrs .= isset($o['placeholder']) ? ' placeholder="' . esc($o['placeholder'], 'attr') . '"' : '';
    return '<div class="form-group"><label for="' . $id . '"' . (!empty($o['obrigatorio']) ? ' class="obrigatorio"' : '') . '>' . esc($rotulo) . '</label>'
        . '<input class="form-control" id="' . $id . '" name="' . $id . '" autocomplete="off"' . $attrs . ' ' . (!empty($o['leitura']) ? 'readonly' : $bloqueio) . '>'
        . (!empty($o['ajuda']) ? '<div class="ajuda">' . $o['ajuda'] . '</div>' : '') . '</div>';
};
$decimais = function (string $id, string $rotulo, int $minimo) use ($bloqueio) {
    $html = '';
    for ($i = $minimo; $i <= 7; $i++) {
        $html .= '<option value="' . $i . '">' . ($i ? '9.999,' . str_repeat('0', $i) : '9.999') . '</option>';
    }
    return '<div class="form-group"><label for="' . $id . '">' . esc($rotulo) . '</label><select class="form-control" id="' . $id . '" name="' . $id . '" ' . $bloqueio . '>' . $html . '</select></div>';
};
$recolhivel = function (string $id, string $titulo, string $resumo) {
    return '<div class="card-header"><a data-toggle="collapse" href="#' . $id . '" role="button" aria-expanded="false" aria-controls="' . $id . '">'
        . '<span>' . esc($titulo) . ' <small class="d-none d-md-inline">· ' . esc($resumo) . '</small></span><i class="fas fa-angle-down"></i></a></div>';
};
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?> <small class="text-muted">nº <?= esc($id) ?></small> <span id="selos_empresa"></span></h1>
            </div>
        </div>
    </div>
</div>

<div class="content tela" data-supervisor="<?= $permissoes['supervisor'] ? 1 : 0 ?>">
    <div class="container-fluid">
        <form id="form-empresa" novalidate onsubmit="return false">
            <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">

            <!-- Identificação -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Identificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6"><?= $campo('razao_social', 'Razão social', ['obrigatorio' => true, 'max' => 50]) ?></div>
                        <div class="col-12 col-md-6"><?= $campo('nome_fantasia', 'Nome fantasia', ['obrigatorio' => true, 'max' => 50]) ?></div>
                        <div class="col-6 col-md-3"><?= $campo('nome_reduz', 'Nome reduzido', ['obrigatorio' => true, 'max' => 15, 'ajuda' => 'Até 15 letras; aparece nas listas e relatórios curtos.']) ?></div>
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="ativ_empr">Tipo da empresa</label>
                                <select class="form-control" id="ativ_empr" name="ativ_empr" <?= $bloqueio ?>><?= $opcoes($atividades) ?></select>
                            </div>
                        </div>
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="situacao">Situação</label>
                                <select class="form-control" id="situacao" name="situacao" <?= $leitura || !$permissoes['supervisor'] ? 'disabled' : '' ?>>
                                    <option value="A">Ativa</option>
                                    <option value="I">Inativa</option>
                                </select>
                                <div class="ajuda"><?= $permissoes['supervisor'] ? 'Empresa inativa deixa de aparecer nas telas e no login.' : 'Só um supervisor ativa ou inativa a empresa.' ?></div>
                            </div>
                        </div>
                        <div class="col-6 col-md-3"><?= $campo('data_cadastro_texto', 'Cadastro', ['leitura' => true]) ?></div>
                    </div>
                </div>
            </div>

            <!-- Fiscal -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Fiscal</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-4"><?= $campo('cnpj', 'CNPJ', ['leitura' => true, 'ajuda' => 'O CNPJ não é alterado pelo Maestria ERP: ele define a empresa usada no login e sai em notas, boletos e relatórios. Para trocar, fale com o suporte da MaestriaTech.']) ?></div>
                        <div class="col-6 col-md-4"><?= $campo('inscricao', 'Inscrição estadual', ['obrigatorio' => true, 'max' => 20, 'ajuda' => 'Ou ISENTO. Para contribuinte de ICMS, conferida pelas regras da UF.']) ?></div>
                        <div class="col-6 col-md-4"><?= $campo('cmc', 'Inscrição municipal', ['obrigatorio' => true, 'max' => 20]) ?></div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label class="d-block">Contribuinte de ICMS</label>
                                <div class="custom-control custom-switch mt-2">
                                    <input type="checkbox" class="custom-control-input" id="contrib" name="contrib" <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="contrib">A empresa é contribuinte (tem inscrição estadual)</label>
                                </div>
                            </div>
                        </div>
                        <div class="col-6 col-md-4">
                            <div class="form-group">
                                <label for="regime_tribut">Regime tributário</label>
                                <select class="form-control" id="regime_tribut" name="regime_tribut" <?= $bloqueio ?>><?= $opcoes($regimes) ?></select>
                            </div>
                        </div>
                        <div class="col-6 col-md-4">
                            <div class="form-group">
                                <label for="regime_tribut_servico">Regime tributário (serviços)</label>
                                <select class="form-control" id="regime_tribut_servico" name="regime_tribut_servico" <?= $bloqueio ?>><?= $opcoes($regimes) ?></select>
                            </div>
                        </div>
                        <div class="col-6 col-md-4">
                            <div class="form-group">
                                <label for="lucro">Lucro</label>
                                <select class="form-control" id="lucro" name="lucro" <?= $bloqueio ?>><?= $opcoes($lucros) ?></select>
                                <div class="ajuda">Vale para o regime normal.</div>
                            </div>
                        </div>
                        <div class="col-6 col-md-4"><?= $campo('cnae', 'CNAE principal', ['max' => 9, 'placeholder' => '0000-0/00']) ?></div>
                        <div class="col-6 col-md-4"><?= $campo('suframa', 'SUFRAMA', ['max' => 9]) ?></div>
                    </div>
                </div>
            </div>

            <!-- Endereço -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Endereço</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="cep" class="obrigatorio">CEP</label>
                                <div class="input-group">
                                    <input type="text" class="form-control" id="cep" name="cep" inputmode="numeric" autocomplete="off" <?= $bloqueio ?>>
                                    <?php if (!$leitura): ?>
                                        <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btn_cep" title="Buscar o endereço pelo CEP"><i class="fas fa-search"></i></button></div>
                                    <?php endif ?>
                                </div>
                                <?php if (!$leitura): ?><div class="ajuda">A busca preenche só os campos vazios; o botão substitui todos.</div><?php endif ?>
                            </div>
                        </div>
                        <div class="col-12 col-md-6"><?= $campo('endereco', 'Logradouro', ['max' => 100]) ?></div>
                        <div class="col-6 col-md-3"><?= $campo('numero', 'Número', ['max' => 10]) ?></div>
                        <div class="col-12 col-md-4"><?= $campo('complemento', 'Complemento', ['max' => 100]) ?></div>
                        <div class="col-12 col-md-4"><?= $campo('bairro', 'Bairro', ['max' => 100]) ?></div>
                        <div class="col-8 col-md-4"><?= $campo('cidade', 'Cidade', ['obrigatorio' => true, 'max' => 50]) ?></div>
                        <div class="col-4 col-md-2">
                            <div class="form-group">
                                <label for="estado" class="obrigatorio">UF</label>
                                <select class="form-control" id="estado" name="estado" <?= $bloqueio ?>><?= $ufs ?></select>
                            </div>
                        </div>
                        <div class="col-6 col-md-3"><?= $campo('cod_cidade_ibge', 'Código IBGE da cidade', ['max' => 7, 'modo' => 'numeric']) ?></div>
                    </div>
                </div>
            </div>

            <!-- Contato -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Contato</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-6 col-md-3"><?= $campo('telefone', 'Telefone', ['max' => 15, 'modo' => 'tel']) ?></div>
                        <div class="col-6 col-md-3"><?= $campo('fax', 'Fax / 2º telefone', ['max' => 15, 'modo' => 'tel']) ?></div>
                        <div class="col-12 col-md-3"><?= $campo('email', 'E-mail', ['max' => 50, 'tipo' => 'email']) ?></div>
                        <div class="col-12 col-md-3"><?= $campo('site', 'Site', ['max' => 50]) ?></div>
                    </div>
                </div>
            </div>

            <div class="secoes-recolhiveis">
                <!-- Certificado -->
                <div class="card">
                    <?= $recolhivel('secao_certificado', 'Certificado digital e NF-e', 'vencimento, aviso, ambiente e séries') ?>
                    <div id="secao_certificado" class="collapse">
                        <div class="card-body pb-1">
                            <div class="row">
                                <div class="col-6 col-md-3"><?= $campo('vencimento_texto', 'Vencimento do certificado', ['leitura' => true]) ?></div>
                                <div class="col-6 col-md-3"><?= $campo('ambiente_texto', 'Ambiente da NF-e', ['leitura' => true]) ?></div>
                                <div class="col-6 col-md-3">
                                    <div class="form-group">
                                        <label class="d-block">Aviso de vencimento</label>
                                        <div class="custom-control custom-switch mt-2">
                                            <input type="checkbox" class="custom-control-input" id="avisa_vencimento_certificado" <?= $bloqueio ?>>
                                            <label class="custom-control-label" for="avisa_vencimento_certificado">Avisar antes de vencer</label>
                                        </div>
                                    </div>
                                </div>
                                <div class="col-6 col-md-3">
                                    <div class="form-group">
                                        <label for="dias_certificado">Dias de antecedência</label>
                                        <input type="number" class="form-control" id="dias_certificado" min="0" max="365" inputmode="numeric" <?= $bloqueio ?>>
                                    </div>
                                </div>
                            </div>
                            <div class="ajuda mb-2">O certificado digital, a série e o ambiente da NF-e, NFS-e, CT-e, NFC-e/SAT, PDV e SPED são configurados no SAX desktop. O vencimento é lido do certificado pelo desktop.</div>
                            <div id="lista_series" class="mb-3"></div>
                        </div>
                    </div>
                </div>

                <!-- Logos -->
                <div class="card">
                    <?= $recolhivel('secao_logos', 'Logos', 'logomarca dos relatórios e logo da NF-e') ?>
                    <div id="secao_logos" class="collapse">
                        <div class="card-body pb-1">
                            <div class="row">
                                <?php foreach (['logomarca' => ['Logomarca', 'Cabeçalho dos relatórios, PDFs e documentos do Maestria ERP e do desktop.'], 'logonfe' => ['Logo da NF-e (DANFE)', 'Impressa no DANFE pelo SAX desktop.']] as $logo => [$rotulo, $ajuda]): ?>
                                    <div class="col-12 col-md-6">
                                        <div class="form-group">
                                            <label><?= esc($rotulo) ?></label>
                                            <div class="border rounded d-flex align-items-center justify-content-center bg-light mb-2" style="height:120px">
                                                <img id="img_<?= $logo ?>" alt="<?= esc($rotulo, 'attr') ?>" class="d-none" style="max-height:110px;max-width:100%">
                                                <span id="sem_<?= $logo ?>" class="text-muted small">Sem imagem</span>
                                            </div>
                                            <?php if (!$leitura): ?>
                                                <div class="d-flex flex-wrap" style="gap:.5rem">
                                                    <label class="btn btn-outline-secondary btn-sm mb-0"><i class="fas fa-upload mr-1"></i> Trocar imagem
                                                        <input type="file" class="d-none arquivo-logo" data-logo="<?= $logo ?>" accept="image/png,image/jpeg,image/gif,image/bmp">
                                                    </label>
                                                    <button type="button" class="btn btn-outline-danger btn-sm remover-logo" data-logo="<?= $logo ?>"><i class="fas fa-times mr-1"></i> Remover</button>
                                                </div>
                                            <?php endif ?>
                                            <div class="ajuda"><?= esc($ajuda) ?> JPG, PNG, GIF ou BMP de até 1 MB.</div>
                                        </div>
                                    </div>
                                <?php endforeach ?>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Contador -->
                <div class="card">
                    <?= $recolhivel('secao_contador', 'Contador', 'responsável pela contabilidade (SPED e obrigações)') ?>
                    <div id="secao_contador" class="collapse">
                        <div class="card-body pb-1">
                            <div class="row">
                                <div class="col-12 col-md-6"><?= $campo('nome_con', 'Nome do contador', ['max' => 200]) ?></div>
                                <div class="col-6 col-md-3"><?= $campo('crc_con', 'CRC', ['max' => 15]) ?></div>
                                <div class="col-6 col-md-3"><?= $campo('cpf_con', 'CPF do contador', ['max' => 20, 'modo' => 'numeric']) ?></div>
                                <div class="col-6 col-md-3"><?= $campo('cnpj_con', 'CNPJ do escritório', ['max' => 20, 'modo' => 'numeric']) ?></div>
                                <div class="col-6 col-md-3"><?= $campo('ema_con', 'E-mail', ['max' => 50, 'tipo' => 'email']) ?></div>
                                <div class="col-6 col-md-3"><?= $campo('tel_con', 'Telefone', ['max' => 15, 'modo' => 'tel']) ?></div>
                                <div class="col-6 col-md-3"><?= $campo('cel_con', 'Celular', ['max' => 15, 'modo' => 'tel']) ?></div>
                                <div class="col-6 col-md-3"><?= $campo('cep_con', 'CEP', ['max' => 9, 'modo' => 'numeric']) ?></div>
                                <div class="col-12 col-md-6"><?= $campo('end_con', 'Logradouro', ['max' => 100]) ?></div>
                                <div class="col-6 col-md-3"><?= $campo('num_con', 'Número', ['max' => 10]) ?></div>
                                <div class="col-6 col-md-4"><?= $campo('com_con', 'Complemento', ['max' => 100]) ?></div>
                                <div class="col-6 col-md-4"><?= $campo('bai_con', 'Bairro', ['max' => 50]) ?></div>
                                <div class="col-8 col-md-3"><?= $campo('cid_con', 'Cidade', ['max' => 100]) ?></div>
                                <div class="col-4 col-md-1">
                                    <div class="form-group">
                                        <label for="est_con">UF</label>
                                        <select class="form-control" id="est_con" <?= $bloqueio ?>><?= $ufs ?></select>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Mensagens -->
                <div class="card">
                    <?= $recolhivel('secao_mensagens', 'Mensagens dos documentos', 'rodapé, garantia, validade e observações') ?>
                    <div id="secao_mensagens" class="collapse">
                        <div class="card-body pb-1">
                            <div class="row">
                                <div class="col-12 col-md-4"><?= $campo('msg1', 'Mensagem 1', ['max' => 50]) ?></div>
                                <div class="col-12 col-md-4"><?= $campo('msg2', 'Mensagem 2', ['max' => 50]) ?></div>
                                <div class="col-12 col-md-4"><?= $campo('msg3', 'Mensagem 3', ['max' => 50]) ?></div>
                                <?php foreach (['garantia' => 'Texto de garantia', 'validade' => 'Texto de validade (orçamentos)', 'observacoes' => 'Observações'] as $id => $rotulo): ?>
                                    <div class="col-12 col-md-4">
                                        <div class="form-group">
                                            <label for="<?= $id ?>"><?= esc($rotulo) ?></label>
                                            <textarea class="form-control" id="<?= $id ?>" rows="3" maxlength="255" <?= $bloqueio ?>></textarea>
                                        </div>
                                    </div>
                                <?php endforeach ?>
                            </div>
                            <div class="ajuda mb-3">Impressos nos pedidos, orçamentos e documentos do SAX desktop.</div>
                        </div>
                    </div>
                </div>

                <!-- Decimais -->
                <div class="card">
                    <?= $recolhivel('secao_decimais', 'Casas decimais', 'valor unitário e quantidade por módulo') ?>
                    <div id="secao_decimais" class="collapse">
                        <div class="card-body pb-1">
                            <div class="row">
                                <div class="col-6 col-md-3"><?= $decimais('decimal_prod_unit', 'Valor unitário (geral)', 2) ?></div>
                                <div class="col-6 col-md-3"><?= $decimais('decimal_prod_qtde', 'Quantidade (geral)', 0) ?></div>
                                <div class="col-6 col-md-3"><?= $decimais('decimal_prod_unit_vendas', 'Valor unitário (vendas)', 2) ?></div>
                                <div class="col-6 col-md-3"><?= $decimais('decimal_prod_qtde_vendas', 'Quantidade (vendas)', 0) ?></div>
                                <div class="col-6 col-md-3"><?= $decimais('decimal_prod_unit_compras', 'Valor unitário (compras)', 2) ?></div>
                                <div class="col-6 col-md-3"><?= $decimais('decimal_prod_qtde_compras', 'Quantidade (compras)', 0) ?></div>
                                <div class="col-6 col-md-3"><?= $decimais('decimal_prod_unit_servico', 'Valor unitário (serviços)', 2) ?></div>
                                <div class="col-6 col-md-3"><?= $decimais('decimal_prod_qtde_servico', 'Quantidade (serviços)', 0) ?></div>
                            </div>
                            <div class="ajuda mb-3">Quantas casas os valores e as quantidades mostram nas telas de pedido, compra e serviço (SAX desktop e Maestria ERP).</div>
                        </div>
                    </div>
                </div>

                <!-- E-mail de envio -->
                <div class="card">
                    <?= $recolhivel('secao_email', 'E-mail de envio', 'servidor usado para mandar notas, boletos e orçamentos') ?>
                    <div id="secao_email" class="collapse">
                        <div class="card-body pb-1">
                            <?php foreach (['' => 'Notas fiscais e documentos', '_finan' => 'Financeiro (boletos e cobranças)'] as $sufixo => $rotulo): ?>
                                <h6 class="mt-1"><?= esc($rotulo) ?></h6>
                                <div class="row">
                                    <?php if ($sufixo === ''): ?>
                                        <div class="col-12 col-md-4"><?= $campo('nome_email', 'Nome do remetente', ['max' => 100]) ?></div>
                                    <?php endif ?>
                                    <div class="col-12 col-md-4"><?= $campo('host_email' . $sufixo, 'Servidor (SMTP)', ['max' => 100, 'placeholder' => 'smtp.exemplo.com.br']) ?></div>
                                    <div class="col-6 col-md-2"><?= $campo('porta_email' . $sufixo, 'Porta', ['max' => 5, 'modo' => 'numeric']) ?></div>
                                    <div class="col-12 col-md-4"><?= $campo('usuario_email' . $sufixo, 'Usuário', ['max' => 50]) ?></div>
                                    <div class="col-12 col-md-4">
                                        <div class="form-group">
                                            <label for="senha_email<?= $sufixo ?>">Senha</label>
                                            <input type="password" class="form-control" id="senha_email<?= $sufixo ?>" maxlength="50" autocomplete="new-password" <?= $bloqueio ?>>
                                            <div class="ajuda" id="ajuda_senha_email<?= $sufixo ?>">A senha nunca é exibida. Deixe em branco para manter a atual.</div>
                                        </div>
                                    </div>
                                    <div class="col-6 col-md-4">
                                        <div class="form-group">
                                            <label class="d-block">Autenticação</label>
                                            <div class="custom-control custom-switch mt-2">
                                                <input type="checkbox" class="custom-control-input" id="autent_email<?= $sufixo ?>" <?= $bloqueio ?>>
                                                <label class="custom-control-label" for="autent_email<?= $sufixo ?>">Servidor exige autenticação</label>
                                            </div>
                                        </div>
                                    </div>
                                    <?php if ($sufixo === '_finan'): ?>
                                        <div class="col-6 col-md-4">
                                            <div class="form-group">
                                                <label class="d-block">Conexão segura</label>
                                                <div class="custom-control custom-switch mt-2">
                                                    <input type="checkbox" class="custom-control-input" id="tls_financeiro" <?= $bloqueio ?>>
                                                    <label class="custom-control-label" for="tls_financeiro">Usar TLS/SSL</label>
                                                </div>
                                            </div>
                                        </div>
                                        <div class="col-12 col-md-4">
                                            <div class="form-group">
                                                <label for="tls_financeiro_tipo">Tipo de conexão segura</label>
                                                <select class="form-control" id="tls_financeiro_tipo" <?= $bloqueio ?>>
                                                    <option value="">Padrão (SSL/TLS direto)</option>
                                                    <option value="utUseImplicitTLS">SSL/TLS direto (porta 465)</option>
                                                    <option value="utUseExplicitTLS">STARTTLS (porta 587)</option>
                                                    <option value="utUseRequireTLS">STARTTLS obrigatório</option>
                                                    <option value="utNoTLSSupport">Sem conexão segura</option>
                                                </select>
                                                <div class="ajuda">Só vale com "Usar TLS/SSL" ligado e porta diferente de 25.</div>
                                            </div>
                                        </div>
                                    <?php endif ?>
                                    <?php if ($sufixo === ''): ?>
                                        <div class="col-12 col-md-4 d-flex align-items-end">
                                            <div class="form-group"><button type="button" class="btn btn-light border btn-testar-email" data-conta="nfe" <?= $bloqueio ?>><i class="fas fa-paper-plane mr-1"></i>Testar envio</button></div>
                                        </div>
                                    <?php endif ?>
                                </div>
                            <?php endforeach ?>

                            <?php /* Conta dos orçamentos e pedidos (CadEmpresa.pas, aba E-mail > Orçamento): usada pelo "Enviar por e-mail" e pelo link online de Vendas */ ?>
                            <h6 class="mt-1">Orçamentos e pedidos</h6>
                            <div class="ajuda mb-2">Conta usada para mandar orçamentos e pedidos ao cliente. O colaborador pode ter a conta própria (Cadastros &gt; Colaboradores &gt; Conta de e-mail); sem conta aqui, vale a de notas fiscais. As regras de quem envia ficam em Parâmetros da empresa (Vendas).</div>
                            <div class="row">
                                <div class="col-12 col-md-4"><?= $campo('nome_email_orcamento', 'Nome do remetente', ['max' => 100]) ?></div>
                                <div class="col-12 col-md-4"><?= $campo('host_email_orcamento', 'Servidor (SMTP)', ['max' => 100, 'placeholder' => 'smtp.exemplo.com.br']) ?></div>
                                <div class="col-6 col-md-2"><?= $campo('porta_email_orcamento', 'Porta', ['max' => 5, 'modo' => 'numeric', 'placeholder' => '587']) ?></div>
                                <div class="col-12 col-md-4"><?= $campo('usuario_email_orcamento', 'Usuário', ['max' => 50]) ?></div>
                                <div class="col-12 col-md-4">
                                    <div class="form-group">
                                        <label for="senha_email_orcamento">Senha</label>
                                        <input type="password" class="form-control" id="senha_email_orcamento" maxlength="50" autocomplete="new-password" <?= $bloqueio ?>>
                                        <div class="ajuda" id="ajuda_senha_email_orcamento">A senha nunca é exibida. Deixe em branco para manter a atual.</div>
                                    </div>
                                </div>
                                <div class="col-6 col-md-4">
                                    <div class="form-group">
                                        <label class="d-block">Autenticação</label>
                                        <div class="custom-control custom-switch mt-2">
                                            <input type="checkbox" class="custom-control-input" id="autenticacao_email_orcamento" <?= $bloqueio ?>>
                                            <label class="custom-control-label" for="autenticacao_email_orcamento">Servidor exige autenticação</label>
                                        </div>
                                    </div>
                                </div>
                                <div class="col-6 col-md-4">
                                    <div class="form-group">
                                        <label class="d-block">Conexão segura</label>
                                        <div class="custom-control custom-switch mt-2">
                                            <input type="checkbox" class="custom-control-input" id="tls_orcamento" <?= $bloqueio ?>>
                                            <label class="custom-control-label" for="tls_orcamento">Usar TLS/SSL</label>
                                        </div>
                                    </div>
                                </div>
                                <div class="col-12 col-md-4">
                                    <div class="form-group">
                                        <label for="tls_orcamento_tipo">Tipo de conexão segura</label>
                                        <select class="form-control" id="tls_orcamento_tipo" <?= $bloqueio ?>>
                                            <option value="">Automático</option>
                                            <option value="utUseImplicitTLS">SSL/TLS direto (porta 465)</option>
                                            <option value="utUseExplicitTLS">STARTTLS (porta 587)</option>
                                            <option value="utUseRequireTLS">STARTTLS obrigatório</option>
                                            <option value="utNoTLSSupport">Sem conexão segura</option>
                                        </select>
                                    </div>
                                </div>
                                <div class="col-12 col-md-4">
                                    <div class="form-group">
                                        <label for="tipo_config_email_orcamento">Formato do e-mail</label>
                                        <select class="form-control" id="tipo_config_email_orcamento" <?= $bloqueio ?>>
                                            <option value="HTML">HTML (com logo e tabela de itens)</option>
                                            <option value="MATRICIAL">Texto simples</option>
                                        </select>
                                    </div>
                                </div>
                                <div class="col-12">
                                    <div class="form-group">
                                        <label for="assinatura_email_orcamento">Assinatura</label>
                                        <textarea class="form-control" id="assinatura_email_orcamento" rows="3" maxlength="2000" <?= $bloqueio ?>></textarea>
                                        <div class="ajuda">Texto no fim do e-mail (telefone, site, horário de atendimento...). A conta do colaborador pode ter a assinatura própria.</div>
                                    </div>
                                </div>
                                <div class="col-12 mb-3">
                                    <button type="button" class="btn btn-light border btn-testar-email" data-conta="orcamento" <?= $bloqueio ?>><i class="fas fa-paper-plane mr-1"></i>Testar envio</button>
                                    <span class="ajuda ml-2">Manda um e-mail de teste com os dados da tela (mesmo antes de salvar).</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Alíquota do Simples -->
                <div class="card">
                    <?= $recolhivel('secao_simples', 'Alíquota do Simples Nacional', 'alíquota efetiva atualizada todo mês') ?>
                    <div id="secao_simples" class="collapse">
                        <div class="card-body pb-1">
                            <?php if (!$leitura): ?>
                                <div class="row align-items-end">
                                    <div class="col-6 col-md-3">
                                        <div class="form-group">
                                            <label for="simples_mes">Mês</label>
                                            <select class="form-control" id="simples_mes">
                                                <option value="atual">Mês atual</option>
                                                <option value="anterior">Mês anterior</option>
                                            </select>
                                        </div>
                                    </div>
                                    <div class="col-6 col-md-3">
                                        <div class="form-group">
                                            <label for="simples_aliquota">Alíquota (%)</label>
                                            <input type="text" class="form-control" id="simples_aliquota" inputmode="decimal" placeholder="Ex.: 4,52">
                                        </div>
                                    </div>
                                    <div class="col-12 col-md-3">
                                        <div class="form-group">
                                            <button type="button" class="btn btn-outline-primary" id="btn_incluir_simples"><i class="fas fa-plus mr-1"></i> Incluir</button>
                                        </div>
                                    </div>
                                </div>
                            <?php endif ?>
                            <div class="ajuda mb-2">Como no SAX desktop, só o mês atual ou o anterior, uma alíquota por mês. Alíquota já usada em nota não pode ser excluída.</div>
                            <div id="lista_simples" class="mb-3"></div>
                        </div>
                    </div>
                </div>

                <?= $this->include('includes/historico_alteracoes') ?>
            </div>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('param/companies') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('315.01') ?> href="<?= base_url('param/companies/parameters/' . $id) ?>" class="btn btn-outline-secondary"><i class="fas fa-sliders-h mr-1"></i> Parâmetros</a>
                    <a <?= bloqueio_permissao('315.03') ?> href="<?= base_url('param/companies/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('param/companies') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>

<?= $this->endSection() ?>
