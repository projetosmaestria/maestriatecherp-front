import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { consultar, escapar as esc, dataBr, base } from "../../helpers/acoes_registro.js";
import { buscarCliente, textoCliente, documento } from "../../helpers/buscas/cliente.js";
import { buscarAtividadeExtra, textoAtividadeExtra, textoOcupacao, atividadeLotada } from "../../helpers/buscas/atividade_extra.js";
import { abrirCertificados } from "../extra_classe/janelas.js";

/*
 * Pedagogia > Atividade extra classe > Matrículas (463; desktop u_cadastroextraclassematricula): o formulário
 * (app/Views/pedagogia/cadastros/campos/extra_matriculas.php), a prévia, o menu Mais ações e os certificados das
 * selecionadas. Decisões de 22/12/2026:
 *
 *   Só atividade ativa e não concluída; a mesma pessoa não tem duas matrículas ativas na atividade.
 *   Atividade lotada pede confirmação de quem tem a 463.08 (409 precisa_confirmar, form.js); sem ela, acesso negado.
 *   Com chamada lançada, o aluno e a atividade não mudam (inativar e fazer outra).
 * API: /extra_classe_matricula, que confere tudo de novo.
 */

const estado = { atividade: "", pessoa: "", alterou: () => {} };

/* ===================== formulário ===================== */

async function mostrarAtividade(codigo, preencherTexto) {
    let a;
    try { a = await consultar(`/extra_classe/${encodeURIComponent(codigo)}`); } catch (e) {
        if (preencherTexto) avisarErroApi(e, "Atividade não disponível");
        return;
    }
    if (preencherTexto) {
        estado.atividade = String(a.codigo);
        $("#atividade_texto").val(textoAtividadeExtra(a)).removeClass("is-invalid");
    }
    const aulas = (a.aulas || []).slice(0, 5).map((x) => `${dataBr(x.data)}, ${esc(x.inicio)}–${esc(x.fim)}, ${esc(x.nome_sala)}`);
    if ((a.aulas || []).length > 5) aulas.push(`e mais ${a.aulas.length - 5}`);
    $("#info_atividade").html(`<div class="border rounded p-2 small">
        <div><b>${textoOcupacao(a)}</b>${atividadeLotada(a) ? ' <span class="badge badge-warning">Lotada</span>' : ""}${a.concluido === "S" ? ' <span class="badge badge-secondary">Concluída</span>' : ""}
            ${a.nome_responsavel ? ` · Responsável: ${esc(a.nome_responsavel)}` : ""}</div>
        <div class="text-muted">${aulas.length ? aulas.join("<br>") : "Sem aulas"}</div></div>`);
}

export const extrasMatricula = {
    async iniciar({ modo, marcarAlterado }) {
        estado.alterou = marcarAlterado;
        if (modo === "view") return;
        $("#btn_buscar_atividade, #atividade_texto").on("click", () => buscarAtividadeExtra({
            aoSelecionar: (r) => { mostrarAtividade(r.codigo, true); marcarAlterado(); },
        }));
        $("#btn_buscar_pessoa, #pessoa_texto").on("click", () => buscarCliente({
            titulo: "Selecionar aluno",
            aoSelecionar: (r) => {
                estado.pessoa = String(r.codigo);
                $("#pessoa_texto").val(textoCliente(r)).removeClass("is-invalid");
                marcarAlterado();
            },
        }));
    },
    coletar: () => ({ atividade: estado.atividade, pessoa: estado.pessoa }),
    preencher(r) {
        if (!r.codigo) {
            // "Matricular" no menu da atividade: ?atividade=
            const atividade = Number(new URLSearchParams(location.search).get("atividade"));
            if (atividade) mostrarAtividade(atividade, true);
            return;
        }
        estado.atividade = String(r.atividade);
        estado.pessoa = String(r.pessoa);
        $("#atividade_texto").val(`${r.atividade} - ${r.nome_atividade}`);
        $("#pessoa_texto").val(`${r.pessoa} - ${r.nome_pessoa || "Cliente"}`);
        if (Number(r.presencas) + Number(r.faltas) > 0) {
            $("#btn_buscar_atividade, #btn_buscar_pessoa, #atividade_texto, #pessoa_texto").prop("disabled", true)
                .attr("title", "A matrícula já tem chamada: inative esta e faça outra para trocar o aluno ou a atividade");
        }
        mostrarAtividade(r.atividade, false);
    },
};

/* ===================== listagem ===================== */

export async function carregarResumoMatricula(codigo) {
    const r = await api_requisicao("GET", `/extra_classe_matricula/${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const linha = (rotulo, valor) => `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`;

function contato(d) {
    const n = String(d.telefone || "").replace(/\D/g, "");
    const itens = [];
    if (n) itens.push(`<a class="btn btn-sm btn-light border" href="tel:${n}"><i class="fas fa-phone mr-1"></i>${esc(d.telefone)}</a>`);
    if (n.length === 11) itens.push(`<a class="btn btn-sm btn-light border" href="https://wa.me/55${n}" target="_blank" rel="noopener"><i class="fab fa-whatsapp mr-1 text-success"></i>WhatsApp</a>`);
    if (String(d.email || "").includes("@")) itens.push(`<a class="btn btn-sm btn-light border" href="mailto:${esc(d.email)}"><i class="fas fa-envelope mr-1"></i>E-mail</a>`);
    return itens.length ? `<div class="d-flex flex-wrap mt-1" style="gap:.4rem">${itens.join("")}</div>` : '<div class="grid-subtitulo">Sem telefone ou e-mail no cadastro.</div>';
}

const PRESENCA = { S: '<span class="badge badge-success">Presente</span>', N: '<span class="badge badge-danger">Faltou</span>' };

export function desenharResumoMatricula(d) {
    const corpo = `
        <section class="pd-secao"><h3>Aluno</h3>
            ${documento(d.cpf) ? linha("CPF", esc(documento(d.cpf))) : ""}
            ${d.cidade ? linha("Cidade", esc([d.cidade, d.uf].filter(Boolean).join(" - "))) : ""}
            ${contato(d)}
        </section>
        <section class="pd-secao"><h3>Atividade</h3>
            ${linha("Atividade", esc(d.nome_atividade))}
            ${linha("Tipo", esc(d.nome_tipo || "—"))}
            ${linha("Matriculado em", dataBr(d.data_cadastro) || "—")}
        </section>
        <section class="pd-secao"><h3>Presença${d.perc_presenca === null ? "" : ` · ${Number(d.perc_presenca).toLocaleString("pt-BR")}%`}</h3>
            ${(d.aulas || []).map((a) => linha(`${dataBr(a.data)}, ${esc(a.inicio)}–${esc(a.fim)}`, PRESENCA[a.presente] || '<span class="text-muted">Sem chamada</span>')).join("") || '<p class="text-muted small mb-0">A atividade não tem aulas.</p>'}
        </section>
        ${d.obs ? `<section class="pd-secao"><h3>Observações</h3><p class="mb-0" style="white-space:pre-line">${esc(d.obs)}</p></section>` : ""}`;
    return {
        titulo: `${esc(d.nome_pessoa || "—")}${d.ativo === "N" ? ' <span class="badge badge-secondary">Inativa</span>' : ' <span class="badge badge-success">Ativa</span>'}${d.atividade_concluida === "S" ? ' <span class="badge badge-secondary">Atividade concluída</span>' : ""}`,
        subtitulo: `Matrícula ${esc(d.codigo)}`,
        corpo,
    };
}

export const MAIS_ACOES_MATRICULA = (r) => [
    ["Matrícula", [["certificado", "fa-award", "Certificado (PDF)"], ["atividade", "fa-running", "Abrir a atividade"],
        ["remover", "fa-trash-alt", "Remover matrícula", Number(r.presencas) + Number(r.faltas) > 0
            ? { indisponivel: "A matrícula já tem chamada e não pode ser removida. O caminho é inativá-la (Editar)." } : {}]]],
];

async function remover(r, recarregar) {
    const c = await Swal.fire({
        icon: "question", title: "Remover a matrícula?", text: `${r.nome_pessoa} sai da atividade ${r.nome_atividade}.`,
        showCancelButton: true, confirmButtonText: "Remover", cancelButtonText: "Voltar", focusCancel: true,
    });
    if (!c.isConfirmed) return;
    const res = await api_requisicao("DELETE", `/extra_classe_matricula/${encodeURIComponent(r.codigo)}`);
    if (!res.ok) {
        avisarErroApi(res, "Não foi possível remover");
        return;
    }
    toastr["success"](res.mensagem || "Matrícula removida.", "Sucesso");
    if (recarregar) recarregar();
}

export function acaoMatricula(acao, r, { recarregar } = {}) {
    if (acao === "certificado") abrirCertificados([r.codigo]);
    else if (acao === "atividade") location.href = `${base()}/pedagogia/cadastros/extra_classes/view/${encodeURIComponent(r.atividade)}`;
    else if (acao === "remover") remover(r, recarregar);
}

/** Listagem: botão "Certificados" das matrículas selecionadas. */
export function iniciarMatriculas({ tabela }) {
    $("#btnCertificadosSelecionados").on("click", (e) => {
        e.preventDefault();
        if ($(e.currentTarget).is("[data-sem-permissao]")) return;
        const ids = tabela().column(0).checkboxes.selected().toArray();
        if (!ids.length) toastr["info"]("Marque na grid as matrículas (até 10) para emitir os certificados.");
        else abrirCertificados(ids);
    });
}
