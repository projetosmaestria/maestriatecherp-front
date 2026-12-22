<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Tela inicial da Pedagogia (dist/css/telas_iniciais.css, escopado em .tela-inicial; dist/js/pedagogia/home.js).
// Números de GET /pedagogia/painel: cada bloco segue a permissão da tela de origem.
?>
<div class="tela-inicial">
    <div class="ti-pagina">
        <header class="ti-cabecalho">
            <div class="ti-titulo">
                <h1>Pedagogia</h1>
                <p>Turmas, alunos, chamadas, frequência e avaliações das empresas liberadas para você</p>
            </div>
            <div class="ti-cabecalho-acoes">
                <?= botao_ajuda('saxweb-dashboard-da-pedagogia', 'o Dashboard da Pedagogia') ?>
                <a id="pg_bi" class="ti-botao-cabecalho d-none" target="_blank" rel="noopener noreferrer" title="Abre em outra aba o painel de BI do seu usuário"><i class="fas fa-chart-pie" aria-hidden="true"></i> Abrir BI</a>
            </div>
        </header>

        <section class="ti-acoes" aria-label="Ações da Pedagogia">
            <div class="ti-criar">
                <a <?= bloqueio_permissao('434.02') ?> href="<?= base_url('pedagogia/cadastros/turmas/create') ?>" class="ti-botao-criar"><i class="fas fa-plus" aria-hidden="true"></i>Nova turma</a>
                <a <?= bloqueio_permissao('1061.02') ?> href="<?= base_url('pedagogia/cadastros/avaliacoes/create') ?>" class="ti-botao-criar"><i class="fas fa-plus" aria-hidden="true"></i>Lançar avaliação</a>
            </div>
            <nav class="ti-atalhos" aria-label="Atalhos da Pedagogia">
                <?php foreach ($atalhos as [$rota, $titulo, $detalhe, $icone, $codigo]): ?>
                <a <?= bloqueio_permissao($codigo) ?> href="<?= base_url($rota) ?>" class="ti-atalho">
                    <i class="fas <?= esc($icone) ?>" aria-hidden="true"></i>
                    <span class="ti-atalho-texto"><strong><?= esc($titulo) ?></strong><small><?= esc($detalhe) ?></small></span>
                    <?php if (!has_permission($codigo)): ?><i class="fas fa-lock ti-cadeado" title="Sem permissão" aria-label="Sem permissão"></i><?php endif ?>
                </a>
                <?php endforeach ?>
            </nav>
        </section>

        <section class="ti-filtros-card" aria-label="Filtros do painel">
            <form id="pg_filtros" class="ti-filtros" onsubmit="return false">
                <div class="ti-campo ti-campo-segmentos">
                    <span class="ti-rotulo" id="pg_rotulo_periodo">Período</span>
                    <div class="ti-segmentos" role="group" aria-labelledby="pg_rotulo_periodo">
                        <button type="button" class="ti-segmento pg-periodo" data-periodo="mes_anterior" aria-pressed="false">Mês anterior</button>
                        <button type="button" class="ti-segmento pg-periodo" data-periodo="mes" aria-pressed="true">Este mês</button>
                        <button type="button" class="ti-segmento pg-periodo" data-periodo="30d" aria-pressed="false">30 dias</button>
                        <button type="button" class="ti-segmento pg-periodo" data-periodo="ano" aria-pressed="false">Este ano</button>
                    </div>
                </div>
                <div class="ti-campo ti-campo-empresa">
                    <label for="pg_empresa">Empresa</label>
                    <select id="pg_empresa" class="form-control pg-filtro" data-campo="empresa"><option value="">Todas as minhas</option></select>
                </div>
                <div class="ti-campo ti-campo-empresa">
                    <label for="pg_curso">Curso</label>
                    <select id="pg_curso" class="form-control pg-filtro" data-campo="curso"><option value="">Todos</option></select>
                </div>
                <div class="ti-campo ti-campo-empresa">
                    <label for="pg_professor">Professor</label>
                    <select id="pg_professor" class="form-control pg-filtro" data-campo="professor"><option value="">Todos</option></select>
                </div>
                <button type="button" id="pg_atualizar" class="ti-recalcular" title="Recalcular agora (os números já atualizam ao trocar um filtro)" aria-label="Recalcular agora"><i class="fas fa-sync-alt" aria-hidden="true"></i></button>
            </form>
            <div class="ti-resumo" id="pg_resumo" aria-live="polite"></div>
        </section>

        <h2 class="ti-bloco">Posição de hoje <small>· clique no quadro para abrir a tela já filtrada</small></h2>
        <div class="ti-kpis" id="pg_hoje"></div>

        <h2 class="ti-bloco">No período <small id="pg_texto_periodo"></small></h2>
        <div class="ti-kpis" id="pg_periodo"></div>

        <div class="ti-linha">
            <section class="ti-card ti-card-metade" aria-labelledby="pg_titulo_status">
                <div class="ti-card-cabecalho"><h2 id="pg_titulo_status">Contratos por status <small>· alunos ativos nas turmas em andamento e a iniciar</small></h2></div>
                <div class="ti-card-corpo" id="pg_caixa_status"></div>
            </section>
            <section class="ti-card ti-card-metade" aria-labelledby="pg_titulo_ocupacao">
                <div class="ti-card-cabecalho"><h2 id="pg_titulo_ocupacao">Ocupação por turma <small>· em andamento, as mais cheias primeiro</small></h2></div>
                <div class="ti-card-corpo" id="pg_caixa_ocupacao"></div>
            </section>
        </div>
        <section class="ti-card" aria-labelledby="pg_titulo_semanas">
            <div class="ti-card-cabecalho"><h2 id="pg_titulo_semanas">Frequência por semana <small>· aulas lançadas no período</small></h2></div>
            <div class="ti-card-corpo" id="pg_caixa_semanas"></div>
        </section>

        <h2 class="ti-bloco">Para agir</h2>
        <div class="ti-linha">
            <section class="ti-card ti-card-metade" aria-labelledby="pg_titulo_proximas">
                <div class="ti-card-cabecalho"><h2 id="pg_titulo_proximas">Aulas de hoje e próximas</h2><a class="ti-link-acao pg-ver" href="#" data-abrir="proximas">Ver todas</a></div>
                <div class="ti-card-corpo" id="pg_lista_proximas"></div>
            </section>
            <section class="ti-card ti-card-metade" aria-labelledby="pg_titulo_atrasadas">
                <div class="ti-card-cabecalho"><h2 id="pg_titulo_atrasadas">Chamadas atrasadas <small></small></h2><a class="ti-link-acao pg-ver" href="#" data-abrir="atrasadas">Ver todas</a></div>
                <div class="ti-card-corpo" id="pg_lista_atrasadas"></div>
            </section>
        </div>
        <section class="ti-card" aria-labelledby="pg_titulo_sem_contato">
            <div class="ti-card-cabecalho"><h2 id="pg_titulo_sem_contato">Faltas sem contato <small></small></h2><a class="ti-link-acao pg-ver" href="#" data-abrir="sem_contato">Ver todas</a></div>
            <div class="ti-card-corpo" id="pg_lista_sem_contato"></div>
        </section>
        <div class="ti-linha">
            <section class="ti-card ti-card-metade" aria-labelledby="pg_titulo_com_vagas">
                <div class="ti-card-cabecalho"><h2 id="pg_titulo_com_vagas">Turmas com vagas <small></small></h2><a class="ti-link-acao pg-ver" href="#" data-abrir="com_vagas">Ver todas</a></div>
                <div class="ti-card-corpo" id="pg_lista_com_vagas"></div>
            </section>
            <section class="ti-card ti-card-metade" aria-labelledby="pg_titulo_terminando">
                <div class="ti-card-cabecalho"><h2 id="pg_titulo_terminando">Turmas perto do término <small></small></h2><a class="ti-link-acao pg-ver" href="#" data-abrir="terminando">Ver todas</a></div>
                <div class="ti-card-corpo" id="pg_lista_terminando"></div>
            </section>
        </div>

        <h2 class="ti-bloco">Atividades extra classe <small id="pg_texto_extra">· ativas e não concluídas</small></h2>
        <div class="ti-kpis" id="pg_extra"></div>

        <p class="ti-rodape">Só entram as turmas, aulas e atividades das empresas liberadas para você. Turmas com status que não aparece na consulta de turmas ficam fora dos números de turma. Alunos ativos: contratos ativos nas turmas em andamento e a iniciar, cada um contado uma vez. Ocupação: turmas em andamento com capacidade informada. Frequência: presenças sobre presenças e faltas; a falta reposta com presença vale como presença e a falta justificada não conta. Alunos em evasão: a última chamada do aluno na turma atingiu o limite de faltas seguidas dos parâmetros da empresa. O filtro de professor vale pelos horários da turma, pelo professor da aula ou da reposição e, na extra classe, pelo responsável; o filtro de curso não vale na extra classe, que não tem curso.</p>
    </div>
</div>

<?= $this->endSection() ?>
