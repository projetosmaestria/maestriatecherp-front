<?php
/*
 * Horários de trabalho (horario + horariodomingo ... horariosabado): campos do formulário de app/Views/ppcp/cadastros/form.php.
 * Grade semanal: 7 dias x 3 turnos (entrada/saída e intervalo); totais e "Copiar para…" em public/dist/js/ppcp/cadastros/horarios.js.
 */
$dias = ['domingo' => 'Domingo', 'segunda' => 'Segunda-feira', 'terca' => 'Terça-feira', 'quarta' => 'Quarta-feira',
    'quinta' => 'Quinta-feira', 'sexta' => 'Sexta-feira', 'sabado' => 'Sábado'];
$turnos = [1 => ['1º turno', 'matutino'], 2 => ['2º turno', 'vespertino'], 3 => ['3º turno', 'noturno']];
$hora = function (string $id, string $rotulo) use ($bloqueio) {
    // Texto HH:MM (24 horas em qualquer navegador); horarios.js completa ao sair do campo (ex.: 800 -> 08:00)
    return '<input type="text" class="form-control form-control-sm hr-hora" id="' . $id . '" maxlength="5" inputmode="numeric" autocomplete="off" placeholder="--:--" aria-label="' . esc($rotulo, 'attr') . '" ' . $bloqueio . '>';
};
?>
<style>
    /* Grade semanal dos horários de trabalho (exclusiva desta tela) */
    .hr-dia { border-top: 1px solid var(--tn-borda, #e3e7eb); padding: .75rem 0; }
    .hr-dia:first-child { border-top: 0; padding-top: 0; }
    .hr-dia-cab { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; margin-bottom: .5rem; }
    .hr-dia-cab h3 { font-size: 1rem; font-weight: 600; margin: 0; min-width: 8.5rem; }
    .hr-dia-cab .hr-total { font-weight: 600; margin-right: auto; }
    .hr-turnos { display: grid; grid-template-columns: 1fr; gap: .5rem; }
    @media (min-width: 992px) { .hr-turnos { grid-template-columns: repeat(3, 1fr); } }
    .hr-turno { border: 1px solid var(--tn-borda, #e3e7eb); border-radius: 8px; padding: .4rem .6rem .5rem; margin: 0; min-width: 0; }
    .hr-turno legend { font-size: .8rem; font-weight: 600; width: auto; padding: 0 .25rem; margin: 0; }
    .hr-linha { display: flex; align-items: center; gap: .35rem; margin-top: .3rem; }
    .hr-linha .hr-rotulo { flex: 0 0 4.6rem; font-size: .8rem; color: #6c757d; }
    .hr-linha .hr-hora { flex: 1 1 0; min-width: 0; max-width: 8rem; }
    .hr-linha .hr-ate { font-size: .8rem; color: #6c757d; }
</style>

<div class="card">
    <div class="card-header"><h2 class="card-title">Identificação</h2></div>
    <div class="card-body pb-1">
        <div class="form-group">
            <label for="descricao" class="obrigatorio">Descrição</label>
            <input type="text" class="form-control" id="descricao" maxlength="150" autocomplete="off" placeholder="Ex.: Comercial (segunda a sexta, 8h às 17h)" <?= $bloqueio ?>>
            <div class="ajuda">Nome do horário nas células de trabalho e nos recursos. Não pode repetir.</div>
        </div>
    </div>
</div>

<div class="card">
    <div class="card-header d-flex flex-wrap align-items-center" style="gap: .5rem">
        <h2 class="card-title mr-auto">Turnos da semana</h2>
        <span>Total da semana: <strong id="total_semana">—</strong> · <span id="dias_semana">0 dias</span></span>
    </div>
    <div class="card-body" id="grade_semanal">
        <p class="ajuda mt-0">Deixe a entrada e a saída vazias quando não houver o turno. Saída menor que a entrada significa que o turno
            termina no dia seguinte (ex.: 22:00 às 06:00). O intervalo é opcional e precisa ficar dentro do turno.</p>
        <?php foreach ($dias as $dia => $nome): ?>
            <div class="hr-dia" data-dia="<?= $dia ?>">
                <div class="hr-dia-cab">
                    <h3><?= esc($nome) ?></h3>
                    <span class="hr-total text-muted" id="total_<?= $dia ?>" title="Horas trabalhadas no dia (sem os intervalos)">—</span>
                    <?php if (!$leitura): ?>
                        <button type="button" class="btn btn-sm btn-light border hr-copiar" data-dia="<?= $dia ?>" title="Repetir os turnos deste dia em outros dias">
                            <i class="fas fa-copy mr-1"></i> Copiar para…
                        </button>
                        <button type="button" class="btn btn-sm btn-light border hr-limpar" data-dia="<?= $dia ?>" title="Apagar os turnos deste dia">
                            <i class="fas fa-eraser"></i><span class="sr-only">Limpar <?= esc($nome) ?></span>
                        </button>
                    <?php endif ?>
                </div>
                <div class="hr-turnos">
                    <?php foreach ($turnos as $n => [$turno, $periodo]): ?>
                        <fieldset class="hr-turno">
                            <legend><?= $turno ?> <small class="text-muted"><?= $periodo ?></small></legend>
                            <div class="hr-linha">
                                <span class="hr-rotulo">Turno</span>
                                <?= $hora("{$dia}_{$n}_entrada", "$nome, $turno: entrada") ?>
                                <span class="hr-ate">às</span>
                                <?= $hora("{$dia}_{$n}_saida", "$nome, $turno: saída") ?>
                            </div>
                            <div class="hr-linha">
                                <span class="hr-rotulo">Intervalo</span>
                                <?= $hora("{$dia}_{$n}_intervalo_inicio", "$nome, $turno: início do intervalo") ?>
                                <span class="hr-ate">às</span>
                                <?= $hora("{$dia}_{$n}_intervalo_fim", "$nome, $turno: fim do intervalo") ?>
                            </div>
                        </fieldset>
                    <?php endforeach ?>
                </div>
                <div class="campo-alerta text-danger d-none mt-1" id="alerta_<?= $dia ?>" role="status"></div>
            </div>
        <?php endforeach ?>
    </div>
</div>
