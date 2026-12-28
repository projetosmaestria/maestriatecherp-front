<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    /* Barra de ações sobre os títulos marcados (exclusiva desta tela) */
    .cobranca-acoes { display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; }
    .cobranca-acoes .btn { white-space: nowrap; }
    .totais-grade { font-size: 0.7812rem; color: var(--tn-texto-2, #5b6b7c); }
    .totais-grade strong { color: var(--tn-escuro, #1e1d3f); font-variant-numeric: tabular-nums; }
    .selos-cobranca { max-width: 230px; white-space: normal; line-height: 1.6; }
    .selos-cobranca .badge { font-weight: 500; margin: 0 .2rem .2rem 0; white-space: normal; text-align: left; }
    .previa-carta { max-height: 55vh; overflow: auto; border: 1px solid var(--tn-borda, #e3e8ee); border-radius: 8px; padding: 10px; background: #fff; text-align: left; }
    .previa-carta iframe { width: 100%; min-height: 50vh; border: 0; }
    @media (max-width: 575.98px) { .cobranca-acoes .btn { flex: 1 1 45%; } }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Cobranças</h1>
                <p>Carta de cobrança, 2ª via do boleto, duplicata e recibo dos títulos a receber</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-cobrancas', 'a tela de cobranças') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Os marcados ou, sem marcação, os filtrados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="content tela"
     <?= bloqueio_permissao('113.02', 'data-aviso-alterar-tipo') ?>
     <?= bloqueio_permissao('102.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('151.01', 'data-aviso-etiquetas') ?>
     <?php // Boleto no banco (cobrança registrada pelo Maestria ERP): itens do "Mais ações" do título
     foreach (['registrar-banco' => '113.03', 'historico-banco' => '113.01', 'segunda-via-banco' => '113.01', 'prorrogar-banco' => '113.04', 'baixar-banco' => '102.34'] as $acao => $codigo) echo bloqueio_permissao($codigo, 'data-aviso-' . $acao) . ' '; ?>
     <?php // Mais ações do título (as mesmas de Contas a receber): sem a permissão o item aparece e o clique mostra o aviso
     foreach (['baixa' => '120.08', 'agrupamento' => '102.07', 'cobranca' => '102.06', 'faturamento' => '102.19', 'duplicar' => '102.02',
         'baixar' => '102.08', 'estornar-baixa' => '102.09', 'historico-cliente' => '001.01', 'promessas' => '001.30', 'tarefa' => '102.28', 'agrupar' => '135.01', 'cancelar-agrupamento' => '102.12', 'cancelar-desconto' => '102.10', 'estornar-cancelamento-desconto' => '102.10', 'simular-indice' => '102.29', 'ver-indice' => '102.30', 'atualizacao-monetaria' => '102.32', 'contabilidade' => '102.08', 'gerar-faturamento' => '019.16'] as $acao => $codigo) echo bloqueio_permissao($codigo, 'data-aviso-' . $acao) . ' '; ?>
     <?= bloqueio_permissao('1027.07', 'data-aviso-link-pagamento') ?> <?= bloqueio_permissao('1027.06', 'data-aviso-cartao-link') ?>
     data-aviso-email-boleto="<?= has_permission('033.20') ? '' : esc(aviso_permissao('033.20'), 'attr') ?>"
     data-recibo-baixado="<?= has_permission('142.02') ? '' : esc(aviso_permissao('142.02'), 'attr') ?>"
     data-recibo-aberto="<?= has_permission('102.15') ? '' : esc(aviso_permissao('102.15'), 'attr') ?>">
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-cobranca" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-destaque">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control">
                            <option value="pendentes" selected>Pendentes</option>
                            <option value="recebidos">Recebidos</option>
                            <option value="caucao">Em caução</option>
                            <option value="cartorio">Em cartório</option>
                            <option value="perdidos">Perdidos</option>
                            <option value="pendentes,caucao,cartorio">Pendentes, caução e cartório</option>
                            <option value="todos">Todas</option>
                        </select>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Cliente, CNPJ/CPF, documento, bloqueto ou valor (ex.: 1.250,00)">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control"><option value="">Todas</option></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo_recebimento">Tipo de recebimento</label>
                        <select id="filtro_tipo_recebimento" class="form-control"><option value="">Todos</option></select>
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="filtro_tipo_data">Período por</label>
                        <select id="filtro_tipo_data" class="form-control">
                            <option value="vencimento" selected>Vencimento</option>
                            <option value="lancamento">Lançamento</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicial">De</label>
                        <input type="date" id="filtro_data_inicial" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_final">Até</label>
                        <input type="date" id="filtro_data_final" class="form-control">
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="filtro_boleto_impresso">Boleto impresso</label>
                        <select id="filtro_boleto_impresso" class="form-control" data-segmentos>
                            <option value="" selected>Todos</option><option value="S">Sim</option><option value="N">Não</option>
                        </select>
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="filtro_em_remessa" title="Em arquivo de remessa ou registrado na API do banco">Em remessa</label>
                        <select id="filtro_em_remessa" class="form-control" data-segmentos>
                            <option value="" selected>Todos</option><option value="S">Sim</option><option value="N">Não</option>
                        </select>
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="filtro_email" title="Boleto enviado por e-mail">Boleto por e-mail</label>
                        <select id="filtro_email" class="form-control" data-segmentos>
                            <option value="" selected>Todos</option><option value="S" data-rotulo="Enviado">Enviado</option><option value="N" data-rotulo="Não">Não enviado</option>
                        </select>
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="filtro_duplicata_impressa">Duplicata impressa</label>
                        <select id="filtro_duplicata_impressa" class="form-control" data-segmentos>
                            <option value="" selected>Todos</option><option value="S">Sim</option><option value="N">Não</option>
                        </select>
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="filtro_carta_hoje" title="Carta de cobrança ou boleto enviados hoje pela tela">Cobrada hoje</label>
                        <select id="filtro_carta_hoje" class="form-control" data-segmentos>
                            <option value="" selected>Todos</option><option value="S">Sim</option><option value="N">Não</option>
                        </select>
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="filtro_automatica_hoje" title="Enviada hoje pela cobrança automática">Automática hoje</label>
                        <select id="filtro_automatica_hoje" class="form-control" data-segmentos>
                            <option value="" selected>Todos</option><option value="S">Sim</option><option value="N">Não</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_sem_vencidos">Clientes com títulos vencidos</label>
                        <select id="filtro_sem_vencidos" class="form-control" title="Desconsiderar: tira da lista os clientes que têm algum título vencido (antes da data inicial do período por vencimento, ou antes de hoje)">
                            <option value="" selected>Incluir</option>
                            <option value="S">Desconsiderar</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Cliente, vendedor, centro de custo, cidade/UF, número da NF, desconto de duplicatas, ordem de faturamento e qualquer campo do título">
                                <i class="fas fa-sliders-h mr-1"></i> Filtro avançado <span class="badge badge-primary fa-qtd d-none"></span>
                            </button>
                            <button type="button" class="btn btn-outline-primary dropdown-toggle dropdown-toggle-split" data-toggle="dropdown" aria-expanded="false" title="Filtros salvos e prontos">
                                <span class="sr-only">Filtros salvos</span>
                            </button>
                            <div class="dropdown-menu dropdown-menu-right" id="menu_filtros_salvos"></div>
                        </div>
                        <button type="button" id="btnColunasGrid" class="btn btn-outline-secondary" title="Escolher as colunas da grade (vale só para você)">
                            <i class="fas fa-columns mr-1"></i> Colunas
                        </button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar todos os filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
                <div class="alert alert-warning mt-2 mb-0 d-none" id="aviso_listagem" role="status"></div>
            </div>
        </div>
        <div class="card tn-card-grid">
            <div class="card-body">
                <div class="d-flex flex-wrap justify-content-between align-items-center mb-2" style="gap:.5rem">
                    <div class="cobranca-acoes" role="toolbar" aria-label="Ações nos títulos marcados">
                        <button type="button" class="btn btn-primary btn-sm acao-selecao" data-acao="carta" disabled title="Carta de cobrança por e-mail ou WhatsApp, com o modelo da empresa">
                            <i class="fas fa-envelope-open-text mr-1"></i> <span>Carta de cobrança</span>
                        </button>
                        <button type="button" class="btn btn-outline-primary btn-sm acao-selecao" data-acao="enviar-boleto" disabled title="2ª via do boleto em PDF por e-mail ou WhatsApp">
                            <i class="fas fa-paper-plane mr-1"></i> <span>Enviar boleto</span>
                        </button>
                        <button type="button" class="btn btn-outline-secondary btn-sm acao-selecao" data-acao="boleto" disabled title="2ª via do boleto em PDF (boleto já gerado pelo SAX desktop)">
                            <i class="fas fa-barcode mr-1"></i> <span>2ª via do boleto</span>
                        </button>
                        <button type="button" class="btn btn-outline-secondary btn-sm acao-selecao" data-acao="duplicata" disabled title="Duplicata de venda mercantil (uma por título ou agrupada)">
                            <i class="fas fa-file-invoice mr-1"></i> <span>Duplicata</span>
                        </button>
                        <button type="button" class="btn btn-outline-secondary btn-sm acao-selecao" data-acao="recibo" disabled title="Recibo de cada título marcado">
                            <i class="fas fa-receipt mr-1"></i> <span>Recibo</span>
                        </button>
                        <button type="button" class="btn btn-outline-secondary btn-sm acao-selecao" data-acao="alterar-tipo" disabled title="Trocar o tipo de recebimento dos títulos marcados">
                            <i class="fas fa-exchange-alt mr-1"></i> <span>Alterar tipo de recebimento</span>
                        </button>
                        <button type="button" id="btn_registrar_banco" class="btn btn-outline-primary btn-sm acao-selecao d-none" data-acao="registrar-banco" disabled <?= bloqueio_permissao('113.03') ?>
                            title="Registra no banco os boletos dos títulos marcados (tipos de recebimento com a cobrança pelo Maestria ERP ligada)">
                            <i class="fas fa-university mr-1"></i> <span>Registrar no banco</span>
                        </button>
                    </div>
                    <div class="totais-grade" id="totais_grade" aria-live="polite"></div>
                </div>
                <p class="ajuda small mb-2" id="ajuda_desktop"><i class="fas fa-info-circle mr-1"></i>Gerar o boleto pela primeira vez, o arquivo de remessa, o registro na API do banco e o processamento do retorno continuam no SAX desktop.</p>
                <p class="ajuda small mb-2 d-none" id="ajuda_cobranca_registrada"><i class="fas fa-info-circle mr-1"></i>Nos tipos de recebimento com a cobrança registrada pelo Maestria ERP ligada, os boletos são registrados, alterados e baixados no banco pelo Maestria ERP (coluna "Boleto no banco" e "Registrar no banco"): direto na API do banco ou, nos tipos com arquivo de remessa, na próxima remessa gerada em <a href="<?= base_url('financial/collection_remittance') ?>">Remessas de cobrança</a>; nos demais, gerar o boleto, a remessa e o retorno continuam no SAX desktop.</p>
                <div id="datatable-list-cobranca"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
