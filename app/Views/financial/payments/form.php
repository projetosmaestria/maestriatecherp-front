<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
    <div class="container-fluid">
        <div class="row mb-2">
            <div class="col-sm-6">
                <h1 class="m-0">
                    <?= $method == 'create' ? 'Novo Pagamento' : ($method == 'edit' ? 'Editar Pagamento' : 'Visualizar Pagamento') ?>
                </h1>
            </div><!-- /.col -->
            <div class="col-sm-6">
                <ol class="breadcrumb float-sm-right">
                    <li class="breadcrumb-item"><a href="#">Home</a></li>
                    <li class="breadcrumb-item"><?= $method == 'create' ? 'Novo Pagamento' : 'Pagamentos' ?></li>
                    <li class="breadcrumb-item active"><?= $method == 'create' ? 'Criar Novo Pagamento' : ($method == 'edit' ? 'Editar Pagamento' : 'Visualizar Pagamento') ?></li>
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
                            <input type="hidden" name="id" id="id" value="<?= isset($pagamento) && isset($pagamento->codigo) ? $pagamento->codigo : (isset($id) ? $id : '') ?>">
                        <?php endif ?>

                        <div class="card-body">

                            <div class="row">
                                <div class="col-sm-2">
                                    <div class="form-group">
                                        <label for="codigo">Código <span class="text-danger font-weight-bold">*</span></label>
                                        <input type="text" class="form-control" name="codigo" value="<?= $method == 'edit' && isset($pagamento) && isset($pagamento->codigo) ? $pagamento->codigo : '' ?>" disabled>
                                    </div>
                                </div>
                                <div class="col-sm-3">
                                    <div class="form-group">
                                        <label for="data_lancamento">Data Lançamento</label>
                                        <?php
                                        $dataLancamento = date('Y-m-d');
                                        if ($method == 'edit' && isset($pagamento) && isset($pagamento->data_lancamento) && !empty($pagamento->data_lancamento)) {
                                            $dataLancamento = date('Y-m-d', strtotime($pagamento->data_lancamento));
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
                                        if ($method == 'edit' && isset($pagamento) && isset($pagamento->vencimento) && !empty($pagamento->vencimento)) {
                                            $vencimento = date('Y-m-d', strtotime($pagamento->vencimento));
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
                                        if ($method == 'edit' && isset($pagamento) && isset($pagamento->competencia) && !empty($pagamento->competencia)) {
                                            $comp = $pagamento->competencia;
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
                                        $serieSelecionada = isset($pagamento) && isset($pagamento->serie) ? $pagamento->serie->codigo : '';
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
                                                    if ($method == 'edit' && isset($pagamento) && isset($pagamento->filial)) {
                                                        $filialId = $pagamento->filial->codigo;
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
                                                        if ($method == 'edit' && isset($pagamento) && isset($pagamento->filial)) {
                                                            echo $pagamento->filial->codigo . ' / ' . $pagamento->filial->razao_social;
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
                                        <label for="fornecedor">Fornecedor <span class="text-danger font-weight-bold">*</span></label>
                                        <div class="row">
                                            <div class="col-sm-2" hidden>
                                                <div class="input-group">
                                                    <?php
                                                    $fornecedorId = '';
                                                    if ($method == 'edit' && isset($pagamento) && isset($pagamento->fornecedor)) {
                                                        $fornecedorId = $pagamento->fornecedor->codigo;
                                                    } elseif (isset($venda->fornecedor)) {
                                                        $fornecedorId = $venda->fornecedor->codigo;
                                                    }
                                                    ?>
                                                    <input type="text" id="fornecedor_id" class="form-control" name="fornecedor_id" value="<?= $fornecedorId ?>" required>
                                                    <div id="fornecedor_spin" class="input-group-append" style="display:none">
                                                        <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                                    </div>
                                                </div>
                                            </div>
                                            <div class="col-sm-12">
                                                <div class="input-group">
                                                    <span class="form-control span_input" id="fornecedor">
                                                        <?php
                                                        if ($method == 'edit' && isset($pagamento) && isset($pagamento->fornecedor)) {
                                                            $nomefornecedor = $pagamento->fornecedor->nome_fantasia;
                                                            if (isset($pagamento->fornecedor->razao_social) && $pagamento->fornecedor->razao_social !== $pagamento->fornecedor->nome_fantasia) {
                                                                $nomefornecedor = $pagamento->fornecedor->razao_social . ' / ' . $pagamento->fornecedor->nome_fantasia;
                                                            }
                                                            echo $pagamento->fornecedor->codigo . ' / ' . $nomefornecedor;
                                                        } elseif (isset($venda->fornecedor)) {
                                                            echo $venda->fornecedor->nome_fantasia;
                                                        } else {
                                                            echo '';
                                                        }
                                                        ?>
                                                    </span>
                                                    <div class="input-group-append">
                                                        <button type="button" id="fornecedor_btn" class="btn btn-default span_input">
                                                            <i class="fa fa-search"></i>
                                                        </button>
                                                    </div>
                                                    <div class="input-group-append">
                                                        <button type="button" class="btn btn-success" id="novoForn" data-toggle="modal" data-target="#modal-novo_fornecedor" title="Novo Fornecedor">
                                                            <i class="fas fa-plus"></i>
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                        <p id="fornecedor_p" class="text-danger"></p>
                                        <div class="invalid-feedback">Por favor preencha o campo!</div>
                                    </div>
                                </div>

                                <div class="col-sm-4">
                                    <div class="form-group has-error">
                                        <label for="vendedor">Comprador <span class="text-danger font-weight-bold">*</span></label>
                                        <div class="row">
                                            <div class="col-sm-4" hidden>
                                                <div class="input-group">
                                                    <?php
                                                    $vendedorId = '';
                                                    if ($method == 'edit' && isset($pagamento) && isset($pagamento->vendedor)) {
                                                        $vendedorId = $pagamento->vendedor->codigo;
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
                                                        if ($method == 'edit' && isset($pagamento) && isset($pagamento->vendedor)) {
                                                            echo $pagamento->vendedor->codigo . ' / ' . $pagamento->vendedor->nome;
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
                                        <input type="text" class="form-control" name="documento" value="<?= $method == 'edit' && isset($pagamento) && isset($pagamento->documento) ? $pagamento->documento : '' ?>">
                                    </div>
                                </div>
                                <div class="col-sm-4">
                                    <div class="form-group">
                                        <label for="valor">Valor</label>
                                        <?php
                                        $valor = '';
                                        if ($method == 'edit' && isset($pagamento) && isset($pagamento->valor)) {
                                            $valor = number_format($pagamento->valor, 2, ',', '.');
                                        }
                                        ?>
                                        <input type="text" class="form-control text-end" name="valor" placeholder="0.00" style="text-align: right;" value="<?= $valor ?>">
                                    </div>
                                </div>
                            </div>

                            <div class="row">

                            </div>

                            <div class="row">
                                <div class="col-sm-6">
                                    <div class="col-sm-12">
                                        <div class="form-group">
                                            <label for="tipo_pagamento_id">Tipo de Pagamento<span class="text-danger font-weight-bold">*</span></label>
                                            <div class="row">
                                                <div class="col-sm-2" hidden>
                                                    <div class="input-group">
                                                        <?php
                                                        $tipopagamentoId = '';
                                                        if ($method == 'edit' && isset($pagamento) && isset($pagamento->tipo_pagamento)) {
                                                            $tipopagamentoId = $pagamento->tipo_pagamento->codigo;
                                                        } elseif (isset($venda->tipo_pagamento)) {
                                                            $tipopagamentoId = $venda->tipo_pagamento->codigo;
                                                        }
                                                        ?>
                                                        <input type="text" id="tipo_pagamento_id" name="tipo_pagamento_id" class="form-control" value="<?= $tipopagamentoId ?>" required>
                                                        <div id="tipo_pagamento_spin" class="input-group-append" style="display:none">
                                                            <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                                        </div>
                                                    </div>
                                                </div>
                                                <div class="col-sm-12">
                                                    <div class="input-group">
                                                        <span class="form-control span_input" id="tipo_pagamento">
                                                            <?php
                                                            if ($method == 'edit' && isset($pagamento) && isset($pagamento->tipo_pagamento)) {
                                                                echo $pagamento->tipo_pagamento->codigo . ' / ' . $pagamento->tipo_pagamento->descricao;
                                                            } elseif (isset($venda->tipo_pagamento)) {
                                                                echo $venda->tipo_pagamento->descricao;
                                                            } else {
                                                                echo '';
                                                            }
                                                            ?>
                                                        </span>
                                                        <div class="input-group-append">
                                                            <button type="button" id="tipo_pagamento_btn" class="btn btn-default">
                                                                <i class="fa fa-search"></i>
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                            <p id="tipo_pagamento_p" class="text-danger"></p>
                                            <div class="invalid-feedback">Por favor preencha o campo!</div>
                                        </div>
                                    </div>
                                    <div class="col-sm-12">
                                        <div class="form-group">
                                            <label for="plano_financeiro_id">Plano Financeiro<span class="text-danger font-weight-bold">*</span></label>
                                            <div class="row">
                                                <div class="col-sm-2" hidden>
                                                    <div class="input-group">
                                                        <?php
                                                        $planoFinanceiroId = '';
                                                        if ($method == 'edit' && isset($pagamento) && isset($pagamento->plano_financeiro)) {
                                                            $planoFinanceiroId = $pagamento->plano_financeiro->codigo;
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
                                                            if ($method == 'edit' && isset($pagamento) && isset($pagamento->plano_financeiro)) {
                                                                echo $pagamento->plano_financeiro->codigo . ' / ' . $pagamento->plano_financeiro->descricao;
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
                                                        if ($method == 'edit' && isset($pagamento) && isset($pagamento->centro_custo)) {
                                                            $centroCustoId = $pagamento->centro_custo->codigo;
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
                                                            if ($method == 'edit' && isset($pagamento) && isset($pagamento->centro_custo)) {
                                                                echo $pagamento->centro_custo->codigo . ' / ' . $pagamento->centro_custo->descricao;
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
                                                                if ($method == 'edit' && isset($pagamento) && isset($pagamento->projeto)) {
                                                                    $projetoId = $pagamento->projeto->codigo;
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
                                                                    if ($method == 'edit' && isset($pagamento) && isset($pagamento->projeto)) {
                                                                        echo $pagamento->projeto->codigo . ' / ' . $pagamento->projeto->descricao;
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
                                                                if ($method == 'edit' && isset($pagamento) && isset($pagamento->atividade)) {
                                                                    $atividadeId = $pagamento->atividade->codigo;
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
                                                                    if ($method == 'edit' && isset($pagamento) && isset($pagamento->atividade)) {
                                                                        echo $pagamento->atividade->codigo . ' / ' . $pagamento->atividade->descricao;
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
                                        <textarea name="historico" id="historico" class="form-control"><?= $method == 'edit' && isset($pagamento) && isset($pagamento->historico) ? $pagamento->historico : '' ?></textarea>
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

    // Função para carregar série em modo de edição
    function loadSerieForEdit(filialId, serieId) {
        if (!filialId || !serieId) return;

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

        // Se estiver em modo de edição e tiver dados de série, carregar a série
        <?php if ($method == 'edit' && isset($pagamento) && isset($pagamento->filial) && isset($pagamento->serie)): ?>
            setTimeout(function() {
                loadSerieForEdit(
                    <?= $pagamento->filial->codigo ?>,
                    <?= $pagamento->serie->codigo ?>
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

<!-- Modal Fornecedor -->
<div class="modal fade" id="modal-fornecedor" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Fornecedores</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Razão Social</th>
                            <th>Nome Fantasia</th>
                            <th>Pessoa</th>
                            <th>Consumo?</th>
                            <th>Contribuiente?</th>
                            <th>Ativo</th>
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

<!-- Alterar Fornecedor -->
<div class="modal fade" id="modal-edit_fornecedor" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Alteração de Fornecedors</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="row">
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="codigo">Código do Fornecedor</label>
                            <div class="input-group">
                                <input type="text" class="form-control" id="codigo" name="fornecedor_codigo" readonly>
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="codigo">Fis./Jur.</label>
                            <div class="row mt-2">
                                <div class="col-sm-6">
                                    <div class="form-check">
                                        <input class="form-check-input" id="tipo_f" type="radio" name="fornecedor_tipo" value="F" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                        <label class="form-check-label" for="tipo_f">Físico</label>
                                    </div>
                                </div>
                                <div class="col-sm-6">
                                    <div class="form-check">
                                        <input class="form-check-input" id="tipo_j" type="radio" name="fornecedor_tipo" value="J" checked required <?= ($method == "view") ? 'disabled' : '' ?>>
                                        <label class="form-check-label" for="tipo_j">Jurídico</label>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="ativo">Status</label>
                            <div class="row mt-2">
                                <div class="col-sm-6">
                                    <div class="form-check">
                                        <input class="form-check-input" type="radio" name="fornecedor_ativo" id="ativo" value="S">
                                        <label class="form-check-label" for="ativo">Ativo</label>
                                    </div>
                                </div>
                                <div class="col-sm-6">
                                    <div class="form-check">
                                        <input class="form-check-input" type="radio" name="fornecedor_ativo" id="inativo" value="N">
                                        <label class="form-check-label" for="inativo">Inativo</label>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="contribuinte">Contribuinte?</label>
                            <div class="row mt-2">
                                <div class="col-sm-6">
                                    <div class="form-check">
                                        <input class="form-check-input" type="radio" name="fornecedor_contribuinte" id="contribuinte_sim" value="S">
                                        <label class="form-check-label" for="contribuinte_sim">Sim</label>
                                    </div>
                                </div>
                                <div class="col-sm-6">
                                    <div class="form-check">
                                        <input class="form-check-input" type="radio" name="fornecedor_contribuinte" id="contribuinte_nao" value="N">
                                        <label class="form-check-label" for="contribuinte_nao">Não</label>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="fornecedor_ativ_empr">Atividade da Empresa</label>
                            <select name="fornecedor_ativ_empr" id="fornecedor_ativ_empr" class="form-control">
                                <option value="" selected>Selecione uma Atividade</option>
                                <option value="D">Distribuidora</option>
                                <option value="I">Indústria</option>
                                <option value="O">O.N.G.</option>
                                <option value="M">Órgão Municipal</option>
                                <option value="E">Órgão Estadual</option>
                                <option value="F">Órgão Federal</option>
                                <option value="P">Prestadora de Serviços</option>
                                <option value="R">Revendedora</option>
                                <option value="U">Outro</option>
                            </select>
                        </div>
                    </div>
                </div>

                <div class="row">
                    <div class="col-sm-3">
                        <div class="form-group">
                            <label for="cnpj">CNPJ <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="cnpj" name="fornecedor_cnpj" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-5">
                        <div class="form-group">
                            <label for="razao_social">Razão Social <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="razao_social" name="fornecedor_razao_social" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="nome_fantasia">Nome Fantasia</label>
                            <input type="text" class="form-control" id="nome_fantasia" name="fornecedor_nome_fantasia" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                </div>

                <div class="row">
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="telefone">Telefone <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="telefone" name="fornecedor_telefone" value="" required data-inputmask="'mask': ['(99) 9999-9999', '(99) 99999-9999']" data-mask <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="email">E-Mail <span class="text-danger font-weight-bold">*</span></label>
                            <input type="email" class="form-control" id="email" name="fornecedor_email" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="inscricao">Inscrição Estadual</label>
                            <input type="text" class="form-control" id="rinscricaog" name="fornecedor_inscricao" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                </div>

                <div class="row">
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="cep">CEP <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="cep" name="fornecedor_cep" value="" onblur="findLocation(this.value)" required data-inputmask='"mask": "99999-999"' data-mask <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-5">
                        <div class="form-group">
                            <label for="logradouro">Logradouro <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="logradouro" name="fornecedor_endereco" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="numero">Número <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="numero" name="fornecedor_numero" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-3">
                        <div class="form-group">
                            <label for="complemento">Complemento</label>
                            <input type="text" class="form-control" id="complemento" name="fornecedor_complemento" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                </div>

                <div class="row">
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="bairro">Bairro <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="bairro" name="fornecedor_bairro" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="cidade">Cidade <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="cidade" name="fornecedor_cidade" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="estado">Estado <span class="text-danger font-weight-bold">*</span></label>
                            <select id="estado" name="fornecedor_estado" class="form-control" required <?= ($method == "view") ? 'disabled' : '' ?>>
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
                            <input type="text" class="form-control" id="cod_cidade_ibge" name="fornecedor_codibge" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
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

<!-- Modal Novo Fornecedor -->
<div class="modal fade" id="modal-novo_fornecedor" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Cadastro de Forcedores</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="row">
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="codigo">Fis./Jurid.</label>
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
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="contribuinte">Contribuinte?</label>
                            <div class="row mt-2">
                                <div class="col-sm-6">
                                    <div class="form-check">
                                        <input class="form-check-input" type="radio" name="fornecedor_contribuinte" id="contribuinte_sim" value="S">
                                        <label class="form-check-label" for="contribuinte_sim">Sim</label>
                                    </div>
                                </div>
                                <div class="col-sm-6">
                                    <div class="form-check">
                                        <input class="form-check-input" type="radio" name="fornecedor_contribuinte" id="contribuinte_nao" value="N">
                                        <label class="form-check-label" for="contribuinte_nao">Não</label>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="ativ_empr">Atividade da Empresa</label>
                            <select name="ativ_empr" id="ativ_empr" class="form-control">
                                <option value="" selected>Selecione uma Atividade</option>
                                <option value="D">Distribuidora</option>
                                <option value="I">Indústria</option>
                                <option value="O">O.N.G.</option>
                                <option value="M">Órgão Municipal</option>
                                <option value="E">Órgão Estadual</option>
                                <option value="F">Órgão Federal</option>
                                <option value="P">Prestadora de Serviços</option>
                                <option value="R">Revendedora</option>
                                <option value="U">Outro</option>
                            </select>
                        </div>
                    </div>
                </div>

                <div class="row">
                    <div class="col-sm-3">
                        <div class="form-group">
                            <label for="cnpj">CNPJ <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="cnpj" name="cnpj" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-5">
                        <div class="form-group">
                            <label for="razao_social">Razão Social <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="razao_social" name="razao_social" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="nome_fantasia">Nome Fantasia</label>
                            <input type="text" class="form-control" id="nome_fantasia" name="nome_fantasia" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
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
                            <label for="inscricao">Inscrição Estadual</label>
                            <input type="text" class="form-control" id="inscricao" name="inscricao" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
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
                <button type="submit" class="btn btn-primary" id="novoForn_btn">Salvar</button>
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
                <h5 class="modal-title">Comprador</h5>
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

<!-- Tipo de Pagamento -->
<div class="modal fade" id="modal-tipo_pagamento" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Tipo de Pagamento</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-tipo_pagamento" class="table" style="cursor:pointer">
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