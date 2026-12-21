import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { buscarColaborador, nomeColaborador } from "../../helpers/buscas/colaborador.js";
import { janela, consultar, falhou, tabela } from "../../helpers/acoes_registro.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { seloSituacao, pautaDaTurma, excluirChamada, finalizarDisciplina, rotaChamada, duracao } from "../cadastros/pauta.js";

/*
 * Chamada da aula (Pedagogia > Pautas de chamada; desktop u_cadastropauta e u_cadastropautareposicao). Uma tela para os
 * três momentos, pensada para o celular do professor:
 *   - aula prevista: lançar a chamada (1059.02) — presença de cada aluno, conteúdos dados, diário de classe, presença
 *     de quem veio repor aula nesta turma no dia e, opcionalmente, finalizar a disciplina (1059.04);
 *   - aula lançada: ver a chamada com as ações por aluno (justificar falta 1059.05, reposição 1059.06, observação no
 *     histórico do aluno 001.19, histórico de status do contrato), excluir a chamada (180.01) ou alterar (181.01).
 * Mudar a data da aula exige 183.01; trocar o professor, uma justificativa. A API confere tudo de novo (422 com a lista)
 * e refaz faltas seguidas, evasão e status dos contratos (falta justificada não conta; reposição com presença vale presença).
 * API: GET /pauta/:id/lancamento, PUT/DELETE /pauta/:id/chamada e as ações de /pauta (pauta_acoes.js).
 */

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const dataBr = (v) => (v ? String(v).slice(0, 10).split("-").reverse().join("/") : "");
const base = () => window.base_url || "";
const DIAS = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
const diaSemana = (d) => (d ? DIAS[new Date(`${String(d).slice(0, 10)}T12:00:00`).getDay()] || "" : "");
const LISTAGEM = () => `${base()}/pedagogia/cadastros/pautas`;
const corStatus = (cor) => {
    const n = Number(cor) || 0;
    return n > 0 && n !== 16777215 ? `#${[n & 255, (n >> 8) & 255, (n >> 16) & 255].map((x) => x.toString(16).padStart(2, "0")).join("")}` : "";
};

const $tela = $("#tela_chamada");
const ID = Number($tela.data("id"));
const estado = {
    dados: null, edicao: false, alterou: false, professor: null,
    marcas: new Map(), // contrato -> 'S' | 'N'
    reposicoes: new Map(), // reposição -> 'S' | 'N' | ''
};

/* ===================== carregar e desenhar ===================== */

async function carregar() {
    const r = await api_requisicao("GET", `/pauta/${ID}/lancamento`);
    if (!r.ok) {
        $("#subtitulo_aula").text("");
        $("#aviso_chamada").html(`<div class="alert alert-warning">${r.status === 403 ? r.mensagem : esc(r.mensagem || "Não foi possível carregar a aula agora. Tente novamente.")}</div>
            <a href="${LISTAGEM()}" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>`);
        return;
    }
    const d = r.dados;
    estado.dados = d;
    const lancada = d.aula.situacao === "LANCADA";
    const querAlterar = Number($tela.data("alterar")) === 1;
    const acao = lancada ? "alterar" : "lancar";
    // Edição: aula prevista (lançar) ou lançada com ?alterar=1; sem a permissão, fica só a leitura com o aviso
    estado.edicao = (!lancada || querAlterar) && d.aula.disciplina_finalizada !== "S" && !avisoPermissao(acao);
    if ((!lancada || querAlterar) && avisoPermissao(acao)) {
        $("#aviso_chamada").html(`<div class="alert alert-warning">${avisoPermissao(acao)}</div>`);
    } else if ((!lancada || querAlterar) && d.aula.disciplina_finalizada === "S") {
        $("#aviso_chamada").html(`<div class="alert alert-info">A disciplina <b>${esc(d.aula.nome_disciplina)}</b> está finalizada nesta turma: estorne a finalização para ${lancada ? "alterar" : "lançar"} a chamada.</div>`);
    } else if (!lancada && d.aula.data > d.hoje) {
        $("#aviso_chamada").html(`<div class="alert alert-light border">Esta aula é em <b>${dataBr(d.aula.data)}</b>. A chamada pode ser lançada no dia da aula ou depois${avisoPermissao("data") ? "" : " (ou mude a data, se a aula foi dada antes)"}.</div>`);
    }

    estado.professor = { codigo: d.aula.professor, nome: d.aula.nome_professor };
    estado.marcas = new Map(d.alunos.filter((a) => a.presente).map((a) => [Number(a.contrato), a.presente]));
    estado.reposicoes = new Map((d.reposicoes || []).map((x) => [Number(x.reposicao), x.presente || ""]));

    $("#selo_situacao").html(seloSituacao(d.aula));
    $("#subtitulo_aula").text([d.aula.nome_turma, d.aula.nome_disciplina, d.aula.nome_curso].filter(Boolean).join(" · "));
    $("#data_aula").val(d.aula.data || "").attr("max", d.hoje).prop("disabled", !estado.edicao || !!avisoPermissao("data"));
    $("#ajuda_data").text(estado.edicao && avisoPermissao("data") ? "Mudar a data exige a permissão 183.01." : diaSemana(d.aula.data));
    $("#horario_aula").text(`${d.aula.hora || "—"}${duracao(d.aula.tempo) ? ` · ${duracao(d.aula.tempo)}` : ""}`);
    $("#sala_aula").text(d.aula.sala || "—");
    $("#professor_nome").val(d.aula.nome_professor || "");
    $("#btn_professor").prop("disabled", !estado.edicao);
    $("#justificativa_professor").val(d.aula.justificativa_professor || "").prop("readonly", !estado.edicao);
    $("#grupo_justificativa").toggleClass("d-none", !d.aula.justificativa_professor);
    $("#diario").val(d.aula.diario || "").prop("readonly", !estado.edicao);
    $("#nome_disciplina_finalizar").text(d.aula.nome_disciplina);
    $(".edicao-chamada").toggleClass("d-none", !estado.edicao);
    $("#card_finalizar").toggleClass("d-none", !estado.edicao || !!avisoPermissao("finalizar"));

    desenharAlunos();
    desenharReposicoes();
    desenharConteudos();
    desenharBarra();
    $("#form-chamada").removeClass("d-none");
    if (lancada) iniciarHistorico({ tabela: "pauta", registroId: ID });
}

function contar() {
    const alunos = estado.dados.alunos;
    const p = alunos.filter((a) => estado.marcas.get(Number(a.contrato)) === "S").length;
    const f = alunos.filter((a) => estado.marcas.get(Number(a.contrato)) === "N").length;
    const sem = alunos.length - p - f;
    $("#contagem_alunos").text(`${alunos.length} · ${p} presente(s) · ${f} falta(s)${sem && estado.edicao ? ` · ${sem} sem marcar` : ""}`);
}

function seloStatus(a) {
    if (!a.nome_status) return "";
    const cor = corStatus(a.cor_status);
    return `<span class="badge badge-light border">${cor ? `<i class="fas fa-circle mr-1" style="color:${cor};font-size:.6em;vertical-align:middle"></i>` : ""}${esc(a.nome_status)}</span>`;
}

function detalheReposicao(a) {
    if (!a.reposicao) return a.com_reposicao === "S" ? "Reposição agendada" : "";
    const onde = a.tipo_reposicao === "OUTRA_TURMA" ? `na turma ${a.turma_reposicao}` : "em dia especial";
    const presenca = a.presente_reposicao === "S" ? " · veio à reposição" : a.presente_reposicao === "N" ? " · faltou à reposição" : "";
    return `Reposição ${onde} em ${dataBr(a.data_reposicao)} ${a.hora_reposicao || ""}${presenca}`;
}

function marcaLeitura(a) {
    if (a.presente === "S") return '<span class="badge badge-success marca-chamada" title="Presente">P</span>';
    if (a.justificada === "S") return '<span class="badge badge-info marca-chamada" title="Falta justificada">J</span>';
    if (a.com_reposicao === "S") return `<span class="badge ${a.presente_reposicao === "S" ? "badge-success" : "badge-warning"} marca-chamada" title="Falta com reposição">R</span>`;
    return '<span class="badge badge-danger marca-chamada" title="Falta">F</span>';
}

function botoesMarca(chave, valor, travado) {
    const titulo = travado ? ' title="Falta com reposição agendada: exclua a reposição para mudar a presença"' : "";
    return `<div class="btn-group btn-group-toggle chamada-marca" role="group" aria-label="Presença"${titulo}>
        <button type="button" class="btn ${valor === "S" ? "btn-success" : "btn-outline-success"}" data-marca="S" data-chave="${chave}" aria-pressed="${valor === "S"}"${travado ? " disabled" : ""}>P</button>
        <button type="button" class="btn ${valor === "N" ? "btn-danger" : "btn-outline-danger"}" data-marca="N" data-chave="${chave}" aria-pressed="${valor === "N"}"${travado ? " disabled" : ""}>F</button>
    </div>`;
}

function desenharAlunos() {
    const alunos = estado.dados.alunos;
    if (!alunos.length) {
        $("#lista_alunos").html(`<li class="p-3 text-muted">Nenhum aluno entra na chamada desta aula: confira os alunos da turma (contratos ativos na data da aula, com status que aparece na pauta).</li>`);
        contar();
        return;
    }
    $("#lista_alunos").html(alunos.map((a) => {
        const valor = estado.marcas.get(Number(a.contrato)) || "";
        const detalhes = [
            `Contrato ${esc(a.contrato)}`,
            a.novo === "S" ? '<span class="text-primary">entrou na turma depois do lançamento</span>' : "",
            Number(a.faltas_consecutivas) > 1 ? `<span class="text-danger">${a.faltas_consecutivas} faltas seguidas</span>` : "",
            a.justificada === "S" ? `Justificada: ${esc(a.justificativa)}` : "",
            esc(detalheReposicao(a)),
        ].filter(Boolean).join(" · ");
        const direita = estado.edicao
            ? botoesMarca(a.contrato, valor, a.com_reposicao === "S" && a.novo !== "S")
            : `${marcaLeitura(a)} ${menuAluno(a)}`;
        return `<li class="chamada-linha" data-contrato="${esc(a.contrato)}">
            <div class="chamada-nome"><div class="grid-titulo">${esc(a.nome)} ${seloStatus(a)}</div><div class="grid-subtitulo">${detalhes}</div></div>
            <div class="chamada-acoes">${direita}</div>
        </li>`;
    }).join(""));
    contar();
}

function desenharReposicoes() {
    const lista = estado.dados.reposicoes || [];
    $("#card_reposicoes").toggleClass("d-none", !lista.length);
    $("#lista_reposicoes").html(lista.map((x) => {
        const valor = estado.reposicoes.get(Number(x.reposicao)) || "";
        const leitura = valor === "S" ? '<span class="badge badge-success marca-chamada">P</span>' : valor === "N" ? '<span class="badge badge-danger marca-chamada">F</span>' : '<span class="badge badge-light border">Sem registro</span>';
        return `<li class="chamada-linha">
            <div class="chamada-nome"><div class="grid-titulo">${esc(x.nome)}</div>
                <div class="grid-subtitulo">Repõe a aula de ${dataBr(x.data_aula_perdida)} (${esc(x.disciplina)}) da turma ${esc(x.turma_origem)} · contrato ${esc(x.contrato)}</div></div>
            <div class="chamada-acoes">${estado.edicao ? botoesMarca(`r${x.reposicao}`, valor, false) : leitura}</div>
        </li>`;
    }).join(""));
}

function desenharConteudos() {
    const conteudos = estado.dados.conteudos || [];
    if (!conteudos.length) {
        $("#lista_conteudos").html('<p class="text-muted mb-0">A disciplina não tem aulas e conteúdos cadastrados: use o diário de classe.</p>');
        $("#contagem_conteudos").text("");
        return;
    }
    const grupos = new Map();
    conteudos.forEach((c) => {
        if (!grupos.has(c.aula)) grupos.set(c.aula, { nome: c.nome_aula, itens: [] });
        grupos.get(c.aula).itens.push(c);
    });
    $("#lista_conteudos").html([...grupos.values()].map((g) => `<div class="mb-2"><div class="font-weight-bold small text-muted">${esc(g.nome)}</div>
        ${g.itens.map((c) => `<div class="custom-control custom-checkbox">
            <input type="checkbox" class="custom-control-input conteudo" id="conteudo_${c.codigo}" value="${c.codigo}"${c.nesta === "S" ? " checked" : ""}${estado.edicao ? "" : " disabled"}>
            <label class="custom-control-label" for="conteudo_${c.codigo}">${esc(c.descricao)}${c.dado_em ? ` <small class="text-muted">· já dado em ${dataBr(c.dado_em)}</small>` : ""}</label>
        </div>`).join("")}</div>`).join(""));
    const marcados = () => $(".conteudo:checked").length;
    $("#contagem_conteudos").text(`${marcados()} de ${conteudos.length}`);
    $("#lista_conteudos").off("change").on("change", ".conteudo", () => {
        $("#contagem_conteudos").text(`${marcados()} de ${conteudos.length}`);
        estado.alterou = true;
    });
}

function desenharBarra() {
    const a = estado.dados.aula;
    const lancada = a.situacao === "LANCADA";
    let html;
    if (estado.edicao) {
        html = `<a href="${lancada ? rotaChamada(ID) : LISTAGEM()}" class="btn btn-outline-secondary" id="btn_cancelar">Cancelar</a>
            <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> ${lancada ? "Salvar alterações" : "Salvar chamada"}</button>`;
    } else if (lancada) {
        const sem = (acao) => (avisoPermissao(acao) ? `data-sem-permissao="${esc(avisoPermissao(acao))}"` : "");
        html = `<a href="${LISTAGEM()}" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
            <button type="button" class="btn btn-outline-danger" id="btn_excluir_chamada" ${sem("excluir")}${a.disciplina_finalizada === "S" ? " disabled title=\"Disciplina finalizada\"" : ""}><i class="fas fa-eraser mr-1"></i> Excluir chamada</button>
            <button type="button" class="btn btn-outline-secondary" id="btn_finalizar" ${sem("finalizar")}><i class="fas ${a.disciplina_finalizada === "S" ? "fa-undo" : "fa-flag-checkered"} mr-1"></i> ${a.disciplina_finalizada === "S" ? "Estornar finalização" : "Finalizar disciplina"}</button>
            <a ${avisoPermissao("alterar") ? `href="#" data-sem-permissao="${esc(avisoPermissao("alterar"))}"` : `href="${rotaChamada(ID, true)}"`} class="btn btn-primary${a.disciplina_finalizada === "S" ? " disabled" : ""}"><i class="fas fa-pen mr-1"></i> Alterar</a>`;
    } else {
        html = `<a href="${LISTAGEM()}" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>`;
    }
    $("#barra_acoes").html(html);
}

/* ===================== edição ===================== */

function marcar(chave, valor) {
    if (String(chave).startsWith("r")) estado.reposicoes.set(Number(String(chave).slice(1)), valor);
    else estado.marcas.set(Number(chave), valor);
    estado.alterou = true;
    const $grupo = $(`.chamada-marca [data-chave="${chave}"]`).closest(".chamada-marca");
    $grupo.find("[data-marca=S]").toggleClass("btn-success", valor === "S").toggleClass("btn-outline-success", valor !== "S").attr("aria-pressed", valor === "S");
    $grupo.find("[data-marca=N]").toggleClass("btn-danger", valor === "N").toggleClass("btn-outline-danger", valor !== "N").attr("aria-pressed", valor === "N");
    contar();
}

function trocarProfessor() {
    buscarColaborador({
        titulo: "Professor desta aula",
        aoSelecionar: (c) => {
            estado.professor = { codigo: Number(c.codigo), nome: nomeColaborador(c) };
            $("#professor_nome").val(estado.professor.nome);
            const trocou = estado.professor.codigo !== Number(estado.dados.aula.professor);
            $("#grupo_justificativa").toggleClass("d-none", !trocou);
            if (trocou) $("#justificativa_professor").trigger("focus");
            estado.alterou = true;
        },
    });
}

async function salvar() {
    const a = estado.dados.aula;
    const pendentes = [];
    let foco = null;
    const data = $("#data_aula").val();
    if (!data) { pendentes.push("Data da aula"); foco = foco || "#data_aula"; }
    else if (data > estado.dados.hoje) { pendentes.push("A data da aula não pode ser depois de hoje"); foco = foco || "#data_aula"; }
    const trocou = Number(estado.professor.codigo) !== Number(a.professor);
    const justificativa = $("#justificativa_professor").val().trim();
    if (trocou && !justificativa) { pendentes.push("Justificativa da troca de professor"); foco = foco || "#justificativa_professor"; }
    const semMarca = estado.dados.alunos.filter((x) => !estado.marcas.get(Number(x.contrato)));
    if (semMarca.length) {
        pendentes.push(`Presença ou falta de ${semMarca.length} aluno(s): ${semMarca.slice(0, 4).map((x) => x.nome).join(", ")}${semMarca.length > 4 ? "…" : ""}`);
        foco = foco || `.chamada-linha[data-contrato="${semMarca[0].contrato}"] button`;
    }
    const conteudos = $(".conteudo:checked").map((i, el) => Number(el.value)).get();
    const diario = $("#diario").val().trim();
    if (!conteudos.length && !diario) { pendentes.push("Conteúdos dados ou diário de classe"); foco = foco || "#diario"; }
    if (pendentes.length) {
        await Swal.fire({ icon: "warning", title: "Falta preencher", html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>` });
        if (foco) $(foco).first().trigger("focus");
        return;
    }
    const corpo = {
        data, professor: estado.professor.codigo, justificativa_professor: trocou ? justificativa : "", diario,
        presencas: estado.dados.alunos.map((x) => ({ contrato: x.contrato, presente: estado.marcas.get(Number(x.contrato)) })),
        conteudos,
        reposicoes: [...estado.reposicoes.entries()].filter(([, v]) => v).map(([reposicao, presente]) => ({ reposicao, presente })),
        finalizar_disciplina: $("#finalizar_disciplina").is(":checked"),
        apagar_previstas: $("#apagar_previstas").is(":checked"),
    };
    $("#btn_salvar").prop("disabled", true);
    const r = await api_requisicao("PUT", `/pauta/${ID}/chamada`, corpo);
    $("#btn_salvar").prop("disabled", false);
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível salvar a chamada");
        return;
    }
    estado.alterou = false;
    const mudancas = (r.dados && r.dados.mudancas_status) || [];
    const turma = r.dados && r.dados.status_turma;
    if (mudancas.length || turma) {
        await Swal.fire({
            icon: "success", title: r.mensagem,
            html: `${mudancas.length ? `<p class="mb-1">Status dos contratos atualizado pela chamada:</p><ul class="text-left">${mudancas.map((m) => `<li>${esc(m.nome)} (contrato ${esc(m.contrato)}): ${esc(m.nome_de || "—")} → <b>${esc(m.nome_para)}</b></li>`).join("")}</ul>` : ""}
                ${turma ? `<p class="mb-0">Status da turma: <b>${esc(turma.nome || turma.para)}</b>.</p>` : ""}`,
        });
    } else {
        toastr.success(r.mensagem || "Chamada salva.");
    }
    location.href = rotaChamada(ID);
}

/* ===================== ações por aluno (chamada lançada) ===================== */

function menuAluno(a) {
    const itens = [];
    const item = (acao, icone, texto, permissao) => {
        const aviso = permissao ? avisoPermissao(permissao) : "";
        itens.push(`<a class="dropdown-item" href="#" ${aviso ? `data-sem-permissao="${esc(aviso)}"` : `data-acao-aluno="${acao}" data-controle="${esc(a.controle)}"`}><i class="fas ${icone} fa-fw mr-2"></i>${texto}</a>`);
    };
    const falta = a.presente !== "S";
    if (falta && a.com_reposicao !== "S") {
        if (a.justificada === "S") item("retirar-justificativa", "fa-times-circle", "Retirar justificativa", "justificar");
        else item("justificar", "fa-file-medical", "Justificar falta", "justificar");
        if (a.justificada !== "S") item("agendar-reposicao", "fa-calendar-plus", "Agendar reposição", "reposicao");
    }
    if (a.reposicao) {
        item("presenca-reposicao", "fa-user-check", "Presença na reposição", "reposicao");
        item("guia", "fa-print", "Guia de reposição", "");
        item("excluir-reposicao", "fa-calendar-times", "Excluir reposição", "reposicao");
    }
    if (itens.length) itens.push('<div class="dropdown-divider"></div>');
    item("observacao", "fa-comment-medical", "Observação no histórico do aluno", "obs-incluir");
    item("status-contrato", "fa-history", "Histórico de status do contrato", "");
    return `<div class="btn-group"><button type="button" class="btn btn-sm btn-light border dropdown-toggle" data-toggle="dropdown" data-boundary="window" aria-expanded="false" title="Ações do aluno"><i class="fas fa-ellipsis-h"></i><span class="sr-only">Ações do aluno</span></button>
        <div class="dropdown-menu dropdown-menu-right">${itens.join("")}</div></div>`;
}

const alunoDe = (controle) => estado.dados.alunos.find((x) => String(x.controle) === String(controle));
const recarregar = () => carregar();

async function chamar(metodo, url, corpo, titulo) {
    const r = await api_requisicao(metodo, url, corpo);
    if (!r.ok) {
        avisarErroApi(r, titulo);
        return null;
    }
    const m = r.dados && r.dados.mudanca_status;
    toastr.success(`${r.mensagem}${m ? ` Status do contrato: ${m.nome_para}.` : ""}`);
    await recarregar();
    return r;
}

async function justificar(a) {
    const { isConfirmed, value } = await Swal.fire({
        title: "Justificar falta", input: "text", inputLabel: `${a.nome} — a falta justificada não conta para as faltas seguidas nem para o status do contrato`,
        inputAttributes: { maxlength: 100 }, inputPlaceholder: "Ex.: atestado médico", showCancelButton: true, confirmButtonText: "Justificar", cancelButtonText: "Cancelar",
        inputValidator: (v) => (!String(v || "").trim() ? "Escreva a justificativa" : undefined),
    });
    if (isConfirmed) await chamar("PUT", `/pauta/${ID}/chamada/${a.controle}/justificativa`, { justificativa: value.trim() }, "Não foi possível justificar a falta");
}

async function agendarReposicao(a) {
    const $m = janela("Agendar reposição", esc(`${a.nome} · aula de ${dataBr(estado.dados.aula.data)} (${estado.dados.aula.nome_disciplina})`), "");
    let onde;
    try {
        onde = await consultar(`/pauta/${ID}/turmas_reposicao`);
    } catch (e) {
        falhou($m, e);
        return;
    }
    const turmas = onde.turmas || [];
    const salas = onde.salas || [];
    let professor = null;
    $m.find(".modal-body").html(`
        <div class="form-group">
            <label class="obrigatorio">Onde repor</label>
            <select id="rep_tipo" class="form-control" data-segmentos>
                <option value="OUTRA_TURMA">Em outra turma</option>
                <option value="DIA_ESPECIAL">Em um dia especial</option>
            </select>
        </div>
        <div class="form-group" id="rep_grupo_turma">
            <label for="rep_turma" class="obrigatorio">Turma</label>
            <select id="rep_turma" class="form-control"><option value="">Escolha</option>${turmas.map((t) => `<option value="${t.valor}" data-proxima="${t.proxima_aula || ""}">${esc(t.texto)}${t.dias ? ` · ${esc(t.dias.toLowerCase())}` : ""}${t.proxima_aula ? ` · próxima aula da disciplina ${dataBr(t.proxima_aula)}` : ""}</option>`).join("")}</select>
            <small class="ajuda">Turmas do mesmo curso. Professor, sala e horário vêm do horário da turma no dia, se você não escolher.</small>
        </div>
        <div class="form-row">
            <div class="form-group col-12 col-sm-4"><label for="rep_data" class="obrigatorio">Data</label><input type="date" id="rep_data" class="form-control"></div>
            <div class="form-group col-6 col-sm-4"><label for="rep_inicio" class="rep-hora-obrig">Início</label><input type="time" id="rep_inicio" class="form-control"></div>
            <div class="form-group col-6 col-sm-4"><label for="rep_fim" class="rep-hora-obrig">Fim</label><input type="time" id="rep_fim" class="form-control"></div>
        </div>
        <div class="form-row">
            <div class="form-group col-12 col-sm-6"><label class="rep-hora-obrig">Professor</label>
                <div class="input-group"><input type="text" id="rep_professor" class="form-control" readonly placeholder="Do horário da turma">
                <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="rep_btn_professor"><i class="fas fa-search"></i></button></div></div></div>
            <div class="form-group col-12 col-sm-6"><label for="rep_sala" class="rep-hora-obrig">Sala</label>
                <select id="rep_sala" class="form-control"><option value="">Do horário da turma</option>${salas.map((s) => `<option value="${s.valor}">${esc(s.texto)}</option>`).join("")}</select></div>
        </div>
        <div class="form-group"><label for="rep_justificativa">Observação</label><textarea id="rep_justificativa" class="form-control" rows="2" maxlength="5000"></textarea></div>`);
    if (window.iniciarSegmentos) window.iniciarSegmentos($m[0]);
    const ajustarTipo = () => {
        const especial = $m.find("#rep_tipo").val() === "DIA_ESPECIAL";
        $m.find("#rep_grupo_turma").toggleClass("d-none", especial);
        $m.find(".rep-hora-obrig").toggleClass("obrigatorio", especial);
        $m.find("#rep_professor").attr("placeholder", especial ? "Escolha" : "Do horário da turma");
        $m.find("#rep_sala option:first").text(especial ? "Escolha" : "Do horário da turma");
    };
    $m.find("#rep_tipo").on("change", ajustarTipo);
    ajustarTipo();
    $m.find("#rep_turma").on("change", function () {
        const proxima = $(this).find("option:selected").data("proxima");
        if (proxima && !$m.find("#rep_data").val()) $m.find("#rep_data").val(proxima);
    });
    $m.find("#rep_btn_professor").on("click", () => buscarColaborador({
        titulo: "Professor da reposição",
        aoSelecionar: (c) => { professor = Number(c.codigo); $m.find("#rep_professor").val(nomeColaborador(c)); },
    }));
    $m.find(".modal-footer").html(`<button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Cancelar</button>
        <button type="button" class="btn btn-primary" id="rep_salvar"><i class="fas fa-save mr-1"></i> Agendar</button>`);
    $m.find("#rep_salvar").on("click", async () => {
        const tipo = $m.find("#rep_tipo").val();
        const corpo = {
            tipo, turma: tipo === "OUTRA_TURMA" ? $m.find("#rep_turma").val() : null, data: $m.find("#rep_data").val(),
            hora_inicio: $m.find("#rep_inicio").val(), hora_fim: $m.find("#rep_fim").val(), professor, sala: $m.find("#rep_sala").val() || null,
            justificativa: $m.find("#rep_justificativa").val().trim(),
        };
        const faltam = [];
        if (tipo === "OUTRA_TURMA" && !corpo.turma) faltam.push("Turma");
        if (!corpo.data) faltam.push("Data");
        if (tipo === "DIA_ESPECIAL") {
            if (!corpo.hora_inicio || !corpo.hora_fim) faltam.push("Início e fim");
            if (!professor) faltam.push("Professor");
            if (!corpo.sala) faltam.push("Sala");
        }
        if (faltam.length) {
            Swal.fire({ icon: "warning", title: "Falta preencher", html: `<ul class="text-left mb-0">${faltam.map((f) => `<li>${f}</li>`).join("")}</ul>` });
            return;
        }
        const r = await api_requisicao("POST", `/pauta/${ID}/chamada/${a.controle}/reposicao`, corpo);
        if (!r.ok) {
            avisarErroApi(r, "Não foi possível agendar a reposição");
            return;
        }
        $m.modal("hide");
        const { isConfirmed } = await Swal.fire({ icon: "success", title: "Reposição agendada", text: "Quer imprimir a guia de reposição para o aluno?", showCancelButton: true, confirmButtonText: "Imprimir guia", cancelButtonText: "Agora não" });
        if (isConfirmed && r.dados && r.dados.reposicao) window.open(`${base()}/pedagogia/pautas/guia/${r.dados.reposicao}`, "_blank");
        await recarregar();
    });
}

async function presencaReposicao(a) {
    const { isConfirmed, isDenied, dismiss } = await Swal.fire({
        title: "Presença na reposição", html: `${esc(a.nome)} · ${esc(detalheReposicao(a))}<p class="small text-muted mt-2 mb-0">A reposição com presença vale como presença na aula perdida.</p>`,
        showDenyButton: true, showCancelButton: true, confirmButtonText: "Veio", denyButtonText: "Faltou", cancelButtonText: "Sem registro",
        confirmButtonColor: "#28a745", denyButtonColor: "#dc3545",
    });
    if (dismiss && dismiss !== Swal.DismissReason.cancel) return;
    const presente = isConfirmed ? "S" : isDenied ? "N" : "";
    await chamar("PUT", `/pauta/${ID}/chamada/${a.controle}/reposicao`, { presente }, "Não foi possível gravar a presença");
}

async function excluirReposicao(a) {
    const { isConfirmed } = await Swal.fire({
        icon: "warning", title: "Excluir a reposição?", html: `${esc(a.nome)} · ${esc(detalheReposicao(a))}<p class="small text-muted mt-2 mb-0">Fica registrado no histórico do aluno.</p>`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar", confirmButtonColor: "#c0392b",
    });
    if (isConfirmed) await chamar("DELETE", `/pauta/${ID}/chamada/${a.controle}/reposicao`, null, "Não foi possível excluir a reposição");
}

async function observacao(a) {
    const { isConfirmed, value } = await Swal.fire({
        title: "Observação no histórico do aluno", input: "textarea", inputLabel: a.nome, inputPlaceholder: "Ex.: conversa com a família sobre as faltas",
        inputAttributes: { maxlength: 5000 }, showCancelButton: true, confirmButtonText: "Registrar", cancelButtonText: "Cancelar",
        inputValidator: (v) => (!String(v || "").trim() ? "Escreva a observação" : undefined),
    });
    if (!isConfirmed) return;
    const r = await api_requisicao("POST", `/pauta/aluno/${a.aluno}/observacoes`, { mensagem: value.trim() });
    if (!r.ok) avisarErroApi(r, "Não foi possível registrar a observação");
    else toastr.success("Observação registrada no histórico do aluno (cadastro de clientes).");
}

async function statusContrato(a) {
    const $m = janela("Histórico de status do contrato", esc(`${a.nome} · contrato ${a.contrato}`), "");
    try {
        const lista = await consultar(`/pauta/contrato/${a.contrato}/status`);
        $m.find(".modal-body").html(tabela([["Data"], ["Status"], ["Usuário"]], lista.map((h) => `<tr><td class="text-nowrap grid-numero">${dataBr(h.data)} ${esc(h.hora)}</td>
            <td><span class="badge badge-light border">${corStatus(h.cor) ? `<i class="fas fa-circle mr-1" style="color:${corStatus(h.cor)};font-size:.6em;vertical-align:middle"></i>` : ""}${esc(h.status)}</span></td><td>${esc(h.usuario)}</td></tr>`), "Sem mudanças de status registradas."));
    } catch (e) {
        falhou($m, e);
    }
}

/* ===================== início ===================== */

$(async function () {
    await carregar();

    $("#lista_alunos, #lista_reposicoes").on("click", ".chamada-marca button", function () {
        if (!estado.edicao) return;
        marcar($(this).data("chave"), $(this).data("marca"));
    });
    $("#btn_todos_presentes").on("click", () => {
        estado.dados.alunos.forEach((a) => {
            if (!(a.com_reposicao === "S" && a.novo !== "S")) marcar(a.contrato, "S");
        });
    });
    $("#btn_limpar_marcas").on("click", () => {
        estado.dados.alunos.forEach((a) => {
            if (!(a.com_reposicao === "S" && a.novo !== "S")) marcar(a.contrato, "");
        });
    });
    $("#btn_professor").on("click", trocarProfessor);
    $("#data_aula").on("change", function () {
        estado.alterou = true;
        $("#ajuda_data").text(diaSemana($(this).val()));
    });
    $("#diario, #justificativa_professor").on("input", () => { estado.alterou = true; });
    $("#finalizar_disciplina").on("change", function () { $("#grupo_apagar_previstas").toggleClass("d-none", !this.checked); });
    $(document).on("click", "#btn_salvar", salvar);
    $(document).on("click", "#btn_excluir_chamada:not([data-sem-permissao])", () => excluirChamada({ ...estado.dados.aula }, () => (location.href = rotaChamada(ID))));
    $(document).on("click", "#btn_finalizar:not([data-sem-permissao])", () => finalizarDisciplina({ ...estado.dados.aula }, recarregar));
    $("#btn_pauta_turma:not([data-sem-permissao])").on("click", (e) => {
        e.preventDefault();
        if (estado.dados) pautaDaTurma({ turma: estado.dados.aula.turma, nomeTurma: estado.dados.aula.nome_turma });
    });
    $("#lista_alunos").on("click", "[data-acao-aluno]", function (e) {
        e.preventDefault();
        const a = alunoDe($(this).data("controle"));
        if (!a) return;
        const acao = $(this).data("acao-aluno");
        if (acao === "justificar") justificar(a);
        else if (acao === "retirar-justificativa") chamar("DELETE", `/pauta/${ID}/chamada/${a.controle}/justificativa`, null, "Não foi possível retirar a justificativa");
        else if (acao === "agendar-reposicao") agendarReposicao(a);
        else if (acao === "presenca-reposicao") presencaReposicao(a);
        else if (acao === "excluir-reposicao") excluirReposicao(a);
        else if (acao === "guia") window.open(`${base()}/pedagogia/pautas/guia/${a.reposicao}`, "_blank");
        else if (acao === "observacao") observacao(a);
        else if (acao === "status-contrato") statusContrato(a);
    });

    // Aviso de alterações não salvas ao sair
    window.addEventListener("beforeunload", (e) => {
        if (estado.edicao && estado.alterou) {
            e.preventDefault();
            e.returnValue = "";
        }
    });
});
