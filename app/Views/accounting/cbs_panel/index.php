<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Painel da CBS</h1>
                <p>Situação da apuração da CBS de cada empresa segundo a Receita</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-painel-da-cbs', 'o painel da CBS') ?>
                <button type="button" class="btn btn-primary" id="btnAtualizar"><i class="fas fa-sync-alt mr-1"></i> Atualizar</button>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('1052.01', 'data-aviso-creditos') ?> <?= bloqueio_permissao('1052.06', 'data-aviso-configurar') ?> <?= bloqueio_permissao('1060.01', 'data-aviso-debitos') ?> <?= bloqueio_permissao('1063.01', 'data-aviso-pagamentos') ?> <?= bloqueio_permissao('115.01', 'data-aviso-titulo_pagar') ?>>
    <div class="container-fluid">
        <p class="ajuda mb-2"><i class="fas fa-info-circle mr-1" aria-hidden="true"></i>A conferência cobre a CBS; o IBS entra quando o Comitê Gestor publicar a API.</p>
        <div id="avisos_tela" aria-live="polite"></div>
        <div class="painel-indicadores cbs-indicadores" id="indicadores"></div>
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_empresa">Empresa</label>
                        <select id="filtro_empresa" class="form-control"><option value="">Todas</option></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_semaforo">Situação</label>
                        <select id="filtro_semaforo" class="form-control" data-segmentos>
                            <option value="">Todas</option>
                            <option value="CRITICO">Crítica</option>
                            <option value="ATENCAO">Atenção</option>
                            <option value="EM_DIA">Em dia</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar os filtros"><i class="fas fa-eraser mr-1"></i> Limpar</button>
                    </div>
                </form>
            </div>
        </div>
        <div id="empresas" class="cbs-empresas" aria-live="polite"></div>
        <div class="card cbs-email" id="cartao_email" hidden>
            <div class="card-body">
                <div class="cbs-email-topo">
                    <div class="cbs-email-texto">
                        <h2 class="cbs-email-titulo"><i class="fas fa-envelope mr-1" aria-hidden="true"></i>Alertas por e-mail</h2>
                        <div class="custom-control custom-switch">
                            <input type="checkbox" class="custom-control-input" id="receber_email" aria-describedby="ajuda_email">
                            <label class="custom-control-label" for="receber_email">Receber os alertas por e-mail</label>
                        </div>
                        <div class="ajuda mt-1" id="ajuda_email"></div>
                    </div>
                    <div class="cbs-email-acoes">
                        <button type="button" class="btn btn-light border" id="btnTesteEmail"><i class="fas fa-paper-plane mr-1" aria-hidden="true"></i> Enviar um e-mail de teste para mim</button>
                    </div>
                </div>
            </div>
        </div>
        <p class="text-muted small mt-2 mb-5"><i class="fas fa-info-circle mr-1"></i>Valores segundo a Receita: confira com o contador. O painel não consulta a Receita: mostra o que as buscas já trouxeram.</p>
    </div>
</div>

<?= $this->endSection() ?>
