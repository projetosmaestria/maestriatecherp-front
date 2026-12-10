<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Novo balanço</h1>
                <p>Escolha o setor e os produtos que serão contados. A foto do estoque é tirada na abertura.</p>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-balanco" novalidate onsubmit="return false">
            <div class="card">
                <div class="card-header"><h2 class="card-title">Setor e produtos</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6 col-xl-4">
                            <div class="form-group">
                                <label for="setor" class="obrigatorio">Setor</label>
                                <select id="setor" class="form-control">
                                    <option value="">Selecione</option>
                                </select>
                                <div class="ajuda">Setor de estoque que será contado. Só aparecem os setores ativos das empresas liberadas para você.</div>
                                <div class="campo-alerta d-none" id="setor_alerta"></div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-xl-8">
                            <div class="form-group">
                                <label for="alcance">Produtos do balanço</label>
                                <select id="alcance" class="form-control" data-segmentos>
                                    <option value="setor" selected>Setor inteiro</option>
                                    <option value="filtro" data-rotulo="Grupo / subgrupo / marca">Por grupo, subgrupo ou marca</option>
                                    <option value="produtos" data-rotulo="Produtos escolhidos">Produtos escolhidos</option>
                                </select>
                                <div class="ajuda">Entram os produtos ativos do setor e os inativos que ainda têm saldo, menos os que já estão em outro balanço aberto do mesmo setor.</div>
                            </div>
                        </div>
                    </div>

                    <div class="row d-none" id="bloco_filtro">
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="grupo">Grupo</label>
                                <select id="grupo" class="form-control"><option value="">Todos os grupos</option></select>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="subgrupo">Subgrupo</label>
                                <select id="subgrupo" class="form-control" disabled><option value="">Todos os subgrupos</option></select>
                                <div class="ajuda">Escolha o grupo para ver os subgrupos dele.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="marca">Marca</label>
                                <select id="marca" class="form-control"><option value="">Todas as marcas</option></select>
                            </div>
                        </div>
                    </div>

                    <div class="d-none" id="bloco_produtos">
                        <div class="form-group">
                            <label>Produtos escolhidos <small class="text-muted" id="qtd_produtos"></small></label>
                            <div id="lista_produtos" class="d-flex flex-wrap mb-2" style="gap:.35rem"></div>
                            <button type="button" class="btn btn-light border" id="btn_adicionar_produto"><i class="fas fa-plus mr-1"></i> Adicionar produto</button>
                            <div class="ajuda">Só os produtos que têm linha no setor entram no balanço.</div>
                            <div class="campo-alerta d-none" id="produtos_alerta"></div>
                        </div>
                    </div>

                    <div class="alert alert-light border mb-3" id="previa_abertura" aria-live="polite">Escolha o setor para ver quantos produtos entram no balanço.</div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Organização</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-6 col-md-3 col-xl-2">
                            <div class="form-group">
                                <label for="previsao_data">Previsão de encerramento</label>
                                <input type="date" id="previsao_data" class="form-control">
                            </div>
                        </div>
                        <div class="col-6 col-md-3 col-xl-2">
                            <div class="form-group">
                                <label for="previsao_hora">Hora</label>
                                <input type="time" id="previsao_hora" class="form-control">
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-xl-8">
                            <div class="form-group">
                                <label for="colaboradores">Colaboradores da contagem</label>
                                <select id="colaboradores" class="form-control" multiple></select>
                                <div class="ajuda">Quem vai contar (informativo, como no SAX desktop). A previsão destaca na listagem o balanço que passou da data.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="barra-acoes">
                <a href="<?= base_url('purchase/inventory_counts') ?>" class="btn btn-outline-secondary" id="btn_cancelar">Cancelar</a>
                <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-play mr-1"></i> Abrir balanço</button>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
