<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * Integrações > Demander: acesso ao portal (endereço e token), trava (Maestria ERP × SAX desktop), regras dos pedidos e orçamentos
 * importados, tipos de pedido × status, observações, faturamento por empresa e log das chamadas.
 * Permissões: 1014 (.01 consultar, .03 alterar, .06 testar) ou 315; 433.94 para sincronizar os pedidos. A API confere de novo.
 */
$obs = ['OBSERVACAO_1' => 'Observação 1', 'OBSERVACAO_2' => 'Observação 2', 'COMPLEMENTO' => 'Complemento', 'NAO_IMPORTAR' => 'Não importar'];
?>
<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Demander</h1>
                <p>Portal B2B de força de vendas: os pedidos e orçamentos feitos pelos representantes na Demander entram no Maestria ERP, com o cliente, os itens, os descontos e as parcelas.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-integracao-demander', 'a integração com a Demander') ?>
                <a href="<?= base_url('param/integracoes/demander/pedidos') ?>" class="btn btn-outline-secondary" id="btn_pedidos"><i class="fas fa-receipt mr-1"></i> Pedidos importados</a>
                <button type="button" class="btn btn-outline-primary" id="btn_sincronizar" <?= $bloqueio_sincronizar ?>><i class="fas fa-sync-alt mr-1"></i> Sincronizar pedidos</button>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <input type="hidden" id="empresa_inicial" value="<?= esc((string) ($empresa ?? '')) ?>">

        <div id="dm_sem_empresa" class="card d-none">
            <div class="card-body text-center py-5">
                <i class="fas fa-handshake fa-2x mb-3 text-muted" style="opacity:.5"></i>
                <h5 class="font-weight-bold" id="sem_empresa_titulo">A Demander não está ativada</h5>
                <p class="text-muted mb-3" id="sem_empresa_texto">Ative a Demander na Loja de integrações para configurá-la aqui.</p>
                <a href="<?= base_url('param/integracoes/loja') ?>" class="btn btn-primary" id="sem_empresa_loja"><i class="fas fa-store mr-1"></i> Abrir a loja de integrações</a>
            </div>
        </div>

        <form id="form_demander" class="d-none" novalidate onsubmit="return false">
            <div class="alert alert-warning d-none" id="dm_ambiente" role="status"></div>

            <div class="card">
                <div class="card-header d-flex flex-wrap justify-content-between align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Empresa e situação</h3>
                    <span id="dm_estado" class="ml-auto"></span>
                </div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-4 col-12 form-group">
                            <label for="dm_empresa">Empresa</label>
                            <select id="dm_empresa" class="form-control"></select>
                            <p class="ajuda mb-0">Cada empresa tem o seu acesso à Demander.</p>
                        </div>
                        <div class="col-lg-8 col-12 form-group">
                            <label class="d-block" for="dm_ativo">Integração ligada</label>
                            <div class="d-flex align-items-start" style="gap:.75rem">
                                <div class="custom-control custom-switch mt-1">
                                    <input type="checkbox" class="custom-control-input campo-dm" id="dm_ativo">
                                    <label class="custom-control-label" for="dm_ativo"><span class="sr-only">Integração ligada</span></label>
                                </div>
                                <p class="ajuda mb-0">Ligada, o Maestria ERP lê os pedidos da Demander, pelo Maestria ERP ou pelo SAX desktop, conforme "Quem processa". Desligada, nada é lido.</p>
                            </div>
                        </div>
                    </div>
                    <div class="row text-center" id="dm_contagens">
                        <div class="col-md-3 col-6 mb-2"><a class="d-block border rounded p-2" href="<?= base_url('param/integracoes/demander/pedidos?situacao=COM_ERRO') ?>" id="dm_link_erros"><div class="h4 mb-0" data-cont="pedidos_com_erro">–</div><small class="text-muted">pedidos com erro</small></a></div>
                        <div class="col-md-3 col-6 mb-2"><a class="d-block border rounded p-2" href="<?= base_url('param/integracoes/demander/pedidos?pendencia=1') ?>" id="dm_link_pendencia"><div class="h4 mb-0" data-cont="pedidos_com_pendencia">–</div><small class="text-muted">com pendência</small></a></div>
                        <div class="col-md-3 col-6 mb-2"><a class="d-block border rounded p-2" href="#secao_log" data-toggle="collapse"><div class="h4 mb-0" data-cont="chamadas_com_erro_24h">–</div><small class="text-muted">chamadas com erro (24 h)</small></a></div>
                        <div class="col-md-3 col-6 mb-2"><div class="border rounded p-2"><div class="h6 mb-1 mt-1" id="dm_ultima_leitura">–</div><small class="text-muted">última leitura de pedidos</small></div></div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Acesso à Demander</h3></div>
                <div class="card-body">
                    <label class="d-block mb-1">Quem processa</label>
                    <div class="d-flex flex-wrap mb-2" style="gap:1.5rem">
                        <div class="custom-control custom-radio">
                            <input type="radio" id="dm_proc_desktop" name="dm_processado" value="DESKTOP" class="custom-control-input campo-dm">
                            <label class="custom-control-label" for="dm_proc_desktop">SAX desktop (como hoje)</label>
                        </div>
                        <div class="custom-control custom-radio">
                            <input type="radio" id="dm_proc_web" name="dm_processado" value="WEB" class="custom-control-input campo-dm">
                            <label class="custom-control-label" for="dm_proc_web">Maestria ERP</label>
                        </div>
                    </div>
                    <div class="alert alert-info small py-2 mb-3" id="dm_aviso_trava" role="status"></div>
                    <div class="row">
                        <div class="col-lg-6 col-12 form-group">
                            <label for="dm_url" class="obrigatorio">Endereço (URL)</label>
                            <input type="url" class="form-control campo-dm" id="dm_url" maxlength="300">
                            <p class="ajuda mb-0">Endereço da exportação de dados informado pela Demander. Em branco, vale o endereço padrão.</p>
                        </div>
                        <div class="col-lg-6 col-12 form-group">
                            <label for="dm_token" class="obrigatorio">Token</label>
                            <input type="password" class="form-control campo-dm" id="dm_token" maxlength="500" autocomplete="new-password">
                            <p class="ajuda mb-0">Fornecido pela Demander. Fica guardado cifrado e nunca é mostrado: em branco, mantém o atual.</p>
                        </div>
                        <div class="col-lg-6 col-12 form-group" id="dm_bloco_automatica">
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input campo-dm" id="dm_automatica_desktop">
                                <label class="custom-control-label" for="dm_automatica_desktop">Integração automática no SAX desktop</label>
                            </div>
                            <p class="ajuda mb-0">O serviço do SAX desktop lê os pedidos sozinho. Com "Maestria ERP" ela é desligada.</p>
                        </div>
                        <div class="col-lg-6 col-12 form-group">
                            <label for="dm_ler_desde">Ler pedidos alterados a partir de</label>
                            <input type="datetime-local" class="form-control campo-dm" id="dm_ler_desde">
                            <p class="ajuda mb-0">Avança sozinho a cada leitura. Volte a data para ler de novo pedidos antigos (os já importados não duplicam).</p>
                        </div>
                    </div>
                    <div class="alert small py-2 mb-0 d-none" id="dm_resultado_teste" role="status" aria-live="polite"></div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Pedidos e orçamentos</h3></div>
                <div class="card-body">
                    <div class="row">
                        <?php foreach ([
                            ['importar_orcamentos', 'Importar orçamentos', 'Pedidos da Demander com o status de orçamento entram como orçamento em aberto.'],
                            ['importar_pedidos', 'Importar pedidos', 'Pedidos com o status de pedido entram como pedido aprovado.'],
                            ['orcamento_para_pedido', 'Atualizar orçamentos para pedidos', 'Orçamento já importado vira pedido quando muda para o status de pedido na Demander.'],
                            ['pedido_para_cancelado', 'Cancelar no Maestria ERP o cancelado na Demander', 'Só se o pedido ainda não foi faturado no Maestria ERP.'],
                            ['separar_automaticamente', 'Separar automaticamente', 'A quantidade separada dos itens já entra preenchida.'],
                            ['transportadora_do_cliente', 'Usar a transportadora do cliente', 'Com a transportadora no cadastro do cliente, ela vale no lugar da enviada pela Demander.'],
                        ] as [$id, $rotulo, $ajuda]): ?>
                            <div class="col-lg-4 col-md-6 col-12 form-group">
                                <div class="custom-control custom-switch">
                                    <input type="checkbox" class="custom-control-input campo-dm" id="dm_<?= $id ?>">
                                    <label class="custom-control-label" for="dm_<?= $id ?>"><?= $rotulo ?></label>
                                </div>
                                <p class="ajuda mb-0"><?= $ajuda ?></p>
                            </div>
                        <?php endforeach; ?>
                    </div>
                    <div class="row">
                        <div class="col-lg-3 col-6 form-group">
                            <label for="dm_status_orcamento_demander">Status de orçamento na Demander</label>
                            <input type="number" min="0" step="1" class="form-control campo-dm" id="dm_status_orcamento_demander">
                            <p class="ajuda mb-0">Código do status que a Demander usa para orçamento.</p>
                        </div>
                        <div class="col-lg-3 col-6 form-group">
                            <label for="dm_status_pedido_demander">Status de pedido na Demander</label>
                            <input type="number" min="0" step="1" class="form-control campo-dm" id="dm_status_pedido_demander">
                            <p class="ajuda mb-0">Código do status que a Demander usa para pedido.</p>
                        </div>
                        <div class="col-lg-3 col-6 form-group">
                            <label for="dm_setor_estoque_id" class="obrigatorio">Setor de estoque</label>
                            <select id="dm_setor_estoque_id" class="form-control campo-dm"><option value="">Escolha</option></select>
                        </div>
                        <div class="col-lg-3 col-6 form-group">
                            <label for="dm_status_pedido_id">Status padrão no Maestria ERP</label>
                            <select id="dm_status_pedido_id" class="form-control campo-dm"><option value="">Nenhum</option></select>
                            <p class="ajuda mb-0">Quando o tipo de pedido não está na lista abaixo.</p>
                        </div>
                        <div class="col-lg-4 col-6 form-group">
                            <label for="dm_centro_custo_id">Centro de custo</label>
                            <select id="dm_centro_custo_id" class="form-control campo-dm"><option value="">Nenhum</option></select>
                        </div>
                        <div class="col-lg-4 col-6 form-group">
                            <label for="dm_tabela_preco_padrao_id">Tabela de preços</label>
                            <select id="dm_tabela_preco_padrao_id" class="form-control campo-dm"><option value="">Nenhuma</option></select>
                            <p class="ajuda mb-0">O preço é sempre o praticado na Demander.</p>
                        </div>
                        <div class="col-lg-4 col-12 form-group">
                            <label for="dm_tipo_pedido_padrao_id">Tipo de pedido padrão</label>
                            <select id="dm_tipo_pedido_padrao_id" class="form-control campo-dm"><option value="">Nenhum</option></select>
                        </div>
                    </div>

                    <div class="d-flex flex-wrap align-items-center mt-2 mb-1" style="gap:.5rem">
                        <h4 class="h6 font-weight-bold mb-0">Tipos de pedido × status</h4>
                        <button type="button" class="btn btn-sm btn-outline-primary ml-auto" id="btn_tipo_novo" <?= $bloqueio_alterar ?>><i class="fas fa-plus mr-1"></i> Adicionar tipo</button>
                    </div>
                    <p class="ajuda">O pedido da Demander com o tipo da linha entra no Maestria ERP com o status da linha.</p>
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao mb-0">
                            <thead><tr><th style="width:45%">Tipo de pedido</th><th>Status no Maestria ERP</th><th style="width:50px"></th></tr></thead>
                            <tbody id="dm_tipos"></tbody>
                        </table>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Observações</h3></div>
                <div class="card-body">
                    <p class="ajuda">Onde cada observação do pedido da Demander é gravada no pedido do Maestria ERP.</p>
                    <div class="row">
                        <?php foreach ([['observacao_interna', 'Observação interna'], ['observacao_cliente', 'Observação do cliente'], ['observacao_integracao', 'Observação da integração']] as [$id, $rotulo]): ?>
                            <div class="col-lg-4 col-12 form-group">
                                <label for="dm_<?= $id ?>"><?= $rotulo ?></label>
                                <select id="dm_<?= $id ?>" class="form-control campo-dm">
                                    <?php foreach ($obs as $valor => $texto): ?><option value="<?= $valor ?>"><?= $texto ?></option><?php endforeach; ?>
                                </select>
                            </div>
                        <?php endforeach; ?>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Faturamento por empresa</h3>
                    <button type="button" class="btn btn-sm btn-outline-primary ml-auto" id="btn_faturamento_novo" <?= $bloqueio_alterar ?>><i class="fas fa-plus mr-1"></i> Adicionar empresa</button>
                </div>
                <div class="card-body">
                    <p class="ajuda">Com "Maestria ERP" em "Quem processa", o pedido que entra (ou é aprovado) como pedido aprovado é faturado na hora pela linha da empresa dele: transação, série e plano financeiro abaixo, com a conferência de crédito do faturamento (cliente bloqueado não é faturado). "Faturar e transmitir" também transmite a NF-e/NFC-e. Empresa sem linha não é faturada. Com o SAX desktop processando, é ele que fatura.</p>
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao mb-0">
                            <thead><tr><th>Empresa</th><th>Ação</th><th>Transação</th><th>Série</th><th>Plano financeiro</th><th style="width:50px"></th></tr></thead>
                            <tbody id="dm_faturamentos"></tbody>
                        </table>
                    </div>
                    <div class="custom-control custom-switch mt-3">
                        <input type="checkbox" class="custom-control-input campo-dm" id="dm_aviso_faturamento">
                        <label class="custom-control-label" for="dm_aviso_faturamento">Avisar o faturamento de pedidos fulfillment</label>
                    </div>
                    <p class="ajuda mb-0">Ligado, a falha do faturamento automático ou da transmissão aparece no sino de quem tem a permissão "Sincronizar Pedidos Demander" (433.94).</p>
                </div>
            </div>

            <div class="card" id="card_pronta_entrega">
                <div class="card-header d-flex flex-wrap align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Pronta entrega</h3>
                    <a class="btn btn-sm btn-outline-secondary ml-auto" id="dm_link_pronta_entrega" href="<?= base_url('param/integracoes/demander/pedidos?origem=PRONTA_ENTREGA') ?>"><i class="fas fa-receipt mr-1"></i> <span id="dm_pe_qtd">–</span> pedido(s) recebido(s)</a>
                </div>
                <div class="card-body">
                    <p class="ajuda">Na pronta entrega é a Demander que envia o pedido ao Maestria ERP, que importa, fatura pela linha da empresa acima e devolve a nota na hora. Vale com o SAX desktop ou o Maestria ERP em "Quem processa". Passe à Demander o endereço abaixo e o usuário e a senha de um parâmetro ativo de Parâmetros &gt; Parâmetros da API que libere só esta empresa.</p>
                    <div class="form-group">
                        <label for="dm_pe_url">Endereço para a Demander</label>
                        <div class="input-group">
                            <input type="text" class="form-control" id="dm_pe_url" readonly>
                            <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btn_pe_copiar" title="Copiar o endereço"><i class="fas fa-copy mr-1"></i> Copiar</button></div>
                        </div>
                        <small class="ajuda d-block">Quem já usa a pronta entrega pelo SAX desktop só troca o servidor: o caminho antigo (/sax/demander/ws-pronta-entrega) também é aceito.</small>
                    </div>
                    <div class="row">
                        <div class="col-lg-8 col-12 mb-2">
                            <div class="small text-muted mb-1">Parâmetros da API que podem enviar pedidos para esta empresa</div>
                            <ul class="list-unstyled mb-0" id="dm_pe_parametros"></ul>
                        </div>
                        <div class="col-lg-4 col-12 mb-2">
                            <div class="border rounded p-2 text-center"><div class="h6 mb-1 mt-1" id="dm_pe_ultimo">–</div><small class="text-muted">último recebimento</small></div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="secoes-recolhiveis mt-3">
                <div class="card" id="card_log">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_log" role="button" aria-expanded="false" aria-controls="secao_log">
                            <span>Log das chamadas à Demander <small class="d-none d-md-inline">· leituras de pedidos, testes de conexão e pronta entrega</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_log" class="collapse"><div class="card-body">
                        <div class="d-flex flex-wrap align-items-center mb-2" style="gap:.75rem">
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input" id="dm_log_erros">
                                <label class="custom-control-label" for="dm_log_erros">Só com erro</label>
                            </div>
                            <small class="text-muted" id="dm_log_total"></small>
                        </div>
                        <div class="table-responsive">
                            <table class="table table-sm grid-padrao mb-0">
                                <thead><tr><th>Data</th><th>Chamada</th><th>Resultado</th><th class="text-right">Tempo</th></tr></thead>
                                <tbody id="dm_log"></tbody>
                            </table>
                        </div>
                        <button type="button" class="btn btn-sm btn-light border mt-2 d-none" id="btn_log_mais">Carregar mais</button>
                        <p class="ajuda mb-0 mt-2">Guardado por 30 dias. Não guarda o token nem dados pessoais.</p>
                    </div></div>
                </div>
                <?= $this->include('includes/historico_alteracoes') ?>
            </div>

            <div class="barra-acoes">
                <a href="<?= base_url('param/integracoes/loja') ?>" class="btn btn-outline-secondary" id="btn_voltar"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                <button type="button" class="btn btn-outline-primary" id="btn_dm_testar" <?= $bloqueio_testar ?>><i class="fas fa-plug mr-1"></i> Testar conexão</button>
                <button type="button" class="btn btn-primary" id="btn_dm_salvar" <?= $bloqueio_alterar ?>><i class="fas fa-save mr-1"></i> Salvar</button>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
