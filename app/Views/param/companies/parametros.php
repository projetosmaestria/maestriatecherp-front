<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<link rel="stylesheet" href="<?= base_url('plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css') ?>">
<style>
    /* Celular: as abas ficam numa linha só e rolam na horizontal (sem quebrar em várias linhas) */
    @media (max-width: 767.98px) {
        #tabsParametros { flex-wrap: nowrap; overflow-x: auto; overflow-y: hidden; scrollbar-width: none; -webkit-overflow-scrolling: touch; }
        #tabsParametros::-webkit-scrollbar { display: none; }
        #tabsParametros .nav-link { white-space: nowrap; }
    }
</style>
<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>Parâmetros da empresa</h1>
                <small class="text-muted" id="empresa_header_info">Empresa #<?= esc($id) ?></small>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-parametros-da-empresa', 'os parâmetros da empresa') ?>
            </div>
        </div>
    </div>
</div>
<!-- /.content-header -->

<!-- Main content -->
<div class="content tela" <?= bloqueio_permissao('315.03', 'data-aviso-empresa') ?>>
    <div class="container-fluid">
        <div class="row">
            <div class="col-12">
                <div class="card card-primary card-outline card-outline-tabs shadow-sm">
                    <div class="card-header p-0 border-bottom-0">
                        <input type="hidden" id="id_empresa" value="<?= $id ?>">
                        <ul class="nav nav-tabs" id="tabsParametros" role="tablist">
                            <li class="nav-item">
                                <a class="nav-link active" id="tab-regras-tab" data-toggle="pill" href="#tab-regras" role="tab" aria-controls="tab-regras" aria-selected="true">
                                    <i class="fas fa-sliders-h mr-1"></i> Regras das telas
                                </a>
                            </li>
                            <li class="nav-item">
                                <a class="nav-link" id="tab-saxweb-tab" data-toggle="pill" href="#tab-saxweb" role="tab" aria-controls="tab-saxweb" aria-selected="false">
                                    <i class="fas fa-globe mr-1"></i> Parâmetros Maestria ERP
                                </a>
                            </li>
                            <li class="nav-item">
                                <a class="nav-link" id="tab-aplicativo-tab" data-toggle="pill" href="#tab-aplicativo" role="tab" aria-controls="tab-aplicativo" aria-selected="false">
                                    <i class="fas fa-mobile-alt mr-1"></i> Parâmetros Aplicativo
                                </a>
                            </li>
                            <li class="nav-item">
                                <a class="nav-link" id="tab-integracoes-tab" data-toggle="pill" href="#tab-integracoes" role="tab" aria-controls="tab-integracoes" aria-selected="false">
                                    <i class="fas fa-store mr-1"></i> Loja de integrações
                                </a>
                            </li>
                            <li class="nav-item">
                                <a class="nav-link" id="tab-sysnf-tab" data-toggle="pill" href="#tab-sysnf" role="tab" aria-controls="tab-sysnf" aria-selected="false">
                                    <i class="fas fa-file-invoice mr-1"></i> Documentos fiscais (SysNF)
                                </a>
                            </li>
                            <li class="nav-item">
                                <a class="nav-link" id="tab-gnre-tab" data-toggle="pill" href="#tab-gnre" role="tab" aria-controls="tab-gnre" aria-selected="false">
                                    <i class="fas fa-file-invoice-dollar mr-1"></i> Guia GNRE
                                </a>
                            </li>
                            <?php // Abas dos módulos contratados à parte (saxweb-modulos), só com a licença da empresa
                            foreach (modulos_recurso('parametros_empresa') as $nomeModulo => $abaModulo): ?>
                                <li class="nav-item">
                                    <a class="nav-link" id="tab-modulo-<?= esc($nomeModulo, 'attr') ?>-tab" data-toggle="pill" href="#tab-modulo-<?= esc($nomeModulo, 'attr') ?>" role="tab" aria-controls="tab-modulo-<?= esc($nomeModulo, 'attr') ?>" aria-selected="false">
                                        <i class="fas <?= esc($abaModulo['icone'] ?? $abaModulo['modulo']['icone'], 'attr') ?> mr-1"></i> <?= esc($abaModulo['titulo'] ?? $abaModulo['modulo']['rotulo']) ?>
                                    </a>
                                </li>
                            <?php endforeach ?>
                        </ul>
                    </div>
                    <div class="card-body">
                        <form id="formParametrosEmpresa">
                            <div class="tab-content" id="tabsParametrosContent">
                                
                                <!-- ABA: REGRAS DAS TELAS (parâmetros por empresa do desktop, os mesmos de Empresa > Parâmetros) -->
                                <div class="tab-pane fade show active" id="tab-regras" role="tabpanel" aria-labelledby="tab-regras-tab">
                                    <p class="ajuda mt-0">Os mesmos parâmetros por empresa do SAX desktop (Empresa &gt; Parâmetros): alterar aqui vale também lá. Valem para esta empresa; no Maestria ERP vale a empresa do CNPJ usado no login. Os parâmetros que valem para todas as empresas ficam em <a href="<?= base_url('param/parameters') ?>">Parâmetros do sistema</a>. Alterar exige Empresas &gt; Alterar (315.03).</p>
                                    <div class="campo-busca-icone mb-3">
                                        <i class="fas fa-search" aria-hidden="true"></i>
                                        <input type="search" id="busca_regra" class="form-control" autocomplete="off" placeholder="Buscar parâmetro (ex.: crédito, centro de custo, casas decimais)" aria-label="Buscar parâmetro">
                                    </div>
                                    <p class="ajuda" id="regras_empresa_login"></p>
                                    <p class="text-muted d-none" id="regras_busca_vazia">Nenhum parâmetro encontrado com essa busca.</p>
                                    <div id="regras_assuntos" data-servidor-proprio="<?= empty(empresa_atual()['api']) ? 'N' : 'S' ?>"><p class="text-muted"><i class="fas fa-spinner fa-spin mr-1"></i> Carregando…</p></div>
                                </div>

                                <!-- ABA 1: PARÂMETROS Maestria ERP -->
                                <div class="tab-pane fade" id="tab-saxweb" role="tabpanel" aria-labelledby="tab-saxweb-tab">
                                    <div class="card card-outline card-secondary shadow-none border mb-4">
                                        <div class="card-header py-2 bg-light">
                                            <h6 class="font-weight-bold text-dark mb-0">
                                                <i class="fas fa-check-square mr-1 text-primary"></i> Campos de Formulários (Pedidos e Operações)
                                            </h6>
                                        </div>
                                        <div class="card-body">
                                            <div id="container_campos_saxweb">
                                                <div class="text-center py-4 text-muted">
                                                    <i class="fas fa-spinner fa-spin mr-1"></i> Carregando campos parametrizáveis...
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <?php // Abas dos módulos contratados à parte: a view do módulo (com a empresa em data-empresa) e o script dele
                                foreach (modulos_recurso('parametros_empresa') as $nomeModulo => $abaModulo): ?>
                                    <div class="tab-pane fade" id="tab-modulo-<?= esc($nomeModulo, 'attr') ?>" role="tabpanel" aria-labelledby="tab-modulo-<?= esc($nomeModulo, 'attr') ?>-tab" data-empresa="<?= esc((string) $id, 'attr') ?>" data-modulo="<?= esc($nomeModulo, 'attr') ?>">
                                        <?= !empty($abaModulo['view']) ? view($abaModulo['view'], ['empresa' => $id], ['saveData' => false]) : '' ?>
                                    </div>
                                    <?php if (!empty($abaModulo['estilo'])): ?>
                                        <link rel="stylesheet" href="<?= modulo_arquivo_url($nomeModulo, $abaModulo['estilo']) ?>">
                                    <?php endif ?>
                                    <?php if (!empty($abaModulo['script'])): ?>
                                        <script type="module" src="<?= modulo_arquivo_url($nomeModulo, $abaModulo['script']) ?>"></script>
                                    <?php endif ?>
                                <?php endforeach ?>

                                <!-- ABA: LOJA DE INTEGRAÇÕES (página própria; a Conciliadora foi para o menu Integrações) -->
                                <div class="tab-pane fade" id="tab-integracoes" role="tabpanel" aria-labelledby="tab-integracoes-tab">
                                    <div class="d-flex flex-wrap align-items-center border rounded p-3" style="gap:1rem">
                                        <i class="fas fa-store fa-2x text-primary" aria-hidden="true"></i>
                                        <div style="flex:1 1 18rem">
                                            <h6 class="font-weight-bold mb-1">Loja de integrações desta empresa</h6>
                                            <p class="text-muted small mb-0">
                                                As integrações (lojas virtuais, marketplaces, pagamentos, fretes, fiscal, WhatsApp...) são ativadas na <b>Loja de integrações</b>.
                                                As ativadas que já estão no Maestria ERP aparecem no menu <b>Integrações</b>, onde são ligadas e configuradas (ex.: a Conciliadora de cartões).
                                                As demais ainda são configuradas no SAX desktop.
                                            </p>
                                        </div>
                                        <div class="d-flex flex-wrap" style="gap:.5rem">
                                            <a <?= bloqueio_permissao('1013.01') ?> href="<?= base_url('param/integracoes/loja/' . $id) ?>" class="btn btn-primary"><i class="fas fa-store mr-1"></i> Abrir a loja</a>
                                            <a <?= \App\Controllers\Param\Integracoes::bloqueioAlguma(['1014.01', '315.01']) ?> href="<?= base_url('param/integracoes/conciliadora/' . $id) ?>" class="btn btn-outline-primary"><i class="fas fa-credit-card mr-1"></i> Conciliadora (cartões)</a>
                                        </div>
                                    </div>
                                </div>

                                <!-- ABA: DOCUMENTOS FISCAIS (SysNF): NFS-e, NFC-e, NF-e, CT-e, MDF-e e DC-e. Grava na hora, com os próprios botões (public/dist/js/param/companies/sysnf.js) -->
                                <div class="tab-pane fade" id="tab-sysnf" role="tabpanel" aria-labelledby="tab-sysnf-tab">
                                    <p class="ajuda mt-0">
                                        Emissão de <b>NFS-e, NFC-e, NF-e, CT-e, MDF-e e DC-e</b> pelo SysNF (<span id="sysnf_url_ajuda">sysnf.com.br</span>). Esta aba <b>grava na hora</b>, com os botões de cada bloco (o botão "Salvar Parâmetros" do rodapé não vale aqui).
                                        Só o <b>supervisor</b> configura: os tokens e o certificado digital nunca voltam para a tela, que mostra apenas se estão cadastrados.
                                    </p>

                                    <!-- Conexão -->
                                    <div class="card card-outline card-secondary shadow-none border mb-4">
                                        <div class="card-header py-2 bg-light">
                                            <h6 class="font-weight-bold text-dark mb-0"><i class="fas fa-plug mr-1 text-primary"></i> Conexão com o SysNF</h6>
                                        </div>
                                        <div class="card-body">
                                            <div class="form-row">
                                                <div class="form-group col-md-6">
                                                    <label for="sysnf_url">Endereço do SysNF</label>
                                                    <input type="url" class="form-control" id="sysnf_url" placeholder="https://sysnf.com.br" autocomplete="off" maxlength="255">
                                                    <small class="ajuda d-block">Em branco, a empresa <b>não emite</b> pelo SysNF.</small>
                                                </div>
                                                <div class="form-group col-md-6">
                                                    <label>Documentos que a empresa emite pelo SysNF</label>
                                                    <div class="d-flex flex-wrap" style="gap:1rem">
                                                        <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input sysnf-tipo" id="sysnf_tipo_nfse" value="nfse"><label class="custom-control-label" for="sysnf_tipo_nfse">NFS-e (serviços)</label></div>
                                                        <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input sysnf-tipo" id="sysnf_tipo_nfce" value="nfce"><label class="custom-control-label" for="sysnf_tipo_nfce">NFC-e (consumidor)</label></div>
                                                        <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input sysnf-tipo" id="sysnf_tipo_nfe" value="nfe"><label class="custom-control-label" for="sysnf_tipo_nfe">NF-e (produtos)</label></div>
                                                        <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input sysnf-tipo" id="sysnf_tipo_cte" value="cte"><label class="custom-control-label" for="sysnf_tipo_cte">CT-e (transporte)</label></div>
                                                        <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input sysnf-tipo" id="sysnf_tipo_mdfe" value="mdfe"><label class="custom-control-label" for="sysnf_tipo_mdfe">MDF-e (manifesto)</label></div>
                                                        <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input sysnf-tipo" id="sysnf_tipo_dce" value="dce"><label class="custom-control-label" for="sysnf_tipo_dce">DC-e (declaração de conteúdo)</label></div>
                                                    </div>
                                                    <small class="ajuda d-block">Só os marcados podem ser emitidos pelo Maestria ERP.</small>
                                                </div>
                                            </div>
                                            <div class="form-row">
                                                <div class="form-group col-md-6">
                                                    <label>Token da aplicação <span id="sysnf_token_estado"></span></label>
                                                    <small class="ajuda d-block">É da aplicação, não da empresa: fica no <code>.env</code> do servidor da API (<code>SYSNF_TOKEN</code>) e não é cadastrado aqui. Se aparecer "não configurado", peça a quem cuida do servidor.</small>
                                                </div>
                                                <div class="form-group col-md-6">
                                                    <label for="sysnf_token_emitente">Token do emitente <span id="sysnf_token_emitente_estado"></span></label>
                                                    <div class="input-group">
                                                        <input type="password" class="form-control" id="sysnf_token_emitente" placeholder="Gerado ao cadastrar o certificado" autocomplete="new-password" maxlength="255">
                                                        <div class="input-group-append"><button type="button" class="btn btn-outline-danger" id="btn_sysnf_remover_token_emitente" title="Apagar o token do emitente"><i class="fas fa-trash-alt"></i></button></div>
                                                    </div>
                                                    <small class="ajuda d-block">Um só para NFS-e, NFC-e, NF-e, CT-e, MDF-e e DC-e. Normalmente é gravado sozinho no cadastro do emitente (abaixo).</small>
                                                </div>
                                            </div>
                                            <div class="form-row d-none" id="sysnf_grupo_dce">
                                                <div class="form-group col-md-6">
                                                    <label for="sysnf_ambiente_dce">Ambiente da DC-e</label>
                                                    <select class="form-control" id="sysnf_ambiente_dce">
                                                        <option value="homologacao">Homologação (testes, sem validade)</option>
                                                        <option value="producao">Produção (declaração com validade)</option>
                                                    </select>
                                                    <small class="ajuda d-block">Vale só para a DC-e; os outros documentos seguem o ambiente deles.</small>
                                                </div>
                                            </div>
                                            <div class="text-right">
                                                <button type="button" class="btn btn-primary" id="btn_sysnf_salvar"><i class="fas fa-save mr-1"></i> Salvar conexão</button>
                                            </div>
                                        </div>
                                    </div>

                                    <!-- Emitente -->
                                    <div class="card card-outline card-secondary shadow-none border mb-4">
                                        <div class="card-header py-2 bg-light d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                                            <h6 class="font-weight-bold text-dark mb-0"><i class="fas fa-certificate mr-1 text-primary"></i> Emitente e certificado digital (A1)</h6>
                                            <button type="button" class="btn btn-sm btn-outline-secondary" id="btn_sysnf_situacao"><i class="fas fa-sync-alt mr-1"></i> Consultar situação no SysNF</button>
                                        </div>
                                        <div class="card-body">
                                            <div id="sysnf_situacao" class="small mb-3 d-none"></div>
                                            <p class="ajuda mt-0">
                                                Cadastra a empresa como emitente no SysNF com os dados do cadastro da empresa (CNPJ, inscrição, endereço, regime) e envia o certificado.
                                                Grave a conexão acima antes. A senha e o arquivo do certificado <b>não ficam guardados</b> no Maestria ERP.
                                            </p>
                                            <div class="form-row">
                                                <div class="form-group col-md-5">
                                                    <label for="sysnf_certificado" class="obrigatorio">Certificado A1 (.pfx ou .p12)</label>
                                                    <input type="file" class="form-control-file" id="sysnf_certificado" accept=".pfx,.p12,application/x-pkcs12">
                                                </div>
                                                <div class="form-group col-md-3">
                                                    <label for="sysnf_senha" class="obrigatorio">Senha do certificado</label>
                                                    <input type="password" class="form-control" id="sysnf_senha" autocomplete="new-password">
                                                </div>
                                                <div class="form-group col-md-4">
                                                    <label for="sysnf_ambiente" class="obrigatorio">Ambiente do emitente no SysNF</label>
                                                    <select class="form-control" id="sysnf_ambiente">
                                                        <option value="homologacao" selected>Homologação (testes, sem valor fiscal)</option>
                                                        <option value="producao">Produção (emite documento fiscal real)</option>
                                                    </select>
                                                </div>
                                            </div>
                                            <div class="form-row">
                                                <div class="form-group col-md-3">
                                                    <label for="sysnf_csc_id">CSC da NFC-e: identificador</label>
                                                    <input type="text" class="form-control" id="sysnf_csc_id" autocomplete="off" maxlength="10" inputmode="numeric">
                                                </div>
                                                <div class="form-group col-md-5">
                                                    <label for="sysnf_csc_token">CSC da NFC-e: código</label>
                                                    <input type="password" class="form-control" id="sysnf_csc_token" autocomplete="new-password" maxlength="64">
                                                </div>
                                                <div class="form-group col-md-4 d-flex align-items-end">
                                                    <div class="custom-control custom-checkbox mb-2">
                                                        <input type="checkbox" class="custom-control-input" id="sysnf_trocar_token">
                                                        <label class="custom-control-label" for="sysnf_trocar_token">Gerar um novo token do emitente</label>
                                                    </div>
                                                </div>
                                            </div>
                                            <small class="ajuda d-block mb-3">
                                                O CSC (código de segurança do contribuinte) é obrigatório para a NFC-e e vem da SEFAZ do estado; ele fica no SysNF.
                                                <b>Atenção:</b> o ambiente de emissão no Maestria ERP (homologação ou produção) vem dos parâmetros de NF-e e de NFS-e da empresa (SAX desktop, campo Ambiente) e precisa ser o mesmo deste cadastro, senão a emissão é recusada.
                                            </small>
                                            <div id="sysnf_passos" class="mb-3 d-none"></div>
                                            <div class="text-right">
                                                <button type="button" class="btn btn-primary" id="btn_sysnf_emitente"><i class="fas fa-upload mr-1"></i> Cadastrar emitente no SysNF</button>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <!-- ABA: GUIA GNRE. Grava na hora, com o próprio botão (public/dist/js/param/companies/gnre.js) -->
                                <div class="tab-pane fade" id="tab-gnre" role="tabpanel" aria-labelledby="tab-gnre-tab">
                                    <p class="ajuda mt-0">Usados ao gerar a guia GNRE no Gerenciador de faturamentos. São os mesmos parâmetros do SAX desktop: alterar aqui vale também lá. Esta aba <b>grava na hora</b>, pelo botão abaixo. As pastas, os schemas e o certificado do Windows valem só no desktop e continuam lá. O Maestria ERP transmite a guia com o certificado A1 enviado na configuração dos documentos fiscais recebidos.</p>
                                    <div id="gnre_carregando" class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando…</div>
                                    <div id="gnre_conteudo" class="d-none">
                                        <div class="form-row">
                                            <div class="form-group col-12 col-md-4">
                                                <label for="gnre_ambiente" class="obrigatorio">Ambiente do Portal GNRE</label>
                                                <select class="form-control" id="gnre_ambiente"><option value="HOMOLOGACAO">Homologação (testes)</option><option value="PRODUCAO">Produção</option></select>
                                            </div>
                                            <div class="form-group col-12 col-md-4">
                                                <label for="gnre_ultimo_lote">Último lote transmitido</label>
                                                <input type="text" class="form-control" id="gnre_ultimo_lote" inputmode="numeric" maxlength="9" autocomplete="off">
                                                <div class="ajuda">A próxima transmissão usa o número seguinte.</div>
                                            </div>
                                        </div>
                                        <h6>Padrões por UF de destino</h6>
                                        <p class="ajuda mt-0">Já vêm preenchidos ao gerar a guia de uma nota para a UF.</p>
                                        <div id="gnre_vazio" class="alert alert-light border d-none">Nenhum padrão cadastrado.</div>
                                        <div id="gnre_padroes"></div>
                                        <div class="d-flex flex-wrap justify-content-between" style="gap:.5rem">
                                            <button type="button" class="btn btn-outline-secondary" id="btn_gnre_adicionar"><i class="fas fa-plus mr-1"></i> Adicionar UF</button>
                                            <button type="button" class="btn btn-primary" id="btn_gnre_salvar" <?= bloqueio_permissao('315.03') ?>><i class="fas fa-save mr-1"></i> Salvar parâmetros da GNRE</button>
                                        </div>
                                    </div>
                                </div>

                                <!-- ABA 2: PARÂMETROS APLICATIVO -->
                                <div class="tab-pane fade" id="tab-aplicativo" role="tabpanel" aria-labelledby="tab-aplicativo-tab">
                                    
                                    <!-- BARRA DE BUSCA DE PARÂMETROS DO APLICATIVO -->
                                    <div class="card card-outline card-primary shadow-none border mb-3">
                                        <div class="card-body py-2 px-3">
                                            <div class="row align-items-center">
                                                <div class="col-md-7 col-12 mb-2 mb-md-0">
                                                    <div class="input-group">
                                                        <div class="input-group-prepend">
                                                            <span class="input-group-text bg-light border-right-0">
                                                                <i class="fas fa-search text-muted"></i>
                                                            </span>
                                                        </div>
                                                        <input type="text" 
                                                               id="input_busca_parametros_app" 
                                                               class="form-control border-left-0" 
                                                               placeholder="Buscar parâmetro por título ou descrição..." 
                                                               autocomplete="off">
                                                        <div class="input-group-append" id="wrapper_btn_limpar_busca_app" style="display: none;">
                                                            <button class="btn btn-outline-secondary border-left-0" type="button" id="btn_limpar_busca_app" title="Limpar busca">
                                                                <i class="fas fa-times"></i>
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                                <div class="col-md-5 col-12 text-md-right text-left">
                                                    <small class="text-muted font-weight-bold" id="info_busca_parametros_app">
                                                        <i class="fas fa-sliders-h mr-1 text-primary"></i> 8 parâmetros disponíveis
                                                    </small>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <div class="row" id="row_parametros_app">
                                        <!-- Card: Foto obrigatória no faturamento de entrada pelo aplicativo -->
                                        <div class="col-lg-6 col-12 mb-3 card-parametro-app">
                                            <div class="card border h-100 shadow-none">
                                                <div class="card-body">
                                                    <div class="d-flex justify-content-between align-items-start mb-2">
                                                        <div>
                                                            <h6 class="font-weight-bold text-dark mb-1">
                                                                <i class="fas fa-camera text-primary mr-1"></i> Foto obrigatória no faturamento de entrada
                                                            </h6>
                                                            <span class="badge badge-light border text-muted">Faturamento de entrada</span>
                                                        </div>
                                                        <div class="custom-control custom-switch custom-switch-lg">
                                                            <input type="checkbox" class="custom-control-input" id="foto_obrigatoria_faturamento_entrada" name="foto_obrigatoria_faturamento_entrada">
                                                            <label class="custom-control-label" for="foto_obrigatoria_faturamento_entrada"></label>
                                                        </div>
                                                    </div>
                                                    <p class="text-muted small mb-0">
                                                        Quando <b>habilitado</b>, o aplicativo só salva o faturamento de entrada desta empresa com <b>ao menos uma foto</b> (da nota ou da mercadoria), tirada pela câmera ou escolhida na galeria. As fotos são enviadas logo depois de salvar e aparecem no Gerenciador de faturamentos. Notas lançadas pelo Maestria ERP ou pelo desktop não são afetadas.
                                                    </p>
                                                </div>
                                            </div>
                                        </div>

                                        <!-- Card: Separação às Cegas -->
                                        <div class="col-lg-6 col-12 mb-3 card-parametro-app">
                                            <div class="card border h-100 shadow-none">
                                                <div class="card-body">
                                                    <div class="d-flex justify-content-between align-items-start mb-2">
                                                        <div>
                                                            <h6 class="font-weight-bold text-dark mb-1">
                                                                <i class="fas fa-eye-slash text-warning mr-1"></i> Separação às Cegas
                                                            </h6>
                                                            <span class="badge badge-light border text-muted">Controle de Quantidade</span>
                                                        </div>
                                                        <div class="custom-control custom-switch custom-switch-lg">
                                                            <input type="checkbox" class="custom-control-input" id="separacao_cegas" name="separacao_cegas">
                                                            <label class="custom-control-label" for="separacao_cegas"></label>
                                                        </div>
                                                    </div>
                                                    <p class="text-muted small mb-0">
                                                        Quando <b>habilitado</b>, o aplicativo <b>não exibe</b> a quantidade orçada/total dos produtos na tela. O operador visualiza apenas a quantidade que já foi conferida e bipada até o momento.
                                                    </p>
                                                </div>
                                            </div>
                                        </div>

                                        <!-- Card: Permitir Encerrar com Itens Faltando -->
                                        <div class="col-lg-6 col-12 mb-3 card-parametro-app">
                                            <div class="card border h-100 shadow-none">
                                                <div class="card-body">
                                                    <div class="d-flex justify-content-between align-items-start mb-2">
                                                        <div>
                                                            <h6 class="font-weight-bold text-dark mb-1">
                                                                <i class="fas fa-clipboard-check text-info mr-1"></i> Permitir Encerrar Faltando Itens
                                                            </h6>
                                                            <span class="badge badge-light border text-muted">Validação de Encerramento</span>
                                                        </div>
                                                        <div class="custom-control custom-switch custom-switch-lg">
                                                            <input type="checkbox" class="custom-control-input" id="permitir_encerrar_pendente" name="permitir_encerrar_pendente">
                                                            <label class="custom-control-label" for="permitir_encerrar_pendente"></label>
                                                        </div>
                                                    </div>
                                                    <p class="text-muted small mb-0">
                                                        Quando <b>desabilitado</b>, o operador <b>não poderá encerrar</b> a separação caso falte bipar qualquer produto ou quantidade orçada. Quando <b>habilitado</b>, o encerramento com divergências é permitido mediante confirmação.
                                                    </p>
                                                </div>
                                            </div>
                                        </div>

                                        <!-- Card: Conferência: Aceitar Código Digitado (SAX Separação) -->
                                        <div class="col-lg-6 col-12 mb-3 card-parametro-app">
                                            <div class="card border h-100 shadow-none">
                                                <div class="card-body">
                                                    <div class="d-flex justify-content-between align-items-start mb-2">
                                                        <div>
                                                            <h6 class="font-weight-bold text-dark mb-1">
                                                                <i class="fas fa-keyboard text-info mr-1"></i> Conferência: Aceitar Código Digitado
                                                            </h6>
                                                            <span class="badge badge-light border text-muted">SAX Separação (Windows)</span>
                                                        </div>
                                                        <div class="custom-control custom-switch custom-switch-lg">
                                                            <input type="checkbox" class="custom-control-input" id="conferencia_aceita_digitacao" name="conferencia_aceita_digitacao">
                                                            <label class="custom-control-label" for="conferencia_aceita_digitacao"></label>
                                                        </div>
                                                    </div>
                                                    <p class="text-muted small mb-0">
                                                        Quando <b>habilitado</b>, o conferente pode ler o código pelo leitor ou digitá-lo. Quando <b>desabilitado</b>, só a leitura pelo leitor de código de barras é aceita; digitar o código exige a permissão <i>Digitar o código do produto na conferência</i> (580.05).
                                                    </p>
                                                </div>
                                            </div>
                                        </div>

                                        <!-- Card: Conferência às Cegas (SAX Separação) -->
                                        <div class="col-lg-6 col-12 mb-3 card-parametro-app">
                                            <div class="card border h-100 shadow-none">
                                                <div class="card-body">
                                                    <div class="d-flex justify-content-between align-items-start mb-2">
                                                        <div>
                                                            <h6 class="font-weight-bold text-dark mb-1">
                                                                <i class="fas fa-eye-slash text-info mr-1"></i> Conferência às Cegas
                                                            </h6>
                                                            <span class="badge badge-light border text-muted">SAX Separação (Windows)</span>
                                                        </div>
                                                        <div class="custom-control custom-switch custom-switch-lg">
                                                            <input type="checkbox" class="custom-control-input" id="conferencia_cega" name="conferencia_cega">
                                                            <label class="custom-control-label" for="conferencia_cega"></label>
                                                        </div>
                                                    </div>
                                                    <p class="text-muted small mb-0">
                                                        Quando <b>habilitado</b>, o SAX Separação não mostra as quantidades já lidas: o conferente conta do zero. Ao finalizar com diferença, mostra os produtos e quanto está diferente, e o conferente escolhe finalizar ou voltar a ler. As diferenças ficam registradas para auditoria. (A "Separação às cegas" acima vale para o aplicativo de celular.)
                                                    </p>
                                                </div>
                                            </div>
                                        </div>

                                        <!-- Card: Separação por Caixa/Carrinho -->
                                        <div class="col-lg-6 col-12 mb-3 card-parametro-app">
                                            <div class="card border h-100 shadow-none">
                                                <div class="card-body">
                                                    <div class="d-flex justify-content-between align-items-start mb-2">
                                                        <div>
                                                            <h6 class="font-weight-bold text-dark mb-1">
                                                                <i class="fas fa-box text-success mr-1"></i> Separação com carrinho obrigatória
                                                            </h6>
                                                            <span class="badge badge-light border text-muted">Vínculo de Logística</span>
                                                        </div>
                                                        <div class="custom-control custom-switch custom-switch-lg">
                                                            <input type="checkbox" class="custom-control-input" id="habilitar_separacao_caixa" name="habilitar_separacao_caixa" checked>
                                                            <label class="custom-control-label" for="habilitar_separacao_caixa"></label>
                                                        </div>
                                                    </div>
                                                    <p class="text-muted small mb-0">
                                                        <b>Sim:</b> o separador precisa ler o carrinho (caixa) no aplicativo de celular para começar a separação, e a conferência e a embalagem no SAX Separação começam pela leitura desse carrinho. <b>Não:</b> separa sem carrinho — o aplicativo não pede nem vincula carrinho e o SAX Separação separa pelo número do pedido.
                                                    </p>
                                                </div>
                                            </div>
                                        </div>

                                        <!-- Card: Nomenclatura de Caixa/Carrinho -->
                                        <div class="col-lg-6 col-12 mb-3 card-parametro-app">
                                            <div class="card border h-100 shadow-none">
                                                <div class="card-body">
                                                    <h6 class="font-weight-bold text-dark mb-1">
                                                        <i class="fas fa-tag text-primary mr-1"></i> Nomenclatura de Caixa (Carrinho)
                                                    </h6>
                                                    <span class="badge badge-light border text-muted mb-2">Personalização de Interface</span>
                                                    <div class="form-group mt-2 mb-1">
                                                        <input type="text" class="form-control" id="nomenclatura_caixa" name="nomenclatura_caixa" placeholder="Ex: Caixa, Carrinho, Gaiola" value="Caixa">
                                                    </div>
                                                    <small class="text-muted">
                                                        Termo exibido nos títulos, botões e mensagens do aplicativo mobile.
                                                    </small>
                                                </div>
                                            </div>
                                        </div>

                                        <!-- Card: Status ao Iniciar Separação -->
                                        <div class="col-lg-6 col-12 mb-3 card-parametro-app">
                                            <div class="card border h-100 shadow-none">
                                                <div class="card-body">
                                                    <div class="d-flex justify-content-between align-items-start mb-2">
                                                        <div>
                                                            <h6 class="font-weight-bold text-dark mb-1">
                                                                <i class="fas fa-play text-info mr-1"></i> Status ao Iniciar Separação
                                                            </h6>
                                                            <span class="badge badge-light border text-muted">Fluxo de Início</span>
                                                        </div>
                                                    </div>
                                                    <div class="form-group mt-2 mb-1">
                                                        <select class="form-control" id="status_iniciar_separacao" name="status_iniciar_separacao">
                                                            <option value="">-- Não alterar status ao iniciar --</option>
                                                        </select>
                                                    </div>
                                                    <small class="text-muted">
                                                        Quando o operador inicia a separação no aplicativo, o status do pedido muda para esta opção. Com ou sem status, o pedido fica com um separador só (outra pessoa só assume com a permissão 580.06) e o histórico de observações registra quem iniciou e quem finalizou, com data e hora.
                                                    </small>
                                                    <div class="campo-alerta mt-1 d-none" id="aviso_status_iniciar">Sem status escolhido, o pedido não muda de status ao iniciar a separação: os outros usuários só vão saber que ele está em separação ao tentar abri-lo.</div>
                                                </div>
                                            </div>
                                        </div>

                                        <!-- Card: Status ao Finalizar Separação -->
                                        <div class="col-lg-6 col-12 mb-3 card-parametro-app">
                                            <div class="card border h-100 shadow-none">
                                                <div class="card-body">
                                                    <div class="d-flex justify-content-between align-items-start mb-2">
                                                        <div>
                                                            <h6 class="font-weight-bold text-dark mb-1">
                                                                <i class="fas fa-check-double text-success mr-1"></i> Status ao Finalizar Separação
                                                            </h6>
                                                            <span class="badge badge-light border text-muted">Fluxo de Conclusão</span>
                                                        </div>
                                                    </div>
                                                    <div class="form-group mt-2 mb-1">
                                                        <select class="form-control" id="status_finalizar_separacao" name="status_finalizar_separacao">
                                                            <option value="">-- Não alterar status ao finalizar --</option>
                                                        </select>
                                                    </div>
                                                    <small class="text-muted">
                                                        Status aplicado ao pedido imediatamente após o operador realizar e concluir o encerramento da separação.
                                                    </small>
                                                </div>
                                            </div>
                                        </div>

                                        <!-- Card: Status disponíveis para separação no aplicativo de celular (empresa_param_status_separacao) -->
                                        <div class="col-12 mb-3 card-parametro-app">
                                            <div class="card border shadow-none">
                                                <div class="card-header bg-light py-2">
                                                    <div class="d-flex justify-content-between align-items-center">
                                                        <h6 class="font-weight-bold text-dark mb-0">
                                                            <i class="fas fa-list-ol text-primary mr-1"></i> Status disponíveis para separação (aplicativo de celular)
                                                        </h6>
                                                        <span class="badge badge-primary" id="badge_total_status_separacao">0 configurados</span>
                                                    </div>
                                                </div>
                                                <div class="card-body">
                                                    <p class="text-muted small mb-3">
                                                        Status dos pedidos que aparecem para separar (buscar os produtos no estoque) na lista do aplicativo de celular. Se a lista estiver vazia, todos os pedidos liberados aparecem. A conferência e a embalagem no SAX Separação seguem a lista de status para conferência, abaixo.
                                                    </p>
                                                    
                                                    <div class="row align-items-end mb-3">
                                                        <div class="col-md-8 col-12 mb-2 mb-md-0">
                                                            <label class="font-weight-bold small text-muted">Selecionar Status para Adicionar:</label>
                                                            <select class="form-control" id="select_adicionar_status_separacao">
                                                                <option value="">Selecione um status...</option>
                                                            </select>
                                                        </div>
                                                        <div class="col-md-4 col-12">
                                                            <button type="button" class="btn btn-outline-primary btn-block font-weight-bold" id="btnAdicionarStatusSeparacao">
                                                                <i class="fas fa-plus mr-1"></i> Adicionar Status ao Grid
                                                            </button>
                                                        </div>
                                                    </div>

                                                    <div class="table-responsive border rounded">
                                                        <table class="table table-sm table-striped table-hover mb-0" id="tabela_status_separacao">
                                                            <thead class="thead-light">
                                                                <tr>
                                                                    <th style="width: 80px;" class="text-center">Código</th>
                                                                    <th>Descrição do Status</th>
                                                                    <th style="width: 100px;" class="text-center">Ações</th>
                                                                </tr>
                                                            </thead>
                                                            <tbody id="tbody_status_separacao">
                                                                <tr>
                                                                    <td colspan="3" class="text-center text-muted py-3">
                                                                        <i class="fas fa-info-circle mr-1"></i> Nenhum status restritivo configurado. Todos os pedidos liberados serão exibidos.
                                                                    </td>
                                                                </tr>
                                                            </tbody>
                                                        </table>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        <!-- Card: Status disponíveis para conferência no SAX Separação (empresa_param_status_conferencia) -->
                                        <div class="col-12 mb-3 card-parametro-app">
                                            <div class="card border shadow-none">
                                                <div class="card-header bg-light py-2">
                                                    <div class="d-flex justify-content-between align-items-center">
                                                        <h6 class="font-weight-bold text-dark mb-0">
                                                            <i class="fas fa-clipboard-check text-primary mr-1"></i> Status disponíveis para conferência (SAX Separação)
                                                        </h6>
                                                        <span class="badge badge-primary" id="badge_total_status_conferencia">0 configurados</span>
                                                    </div>
                                                </div>
                                                <div class="card-body">
                                                    <p class="text-muted small mb-3">
                                                        Status dos pedidos que aparecem para conferir e embalar no SAX Separação (Windows), na lista e na busca pelo número do pedido. Se a lista estiver vazia, todos os pedidos liberados aparecem. F4 mostra também os outros status; abrir um deles exige a permissão 580.04 (Separar pedido fora dos status disponíveis). A conferência pela leitura de um carrinho já separado no celular não depende destes status.
                                                    </p>
                                                    
                                                    <div class="row align-items-end mb-3">
                                                        <div class="col-md-8 col-12 mb-2 mb-md-0">
                                                            <label class="font-weight-bold small text-muted">Selecionar Status para Adicionar:</label>
                                                            <select class="form-control" id="select_adicionar_status_conferencia">
                                                                <option value="">Selecione um status...</option>
                                                            </select>
                                                        </div>
                                                        <div class="col-md-4 col-12">
                                                            <button type="button" class="btn btn-outline-primary btn-block font-weight-bold" id="btnAdicionarStatusConferencia">
                                                                <i class="fas fa-plus mr-1"></i> Adicionar Status ao Grid
                                                            </button>
                                                        </div>
                                                    </div>

                                                    <div class="table-responsive border rounded">
                                                        <table class="table table-sm table-striped table-hover mb-0" id="tabela_status_conferencia">
                                                            <thead class="thead-light">
                                                                <tr>
                                                                    <th style="width: 80px;" class="text-center">Código</th>
                                                                    <th>Descrição do Status</th>
                                                                    <th style="width: 100px;" class="text-center">Ações</th>
                                                                </tr>
                                                            </thead>
                                                            <tbody id="tbody_status_conferencia">
                                                                <tr>
                                                                    <td colspan="3" class="text-center text-muted py-3">
                                                                        <i class="fas fa-info-circle mr-1"></i> Nenhum status restritivo configurado. Todos os pedidos liberados serão exibidos.
                                                                    </td>
                                                                </tr>
                                                            </tbody>
                                                        </table>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        <!-- Card: WhatsApp ao lançar faturamento de entrada pelo aplicativo (MaestriaTech Chat) -->
                                        <div class="col-12 mb-3 card-parametro-app" id="card_whatsapp_faturamento">
                                            <div class="card border shadow-none">
                                                <div class="card-header bg-light py-2">
                                                    <div class="d-flex flex-wrap justify-content-between align-items-center" style="gap:.5rem">
                                                        <h6 class="font-weight-bold text-dark mb-0">
                                                            <i class="fab fa-whatsapp text-success mr-1"></i> WhatsApp do faturamento de entrada
                                                        </h6>
                                                        <span id="whatsapp_estado_xkeychat"></span>
                                                    </div>
                                                </div>
                                                <div class="card-body">
                                                    <div class="d-flex justify-content-between align-items-start mb-2" style="gap:1rem">
                                                        <div>
                                                            <label class="font-weight-bold text-dark mb-1" for="whatsapp_faturamento_entrada">Enviar mensagem ao fornecedor ao lançar faturamento de entrada pelo aplicativo</label>
                                                            <p class="text-muted small mb-0">
                                                                Quando <b>habilitado</b>, cada nota de entrada lançada pelo aplicativo que gerar contas a pagar envia ao celular do fornecedor (cadastro do fornecedor) a mensagem abaixo pela integração MaestriaTech Chat. Se o fornecedor responder <b>SIM</b>, os títulos da nota são aprovados para pagamento e a liberação fica anotada no histórico do título. Notas lançadas pelo Maestria ERP não enviam mensagem.
                                                            </p>
                                                        </div>
                                                        <div class="custom-control custom-switch custom-switch-lg">
                                                            <input type="checkbox" class="custom-control-input" id="whatsapp_faturamento_entrada" name="whatsapp_faturamento_entrada">
                                                            <label class="custom-control-label" for="whatsapp_faturamento_entrada"></label>
                                                        </div>
                                                    </div>
                                                    <div class="alert alert-warning small py-2 d-none" id="whatsapp_aviso_xkeychat" role="status"></div>

                                                    <div class="row">
                                                        <div class="col-lg-7 col-12">
                                                            <div class="form-group mb-2">
                                                                <label class="font-weight-bold small text-muted" for="mensagem_whatsapp_faturamento">Texto da mensagem</label>
                                                                <textarea class="form-control" id="mensagem_whatsapp_faturamento" rows="10" maxlength="2000"></textarea>
                                                                <div class="d-flex flex-wrap justify-content-between align-items-center mt-1" style="gap:.5rem">
                                                                    <small class="text-muted" id="whatsapp_contador"></small>
                                                                    <button type="button" class="btn btn-sm btn-outline-secondary" id="btn_whatsapp_restaurar">
                                                                        <i class="fas fa-undo mr-1"></i> Restaurar texto padrão
                                                                    </button>
                                                                </div>
                                                            </div>
                                                            <label class="font-weight-bold small text-muted mb-1">Marcadores (clique para inserir no texto)</label>
                                                            <div id="whatsapp_marcadores" class="d-flex flex-wrap" style="gap:.35rem"></div>
                                                        </div>
                                                        <div class="col-lg-5 col-12 mt-3 mt-lg-0">
                                                            <label class="font-weight-bold small text-muted mb-1">Pré-visualização com dados de exemplo</label>
                                                            <div class="border rounded p-2" style="background:#e7f7e3; white-space:pre-wrap; font-size:.9rem; min-height:8rem; overflow-wrap:anywhere" id="whatsapp_previa" aria-live="polite"></div>
                                                        </div>
                                                    </div>

                                                    <hr>
                                                    <label class="font-weight-bold small text-muted mb-1" for="whatsapp_webhook_url">Endereço do webhook para cadastrar no MaestriaTech Chat</label>
                                                    <div class="input-group">
                                                        <input type="text" class="form-control" id="whatsapp_webhook_url" readonly>
                                                        <div class="input-group-append">
                                                            <button type="button" class="btn btn-outline-primary" id="btn_whatsapp_copiar"><i class="far fa-copy mr-1"></i> Copiar</button>
                                                            <button type="button" class="btn btn-outline-secondary" id="btn_whatsapp_nova_chave" title="Gerar um novo endereço (o atual deixa de funcionar)"><i class="fas fa-sync-alt"></i><span class="d-none d-md-inline ml-1">Gerar novo</span></button>
                                                        </div>
                                                    </div>
                                                    <small class="text-muted d-block mt-1">
                                                        No MaestriaTech Chat, acesse Integrações &gt; Webhooks, cole este endereço e marque o evento <b>Mensagem recebida</b> (MESSAGE_RECEIVED). É por ele que a resposta do fornecedor chega ao Maestria ERP.
                                                    </small>
                                                </div>
                                            </div>
                                        </div>

                                        <!-- Estado vazio quando nada for encontrado na busca -->
                                        <div id="empty_busca_parametros_app" class="col-12 text-center py-5 text-muted" style="display: none;">
                                            <i class="fas fa-search fa-3x mb-3 text-secondary" style="opacity: 0.35;"></i>
                                            <h6 class="font-weight-bold text-dark">Nenhum parâmetro encontrado</h6>
                                            <p class="small text-muted mb-3">Não encontramos nenhum parâmetro com o termo pesquisado.</p>
                                            <button type="button" class="btn btn-sm btn-outline-primary" id="btn_reset_busca_app">
                                                <i class="fas fa-undo mr-1"></i> Limpar pesquisa
                                            </button>
                                        </div>

                                    </div>
                                </div>

                            </div>
                        </form>
                    </div>
                    <div class="card-footer bg-white clearfix">
                        <a href="<?= base_url('param/companies') ?>" class="btn btn-default float-left">
                            <i class="fas fa-arrow-left mr-1"></i> Voltar
                        </a>
                        <button type="button" id="btnSalvarParametros" class="btn btn-primary px-4 font-weight-bold float-right">
                            <i class="fas fa-save mr-1"></i> Salvar Parâmetros
                        </button>
                    </div>
                </div>
                <!-- /.card -->
            </div>
            <!-- /.col -->
        </div>
        <!-- /.row -->
    </div>
    <!-- /.container-fluid -->
</div>
<!-- /.content -->

<?= $this->endSection() ?>
