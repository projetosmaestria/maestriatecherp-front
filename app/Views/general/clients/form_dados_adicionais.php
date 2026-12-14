<?php
/*
 * Dados adicionais do cadastro de clientes (campos que antes só o SAX desktop gravava): incluído por form.php com
 * include (usa $bloqueio, $leitura, $estados e $busca de lá) e devolve $adicionais com os trechos de cada lugar da tela:
 *   fiscal       tipo de assinante (NF de comunicação)
 *   simples      opção do Simples para IBS/CBS (reforma tributária), logo depois do regime tributário
 *   contato      toll free, e-mail para aprovar NF/NFS, mídia/campanha/evento do CRM, recadastro e datas só de consulta
 *   comercial    card "Condições comerciais" (percentuais, potencial, fator, exigências e padrões)
 *   recolhiveis  Observações, Dados pessoais (só pessoa física), Referências, Restrições externas, Produção, E-commerce
 * Cada campo entra em $tiposAdicionais (nome => tipo), lido por public/dist/js/general/clients/form/dados_adicionais.js
 * para preencher, coletar e validar. Os nomes são os mesmos da API (controllers/geral/cliente_dados_adicionais.js).
 */
$tiposAdicionais = [];

/** Campo de entrada; $tipo: texto | email | data | moeda | decimal | inteiro | telefone | blob (textarea). */
$inp = function (string $nome, string $rotulo, string $classe, string $tipo = 'texto', array $op = []) use (&$tiposAdicionais, $bloqueio) {
    $tiposAdicionais[$nome] = $tipo;
    $max = isset($op['max']) ? ' maxlength="' . (int) $op['max'] . '"' : '';
    $extra = $op['attrs'] ?? '';
    if ($tipo === 'blob') {
        $campo = '<textarea class="form-control" id="' . $nome . '" name="' . $nome . '" rows="' . ($op['linhas'] ?? 3) . '"' . $max . ' ' . $extra . ' ' . $bloqueio . '></textarea>';
    } else {
        $html = ['texto' => 'text', 'email' => 'email', 'data' => 'date', 'telefone' => 'tel', 'moeda' => 'number', 'decimal' => 'number', 'inteiro' => 'number'][$tipo] ?? 'text';
        $num = '';
        if (in_array($tipo, ['moeda', 'decimal'], true)) {
            $num = ' inputmode="decimal" step="0.01" min="' . ($op['min'] ?? 0) . '"' . (isset($op['maxv']) ? ' max="' . $op['maxv'] . '"' : '');
        } elseif ($tipo === 'inteiro') {
            $num = ' inputmode="numeric" step="1" min="0"';
        }
        $cls = 'form-control' . ($tipo === 'telefone' ? ' campo-telefone' : '') . ($tipo === 'email' ? ' text-lowercase' : '') . (!empty($op['cep']) ? ' campo-cep' : '');
        $campo = '<input type="' . $html . '" class="' . $cls . '" id="' . $nome . '" name="' . $nome . '" autocomplete="off"' . $max . $num . ' ' . $extra . ' ' . $bloqueio . '>';
    }
    return '<div class="' . $classe . '"><div class="form-group">'
        . '<label for="' . $nome . '">' . $rotulo . '</label>' . $campo
        . (!empty($op['ajuda']) ? '<div class="ajuda">' . $op['ajuda'] . '</div>' : '')
        . '</div></div>';
};
/** Lista de opções (valor => texto). */
$sel = function (string $nome, string $rotulo, array $opcoes, string $classe, string $ajuda = '', string $tipo = 'lista') use (&$tiposAdicionais, $bloqueio) {
    $tiposAdicionais[$nome] = $tipo;
    $html = '';
    foreach ($opcoes as $valor => $texto) {
        $html .= '<option value="' . esc((string) $valor, 'attr') . '">' . esc($texto) . '</option>';
    }
    return '<div class="' . $classe . '"><div class="form-group">'
        . '<label for="' . $nome . '">' . $rotulo . '</label>'
        . '<select class="form-control" id="' . $nome . '" name="' . $nome . '" ' . $bloqueio . '>' . $html . '</select>'
        . ($ajuda ? '<div class="ajuda">' . $ajuda . '</div>' : '')
        . '</div></div>';
};
/** Marcação Sim/Não (S/N). */
$chk = function (string $nome, string $rotulo, string $classe, string $ajuda = '') use (&$tiposAdicionais, $bloqueio) {
    $tiposAdicionais[$nome] = 'sn';
    return '<div class="' . $classe . '"><div class="form-group">'
        . '<div class="custom-control custom-switch mt-md-4">'
        . '<input type="checkbox" class="custom-control-input" id="' . $nome . '" name="' . $nome . '" ' . $bloqueio . '>'
        . '<label class="custom-control-label" for="' . $nome . '">' . $rotulo . '</label></div>'
        . ($ajuda ? '<div class="ajuda">' . $ajuda . '</div>' : '')
        . '</div></div>';
};
/** Vínculo escolhido por busca (fornecedor, cliente, plano financeiro): usa o $busca do form. */
$vinc = function (string $nome, string $rotulo, string $vazio, string $classe, string $ajuda = '') use (&$tiposAdicionais, $busca) {
    $tiposAdicionais[$nome] = 'vinculo';
    return '<div class="' . $classe . '">' . $busca($nome, $rotulo, $vazio, $ajuda) . '</div>';
};
/** Endereço com CEP (sufixo _t, _pai_mae ou _conjuge): a busca pelo CEP só preenche campos vazios. */
$endAdicional = function (string $s, int $tamEndereco, int $tamComplemento) use ($inp, $sel, $estados, $leitura, $bloqueio, &$tiposAdicionais) {
    $tiposAdicionais['cep_' . $s] = 'texto';
    $ufs = ['' => ''];
    foreach ($estados as $sigla => $nome) {
        $ufs[$sigla] = $sigla;
    }
    $ufs['EX'] = 'EX';
    return '<div class="col-12 col-md-3"><div class="form-group"><label for="cep_' . $s . '">CEP</label><div class="input-group">'
        . '<input type="text" class="form-control campo-cep" id="cep_' . $s . '" name="cep_' . $s . '" data-sufixo="_' . $s . '" inputmode="numeric" maxlength="9" autocomplete="off" ' . $bloqueio . '>'
        . ($leitura ? '' : '<div class="input-group-append"><button type="button" class="btn btn-outline-secondary btn-cep" data-sufixo="_' . $s . '" title="Buscar endereço pelo CEP"><i class="fas fa-search"></i></button></div>')
        . '</div></div></div>'
        . $inp('endereco_' . $s, 'Endereço', 'col-12 col-md-7', 'texto', ['max' => $tamEndereco])
        . $inp('numero_' . $s, 'Número', 'col-4 col-md-2', 'texto', ['max' => 10])
        . $inp('complemento_' . $s, 'Complemento', 'col-8 col-md-4', 'texto', ['max' => $tamComplemento])
        . $inp('bairro_' . $s, 'Bairro', 'col-12 col-md-4', 'texto', ['max' => 100])
        . $inp('cidade_' . $s, 'Cidade', 'col-8 col-md-3', 'texto', ['max' => 50])
        . $sel('estado_' . $s, 'UF', $ufs, 'col-4 col-md-1')
        . $inp('pais_' . $s, 'País (código)', 'col-6 col-md-2', 'texto', ['max' => 4]);
};
/** Card recolhível. */
$recolhivel = function (string $id, string $titulo, string $resumo, string $corpo, string $classe = '') {
    return '<div class="card ' . $classe . '" id="card_' . $id . '">'
        . '<div class="card-header"><a data-toggle="collapse" href="#' . $id . '" role="button" aria-expanded="false" aria-controls="' . $id . '">'
        . '<span>' . $titulo . ($resumo ? ' <small class="d-none d-md-inline">· ' . $resumo . '</small>' : '') . '</span><i class="fas fa-angle-down"></i></a></div>'
        . '<div id="' . $id . '" class="collapse"><div class="card-body pb-1">' . $corpo . '</div></div></div>';
};
$subtitulo = fn (string $t) => '<div class="col-12"><h3 class="h6 text-muted border-bottom pb-1 mt-2 mb-3">' . $t . '</h3></div>';
$simNaoAd = ['N' => 'Não', 'S' => 'Sim'];

$adicionais = [];

// Reforma tributária: opção do optante do Simples para o IBS/CBS (some sem o script na base; só vale com regime Simples)
$adicionais['simples'] = $sel('opcao_simples_ibscbs', 'Simples: IBS/CBS', [
    'SIMPLES_DENTRO_DAS' => 'No DAS (tradicional)', 'SIMPLES_FORA_DAS' => 'Fora do DAS (híbrido)', 'SIMPLES_MEI' => 'MEI',
], 'col-6 col-md-4 col-xl-3 grupo-opcao-simples-ibscbs', 'Como o cliente do Simples recolhe o IBS/CBS. Só vale com o regime Simples Nacional.');

// Fiscal: tipo de assinante (NF modelos 21 e 22)
$adicionais['fiscal'] = $sel('tipo_assinante', 'Tipo de assinante (NF de comunicação)', [
    'OU' => 'Outros não especificados', 'CO' => 'Comercial', 'IN' => 'Industrial', 'RE' => 'Residencial/pessoa física', 'RU' => 'Produtor rural',
    'OP' => 'Órgão da administração pública estadual', 'PS' => 'Prestador de serviço de telecomunicação',
    'MD' => 'Missões diplomáticas, repartições consulares', 'IG' => 'Igrejas e templos de qualquer natureza',
], 'col-12 col-md-6 col-xl-4', 'Usado só nas notas de comunicação e telecomunicação (modelos 21 e 22).');

// Contato: toll free, e-mail de aprovação, CRM e datas
$adicionais['contato'] = $inp('tollfree', 'Toll free (0800)', 'col-6 col-md-4', 'telefone', ['max' => 15])
    . $inp('email_aprovar_nf_nfs', 'E-mail para aprovar NF/NFS', 'col-12 col-md-8', 'email', ['max' => 100, 'ajuda' => 'E-mail do cliente que recebe as notas para aprovação.'])
    . $sel('midia_crm_id', 'Mídia (CRM)', ['0' => 'Nenhuma'], 'col-12 col-md-4', 'Como o cliente conheceu a empresa.', 'vinculo')
    . $sel('campanha_crm_id', 'Campanha (CRM)', ['0' => 'Nenhuma'], 'col-12 col-md-4', '', 'vinculo')
    . $sel('evento_crm_id', 'Evento (CRM)', ['0' => 'Nenhum'], 'col-12 col-md-4', '', 'vinculo')
    . $inp('data_recad', 'Data de recadastro', 'col-6 col-md-4', 'data', ['ajuda' => 'Passa a ser a data de hoje a cada alteração do cadastro. Informar outra exige a permissão 001.25.'])
    // Último contato: ver com a 482.07 (sem ela, cadeado e o campo não segue no corpo) e alterar com a 482.08, como o desktop
    . (has_permission('482.07')
        ? $inp('data_ult_contato', 'Último contato', 'col-6 col-md-4', 'data', ['ajuda' => 'Alterar exige a permissão 482.08.'])
        : '<div class="col-6 col-md-4"><div class="form-group"><label>Último contato</label><div class="form-control-plaintext" id="info_ult_contato">—</div></div></div>')
    . '<div class="col-6 col-md-4"><div class="form-group"><label>Último catálogo enviado</label><div class="form-control-plaintext" id="info_ult_catalogo">—</div></div></div>';

// Condições comerciais (aberto) com os padrões
$adicionais['comercial'] = '<div class="card" id="card_condicoes"><div class="card-header"><h2 class="card-title">Condições comerciais</h2></div><div class="card-body pb-1"><div class="row">'
    . $inp('perc_desc', '% de desconto', 'col-6 col-md-3', 'decimal', ['maxv' => 100, 'ajuda' => 'Desconto padrão nas vendas.'])
    . $inp('perc_acresc', '% de acréscimo', 'col-6 col-md-3', 'decimal', ['maxv' => 999.99])
    . $inp('perc_desc_adicional_financeiro', '% de desconto (adicional financeiro)', 'col-6 col-md-3', 'decimal', ['maxv' => 100, 'ajuda' => 'Alterar exige a permissão 001.37.'])
    . $sel('potencial_compra', 'Potencial de compra', ['' => 'Não informado', '0' => '0%', '20' => '20%', '40' => '40%', '60' => '60%', '80' => '80%', '100' => '100%'], 'col-6 col-md-3')
    . $inp('val_fator', 'Fator', 'col-6 col-md-3', 'decimal', ['maxv' => 99999999.99])
    . $chk('exigir_contato', 'Exigir contato', 'col-12 col-md-6 col-xl-3', 'Nos contratos, ordens de serviço e orçamentos.')
    . $chk('cobrar_acresc', 'Usar o acréscimo do tipo de recebimento', 'col-12 col-md-6 col-xl-3')
    . $chk('exigir_cliente_financeiro', 'Exigir cliente financeiro nas vendas', 'col-12 col-md-6 col-xl-3')
    . $subtitulo('Padrões')
    . $sel('transacao_padrao_id', 'Transação padrão', ['0' => 'Nenhuma'], 'col-12 col-md-6', 'Sugerida nas vendas deste cliente.', 'vinculo')
    . $sel('empresa_padrao_id', 'Empresa padrão', ['0' => 'Nenhuma'], 'col-12 col-md-6', 'Só as empresas liberadas para você.', 'vinculo')
    . $vinc('fornecedor_padrao_id', 'Fornecedor padrão', 'Sem fornecedor', 'col-12 col-md-6')
    . $vinc('lig_id_plano_financeiro', 'Plano financeiro padrão', 'Sem plano financeiro', 'col-12 col-md-6', $method == 'create' ? 'Disponível depois de gravar o cliente, como no SAX desktop.' : '')
    . $vinc('representante_id', 'Representante legal', 'Sem representante', 'col-12 col-md-6', 'Outro cliente que representa este legalmente.')
    . '</div></div></div>';

// ---------- Seções recolhíveis ----------
$obs = '<div class="row">'
    . $inp('observacoes', 'Observações', 'col-12', 'blob', ['linhas' => 4, 'max' => 65535])
    . $inp('descricao_adicional', 'Descrição adicional', 'col-12 col-md-8', 'texto', ['max' => 200])
    . $inp('data_falecimento', 'Data de falecimento', 'col-6 col-md-4', 'data')
    . '</div>';

$pessoais = '<div class="row">'
    . $sel('sexo', 'Sexo', ['' => 'Não informado', 'M' => 'Masculino', 'F' => 'Feminino'], 'col-6 col-md-3')
    . $sel('estado_civil', 'Estado civil', ['S' => 'Solteiro(a)', 'C' => 'Casado(a)', 'D' => 'Divorciado(a)', 'V' => 'Viúvo(a)', 'O' => 'Outros'], 'col-6 col-md-3')
    . $sel('residencia', 'Residência', ['' => 'Não informada', 'P' => 'Própria', 'A' => 'Alugada', 'O' => 'Outros'], 'col-6 col-md-3')
    . $subtitulo('Trabalho')
    . $inp('local_trabalho', 'Local de trabalho', 'col-12 col-md-5', 'texto', ['max' => 50])
    . $inp('cargo', 'Cargo', 'col-6 col-md-3', 'texto', ['max' => 20])
    . $inp('salario', 'Salário (R$)', 'col-6 col-md-2', 'moeda')
    . $inp('tempo_servico', 'Tempo de serviço', 'col-6 col-md-2', 'texto', ['max' => 20])
    . $inp('telefone_t', 'Telefone do trabalho', 'col-6 col-md-3', 'telefone', ['max' => 15])
    . $inp('ramal', 'Ramal', 'col-6 col-md-2', 'texto', ['max' => 10])
    . '<div class="w-100"></div>'
    . $endAdicional('t', 40, 255)
    . $subtitulo('Pais')
    . $inp('pai', 'Nome do pai', 'col-12 col-md-6', 'texto', ['max' => 50])
    . $inp('mae', 'Nome da mãe', 'col-12 col-md-6', 'texto', ['max' => 50])
    . $inp('telefone_pai_mae', 'Telefone dos pais', 'col-6 col-md-3', 'telefone', ['max' => 15])
    . '<div class="w-100"></div>'
    . $endAdicional('pai_mae', 100, 150)
    . $subtitulo('Cônjuge')
    . $inp('conjuge', 'Nome do cônjuge', 'col-12 col-md-6', 'texto', ['max' => 50])
    . $inp('cpf_conjuge', 'CPF', 'col-6 col-md-3', 'texto', ['max' => 20, 'attrs' => 'inputmode="numeric"'])
    . $inp('rg_conjuge', 'RG', 'col-6 col-md-3', 'texto', ['max' => 20])
    . $inp('data_nasc_conjuge', 'Nascimento', 'col-6 col-md-3', 'data')
    . $sel('regime_bens_conjuge', 'Regime de bens', ['P' => 'Comunhão parcial de bens', 'U' => 'Comunhão universal de bens', 'S' => 'Separação total de bens', 'A' => 'Participação final nos aquestos'], 'col-12 col-md-5')
    . $inp('local_trabalho_conjuge', 'Local de trabalho', 'col-12 col-md-4', 'texto', ['max' => 50])
    . $inp('cargo_conjuge', 'Cargo', 'col-6 col-md-3', 'texto', ['max' => 40])
    . $inp('salario_conjuge', 'Salário (R$)', 'col-6 col-md-2', 'moeda')
    . $inp('data_contratacao_conjuge', 'Admissão', 'col-6 col-md-3', 'data')
    . $inp('telefone_com_conjuge', 'Telefone comercial', 'col-6 col-md-3', 'telefone', ['max' => 15])
    . $inp('telefone_fax_conjuge', 'Fax', 'col-6 col-md-3', 'telefone', ['max' => 15])
    . '<div class="w-100"></div>'
    . $endAdicional('conjuge', 100, 150)
    . $inp('obs_pessoal', 'Observações pessoais', 'col-12', 'blob', ['max' => 65535])
    . '</div>';

$referencias = '<div class="row">';
foreach ([4, 5, 6] as $i => $n) {
    $r = 'Referência comercial ' . ($i + 1);
    $referencias .= $subtitulo($r)
        . $inp('ref' . $n, 'Empresa', 'col-12 col-md-5', 'texto', ['max' => 50])
        . $inp('contato' . $n, 'Contato', 'col-12 col-md-4', 'texto', ['max' => 50])
        . $inp('tel' . $n, 'Telefone', 'col-6 col-md-3', 'telefone', ['max' => 15])
        . $inp('email' . $n, 'E-mail', 'col-12 col-md-5', 'email', ['max' => 50])
        . $inp('tollfree' . $n, 'Toll free', 'col-6 col-md-3', 'telefone', ['max' => 15])
        . $inp('cliente_desde' . $n, 'Cliente desde', 'col-6 col-md-4', 'data')
        . $sel('forma_pgto' . $n, 'Forma de pagamento', ['0' => 'Carteira', '1' => 'Cheque', '2' => 'Duplicata'], 'col-6 col-md-3', '', 'listanum')
        . $sel('pontual' . $n, 'Pontualidade', ['0' => 'Pontual', '1' => 'De 1 a 3 dias de atraso', '2' => 'De 4 a 5 dias de atraso', '3' => '6 ou mais dias de atraso'], 'col-6 col-md-3', '', 'listanum')
        . $inp('data_maior_compra' . $n, 'Data da maior compra', 'col-6 col-md-3', 'data')
        . $inp('val_maior_compra' . $n, 'Maior compra (R$)', 'col-6 col-md-3', 'moeda')
        . $inp('data_ult_compra' . $n, 'Data da última compra', 'col-6 col-md-3', 'data')
        . $inp('val_ult_compra' . $n, 'Última compra (R$)', 'col-6 col-md-3', 'moeda')
        . $inp('obs_comercial' . ($i + 1), 'Observações', 'col-12', 'blob', ['linhas' => 2, 'max' => 65535]);
}
$referencias .= $subtitulo('Referências pessoais');
foreach ([1, 2, 3] as $n) {
    $referencias .= $inp('ref' . $n, 'Nome (' . $n . ')', 'col-12 col-md-8', 'texto', ['max' => 50])
        . $inp('tel' . $n, 'Telefone (' . $n . ')', 'col-12 col-md-4', 'telefone', ['max' => 15]);
}
$referencias .= $subtitulo('Referências bancárias');
foreach ([7, 8, 9] as $i => $n) {
    $referencias .= $inp('banco' . $n, 'Banco (' . ($i + 1) . ')', 'col-12 col-md-3', 'texto', ['max' => 20])
        . $inp('agencia' . $n, 'Agência', 'col-6 col-md-2', 'texto', ['max' => 20])
        . $inp('conta' . $n, 'Conta', 'col-6 col-md-2', 'texto', ['max' => 20])
        . $inp('ref' . $n, 'Gerente', 'col-6 col-md-3', 'texto', ['max' => 50])
        . $inp('tel' . $n, 'Telefone', 'col-6 col-md-2', 'telefone', ['max' => 15]);
}
$referencias .= $inp('obs_bancaria', 'Observações das referências bancárias', 'col-12', 'blob', ['linhas' => 2, 'max' => 65535]) . '</div>';

$valorQtde = function (string $valor, string $qtde, string $rotulo) use ($inp) {
    return $inp($valor, $rotulo . ' (R$)', 'col-7 col-md-3', 'moeda') . $inp($qtde, 'Quantidade', 'col-5 col-md-2', 'inteiro') . '<div class="col-md-1 d-none d-md-block"></div>';
};
$serasa = '<div class="row">'
    . $inp('serasa_atualizado', 'Serasa atualizado em', 'col-6 col-md-3', 'data')
    . $inp('monitorado_ate', 'Monitorado até', 'col-6 col-md-3', 'data')
    . $inp('perc_pontual', '% de pontualidade', 'col-6 col-md-3', 'decimal', ['maxv' => 100])
    . $inp('qtde_pontual', 'Pagamentos pontuais', 'col-6 col-md-3', 'inteiro')
    . $valorQtde('cheq_devol_empresa', 'qtde_cheq_devol_empresa', 'Cheques devolvidos na empresa')
    . $valorQtde('cheq_devol_outros', 'qtde_cheq_devol_outros', 'Cheques devolvidos em outros')
    . $valorQtde('protestos_empresa', 'qtde_protestos_empresa', 'Protestos na empresa')
    . $valorQtde('protestos_outros', 'qtde_protestos_outros', 'Protestos em outros')
    . $valorQtde('titulos_empresa', 'qtde_titulos_empresa', 'Títulos em atraso na empresa')
    . $valorQtde('titulos_outros', 'qtde_titulos_outros', 'Títulos em atraso em outros')
    . $valorQtde('emprest', 'qtde_emprest', 'Empréstimos')
    . $inp('banco_emprest', 'Banco do empréstimo', 'col-12 col-md-6', 'texto', ['max' => 100])
    . $inp('maior_acumulo', 'Maior acúmulo (R$)', 'col-6 col-md-3', 'moeda')
    . $inp('dt_maior_acumulo', 'Data do maior acúmulo', 'col-6 col-md-3', 'data')
    . $inp('historico', 'Histórico', 'col-12', 'blob', ['linhas' => 3, 'max' => 3000])
    . '</div>';
// HISTORICO é varchar(3000): validado como texto na API
$tiposAdicionais['historico'] = 'texto';

$recolhiveis = $recolhivel('secao_observacoes', 'Observações', 'observações gerais e descrição adicional', $obs)
    . $recolhivel('secao_pessoais', 'Dados pessoais', 'trabalho, pais e cônjuge', $pessoais, 'rotulo-pf d-none')
    . $recolhivel('secao_referencias', 'Referências', 'comerciais, pessoais e bancárias', $referencias)
    . $recolhivel('secao_serasa', 'Restrições externas (Serasa)', 'cheques, protestos, títulos e empréstimos', $serasa);

// Produção (gestão de fotos do desktop): só nas empresas com o recurso
if (empresa_recurso('cliente_producao_fotos')) {
    $recolhiveis .= $recolhivel('secao_producao', 'Produção', 'gestão das fotos do cliente', '<div class="row" data-grupo-adicional="producao">'
        . $chk('utiliza_gestao_fotos', 'Utiliza gestão de fotos', 'col-12 col-md-6 col-xl-4')
        . $chk('utiliza_distribuicao_automatica', 'Distribuição automática', 'col-12 col-md-6 col-xl-4')
        . $chk('renomeia_arquivos', 'Renomeia arquivos (padroniza nomes)', 'col-12 col-md-6 col-xl-4')
        . $chk('correcao_automatica', 'Correção automática', 'col-12 col-md-6 col-xl-4')
        . $sel('tipo_upload', 'Envio dos arquivos', ['RST' => 'Pelo sistema (API)', 'FTP' => 'Por FTP'], 'col-12 col-md-6 col-xl-4')
        . '</div>');
}
// E-commerce: aparece só com integração de loja virtual ligada (GET /cliente/parametros → integracao_loja)
$recolhiveis .= $recolhivel('secao_ecommerce', 'E-commerce', 'integração com a loja virtual', '<div class="row" data-grupo-adicional="ecommerce">'
    . $chk('exibir_preco_api_ecommerce', 'Exibir preço no e-commerce', 'col-12 col-md-6')
    . '<div class="col-6 col-md-3"><div class="form-group"><label>Código no site</label><div class="form-control-plaintext" id="info_cod_site">—</div></div></div>'
    . '<div class="col-6 col-md-3"><div class="form-group"><label>Código Maestria ERP</label><div class="form-control-plaintext" id="info_id_saxweb">—</div></div></div>'
    . '</div>', 'd-none');

$adicionais['recolhiveis'] = '<div class="secoes-recolhiveis mb-3" id="secoes_dados_adicionais">' . $recolhiveis . '</div>'
    . '<script type="application/json" id="tipos_dados_adicionais">' . json_encode($tiposAdicionais, JSON_HEX_TAG) . '</script>';
