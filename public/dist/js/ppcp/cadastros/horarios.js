/*
 * Grade semanal do cadastro "Horários de trabalho" (PPCP > Cadastros; campos em app/Views/ppcp/cadastros/campos/horarios.php):
 * 7 dias x 3 turnos, cada turno com entrada/saída e intervalo. Usado por ./definicoes.js (extras do formulário).
 * As regras são as da API (services/ppcp/horario_trabalho.js): vazio nos dois lados = sem turno; saída menor que a
 * entrada = termina no dia seguinte (ex.: 22:00 às 06:00 = 8 horas); intervalo dentro do turno; turnos sem sobreposição.
 */

export const DIAS = [
    ["domingo", "Domingo"], ["segunda", "Segunda-feira"], ["terca", "Terça-feira"], ["quarta", "Quarta-feira"],
    ["quinta", "Quinta-feira"], ["sexta", "Sexta-feira"], ["sabado", "Sábado"],
];
const TURNOS = [1, 2, 3];
const NOMES_TURNO = { 1: "1º turno (matutino)", 2: "2º turno (vespertino)", 3: "3º turno (noturno)" };
const CAMPOS = ["entrada", "saida", "intervalo_inicio", "intervalo_fim"];
const DIA = 1440;

/** "HH:MM" -> minutos; vazio -> null; inválido -> NaN */
const minutos = (t) => {
    const texto = String(t || "").trim();
    if (!texto) return null;
    const m = /^(\d{1,2}):(\d{2})$/.exec(texto);
    return m && Number(m[1]) <= 23 && Number(m[2]) <= 59 ? Number(m[1]) * 60 + Number(m[2]) : NaN;
};
/** Completa a hora digitada: "8" -> "08:00", "800" -> "08:00", "1730" -> "17:30", "8:5" fica como está (inválida). */
function completarHora(texto) {
    const t = String(texto || "").trim().replace(/[^\d:]/g, "");
    if (/^\d{1,2}$/.test(t)) return `${t.padStart(2, "0")}:00`;
    if (/^\d{3,4}$/.test(t)) return `${t.slice(0, -2).padStart(2, "0")}:${t.slice(-2)}`;
    if (/^\d:\d{2}$/.test(t)) return `0${t}`;
    return t;
}
const hhmm = (min) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
const adiante = (a, b) => (b - a + DIA) % DIA;
/** Minutos -> "8h", "7h30" */
export const horas = (min) => (Number(min) > 0 ? `${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, "0") : ""}` : "—");

function par(inicio, fim) {
    const a = minutos(inicio);
    const b = minutos(fim);
    const vazio = (a === null && b === null) || (a === 0 && b === 0);
    return { a, b, vazio, umLado: !vazio && (a === null || b === null) };
}

/** Lê um turno da tela: { minutos, inicio, duracao, problemas: [{ campo, texto }] }. */
function lerTurno(dia, nomeDia, n, t) {
    const rotulo = `${nomeDia}, ${NOMES_TURNO[n]}`;
    const campo = (c) => `#${dia}_${n}_${c}`;
    const problemas = [];
    const turno = par(t.entrada, t.saida);
    const intervalo = par(t.intervalo_inicio, t.intervalo_fim);
    const r = { minutos: 0, inicio: null, duracao: 0, n, problemas };
    const invalidos = CAMPOS.filter((c) => Number.isNaN(minutos(t[c])));
    if (invalidos.length) {
        const nomes = { entrada: "entrada", saida: "saída", intervalo_inicio: "início do intervalo", intervalo_fim: "fim do intervalo" };
        invalidos.forEach((c) => problemas.push({ campo: campo(c), texto: `${rotulo}: ${nomes[c]} inválida (use HH:MM, de 00:00 a 23:59)` }));
        return r;
    }
    if (turno.vazio) {
        if (!intervalo.vazio) problemas.push({ campo: campo("entrada"), texto: `${rotulo}: há intervalo sem entrada e saída do turno` });
        return r;
    }
    if (turno.umLado) {
        problemas.push({ campo: campo(turno.a === null ? "entrada" : "saida"), texto: `${rotulo}: informe a entrada e a saída (ou deixe as duas vazias para não ter turno)` });
        return r;
    }
    if (turno.a === turno.b) {
        problemas.push({ campo: campo("saida"), texto: `${rotulo}: a entrada e a saída são iguais (${hhmm(turno.a)})` });
        return r;
    }
    r.inicio = turno.a;
    r.duracao = adiante(turno.a, turno.b);
    let pausa = 0;
    if (!intervalo.vazio) {
        if (intervalo.umLado) problemas.push({ campo: campo(intervalo.a === null ? "intervalo_inicio" : "intervalo_fim"), texto: `${rotulo}: informe o início e o fim do intervalo (ou deixe os dois vazios)` });
        else if (intervalo.a === intervalo.b) problemas.push({ campo: campo("intervalo_fim"), texto: `${rotulo}: o início e o fim do intervalo são iguais (${hhmm(intervalo.a)})` });
        else {
            const pa = adiante(turno.a, intervalo.a);
            const pb = adiante(turno.a, intervalo.b);
            if (pa === 0 || pa >= r.duracao || pb === 0 || pb >= r.duracao) {
                problemas.push({ campo: campo("intervalo_inicio"), texto: `${rotulo}: o intervalo ${hhmm(intervalo.a)} às ${hhmm(intervalo.b)} fica fora do turno ${hhmm(turno.a)} às ${hhmm(turno.b)}` });
            } else if (pb < pa) {
                problemas.push({ campo: campo("intervalo_fim"), texto: `${rotulo}: o intervalo está invertido (fim ${hhmm(intervalo.b)} antes do início ${hhmm(intervalo.a)})` });
            } else pausa = pb - pa;
        }
    }
    r.minutos = r.duracao - pausa;
    return r;
}

/** Valida e soma a semana: { porDia: { dia: minutos }, semana, diasTrabalhados, problemas: [{ campo, texto }] }. */
export function lerSemana(dias) {
    const problemas = [];
    const porDia = {};
    const validos = {};
    DIAS.forEach(([dia, nome]) => {
        const turnos = TURNOS.map((n) => lerTurno(dia, nome, n, (dias[dia] || [])[n - 1] || {}));
        turnos.forEach((t) => problemas.push(...t.problemas));
        validos[dia] = turnos.filter((t) => t.duracao);
        validos[dia].forEach((a, x) => validos[dia].slice(x + 1).forEach((b) => {
            if (a.inicio < b.inicio + b.duracao && b.inicio < a.inicio + a.duracao) {
                problemas.push({ campo: `#${dia}_${b.n}_entrada`, texto: `${nome}: o ${a.n}º turno e o ${b.n}º turno se sobrepõem` });
            }
        }));
        porDia[dia] = turnos.reduce((s, t) => s + t.minutos, 0);
    });
    DIAS.forEach(([dia, nome], i) => {
        const [seguinte, nomeSeguinte] = DIAS[(i + 1) % DIAS.length];
        validos[dia].forEach((a) => {
            const fim = a.inicio + a.duracao - DIA;
            if (fim <= 0) return;
            validos[seguinte].filter((b) => b.inicio < fim).forEach((b) => problemas.push({
                campo: `#${seguinte}_${b.n}_entrada`,
                texto: `${nome}: o ${a.n}º turno termina no dia seguinte e se sobrepõe ao ${b.n}º turno de ${nomeSeguinte.toLowerCase()}`,
            }));
        });
    });
    const semana = Object.values(porDia).reduce((s, m) => s + m, 0);
    return { porDia, semana, diasTrabalhados: Object.values(porDia).filter((m) => m > 0).length, problemas };
}

/* ---------- tela ---------- */

/** Valores da grade: { domingo: [{ entrada, saida, intervalo_inicio, intervalo_fim } x3], ... } */
export function coletarDias() {
    const dias = {};
    DIAS.forEach(([dia]) => {
        dias[dia] = TURNOS.map((n) => Object.fromEntries(CAMPOS.map((c) => [c, String($(`#${dia}_${n}_${c}`).val() || "").trim()])));
    });
    return dias;
}

export function preencherDias(dias = {}) {
    DIAS.forEach(([dia]) => TURNOS.forEach((n) => {
        const t = (dias[dia] || [])[n - 1] || {};
        CAMPOS.forEach((c) => $(`#${dia}_${n}_${c}`).val(t[c] || ""));
    }));
    atualizarTotais();
}

/** Total de cada dia e da semana; o dia com problema fica marcado (a lista completa aparece ao salvar). */
export function atualizarTotais() {
    const r = lerSemana(coletarDias());
    DIAS.forEach(([dia]) => {
        const problemas = r.problemas.filter((p) => p.campo.startsWith(`#${dia}_`));
        $(`#total_${dia}`).text(horas(r.porDia[dia])).toggleClass("text-muted", !r.porDia[dia]);
        $(`#alerta_${dia}`).toggleClass("d-none", !problemas.length).text(problemas.map((p) => p.texto.replace(/^[^:]+: /, "")).join(" · "));
    });
    $("#total_semana").text(horas(r.semana));
    $("#dias_semana").text(`${r.diasTrabalhados} ${r.diasTrabalhados === 1 ? "dia" : "dias"}`);
}

/** "Copiar para…": repete os turnos de um dia nos dias escolhidos (todos ou alguns). */
async function copiarDia(origem, marcarAlterado) {
    const nomeOrigem = DIAS.find(([d]) => d === origem)[1];
    const outros = DIAS.filter(([d]) => d !== origem);
    const { value: destinos } = await Swal.fire({
        title: `Copiar ${nomeOrigem.toLowerCase()} para…`,
        html: `<div class="text-left">
            <div class="custom-control custom-checkbox mb-2"><input type="checkbox" class="custom-control-input" id="copiar_todos">
                <label class="custom-control-label font-weight-bold" for="copiar_todos">Todos os outros dias</label></div>
            ${outros.map(([d, nome]) => `<div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input copiar-dia" id="copiar_${d}" value="${d}">
                <label class="custom-control-label" for="copiar_${d}">${nome}</label></div>`).join("")}
            <p class="small text-muted mt-2 mb-0">Os turnos dos dias marcados são substituídos pelos de ${nomeOrigem.toLowerCase()}.</p></div>`,
        showCancelButton: true,
        confirmButtonText: "Copiar",
        cancelButtonText: "Cancelar",
        didOpen: () => {
            $("#copiar_todos").on("change", function () { $(".copiar-dia").prop("checked", $(this).is(":checked")); });
            $(".copiar-dia").on("change", () => $("#copiar_todos").prop("checked", $(".copiar-dia:not(:checked)").length === 0));
        },
        preConfirm: () => {
            const marcados = $(".copiar-dia:checked").map((i, e) => e.value).get();
            if (!marcados.length) Swal.showValidationMessage("Marque pelo menos um dia");
            return marcados;
        },
    });
    if (!destinos || !destinos.length) return;
    destinos.forEach((d) => TURNOS.forEach((n) => CAMPOS.forEach((c) => $(`#${d}_${n}_${c}`).val($(`#${origem}_${n}_${c}`).val()))));
    atualizarTotais();
    marcarAlterado();
    toastr["success"](`Turnos de ${nomeOrigem.toLowerCase()} copiados para ${destinos.length} ${destinos.length === 1 ? "dia" : "dias"}.`);
}

/** Extras do formulário (form.js): grade semanal, totais e cópia entre dias. */
export const extrasHorario = {
    coletar: () => ({ dias: coletarDias() }),
    preencher: (r) => preencherDias(r.dias),
    validar: (d) => lerSemana(d.dias).problemas,
    iniciar({ modo, marcarAlterado }) {
        $("#grade_semanal").on("input change", ".hr-hora", atualizarTotais);
        $("#grade_semanal").on("blur", ".hr-hora", function () {
            const completa = completarHora($(this).val());
            if (completa !== $(this).val()) $(this).val(completa).trigger("change");
        });
        if (modo === "view") return;
        $("#grade_semanal").on("click", ".hr-copiar", function () { copiarDia($(this).data("dia"), marcarAlterado); });
        $("#grade_semanal").on("click", ".hr-limpar", function () {
            const dia = $(this).data("dia");
            TURNOS.forEach((n) => CAMPOS.forEach((c) => $(`#${dia}_${n}_${c}`).val("")));
            atualizarTotais();
            marcarAlterado();
        });
    },
};
