<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Aniversariantes</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-aniversariantes', 'a consulta de aniversariantes') ?>
                <button type="button" class="btn btn-outline-success" id="btnWhatsappLote" <?= bloqueio_permissao('1032.03') ?> title="Mensagem de parabéns pelo MaestriaTech Chat para os aniversariantes marcados"><i class="fab fa-whatsapp mr-1"></i> WhatsApp aos marcados</button>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<?php
// Prévia e "Mais ações" do cliente (mesmo menu da listagem de clientes): sem a permissão o item aparece e o clique mostra o aviso
$avisosAcoes = [
    'alterar' => '001.03', 'posicao' => '001.27', 'produtos' => '001.11', 'servicos' => '001.16', 'saldos' => '001.17',
    'historicos' => '001.10', 'vendedor' => '001.36', 'credito' => '364.01', 'novo-fornecedor' => ['001.28', '002.02'],
    'orcamentos' => '017.03', 'os' => '017.04', 'veiculos' => '006.01', 'abrir-cliente' => '001.01',
    'contatos' => '482.01', 'contatos-novo' => '482.02', 'contatos-excluir' => '482.04', 'contatos-outros' => '482.10',
];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigos) => bloqueio_permissao($codigos, 'data-aviso-' . $acao), array_keys($avisosAcoes), $avisosAcoes)));
if (!has_permission('019.03') && !has_permission('019.04')) {
    $atributosAvisos .= ' ' . bloqueio_permissao('019.03', 'data-aviso-pedidos');
}
// Última compra de clientes de outros vendedores (coluna da grid): o cadeado mostra o caminho da 477.02
$atributosAvisos .= ' data-aviso-ultima-compra="' . esc(aviso_permissao('477.02'), 'attr') . '"';
?>
<div class="content tela" <?= $atributosAvisos ?> data-carteira="<?= $ve_outros ? 0 : 1 ?>">
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros-aniversariantes" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Nome, empresa, cidade, e-mail, celular ou código do cliente">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_periodo">Período</label>
                        <select id="filtro_periodo" class="form-control">
                            <option value="hoje" selected>Hoje</option>
                            <option value="semana">Esta semana</option>
                            <option value="mes">Este mês</option>
                            <option value="proximo_mes">Próximo mês</option>
                            <option value="personalizado">De… até…</option>
                            <option value="todos">O ano inteiro</option>
                        </select>
                    </div>
                    <div class="form-group filtro-periodo-personalizado d-none">
                        <label for="filtro_de">De (dia/mês)</label>
                        <input type="text" id="filtro_de" class="form-control" inputmode="numeric" maxlength="5" placeholder="dd/mm" autocomplete="off">
                    </div>
                    <div class="form-group filtro-periodo-personalizado d-none">
                        <label for="filtro_ate">Até (dia/mês)</label>
                        <input type="text" id="filtro_ate" class="form-control" inputmode="numeric" maxlength="5" placeholder="dd/mm" autocomplete="off">
                    </div>
                    <div class="form-group">
                        <label for="filtro_origem">Origem</label>
                        <select id="filtro_origem" class="form-control" data-segmentos>
                            <option value="">Todas</option>
                            <option value="C">Cliente</option>
                            <option value="T">Contato</option>
                            <option value="S">Sócio</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_pessoa">Pessoa</label>
                        <select id="filtro_pessoa" class="form-control" title="Os contatos e os sócios são pessoas físicas; a pessoa jurídica aparece pela data de fundação">
                            <option value="F" selected>Física</option>
                            <option value="J">Jurídica (fundação)</option>
                            <option value="todas">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_vendedor_id">Vendedor</label>
                        <select id="filtro_vendedor_id" class="form-control" <?= $ve_outros ? '' : 'disabled title="Você vê apenas os clientes da sua carteira"' ?>>
                            <option value=""><?= $ve_outros ? 'Todos' : 'Minha carteira' ?></option>
                            <?php if ($ve_outros): ?><option value="0">Sem vendedor</option><?php endif ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_ativo">Situação do cliente</label>
                        <select id="filtro_ativo" class="form-control" data-segmentos>
                            <option value="S" selected>Ativos</option>
                            <option value="N">Inativos</option>
                            <option value="">Todos</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do aniversariante e do cliente, inclusive os que não aparecem na grid">
                                <i class="fas fa-sliders-h mr-1"></i> Filtro avançado <span class="badge badge-primary fa-qtd d-none"></span>
                            </button>
                            <button type="button" class="btn btn-outline-primary dropdown-toggle dropdown-toggle-split" data-toggle="dropdown" aria-expanded="false" title="Filtros salvos e prontos">
                                <span class="sr-only">Filtros salvos</span>
                            </button>
                            <div class="dropdown-menu dropdown-menu-right" id="menu_filtros_salvos"></div>
                        </div>
                        <button type="button" id="btnColunasGrid" class="btn btn-outline-secondary" title="Escolher as colunas da grid (vale só para você)">
                            <i class="fas fa-columns mr-1"></i> Colunas
                        </button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar todos os filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
            </div>
            <div class="card-body pt-0">
                <div id="datatable-list-aniversariantes"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
