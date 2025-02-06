<div id="dados-part" class="content" role="tabpanel" aria-labelledby="dados-part-trigger">
    <div class="row">
        <div class="col-sm-2">
            <div class="form-group has-error">
                <label for="codigo">Código</label>
                <input type="text" class="form-control" id="codigo" name="codigo" value="<?= (isset($venda)) ? $venda->codigo : '' ?>" readonly>
            </div>
        </div>
        <div class="col-sm-2">
            <div class="form-group has-error">
                <label for="id_interna">Id. Interna</label>
                <input type="text" class="form-control" id="id_interna" name="id_interna" value="<?= (isset($venda)) ? $venda->id_interna : '' ?>">
            </div>
        </div>
        <div class="col-sm-4">
            <div class="form-group has-error">
                <label for="filial">Empresa <span class="text-danger font-weight-bold">*</span></label>
                <div class="row">
                    <div class="col-sm-2">
                        <div class="input-group">
                            <input type="text" id="filial_id" class="form-control" name="filial_id" value="<?= (isset($venda->filial)) ? $venda->filial->codigo : '' ?>" required>
                            <div id="filial_spin" class="input-group-append" style="display:none">
                                <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-10">
                        <div class="input-group">
                            <!-- <input type="search" class="form-control" id="filial" name="filial" placeholder="Busque uma empresa" value="<?= (isset($venda->filial)) ? $venda->filial->razao_social : '' ?>" required> -->
                            <span class="form-control span_input" id="filial"><?= (isset($venda->filial)) ? $venda->filial->razao_social : '' ?></span>
                            <div class="input-group-append">
                                <button type="button" id="filial_btn" class="btn btn-default">
                                    <i class="fa fa-search"></i>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
                <p id="empresa_p" class="text-danger"></p>
                <div class="invalid-feedback">Por favor preencha o campo!</div>
            </div>
        </div>
        <div class="col-sm-2">
            <div class="form-group has-error">
                <label for="data_cadastro">Data de Cadastro</label>
                <input type="date" class="form-control" id="data_cadastro" name="data_cadastro" value="<?= (isset($venda)) ? $venda->data_cadastro : date('Y-m-d') ?>" readonly>
            </div>
        </div>
        <div class="col-sm-2">
            <div class="form-group has-error">
                <label for="hora_cadastro">Hora de Cadastro <span class="text-danger font-weight-bold">*</span></label>
                <input type="time" class="form-control" id="hora_cadastro" name="hora_cadastro" value="<?= (isset($venda)) ? $venda->hora_cadastro : date('H:i:s') ?>" readonly>
            </div>
        </div>
    </div>
    <div class="row">
        <!-- Cliente -->
        <div class="col-sm-5">
            <div class="form-group has-error">
                <label for="cliente">Cliente <span class="text-danger font-weight-bold">*</span></label>
                <div class="row">
                    <div class="col-sm-2">
                        <div class="input-group">
                            <input type="text" id="cliente_id" class="form-control" name="cliente_id" value="<?= (isset($venda->cliente)) ? $venda->cliente->codigo : '' ?>" required>
                            <div id="cliente_spin" class="input-group-append" style="display:none">
                                <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-10">
                        <div class="input-group">
                            <span class="form-control span_input" id="cliente"><?= (isset($venda->cliente)) ? $venda->cliente->nome : '' ?></span>
                            <div class="input-group-append">
                                <button type="button" id="cliente_btn" class="btn btn-default span_input">
                                    <i class="fa fa-search"></i>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
                <p id="cliente_p" class="text-danger"></p>
                <div class="invalid-feedback">Por favor preencha o campo!</div>
            </div>
        </div>
        <div class="col-sm-1">
            <div class="form-group has-error">
                <label for="contato">&nbsp;</label><br>
                <button class="btn btn-success" type="button" id="novoClie" data-toggle="modal" data-target="#modal-novo_cliente">Novo Cliente</button>
            </div>
        </div>
        <!-- Telefone -->
        <div class="col-sm-1">
            <div class="form-group has-error">
                <label for="telefone">Telefone</label>
                <input type="text" class="form-control" id="telefone" name="telefone" value="">
            </div>
        </div>
        <!-- Contato -->
        <div class="col-sm-2">
            <div class="form-group has-error">
                <label for="contato">Contato</label>
                <input type="text" class="form-control" id="contato" name="contato" value="<?= (isset($venda)) ? $venda->contato : '' ?>">
            </div>
        </div>
        <!-- Vendedor -->
        <div class="col-sm-3">
            <div class="form-group has-error">
                <label for="vendedor">Vendedor <span class="text-danger font-weight-bold">*</span></label>
                <div class="row">
                    <div class="col-sm-4">
                        <div class="input-group">
                            <input type="text" id="vendedor_id" class="form-control" name="vendedor_id" value="<?= (isset($venda->vendedor)) ? $venda->vendedor->codigo : ((session()->get('user_data')['tipo'] == "V") ? session()->get('user_data')['id'] : '') ?>" required>
                            <div id="vendedor_spin" class="input-group-append" style="display:none">
                                <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-8">
                        <div class="input-group">
                            <span class="form-control span_input" id="vendedor"><?= (isset($venda->vendedor)) ? $venda->vendedor->apelido : ((session()->get('user_data')['tipo'] == "V") ? session()->get('user_data')['nome'] : '') ?></span>
                            <div class="input-group-append">
                                <button type="button" id="vendedor_btn" class="btn btn-default">
                                    <i class="fa fa-search"></i>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
                <p id="vendedor_p" class="text-danger"></p>
                <div class="invalid-feedback">Por favor preencha o campo!</div>
            </div>
        </div>
    </div>
    <div class="row">
        <div class="col-sm-4">
            <div class="form-group has-error">
                <label for="setor">Setor de estoque <span class="text-danger font-weight-bold">*</span></label>
                <div class="row">
                    <div class="col-sm-2">
                        <div class="input-group">
                            <input type="text" id="setor_id" name="setor_id" class="form-control" value="<?= (isset($venda->setor)) ? $venda->setor->codigo : '' ?>" required>
                            <div id="setor_spin" class="input-group-append" style="display:none">
                                <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-10">
                        <div class="input-group">
                            <span class="form-control span_input" id="setor"><?= (isset($venda->setor)) ? $venda->setor->nome : '' ?></span>
                            <div class="input-group-append">
                                <button type="button" id="setor_btn" class="btn btn-default">
                                    <i class="fa fa-search"></i>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
                <p id="setor_p" class="text-danger"></p>
                <div class="invalid-feedback">Por favor preencha o campo!</div>
            </div>
        </div>
        <div class="col-sm-4">&nbsp;</div>
        <!-- <div class="col-sm-4 parametro_campo" id="campo_centro_custo">
            <div class="form-group has-error">
                <label for="centro_custo">Centro de custo</label>
                <div class="row">
                    <div class="col-sm-2">
                        <div class="input-group">
                            <input type="text" id="centro_custo_id" name="centro_custo_id" class="form-control" value="<?= (isset($venda->centro_custo)) ? $venda->centro_custo->codigo : '' ?>">
                            <div id="centro_custo_spin" class="input-group-append" style="display:none">
                                <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-10">
                        <div class="input-group">
                            <span class="form-control span_input" id="centro_custo"><?= (isset($venda->centro_custo)) ? $venda->centro_custo->nome : '' ?></span>
                            <div class="input-group-append">
                                <button type="button" id="centro_custo_btn" class="btn btn-default">
                                    <i class="fa fa-search"></i>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
                <p id="centro_custo_p" class="text-danger"></p>
                <div class="invalid-feedback">Por favor preencha o campo!</div>
            </div>
        </div> -->

        <div class="col-sm-4 parametro_campo" id="campo_tipo_pedido">
            <div class="form-group has-error">
                <label for="tipo_pedido">Tipo de pedido</label>

                <div class="row">
                    <div class="col-sm-2">
                        <div class="input-group">
                            <input type="text" id="tipo_pedido_id" name="tipo_pedido_id" class="form-control" value="<?= (isset($venda->tipo_pedido)) ? $venda->tipo_pedido->codigo : '' ?>">
                            <div id="tipo_pedido_spin" class="input-group-append" style="display:none">
                                <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-10">
                        <div class="input-group">
                            <span class="form-control span_input" id="tipo_pedido"><?= (isset($venda->tipo_pedido)) ? $venda->tipo_pedido->tipo : '' ?></span>
                            <div class="input-group-append">
                                <button type="button" id="tipo_pedido_btn" class="btn btn-default">
                                    <i class="fa fa-search"></i>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
                <p id="tipo_pedido_p" class="text-danger"></p>
                <div class="invalid-feedback">Por favor preencha o campo!</div>
            </div>
        </div>
    </div>

    <button class="btn btn-primary" type="button" id="next_btn">Avançar</button>

    <!-- Começo div hidden -->
    <div hidden>
        <div class="col-sm-4 " id="campo_centro_custo">
            <div class="form-group has-error">
                <label for="centro_custo">Centro de custo</label>
                <div class="row">
                    <div class="col-sm-2">
                        <div class="input-group">
                            <input type="text" id="centro_custo_id" name="centro_custo_id" class="form-control" value="<?= (isset($venda->centro_custo)) ? $venda->centro_custo->codigo : '' ?>">
                            <div id="centro_custo_spin" class="input-group-append" style="display:none">
                                <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-10">
                        <div class="input-group">
                            <span class="form-control span_input" id="centro_custo"><?= (isset($venda->centro_custo)) ? $venda->centro_custo->nome : '' ?></span>
                            <div class="input-group-append">
                                <button type="button" id="centro_custo_btn" class="btn btn-default">
                                    <i class="fa fa-search"></i>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
                <p id="centro_custo_p" class="text-danger"></p>
                <div class="invalid-feedback">Por favor preencha o campo!</div>
            </div>
        </div>
        <div class="col-sm-2 " id="campo_serie">
            <div class="form-group has-error">
                <label for="serie">Série</label>
                <select class="form-control" id="serie"></select>
            </div>
        </div>
        <div class="col-sm-2">
            <div class="form-group has-error">
                <label for="previsao_entrega">Data de Prev. Entrega</label>
                <input type="date" class="form-control" id="previsao_entrega" name="previsao_entrega" value="<?= (isset($venda)) ? $venda->previsao_entrega : '' ?>">
            </div>
        </div>
        <!-- Indicador de presença -->
        <div class="row">
            <div class="col-sm-4">
                <div class="form-group has-error">
                    <label for="indicador_presenca">Indicador de presença do comprador</label>
                    <select class="form-control" id="indicador_presenca">
                        <option value="0" <?= (isset($venda)) ? ($venda->indicador_presenca == 0 ? 'selected' : '') : '' ?>>0 - Não se aplica</option>
                        <option value="1" <?= (isset($venda)) ? ($venda->indicador_presenca == 1 ? 'selected' : '') : '' ?>>1 - Operação presencial</option>
                        <option value="2" <?= (isset($venda)) ? ($venda->indicador_presenca == 2 ? 'selected' : '') : '' ?>>2 - Operação não presencial, pela internet</option>
                        <option value="3" <?= (isset($venda)) ? ($venda->indicador_presenca == 3 ? 'selected' : '') : '' ?>>3 - Operação não presencial, Teleatendimento</option>
                        <option value="4" <?= (isset($venda)) ? ($venda->indicador_presenca == 4 ? 'selected' : '') : '' ?>>4 - NFC-e em operação com entrega a domicílio</option>
                        <option value="5" <?= (isset($venda)) ? ($venda->indicador_presenca == 5 ? 'selected' : '') : '' ?>>5 - Operação presencial, fora do estabelecimento</option>
                        <option value="9" <?= (isset($venda)) ? ($venda->indicador_presenca == 9 ? 'selected' : '') : '' ?>>9 - Operação não presenvial, outros</option>
                    </select>
                </div>
            </div>
            <div class="col-sm-4 parametro_campo" id="campo_intermediador_marketplace">
                <div class="form-group has-error">
                    <label for="intermediador_marketplace_id">Marketplace/Intermediador <span id="intermediador_marketplace_span" class="text-danger font-weight-bold" style="display:none">*</span></label>
                    <div class="row">
                        <div class="col-sm-2">
                            <div class="input-group">
                                <input type="text" id="intermediador_marketplace_id" class="form-control" value="<?= (isset($venda->intermediador_marketplace)) ? $venda->intermediador_marketplace->codigo : '' ?>">
                                <div id="intermediador_marketplace_spin" class="input-group-append" style="display:none">
                                    <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                </div>
                            </div>
                        </div>
                        <div class="col-sm-10">
                            <div class="input-group">
                                <span class="form-control span_input" id="intermediador_marketplace"><?= (isset($venda->intermediador_marketplace)) ? $venda->intermediador_marketplace->nome_fantasia : '' ?></span>
                                <div class="input-group-append">
                                    <button type="button" id="intermediador_marketplace_btn" class="btn btn-default">
                                        <i class="fa fa-search"></i>
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                    <p id="intermediador_marketplace_p" class="text-danger"></p>
                    <div class="invalid-feedback">Por favor preencha o campo!</div>
                </div>
            </div>
            <div class="col-sm-4 parametro_campo" id="campo_intermediador_pagamento">
                <div class="form-group has-error">
                    <label for="intermediador_pagamento_id">Intermediador de pagamentos <span id="intermediador_pagamentos_span" class="text-danger font-weight-bold" style="display:none">*</span></label>
                    <div class="row">
                        <div class="col-sm-2">
                            <div class="input-group">
                                <input type="text" id="intermediador_pagamento_id" class="form-control" value="<?= (isset($venda->intermediador_pagamento)) ? $venda->intermediador_pagamento->codigo : '' ?>">
                                <div id="intermediador_pagamento_spin" class="input-group-append" style="display:none">
                                    <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                </div>
                            </div>
                        </div>
                        <div class="col-sm-10">
                            <div class="input-group">
                                <span class="form-control span_input" id="intermediador_pagamento"><?= (isset($venda->intermediador_pagamento)) ? $venda->intermediador_pagamento->nome_fantasia : '' ?></span>
                                <div class="input-group-append">
                                    <button type="button" id="intermediador_pagamento_btn" class="btn btn-default">
                                        <i class="fa fa-search"></i>
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                    <p id="intermediador_pagamento_p" class="text-danger"></p>
                    <div class="invalid-feedback">Por favor preencha o campo!</div>
                </div>
            </div>
        </div>
    </div>
    <!-- Fim div hidden -->
</div>