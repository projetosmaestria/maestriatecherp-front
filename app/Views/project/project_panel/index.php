<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Projetos > Consultas > Painel do projeto (dist/css/telas_iniciais.css, escopado em .tela-inicial;
// dist/js/project/project_panel/index.js). Números de GET /projeto/:id/analise e das seções /analise/:secao.
// Proposta e contrato em ../api/docs/projetos/painel_projeto_proposta.md.
// Ações do "Mais ações" do projeto: sem a permissão da tela de destino o item aparece e o clique mostra o aviso.
// O helpers/permissao.js lê os avisos do primeiro .tela da página, por isso o elemento oculto abaixo.
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigo) => bloqueio_permissao($codigo, 'data-aviso-' . $acao), array_keys($avisos_acoes), $avisos_acoes)));
?>
<div class="tela" hidden data-rota="project/projects" <?= $atributosAvisos ?>></div>

<div class="tela-inicial pp-painel" id="pp_painel" data-inicial="<?= esc(json_encode($inicial), 'attr') ?>" data-secoes-exportacao="<?= esc(json_encode($secoes_exportacao), 'attr') ?>">
    <div class="ti-pagina">
        <header class="ti-cabecalho">
            <div class="ti-titulo">
                <h1>Painel do projeto</h1>
                <p>Andamento e resultado de um projeto · prazos, atividades, contas a receber e a pagar, orçamentos/pedidos, ordens de produção, comissões e retrabalhos</p>
            </div>
            <div class="ti-cabecalho-acoes">
                <?= botao_ajuda('saxweb-painel-do-projeto', 'o painel do projeto') ?>
                <?php // Exportar (1023.05): sem a permissão o botão aparece e o clique mostra o caminho para liberar ?>
                <div class="btn-group ti-dropdown">
                    <button <?= bloqueio_permissao('1023.05') ?> type="button" class="ti-botao-cabecalho dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export" aria-hidden="true"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Projeto com o período e a empresa escolhidos</h6>
                        <a class="dropdown-item pp-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório do projeto (PDF)</a>
                        <a class="dropdown-item pp-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                    </div>
                </div>
            </div>
        </header>

        <section class="ti-filtros-card" aria-label="Projeto e período">
            <form id="pp_filtros" class="ti-filtros" onsubmit="return false">
                <div class="ti-campo pp-campo-projeto">
                    <span class="ti-rotulo" id="pp_rotulo_projeto">Projeto</span>
                    <button type="button" id="pp_escolher" class="pp-escolher" aria-labelledby="pp_rotulo_projeto pp_escolher_texto">
                        <i class="fas fa-search" aria-hidden="true"></i><span id="pp_escolher_texto">Buscar projeto…</span>
                    </button>
                </div>
                <div class="ti-campo ti-campo-segmentos">
                    <span class="ti-rotulo" id="pp_rotulo_periodo">Período</span>
                    <div class="ti-segmentos" role="group" aria-labelledby="pp_rotulo_periodo">
                        <button type="button" class="ti-segmento pp-periodo" data-periodo="todo" aria-pressed="true">Projeto inteiro</button>
                        <button type="button" class="ti-segmento pp-periodo" data-periodo="mes" aria-pressed="false">Mês</button>
                        <button type="button" class="ti-segmento pp-periodo" data-periodo="ano" aria-pressed="false">Ano</button>
                        <button type="button" class="ti-segmento pp-periodo" data-periodo="personalizado" aria-pressed="false">Personalizado</button>
                    </div>
                </div>
                <div class="ti-campo pp-navegar" id="pp_navegar" hidden>
                    <span class="ti-rotulo" id="pp_rotulo_navegar">Mês</span>
                    <div class="ti-segmentos" role="group" aria-labelledby="pp_rotulo_navegar">
                        <button type="button" class="ti-segmento" id="pp_anterior" aria-label="Período anterior" title="Período anterior"><i class="fas fa-chevron-left" aria-hidden="true"></i></button>
                        <span class="pp-navegar-texto" id="pp_navegar_texto" aria-live="polite"></span>
                        <button type="button" class="ti-segmento" id="pp_proximo" aria-label="Próximo período" title="Próximo período"><i class="fas fa-chevron-right" aria-hidden="true"></i></button>
                    </div>
                </div>
                <div class="ti-campo ti-datas" id="pp_datas" hidden>
                    <span class="ti-rotulo">De / até</span>
                    <div class="ti-datas-campos">
                        <input type="date" id="pp_inicio" class="form-control" aria-label="Data inicial">
                        <input type="date" id="pp_fim" class="form-control" aria-label="Data final">
                    </div>
                </div>
                <div class="ti-campo ti-campo-empresa">
                    <label for="pp_empresa">Empresa</label>
                    <select id="pp_empresa" class="form-control"><option value="">Todas as minhas</option></select>
                </div>
                <button type="button" id="pp_atualizar" class="ti-recalcular" title="Recalcular agora" aria-label="Recalcular agora"><i class="fas fa-sync-alt" aria-hidden="true"></i></button>
            </form>
            <div class="pp-recentes" id="pp_recentes" aria-label="Projetos abertos recentemente"></div>
            <div class="ti-resumo" id="pp_resumo" aria-live="polite"></div>
        </section>

        <!-- Sem projeto escolhido: os projetos do usuário para escolher com um clique -->
        <section class="ti-card" id="pp_inicio_vazio" hidden>
            <div class="ti-card-cabecalho">
                <h2>Meus projetos <small>· em que você é o responsável ou um dos interessados</small></h2>
                <button type="button" class="ti-link-acao pp-buscar">Buscar outro projeto</button>
            </div>
            <div class="ti-card-corpo" id="pp_meus"></div>
        </section>

        <div id="pp_conteudo" hidden>
            <section class="ti-card pp-faixa" id="pp_faixa" aria-label="Projeto"></section>

            <div id="pp_avisos" class="alert alert-info ti-aviso d-none" role="status"></div>

            <h2 class="ti-bloco">Andamento <small>· projeto inteiro, posição de hoje</small></h2>
            <div class="ti-kpis pp-kpis" id="pp_andamento"></div>

            <?php // Burndown (etapa 6, decisão 7): horas que faltam × linha ideal; sem horas previstas, tarefas abertas por dia ?>
            <section class="ti-card" id="pp_card_burndown" hidden aria-labelledby="pp_titulo_burndown">
                <div class="ti-card-cabecalho"><h2 id="pp_titulo_burndown">Burndown <small id="pp_sub_burndown">· horas que faltam × ritmo ideal</small></h2></div>
                <div class="ti-card-corpo">
                    <div class="pp-burndown-rolagem" id="pp_rolagem_burndown">
                        <div class="ti-grafico" id="pp_caixa_burndown"><canvas id="pp_graf_burndown" aria-label="Burndown do projeto" role="img"></canvas></div>
                    </div>
                </div>
            </section>

            <h2 class="ti-bloco">Resultado <small>· projeto inteiro</small></h2>
            <div class="ti-kpis pp-kpis" id="pp_resultado"></div>

            <div id="pp_bloco_periodo" hidden>
                <h2 class="ti-bloco">No período <small id="pp_texto_periodo"></small></h2>
                <div class="ti-kpis pp-kpis" id="pp_periodo"></div>
            </div>

            <div class="ti-linha">
                <section class="ti-card ti-card-largo" aria-labelledby="pp_titulo_evolucao">
                    <div class="ti-card-cabecalho"><h2 id="pp_titulo_evolucao">Evolução <small id="pp_sub_evolucao">· recebido × pago pela data do pagamento; em aberto pelo vencimento</small></h2></div>
                    <div class="ti-card-corpo">
                        <div class="ti-legendas" id="pp_legenda_evolucao"></div>
                        <div class="ti-grafico" id="pp_caixa_evolucao"><canvas id="pp_graf_evolucao" aria-label="Evolução mensal do projeto" role="img"></canvas></div>
                    </div>
                </section>
                <section class="ti-card ti-card-estreito" aria-labelledby="pp_titulo_previsto">
                    <div class="ti-card-cabecalho"><h2 id="pp_titulo_previsto">Previsto × realizado</h2></div>
                    <div class="ti-card-corpo"><div class="ti-grafico" id="pp_caixa_previsto"><canvas id="pp_graf_previsto" aria-label="Previsto × realizado" role="img"></canvas></div></div>
                </section>
            </div>
            <section class="ti-card" id="pp_card_atividades_grafico" hidden aria-labelledby="pp_titulo_graf_atividades">
                <div class="ti-card-cabecalho"><h2 id="pp_titulo_graf_atividades">Atividades <small>· previsto × realizado por atividade</small></h2></div>
                <div class="ti-card-corpo"><div class="ti-grafico" id="pp_caixa_atividades"><canvas id="pp_graf_atividades" aria-label="Previsto × realizado por atividade" role="img"></canvas></div></div>
            </section>

            <?php // Portal do cliente (etapa 7a): links por pessoa, comentários do cliente e respostas (utils/portal.js) ?>
            <section class="ti-card pp-portal" id="pp_card_portal" hidden aria-labelledby="pp_titulo_portal">
                <div class="ti-card-cabecalho">
                    <h2 id="pp_titulo_portal">Portal do cliente <small id="pp_sub_portal">· o cliente acompanha o projeto por um link, sem login</small></h2>
                    <button type="button" class="ti-link-acao" id="pp_portal_gerar"><i class="fas fa-link mr-1" aria-hidden="true"></i>Gerar link</button>
                </div>
                <div class="ti-card-corpo" id="pp_portal"></div>
            </section>

            <h2 class="ti-bloco">Detalhes <small id="pp_texto_detalhes">· clique para abrir cada seção</small></h2>
            <div id="pp_secoes"></div>

            <p class="ti-rodape">Os números são os mesmos da prévia do projeto, da tela inicial e do Resumo dos projetos. Recebido e pago: valor efetivamente pago dos títulos baixados (juros e descontos à parte); em aberto: títulos sem pagamento, de qualquer vencimento; o restante de uma baixa parcial é um título novo em aberto. Vendido: pedidos aprovados e faturados; faturado: notas de venda dos pedidos do projeto. Custo e receita estimados vêm do planejamento do cadastro ou, quando vazios, da soma das atividades. O período escolhido filtra só o bloco "No período" e as seções; a faixa, o andamento, o resultado e os gráficos são sempre do projeto inteiro. Só entra o movimento das empresas liberadas para você, e cada bloco exige a permissão da tela de origem. Saúde: atrasado (fim estimado vencido sem fim real, marco vencido em aberto ou avanço físico mais de 20 pontos abaixo do tempo), atenção (tarefa vencida, avanço físico de 10 a 20 pontos abaixo do tempo, horas ou custo acima do previsto), no prazo, sem cronograma (sem fim estimado e sem tarefas) ou concluído (com fim real). Avanço físico: tarefas concluídas, pesadas pelas horas previstas (sem tarefas, pelas atividades); financeiro: custo realizado sobre o estimado. Retrabalhos: os registrados para os pedidos do projeto, com o material e as horas da OP de retrabalho e as despesas (sem as recusadas); o custo deles não entra no pago nem nas margens, só na margem com retrabalho.</p>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
