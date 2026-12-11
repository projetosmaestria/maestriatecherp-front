<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo colaborador', 'edit' => 'Editar colaborador', 'view' => 'Colaborador'][$method] ?? 'Colaborador';
$supervisor = $permissoes['supervisor'];
$rhVer = $permissoes['rh_ver'];
$rhBloqueio = ($leitura || !$permissoes['rh_alterar']) ? 'disabled' : '';
$ativacao = has_permission('003.07');
$avisoSupervisor = 'Somente um supervisor altera este campo, como no SAX desktop.';

/** Campo de texto simples. */
$texto = function (string $campo, string $rotulo, array $o = []) use ($bloqueio) {
    $attrs = ($o['max'] ?? '') ? ' maxlength="' . (int) $o['max'] . '"' : '';
    $attrs .= isset($o['tipo']) ? '' : ' autocomplete="off"';
    $attrs .= ($o['modo'] ?? '') ? ' inputmode="' . $o['modo'] . '"' : '';
    $attrs .= ($o['ph'] ?? '') ? ' placeholder="' . esc($o['ph'], 'attr') . '"' : '';
    $desab = $o['desabilitado'] ?? $bloqueio;
    return '<div class="form-group"><label for="' . $campo . '"' . (!empty($o['obrigatorio']) ? ' class="obrigatorio"' : '') . '>' . esc($rotulo) . '</label>'
        . '<input type="' . ($o['tipo'] ?? 'text') . '" class="form-control" id="' . $campo . '" name="' . $campo . '"' . $attrs . ' ' . $desab . '>'
        . (!empty($o['ajuda']) ? '<div class="ajuda">' . esc($o['ajuda']) . '</div>' : '') . '</div>';
};
/** Chave S/N (custom-switch). */
$chave = function (string $campo, string $rotulo, string $ajuda = '', ?string $desab = null, string $aviso = '') use ($bloqueio) {
    $desab = $desab ?? $bloqueio;
    $cadeado = $aviso ? ' <a href="#" class="text-muted small" data-sem-permissao="' . esc($aviso, 'attr') . '" title="Por que não posso alterar?"><i class="fas fa-lock"></i></a>' : '';
    return '<div class="form-group mb-2"><div class="custom-control custom-switch">'
        . '<input type="checkbox" class="custom-control-input" id="' . $campo . '" name="' . $campo . '" ' . $desab . '>'
        . '<label class="custom-control-label" for="' . $campo . '">' . esc($rotulo) . '</label>' . $cadeado . '</div>'
        . ($ajuda ? '<div class="ajuda ml-4">' . esc($ajuda) . '</div>' : '') . '</div>';
};
/** Campo escolhido pela busca padrão: código oculto + texto + botões. */
$busca = function (string $campo, string $rotulo, string $placeholder, string $ajuda = '') use ($leitura) {
    $botoes = $leitura ? '' : '<div class="input-group-append">'
        . '<button type="button" class="btn btn-outline-secondary btn-buscar" data-campo="' . $campo . '" title="Buscar"><i class="fas fa-search"></i></button>'
        . '<button type="button" class="btn btn-outline-secondary btn-limpar" data-campo="' . $campo . '" title="Remover seleção"><i class="fas fa-times"></i></button></div>';
    return '<div class="form-group"><label for="' . $campo . '_texto">' . esc($rotulo) . '</label><input type="hidden" id="' . $campo . '" name="' . $campo . '">'
        . '<div class="input-group"><input type="text" class="form-control campo-busca" id="' . $campo . '_texto" data-campo="' . $campo . '" readonly placeholder="' . esc($placeholder, 'attr') . '"' . ($leitura ? ' disabled' : '') . '>' . $botoes . '</div>'
        . ($ajuda ? '<div class="ajuda">' . esc($ajuda) . '</div>' : '') . '</div>';
};
/** Lista (select) carregada pelo JS. */
$lista = function (string $campo, string $rotulo, string $ajuda = '', ?string $desab = null, string $aviso = '') use ($bloqueio) {
    $desab = $desab ?? $bloqueio;
    $cadeado = $aviso ? ' <a href="#" class="text-muted small" data-sem-permissao="' . esc($aviso, 'attr') . '"><i class="fas fa-lock"></i></a>' : '';
    return '<div class="form-group"><label for="' . $campo . '">' . esc($rotulo) . $cadeado . '</label><select class="form-control" id="' . $campo . '" name="' . $campo . '" ' . $desab . '><option value="">Nenhum</option></select>'
        . ($ajuda ? '<div class="ajuda">' . esc($ajuda) . '</div>' : '') . '</div>';
};
$soSupervisor = $supervisor && !$leitura ? '' : 'disabled';
$avisoSup = $supervisor ? '' : $avisoSupervisor;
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

<div class="content tela" data-supervisor="<?= $supervisor ? 1 : 0 ?>" data-rh="<?= $rhVer ? 1 : 0 ?>" data-usuario="<?= esc((string) (session()->get('user_data')['id'] ?? ''), 'attr') ?>">
    <div class="container-fluid">
        <form id="form-colaborador" novalidate onsubmit="return false" autocomplete="off">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>
            <div class="campo-alerta d-none mb-3" id="alerta_xkeysti">Usuário do suporte do sistema (XKEYSTI): apelido, tipo, situação, acesso, gerar crédito e bloqueio não podem ser alterados.</div>
            <div class="campo-alerta d-none mb-3" id="alerta_integracao">Usuário de integração da API (Parâmetros &gt; Parâmetros da API): é a identidade de um token de integração e não entra no SAX Web, no aplicativo nem no desktop. O que o token pode fazer são as permissões e as empresas liberadas para este usuário. Documentos e endereço não são obrigatórios.</div>

            <!-- Principal -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Principal</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-3">
                            <div class="form-group">
                                <label for="tipo" class="obrigatorio">Tipo</label>
                                <select class="form-control" id="tipo" name="tipo" <?= $bloqueio ?>>
                                    <?php foreach ($tipos as $valor => $nome): ?>
                                        <option value="<?= esc($valor, 'attr') ?>"><?= esc($nome) ?></option>
                                    <?php endforeach ?>
                                </select>
                                <div class="ajuda">Indicação é quem só indica clientes: não tem acesso ao sistema.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6"><?= $texto('nome', 'Nome / razão social', ['obrigatorio' => true, 'max' => 50]) ?></div>
                        <div class="col-12 col-md-3"><?= $texto('apelido', 'Apelido (usuário)', ['obrigatorio' => true, 'max' => 20, 'ajuda' => 'Nome de entrada no sistema. Não pode se repetir.']) ?></div>
                        <div class="col-6 col-md-3"><?= $texto('cpf', 'CPF / CNPJ', ['obrigatorio' => true, 'max' => 18, 'modo' => 'numeric']) ?></div>
                        <div class="col-6 col-md-3"><?= $texto('rg', 'RG / inscrição estadual', ['obrigatorio' => true, 'max' => 20]) ?></div>
                        <div class="col-6 col-md-3"><?= $texto('data_nasc', 'Data de nascimento', ['tipo' => 'date']) ?></div>
                        <div class="col-6 col-md-3"><?= $texto('funcao', 'Função', ['max' => 100, 'ph' => 'Ex.: vendedor externo']) ?></div>
                        <div class="col-6 col-md-3"><?= $texto('telefone', 'Telefone', ['obrigatorio' => true, 'max' => 15, 'modo' => 'tel']) ?></div>
                        <div class="col-6 col-md-3"><?= $texto('celular', 'Celular', ['max' => 15, 'modo' => 'tel']) ?></div>
                        <div class="col-12 col-md-6"><?= $texto('email', 'E-mail', ['tipo' => 'email', 'max' => 50]) ?></div>
                    </div>
                    <div class="row">
                        <div class="col-12 col-md-4">
                            <?= $chave('ativo', 'Ativo', 'Inativo não aparece nas buscas de vendedor e não entra no sistema.') ?>
                            <?= $chave('comissionado', 'Comissionado') ?>
                            <?= $chave('mobile', 'Usa o aplicativo (móbile)') ?>
                        </div>
                        <div class="col-12 col-md-4">
                            <?= $chave('acesso', 'Acesso ao sistema', 'Pode entrar no SAX Web, no aplicativo e no desktop.', $soSupervisor, $avisoSup) ?>
                            <?= $chave('supervisor', 'Supervisor', 'Acesso total, sem depender das permissões.', $soSupervisor, $avisoSup) ?>
                            <?= $chave('bloqueado', 'Bloqueado', 'Não entra no SAX Web nem no aplicativo.', $soSupervisor, $avisoSup) ?>
                            <?= $chave('gerar_pagamento', 'Gerar crédito em conta', '', $soSupervisor, $avisoSup) ?>
                        </div>
                        <div class="col-12 col-md-4">
                            <?= $texto('data_ativacao', 'Data de ativação', ['tipo' => 'date', 'desabilitado' => ($ativacao && !$leitura) ? '' : 'disabled']) ?>
                            <?php if (!$ativacao && !$leitura): ?><div class="ajuda mt-n2 mb-2"><a href="#" <?= bloqueio_permissao('003.07') ?>><i class="fas fa-lock mr-1"></i>Por que não posso alterar?</a></div><?php endif ?>
                            <div class="form-group">
                                <label for="idioma_sistema">Idioma do sistema</label>
                                <select class="form-control" id="idioma_sistema" name="idioma_sistema" <?= $bloqueio ?>>
                                    <option value="PORTUGUES_BRASIL">Português (Brasil)</option>
                                    <option value="ESPANHOL_CASTELHANO">Espanhol</option>
                                </select>
                            </div>
                        </div>
                    </div>
                    <?php if ($method == 'create'): ?>
                        <!-- Usuário Xkey: obrigatório com "Acesso ao sistema" (login pelo e-mail e senha da Xkey); a API confere de novo -->
                        <div class="row d-none" id="linha_xkey_usuario">
                            <div class="col-12 col-md-6">
                                <div class="form-group">
                                    <label for="xkey_usuario_id" id="rotulo_xkey_usuario">Usuário Xkey</label>
                                    <select class="form-control" id="xkey_usuario_id" name="xkey_usuario_id"><option value="">Sem vínculo</option></select>
                                    <div class="ajuda" id="ajuda_xkey_usuario">Com o vínculo, o colaborador entra no SAX Web e no aplicativo com o e-mail e a senha da conta Xkey dele. A lista mostra os usuários da Xkey ligados a esta empresa; para incluir alguém, cadastre-o na Xkey.</div>
                                </div>
                            </div>
                        </div>
                        <p class="ajuda">A senha do colaborador novo começa em branco e já vencida: no primeiro acesso ele cria a própria senha. Um supervisor também pode definir a senha em Mais ações &gt; Alterar senha.</p>
                    <?php endif ?>
                </div>
            </div>

            <!-- Outros dados -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Outros dados</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-4"><?= $lista('grupo_usuario_id', 'Grupo de usuário (permissões)', 'Grupo de onde as permissões podem ser importadas.', $soSupervisor, $avisoSup) ?></div>
                        <div class="col-12 col-md-4"><?= $lista('departamento_id', 'Departamento') ?></div>
                        <div class="col-12 col-md-4"><?= $lista('centro_custo', 'Centro de custo') ?></div>
                        <div class="col-12 col-md-4"><?= $lista('setor', 'Setor no orçamento', 'Setor de estoque que já vem nos orçamentos dele.') ?></div>
                        <div class="col-12 col-md-4"><?= $lista('tipo_pedido', 'Tipo de pedido no orçamento') ?></div>
                        <div class="col-12 col-md-4"><?= $lista('celula_trab_id', 'Célula de trabalho (PPCP)', 'No aplicativo, ao ler o RFID da ordem de produção, o apontamento é da etapa desta célula.') ?></div>
                        <div class="col-12 col-md-4"><?= $busca('cliente_id', 'Cliente vinculado', 'Opcional', 'Cliente usado para gerar crédito ao colaborador.') ?></div>
                        <div class="col-12 col-md-4"><?= $busca('colaborador_supervisor_id', 'Colaborador supervisor', 'Opcional', 'Quem supervisiona este colaborador.') ?></div>
                        <div class="col-6 col-md-4"><?= $texto('cod_barras', 'Código de barras', ['max' => 13, 'modo' => 'numeric', 'ajuda' => 'Em branco, vira o código com 13 dígitos.']) ?></div>
                        <div class="col-6 col-md-4 pt-md-4"><?= $chave('gestor_equipe', 'Supervisor/gestor de equipe') ?></div>
                    </div>
                    <div class="row">
                        <div class="col-12 col-md-6">
                            <?= $chave('gerar_ranque_vendas', 'Exibir no ranqueamento de vendas') ?>
                            <?= $chave('atualizar_clientes_vendedor_aut', 'Atualizar clientes deste vendedor automaticamente') ?>
                            <?= $chave('avisar_vencimento_ultimo_contato', 'Verificar último contato com o cliente') ?>
                            <?= $chave('avisar_solicitacao_ultimo_custo', 'Verificar solicitação de último custo') ?>
                        </div>
                        <div class="col-12 col-md-6">
                            <?= $chave('avisar_vencimento_ferias', 'Receber alerta de vencimento de férias') ?>
                            <?= $chave('avisar_vencimento_recebimento', 'Receber alerta de títulos a receber vencidos') ?>
                            <?= $chave('avisar_cotacao_faturamento', 'Receber alerta de cotação de faturamento') ?>
                        </div>
                        <div class="col-12">
                            <div class="form-group">
                                <label for="observacoes">Observações</label>
                                <textarea class="form-control" id="observacoes" name="observacoes" rows="2" <?= $bloqueio ?>></textarea>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Endereço -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Endereço</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-6 col-md-3"><?= $texto('cep', 'CEP', ['obrigatorio' => true, 'max' => 9, 'modo' => 'numeric', 'ajuda' => 'Ao informar, completa o endereço vazio.']) ?></div>
                        <div class="col-12 col-md-6"><?= $texto('endereco', 'Logradouro', ['max' => 100]) ?></div>
                        <div class="col-6 col-md-3"><?= $texto('numero', 'Número', ['max' => 10]) ?></div>
                        <div class="col-6 col-md-4"><?= $texto('complemento', 'Complemento', ['max' => 100]) ?></div>
                        <div class="col-12 col-md-4"><?= $texto('bairro', 'Bairro', ['max' => 100]) ?></div>
                        <div class="col-8 col-md-3"><?= $texto('cidade', 'Cidade', ['obrigatorio' => true, 'max' => 50]) ?></div>
                        <div class="col-4 col-md-1">
                            <div class="form-group">
                                <label for="estado" class="obrigatorio">UF</label>
                                <select class="form-control" id="estado" name="estado" <?= $bloqueio ?>><option value=""></option>
                                    <?php foreach ($estados as $uf => $nome): ?><option value="<?= esc($uf, 'attr') ?>"><?= esc($uf) ?></option><?php endforeach ?>
                                </select>
                            </div>
                        </div>
                        <input type="hidden" id="cod_cidade_ibge" name="cod_cidade_ibge">
                    </div>
                </div>
            </div>

            <?= $this->include('includes/campo_projuris') ?>
            <?= $this->include('includes/campo_xkeychat_colaborador') ?>

            <div class="secoes-recolhiveis">
                <!-- Recursos humanos: permissão 1011 (sem ela o card aparece com cadeado e a API não devolve os dados) -->
                <div class="card">
                    <div class="card-header">
                        <a <?= $rhVer ? 'data-toggle="collapse" href="#secao_rh" role="button" aria-expanded="false" aria-controls="secao_rh"' : 'href="#" ' . bloqueio_permissao('1011.01') ?>>
                            <span><?= $rhVer ? '' : '<i class="fas fa-lock mr-1"></i>' ?>Recursos humanos <small class="d-none d-md-inline">· contratação, salário, férias, dados bancários, PIX, CTPS e CNH</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <?php if ($rhVer): ?>
                        <div id="secao_rh" class="collapse">
                            <div class="card-body pb-1">
                                <?php if (!$permissoes['rh_alterar'] && !$leitura): ?>
                                    <p class="ajuda"><a href="#" <?= bloqueio_permissao('1011.02') ?>><i class="fas fa-lock mr-1"></i>Você pode ver, mas não alterar os dados de RH.</a></p>
                                <?php endif ?>
                                <div class="row">
                                    <div class="col-6 col-md-3"><?= $texto('data_contrat', 'Data de contratação', ['tipo' => 'date', 'desabilitado' => $rhBloqueio]) ?></div>
                                    <div class="col-6 col-md-3"><?= $texto('data_demissao', 'Data de demissão', ['tipo' => 'date', 'desabilitado' => $rhBloqueio]) ?></div>
                                    <div class="col-6 col-md-3"><?= $texto('num_registro', 'Nº do registro', ['max' => 20, 'desabilitado' => $rhBloqueio]) ?></div>
                                    <div class="col-6 col-md-3"><?= $texto('numero_cnh', 'CNH', ['max' => 30, 'desabilitado' => $rhBloqueio]) ?></div>
                                    <div class="col-6 col-md-3"><?= $texto('ctps_num', 'CTPS número', ['max' => 20, 'desabilitado' => $rhBloqueio]) ?></div>
                                    <div class="col-6 col-md-3"><?= $texto('ctps_serie', 'CTPS série', ['max' => 10, 'desabilitado' => $rhBloqueio]) ?></div>
                                    <div class="col-6 col-md-3"><?= $texto('remuneracao1', 'Remuneração 1 (R$)', ['tipo' => 'number', 'modo' => 'decimal', 'desabilitado' => $rhBloqueio]) ?></div>
                                    <div class="col-6 col-md-3"><?= $texto('remuneracao2', 'Remuneração 2 (R$)', ['tipo' => 'number', 'modo' => 'decimal', 'desabilitado' => $rhBloqueio]) ?></div>
                                    <div class="col-6 col-md-3"><?= $texto('ult_sal_valor', 'Última alteração salarial (R$)', ['tipo' => 'number', 'modo' => 'decimal', 'desabilitado' => $rhBloqueio]) ?></div>
                                    <div class="col-6 col-md-3"><?= $texto('ult_sal_data', 'Data da alteração salarial', ['tipo' => 'date', 'desabilitado' => $rhBloqueio]) ?></div>
                                    <div class="col-6 col-md-3"><?= $texto('ult_ferias_inicio', 'Últimas férias: início', ['tipo' => 'date', 'desabilitado' => $rhBloqueio]) ?></div>
                                    <div class="col-6 col-md-3"><?= $texto('ult_ferias_fim', 'Últimas férias: fim', ['tipo' => 'date', 'desabilitado' => $rhBloqueio]) ?></div>
                                    <div class="col-6 col-md-3"><?= $texto('banco', 'Banco', ['max' => 20, 'desabilitado' => $rhBloqueio]) ?></div>
                                    <div class="col-6 col-md-3"><?= $texto('agencia', 'Agência', ['max' => 20, 'desabilitado' => $rhBloqueio]) ?></div>
                                    <div class="col-6 col-md-3"><?= $texto('conta_corrente', 'Conta', ['max' => 20, 'desabilitado' => $rhBloqueio]) ?></div>
                                    <div class="col-6 col-md-3"><?= $texto('titular', 'Titular da conta', ['max' => 100, 'desabilitado' => $rhBloqueio]) ?></div>
                                    <div class="col-12 col-md-6"><?= $texto('chave_pix', 'Chave PIX', ['max' => 500, 'desabilitado' => $rhBloqueio]) ?></div>
                                    <div class="col-12">
                                        <div class="form-group">
                                            <label for="obs_contrat">Observações de contratação</label>
                                            <textarea class="form-control" id="obs_contrat" name="obs_contrat" rows="2" <?= $rhBloqueio ?>></textarea>
                                        </div>
                                    </div>
                                </div>
                                <p class="ajuda">Estes dados ficam fora da listagem, do filtro avançado, das exportações e do histórico (o histórico registra só que o campo foi alterado).</p>
                            </div>
                        </div>
                    <?php endif ?>
                </div>

                <!-- Conta corrente e comissão -->
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_conta" role="button" aria-expanded="false" aria-controls="secao_conta">
                            <span>Conta corrente e comissão <small class="d-none d-md-inline">· limite, prazo e onde lançar a comissão</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_conta" class="collapse">
                        <div class="card-body pb-1">
                            <div class="row">
                                <div class="col-12 col-md-4">
                                    <?= $chave('calculo_conta_corrente_ativa', 'Conta corrente ativa (calcular)') ?>
                                    <?= $chave('gravar_orcamento_saldo_negativo', 'Gravar orçamento com saldo negativo') ?>
                                </div>
                                <div class="col-6 col-md-3"><?= $texto('limite_conta_corrente_negativo', 'Limite de saldo negativo (R$)', ['tipo' => 'number', 'modo' => 'decimal']) ?></div>
                                <div class="col-6 col-md-2"><?= $texto('prazo_meses_conta_corrente', 'Prazo de visualização (meses)', ['tipo' => 'number', 'modo' => 'numeric']) ?></div>
                                <div class="col-12 col-md-3"><div class="form-group"><label>Saldo atual</label><div class="form-control-plaintext" id="info_saldo">—</div></div></div>
                                <div class="col-12 col-md-4"><?= $busca('comissao_fornecedor_id', 'Fornecedor da comissão', 'Opcional', 'Fornecedor usado no contas a pagar da comissão.') ?></div>
                                <div class="col-12 col-md-4"><?= $lista('comissao_centro_custo_id', 'Centro de custo da comissão') ?></div>
                                <div class="col-12 col-md-4"><?= $lista('comissao_plano_contas_id', 'Plano financeiro da comissão') ?></div>
                            </div>
                        </div>
                    </div>
                </div>

                <?php if ($method != 'create'): ?>
                    <?= $this->include('includes/historico_alteracoes') ?>
                <?php endif ?>
            </div>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/collaborators') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('003.03') ?> href="<?= base_url('general/collaborators/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/collaborators') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
