import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar, moeda, dataBr, base } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { lerNumero, formatarNumero } from "../../../general/products/form/numeros.js";
import { API, ROTA, COR, copiarCodigo, itensMenu, ligarAcoes, mesBr, selo, prazo, corPrazo } from "../utils/acoes.js";

/*
 * Guia de imposto: envio (com ?substitui=ID, a guia corrigida) e visualização. A guia enviada não é alterada. A API confere
 * tudo de novo, inclusive o código de barras com o valor.
 */

const LISTAGEM = () => `${base()}/${ROTA}`;
const CAMPOS = { filial: "Empresa", tipo: "Tipo da guia", descricao: "Nome da guia", competencia: "Mês", vencimento: "Vencimento", valor: "Valor" };
let alterado = false;
let antiga = null; // guia corrigida por esta
let limite = 10 * 1024 * 1024;

const val = (campo) => String($(`#${campo}`).val() || "").trim();
const preencherLista = (sel, lista) => $(sel).append((lista || []).map((o) => $("<option>").val(o.valor).text(o.texto)));
const mostrarDescricao = () => $("#grupo_descricao").toggleClass("d-none", val("tipo") !== "OUTRA");
const avisar = (html, tipo = "alert-light border") => $("#aviso_guia").attr("class", `alert ${tipo}`).html(html);

function preencher(g) {
    ["filial", "tipo", "descricao", "competencia", "vencimento", "observacao"].forEach((c) => $(`#${c}`).val(g[c]));
    $("#valor").val(formatarNumero(g.valor));
    $("#codigo_barras").val(g.linha_digitavel);
    mostrarDescricao();
}

function lerArquivo(arquivo) {
    return new Promise((resolve, reject) => {
        const leitor = new FileReader();
        leitor.onload = () => resolve(String(leitor.result || ""));
        leitor.onerror = () => reject(new Error("Não foi possível ler o arquivo. Escolha de novo."));
        leitor.readAsDataURL(arquivo);
    });
}

/* ------------------------------------------------------------------ envio */

function pendencias(arquivo) {
    const lista = Object.entries(CAMPOS).filter(([c]) => c !== "descricao" || val("tipo") === "OUTRA").flatMap(([c, nome]) => {
        if (!val(c)) return [[c, `${nome}: informe`]];
        return c === "valor" && !(lerNumero(val(c)) > 0) ? [[c, "Valor: informe um número maior que zero"]] : [];
    });
    if (!arquivo) lista.push(["arquivo", "PDF da guia: escolha o arquivo"]);
    else if (!/\.pdf$/i.test(arquivo.name)) lista.push(["arquivo", "PDF da guia: o arquivo precisa ser um PDF"]);
    else if (arquivo.size > limite) lista.push(["arquivo", `PDF da guia: passa de ${Math.floor(limite / 1048576)} MB`]);
    return lista;
}

/** Já existe guia igual: corrigir a que existe, enviar mesmo assim ou voltar. Devolve o que muda no corpo, ou null. */
async function perguntarRepetida(r) {
    const { codigo, paga } = r.dados.repetida;
    const d = await Swal.fire({
        icon: "question", title: "Já existe uma guia igual", text: `${r.mensagem} ${paga ? "Ela já foi paga: envie outra só se esta for a diferença." : "Esta é a correção dela?"}`,
        showCancelButton: true, cancelButtonText: "Voltar", confirmButtonColor: COR,
        ...(paga ? { confirmButtonText: "Enviar mesmo assim" } : { confirmButtonText: "Sim, substituir a anterior", showDenyButton: true, denyButtonText: "Não, enviar as duas", denyButtonColor: "#6c757d" }),
    });
    if (d.isConfirmed) return paga ? { confirmar_repetida: true } : { substitui: codigo };
    return d.isDenied ? { confirmar_repetida: true } : null;
}

async function enviar() {
    $(".is-invalid").removeClass("is-invalid");
    const arquivo = $("#arquivo")[0].files[0];
    const falta = pendencias(arquivo);
    if (falta.length) {
        falta.forEach(([c]) => $(`#${c}`).addClass("is-invalid"));
        await Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${falta.map(([, t]) => `<li>${escapar(t)}</li>`).join("")}</ul>`, confirmButtonColor: COR });
        $(`#${falta[0][0]}`).trigger("focus");
        return;
    }
    const $b = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Enviando…');
    const liberar = () => $b.prop("disabled", false).html('<i class="fas fa-upload mr-1"></i> Enviar guia');
    let corpo;
    try {
        corpo = {
            filial: Number(val("filial")), tipo: val("tipo"), descricao: val("descricao"), competencia: val("competencia"), vencimento: val("vencimento"), valor: lerNumero(val("valor")),
            codigo_barras: val("codigo_barras"), observacao: val("observacao"), arquivo: { nome: arquivo.name, conteudo: await lerArquivo(arquivo) }, ...(antiga ? { substitui: antiga.codigo } : {}),
        };
    } catch (e) { toastr["error"](escapar(e.message)); liberar(); return; }
    let r = await api_requisicao("POST", API, corpo);
    if (r.status === 409 && r.dados && r.dados.repetida) {
        const mudanca = await perguntarRepetida(r);
        if (!mudanca) { liberar(); return; }
        r = await api_requisicao("POST", API, { ...corpo, ...mudanca });
    }
    if (!r.ok) { liberar(); avisarErroApi(r, "Não foi possível enviar a guia"); return; }
    alterado = false;
    toastr["success"](escapar(r.dados.message));
    setTimeout(() => (location.href = `${LISTAGEM()}/view/${encodeURIComponent(r.dados.codigo)}`), 500);
}

async function iniciarEnvio(opcoes) {
    const empresas = opcoes.empresas || [];
    if (empresas.length > 1) $("#filial").append('<option value="">Escolha</option>');
    preencherLista("#filial", empresas);
    limite = opcoes.limite || limite;
    $("#ajuda_arquivo").text(`Só PDF, até ${Math.floor(limite / 1048576)} MB.`);
    const h = new Date();
    const passado = new Date(h.getFullYear(), h.getMonth() - 1, 1);
    $("#competencia").val(`${passado.getFullYear()}-${String(passado.getMonth() + 1).padStart(2, "0")}`);

    const id = $("#substitui").val();
    if (id) {
        const r = await api_requisicao("GET", `${API}/${encodeURIComponent(id)}`);
        const recusa = r.ok && !["RECEBIDA", "GERADA"].includes(r.dados.situacao) ? `A guia ${r.dados.codigo} está como "${r.dados.situacao_nome}" e não pode ser corrigida.` : "";
        if (!r.ok || recusa) {
            await (recusa ? Swal.fire({ icon: "warning", title: "Enviar guia corrigida", text: recusa, confirmButtonColor: COR }) : avisarErroApi(r, "Não foi possível abrir a guia"));
            location.href = LISTAGEM();
            return;
        }
        antiga = r.dados;
        preencher(antiga);
        $("#codigo_barras").val(""); // o código muda com o valor
        $("#filial").prop("disabled", true);
        avisar(`Esta guia substitui <b>${escapar(antiga.nome)} de ${escapar(mesBr(antiga.competencia))}</b>, de ${moeda(antiga.valor)}, com vencimento em ${dataBr(antiga.vencimento)}.${antiga.situacao === "GERADA" ? " A conta a pagar da guia anterior será excluída, e outra precisa ser gerada." : ""}`);
    }

    const $f = $("#form-guia");
    $f.on("input change", "input, select, textarea", function () { alterado = true; $(this).removeClass("is-invalid"); });
    $("#tipo").on("change", mostrarDescricao);
    $("#valor").on("blur", function () { const v = lerNumero(this.value); if (this.value.trim() !== "" && v >= 0) this.value = formatarNumero(v); });
    $("#btn_salvar").prop("disabled", false).on("click", enviar);
    $(window).on("beforeunload", (e) => {
        if (!alterado) return undefined;
        e.preventDefault();
        return "";
    });
    $(antiga ? "#vencimento" : empresas.length > 1 ? "#filial" : "#tipo").trigger("focus");
}

/* ------------------------------------------------------------------ visualização */

const item = (rotulo, valor) => (valor ? `<div class="col-6 col-md-3 mb-3"><div class="text-muted small">${rotulo}</div><div>${valor}</div></div>` : "");
const linkGuia = (codigo) => (codigo ? `<a href="${LISTAGEM()}/view/${encodeURIComponent(codigo)}">Guia ${escapar(codigo)}</a>` : "");

function desenhar(g) {
    preencher(g);
    $("#titulo_guia").text(`${g.nome} de ${mesBr(g.competencia)}`);
    $("#btn_copiar").prop("disabled", !g.linha_digitavel);
    $("#arquivo_guia").html(g.arquivo ? `<span class="mr-2" style="word-break:break-word"><i class="fas fa-file-pdf text-danger mr-1"></i> ${escapar(g.arquivo.nome)}</span>
        <button type="button" class="btn btn-sm btn-outline-secondary" data-acao-guia="abrir-pdf" data-codigo="${g.codigo}">Abrir</button>
        <button type="button" class="btn btn-sm btn-outline-secondary" data-acao-guia="baixar-pdf" data-codigo="${g.codigo}">Baixar</button>` : '<span class="text-muted">Sem arquivo.</span>');
    $("#andamento_guia").html(`<div class="row">${item("Situação", selo(g))}${item("Prazo", prazo(g) ? `<span class="${corPrazo(g)}">${prazo(g)}</span>` : "")}${item("Conta a pagar", g.titulo ? `<a href="${base()}/financial/payments/view/${encodeURIComponent(g.titulo.codigo)}">${escapar(g.titulo.codigo)}</a>` : "")}
        ${item("Paga em", dataBr(g.data_pagamento))}${item("Enviada por", escapar(g.enviada_por))}${item("Enviada em", dataBr(g.enviada_em))}${item("Corrige", linkGuia(g.substitui))}${item("Corrigida por", linkGuia(g.substituida_por))}</div>
        ${g.motivo ? `<div><span class="text-muted small d-block">Motivo do cancelamento</span>${escapar(g.motivo)}</div>` : ""}`);
    const aviso = avisoPermissao("conta");
    const principal = g.situacao === "RECEBIDA"
        ? `<button type="button" class="btn btn-primary" ${aviso ? `data-sem-permissao="${escapar(aviso)}"` : `data-acao-guia="conta" data-codigo="${g.codigo}"`}><i class="fas fa-file-invoice-dollar mr-1"></i> Gerar conta a pagar</button>` : "";
    $("#acoes_guia").html(`<button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">Mais ações</button>
        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro">${itensMenu(g)}</div>`);
    $("#acoes_guia").next(".btn-primary").remove();
    if (principal) $("#acoes_guia").after(principal);
}

async function iniciarVisualizacao(opcoes, id) {
    preencherLista("#filial", opcoes.empresas);
    iniciarHistorico({ tabela: "contador_guia", registroId: id });
    let guia = null;
    const carregar = async () => {
        const r = await api_requisicao("GET", `${API}/${encodeURIComponent(id)}`);
        if (!r.ok) {
            await avisarErroApi(r, "Não foi possível abrir a guia");
            location.href = LISTAGEM();
            return;
        }
        guia = r.dados;
        desenhar(guia);
    };
    await carregar();
    ligarAcoes("#form-guia", { registro: () => guia, aoConcluir: (excluidas) => { if (excluidas) location.href = LISTAGEM(); else location.reload(); } });
    $("#btn_copiar").on("click", () => copiarCodigo(guia));
}

export function iniciarFormulario(modo) {
    $(async function () {
        const r = await api_requisicao("GET", `${API}/opcoes`);
        if (!r.ok) {
            await avisarErroApi(r, "Não foi possível abrir a guia");
            location.href = LISTAGEM();
            return;
        }
        preencherLista("#tipo", r.dados.tipos);
        if (modo === "view") await iniciarVisualizacao(r.dados, $("#id").val());
        else await iniciarEnvio(r.dados);
    });
}
