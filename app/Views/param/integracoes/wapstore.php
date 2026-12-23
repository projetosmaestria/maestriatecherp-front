<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * Integrações > Wapstore: acesso à loja (endereço da API e chaves), trava (Maestria ERP × SAX desktop), situações da loja, regras dos
 * pedidos, ligações (formas de pagamento, canais, fretes, vendedores e cupons), produtos, fotos, estoque, preço, nota e
 * reversa, fila de envio e log das chamadas.
 * Permissões: 1014 (.01 consultar, .03 alterar, .06 testar) ou 315; 433.36 para sincronizar os pedidos, 433.35 para a fila,
 * 433.37 para excluir pendências e 433.96 para atualizar a situação final. A API confere de novo.
 */
?>
<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Wapstore</h1>
                <p>Loja virtual na Wapstore: os pedidos da loja entram no Maestria ERP como pedido ou orçamento; o cadastro, as fotos, o estoque, o preço, a nota e o rastreio vão do Maestria ERP para a loja.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-integracao-wapstore', 'a integração com a Wapstore') ?>
                <a href="<?= base_url('param/integracoes/wapstore/pedidos') ?>" class="btn btn-outline-secondary" id="btn_pedidos"><i class="fas fa-receipt mr-1"></i> Pedidos importados</a>
                <button type="button" class="btn btn-outline-primary" id="btn_sincronizar" <?= $bloqueio_sincronizar ?>><i class="fas fa-sync-alt mr-1"></i> Sincronizar pedidos</button>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <input type="hidden" id="empresa_inicial" value="<?= esc((string) ($empresa ?? '')) ?>">

        <div id="ws_sem_empresa" class="card d-none">
            <div class="card-body text-center py-5">
                <i class="fas fa-shopping-bag fa-2x mb-3 text-muted" style="opacity:.5"></i>
                <h5 class="font-weight-bold" id="sem_empresa_titulo">A Wapstore não está ativada</h5>
                <p class="text-muted mb-3" id="sem_empresa_texto">Ative a Wapstore na Loja de integrações para configurá-la aqui.</p>
                <a href="<?= base_url('param/integracoes/loja') ?>" class="btn btn-primary" id="sem_empresa_loja"><i class="fas fa-store mr-1"></i> Abrir a loja de integrações</a>
            </div>
        </div>

        <form id="form_wapstore" class="d-none" novalidate onsubmit="return false">
            <div class="alert alert-warning d-none" id="ws_ambiente" role="status"></div>

            <div class="card">
                <div class="card-header d-flex flex-wrap justify-content-between align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Empresa e situação</h3>
                    <span id="ws_estado" class="ml-auto"></span>
                </div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-4 col-12 form-group">
                            <label for="ws_empresa">Empresa</label>
                            <select id="ws_empresa" class="form-control"></select>
                            <p class="ajuda mb-0">Cada empresa tem a sua loja na Wapstore.</p>
                        </div>
                        <div class="col-lg-8 col-12 form-group">
                            <label class="d-block" for="ws_ativo">Integração ligada</label>
                            <div class="d-flex align-items-start" style="gap:.75rem">
                                <div class="custom-control custom-switch mt-1">
                                    <input type="checkbox" class="custom-control-input campo-ws" id="ws_ativo">
                                    <label class="custom-control-label" for="ws_ativo"><span class="sr-only">Integração ligada</span></label>
                                </div>
                                <p class="ajuda mb-0">Ligada, o Maestria ERP recebe os pedidos da loja e envia a ela os produtos, o estoque, o preço, a nota e o rastreio, pelo Maestria ERP ou pelo SAX desktop, conforme "Quem processa". Desligada, nada é lido da loja nem enviado a ela.</p>
                            </div>
                        </div>
                    </div>
                    <div class="row text-center" id="ws_contagens">
                        <div class="col-md col-6 mb-2"><a class="d-block border rounded p-2" href="<?= base_url('param/integracoes/wapstore/pedidos?situacao=E') ?>" id="ws_link_erros"><div class="h4 mb-0" data-cont="pedidos_pendentes">–</div><small class="text-muted">pedidos com erro ou aguardando</small></a></div>
                        <div class="col-md col-6 mb-2"><a class="d-block border rounded p-2" href="<?= base_url('param/integracoes/wapstore/pedidos?pendencia=1') ?>" id="ws_link_pendencia"><div class="h4 mb-0" data-cont="pedidos_com_pendencia">–</div><small class="text-muted">com pendência</small></a></div>
                        <div class="col-md col-6 mb-2"><a class="d-block border rounded p-2" href="#secao_log" data-toggle="collapse"><div class="h4 mb-0" data-cont="chamadas_com_erro_24h">–</div><small class="text-muted">chamadas com erro (24 h)</small></a></div>
                        <div class="col-md col-6 mb-2"><a class="d-block border rounded p-2" href="#card_fila"><div class="h4 mb-0" data-cont="fila">–</div><small class="text-muted">na fila de envio à loja</small></a></div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Acesso à loja</h3></div>
                <div class="card-body">
                    <label class="d-block mb-1">Quem processa</label>
                    <div class="d-flex flex-wrap mb-2" style="gap:1.5rem">
                        <div class="custom-control custom-radio">
                            <input type="radio" id="ws_proc_desktop" name="ws_processado" value="DESKTOP" class="custom-control-input campo-ws">
                            <label class="custom-control-label" for="ws_proc_desktop">SAX desktop (como hoje)</label>
                        </div>
                        <div class="custom-control custom-radio">
                            <input type="radio" id="ws_proc_web" name="ws_processado" value="WEB" class="custom-control-input campo-ws">
                            <label class="custom-control-label" for="ws_proc_web">Maestria ERP</label>
                        </div>
                    </div>
                    <div class="alert alert-info small py-2 mb-3" id="ws_aviso_trava" role="status"></div>
                    <div class="row">
                        <div class="col-lg-6 col-12 form-group">
                            <label for="ws_url" class="obrigatorio">Endereço da API da loja</label>
                            <input type="url" class="form-control campo-ws" id="ws_url" maxlength="255" placeholder="https://www.sualoja.com.br/api" autocomplete="off">
                            <p class="ajuda mb-0">O endereço informado pela Wapstore, com https://. Se ele mudar, informe também as duas chaves.</p>
                        </div>
                        <div class="col-lg-3 col-md-6 col-12 form-group">
                            <label for="ws_api_key" class="obrigatorio">Chave da API</label>
                            <input type="password" class="form-control campo-ws" id="ws_api_key" maxlength="255" autocomplete="new-password">
                        </div>
                        <div class="col-lg-3 col-md-6 col-12 form-group">
                            <label for="ws_secret_key" class="obrigatorio">Chave secreta</label>
                            <input type="password" class="form-control campo-ws" id="ws_secret_key" maxlength="255" autocomplete="new-password">
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-lg-6 col-12 form-group">
                            <label for="ws_formato_acesso">Como a loja recebe as chaves</label>
                            <select id="ws_formato_acesso" class="form-control campo-ws">
                                <option value="CORPO">No conteúdo do pedido de acesso (padrão)</option>
                                <option value="CABECALHO">No cabeçalho do pedido de acesso</option>
                            </select>
                            <p class="ajuda mb-0">Mude só se a Wapstore orientar. O acesso é renovado sozinho.</p>
                        </div>
                    </div>
                    <div class="alert small py-2 mb-2" id="ws_acesso" role="status"></div>
                    <div class="alert small py-2 mb-0 d-none" id="ws_resultado_teste" role="status" aria-live="polite"></div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Pedidos da loja</h3></div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="ws_sincronizar_pedidos">Leitura dos pedidos</label>
                            <select id="ws_sincronizar_pedidos" class="form-control campo-ws">
                                <option value="AUTOMATICA">Automática, a cada 5 minutos</option>
                                <option value="MANUAL">Só pelo botão "Sincronizar pedidos"</option>
                                <option value="DESATIVADA">Não importar pedidos</option>
                            </select>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="ws_limite_pedidos">Pedidos por leitura</label>
                            <input type="number" class="form-control campo-ws" id="ws_limite_pedidos" min="1" max="999" placeholder="Todos">
                            <p class="ajuda mb-0">Em branco, lê todos os que estiverem esperando.</p>
                        </div>
                        <div class="col-lg-4 col-12 form-group">
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-ws" id="ws_pedido_fila">
                                <label class="custom-control-label" for="ws_pedido_fila">Ler pela fila de pedidos da loja</label>
                            </div>
                            <p class="ajuda mb-0">A loja entrega só os pedidos novos, e cada um sai da fila dela depois de gravado aqui. Desligado, lê a lista de pedidos pelas situações abaixo.</p>
                        </div>
                    </div>
                    <div class="d-flex flex-wrap align-items-center mb-1" style="gap:.5rem">
                        <h4 class="h6 font-weight-bold mb-0">Situações da loja</h4>
                        <button type="button" class="btn btn-sm btn-outline-primary ml-auto" id="btn_situacoes"><i class="fas fa-sync-alt mr-1"></i> Ler as situações da loja</button>
                    </div>
                    <p class="ajuda">O pedido que entra como orçamento vira pedido quando a loja passa para a situação de pedido. Cada situação só pode ser usada uma vez.</p>
                    <div class="row">
                        <?php foreach (['orcamento' => ['Entra como orçamento', 'Pagamento ainda não confirmado.'], 'pedido' => ['Entra como pedido', 'Entra aprovado.'], 'cancelado' => ['Pedido cancelado', 'Cancela no Maestria ERP só o pedido que ainda não foi separado nem faturado; nos outros casos a lista de pedidos avisa.'], 'final' => ['Situação final', 'A última da loja, como "Entregue".']] as $chave => [$rotulo, $ajuda]): ?>
                        <div class="col-lg-3 col-md-6 col-12 form-group">
                            <label for="ws_status_<?= $chave ?>_id"><?= $rotulo ?></label>
                            <select id="ws_status_<?= $chave ?>_id" class="form-control campo-ws ws-situacao"><option value="">Não usa</option></select>
                            <p class="ajuda mb-0"><?= $ajuda ?></p>
                        </div>
                        <?php endforeach ?>
                    </div>
                    <div class="row">
                        <div class="col-lg-3 col-md-6 col-12 form-group">
                            <label for="ws_quantidade_cancelados">Cancelados conferidos por leitura</label>
                            <input type="number" class="form-control campo-ws" id="ws_quantidade_cancelados" min="1" max="100">
                        </div>
                        <div class="col-lg-5 col-md-6 col-12 form-group">
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-ws" id="ws_consultar_final">
                                <label class="custom-control-label" for="ws_consultar_final">Acompanhar a situação final</label>
                            </div>
                            <p class="ajuda mb-0">Confere na loja, sozinho, quais pedidos já chegaram à situação final.</p>
                        </div>
                        <div class="col-lg-4 col-12 form-group">
                            <button type="button" class="btn btn-sm btn-outline-secondary" id="btn_situacao_final" <?= $bloqueio_final ?>><i class="fas fa-flag-checkered mr-1"></i> Conferir a situação final agora</button>
                        </div>
                    </div>
                    <h4 class="h6 font-weight-bold mb-1">Como o pedido entra no Maestria ERP</h4>
                    <div class="row">
                        <div class="col-lg-3 col-md-6 col-12 form-group">
                            <label for="ws_vendedor_texto" class="obrigatorio">Vendedor padrão</label>
                            <div class="input-group">
                                <input type="text" class="form-control" id="ws_vendedor_texto" readonly placeholder="Escolha o vendedor">
                                <input type="hidden" id="ws_vendedor" class="campo-ws">
                                <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btn_vendedor" aria-label="Buscar vendedor"><i class="fas fa-search"></i></button></div>
                            </div>
                        </div>
                        <div class="col-lg-3 col-md-6 col-12 form-group">
                            <label for="ws_status_sax_id">Status do pedido no Maestria ERP</label>
                            <select id="ws_status_sax_id" class="form-control campo-ws"><option value="">Nenhum</option></select>
                        </div>
                        <div class="col-lg-3 col-md-6 col-12 form-group">
                            <label for="ws_setor">Setor de estoque</label>
                            <select id="ws_setor" class="form-control campo-ws"><option value="">1º setor de estoque da integração</option></select>
                        </div>
                        <div class="col-lg-3 col-md-6 col-12 form-group">
                            <label for="ws_tabela_pedido">Tabela de preços do pedido</label>
                            <select id="ws_tabela_pedido" class="form-control campo-ws"><option value="">Nenhuma</option></select>
                            <p class="ajuda mb-0">Só identifica a tabela: o preço é o da loja.</p>
                        </div>
                    </div>
                    <div class="row">
                        <?php foreach ([
                            'utilizar_vendedor_padrao' => ['Vendedor padrão quando faltar a ligação', 'Vale para o cupom ou o vendedor da loja que ainda não foi ligado. Desligado, o pedido espera a ligação na lista de pedidos.'],
                            'frete_cif' => ['Frete por conta da empresa (CIF)', 'Desligado, o frete entra por conta do cliente (FOB).'],
                            'frete_zerado' => ['Não levar o valor do frete', 'O pedido entra com o frete zerado.'],
                            'separar_produtos' => ['Separar os produtos ao importar', 'O pedido entra com os produtos já separados.'],
                            'ipi_incluso' => ['O preço da loja já tem o IPI', 'O IPI do produto é descontado do preço do item.'],
                            'estoque_ao_importar' => ['Enviar o estoque ao importar', 'Os produtos do pedido entram na fila para a loja receber o estoque atualizado.'],
                            'pedido_sem_filial' => ['Gravar o pedido sem empresa', 'O pedido entra sem empresa e sem transação, para você definir depois.'],
                        ] as $chave => [$rotulo, $ajuda]): ?>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-ws" id="ws_<?= $chave ?>">
                                <label class="custom-control-label" for="ws_<?= $chave ?>"><?= $rotulo ?></label>
                            </div>
                            <p class="ajuda mb-0"><?= $ajuda ?></p>
                        </div>
                        <?php endforeach ?>
                    </div>
                    <p class="ajuda mb-0">O cliente é procurado pelo CPF ou CNPJ. Em cliente já cadastrado, só os campos vazios são preenchidos; o endereço de entrega fica no pedido.</p>
                </div>
            </div>

            <div class="card" id="card_pagamentos">
                <div class="card-header"><h3 class="card-title mb-0">Formas de pagamento da loja</h3></div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-4 col-12 form-group">
                            <label for="ws_tipo_padrao" class="obrigatorio">Tipo de recebimento padrão</label>
                            <select id="ws_tipo_padrao" class="form-control campo-ws"><option value="">Escolha</option></select>
                            <p class="ajuda mb-0">Para o pedido com forma de pagamento que não está na lista abaixo (a lista de pedidos avisa).</p>
                        </div>
                        <div class="col-lg-4 col-12 form-group">
                            <label for="ws_forma_padrao">Forma de pagamento padrão</label>
                            <select id="ws_forma_padrao" class="form-control campo-ws"><option value="">Nenhuma</option></select>
                        </div>
                    </div>
                    <div class="ws-ligacao" data-lista="pagamentos"></div>
                </div>
            </div>

            <div class="card" id="card_ligacoes">
                <div class="card-header"><h3 class="card-title mb-0">Canais, fretes, vendedores e cupons</h3></div>
                <div class="card-body">
                    <p class="ajuda">O pedido com um código que ainda não está ligado espera na lista de pedidos, e a ligação também pode ser feita lá. "Testar conexão" mostra aqui os códigos vistos nos últimos pedidos.</p>
                    <div class="ws-ligacao mb-4" data-lista="canais"></div>
                    <div class="ws-ligacao mb-4" data-lista="transportadoras"></div>
                    <div class="ws-ligacao mb-4" data-lista="vendedores"></div>
                    <div class="ws-ligacao" data-lista="cupons"></div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Produtos e fotos enviados à loja</h3></div>
                <div class="card-body">
                    <div class="row">
                        <?php foreach ([
                            'integrar_produto' => ['Enviar os produtos', 'Os marcados para a loja, com a marca e as categorias.'],
                            'integrar_grade' => ['Enviar as grades', 'A grade vai como um produto com as variações.'],
                            'integrar_kit' => ['Enviar os kits', 'Os serviços padronizados marcados para a loja.'],
                            'alterar_produto' => ['Atualizar o que já está na loja', 'Desligado, o Maestria ERP só cadastra os novos; o que foi mudado na loja fica como está.'],
                            'integrar_foto' => ['Enviar as fotos', 'As fotos novas vão primeiro e só então as antigas saem da loja.'],
                        ] as $chave => [$rotulo, $ajuda]): ?>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-ws" id="ws_<?= $chave ?>">
                                <label class="custom-control-label" for="ws_<?= $chave ?>"><?= $rotulo ?></label>
                            </div>
                            <p class="ajuda mb-0"><?= $ajuda ?></p>
                        </div>
                        <?php endforeach ?>
                    </div>
                    <div class="row">
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="ws_formato_produto">O pedido identifica o produto por</label>
                            <select id="ws_formato_produto" class="form-control campo-ws">
                                <option value="SKU">SKU da loja (Identificação 1 do produto)</option>
                                <option value="ID_MAIS_CARACTERISTICA">Código da loja e da variação</option>
                            </select>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="ws_descricao_produto">Texto do produto</label>
                            <select id="ws_descricao_produto" class="form-control campo-ws">
                                <option value="DESCRICAO_ECOMMERCE">Descrição para e-commerce</option>
                                <option value="DESCRICAO_HTML">Descrição em HTML</option>
                            </select>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="ws_fator_peso">Peso: multiplicar por</label>
                            <input type="number" class="form-control campo-ws" id="ws_fator_peso" min="0.0001" step="any">
                            <p class="ajuda mb-0">Se a loja usa gramas e o Maestria ERP, quilos, use 1000.</p>
                        </div>
                    </div>
                    <div class="row">
                        <?php foreach (['tamanho' => 'Característica das variações', 'largura' => 'Largura', 'altura' => 'Altura', 'comprimento' => 'Comprimento'] as $medida => $rotulo): ?>
                        <div class="col-lg-3 col-6 form-group">
                            <label for="ws_caracteristica_<?= $medida ?>"><?= $rotulo ?></label>
                            <select id="ws_caracteristica_<?= $medida ?>" class="form-control campo-ws" aria-describedby="ws_ajuda_medidas"><option value="">Não envia</option></select>
                        </div>
                        <?php endforeach ?>
                    </div>
                    <p class="ajuda mb-0" id="ws_ajuda_medidas">Escolha a característica do Maestria ERP que guarda cada medida. O produto precisa de uma categoria principal da loja, escolhida em Produtos, Grades ou Serviços padronizados &gt; Mais ações &gt; Wapstore; sem ela, o cadastro não vai e a fila diz o motivo.</p>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Estoque, preço e nota enviados à loja</h3></div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-3 col-12 form-group">
                            <label class="d-block" for="ws_integrar_estoque">Enviar o estoque</label>
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-ws" id="ws_integrar_estoque">
                                <label class="custom-control-label" for="ws_integrar_estoque">Ligado</label>
                            </div>
                        </div>
                        <div class="col-lg-3 col-6 form-group">
                            <label for="ws_calculo_estoque">Cálculo do estoque</label>
                            <select id="ws_calculo_estoque" class="form-control campo-ws">
                                <option value="ESTOQUE_ATUAL">Saldo atual dos setores</option>
                                <option value="ESTOQUE_REAL">Estoque real (fórmula do sistema)</option>
                                <option value="ESTOQUE_CUSTOMIZADO">Fórmula própria</option>
                            </select>
                        </div>
                        <div class="col-lg-6 col-6 form-group d-none" id="ws_bloco_formula">
                            <label for="ws_formula_estoque" class="obrigatorio">Fórmula própria</label>
                            <input type="text" class="form-control campo-ws" id="ws_formula_estoque" maxlength="200" placeholder="funEstoqueAtual - funProdVenda">
                            <p class="ajuda mb-0">As mesmas funções da fórmula de estoque real dos parâmetros do sistema.</p>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-lg-6 col-12 form-group">
                            <label for="ws_codigo_estoque">Código usado no estoque e no preço</label>
                            <select id="ws_codigo_estoque" class="form-control campo-ws">
                                <option value="IDENTIFICACAO_1">Identificação 1 do produto</option>
                                <option value="CODIGO">Código do Maestria ERP</option>
                                <option value="IDENTIFICACAO_2">Identificação 2 do produto</option>
                                <option value="WAPSTORE_ID">Código do produto na Wapstore</option>
                            </select>
                            <p class="ajuda mb-0">Precisa ser o mesmo código com que o produto foi cadastrado na loja; se não for, a loja não encontra o produto.</p>
                        </div>
                        <div class="col-12"><div class="alert small py-2 d-none" id="ws_codigos" role="status" aria-live="polite"></div></div>
                    </div>
                    <label class="d-block mb-1">Setores de estoque somados</label>
                    <div id="ws_setores_estoque" class="d-flex flex-wrap" style="gap:.25rem 1.25rem"><span class="text-muted small">Carregando...</span></div>
                    <p class="ajuda mb-3 mt-1">Sem setor marcado nada é enviado (para não zerar a loja). Saldo negativo vai como zero. A reserva de cada produto é descontada; no kit vale o item que tem menos estoque.</p>
                    <div class="row">
                        <?php foreach (['integrar_preco' => 'Enviar o preço dos produtos', 'integrar_preco_grade' => 'Enviar o preço das grades', 'integrar_preco_kit' => 'Enviar o preço dos kits'] as $chave => $rotulo): ?>
                        <div class="col-lg-4 col-md-6 col-12 form-group mb-2">
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-ws" id="ws_<?= $chave ?>">
                                <label class="custom-control-label" for="ws_<?= $chave ?>"><?= $rotulo ?></label>
                            </div>
                        </div>
                        <?php endforeach ?>
                    </div>
                    <div class="row">
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="ws_tabela_produto">Tabela de preços</label>
                            <select id="ws_tabela_produto" class="form-control campo-ws"><option value="">Nenhuma</option></select>
                        </div>
                        <div class="col-lg-4 col-md-6 col-12 form-group">
                            <label for="ws_tabela_especial">Tabela do preço especial</label>
                            <select id="ws_tabela_especial" class="form-control campo-ws"><option value="">Nenhuma</option></select>
                            <p class="ajuda mb-0">Vai como o preço promocional ("por") da loja.</p>
                        </div>
                        <div class="col-lg-4 col-12 form-group">
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-ws" id="ws_conferencia_noturna">
                                <label class="custom-control-label" for="ws_conferencia_noturna">Conferência noturna</label>
                            </div>
                            <p class="ajuda mb-0">De madrugada, reenvia o estoque e o preço de tudo o que está marcado para a loja.</p>
                        </div>
                    </div>
                    <div class="row">
                        <?php foreach ([
                            'integrar_nota' => ['Enviar a nota fiscal e o rastreio', 'A nota autorizada e o código de rastreio dos pedidos da loja.'],
                            'enviado_ao_faturar' => ['Marcar como enviado ao faturar', 'Desligado, o pedido só é marcado como enviado com o código de rastreio.'],
                            'integrar_reversa' => ['Enviar a postagem reversa', 'O código de postagem da devolução vai para o pedido na loja.'],
                        ] as $chave => [$rotulo, $ajuda]): ?>
                        <div class="col-lg-4 col-md-6 col-12 form-group mb-0">
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-ws" id="ws_<?= $chave ?>">
                                <label class="custom-control-label" for="ws_<?= $chave ?>"><?= $rotulo ?></label>
                            </div>
                            <p class="ajuda mb-0"><?= $ajuda ?></p>
                        </div>
                        <?php endforeach ?>
                    </div>
                </div>
            </div>

            <div class="card" id="card_fila">
                <div class="card-header d-flex flex-wrap align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Fila de envio à loja</h3>
                    <div class="ml-auto d-flex flex-wrap" style="gap:.5rem">
                        <button type="button" class="btn btn-sm btn-outline-secondary" id="btn_fila_conferir" <?= $bloqueio_dados ?>><i class="fas fa-boxes mr-1"></i> Enviar estoque e preço de todos</button>
                        <button type="button" class="btn btn-sm btn-outline-primary" id="btn_fila_enviar" <?= $bloqueio_dados ?>><i class="fas fa-paper-plane mr-1"></i> Enviar agora</button>
                    </div>
                </div>
                <div class="card-body">
                    <div class="d-flex flex-wrap align-items-center mb-2" style="gap:.75rem">
                        <select id="ws_fila_situacao" class="form-control form-control-sm" style="max-width:260px" aria-label="Situação">
                            <option value="">Todas</option>
                            <option value="com_erro,esgotada">Com erro</option>
                            <option value="esgotada">Aguardando você</option>
                            <option value="aguardando">Aguardando envio</option>
                            <option value="nao_enviado">Não enviadas pela integração</option>
                        </select>
                        <small class="text-muted" id="ws_fila_resumo"></small>
                        <div class="ml-auto d-flex flex-wrap" style="gap:.5rem">
                            <button type="button" class="btn btn-sm btn-outline-primary" id="btn_fila_reenviar" disabled <?= $bloqueio_dados ?>><i class="fas fa-redo mr-1"></i> Reenviar</button>
                            <button type="button" class="btn btn-sm btn-outline-danger" id="btn_fila_excluir" disabled <?= $bloqueio_excluir ?>><i class="fas fa-trash mr-1"></i> Excluir</button>
                        </div>
                    </div>
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao mb-0">
                            <thead><tr><th style="width:32px"><input type="checkbox" id="ws_fila_todos" aria-label="Marcar todos"></th><th>O que</th><th class="d-none d-md-table-cell">Situação</th><th class="d-none d-md-table-cell">Último resultado</th><th class="d-none d-md-table-cell text-right">Desde</th></tr></thead>
                            <tbody id="ws_fila"><tr><td colspan="5" class="text-muted">Carregando...</td></tr></tbody>
                        </table>
                    </div>
                    <button type="button" class="btn btn-sm btn-light border mt-2 d-none" id="btn_fila_mais">Carregar mais</button>
                    <p class="ajuda mb-0 mt-2">Os produtos, o estoque, o preço, a nota e o rastreio vão à loja pela fila, a cada minuto. Com erro, o Maestria ERP tenta de novo sozinho depois de 5, 15, 60 e 240 minutos; depois de 5 tentativas a pendência espera você reenviar ou excluir. Os produtos enviados são os marcados para a loja no cadastro (Produtos, Grades ou Serviços padronizados &gt; Mais ações &gt; Wapstore).</p>
                </div>
            </div>

            <div class="secoes-recolhiveis mt-3">
                <div class="card" id="card_log">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_log" role="button" aria-expanded="false" aria-controls="secao_log">
                            <span>Log das chamadas à loja <small class="d-none d-md-inline">· leituras de pedidos, envios da fila e testes de conexão</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_log" class="collapse"><div class="card-body">
                        <div class="d-flex flex-wrap align-items-center mb-2" style="gap:.75rem">
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input" id="ws_log_erros">
                                <label class="custom-control-label" for="ws_log_erros">Só com erro</label>
                            </div>
                            <small class="text-muted" id="ws_log_total"></small>
                        </div>
                        <div class="table-responsive">
                            <table class="table table-sm grid-padrao mb-0">
                                <thead><tr><th>Data</th><th>Chamada</th><th>Resultado</th><th class="text-right">Tempo</th></tr></thead>
                                <tbody id="ws_log"></tbody>
                            </table>
                        </div>
                        <button type="button" class="btn btn-sm btn-light border mt-2 d-none" id="btn_log_mais">Carregar mais</button>
                        <p class="ajuda mb-0 mt-2">Guardado por 30 dias. Não guarda o acesso nem dados pessoais.</p>
                    </div></div>
                </div>
                <?= $this->include('includes/historico_alteracoes') ?>
            </div>

            <div class="barra-acoes">
                <a href="<?= base_url('param/integracoes/loja') ?>" class="btn btn-outline-secondary" id="btn_voltar"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                <button type="button" class="btn btn-outline-primary" id="btn_ws_testar" <?= $bloqueio_testar ?>><i class="fas fa-plug mr-1"></i> Testar conexão</button>
                <button type="button" class="btn btn-primary" id="btn_ws_salvar" <?= $bloqueio_alterar ?>><i class="fas fa-save mr-1"></i> Salvar</button>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
