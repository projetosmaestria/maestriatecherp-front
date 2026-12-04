<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * Loja de integrações por empresa. Ativar só registra a integração para a empresa (ela passa a aparecer no menu
 * Integrações); ligar de verdade é feito na tela de configuração de cada uma. Integrações ainda não refeitas no
 * Maestria ERP só avisam onde ficam no SAX desktop.
 */
?>
<style>
    /* Exclusivo da Loja de integrações: grade de cartões por bloco (o restante vem de telas.css e telas_nova.css) */
    .loja-bloco { margin-top: 1.5rem; }
    .loja-bloco-titulo { display: flex; flex-wrap: wrap; align-items: baseline; gap: .25rem .6rem; margin-bottom: .2rem; }
    .loja-bloco-titulo h2 { font-size: 1.125rem; font-weight: 600; margin: 0; color: var(--tn-escuro); }
    .loja-bloco-titulo .badge { font-weight: 500; }
    .loja-bloco > p { font-size: 0.8125rem; color: var(--tn-texto-3); margin-bottom: .6rem; }
    .loja-grade { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: .75rem; }
    .loja-cartao { display: flex; flex-direction: column; gap: .55rem; background: var(--tn-cartao); border: 1px solid var(--tn-borda); border-radius: var(--tn-raio); padding: .85rem; box-shadow: var(--tn-sombra); min-width: 0; }
    .loja-cartao.ativada { border-color: #86c5a4; box-shadow: inset 3px 0 0 var(--tn-ok), var(--tn-sombra); }
    .loja-topo { display: flex; align-items: center; gap: .7rem; min-width: 0; }
    .loja-logo { flex: 0 0 auto; width: 3.25rem; height: 3.25rem; border-radius: var(--tn-raio-campo); border: 1px solid var(--tn-borda-suave); background: #fff; display: flex; align-items: center; justify-content: center; overflow: hidden; }
    .loja-logo img { max-width: 86%; max-height: 80%; object-fit: contain; }
    .loja-monograma { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; color: #fff; font-weight: 700; font-size: 1.05rem; letter-spacing: .02em; }
    .loja-nome { font-weight: 600; color: var(--tn-escuro); line-height: 1.2; overflow-wrap: anywhere; }
    .loja-descricao { font-size: 0.8125rem; color: var(--tn-texto-2); line-height: 1.3; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; min-height: 2.1rem; }
    .loja-selos { display: flex; flex-wrap: wrap; gap: .25rem; min-height: 1.3rem; }
    .loja-selos .badge { font-weight: 500; white-space: normal; text-align: left; }
    .loja-acoes { display: flex; align-items: center; gap: .4rem; margin-top: auto; }
    .loja-acoes .btn-principal { flex: 1 1 auto; }
    .loja-vazia { padding: 2.5rem 1rem; text-align: center; color: var(--tn-texto-3); }
    .loja-recurso .loja-logo { color: var(--tn-texto-3); font-size: 1.3rem; }
    @media (max-width: 575.98px) { .loja-acoes .btn { min-height: 2.5rem; } }
    /* Celular: o nome da empresa é longo; o select ocupa a linha toda dos filtros em vez de meia coluna */
    @media (max-width: 575.98px) { body.tela-nova .tela .tela-filtros #grupo_empresa { grid-column: 1 / -1; } }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>Loja de integrações</h1>
                <small class="text-muted">Ative as integrações de cada empresa. As ativadas aparecem no menu <b>Integrações</b>, onde são configuradas.</small>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-loja-de-integracoes', 'a loja de integrações') ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('1013.02', 'data-aviso-ativar') ?>>
    <div class="container-fluid">
        <input type="hidden" id="empresa_inicial" value="<?= esc((string) ($empresa ?? '')) ?>">
        <script type="application/json" id="loja_logos"><?= json_encode($logos, JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_SLASHES) ?></script>

        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros_loja" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="busca_loja">Buscar integração</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="busca_loja" class="form-control" autocomplete="off" placeholder="Nome, para que serve ou tipo (ex.: frete, WhatsApp, marketplace)">
                        </div>
                    </div>
                    <div class="form-group" id="grupo_empresa">
                        <label for="empresa_loja">Empresa</label>
                        <select id="empresa_loja" class="form-control"><option value="">Carregando…</option></select>
                    </div>
                    <div class="form-group filtro-segmentos" id="grupo_rapido">
                        <span class="tn-rotulo" id="rotulo_rapido">Mostrar</span>
                        <!-- Mesmo visual do seletor segmentado (.tn-segmentos); os botões são lidos e marcados por loja.js -->
                        <div class="tn-segmentos loja-rapido" role="group" aria-labelledby="rotulo_rapido">
                            <button type="button" class="tn-segmento active" data-rapido="todas" aria-pressed="true">Todas</button>
                            <button type="button" class="tn-segmento" data-rapido="ativadas" aria-pressed="false">Ativadas</button>
                            <button type="button" class="tn-segmento" data-rapido="disponiveis" aria-pressed="false">Disponíveis</button>
                        </div>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_loja" aria-live="polite">Carregando…</div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btn_limpar_loja" class="btn btn-outline-secondary"><i class="fas fa-eraser mr-1"></i> Limpar</button>
                    </div>
                </form>
            </div>
        </div>

        <div class="alert alert-warning d-none" id="aviso_preparo" role="status"></div>

        <div id="blocos_loja"><p class="text-muted"><i class="fas fa-spinner fa-spin mr-1"></i> Carregando integrações…</p></div>
        <div class="loja-vazia d-none" id="loja_vazia">
            <i class="fas fa-search fa-2x mb-2" style="opacity:.35"></i>
            <p class="mb-2">Nenhuma integração encontrada com esses filtros.</p>
            <button type="button" class="btn btn-sm btn-outline-primary" id="btn_limpar_vazio"><i class="fas fa-undo mr-1"></i> Limpar filtros</button>
        </div>

        <?php if (!empty($recursos)): ?>
            <section class="loja-bloco" id="bloco_recursos" data-busca="<?= esc(mb_strtolower(implode(' ', array_map(fn($r) => $r['nome'] . ' ' . $r['descricao'], $recursos)) . ' recursos exclusivos'), 'attr') ?>">
                <div class="loja-bloco-titulo">
                    <h2>Recursos exclusivos</h2>
                    <span class="badge badge-light border"><?= count($recursos) ?></span>
                </div>
                <p>Recursos feitos sob medida para uma empresa. Não são ativados aqui: a liberação é feita pela MaestriaTech.</p>
                <div class="loja-grade">
                    <?php foreach ($recursos as $r): ?>
                        <div class="loja-cartao loja-recurso <?= $r['liberado'] ? 'ativada' : '' ?>" data-busca="<?= esc(mb_strtolower($r['nome'] . ' ' . $r['descricao']), 'attr') ?>" data-ativada="<?= $r['liberado'] ? 'S' : 'N' ?>">
                            <div class="loja-topo">
                                <div class="loja-logo"><i class="fas fa-star" aria-hidden="true"></i></div>
                                <div class="loja-nome"><?= esc($r['nome']) ?></div>
                            </div>
                            <div class="loja-descricao"><?= esc($r['descricao']) ?></div>
                            <div class="loja-selos">
                                <span class="badge badge-info">Exclusivo</span>
                                <?php if ($r['liberado']): ?>
                                    <span class="badge badge-success"><i class="fas fa-check mr-1"></i>Liberado pela MaestriaTech</span>
                                <?php else: ?>
                                    <span class="badge badge-light border">Disponível sob consulta</span>
                                <?php endif ?>
                            </div>
                            <div class="loja-acoes">
                                <button type="button" class="btn btn-outline-secondary btn-sm btn-principal btn-recurso" data-nome="<?= esc($r['nome'], 'attr') ?>" data-liberado="<?= $r['liberado'] ? 'S' : 'N' ?>">
                                    <i class="fas fa-info-circle mr-1"></i> Saiba mais
                                </button>
                            </div>
                        </div>
                    <?php endforeach ?>
                </div>
            </section>
        <?php endif ?>
    </div>
</div>
<?= $this->endSection() ?>
