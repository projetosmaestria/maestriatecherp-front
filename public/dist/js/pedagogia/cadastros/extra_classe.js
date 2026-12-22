import { api_requisicao } from "../../helpers/api/requisicao.js";
import { abrirTelaFiltrada, tabela, escapar as esc, dataBr, moeda, base } from "../../helpers/acoes_registro.js";
import { buscarColaborador, nomeColaborador } from "../../helpers/buscas/colaborador.js";
import { horasMinutos } from "../../helpers/buscas/disciplina.js";
import { textoOcupacao, atividadeLotada } from "../../helpers/buscas/atividade_extra.js";
import { janelaChamada, janelaCertificados, abrirPauta } from "../extra_classe/janelas.js";

/*
 * Pedagogia > Atividade extra classe > Atividades (463; desktop u_cadastroextraclasse, u_consultaextraclasse): o
 * formulário com as aulas (app/Views/pedagogia/cadastros/campos/extra_classes.php), a prévia, o menu Mais ações e o
 * desenho das colunas. Decisões de 22/12/2026:
 *
 *   Ao menos uma aula (data, início, fim e sala); duas aulas não se sobrepõem.
 *   Aula de data com chamada não sai nem muda de data; sala ocupada só pede confirmação (409 precisa_confirmar, form.js).
 *   A empresa da atividade é a das salas das aulas.
 * API: /extra_classe, que confere tudo de novo.
 */

const minutos = (h) => {
    const [a, b] = String(h || "").split(":").map(Number);
    return Number.isFinite(a) && Number.isFinite(b) ? a * 60 + b : NaN;
};
const numero = (t) => {
    const s = String(t ?? "").trim();
    return s === "" ? 0 : Number(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s);
};
const br = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const dataSemana = (d) => (d ? `${dataBr(d)} (${SEMANA[new Date(`${d}T12:00:00`).getDay()]})` : "—");

export const ANDAMENTOS_EXTRA = {
    SEM_AULAS: ["Sem aulas", "badge-light border"], A_INICIAR: ["A iniciar", "badge-info"], EM_ANDAMENTO: ["Em andamento", "badge-success"],
    AULAS_ENCERRADAS: ["Aulas encerradas", "badge-warning"], CONCLUIDA: ["Concluída", "badge-secondary"],
};
export const seloAndamentoExtra = (a) => (ANDAMENTOS_EXTRA[a] ? `<span class="badge ${ANDAMENTOS_EXTRA[a][1]}">${ANDAMENTOS_EXTRA[a][0]}</span>` : "");

/* ===================== formulário ===================== */

const estado = { aulas: [], leitura: false, salas: [], responsavel: "", alterou: () => {} };

const cargaTotal = () => estado.aulas.reduce((s, a) => s + Math.max(0, (minutos(a.fim) - minutos(a.inicio)) || 0), 0);
const atualizarTotal = () => {
    $("#qtd_aulas").text(estado.aulas.length || "");
    $("#total_aulas").text(cargaTotal() ? `Carga horária ${horasMinutos(cargaTotal())}` : "");
};

function desenharAulas() {
    atualizarTotal();
    const itens = estado.aulas;
    if (!itens.length) {
        $("#lista_aulas").html(`<p class="text-muted mb-2">${estado.leitura ? "Nenhuma aula." : 'Nenhuma aula. Use "Adicionar aula".'}</p>`);
        return;
    }
    if (estado.leitura) {
        $("#lista_aulas").html(tabela([["Data"], ["Horário"], ["Sala"], ["Chamada"]], itens.map((a) => `<tr><td class="text-nowrap">${dataSemana(a.data)}</td>
            <td class="grid-numero text-nowrap">${esc(a.inicio)}–${esc(a.fim)}</td><td>${esc(a.nome_sala)}</td>
            <td>${a.com_chamada === "S" ? '<span class="badge badge-success">Feita</span>' : '<span class="grid-subtitulo">—</span>'}</td></tr>`), ""));
        return;
    }
    $("#lista_aulas").html(itens.map((a, i) => {
        const presa = a.com_chamada === "S";
        // Sala inativa (ou de outra empresa) só aparece na aula que já a usa
        const salas = estado.salas.filter((s) => s.ativo !== "N" || String(s.valor) === String(a.sala));
        if (a.sala && !salas.some((s) => String(s.valor) === String(a.sala))) salas.push({ valor: a.sala, texto: a.nome_sala || `Sala ${a.sala}` });
        return `
        <div class="border rounded p-2 mb-2 linha-aula" data-indice="${i}">
            <div class="form-row align-items-end">
                <div class="form-group col-12 col-md-3 mb-2">
                    <label class="small mb-1" for="a_data_${i}">Data${presa ? ' <span class="badge badge-success">com chamada</span>' : ""}</label>
                    <input type="date" id="a_data_${i}" class="form-control a-campo" data-campo="data" value="${esc(a.data)}"${presa ? ' disabled title="Aula com chamada: a data não muda"' : ""}>
                </div>
                <div class="form-group col-6 col-md-2 mb-2">
                    <label class="small mb-1" for="a_inicio_${i}">Início</label>
                    <input type="time" id="a_inicio_${i}" class="form-control a-campo" data-campo="inicio" value="${esc(a.inicio)}">
                </div>
                <div class="form-group col-6 col-md-2 mb-2">
                    <label class="small mb-1" for="a_fim_${i}">Fim</label>
                    <input type="time" id="a_fim_${i}" class="form-control a-campo" data-campo="fim" value="${esc(a.fim)}">
                </div>
                <div class="form-group col mb-2">
                    <label class="small mb-1" for="a_sala_${i}">Sala</label>
                    <select id="a_sala_${i}" class="form-control a-campo" data-campo="sala"><option value="">Escolha</option>${salas.map((s) => `<option value="${esc(s.valor)}"${String(s.valor) === String(a.sala) ? " selected" : ""}>${esc(s.texto)}${s.ativo === "N" ? " (inativa)" : ""}</option>`).join("")}</select>
                </div>
                <div class="form-group col-auto mb-2">
                    <button type="button" class="btn btn-light border text-danger a-remover" ${presa ? 'disabled title="Aula com chamada não pode ser removida"' : 'title="Remover a aula"'}><i class="fas fa-times"></i></button>
                </div>
            </div>
        </div>`;
    }).join(""));
}

export const extrasAtividade = {
    iniciar({ modo, marcarAlterado, opcoes }) {
        estado.leitura = modo === "view";
        estado.alterou = marcarAlterado;
        estado.salas = (opcoes && opcoes.salas) || [];
        if (estado.leitura) return;
        $("#btn_buscar_responsavel, #responsavel_texto").on("click", () => buscarColaborador({
            titulo: "Responsável pela atividade",
            aoSelecionar: (r) => {
                estado.responsavel = String(r.codigo);
                $("#responsavel_texto").val(`${r.codigo} - ${nomeColaborador(r)}`).removeClass("is-invalid");
                marcarAlterado();
            },
        }));
        $("#valor").on("blur", function () {
            const v = numero(this.value);
            if (String(this.value).trim() && Number.isFinite(v)) this.value = br(v);
        });
        $("#btn_adicionar_aula").on("click", () => {
            // A aula nova começa com o horário e a sala da anterior: só falta a data
            const u = estado.aulas[estado.aulas.length - 1];
            estado.aulas.push({ codigo: 0, data: "", inicio: u ? u.inicio : "", fim: u ? u.fim : "", sala: u ? u.sala : "", nome_sala: u ? u.nome_sala : "", com_chamada: "N" });
            desenharAulas();
            marcarAlterado();
            $(`#a_data_${estado.aulas.length - 1}`).trigger("focus");
        });
        $("#lista_aulas")
            .on("change input", ".a-campo", function () {
                estado.aulas[$(this).closest(".linha-aula").data("indice")][$(this).data("campo")] = String($(this).val() || "");
                atualizarTotal();
            })
            .on("click", ".a-remover", function () {
                estado.aulas.splice($(this).closest(".linha-aula").data("indice"), 1);
                desenharAulas();
                marcarAlterado();
            });
    },
    coletar: () => ({
        responsavel: estado.responsavel,
        aulas: estado.aulas.map((a) => ({ codigo: a.codigo || 0, data: a.data, inicio: a.inicio, fim: a.fim, sala: a.sala })),
    }),
    preencher(r) {
        estado.responsavel = Number(r.responsavel) ? String(r.responsavel) : "";
        $("#responsavel_texto").val(estado.responsavel ? `${r.responsavel} - ${r.nome_responsavel || "Colaborador"}` : "");
        if (r.codigo) $("#valor").val(br(r.valor));
        estado.aulas = (r.aulas || []).map((a) => ({ ...a, sala: String(a.sala || "") }));
        desenharAulas();
        if (!r.codigo) return;
        $("#resumo_atividade").removeClass("d-none");
        $("#res_matriculas").text(textoOcupacao(r));
        $("#res_chamadas").text(r.qtd_chamadas);
        $("#res_proxima").text(r.proxima_aula ? dataSemana(r.proxima_aula) : "—");
    },
    validar(d) {
        const p = [];
        const v = numero(d.valor);
        if (!(v >= 0 && v <= 9999999999.99)) p.push({ campo: "#valor", texto: "Valor: número de 0 a 9.999.999.999,99" });
        if (!d.aulas.length) p.push({ campo: "#btn_adicionar_aula", texto: "Ao menos uma aula" });
        d.aulas.forEach((a, i) => {
            const faltam = [["data", "data"], ["inicio", "início"], ["fim", "fim"], ["sala", "sala"]].filter(([c]) => !a[c]);
            if (faltam.length) p.push({ campo: `#a_${faltam[0][0]}_${i}`, texto: `Aula ${i + 1}: informe ${faltam.map((f) => f[1]).join(", ")}` });
            else if (minutos(a.fim) <= minutos(a.inicio)) p.push({ campo: `#a_fim_${i}`, texto: `Aula ${i + 1}: o fim deve ser depois do início` });
            else if (d.aulas.slice(0, i).some((o) => o.data === a.data && minutos(o.inicio) < minutos(a.fim) && minutos(o.fim) > minutos(a.inicio))) {
                p.push({ campo: `#a_inicio_${i}`, texto: `Aula ${i + 1}: sobrepõe outra aula da atividade em ${dataBr(a.data)}` });
            }
        });
        return p;
    },
};

/* ===================== listagem ===================== */

export const DESENHOS_ATIVIDADE = {
    ocupacao: (c, r) => {
        const cap = Number(r.capacidade) || 0;
        return `<span class="grid-numero">${Number(r.qtd_matriculas) || 0}${cap ? ` / ${cap}` : ""}</span>${atividadeLotada(r) ? ' <span class="badge badge-warning">Lotada</span>' : ""}`;
    },
    andamento_extra: (c, r) => seloAndamentoExtra(r[c.dado]) || '<span class="grid-subtitulo">—</span>',
    percentual: (c, r) => (r[c.dado] === null || r[c.dado] === undefined || r[c.dado] === "" ? '<span class="grid-subtitulo">—</span>'
        : `<span class="grid-numero">${Number(r[c.dado]).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%</span>`),
};

export async function carregarResumoAtividade(codigo) {
    const r = await api_requisicao("GET", `/extra_classe/${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const linha = (rotulo, valor) => `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`;
const indicador = (titulo, valor, alerta) => `<div class="pd-indicador${alerta ? " alerta" : ""}"><small>${titulo}</small><strong>${valor}</strong></div>`;

export function desenharResumoAtividade(d) {
    const alunos = d.matriculas || [];
    const cap = Number(d.capacidade) || 0;
    const corpo = `
        <section class="pd-secao"><div class="pd-indicadores">
            ${indicador("Matrículas ativas", `${d.qtd_matriculas}${cap ? ` / ${cap}` : ""}`, atividadeLotada(d))}
            ${indicador("Presença", d.perc_presenca === null ? "—" : `${Number(d.perc_presenca).toLocaleString("pt-BR")}%`)}
            ${indicador("Carga horária", horasMinutos(d.carga_minutos))}
            ${indicador("Aulas com chamada", d.qtd_chamadas)}
        </div></section>
        <section class="pd-secao"><h3>Atividade</h3>
            ${linha("Tipo", esc(d.nome_tipo || "—"))}
            ${linha("Responsável", esc(d.nome_responsavel || "—"))}
            ${linha("Empresa", esc(d.nome_empresa || "—"))}
            ${linha("Valor", moeda(d.valor))}
        </section>
        <section class="pd-secao"><h3>Próximas aulas</h3>
            ${(d.proximas || []).map((a) => linha(dataSemana(a.data), `${esc(a.inicio)}–${esc(a.fim)}<div class="grid-subtitulo">${esc(a.nome_sala)}</div>`)).join("") || '<p class="text-muted small mb-0">Nenhuma aula de hoje em diante.</p>'}
        </section>
        <section class="pd-secao"><h3>Matriculados</h3>
            ${alunos.slice(0, 30).map((m) => `<div class="pd-linha pd-linha-item"><span>${esc(m.nome || `Matrícula ${m.matricula}`)}</span><span>${m.presencas + m.faltas ? `${m.presencas} de ${m.presencas + m.faltas}` : "—"}</span></div>`).join("") || '<p class="text-muted small mb-0">Ninguém matriculado.</p>'}
            ${alunos.length > 30 ? `<p class="text-muted small mb-0">E mais ${Number(d.qtd_matriculas) - 30}. Veja todos em Mais ações &gt; Matrículas da atividade.</p>` : ""}
        </section>
        ${d.obs ? `<section class="pd-secao"><h3>Observações</h3><p class="mb-0" style="white-space:pre-line">${esc(d.obs)}</p></section>` : ""}`;
    return {
        titulo: `${esc(d.descricao)} ${seloAndamentoExtra(d.andamento)}${d.ativo === "N" ? ' <span class="badge badge-secondary">Inativa</span>' : ""}`,
        subtitulo: `Atividade ${esc(d.codigo)}`,
        corpo,
    };
}

export const MAIS_ACOES_ATIVIDADE = (r) => {
    const fechada = r.concluido === "S" ? "A atividade está concluída e não aceita matrículas." : r.ativo === "N" ? "A atividade está inativa e não aceita matrículas." : "";
    const semAula = Number(r.qtd_aulas) ? "" : "A atividade ainda não tem aulas.";
    return [
        ["Atividade", [
            ["matricular", "fa-user-plus", "Matricular", fechada ? { indisponivel: fechada } : {}],
            ["chamada", "fa-clipboard-check", "Fazer chamada", semAula ? { indisponivel: semAula } : {}],
            ["matriculas", "fa-id-card", "Matrículas da atividade"]]],
        ["Imprimir", [["pauta", "fa-clipboard-list", "Pauta de chamada (PDF)"], ["certificados", "fa-award", "Certificados (PDF)"]]],
    ];
};

export function acaoAtividade(acao, r, { recarregar } = {}) {
    if (acao === "matricular") location.href = `${base()}/pedagogia/cadastros/extra_matriculas/create?atividade=${encodeURIComponent(r.codigo)}`;
    else if (acao === "chamada") janelaChamada(r, recarregar);
    else if (acao === "pauta") abrirPauta(r.codigo);
    else if (acao === "certificados") janelaCertificados(r);
    else if (acao === "matriculas") {
        abrirTelaFiltrada({
            chave: "pedagogia_extra_matriculas", rota: "pedagogia/cadastros/extra_matriculas", condicao: null,
            filtros: { texto: "", atividade: String(r.codigo), tipo: "", concluido: "", ativo: "" },
        });
    }
}
