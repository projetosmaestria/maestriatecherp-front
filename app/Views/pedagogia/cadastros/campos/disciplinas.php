<?php
/* Disciplinas (pedagogico.disciplina e a lista de aulas): campos do formulário de app/Views/pedagogia/cadastros/form.php.
 * A lista de aulas é montada por public/dist/js/pedagogia/cadastros/disciplina.js. */
?>
<div class="card">
    <div class="card-header"><h2 class="card-title">Dados da disciplina</h2></div>
    <div class="card-body pb-1">
        <div class="row">
            <div class="col-12 col-md-8">
                <div class="form-group">
                    <label for="descricao" class="obrigatorio">Descrição</label>
                    <input type="text" class="form-control" id="descricao" maxlength="100" autocomplete="off" placeholder="Ex.: Planilhas" <?= $bloqueio ?>>
                    <div class="ajuda">Nome da disciplina nos cursos, nos contratos e nas pautas de chamada.</div>
                </div>
            </div>
            <div class="col-6 col-md-4">
                <div class="form-group">
                    <label for="sigla" class="obrigatorio">Sigla</label>
                    <input type="text" class="form-control" id="sigla" maxlength="5" autocomplete="off" placeholder="Ex.: PLA" <?= $bloqueio ?>>
                    <div class="ajuda">Até 5 letras ou números; não pode repetir a de outra disciplina.</div>
                </div>
            </div>
            <div class="col-6 col-md-4">
                <div class="form-group">
                    <label for="valor_hora">Valor da hora-aula</label>
                    <div class="input-group">
                        <div class="input-group-prepend"><span class="input-group-text">R$</span></div>
                        <input type="text" class="form-control" id="valor_hora" inputmode="decimal" autocomplete="off" placeholder="0,00" <?= $bloqueio ?>>
                    </div>
                    <div class="ajuda">Quanto o professor recebe por hora de aula desta disciplina (até R$ 999,99).</div>
                </div>
            </div>
            <div class="col-6 col-md-4 d-none" id="grupo_id_saxweb">
                <div class="form-group">
                    <label for="id_saxweb">Código no SAXWeb</label>
                    <input type="text" class="form-control" id="id_saxweb" inputmode="numeric" maxlength="9" autocomplete="off" <?= $bloqueio ?>>
                    <div class="ajuda">Código da disciplina no site SAXWeb (integração do SAX desktop).</div>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="card" id="card_aulas">
    <div class="card-header d-flex align-items-center flex-wrap" style="gap:.5rem">
        <h2 class="card-title obrigatorio mb-0">Aulas <span class="badge badge-light border" id="qtd_aulas"></span></h2>
        <span class="ml-auto text-muted small" id="resumo_carga"></span>
    </div>
    <div class="card-body pb-1">
        <p class="ajuda mt-0">As aulas são dadas na ordem da lista. A carga horária da disciplina (e a dos cursos que a usam) é a soma da duração das aulas. Em <b>Conteúdos</b> ficam os conteúdos programáticos da aula, que o professor marca na chamada.</p>
        <div id="lista_aulas"></div>
        <?php if (!$leitura): ?>
            <div class="row align-items-end mt-2" id="nova_aula">
                <div class="col-12 col-md-7">
                    <div class="form-group mb-2">
                        <label for="nova_aula_descricao">Nova aula</label>
                        <input type="text" class="form-control form-control-sm" id="nova_aula_descricao" maxlength="100" autocomplete="off" placeholder="Nome da aula">
                    </div>
                </div>
                <div class="col-6 col-md-2">
                    <div class="form-group mb-2">
                        <label for="nova_aula_duracao">Duração</label>
                        <input type="text" class="form-control form-control-sm" id="nova_aula_duracao" inputmode="numeric" maxlength="5" autocomplete="off" placeholder="hh:mm">
                    </div>
                </div>
                <div class="col-6 col-md-3">
                    <button type="button" class="btn btn-sm btn-outline-primary btn-block mb-2" id="btn_add_aula"><i class="fas fa-plus mr-1"></i> Adicionar aula</button>
                </div>
            </div>
            <p class="ajuda">Duração em horas e minutos (ex.: 01:30). Ao retirar uma aula, os conteúdos dela saem junto; aula com conteúdo já dado em uma chamada não pode ser retirada.</p>
        <?php endif ?>
    </div>
</div>
