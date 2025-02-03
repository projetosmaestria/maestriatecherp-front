<div id="dados-os-part" class="content" role="tabpanel" aria-labelledby="dados-os-part-trigger">
    <!-- Atendimento -->
    <div class="row">
        <div class="col-sm-2">
            <label for="hora_cadastro">Atendimento:</label>
        </div>
        <div class="col-sm-1">
            <div class="form-group">
                <div class="form-check">
                    <input class="form-check-input" id="ext_int_os" type="radio" name="tipo" value="E" required <?= ($method == "view") ? 'disabled' : '' ?>>
                    <label class="form-check-label" for="ext_int_os">Externo</label>
                </div>
            </div>
        </div>
        <div class="col-sm-4">
            <div class="form-group">
                <div class="form-check">
                    <input class="form-check-input" id="ext_int_os" type="radio" name="tipo" value="I" checked="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                    <label class="form-check-label" for="ext_int_os">Interno</label>
                </div>
            </div>
        </div>
    </div>
    <!-- Tipo OS  -->
    <div class="row">
        <div class="col-sm-8">
            <div class="form-group has-error">
                <label for="tipo_os">Tipo de Ordem de Serviço</label>
                <div class="row">
                    <div class="col-sm-2">
                        <div class="input-group">
                            <input type="text" id="tipo_os_id" class="form-control" name="tipo_os_id" value="<?= (isset($venda->tipos_os)) ? $venda->tipos_os->codigo : '' ?>" required>
                            <div id="tipo_os_spin" class="input-group-append" style="display:none">
                                <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-8">
                        <div class="input-group">
                            <span class="form-control span_input" id="tipo_os"><?= (isset($venda->tipo_os)) ? $venda->tipos_os->codigo . ' - ' . $venda->tipos_os->descricao : '' ?></span>
                            <div class="input-group-append">
                                <button type="button" id="tipo_os_btn" class="btn btn-default">
                                    <i class="fa fa-search"></i>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
                <p id="tipo_os_p" class="text-danger"></p>
                <div class="invalid-feedback">Por favor preencha o campo!</div>
            </div>
        </div>
        <div class="col-sm-3">
            <div class="form-group has-error">
                <label for="data_inicio">Inicio do Serviço (Data/Hora)</label>
                <input type="date" class="form-control" id="data_inicio" name="data_inicio" value="<?= (isset($venda)) ? $venda->data_inicio : date('Y-m-d') ?>">
            </div>
        </div>
        <div class="col-sm-1">
            <div class="form-group has-error">
                <label for="data_inicio">&nbsp;</label>
                <input type="time" class="form-control" id="hora_inicio" name="hora_inicio" value="<?= (isset($venda)) ? $venda->hora_inicio : date('H:i') ?>">
            </div>
        </div>
    </div>
    <!-- Produto do Cliente -->
    <div class="row">
        <div class="col-sm-6">
            <div class="form-group has-error">
                <label for="prod_clie">Produto do Cliente</label>
                <div class="row">
                    <div class="col-sm-2">
                        <div class="input-group">
                            <input type="text" id="prod_clie_id" class="form-control" name="prod_clie_id" value="<?= (isset($venda->prod_clie)) ? $venda->prod_clie->codigo : '' ?>" required>
                            <div id="prod_clie_spin" class="input-group-append" style="display:none">
                                <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-10">
                        <div class="input-group">
                            <span class="form-control span_input" id="prod_clie"><?= (isset($venda->prod_clie)) ? $venda->prod_clie->codigo . ' - ' . $venda->prod_clie->descricao : '' ?></span>
                            <div class="input-group-append">
                                <button type="button" id="prod_clie_btn" class="btn btn-default">
                                    <i class="fa fa-search"></i>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
                <p id="prod_clie_p" class="text-danger"></p>
                <div class="invalid-feedback">Por favor preencha o campo!</div>
            </div>
        </div>
        <div class="col-sm-2">
            <div class="form-group has-error">
                <label for="contato">&nbsp;</label><br>
                <button class="btn btn-success" type="button" id="novoPC" data-toggle="modal" data-target="#modal-novo_pc">Novo Prod. Cliente</button>
            </div>
        </div>
        <div class="col-sm-3">
            <div class="form-group has-error">
                <label for="data_inicio">Término do Serviço (Data/Hora)</label>
                <input type="date" class="form-control" id="data_inicio" name="data_inicio" value="">
            </div>
        </div>
        <div class="col-sm-1">
            <div class="form-group has-error">
                <label for="data_inicio">&nbsp;</label>
                <input type="time" class="form-control" id="hora_inicio" name="hora_inicio" value="">
            </div>
        </div>
    </div>
    <!-- Técnicos -->
    <div class="row">
        <div class="col-sm-6">
            <div class="form-group has-error">
                <label for="tecnicoex">Tecnico Execução</label>
                <div class="row">
                    <div class="col-sm-2">
                        <div class="input-group">
                            <input type="text" id="tecnicoex_id" class="form-control" name="tecnicoex_id" value="<?= (isset($venda->tecnicoex)) ? $venda->tecnicoex->codigo : ((session()->get('user_data')['tipo'] == "V") ? session()->get('user_data')['id'] : '') ?>" required>
                            <div id="tecnicoex_spin" class="input-group-append" style="display:none">
                                <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-8">
                        <div class="input-group">
                            <span class="form-control span_input" id="tecnicoex"><?= (isset($venda->tecnicoex)) ? $venda->tecnicoex->codigo . ' - ' . $venda->tecnicoex->apelido : ((session()->get('user_data')['tipo'] == "V") ? session()->get('user_data')['id'] : '') ?></span>
                            <div class="input-group-append">
                                <button type="button" id="tecnicoex_btn" class="btn btn-default">
                                    <i class="fa fa-search"></i>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
                <p id="tecnicoex_p" class="text-danger"></p>
                <div class="invalid-feedback">Por favor preencha o campo!</div>
            </div>
        </div>
        <div class="col-sm-6">
            <div class="form-group has-error">
                <label for="tecnicoos">Tecnico Orçamento</label>
                <div class="row">
                    <div class="col-sm-2">
                        <div class="input-group">
                            <input type="text" id="tecnicoos_id" class="form-control" name="tecnicoos_id" value="<?= (isset($venda->tecnicoos)) ? $venda->tecnicoos->codigo : ((session()->get('user_data')['tipo'] == "V") ? session()->get('user_data')['id'] : '') ?>" required>
                            <div id="tecnicoos_spin" class="input-group-append" style="display:none">
                                <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-8">
                        <div class="input-group">
                            <span class="form-control span_input" id="tecnicoos"><?= (isset($venda->tecnicoos)) ? $venda->tecnicoos->codigo . ' - ' . $venda->tecnicoos->apelido : ((session()->get('user_data')['tipo'] == "V") ? session()->get('user_data')['id'] : '') ?></span>
                            <div class="input-group-append">
                                <button type="button" id="tecnicoos_btn" class="btn btn-default">
                                    <i class="fa fa-search"></i>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
                <p id="tecnicoos_p" class="text-danger"></p>
                <div class="invalid-feedback">Por favor preencha o campo!</div>
            </div>
        </div>

    </div>
    <!-- Observações -->
    <div class="row">
        <div class="col-sm-6">
            <div class="form-group has-error">
                <label for="observacoes">Observação (1)</label>
                <textarea class="form-control" id="observacoes"><?= (isset($venda)) ? $venda->observacoes : '' ?></textarea>
            </div>
        </div>
        <div class="col-sm-6">
            <div class="form-group has-error">
                <label for="observacoes2">Observação (2)</label>
                <textarea class="form-control" id="observacoes2"><?= (isset($venda)) ? $venda->observacoes2 : '' ?></textarea>
            </div>
        </div>
    </div>
    <button class="btn btn-primary" type="button" onclick="stepper.previous()">Voltar</button>
    <button class="btn btn-primary" onclick="stepper.next()">Avançar</button>
</div>