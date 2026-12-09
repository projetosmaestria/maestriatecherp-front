<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Projetos > Consultas > Resumo dos projetos (portfólio) (GET /projeto/resumo_projetos; saúde e indicadores da etapa 6). Ações da prévia e do "Mais ações" do
// projeto, com a permissão da tela de destino: sem ela o item aparece e o clique mostra o aviso.
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigo) => bloqueio_permissao($codigo, 'data-aviso-' . $acao), array_keys($avisos_acoes), $avisos_acoes)));
?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Resumo dos projetos (portfólio)</h1>
                <p>Por projeto: saúde, avanço físico e financeiro, marcos, orçamentos e pedidos, contas a pagar e a receber, saldo, prazos, OPs e atividades</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-resumo-dos-projetos', 'o resumo dos projetos') ?>
                <div class="btn-group tn-exportar">
                    <button <?= bloqueio_permissao('1023.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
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
        </header>
    </div>
</div>

<div class="content tela" data-rota="project/projects" <?= $atributosAvisos ?>>
    <div class="container-fluid">
        <section class="card tn-card-filtros" aria-label="Filtros">
            <div class="card-body">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Projeto, cliente, cidade ou responsável (12* = código exato)">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_cadastro">Cadastro do projeto</label>
                        <select id="filtro_cadastro" class="form-control" data-segmentos>
                            <option value="todos" selected>Todos</option>
                            <option value="mes" data-rotulo="Mês">Este mês</option>
                            <option value="mes_anterior" data-rotulo="Mês ant.">Mês anterior</option>
                            <option value="ano" data-rotulo="Ano">Este ano</option>
                            <option value="personalizado" data-rotulo="Datas">Entre datas</option>
                        </select>
                    </div>
                    <div class="form-group filtro-curto filtro-data-cadastro d-none">
                        <label for="filtro_cadastro_inicial">De</label>
                        <input type="date" id="filtro_cadastro_inicial" class="form-control">
                    </div>
                    <div class="form-group filtro-curto filtro-data-cadastro d-none">
                        <label for="filtro_cadastro_final">Até</label>
                        <input type="date" id="filtro_cadastro_final" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_empresa">Empresa</label>
                        <select id="filtro_empresa" class="form-control">
                            <option value="">Todas as minhas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_status">Status</label>
                        <select id="filtro_status" class="form-control">
                            <option value="">Todos</option>
                            <option value="sem">Sem status</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_responsavel">Responsável</label>
                        <select id="filtro_responsavel" class="form-control" data-segmentos>
                            <option value="" selected>Todos</option>
                            <option value="eu">Eu</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_meus" title="Projetos em que você é o responsável ou um dos interessados">Projetos</label>
                        <select id="filtro_meus" class="form-control" data-segmentos>
                            <option value="" selected>Todos</option>
                            <option value="1">Meus</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_ativo">Situação</label>
                        <select id="filtro_ativo" class="form-control" data-segmentos>
                            <option value="S" selected>Ativos</option>
                            <option value="N">Inativos</option>
                            <option value="todos">Todos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_saude" title="Saúde do projeto: atrasado, atenção, no prazo, sem cronograma ou concluído (o motivo aparece na grid)">Saúde</label>
                        <select id="filtro_saude" class="form-control">
                            <option value="" selected>Todas</option>
                            <option value="atrasado">Atrasado</option>
                            <option value="atencao">Atenção</option>
                            <option value="no_prazo">No prazo</option>
                            <option value="sem_cronograma">Sem cronograma</option>
                            <option value="concluido">Concluído</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do resumo (prazos, pedidos, contas, OPs, atividades...), inclusive os que não aparecem na grid">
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
        </section>

        <div id="aviso_bloqueios" class="alert alert-warning d-none" role="status"></div>

        <section class="card tn-card-grid" aria-label="Resumo dos projetos">
            <div class="card-body">
                <div id="grid-lista"></div>
            </div>
        </section>
    </div>
</div>

<?= $this->endSection() ?>
