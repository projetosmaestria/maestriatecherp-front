<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo fornecedor', 'edit' => 'Editar fornecedor', 'view' => 'Fornecedor'][$method] ?? 'Fornecedor';
$atividades = [
    'D' => 'Distribuidora',
    'I' => 'Indústria',
    'R' => 'Revendedora',
    'P' => 'Prestadora de serviços',
    'O' => 'O.N.G.',
    'M' => 'Órgão público municipal',
    'E' => 'Órgão público estadual',
    'F' => 'Órgão público federal',
    'U' => 'Outro',
];
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
                <small class="text-muted" id="fornecedor_subtitulo"><?= $method == 'create' ? 'Comece pelo CNPJ: os dados da Receita são preenchidos automaticamente.' : '' ?></small>
            </div>
            <div class="custom-control custom-switch">
                <input type="checkbox" class="custom-control-input" id="ativo" name="ativo" checked <?= $bloqueio ?>>
                <label class="custom-control-label" for="ativo">Cadastro ativo</label>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('002.06', 'data-aviso-contatos') ?>>
    <div class="container-fluid">
        <form id="form-fornecedor" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <!-- Identificação -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Identificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-4 col-xl-3">
                            <div class="form-group">
                                <label for="fis_jur" class="obrigatorio">Pessoa</label>
                                <select id="fis_jur" name="fis_jur" class="form-control" <?= $bloqueio ?>>
                                    <option value="J" selected>Jurídica</option>
                                    <option value="F">Física</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-12 col-md-8 col-xl-5">
                            <div class="form-group">
                                <label for="cnpj" class="obrigatorio" id="rotulo_documento">CNPJ</label>
                                <div class="input-group">
                                    <input type="text" class="form-control" id="cnpj" name="cnpj" inputmode="numeric" autocomplete="off" <?= $bloqueio ?>>
                                    <?php if (!$leitura): ?>
                                        <div class="input-group-append">
                                            <button type="button" class="btn btn-outline-secondary" id="btn_consultar_cnpj" title="Preencher com os dados da Receita">
                                                <i class="fas fa-cloud-download-alt mr-1"></i><span class="d-none d-sm-inline">Buscar dados</span>
                                            </button>
                                        </div>
                                    <?php endif ?>
                                </div>
                                <div id="alerta_documento" class="campo-alerta" aria-live="polite"></div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-xl-4">
                            <div class="form-group">
                                <label for="ativ_empr" class="obrigatorio">Atividade da empresa</label>
                                <select id="ativ_empr" name="ativ_empr" class="form-control" <?= $bloqueio ?>>
                                    <option value="">Selecione</option>
                                    <?php foreach ($atividades as $codigo => $descricao): ?>
                                        <option value="<?= $codigo ?>"><?= $descricao ?></option>
                                    <?php endforeach ?>
                                </select>
                            </div>
                        </div>

                        <div class="col-12 col-xl-6">
                            <div class="form-group">
                                <label for="razao_social" class="obrigatorio" id="rotulo_razao">Razão social</label>
                                <input type="text" class="form-control" id="razao_social" name="razao_social" maxlength="100" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-xl-6">
                            <div class="form-group">
                                <label for="nome_fantasia" class="obrigatorio">Nome fantasia</label>
                                <input type="text" class="form-control" id="nome_fantasia" name="nome_fantasia" maxlength="100" <?= $bloqueio ?>>
                                <div class="ajuda">Nome pelo qual o fornecedor é conhecido. Se não houver, repita a razão social.</div>
                            </div>
                        </div>

                        <div class="col-12 col-md-6 col-xl-4">
                            <div class="form-group">
                                <label for="inscricao" class="obrigatorio">Inscrição estadual</label>
                                <input type="text" class="form-control" id="inscricao" name="inscricao" <?= $bloqueio ?>>
                                <div class="ajuda">Sem inscrição? Informe ISENTO.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-xl-4">
                            <div class="form-group">
                                <label for="regime_tribut" class="obrigatorio">Regime tributário</label>
                                <select id="regime_tribut" name="regime_tribut" class="form-control" <?= $bloqueio ?>>
                                    <option value="">Selecione</option>
                                    <option value="N">Normal</option>
                                    <option value="S">Simples Nacional</option>
                                    <option value="SE">Simples (excesso de sublimite)</option>
                                </select>
                            </div>
                        </div>
                        <!-- Reforma tributária: some sem o script na base (GET /fornecedor/parametros); só vale com regime Simples -->
                        <div class="col-12 col-md-6 col-xl-4 d-none" id="grupo_opcao_simples_ibscbs">
                            <div class="form-group">
                                <label for="opcao_simples_ibscbs">Simples: IBS/CBS</label>
                                <select id="opcao_simples_ibscbs" name="opcao_simples_ibscbs" class="form-control" <?= $bloqueio ?>>
                                    <option value="SIMPLES_DENTRO_DAS">No DAS (tradicional)</option>
                                    <option value="SIMPLES_FORA_DAS">Fora do DAS (híbrido)</option>
                                    <option value="SIMPLES_MEI">MEI</option>
                                </select>
                                <div class="ajuda">Como o fornecedor do Simples recolhe o IBS/CBS.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-xl-4">
                            <div class="form-group">
                                <label for="suframa">Suframa</label>
                                <input type="text" class="form-control" id="suframa" name="suframa" <?= $bloqueio ?>>
                            </div>
                        </div>

                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <div class="custom-control custom-switch">
                                    <input class="custom-control-input" id="contrib" type="checkbox" name="contrib" checked <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="contrib">Contribuinte do ICMS</label>
                                </div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <div class="custom-control custom-switch">
                                    <input class="custom-control-input" id="para_consumo" type="checkbox" name="para_consumo" <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="para_consumo">Fornece produtos para consumo final</label>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Contato e endereço -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Contato e endereço</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="telefone" class="obrigatorio">Telefone</label>
                                <input type="tel" class="form-control" id="telefone" name="telefone" inputmode="tel" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="celular">Celular</label>
                                <input type="tel" class="form-control" id="celular" name="celular" inputmode="tel" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="email" class="obrigatorio">E-mail</label>
                                <input type="email" class="form-control" id="email" name="email" inputmode="email" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>

                        <div class="col-6 col-md-3 col-xl-2">
                            <div class="form-group">
                                <label for="cep" class="obrigatorio">CEP</label>
                                <input type="text" class="form-control" id="cep" name="cep" inputmode="numeric" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-md-9 col-xl-6 order-md-0">
                            <div class="form-group">
                                <label for="logradouro" class="obrigatorio">Logradouro</label>
                                <input type="text" class="form-control" id="logradouro" name="logradouro" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-3 col-xl-2">
                            <div class="form-group">
                                <label for="numero">Número</label>
                                <input type="text" class="form-control" id="numero" name="numero" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-md-9 col-xl-2">
                            <div class="form-group">
                                <label for="complemento">Complemento</label>
                                <input type="text" class="form-control" id="complemento" name="complemento" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-md-5 col-xl-4">
                            <div class="form-group">
                                <label for="bairro" class="obrigatorio">Bairro</label>
                                <input type="text" class="form-control" id="bairro" name="bairro" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-md-7 col-xl-4">
                            <div class="form-group">
                                <label for="cidade" class="obrigatorio">Cidade</label>
                                <input type="text" class="form-control" id="cidade" name="cidade" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-4 col-xl-2">
                            <div class="form-group">
                                <label for="estado" class="obrigatorio">UF</label>
                                <select id="estado" name="estado" class="form-control" <?= $bloqueio ?>>
                                    <option value="">Selecione</option>
                                    <?php foreach ($estados as $sigla => $nome): ?>
                                        <option value="<?= $sigla ?>"><?= $sigla ?> - <?= $nome ?></option>
                                    <?php endforeach ?>
                                </select>
                            </div>
                        </div>
                        <div class="col-6 col-md-4 col-xl-2">
                            <div class="form-group">
                                <label for="cod_cidade_ibge" class="obrigatorio">Cód. IBGE</label>
                                <input type="text" class="form-control" id="cod_cidade_ibge" name="cod_cidade_ibge" inputmode="numeric" <?= $bloqueio ?>>
                            </div>
                        </div>
                    </div>
                    <div class="ajuda mb-3">Informe o CEP para preencher o endereço e o código IBGE automaticamente.</div>
                </div>
            </div>

            <!-- Seções complementares (recolhidas) -->
            <div class="secoes-recolhiveis" id="secoes_fornecedor">
                <!-- Contatos (for_cont): a janela "Contatos" do desktop; gravados com o fornecedor (permissão 002.06) -->
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_contatos" role="button" aria-expanded="false" aria-controls="secao_contatos">
                            <span>Contatos <span id="contatos_qtd"></span> <small class="d-none d-md-inline">· pessoas com quem falar no fornecedor</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_contatos" class="collapse">
                        <div class="card-body pb-1">
                            <p class="text-muted mb-2" id="contatos_vazio">Nenhum contato cadastrado.</p>
                            <div id="lista_contatos"></div>
                            <?php if (!$leitura): ?>
                                <button type="button" class="btn btn-sm btn-outline-primary mb-2" id="btn_add_contato"><i class="fas fa-plus mr-1"></i> Adicionar contato</button>
                                <p class="ajuda">Incluir, alterar ou remover contatos exige a permissão Contatos (002.06).</p>
                            <?php endif ?>
                        </div>
                    </div>
                </div>
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_financeiro" role="button" aria-expanded="false" aria-controls="secao_financeiro">
                            <span>Classificação e observações <small class="d-none d-md-inline">· conta financeira, centro de custo, projeto, transportadora</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_financeiro" class="collapse">
                        <div class="card-body">
                                        <div class="row">
                                            <div class="col-sm-4">
                                                <div class="form-group">
                                                    <label for="cnae">Atividade econômica (CNAE)</label>
                                                    <div class="input-group">
                                                        <input type="hidden" id="cnae" name="cnae">
                                                        <span id="cnae-texto" class="form-control"></span>
                                                        <div class="input-group-append">
                                                            <button type="button" id="cnae-buscar" class="btn btn-default">
                                                                <i class="fa fa-search"></i>
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                            <div class="col-sm-4">
                                                <div class="form-group">
                                                    <label for="cliente_copia_id">Cliente de origem <span class="text-danger font-weight-bold"></span></label>
                                                    <div class="input-group">
                                                        <input type="hidden" id="cliente_copia_id" name="cliente_copia_id">
                                                        <span id="cliente_copia-texto" class="form-control"></span>
                                                        <div class="input-group-append">
                                                            <button type="button" id="cliente_copia-buscar" class="btn btn-default">
                                                                <i class="fa fa-search"></i>
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                            <div class="col-sm-4">
                                                <div class="form-group">
                                                    <label for="transportadora_id">Transportadora <span class="text-danger font-weight-bold"></span></label>
                                                    <div class="input-group">
                                                        <input type="hidden" id="transportadora_id" name="transportadora_id">
                                                        <span id="transportadora-texto" class="form-control"></span>
                                                        <div class="input-group-append">
                                                            <button type="button" id="transportadora-buscar" class="btn btn-default">
                                                                <i class="fa fa-search"></i>
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                            <div class="col-sm-4">
                                                <div class="form-group">
                                                    <label for="rede_grupo_id">Rede/Grupo <span class="text-danger font-weight-bold"></span></label>
                                                    <div class="input-group">
                                                        <input type="hidden" id="rede_grupo_id" name="rede_grupo_id">
                                                        <span id="rede_grupo-texto" class="form-control"></span>
                                                        <div class="input-group-append">
                                                            <button type="button" id="rede_grupo-buscar" class="btn btn-default">
                                                                <i class="fa fa-search"></i>
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                            <div class="col-sm-4">
                                                <div class="form-group">
                                                    <label for="centro_custo_id">Conta financeira <span class="text-danger font-weight-bold"></span></label>
                                                    <div class="input-group">
                                                        <input type="hidden" id="centro_custo_id" name="centro_custo_id">
                                                        <span id="centro_custo-texto" class="form-control"></span>
                                                        <div class="input-group-append">
                                                            <button type="button" id="centro_custo-buscar" class="btn btn-default">
                                                                <i class="fa fa-search"></i>
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                            <div class="col-sm-4">
                                                <div class="form-group">
                                                    <label for="depart_id">Centro de custo <span class="text-danger font-weight-bold"></span></label>
                                                    <div class="input-group">
                                                        <input type="hidden" id="depart_id" name="depart_id">
                                                        <span id="depart-texto" class="form-control"></span>
                                                        <div class="input-group-append">
                                                            <button type="button" id="depart-buscar" class="btn btn-default">
                                                                <i class="fa fa-search"></i>
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                            <div class="col-sm-4">
                                                <div class="form-group">
                                                    <label for="projeto_id">Projeto <span class="text-danger font-weight-bold"></span></label>
                                                    <div class="input-group">
                                                        <input type="hidden" id="projeto_id" name="projeto_id">
                                                        <span id="projeto-texto" class="form-control"></span>
                                                        <div class="input-group-append">
                                                            <button type="button" id="projeto-buscar" class="btn btn-default">
                                                                <i class="fa fa-search"></i>
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                            <div class="col-sm-4">
                                                <div class="form-group">
                                                    <label for="atividade_id">Atividade do projeto</label>
                                                    <div class="input-group">
                                                        <input type="hidden" id="atividade_id" name="atividade_id">
                                                        <span id="atividade-texto" class="form-control"></span>
                                                        <div class="input-group-append">
                                                            <button type="button" id="atividade-buscar" class="btn btn-default">
                                                                <i class="fa fa-search"></i>
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                        
                                        <div class="form-group">
                                            <label for="observacoes">Observações <span class="text-danger font-weight-bold"></span></label>
                                            <textarea id="observacoes" name="observacoes" class="form-control" <?= ($method == "view") ? 'disabled' : '' ?>></textarea>
                                        </div>
                                        <div class="form-group">
                                            <label for="observacoes2">Observações 2 <span class="text-danger font-weight-bold"></span></label>
                                            <textarea id="observacoes2" name="observacoes2" class="form-control" <?= ($method == "view") ? 'disabled' : '' ?>></textarea>
                                        </div>
                        </div>
                    </div>
                </div>
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_compras" role="button" aria-expanded="false" aria-controls="secao_compras">
                            <span>Compra automática e prazos de entrega <small class="d-none d-md-inline">· e-mail, forma de pagamento, prazos por estado</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_compras" class="collapse">
                        <div class="card-body">
                                        <div class="card">
                                            <div class="card-header">
                                                Compra automática
                                            </div> 
                                            <div class="card-body">
                                                <div class="row">
                                                    <div class="col-sm-4">
                                                        <div class="form-group">
                                                            <label for="email_compra_automatica">E-Mail <span class="text-danger font-weight-bold"></span></label>
                                                            <input type="text" id="email_compra_automatica" name="email_compra_automatica" class="form-control" <?= ($method == "view") ? 'disabled' : '' ?>>
                                                        </div>
                                                    </div>
                                                    <div class="col-sm-4">
                                                        <div class="form-group">
                                                            <label for="forma_pgto_compra_automatica_id">Forma de pagamento <span class="text-danger font-weight-bold"></span></label>
                                                            <div class="input-group">
                                                                <input type="hidden" id="forma_pgto_compra_automatica_id" name="forma_pgto_compra_automatica_id">
                                                                <span id="forma_pgto_compra_automatica-texto" class="form-control"></span>
                                                                <div class="input-group-append">
                                                                    <button type="button" id="forma_pgto_compra_automatica-buscar" class="btn btn-default">
                                                                        <i class="fa fa-search"></i>
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <div class="col-sm-4">
                                                        <div class="form-group">
                                                            <label for="tipo_pgto_compra_automatica_id">Tipo de pagamento <span class="text-danger font-weight-bold"></span></label>
                                                            <div class="input-group">
                                                                <input type="hidden" id="tipo_pgto_compra_automatica_id" name="tipo_pgto_compra_automatica_id">
                                                                <span id="tipo_pgto_compra_automatica-texto" class="form-control"></span>
                                                                <div class="input-group-append">
                                                                    <button type="button" id="tipo_pgto_compra_automatica-buscar" class="btn btn-default">
                                                                        <i class="fa fa-search"></i>
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <div class="col-sm-4">
                                                        <div class="form-group">
                                                            <label for="prev_entrega_compra_automatica">Previsão de entrega (dias) <span class="text-danger font-weight-bold"></span></label>
                                                            <input type="number" id="prev_entrega_compra_automatica" name="prev_entrega_compra_automatica" class="form-control" <?= ($method == "view") ? 'disabled' : '' ?>>
                                                        </div>
                                                    </div>
                                                </div> 
                                            </div> 
                                        </div> 

                                        
                                        <div class="card">
                                            <div class="card-header">
                                                Prazos de entrega por estado
                                            </div> 
                                            <div class="card-body">
                                                <table class="table table-bordered table-striped mb-2">
                                                    <thead>
                                                        <tr>
                                                            <th>Estado</th>
                                                            <th>Localidade</th>
                                                            <th>Previsão de entrega (dias)</th>
                                                            <th></th>
                                                        </tr>
                                                    </thead>
                                                    <tbody id="prazo_estado_tb"></tbody>
                                                    <tfoot id="prazo_estado_tf">
                                                        <tr>
                                                            <td>
                                                                <select id="prazo_estado_uf" class="form-control form_tf">
                                                                    <option value="">Selecione</option>
                                                                    <option>AL</option>
                                                                    <option>AC</option>
                                                                    <option>AM</option>
                                                                    <option>AP</option>
                                                                    <option>BA</option>
                                                                    <option>CE</option>
                                                                    <option>DF</option>
                                                                    <option>ES</option>
                                                                    <option>GO</option>
                                                                    <option>MA</option>
                                                                    <option>MG</option>
                                                                    <option>MT</option>
                                                                    <option>MS</option>
                                                                    <option>PA</option>
                                                                    <option>PB</option>
                                                                    <option>PE</option>
                                                                    <option>PI</option>
                                                                    <option>PR</option>
                                                                    <option>RJ</option>
                                                                    <option>RN</option>
                                                                    <option>RO</option>
                                                                    <option>RR</option>
                                                                    <option>RS</option>
                                                                    <option>SC</option>
                                                                    <option>SE</option>
                                                                    <option>SP</option>
                                                                    <option>TO</option>
                                                                </select>
                                                            </td>
                                                            <td>
                                                                <select id="prazo_estado_local" class="form-control form_tf">
                                                                    <option>Capital</option>
                                                                    <option>Interior</option>
                                                                </select>
                                                            </td>
                                                            <td>
                                                                <input type="number" id="prazo_estado_dias" class="form-control form_tf">
                                                            </td>
                                                            <td>
                                                                <button type="button" id="prazo_estado_btn" class="btn btn-success form_tf"><i class="fa fa-plus"></i></button>
                                                            </td>
                                                        </tr>
                                                    </tfoot>
                                                </table>
                                            </div> 
                                        </div> 
                        </div>
                    </div>
                </div>
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_bancos" role="button" aria-expanded="false" aria-controls="secao_bancos">
                            <span>Dados bancários <small class="d-none d-md-inline">· banco, agência, conta e PIX</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_bancos" class="collapse">
                        <div class="card-body">
                                        
                                        <div class="row">
                                            <div class="col-sm-6">
                                                <label for="banco">Banco <span class="text-danger font-weight-bold"></span></label>
                                                <div class="input-group">
                                                    <input type="hidden" id="banco" name="banco">
                                                    <span id="banco-texto" class="form-control"></span>
                                                    <div class="input-group-append">
                                                        <button type="button" id="banco-buscar" class="btn btn-default">
                                                            <i class="fa fa-search"></i>
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                            <div class="col-sm-3">
                                                <div class="form-group">
                                                    <label for="agencia">Agência <span class="text-danger font-weight-bold"></span></label>
                                                    <input type="text" class="form-control" id="agencia" name="agencia" value=""    <?= ($method == "view") ? 'disabled' : '' ?>>
                                                </div>
                                            </div>
                                            <div class="col-sm-3">
                                                <div class="form-group">
                                                    <label for="conta">Conta <span class="text-danger font-weight-bold"></span></label>
                                                    <input type="text" class="form-control" id="conta" name="conta" value=""    <?= ($method == "view") ? 'disabled' : '' ?>>
                                                </div>
                                            </div>
                                        </div>
                                        <p class="ajuda mt-n2">Informe o dígito da agência e da conta depois do "-" (ex.: agência 0718-2, conta 12345-6): a remessa de pagamento ao banco (Financeiro &gt; Pagamentos por remessa) usa esse dígito.</p>
                                        <div class="row">
                                            <div class="col-sm-6">
                                                <div class="form-group">
                                                    <label for="titular">Titular <span class="text-danger font-weight-bold"></span></label>
                                                    <input type="text" class="form-control" id="titular" name="titular" value=""    <?= ($method == "view") ? 'disabled' : '' ?>>
                                                </div>
                                            </div>
                                            <div class="col-sm-6">
                                                <div class="form-group">
                                                    <label for="chave_pix">Chave PIX <span class="text-danger font-weight-bold"></span></label>
                                                    <input type="text" class="form-control" id="chave_pix" name="chave_pix" value=""    <?= ($method == "view") ? 'disabled' : '' ?>>
                                                </div>
                                            </div>
                                        </div>
                                        <!-- Dados para o pagamento pelo banco (API /pagamento_remessa/fornecedor/:id, gravados depois do fornecedor) -->
                                        <div class="row">
                                            <div class="col-sm-4">
                                                <div class="form-group">
                                                    <label for="pg_pix_tipo">Tipo da chave PIX</label>
                                                    <select class="form-control" id="pg_pix_tipo" <?= ($method == "view") ? 'disabled' : '' ?>>
                                                        <option value="">Escolha</option>
                                                        <option value="TELEFONE">Telefone</option>
                                                        <option value="EMAIL">E-mail</option>
                                                        <option value="CPF_CNPJ">CPF/CNPJ</option>
                                                        <option value="ALEATORIA">Chave aleatória</option>
                                                    </select>
                                                    <div class="ajuda" id="pg_pix_tipo_ajuda">Necessário para pagar por PIX pela remessa do banco.</div>
                                                </div>
                                            </div>
                                            <div class="col-sm-4">
                                                <div class="form-group">
                                                    <label for="pg_tipo_conta">Tipo de conta</label>
                                                    <select class="form-control" id="pg_tipo_conta" <?= ($method == "view") ? 'disabled' : '' ?>>
                                                        <option value="CC">Conta corrente</option>
                                                        <option value="PG">Conta de pagamento</option>
                                                        <option value="PP">Poupança</option>
                                                    </select>
                                                </div>
                                            </div>
                                            <div class="col-sm-4">
                                                <div class="form-group">
                                                    <label for="pg_documento_titular">CPF/CNPJ do titular da conta</label>
                                                    <input type="text" class="form-control" id="pg_documento_titular" inputmode="numeric" maxlength="18" autocomplete="off" <?= ($method == "view") ? 'disabled' : '' ?>>
                                                    <div class="ajuda">Só se o titular for diferente do fornecedor.</div>
                                                    <div class="campo-alerta d-none" id="pg_documento_titular_alerta"></div>
                                                </div>
                                            </div>
                                        </div>
                        </div>
                    </div>
                </div>
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_cte" role="button" aria-expanded="false" aria-controls="secao_cte">
                            <span>CT-e <small class="d-none d-md-inline">· TAF e registro estadual</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_cte" class="collapse">
                        <div class="card-body">
                                        <div class="row">
                                            <div class="col-sm-6">
                                                <div class="form-group">
                                                    <label for="taf">Termo de Autorização de Fretamento - TAF<span class="text-danger font-weight-bold"></span></label>
                                                    <input type="text" class="form-control" id="taf" name="taf" value=""    <?= ($method == "view") ? 'disabled' : '' ?>>
                                                </div>
                                            </div>
                                            <div class="col-sm-6">
                                                <div class="form-group">
                                                    <label for="regestadual">Número do Registro Estadual <span class="text-danger font-weight-bold"></span></label>
                                                    <input type="text" class="form-control" id="regestadual" name="regestadual" value=""    <?= ($method == "view") ? 'disabled' : '' ?>>
                                                </div>
                                            </div>
                                        </div>
                        </div>
                    </div>
                </div>
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_integracoes" role="button" aria-expanded="false" aria-controls="secao_integracoes">
                            <span>Integrações <small class="d-none d-md-inline">· marketplaces, Mercos, Banco do Brasil e Datafrete</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_integracoes" class="collapse">
                        <div class="card-body">
                            <div class="row d-none" id="grupo_datafrete">
                                <div class="col-12 col-sm-6 col-lg-4 form-group">
                                    <label for="datafrete_id">Código no Datafrete</label>
                                    <input type="text" id="datafrete_id" class="form-control" inputmode="numeric" maxlength="9" autocomplete="off" <?= $bloqueio ?>>
                                    <p class="ajuda mb-0">Código da tabela desta transportadora na Datafrete. É por ele que a opção de frete escolhida na cotação vira a transportadora do pedido. Cada código fica em um só fornecedor.</p>
                                </div>
                            </div>

                                        <div class="row">
                                            
                                            <div class="col-12 col-sm-12">
                                                <div class="card card-primary card-outline card-outline-tabs">
                                                    <div class="card-header p-0 border-bottom-0">
                                                        <ul class="nav nav-tabs" id="custom-tabs-four-tab" role="tablist">
                                                            <!--<li class="nav-item">
                                                                <a class="nav-link active" id="custom-tabs-four-home-tab" data-toggle="pill" href="#tab_precode" role="tab" aria-controls="custom-tabs-four-home" aria-selected="true">Precode</a>
                                                            </li>
                                                             <li class="nav-item">
                                                                <a class="nav-link" id="custom-tabs-four-settings-tab" data-toggle="pill" href="#tab_tray" role="tab" aria-controls="custom-tabs-four-settings" aria-selected="false">Tray</a>
                                                            </li> -->
                                                            <li class="nav-item">
                                                                <a class="nav-link active" id="custom-tabs-four-settings-tab" data-toggle="pill" href="#tab_mktinter" role="tab" aria-controls="custom-tabs-four-settings" aria-selected="false">Marketplaca/Intermediário</a>
                                                            </li>
                                                            <!-- <li class="nav-item">
                                                                <a class="nav-link" id="custom-tabs-four-settings-tab" data-toggle="pill" href="#tab_dropship" role="tab" aria-controls="custom-tabs-four-settings" aria-selected="false">Dropship</a>
                                                            </li> -->
                                                            <li class="nav-item">
                                                                <a class="nav-link" id="custom-tabs-four-settings-tab" data-toggle="pill" href="#tab_mercos" role="tab" aria-controls="custom-tabs-four-settings" aria-selected="false">Mercos</a>
                                                            </li>
                                                            <li class="nav-item">
                                                                <a class="nav-link" id="custom-tabs-four-settings-tab" data-toggle="pill" href="#tab_banco_brasil" role="tab" aria-controls="custom-tabs-four-settings" aria-selected="false">Banco do Brasil</a>
                                                            </li>
                                                        </ul>
                                                    </div>
                                                    <div class="card-body">
                                                        <div class="tab-content" id="custom-tabs-four-tabContent">
                                                            <!-- <div class="tab-pane fade show active" id="tab_precode" role="tabpanel" aria-labelledby="custom-tabs-four-home-tab">
                                                                <div class="row">
                                                                    <div class="col-sm-2">
                                                                        <div class="form-group">
                                                                            <label for="">Código Precode <span class="text-danger font-weight-bold"></span></label>
                                                                            <input type="text" class="form-control" id="" name="" value=""    <?= ($method == "view") ? 'disabled' : '' ?>>
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-8">
                                                                        <label for="">Impressão de Etiquetas <span class="text-danger font-weight-bold"></span></label>
                                                                        <div class="card">
                                                                            <div class="card-body">
                                                                                <div class="row">
                                                                                    <div class="col-sm-4">
                                                                                        <div class="form-group">
                                                                                            <div class="form-check">
                                                                                                <input class="form-check-input" id="acesso" type="checkbox" name="tipo" value="S" checked=""    <?= ($method == "view") ? 'disabled' : '' ?>>
                                                                                                <label class="form-check-label" for="acesso">NÃO IMPRIMIR</label>
                                                                                            </div>
                                                                                        </div>
                                                                                    </div>
                                                                                    <div class="col-sm-4">
                                                                                        <div class="form-group">
                                                                                            <div class="form-check">
                                                                                                <input class="form-check-input" id="acesso" type="checkbox" name="tipo" value="S" checked=""    <?= ($method == "view") ? 'disabled' : '' ?>>
                                                                                                <label class="form-check-label" for="acesso">TÉRMICA</label>
                                                                                            </div>
                                                                                        </div>
                                                                                    </div>
                                                                                    <div class="col-sm-4">
                                                                                        <div class="form-group">
                                                                                            <div class="form-check">
                                                                                                <input class="form-check-input" id="acesso" type="checkbox" name="tipo" value="S" checked=""    <?= ($method == "view") ? 'disabled' : '' ?>>
                                                                                                <label class="form-check-label" for="acesso">PDF/PADRÃO</label>
                                                                                            </div>
                                                                                        </div>
                                                                                    </div>
                                                                                </div>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                            <div class="tab-pane fade" id="tab_tray" role="tabpanel" aria-labelledby="custom-tabs-four-settings-tab">
                                                                <div class="row">
                                                                    <div class="col-sm-2">
                                                                        <div class="form-group">
                                                                            <label for="">Código Tray <span class="text-danger font-weight-bold"></span></label>
                                                                            <input type="text" class="form-control" id="" name="" value=""    <?= ($method == "view") ? 'disabled' : '' ?>>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div> -->
                                                            <div class="tab-pane fade show active" id="tab_mktinter" role="tabpanel" aria-labelledby="custom-tabs-four-settings-tab">
                                                                <div class="row">
                                                                    <div class="col-sm-12">
                                                                        <label>Vínculo dos Martketplaces/Intermediários <span class="text-danger font-weight-bold"></span></label>
                                                                        
                                                                        <table class="table table-sm table-bordered table-striped">
                                                                            <thead>
                                                                                <tr>
                                                                                    <th>Marketplace</th>
                                                                                    <th>Marketplac/Intermediário ID</th>
                                                                                    <th></th>
                                                                                </tr>
                                                                            </thead>
                                                                            <tbody id="marketplace_tb"></tbody>
                                                                            <tfoot>
                                                                                <tr>
                                                                                    <td>
                                                                                        <div class="form-group form_tf">
                                                                                            <div class="input-group">
                                                                                                <input type="hidden" id="marketplace_id" name="marketplace_id">
                                                                                                <span id="marketplace_id-texto" class="form-control"></span>
                                                                                                <div class="input-group-append">
                                                                                                    <button type="button" id="marketplace_id-buscar" class="btn btn-default">
                                                                                                        <i class="fa fa-search"></i>
                                                                                                    </button>
                                                                                                </div>
                                                                                            </div>
                                                                                        </div>
                                                                                    </td>
                                                                                    <td>
                                                                                        <div class="form-group form_tf">
                                                                                            <input type="text" id="marketplace" class="form-control">
                                                                                        </div>
                                                                                    </td>
                                                                                    <td>
                                                                                        <button type="button" id="marketplace-btn" class="btn btn-success form_tf"><i class="fa fa-plus"></i></button>
                                                                                    </td>
                                                                                </tr>
                                                                            </tfoot>
                                                                        </table>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                            <!-- <div class="tab-pane fade" id="tab_dropship" role="tabpanel" aria-labelledby="custom-tabs-four-settings-tab">
                                                                <div class="row">
                                                                    <div class="col-sm-2">
                                                                        <div class="form-group has-error">
                                                                            <label for="">Setor <span class="text-danger font-weight-bold"></span></label>
                                                                                <div class="input-group">
                                                                                    <input type="hidden" name="" value="">
                                                                                        <input type="search" class="form-control" id="" name="" placeholder="" value=""    <?= ($method == "view") ? 'disabled' : '' ?>>
                                                                                        <div class="input-group-append">
                                                                                            <button type="button" class="btn btn-default" onclick="">
                                                                                                <i class="fa fa-search"></i>
                                                                                            </button>
                                                                                        </div>
                                                                                </div>
                                                                                <div class="invalid-feedback">Por favor preencha o campo!</div>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                                <div class="row">
                                                                    <div class="col-sm-12">
                                                                        <label for="">Pedido de Compra <span class="text-danger font-weight-bold"></span></label>
                                                                        <div class="card">
                                                                            <div class="card-body">
                                                                                <div class="col-sm-2">
                                                                                    <div class="form-group has-error">
                                                                                        <label for="">Forma de Pagamento <span class="text-danger font-weight-bold"></span></label>
                                                                                            <div class="input-group">
                                                                                                <input type="hidden" name="" value="">
                                                                                                    <input type="search" class="form-control" id="" name="" placeholder="" value=""    <?= ($method == "view") ? 'disabled' : '' ?>>
                                                                                                    <div class="input-group-append">
                                                                                                        <button type="button" class="btn btn-default" onclick="">
                                                                                                            <i class="fa fa-search"></i>
                                                                                                        </button>
                                                                                                    </div>
                                                                                            </div>
                                                                                            <div class="invalid-feedback">Por favor preencha o campo!</div>
                                                                                    </div>
                                                                                </div>
                                                                                <div class="col-sm-2">
                                                                                    <div class="form-group has-error">
                                                                                        <label for="">Tipo de Pagamento<span class="text-danger font-weight-bold"></span></label>
                                                                                            <div class="input-group">
                                                                                                <input type="hidden" name="" value="">
                                                                                                    <input type="search" class="form-control" id="" name="" placeholder="" value=""    <?= ($method == "view") ? 'disabled' : '' ?>>
                                                                                                    <div class="input-group-append">
                                                                                                        <button type="button" class="btn btn-default" onclick="">
                                                                                                            <i class="fa fa-search"></i>
                                                                                                        </button>
                                                                                                    </div>
                                                                                            </div>
                                                                                            <div class="invalid-feedback">Por favor preencha o campo!</div>
                                                                                    </div>
                                                                                </div>
                                                                            </div>
                                                                        </div> 
                                                                    </div>
                                                                </div>
                                                            </div> -->
                                                            <div class="tab-pane fade" id="tab_mercos" role="tabpanel" aria-labelledby="custom-tabs-four-settings-tab">
                                                                <table class="table table-sm table-bordered table-striped">
                                                                    <thead>
                                                                        <tr>
                                                                            <th>Filial</th>
                                                                            <th>Código</th>
                                                                            <th>Transportadora</th>
                                                                            <th></th>
                                                                        </tr>
                                                                    </thead>
                                                                    <tbody id="transportadora_mercos_filial_tb"></tbody>
                                                                    <tfoot>
                                                                        <tr>
                                                                            <td>
                                                                                <div class="form-group form_tf">
                                                                                    <div class="input-group">
                                                                                        <input type="hidden" id="transportadora_mercos_filial" name="transportadora_mercos_filial">
                                                                                        <span id="transportadora_mercos_filial-texto" class="form-control"></span>
                                                                                        <div class="input-group-append">
                                                                                            <button type="button" id="transportadora_mercos_filial-buscar" class="btn btn-default">
                                                                                                <i class="fa fa-search"></i>
                                                                                            </button>
                                                                                        </div>
                                                                                    </div>
                                                                                </div>
                                                                            </td>
                                                                            <td>
                                                                                <div class="form-group form_tf">
                                                                                    <input type="number" id="transportadora_mercos_id" class="form-control">
                                                                                </div>
                                                                            </td>
                                                                            <td>
                                                                                <div class="form-group form_tf">
                                                                                    <input type="text" id="transportadora_mercos_descricao" class="form-control">
                                                                                </div>
                                                                            </td>
                                                                            <td>
                                                                                <button type="button" id="transportadora_mercos_filial-btn" class="btn btn-success form_tf"><i class="fa fa-plus"></i></button>
                                                                            </td>
                                                                        </tr>
                                                                    </tfoot>
                                                                </table>
                                                            </div>
                                                            <div class="tab-pane fade" id="tab_banco_brasil" role="tabpanel" aria-labelledby="custom-tabs-four-settings-tab">
                                                                <div class="row">
                                                                    <div class="col-sm-4">
                                                                        <div class="form-group has-error">
                                                                            <label for="">% Split</label>
                                                                            <input type="number" id="percentual_split" class="form-control" <?= ($method == "view") ? 'disabled' : '' ?>>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                                <div class="row">
                                                                    <div class="col-sm-4">
                                                                        <div class="form-group">
                                                                            <label for="tipo_pagamento_split_id">Tipo de pagamento</label>
                                                                            <div class="input-group">
                                                                                <input type="hidden" id="tipo_pagamento_split_id" name="tipo_pagamento_split_id">
                                                                                <span id="tipo_pagamento_split-texto" class="form-control"></span>
                                                                                <div class="input-group-append">
                                                                                    <button type="button" id="tipo_pagamento_split-buscar" class="btn btn-default">
                                                                                        <i class="fa fa-search"></i>
                                                                                    </button>
                                                                                </div>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-4">
                                                                        <div class="form-group">
                                                                            <label for="plano_financeiro_split_id">Plano financeiro</label>
                                                                            <div class="input-group">
                                                                                <input type="hidden" id="plano_financeiro_split_id" name="plano_financeiro_split_id">
                                                                                <span id="plano_financeiro_split-texto" class="form-control"></span>
                                                                                <div class="input-group-append">
                                                                                    <button type="button" id="plano_financeiro_split-buscar" class="btn btn-default">
                                                                                        <i class="fa fa-search"></i>
                                                                                    </button>
                                                                                </div>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-4">
                                                                        <div class="form-group">
                                                                            <label for="centro_custo_split_id">Centro de custo</label>
                                                                            <div class="input-group">
                                                                                <input type="hidden" id="centro_custo_split_id" name="centro_custo_split_id">
                                                                                <span id="centro_custo_split-texto" class="form-control"></span>
                                                                                <div class="input-group-append">
                                                                                    <button type="button" id="centro_custo_split-buscar" class="btn btn-default">
                                                                                        <i class="fa fa-search"></i>
                                                                                    </button>
                                                                                </div>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                                <div class="row">
                                                                    <div class="col-sm-12">
                                                                        <div class="form-group">
                                                                            <div class="form-check">
                                                                                <input class="form-check-input" id="projetoatividade_ct_receb_split" type="checkbox" name="projetoatividade_ct_receb_split" value="S" checked="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                                                                <label class="form-check-label" for="projetoatividade_ct_receb_split">Utilizar Projeto/Atividade da conta a receber</label>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                                <div class="row">
                                                                    <div class="col-sm-12">
                                                                        <label>Projeto/Atividade</label>
                                                                        <div class="card">
                                                                            <div class="card-body">
                                                                                <div class="row">
                                                                                    <div class="col-sm-6">
                                                                                        <div class="form-group">
                                                                                            <label for="projeto_split_id">Projeto</label>
                                                                                            <div class="input-group">
                                                                                                <input type="hidden" id="projeto_split_id" name="projeto_split_id">
                                                                                                <span id="projeto_split-texto" class="form-control"></span>
                                                                                                <div class="input-group-append">
                                                                                                    <button type="button" id="projeto_split-buscar" class="btn btn-default">
                                                                                                        <i class="fa fa-search"></i>
                                                                                                    </button>
                                                                                                </div>
                                                                                            </div>
                                                                                        </div>
                                                                                    </div>
                                                                                    <div class="col-sm-6">
                                                                                        <div class="form-group">
                                                                                            <label for="atividade_split_id">Atividade</label>
                                                                                            <div class="input-group">
                                                                                                <input type="hidden" id="atividade_split_id" name="atividade_split_id">
                                                                                                <span id="atividade_split-texto" class="form-control"></span>
                                                                                                <div class="input-group-append">
                                                                                                    <button type="button" id="atividade_split-buscar" class="btn btn-default">
                                                                                                        <i class="fa fa-search"></i>
                                                                                                    </button>
                                                                                                </div>
                                                                                            </div>
                                                                                        </div>
                                                                                    </div>
                                                                                </div>
                                                                            </div>
                                                                        </div> 
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                        </div>
                    </div>
                </div>
                <?= $this->include('general/providers/anymarket') ?>
            </div>

            <!-- Barra de ações: fica fixa no rodapé enquanto a tela rola -->
            <?php if ($method != 'create'): ?>
                <div class="secoes-recolhiveis mt-3">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/providers') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('002.03') ?> href="<?= base_url('general/providers/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/providers') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>

    <script>
        function TableItemRemove(id){
            if(confirm('Tem certeza que deseja remover este item?'))
                $('#'+id).remove()
        }
    </script>
<?= $this->endSection() ?>