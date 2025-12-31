<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
    <div class="container-fluid">
        <div class="row mb-2">
            <div class="col-sm-6">
                <h1 class="m-0">
                    <?= $method == 'create' ? 'Novo Recebimento' : ($method == 'edit' ? 'Editar Recebimento' : 'Visualizar Recebimento') ?>
                </h1>
            </div><!-- /.col -->
            <div class="col-sm-6">
                <ol class="breadcrumb float-sm-right">
                    <li class="breadcrumb-item"><a href="#">Home</a></li>
                    <li class="breadcrumb-item"><?= $method == 'create' ? 'Novo Recebimento' : 'Recebimentos' ?></li>
                    <li class="breadcrumb-item active"><?= $method == 'create' ? 'Criar Novo Recebimento' : ($method == 'edit' ? 'Editar Recebimento' : 'Visualizar Recebimento') ?></li>
                </ol>
            </div><!-- /.col -->
        </div><!-- /.row -->
    </div><!-- /.container-fluid -->
</div>
<!-- /.content-header -->

<!-- Main content -->
<div class="content">
    <div class="container-fluid">
        <div class="row">
            <div class="col-12">
                <div class="card">
                    <?php if ($method == "create" || $method == "edit"): ?>
                        <form method="post">
                    <?php endif ?>

                    <?php if ($method == "view" || $method == "edit"): ?>
                        <input type="hidden" name="id" id="id" value="<?= isset($recebimento) && isset($recebimento->codigo) ? $recebimento->codigo : (isset($id) ? $id : '') ?>">
                    <?php endif ?>

                    <div class="card-body">

                        <div class="row">
                            <div class="col-sm-2">
                                <div class="form-group">
                                    <label for="codigo">Código <span class="text-danger font-weight-bold">*</span></label>
                                    <input type="text" class="form-control" name="codigo" value="<?= $method == 'edit' && isset($recebimento) && isset($recebimento->codigo) ? $recebimento->codigo : '' ?>" disabled>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group">
                                    <label for="data_lancamento">Data Lançamento</label>
                                    <?php
                                    $dataLancamento = date('Y-m-d');
                                    if ($method == 'edit' && isset($recebimento) && isset($recebimento->data_lancamento) && !empty($recebimento->data_lancamento)) {
                                        $dataLancamento = date('Y-m-d', strtotime($recebimento->data_lancamento));
                                    }
                                    ?>
                                    <input type="date" class="form-control" name="data_lancamento" value="<?= $dataLancamento ?>" readonly>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group">
                                    <label for="vencimento">Data Vencimento<span class="text-danger font-weight-bold">*</span></label>
                                    <?php
                                    $vencimento = '';
                                    if ($method == 'edit' && isset($recebimento) && isset($recebimento->vencimento) && !empty($recebimento->vencimento)) {
                                        $vencimento = date('Y-m-d', strtotime($recebimento->vencimento));
                                    }
                                    ?>
                                    <input type="date" class="form-control" name="vencimento" value="<?= $vencimento ?>">
                                </div>
                            </div>
                            <div class="col-sm-2">
                                <div class="form-group">
                                    <label for="competencia">Competência</label>
                                    <?php 
                                    // Formatar competência para exibição no formato MM/YYYY
                                    $competenciaValue = date('m/Y');
                                    if ($method == 'edit' && isset($recebimento) && isset($recebimento->competencia) && !empty($recebimento->competencia)) {
                                        $comp = $recebimento->competencia;
                                        if (strlen($comp) == 6) {
                                            $mes = substr($comp, 0, 2);
                                            $ano = substr($comp, 2, 4);
                                            $competenciaValue = $mes . '/' . $ano;
                                        }
                                    }
                                    ?>
                                    <input type="text" class="form-control" name="competencia" placeholder="00/0000" maxlength="7" value="<?= $competenciaValue ?>" oninput="mascaraMesAno(this)">
                                </div>
                            </div>
                            <div class="col-sm-2">
                                <div class="form-group">
                                    <label for="serie">Série</label>
                                    <?php
                                    $serieSelecionada = isset($recebimento) && isset($recebimento->serie) ? $recebimento->serie->codigo : '';
                                    ?>
                                    <select class="form-control" id="serie" name="serie" required>
                                        <option value="">Carregando...</option>
                                    </select>
                                    <!-- Campo oculto como backup -->
                                    <input type="hidden" id="serie_codigo" name="serie_codigo" value="<?= $serieSelecionada ?>">
                                    <input type="hidden" id="serie_selecionada" value="<?= $serieSelecionada ?>">
                                </div>
                            </div>
                        </div>

                        <div class="row">
                            <div class="col-sm-4">
                                <div class="form-group has-error">
                                    <label for="filial">Empresa <span class="text-danger font-weight-bold">*</span></label>
                                    <div class="row">
                                        <div class="col-sm-2" hidden>
                                            <div class="input-group">
                                                <?php
                                                $filialId = '';
                                                if ($method == 'edit' && isset($recebimento) && isset($recebimento->filial)) {
                                                    $filialId = $recebimento->filial->codigo;
                                                } elseif (isset($venda->filial)) {
                                                    $filialId = $venda->filial->codigo;
                                                }
                                                ?>
                                                <input type="text" id="filial_id" class="form-control" name="filial_id" value="<?= $filialId ?>" required>
                                                <div id="filial_spin" class="input-group-append" style="display:none">
                                                    <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                                </div>
                                            </div>
                                        </div>
                                        <div class="col-sm-12">
                                            <div class="input-group">
                                                <span class="form-control span_input" id="filial" name="filial">
                                                    <?php 
                                                    if ($method == 'edit' && isset($recebimento) && isset($recebimento->filial)) {
                                                        echo $recebimento->filial->codigo . ' / ' . $recebimento->filial->razao_social;
                                                    } elseif (isset($venda->filial)) {
                                                        echo $venda->filial->razao_social;
                                                    } else {
                                                        echo '';
                                                    }
                                                    ?>
                                                </span>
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

                            <div class="col-sm-4">
                                <div class="form-group has-error">
                                    <label for="cliente">Cliente <span class="text-danger font-weight-bold">*</span></label>
                                    <div class="row">
                                        <div class="col-sm-2" hidden>
                                            <div class="input-group">
                                                <?php
                                                $clienteId = '';
                                                if ($method == 'edit' && isset($recebimento) && isset($recebimento->cliente)) {
                                                    $clienteId = $recebimento->cliente->codigo;
                                                } elseif (isset($venda->cliente)) {
                                                    $clienteId = $venda->cliente->codigo;
                                                }
                                                ?>
                                                <input type="text" id="cliente_id" class="form-control" name="cliente_id" value="<?= $clienteId ?>" required>
                                                <div id="cliente_spin" class="input-group-append" style="display:none">
                                                    <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                                </div>
                                            </div>
                                        </div>
                                        <div class="col-sm-12">
                                            <div class="input-group">
                                                <span class="form-control span_input" id="cliente">
                                                    <?php
                                                    if ($method == 'edit' && isset($recebimento) && isset($recebimento->cliente)) {
                                                        $nomeCliente = $recebimento->cliente->nome;
                                                        if (isset($recebimento->cliente->apelido) && $recebimento->cliente->apelido !== $recebimento->cliente->nome) {
                                                            $nomeCliente = $recebimento->cliente->apelido . ' / ' . $recebimento->cliente->nome;
                                                        }
                                                        echo $recebimento->cliente->codigo . ' / ' . $nomeCliente;
                                                    } elseif (isset($venda->cliente)) {
                                                        echo $venda->cliente->nome;
                                                    } else {
                                                        echo '';
                                                    }
                                                    ?>
                                                </span>
                                                <div class="input-group-append">
                                                    <button type="button" id="cliente_btn" class="btn btn-default span_input">
                                                        <i class="fa fa-search"></i>
                                                    </button>
                                                </div>
                                                <div class="input-group-append">
                                                    <button type="button" class="btn btn-success" id="novoClie" data-toggle="modal" data-target="#modal-novo_cliente" title="Novo Cliente">
                                                        <i class="fas fa-plus"></i>
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                    <p id="cliente_p" class="text-danger"></p>
                                    <div class="invalid-feedback">Por favor preencha o campo!</div>
                                </div>
                            </div>

                            <div class="col-sm-4">
                                <div class="form-group has-error">
                                    <label for="vendedor">Vendedor <span class="text-danger font-weight-bold">*</span></label>
                                    <div class="row">
                                        <div class="col-sm-4" hidden>
                                            <div class="input-group">
                                                <?php
                                                $vendedorId = '';
                                                if ($method == 'edit' && isset($recebimento) && isset($recebimento->vendedor)) {
                                                    $vendedorId = $recebimento->vendedor->codigo;
                                                } elseif (isset($venda->vendedor)) {
                                                    $vendedorId = $venda->vendedor->codigo;
                                                } elseif (session()->get('user_data')['tipo'] == "V") {
                                                    $vendedorId = session()->get('user_data')['id'];
                                                }
                                                ?>
                                                <input type="text" id="vendedor_id" class="form-control" name="vendedor_id" value="<?= $vendedorId ?>" required>
                                                <div id="vendedor_spin" class="input-group-append" style="display:none">
                                                    <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                                </div>
                                            </div>
                                        </div>
                                        <div class="col-sm-12">
                                            <div class="input-group">
                                                <span class="form-control span_input" id="vendedor">
                                                    <?php
                                                    if ($method == 'edit' && isset($recebimento) && isset($recebimento->vendedor)) {
                                                        echo $recebimento->vendedor->codigo . ' / ' . $recebimento->vendedor->nome;
                                                    } elseif (isset($venda->vendedor)) {
                                                        echo $venda->vendedor->apelido;
                                                    } elseif (session()->get('user_data')['tipo'] == "V") {
                                                        echo session()->get('user_data')['nome'];
                                                    } else {
                                                        echo '';
                                                    }
                                                    ?>
                                                </span>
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
                                <div class="form-group">
                                    <label for="documento">Nº Documento</label>
                                    <input type="text" class="form-control" name="documento" value="<?= $method == 'edit' && isset($recebimento) && isset($recebimento->documento) ? $recebimento->documento : '' ?>">
                                </div>
                            </div>
                            <div class="col-sm-4">
                                <div class="form-group">
                                    <label for="numero_bloqueto">Nº Bloqueto</label>
                                    <input type="text" class="form-control" name="numero_bloqueto" value="<?= $method == 'edit' && isset($recebimento) && isset($recebimento->num_bloqueto) ? $recebimento->num_bloqueto : '' ?>">
                                </div>
                            </div>
                            <div class="col-sm-4">
                                <div class="form-group">
                                    <label for="faturamento_id">Faturamento</label>
                                    <div class="row">
                                        <div class="col-sm-2" hidden>
                                            <div class="input-group">
                                                <?php
                                                $faturamentoId = '';
                                                if ($method == 'edit' && isset($recebimento) && isset($recebimento->chave_mvto)) {
                                                    $faturamentoId = $recebimento->chave_mvto;
                                                } elseif (isset($venda->financeiro)) {
                                                    $faturamentoId = $venda->financeiro->codigo;
                                                }
                                                ?>
                                                <input type="text" id="faturamento_id" name="faturamento_id" class="form-control" value="<?= $faturamentoId ?>" required>
                                                <div id="faturamento_spin" class="input-group-append" style="display:none">
                                                    <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                                </div>
                                            </div>
                                        </div>
                                        <div class="col-sm-12">
                                            <div class="input-group">
                                                <span class="form-control span_input" id="faturamento">
                                                    <?php
                                                    if ($method == 'edit' && isset($recebimento) && isset($recebimento->faturamento)) {
                                                        echo $recebimento->faturamento->numero_nf;
                                                    } elseif (isset($venda->faturamento)) {
                                                        echo $venda->faturamento->numero_nf;
                                                    } else {
                                                        echo '';
                                                    }
                                                    ?>
                                                </span>
                                                <div class="input-group-append">
                                                    <button type="button" id="faturamento_btn" class="btn btn-default">
                                                        <i class="fa fa-search"></i>
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                    <p id="faturamento_p" class="text-danger"></p>
                                    <div class="invalid-feedback">Por favor preencha o campo!</div>
                                </div>
                            </div>
                        </div>

                        <div class="row">
                            <div class="col-sm-3">
                                <div class="form-group">
                                    <label for="valor">Valor</label>
                                    <?php
                                    $valor = '';
                                    if ($method == 'edit' && isset($recebimento) && isset($recebimento->valor)) {
                                        $valor = number_format($recebimento->valor, 2, ',', '.');
                                    }
                                    ?>
                                    <input type="text" class="form-control text-end" name="valor" placeholder="0.00" style="text-align: right;" value="<?= $valor ?>">
                                </div>
                            </div>
                            <div class="col-sm-2">
                                <div class="form-group">
                                    <label for="acrescimo">Acréscimo</label>
                                    <?php
                                    $acrescimo = '';
                                    if ($method == 'edit' && isset($recebimento) && isset($recebimento->acrescimo)) {
                                        $acrescimo = number_format($recebimento->acrescimo, 2, ',', '.');
                                    }
                                    ?>
                                    <input type="text" class="form-control text-end" name="acrescimo" placeholder="0.00" style="text-align: right;" value="<?= $acrescimo ?>">
                                </div>
                            </div>
                            <div class="col-sm-2">
                                <div class="form-group">
                                    <label for="juros">Juros</label>
                                    <?php
                                    $juros = '';
                                    if ($method == 'edit' && isset($recebimento) && isset($recebimento->juros)) {
                                        $juros = number_format($recebimento->juros, 2, ',', '.');
                                    }
                                    ?>
                                    <input type="text" class="form-control text-end" name="juros" placeholder="0.00" style="text-align: right;" value="<?= $juros ?>">
                                </div>
                            </div>
                            <div class="col-sm-2">
                                <div class="form-group">
                                    <label for="desconto">Desconto</label>
                                    <?php
                                    $desconto = '';
                                    if ($method == 'edit' && isset($recebimento) && isset($recebimento->desconto)) {
                                        $desconto = number_format($recebimento->desconto, 2, ',', '.');
                                    }
                                    ?>
                                    <input type="text" class="form-control text-end" name="desconto" placeholder="0.00" style="text-align: right;" value="<?= $desconto ?>">
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group">
                                    <label for="valor_acrescimo">Valor + Acréscimo</label>
                                    <?php
                                    $valorAcrescimo = '';
                                    if ($method == 'edit' && isset($recebimento)) {
                                        $valorTotal = ($recebimento->valor + $recebimento->acrescimo + $recebimento->juros - $recebimento->desconto);
                                        $valorAcrescimo = number_format($valorTotal, 2, ',', '.');
                                    }
                                    ?>
                                    <input type="text" class="form-control text-end" name="valor_acrescimo" placeholder="0.00" disabled style="text-align: right;" value="<?= $valorAcrescimo ?>">
                                </div>
                            </div>
                        </div>

                        <div class="row">
                            <div class="col-sm-6">
                                <div class="form-group">
                                    <label for="tipo_recebimento_id">Tipo de Recebimento<span class="text-danger font-weight-bold">*</span></label>
                                    <div class="row">
                                        <div class="col-sm-2" hidden>
                                            <div class="input-group">
                                                <?php
                                                $tipoRecebimentoId = '';
                                                if ($method == 'edit' && isset($recebimento) && isset($recebimento->tipo_recebimento)) {
                                                    $tipoRecebimentoId = $recebimento->tipo_recebimento->codigo;
                                                } elseif (isset($venda->tipo_recebimento)) {
                                                    $tipoRecebimentoId = $venda->tipo_recebimento->codigo;
                                                }
                                                ?>
                                                <input type="text" id="tipo_recebimento_id" name="tipo_recebimento_id" class="form-control" value="<?= $tipoRecebimentoId ?>" required>
                                                <div id="tipo_recebimento_spin" class="input-group-append" style="display:none">
                                                    <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                                </div>
                                            </div>
                                        </div>
                                        <div class="col-sm-12">
                                            <div class="input-group">
                                                <span class="form-control span_input" id="tipo_recebimento">
                                                    <?php
                                                    if ($method == 'edit' && isset($recebimento) && isset($recebimento->tipo_recebimento)) {
                                                        echo $recebimento->tipo_recebimento->codigo . ' / ' . $recebimento->tipo_recebimento->descricao;
                                                    } elseif (isset($venda->tipo_recebimento)) {
                                                        echo $venda->tipo_recebimento->descricao;
                                                    } else {
                                                        echo '';
                                                    }
                                                    ?>
                                                </span>
                                                <div class="input-group-append">
                                                    <button type="button" id="tipo_recebimento_btn" class="btn btn-default">
                                                        <i class="fa fa-search"></i>
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                    <p id="tipo_recebimento_p" class="text-danger"></p>
                                    <div class="invalid-feedback">Por favor preencha o campo!</div>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group">
                                    <label for="desconto_pontualidade">Desconto Pontualidade</label>
                                    <?php
                                    $descontoPontualidade = '';
                                    if ($method == 'edit' && isset($recebimento) && isset($recebimento->desconto_pontualidade)) {
                                        $descontoPontualidade = number_format($recebimento->desconto_pontualidade, 2, ',', '.');
                                    }
                                    ?>
                                    <input type="text" class="form-control text-end" name="desconto_pontualidade" id="desconto_pontualidade" placeholder="0.00" style="text-align: right;" value="<?= $descontoPontualidade ?>">
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group">
                                    <label for="prazo_pontualidade">Prazo Pontualidade (dias)</label>
                                    <input type="text" class="form-control text-end" name="prazo_pontualidade" id="prazo_pontualidade" placeholder="0" style="text-align: right;" value="<?= $method == 'edit' && isset($recebimento) && isset($recebimento->prazo_pontualidade) ? $recebimento->prazo_pontualidade : '' ?>">
                                </div>
                            </div>
                        </div>

                        <div class="row">
                            <div class="col-sm-6">
                                <div class="col-sm-12">
                                    <div class="form-group">
                                        <label for="plano_financeiro_id">Plano Financeiro<span class="text-danger font-weight-bold">*</span></label>
                                        <div class="row">
                                            <div class="col-sm-2" hidden>
                                                <div class="input-group">
                                                    <?php
                                                    $planoFinanceiroId = '';
                                                    if ($method == 'edit' && isset($recebimento) && isset($recebimento->plano_financeiro)) {
                                                        $planoFinanceiroId = $recebimento->plano_financeiro->codigo;
                                                    } elseif (isset($venda->plano_financeiro)) {
                                                        $planoFinanceiroId = $venda->plano_financeiro->codigo;
                                                    }
                                                    ?>
                                                    <input type="text" id="plano_financeiro_id" name="plano_financeiro_id" class="form-control" value="<?= $planoFinanceiroId ?>" required>
                                                    <div id="plano_financeiro_spin" class="input-group-append" style="display:none">
                                                        <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                                    </div>
                                                </div>
                                            </div>
                                            <div class="col-sm-12">
                                                <div class="input-group">
                                                    <span class="form-control span_input" id="plano_financeiro">
                                                        <?php
                                                        if ($method == 'edit' && isset($recebimento) && isset($recebimento->plano_financeiro)) {
                                                            echo $recebimento->plano_financeiro->codigo . ' / ' . $recebimento->plano_financeiro->descricao;
                                                        } elseif (isset($venda->plano_financeiro)) {
                                                            echo $venda->plano_financeiro->descricao;
                                                        } else {
                                                            echo '';
                                                        }
                                                        ?>
                                                    </span>
                                                    <div class="input-group-append">
                                                        <button type="button" id="plano_financeiro_btn" class="btn btn-default">
                                                            <i class="fa fa-search"></i>
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                        <p id="plano_financeiro_p" class="text-danger"></p>
                                        <div class="invalid-feedback">Por favor preencha o campo!</div>
                                    </div>
                                </div>
                                <div class="col-sm-12">
                                    <div class="form-group">
                                        <label for="centro_custo_id">Centro de Custo<span class="text-danger font-weight-bold">*</span></label>
                                        <div class="row">
                                            <div class="col-sm-2" hidden>
                                                <div class="input-group">
                                                    <?php
                                                    $centroCustoId = '';
                                                    if ($method == 'edit' && isset($recebimento) && isset($recebimento->centro_custo)) {
                                                        $centroCustoId = $recebimento->centro_custo->codigo;
                                                    } elseif (isset($venda->centro_custo)) {
                                                        $centroCustoId = $venda->centro_custo->codigo;
                                                    }
                                                    ?>
                                                    <input type="text" id="centro_custo_id" name="centro_custo_id" class="form-control" value="<?= $centroCustoId ?>" required>
                                                    <div id="centro_custo_spin" class="input-group-append" style="display:none">
                                                        <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                                    </div>
                                                </div>
                                            </div>
                                            <div class="col-sm-12">
                                                <div class="input-group">
                                                    <span class="form-control span_input" id="centro_custo">
                                                        <?php
                                                        if ($method == 'edit' && isset($recebimento) && isset($recebimento->centro_custo)) {
                                                            echo $recebimento->centro_custo->codigo . ' / ' . $recebimento->centro_custo->descricao;
                                                        } elseif (isset($venda->centro_custo)) {
                                                            echo $venda->centro_custo->descricao;
                                                        } else {
                                                            echo '';
                                                        }
                                                        ?>
                                                    </span>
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
                            </div>
                            <div class="col-sm-6">
                                <div class="card">
                                    <div class="card-body">
                                        <div class="col-sm-12">
                                            <div class="form-group">
                                                <label for="projeto_id">Projeto</label>
                                                <div class="row">
                                                    <div class="col-sm-2" hidden>
                                                        <div class="input-group">
                                                            <?php
                                                            $projetoId = '';
                                                            if ($method == 'edit' && isset($recebimento) && isset($recebimento->projeto)) {
                                                                $projetoId = $recebimento->projeto->codigo;
                                                            } elseif (isset($venda->projeto)) {
                                                                $projetoId = $venda->projeto->codigo;
                                                            }
                                                            ?>
                                                            <input type="text" id="projeto_id" name="projeto_id" class="form-control" value="<?= $projetoId ?>">
                                                            <div id="projeto_spin" class="input-group-append" style="display:none">
                                                                <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <div class="col-sm-12">
                                                        <div class="input-group">
                                                            <span class="form-control span_input" id="projeto">
                                                                <?php
                                                                if ($method == 'edit' && isset($recebimento) && isset($recebimento->projeto)) {
                                                                    echo $recebimento->projeto->codigo . ' / ' . $recebimento->projeto->descricao;
                                                                } elseif (isset($venda->projeto)) {
                                                                    echo $venda->projeto->descricao;
                                                                } else {
                                                                    echo '';
                                                                }
                                                                ?>
                                                            </span>
                                                            <div class="input-group-append">
                                                                <button type="button" id="projeto_btn" class="btn btn-default">
                                                                    <i class="fa fa-search"></i>
                                                                </button>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                                <p id="projeto_p" class="text-danger"></p>
                                                <div class="invalid-feedback">Por favor preencha o campo!</div>
                                            </div>
                                        </div>
                                        <div class="col-sm-12">
                                            <div class="form-group">
                                                <label for="atividade_id">Atividade</label>
                                                <div class="row">
                                                    <div class="col-sm-2" hidden>
                                                        <div class="input-group">
                                                            <?php
                                                            $atividadeId = '';
                                                            if ($method == 'edit' && isset($recebimento) && isset($recebimento->atividade)) {
                                                                $atividadeId = $recebimento->atividade->codigo;
                                                            } elseif (isset($venda->atividade)) {
                                                                $atividadeId = $venda->atividade->codigo;
                                                            }
                                                            ?>
                                                            <input type="text" id="atividade_id" name="atividade_id" class="form-control" value="<?= $atividadeId ?>">
                                                            <div id="atividade_spin" class="input-group-append" style="display:none">
                                                                <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <div class="col-sm-12">
                                                        <div class="input-group">
                                                            <span class="form-control span_input" id="atividade">
                                                                <?php
                                                                if ($method == 'edit' && isset($recebimento) && isset($recebimento->atividade)) {
                                                                    echo $recebimento->atividade->codigo . ' / ' . $recebimento->atividade->descricao;
                                                                } elseif (isset($venda->atividade)) {
                                                                    echo $venda->atividade->descricao;
                                                                } else {
                                                                    echo '';
                                                                }
                                                                ?>
                                                            </span>
                                                            <div class="input-group-append">
                                                                <button type="button" id="atividade_btn" class="btn btn-default">
                                                                    <i class="fa fa-search"></i>
                                                                </button>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                                <p id="atividade_p" class="text-danger"></p>
                                                <div class="invalid-feedback">Por favor preencha o campo!</div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div class="row">
                            <div class="col-sm-12">
                                <div class="form-group">
                                    <label for="historico">Histórico</label>
                                    <textarea name="historico" id="historico" class="form-control"><?= $method == 'edit' && isset($recebimento) && isset($recebimento->historico) ? $recebimento->historico : '' ?></textarea>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="card-footer">
                        <?php if ($method == "create" || $method == "edit"): ?>
                            <button type="submit" class="btn btn-primary btnSave">Salvar</button>
                        <?php endif ?>
                        <a href="" class="btn btn-warning">Baixar</a>
                        <a href="javascript:window.history.go(-1);" class="btn btn-default">Voltar</a>
                    </div>

                    <?php if ($method == "create" || $method == "edit"): ?>
                        </form>
                    <?php endif ?>
                </div>
                <!-- /.card -->
            </div>
            <!-- /.col -->
        </div>
        <!-- /.row -->
    </div>
    <!-- /.container-fluid -->
</div>
<!-- /.container -->

<!-- Scripts -->
<script>
    function mascaraMesAno(input) {
        let valor = input.value;
        valor = valor.replace(/\D/g, "");

        if (valor.length > 2) {
            valor = valor.substring(0, 2) + "/" + valor.substring(2, 6);
        }

        input.value = valor;
    }

    function calcularValorTotal() {
        // Obtém os elementos
        const valorInput = document.querySelector('input[name="valor"]');
        const acrescimoInput = document.querySelector('input[name="acrescimo"]');
        const jurosInput = document.querySelector('input[name="juros"]');
        const descontoInput = document.querySelector('input[name="desconto"]');
        const valorAcrescimoInput = document.querySelector('input[name="valor_acrescimo"]');
        
        // Converte os valores para números
        const valor = parseFloat(valorInput.value.replace(',', '.')) || 0;
        const acrescimo = parseFloat(acrescimoInput.value.replace(',', '.')) || 0;
        const juros = parseFloat(jurosInput.value.replace(',', '.')) || 0;
        const desconto = parseFloat(descontoInput.value.replace(',', '.')) || 0;
        
        // Calcula o total
        const total = valor + acrescimo + juros - desconto;
        
        // Atualiza o campo
        valorAcrescimoInput.value = total.toFixed(2).replace('.', ',');
    }

    // Função para carregar série em modo de edição
    function loadSerieForEdit(filialId, serieId) {
        if (!filialId || !serieId) return;
        
        // Simule uma requisição para buscar séries da filial
        // Você precisa implementar a chamada API real aqui
        fetch('/api/serie?filial=' + filialId)
            .then(response => response.json())
            .then(data => {
                let html = '<option value="">Selecione...</option>';
                data.data.forEach(function(item) {
                    let selected = (item.id == serieId) ? 'selected' : '';
                    html += '<option value="' + item.id + '" ' + selected + '>' + item.nome + '</option>';
                });
                $('#serie').html(html);
            })
            .catch(error => {
                console.error('Erro ao carregar séries:', error);
                $('#serie').html('<option value="">Erro ao carregar</option>');
            });
    }

    // Adiciona os eventos quando a página carregar
    document.addEventListener('DOMContentLoaded', function() {
        // Seleciona todos os campos relevantes
        const camposCalculo = [
            'input[name="valor"]',
            'input[name="acrescimo"]',
            'input[name="juros"]',
            'input[name="desconto"]'
        ];
        
        // Adiciona evento a cada campo
        camposCalculo.forEach(seletor => {
            const campo = document.querySelector(seletor);
            if (campo) {
                campo.addEventListener('input', calcularValorTotal);
                campo.addEventListener('change', calcularValorTotal);
            }
        });
        
        // Calcula o valor inicial
        calcularValorTotal();
        
        // Se estiver em modo de edição e tiver dados de série, carregar a série
        <?php if ($method == 'edit' && isset($recebimento) && isset($recebimento->filial) && isset($recebimento->serie)): ?>
            setTimeout(function() {
                loadSerieForEdit(
                    <?= $recebimento->filial->codigo ?>, 
                    <?= $recebimento->serie->codigo ?>
                );
            }, 1000);
        <?php endif; ?>
    });
</script>

<!-- Models -->

<!-- Empresas -->
<div class="modal fade" id="modal-empresa" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Empresas</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-empresa" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Código</th>
                            <th>Razão social</th>
                            <th>Nome fantasía</th>
                            <th>CPF/CNPJ</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Modal Cliente -->
<div class="modal fade" id="modal-cliente" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Clientes</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-cliente" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Código</th>
                            <th>Tipo</th>
                            <th id="teste_nome">Nome</th>
                            <th>Documento</th>
                            <th>Telefone</th>
                            <th>Cidade</th>
                            <th>Ativo</th>
                            <th>Data Cadastro</th>
                            <th></th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Alterar Cliente -->
<div class="modal fade" id="modal-edit_cliente" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Alteração de Clientes</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="row">
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="codigo">Código do Cliente</label>
                            <div class="input-group">
                                <input type="text" class="form-control" id="codigo" name="cliente_codigo" readonly>
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="codigo">Tipo de Pessoa</label>
                            <div class="row mt-2">
                                <div class="col-sm-6">
                                    <div class="form-check">
                                        <input class="form-check-input" id="tipo_f" type="radio" name="cliente_tipo" value="F" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                        <label class="form-check-label" for="tipo_f">Físico</label>
                                    </div>
                                </div>
                                <div class="col-sm-6">
                                    <div class="form-check">
                                        <input class="form-check-input" id="tipo_j" type="radio" name="cliente_tipo" value="J" checked required <?= ($method == "view") ? 'disabled' : '' ?>>
                                        <label class="form-check-label" for="tipo_j">Jurídico</label>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="codigo">Status</label>
                            <div class="row mt-2">
                                <div class="col-sm-6">
                                    <div class="form-check">
                                        <input class="form-check-input" type="radio" name="cliente_ativo" id="ativo" value="S">
                                        <label class="form-check-label" for="ativo">Ativo</label>
                                    </div>
                                </div>
                                <div class="col-sm-6">
                                    <div class="form-check">
                                        <input class="form-check-input" type="radio" name="cliente_ativo" id="inativo" value="N">
                                        <label class="form-check-label" for="inativo">Inativo</label>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="row">
                    <div class="col-sm-3">
                        <div class="form-group">
                            <label for="doc">Documento <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="doc" name="cliente_doc" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-5">
                        <div class="form-group">
                            <label for="nome">Nome <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="nome" name="cliente_nome" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="apelido">Apelido</label>
                            <input type="text" class="form-control" id="apelido" name="cliente_apelido" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                </div>

                <div class="row">
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="telefone">Telefone <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="telefone" name="cliente_telefone" value="" required data-inputmask="'mask': ['(99) 9999-9999', '(99) 99999-9999']" data-mask <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="email">E-Mail <span class="text-danger font-weight-bold">*</span></label>
                            <input type="email" class="form-control" id="email" name="cliente_email" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="rg">RG</label>
                            <input type="text" class="form-control" id="rg" name="cliente_rg" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                </div>

                <div class="row">
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="cep">CEP <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="cep" name="cliente_cep" value="" onblur="findLocation(this.value)" required data-inputmask='"mask": "99999-999"' data-mask <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-5">
                        <div class="form-group">
                            <label for="logradouro">Logradouro <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="logradouro" name="cliente_endereco" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="numero">Número <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="numero" name="cliente_numero" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-3">
                        <div class="form-group">
                            <label for="complemento">Complemento</label>
                            <input type="text" class="form-control" id="complemento" name="cliente_complemento" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                </div>

                <div class="row">
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="bairro">Bairro <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="bairro" name="cliente_bairro" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="cidade">Cidade <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="cidade" name="cliente_cidade" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="estado">Estado <span class="text-danger font-weight-bold">*</span></label>
                            <select id="estado" name="cliente_estado" class="form-control" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                <option value="">Selecione</option>
                                <?php foreach ($estados as $sigla => $nome): ?>
                                    <option value="<?= $sigla ?>"><?= $nome ?></option>
                                <?php endforeach ?>
                            </select>
                        </div>
                    </div>
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="cod_cidade_ibge">Código IBGE</label>
                            <input type="text" class="form-control" id="cod_cidade_ibge" name="cliente_codibge" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <button type="submit" class="btn btn-primary" id="editClie_btn">Salvar</button>
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Modal Novo Cliente -->
<div class="modal fade" id="modal-novo_cliente" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Cadastro de Clientes</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="row">
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="codigo">Tipo de Pessoa</label>
                            <div class="row mt-2">
                                <div class="col-sm-6">
                                    <div class="form-check">
                                        <input class="form-check-input" id="tipo_f" type="radio" name="tipo" value="F" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                        <label class="form-check-label" for="tipo_f">Físico</label>
                                    </div>
                                </div>
                                <div class="col-sm-6">
                                    <div class="form-check">
                                        <input class="form-check-input" id="tipo_j" type="radio" name="tipo" value="J" checked required <?= ($method == "view") ? 'disabled' : '' ?>>
                                        <label class="form-check-label" for="tipo_j">Jurídico</label>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="row">
                    <div class="col-sm-3">
                        <div class="form-group">
                            <label for="doc">Documento <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="doc" name="doc" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-5">
                        <div class="form-group">
                            <label for="nome">Nome <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="nome" name="nome" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="apelido">Apelido</label>
                            <input type="text" class="form-control" id="apelido" name="apelido" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                </div>

                <div class="row">
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="telefone">Telefone <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="telefone" name="telefone" value="" required data-inputmask="'mask': ['(99) 9999-9999', '(99) 99999-9999']" data-mask <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="email">E-Mail <span class="text-danger font-weight-bold">*</span></label>
                            <input type="email" class="form-control" id="email" name="email" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="rg">RG</label>
                            <input type="text" class="form-control" id="rg" name="rg" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                </div>

                <div class="row">
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="cep">CEP <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="cep" name="cep" value="" onblur="findLocation(this.value)" required data-inputmask='"mask": "99999-999"' data-mask <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-5">
                        <div class="form-group">
                            <label for="logradouro">Logradouro <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="logradouro" name="logradouro" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="numero">Número <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="numero" name="numero" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-3">
                        <div class="form-group">
                            <label for="complemento">Complemento</label>
                            <input type="text" class="form-control" id="complemento" name="complemento" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                </div>

                <div class="row">
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="bairro">Bairro <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="bairro" name="bairro" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="cidade">Cidade <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="cidade" name="cidade" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="estado">Estado <span class="text-danger font-weight-bold">*</span></label>
                            <select id="estado" name="estado" class="form-control" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                <option value="">Selecione</option>
                                <?php foreach ($estados as $sigla => $nome): ?>
                                    <option value="<?= $sigla ?>"><?= $nome ?></option>
                                <?php endforeach ?>
                            </select>
                        </div>
                    </div>
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="cod_cidade_ibge">Código IBGE</label>
                            <input type="text" class="form-control" id="cod_cidade_ibge" name="codibge" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <button type="submit" class="btn btn-primary" id="novoClie_btn">Salvar</button>
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Vendedor -->
<div class="modal fade" id="modal-vendedor" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Vendedor</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-vendedor" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Nome</th>
                            <th>Apelido</th>
                            <th>Cidade</th>
                            <th>Estado</th>
                            <th>Tipo</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Forma de pagamento -->
<div class="modal fade" id="modal-tipo_recebimento" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Tipo de Recebimento</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-tipo_recebimento" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Filial</th>
                            <th>Descrição</th>
                            <th>Tipo de Juros</th>
                            <th>% de Juros Diário</th>
                            <th>% de Multa</th>
                            <th>Dinheiro</th>
                            <th>Cobrança</th>
                            <th>Conta</th>
                            <th>Ativo?</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Centro de custo -->
<div class="modal fade" id="modal-centro_custo" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Centro de custo</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-centrocusto" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Descrição</th>
                            <th>Ativo</th>
                            <th>Data de cadastro</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Plano Financeiro -->
<div class="modal fade" id="modal-plano_financeiro" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Plano Financeiro</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-plano_financeiro" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Cód. Contábil</th>
                            <th>Descrição</th>
                            <th>Tipo Conta</th>
                            <th>Ativo</th>
                            <th>Data Cadastro</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Faturamentos -->
<div class="modal fade" id="modal-faturamentos" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Faturamentos</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-faturamentos" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Código</th>
                            <th>Filial</th>
                            <th>Série</th>
                            <th>Faturamento</th>
                            <th>Entr./Saída</th>
                            <th>Cliente/Fornecedor</th>
                            <th>Total</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Projetos -->
<div class="modal fade" id="modal-projetos" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Projetos</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-projetos" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Código</th>
                            <th>Descrição</th>
                            <th>Ativo?</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Atividades -->
<div class="modal fade" id="modal-atividades" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Atividades</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-atividades" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Código</th>
                            <th>Descrição</th>
                        </tr>
                    </thead>
                    <tbody>
                        <!-- Os dados serão carregados via JavaScript -->
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>