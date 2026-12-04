<?php /* Células de trabalho (celulas_trab): campos do formulário de app/Views/ppcp/cadastros/form.php */ ?>
<div class="card">
    <div class="card-header"><h2 class="card-title">Identificação</h2></div>
    <div class="card-body pb-1">
        <div class="row">
            <div class="col-12 col-md-6">
                <div class="form-group">
                    <label for="nome" class="obrigatorio">Nome</label>
                    <input type="text" class="form-control" id="nome" maxlength="100" autocomplete="off" placeholder="Ex.: Corte e dobra" <?= $bloqueio ?>>
                    <div class="ajuda">Não pode repetir o nome de outra célula.</div>
                </div>
            </div>
            <div class="col-12 col-md-6">
                <div class="form-group">
                    <label for="tipo" class="obrigatorio">Tipo</label>
                    <select id="tipo" class="form-control" <?= $bloqueio ?>>
                        <option value="I">Interna</option>
                        <option value="E">Externa (terceirizada)</option>
                    </select>
                    <div class="ajuda">Externa: etapa feita fora da empresa (ex.: pintura terceirizada).</div>
                </div>
            </div>
            <div class="col-12 col-md-6" id="grupo_departamento">
                <div class="form-group">
                    <label for="departamento">Departamento</label>
                    <select id="departamento" class="form-control" <?= $bloqueio ?>><option value="">Sem departamento</option></select>
                    <div class="ajuda">Departamento do Maestria ERP (cadastro de departamentos). Agrupa as células por departamento e define quais células cada usuário do departamento vê.</div>
                </div>
            </div>
            <div class="col-12 col-md-6" id="grupo_setor_estoque">
                <div class="form-group">
                    <label for="setor_estoque">Setor de estoque</label>
                    <select id="setor_estoque" class="form-control" <?= $bloqueio ?>><option value="">Sem setor próprio</option></select>
                    <div class="ajuda">Setor onde a célula produz: o Painel de operações o sugere para a entrada da produção, e as rotinas que produzem pela célula baixam os insumos e dão entrada do produto nele. Sem setor próprio, vale o setor padrão de cada rotina.</div>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="card">
    <div class="card-header"><h2 class="card-title">Tempo e apontamento</h2></div>
    <div class="card-body pb-1">
        <div class="row">
            <div class="col-12 col-md-6 col-xl-4">
                <div class="form-group">
                    <label for="calendario" class="obrigatorio">Horário de trabalho</label>
                    <select id="calendario" class="form-control" <?= $bloqueio ?>><option value="">Selecione...</option></select>
                    <div class="ajuda">Turnos de trabalho da célula (PPCP &gt; Cadastros &gt; Horários de trabalho). Só os horários ativos aparecem para escolha.</div>
                </div>
            </div>
            <div class="col-6 col-md-3 col-xl-2">
                <div class="form-group">
                    <label for="tempo_celula">Tempo da célula</label>
                    <input type="text" class="form-control" id="tempo_celula" maxlength="6" inputmode="numeric" autocomplete="off" placeholder="HH:MM" <?= $bloqueio ?>>
                    <div class="ajuda">Horas:minutos.</div>
                </div>
            </div>
            <div class="col-6 col-md-3 col-xl-2">
                <div class="form-group">
                    <label for="tipo_tempo" class="obrigatorio">Contagem</label>
                    <select id="tipo_tempo" class="form-control" <?= $bloqueio ?>>
                        <option value="CONTINUO">Contínuo</option>
                        <option value="UTIL">Horas úteis</option>
                    </select>
                </div>
            </div>
            <div class="col-12 col-xl-4">
                <div class="form-group pt-xl-4">
                    <div class="custom-control custom-switch">
                        <input type="checkbox" class="custom-control-input" id="informar_perda" <?= $bloqueio ?>>
                        <label class="custom-control-label" for="informar_perda">Informar perda no apontamento</label>
                    </div>
                    <div class="ajuda">Pede a perda ao finalizar a operação nesta célula.</div>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="card">
    <div class="card-header"><h2 class="card-title">Dispositivo conectado</h2></div>
    <div class="card-body pb-1">
        <div class="form-group">
            <div class="custom-control custom-switch">
                <input type="checkbox" class="custom-control-input" id="dispositivo" <?= $bloqueio ?>>
                <label class="custom-control-label" for="dispositivo">A célula tem um dispositivo conectado (ex.: impressora ou coletor)</label>
            </div>
        </div>
        <div class="row d-none" id="grupo_dispositivo">
            <div class="col-12 col-md-4">
                <div class="form-group">
                    <label for="dispositivo_tipo">Conexão</label>
                    <select id="dispositivo_tipo" class="form-control" <?= $bloqueio ?>>
                        <option value="IP">Rede (IP)</option>
                        <option value="SERIAL">Serial</option>
                    </select>
                </div>
            </div>
            <div class="col-12 col-md-5">
                <div class="form-group">
                    <label for="dispositivo_endereco" class="obrigatorio">Endereço</label>
                    <input type="text" class="form-control" id="dispositivo_endereco" maxlength="50" autocomplete="off" placeholder="Ex.: 192.168.0.50 ou COM1" <?= $bloqueio ?>>
                </div>
            </div>
            <div class="col-12 col-md-3" id="grupo_porta">
                <div class="form-group">
                    <label for="dispositivo_porta">Porta</label>
                    <input type="text" class="form-control" id="dispositivo_porta" maxlength="5" inputmode="numeric" autocomplete="off" placeholder="Ex.: 9100" <?= $bloqueio ?>>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="card">
    <div class="card-header"><h2 class="card-title">Impressora</h2></div>
    <div class="card-body pb-1">
        <div class="row">
            <div class="col-12 col-md-4">
                <div class="form-group">
                    <label for="impressora_tipo">Tipo</label>
                    <select id="impressora_tipo" class="form-control" <?= $bloqueio ?>>
                        <option value="LOCAL">Local</option>
                        <option value="IP">Rede (IP)</option>
                        <option value="API">API (serviço de impressão)</option>
                    </select>
                    <div class="ajuda">Impressora usada pela célula para imprimir as etiquetas.</div>
                </div>
            </div>
            <div class="col-12 col-md-4">
                <div class="form-group">
                    <label for="impressora_linguagem">Linguagem da etiqueta</label>
                    <select id="impressora_linguagem" class="form-control" <?= $bloqueio ?>>
                        <option value="ZPL">Zebra (ZPL)</option>
                        <option value="ESCPOS">Epson (ESC/POS)</option>
                        <option value="PPLA">Argox (PPLA)</option>
                    </select>
                    <div class="ajuda">Padrão da célula: quem imprime não precisa escolher. Argox OS-214: PPLA.</div>
                </div>
            </div>
            <div class="col-12 col-md-4">
                <div class="form-group">
                    <label for="impressora_endereco" id="rotulo_impressora_endereco">Endereço da impressora</label>
                    <input type="text" class="form-control" id="impressora_endereco" maxlength="100" autocomplete="off" placeholder="Ex.: nome da impressora ou 192.168.0.60" <?= $bloqueio ?>>
                    <div class="ajuda d-none" id="ajuda_impressora_endereco">As etiquetas ficam numa fila e o agente de impressão do computador local busca as pendentes desse serviço a cada minuto e imprime na impressora dele. Use o mesmo nome no .env do agente.</div>
                </div>
            </div>
        </div>
    </div>
</div>
