<?php /* Conjuntos (conjunto + itemconjunto): campos do formulário de app/Views/ppcp/cadastros/form.php */ ?>
<div class="card">
    <div class="card-header"><h2 class="card-title">Identificação</h2></div>
    <div class="card-body pb-1">
        <div class="row">
            <div class="col-12 col-md-6">
                <div class="form-group">
                    <label for="descricao" class="obrigatorio">Descrição</label>
                    <input type="text" class="form-control" id="descricao" maxlength="100" autocomplete="off" placeholder="Ex.: Kit de corte e desbaste" <?= $bloqueio ?>>
                </div>
            </div>
            <div class="col-12 col-md-6">
                <div class="form-group">
                    <label for="ref_conjunto">Referência do conjunto</label>
                    <input type="text" class="form-control" id="ref_conjunto" maxlength="100" autocomplete="off" placeholder="Ex.: CJ-003" <?= $bloqueio ?>>
                </div>
            </div>
            <div class="col-12 col-md-6">
                <div class="form-group">
                    <label for="gabarito">Gabarito de montagem</label>
                    <input type="text" class="form-control" id="gabarito" maxlength="100" autocomplete="off" <?= $bloqueio ?>>
                </div>
            </div>
            <div class="col-12 col-md-6">
                <div class="form-group">
                    <label for="obs">Observação</label>
                    <input type="text" class="form-control" id="obs" maxlength="255" autocomplete="off" <?= $bloqueio ?>>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="card">
    <div class="card-header"><h2 class="card-title obrigatorio">Ferramentas do conjunto</h2></div>
    <div class="card-body">
        <p class="ajuda mt-0">Pelo menos uma ferramenta, cada uma com a quantidade total no conjunto.</p>
        <?= $lista('itens', 'Adicionar ferramenta') ?>
    </div>
</div>
