<?php /* Ferramentas (ferramentas): campos do formulário de app/Views/ppcp/cadastros/form.php */ ?>
<div class="card">
    <div class="card-header"><h2 class="card-title">Identificação</h2></div>
    <div class="card-body pb-1">
        <div class="row">
            <div class="col-12 col-md-8">
                <?= $busca('produto', 'Produto', true, 'A ferramenta é um produto do cadastro de produtos (estoque e custo vêm de lá).') ?>
            </div>
            <div class="col-12 col-md-4">
                <div class="form-group">
                    <label for="referencia">Referência da ferramenta</label>
                    <input type="text" class="form-control" id="referencia" maxlength="100" autocomplete="off" placeholder="Ex.: FER-010" <?= $bloqueio ?>>
                </div>
            </div>
            <div class="col-6 col-md-4">
                <div class="form-group">
                    <label for="quantidade">Quantidade</label>
                    <input type="text" class="form-control numero" id="quantidade" data-casas="4" inputmode="decimal" autocomplete="off" <?= $bloqueio ?>>
                </div>
            </div>
            <div class="col-6 col-md-4">
                <div class="form-group">
                    <label for="custo_hora">Custo por hora (R$)</label>
                    <input type="text" class="form-control numero" id="custo_hora" data-casas="4" inputmode="decimal" autocomplete="off" <?= $bloqueio ?>>
                    <div class="ajuda">Ao escolher o produto, começa com o custo médio dele.</div>
                </div>
            </div>
            <div class="col-12 col-md-4">
                <div class="form-group">
                    <label for="dt_aquisicao">Data de aquisição</label>
                    <input type="date" class="form-control" id="dt_aquisicao" <?= $bloqueio ?>>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="card">
    <div class="card-header"><h2 class="card-title">Vida útil</h2></div>
    <div class="card-body pb-1">
        <div class="row">
            <div class="col-6 col-md-4">
                <div class="form-group">
                    <label for="vida_util">Vida útil</label>
                    <input type="text" class="form-control numero" id="vida_util" data-casas="2" inputmode="decimal" autocomplete="off" <?= $bloqueio ?>>
                    <div class="ajuda">Até 999,99.</div>
                </div>
            </div>
            <div class="col-6 col-md-4">
                <div class="form-group">
                    <label for="tipo_vida">Unidade</label>
                    <select id="tipo_vida" class="form-control" <?= $bloqueio ?>>
                        <option value="Minutos">Minutos</option>
                        <option value="Horas">Horas</option>
                        <option value="Dias">Dias</option>
                        <option value="Meses">Meses</option>
                        <option value="Anos">Anos</option>
                    </select>
                </div>
            </div>
            <div class="col-12 col-md-4">
                <div class="form-group">
                    <label for="vida_acumulativa">Vida acumulada</label>
                    <input type="text" class="form-control" id="vida_acumulativa" maxlength="100" autocomplete="off" <?= $bloqueio ?>>
                    <div class="ajuda">Uso já acumulado pela ferramenta (texto livre, como no desktop).</div>
                </div>
            </div>
        </div>
    </div>
</div>
