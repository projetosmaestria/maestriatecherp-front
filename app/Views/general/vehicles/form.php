<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo veículo', 'edit' => 'Editar veículo', 'view' => 'Veículo'][$method] ?? 'Veículo';

/** Campo escolhido pela busca padrão: código oculto + texto + botões de buscar e remover. */
$busca = function (string $campo, string $rotulo, string $placeholder, bool $obrigatorio = false, string $ajuda = '') use ($leitura) {
    $botoes = $leitura ? '' : '<div class="input-group-append">'
        . '<button type="button" class="btn btn-outline-secondary btn-buscar" data-campo="' . $campo . '" title="Buscar"><i class="fas fa-search"></i></button>'
        . '<button type="button" class="btn btn-outline-secondary btn-limpar" data-campo="' . $campo . '" title="Remover seleção"><i class="fas fa-times"></i></button>'
        . '</div>';
    return '<div class="form-group">'
        . '<label for="' . $campo . '_texto"' . ($obrigatorio ? ' class="obrigatorio"' : '') . '>' . esc($rotulo) . '</label>'
        . '<input type="hidden" id="' . $campo . '" name="' . $campo . '">'
        . '<div class="input-group"><input type="text" class="form-control campo-busca" id="' . $campo . '_texto" data-campo="' . $campo . '" readonly placeholder="' . esc($placeholder, 'attr') . '"' . ($leitura ? ' disabled' : '') . '>' . $botoes . '</div>'
        . ($ajuda ? '<div class="ajuda">' . esc($ajuda) . '</div>' : '')
        . '</div>';
};
$opcoes = function (array $lista, string $vazio = '') {
    $html = $vazio !== '' ? '<option value="">' . esc($vazio) . '</option>' : '';
    foreach ($lista as $valor => $nome) {
        $html .= '<option value="' . esc((string) $valor, 'attr') . '">' . esc($nome) . '</option>';
    }
    return $html;
};
$ufs = $opcoes($estados, 'Selecione');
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

<div class="content tela">
    <div class="container-fluid">
        <form id="form-veiculo" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <!-- Identificação -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Identificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="placa" class="obrigatorio">Placa</label>
                                <input type="text" class="form-control text-uppercase" id="placa" name="placa" maxlength="8" autocomplete="off" placeholder="ABC1D23" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="uf_placa">UF da placa</label>
                                <select class="form-control" id="uf_placa" name="uf_placa" <?= $bloqueio ?>><?= $ufs ?></select>
                            </div>
                        </div>
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="renavam">Renavam</label>
                                <input type="text" class="form-control" id="renavam" name="renavam" maxlength="11" inputmode="numeric" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="frota">Frota</label>
                                <input type="text" class="form-control" id="frota" name="frota" maxlength="10" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Número do veículo na frota.</div>
                            </div>
                        </div>
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="ano">Ano</label>
                                <input type="number" class="form-control" id="ano" name="ano" min="1950" max="<?= date('Y') + 1 ?>" inputmode="numeric" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="combustivel">Combustível</label>
                                <select class="form-control" id="combustivel" name="combustivel" <?= $bloqueio ?>>
                                    <?php foreach ($combustiveis as $combustivel): ?>
                                        <option value="<?= esc($combustivel, 'attr') ?>"><?= esc(mb_convert_case($combustivel, MB_CASE_TITLE, 'UTF-8')) ?></option>
                                    <?php endforeach ?>
                                </select>
                            </div>
                        </div>
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="cor">Cor</label>
                                <input type="color" class="form-control p-1" id="cor" name="cor" value="#ffffff" <?= $bloqueio ?>>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Marca e modelo -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Marca e modelo</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-4"><?= $busca('marca_id', 'Marca', 'Selecione a marca', true) ?></div>
                        <div class="col-12 col-md-4"><?= $busca('modelo_id', 'Modelo', 'Selecione a marca primeiro', true, 'Só aparecem os modelos da marca escolhida.') ?></div>
                        <div class="col-12 col-md-4"><?= $busca('tipo_veiculo', 'Tipo de veículo', 'Opcional') ?></div>
                    </div>
                </div>
            </div>

            <!-- Vínculos -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Vínculos</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-4"><?= $busca('cliente_id', 'Cliente', 'Dono do veículo (opcional)') ?></div>
                        <div class="col-12 col-md-4"><?= $busca('transportadora_id', 'Transportadora', 'Opcional') ?></div>
                        <div class="col-12 col-md-4"><?= $busca('device_id', 'Dispositivo de rastreamento', 'Opcional') ?></div>
                    </div>
                </div>
            </div>

            <!-- Pesos e manutenção -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Pesos e manutenção</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-3">
                            <div class="form-group">
                                <label for="tipo_proprietario">Tipo de proprietário</label>
                                <select class="form-control" id="tipo_proprietario" name="tipo_proprietario" <?= $bloqueio ?>><?= $opcoes($tipos_proprietario) ?></select>
                            </div>
                        </div>
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="peso">Peso (kg)</label>
                                <input type="number" class="form-control" id="peso" name="peso" min="0" step="0.01" inputmode="decimal" <?= $bloqueio ?>>
                                <div class="ajuda">Em quilos.</div>
                            </div>
                        </div>
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="tara">Tara (kg)</label>
                                <input type="number" class="form-control" id="tara" name="tara" min="0" step="0.01" inputmode="decimal" <?= $bloqueio ?>>
                                <div class="ajuda">Peso do veículo vazio, em quilos.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-3">
                            <div class="form-group">
                                <label for="controle_revisao">Controle de revisão</label>
                                <select class="form-control" id="controle_revisao" name="controle_revisao" <?= $bloqueio ?>>
                                    <option value="QUILOMETROS">Por quilômetros</option>
                                    <option value="HORAS">Por horas (horímetro)</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-12">
                            <div class="form-group">
                                <label for="observacoes">Observações gerais</label>
                                <textarea class="form-control" id="observacoes" name="observacoes" rows="2" maxlength="255" <?= $bloqueio ?>></textarea>
                            </div>
                        </div>
                    </div>
                    <div class="campo-alerta d-none" id="alerta_peso"></div>
                    <?php if ($method != 'create'): ?>
                        <div class="row d-none" id="manutencao_info">
                            <div class="col-6 col-md-3"><div class="form-group"><label>Último atendimento</label><div class="form-control-plaintext" id="info_ult_atendimento">—</div></div></div>
                            <div class="col-6 col-md-3"><div class="form-group"><label>Último km</label><div class="form-control-plaintext" id="info_ult_km">—</div></div></div>
                            <div class="col-6 col-md-3"><div class="form-group"><label>Última revisão</label><div class="form-control-plaintext" id="info_ult_revisao">—</div></div></div>
                            <div class="col-6 col-md-3"><div class="form-group"><label>Último horímetro</label><div class="form-control-plaintext" id="info_horimetro">—</div></div></div>
                            <div class="col-12"><p class="ajuda mt-n2">Atualizados pela oficina no SAX desktop.</p></div>
                        </div>
                    <?php endif ?>
                </div>
            </div>

            <div class="secoes-recolhiveis">
                <!-- Transporte (CT-e / MDF-e) -->
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_transporte" role="button" aria-expanded="false" aria-controls="secao_transporte">
                            <span>Transporte (CT-e / MDF-e) <small class="d-none d-md-inline">· rodado, carroceria, proprietário e reboque</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_transporte" class="collapse">
                        <div class="card-body pb-1">
                            <div class="row">
                                <div class="col-6 col-md-3">
                                    <div class="form-group">
                                        <label for="tipo_rodado">Tipo de rodado</label>
                                        <select class="form-control" id="tipo_rodado" name="tipo_rodado" <?= $bloqueio ?>><?= $opcoes($tipos_rodado) ?></select>
                                    </div>
                                </div>
                                <div class="col-6 col-md-3">
                                    <div class="form-group">
                                        <label for="tipo_carroceria">Tipo de carroceria</label>
                                        <select class="form-control" id="tipo_carroceria" name="tipo_carroceria" <?= $bloqueio ?>><?= $opcoes($tipos_carroceria) ?></select>
                                    </div>
                                </div>
                                <div class="col-12 col-md-4"><?= $busca('proprietario_id', 'Proprietário (quando não é próprio)', 'Fornecedor proprietário') ?></div>
                                <div class="col-12 col-md-2">
                                    <div class="form-group">
                                        <label for="proprietario_rntrc">RNTRC</label>
                                        <input type="text" class="form-control" id="proprietario_rntrc" name="proprietario_rntrc" maxlength="8" inputmode="numeric" <?= $bloqueio ?>>
                                    </div>
                                </div>
                            </div>

                            <h3 class="h6 mt-2 mb-3 text-muted">Reboque</h3>
                            <div class="row">
                                <div class="col-6 col-md-3">
                                    <div class="form-group">
                                        <label for="reboque_placa">Placa do reboque</label>
                                        <input type="text" class="form-control text-uppercase" id="reboque_placa" name="reboque_placa" maxlength="8" autocomplete="off" <?= $bloqueio ?>>
                                    </div>
                                </div>
                                <div class="col-6 col-md-3">
                                    <div class="form-group">
                                        <label for="reboque_uf">UF do reboque</label>
                                        <select class="form-control" id="reboque_uf" name="reboque_uf" <?= $bloqueio ?>><?= $ufs ?></select>
                                    </div>
                                </div>
                                <div class="col-6 col-md-3">
                                    <div class="form-group">
                                        <label for="reboque_renavam">Renavam do reboque</label>
                                        <input type="text" class="form-control" id="reboque_renavam" name="reboque_renavam" maxlength="11" inputmode="numeric" <?= $bloqueio ?>>
                                    </div>
                                </div>
                                <div class="col-6 col-md-3">
                                    <div class="form-group">
                                        <label for="reboque_tipo_carroceria">Carroceria do reboque</label>
                                        <select class="form-control" id="reboque_tipo_carroceria" name="reboque_tipo_carroceria" <?= $bloqueio ?>><?= $opcoes($tipos_carroceria) ?></select>
                                    </div>
                                </div>
                                <div class="col-6 col-md-3">
                                    <div class="form-group">
                                        <label for="reboque_capacidade">Capacidade (kg)</label>
                                        <input type="number" class="form-control" id="reboque_capacidade" name="reboque_capacidade" min="0" step="0.01" <?= $bloqueio ?>>
                                    </div>
                                </div>
                                <div class="col-6 col-md-3">
                                    <div class="form-group">
                                        <label for="reboque_tara">Tara (kg)</label>
                                        <input type="number" class="form-control" id="reboque_tara" name="reboque_tara" min="0" step="0.01" <?= $bloqueio ?>>
                                    </div>
                                </div>
                                <div class="col-12 col-md-3">
                                    <div class="form-group">
                                        <label for="reboque_tipo_proprietario">Tipo de proprietário</label>
                                        <select class="form-control" id="reboque_tipo_proprietario" name="reboque_tipo_proprietario" <?= $bloqueio ?>>
                                            <option value="0">TAC agregado</option>
                                            <option value="1">TAC independente</option>
                                            <option value="2">Outros</option>
                                        </select>
                                    </div>
                                </div>
                                <div class="col-12 col-md-3">
                                    <div class="form-group">
                                        <label for="reboque_proprietario_rntrc">RNTRC do proprietário</label>
                                        <input type="text" class="form-control" id="reboque_proprietario_rntrc" name="reboque_proprietario_rntrc" maxlength="8" inputmode="numeric" <?= $bloqueio ?>>
                                    </div>
                                </div>
                                <div class="col-12 col-md-6"><?= $busca('reboque_proprietario_id', 'Proprietário do reboque', 'Fornecedor proprietário') ?></div>
                            </div>
                        </div>
                    </div>
                </div>

                <?php if ($method != 'create' && $permissoes['pode_obs']): ?>
                    <!-- Observações do veículo (obs_vei) -->
                    <div class="card">
                        <div class="card-header">
                            <a data-toggle="collapse" href="#secao_obs" role="button" aria-expanded="false" aria-controls="secao_obs">
                                <span>Observações do veículo <small class="d-none d-md-inline">· anotações com data e usuário <span id="resumo_obs"></span></small></span>
                                <i class="fas fa-angle-down"></i>
                            </a>
                        </div>
                        <div id="secao_obs" class="collapse" data-pode-incluir="<?= $permissoes['pode_alterar'] ? 1 : 0 ?>" data-pode-excluir="<?= $permissoes['pode_obs_excluir'] ? 1 : 0 ?>">
                            <div class="card-body">
                                <?php if ($permissoes['pode_alterar']): ?>
                                    <div class="form-group">
                                        <label for="nova_obs">Nova observação</label>
                                        <div class="input-group">
                                            <input type="text" class="form-control" id="nova_obs" maxlength="255" autocomplete="off" placeholder="Ex.: troca de pneus dianteiros">
                                            <div class="input-group-append">
                                                <button type="button" class="btn btn-outline-primary" id="btn_incluir_obs"><i class="fas fa-plus mr-1"></i> Incluir</button>
                                            </div>
                                        </div>
                                    </div>
                                <?php endif ?>
                                <p class="text-muted mb-0" id="obs_status">Carregando...</p>
                                <ul class="historico-lista" id="lista_obs"></ul>
                            </div>
                        </div>
                    </div>
                <?php endif ?>

                <?php if ($method != 'create'): ?>
                    <?= $this->include('includes/historico_alteracoes') ?>
                <?php endif ?>
            </div>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/vehicles') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <?php if ($permissoes['pode_alterar']): ?>
                        <a href="<?= base_url('general/vehicles/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                    <?php endif ?>
                <?php else: ?>
                    <a href="<?= base_url('general/vehicles') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
