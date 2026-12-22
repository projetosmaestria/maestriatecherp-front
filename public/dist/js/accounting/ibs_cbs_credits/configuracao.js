import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { escapar, dataBr, base, janela, cartao } from "../../helpers/acoes_registro.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { avisarContratoCbs } from "../../helpers/cbs_licenca.js";

/*
 * Créditos de CBS/IBS > Credencial da Receita (1052.06), por raiz de CNPJ. O ClientSecret nunca volta para a tela.
 * Testar credencial (só pede o token à Receita), confirmação da Produção e Validar integração (só supervisor, só
 * produção restrita; na Produção, "somente leitura" e só pelo Acesso restrito, sem DARF): contrato em
 * api/docs/fiscal/credencial_cbs.md.
 */

let atual = null;
let alterado = false;
const formatarBase = (b) => b.replace(/^(\d{2})(\d{3})(\d{3})$/, "$1.$2.$3");
const rota = (sufixo = "") => `/credito_ibscbs/configuracoes/${atual.base}${sufixo}`;
const SUPERVISOR = () => $("#tela_configuracao").data("supervisor") === "S";
const RESTRITO = () => $("#tela_configuracao").data("restrito") === "S";
const SO_RESTRITO = "Na Produção, a validação é só de leitura (a chave de acesso e as quatro buscas, sem DARF) e só o Acesso restrito (equipe da MaestriaTech) roda. "
    + "Para validar aqui, peça ao suporte da MaestriaTech ou use a Produção restrita.";
// Aviso do "só supervisor" que veio da página (data-sem-permissao do botão), para voltar quando sair da Produção
let avisoSupervisor = null;
/** Na Produção, a validação é a de somente leitura (só Acesso restrito). */
const modoLeitura = () => atual && atual.ambiente === "PRODUCAO";
const ATUALIZAR_A_CADA = 15000;

const TESTE = {
    ACEITA: ["badge-success", "Aceita pela Receita", "fa-check-circle"],
    RECUSADA: ["badge-danger", "Recusada", "fa-times-circle"],
    SEM_RESPOSTA: ["badge-warning", "Sem resposta", "fa-exclamation-triangle"],
};
const VALIDACAO = {
    EM_ANDAMENTO: ["badge-info", "Em andamento"],
    CONCLUIDA: ["badge-success", "Concluída"],
    COM_FALHAS: ["badge-danger", "Concluída com falhas"],
};
const PASSO = {
    PENDENTE: ["fa-clock text-muted", "badge-light border", "Pendente"],
    EM_ANDAMENTO: ["fa-spinner fa-spin text-info", "badge-info", "Em andamento"],
    OK: ["fa-check-circle text-success", "badge-success", "OK"],
    FALHOU: ["fa-times-circle text-danger", "badge-danger", "Falhou"],
    PULADO: ["fa-minus-circle text-secondary", "badge-light border", "Pulado"],
};

const selo = ([classe, rotulo, icone], texto) => `<span class="badge ${classe}">${icone ? `<i class="fas ${icone} mr-1" aria-hidden="true"></i>` : ""}${escapar(texto || rotulo)}</span>`;
const tamanho = (b) => {
    const n = Number(b);
    if (!Number.isFinite(n) || b === null || b === "") return "";
    if (n < 1024) return `${n} bytes`;
    return n < 1048576 ? `${(n / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} KB` : `${(n / 1048576).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB`;
};
const segundos = (s) => (s === null || s === undefined || s === "" ? "" : `${Number(s).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} s`);

/** Resultado de um teste: selo, data e validade (quando a Receita informa). */
function desenharTeste(t, validade, digitada = false) {
    if (!t || !t.resultado) {
        $("#teste_credencial").html(atual.possui_credencial ? '<span class="text-muted">Credencial ainda não testada.</span>' : "");
        return;
    }
    const cfg = TESTE[t.resultado] || ["badge-light border", t.resultado, ""];
    const partes = [selo(cfg)];
    if (digitada) partes.push('<span class="text-muted">Credencial digitada, ainda não gravada</span>');
    else if (t.em) partes.push(`<span class="text-muted">Testada em ${escapar(dataBr(t.em))}</span>`);
    if (validade) partes.push(`<span class="text-muted">· Válida até ${escapar(dataBr(validade))}</span>`);
    const msg = t.mensagem && t.resultado !== "ACEITA" ? `<div class="text-muted mt-1">${escapar(t.mensagem)}</div>` : "";
    $("#teste_credencial").html(`<div class="d-flex flex-wrap align-items-center" style="gap:.4rem">${partes.join(" ")}</div>${msg}`);
}

function desenharValidacao() {
    const v = atual.validacao;
    const leitura = modoLeitura();
    // Na Produção, quem não é do Acesso restrito vê o botão e o clique explica (como o "só supervisor")
    const semAcesso = leitura && !RESTRITO() ? SO_RESTRITO : avisoSupervisor;
    const motivo = !atual.possui_credencial ? "Grave a credencial antes de validar a integração."
        : v && v.situacao === "EM_ANDAMENTO" ? "Há uma validação em andamento. Abra os detalhes para acompanhar." : "";
    const $b = $("#btnValidar");
    if (semAcesso) $b.attr("data-sem-permissao", semAcesso); else $b.removeAttr("data-sem-permissao");
    $b.html(`<i class="fas fa-clipboard-check mr-1"></i> ${leitura && RESTRITO() ? "Validar integração (somente leitura)" : "Validar integração"}`);
    $b.prop("disabled", !!motivo).attr("title", motivo || (leitura ? "Pede à Receita (Produção) a chave de acesso e as quatro buscas, sem DARF" : "Pede à Receita cada tipo de consulta e grava o relatório"));
    const explicacao = motivo || (leitura ? (RESTRITO()
        ? "Na Produção, a validação é só de leitura: a chave de acesso e as quatro buscas, sem DARF. Exige uma validação concluída na produção restrita deste CNPJ."
        : SO_RESTRITO) : "");
    $("#motivo_validacao").toggleClass("d-none", !explicacao).text(explicacao);
    $("#btnVerValidacao").toggleClass("d-none", !v);
    $("#btnBaixarRelatorio").toggleClass("d-none", !v || v.situacao === "EM_ANDAMENTO");
    if (!v) { $("#ultima_validacao").html('<span class="text-muted">Nenhuma validação feita nesta empresa.</span>'); return; }
    const cfg = VALIDACAO[v.situacao] || ["badge-light border", v.situacao];
    const quando = v.situacao === "EM_ANDAMENTO" ? (v.iniciada_em ? `desde ${dataBr(v.iniciada_em)}` : "iniciada agora")
        : `em ${dataBr(v.concluida_em || v.iniciada_em)}`;
    const modo = v.modo === "PRODUCAO_LEITURA" ? ' <span class="badge badge-light border">Produção (somente leitura)</span>' : "";
    $("#ultima_validacao").html(`<span class="text-muted">Última validação:</span> ${selo(cfg)}${modo} <span class="text-muted">${escapar(quando)}</span>`);
}

function preencher(b) {
    atual = b;
    $("#base").val(b.base);
    $("#filiais_base").text(b.filiais.length > 1 ? `Vale para as filiais: ${b.filiais.map((f) => `${String(f.filial).padStart(2, "0")} - ${f.nome}`).join(", ")}.` : "");
    $("#client_id, #client_secret").val("");
    $("#ambiente").val(b.ambiente);
    $("#agendado").prop("checked", b.agendado);
    $("#btnRemover").toggleClass("d-none", !b.possui_credencial);
    $("#situacao_credencial").html(b.possui_credencial
        ? `<span class="badge badge-success">Credencial gravada</span> <span class="small text-muted">ClientId com final ${escapar(b.client_id_final)}${b.credencial_em ? ` · ${dataBr(b.credencial_em)}` : ""}${b.credencial_por ? ` · ${escapar(b.credencial_por)}` : ""}. Preencha os campos só para trocar.</span>`
        : '<span class="badge badge-light border">Sem credencial</span>');
    $("label[for=client_id], label[for=client_secret]").toggleClass("obrigatorio", !b.possui_credencial);
    desenharTeste(b.possui_credencial ? b.teste : null, b.validade);
    const confirmada = b.ambiente === "PRODUCAO" && b.producao_confirmada_em;
    $("#producao_confirmada").toggleClass("d-none", !confirmada)
        .text(confirmada ? `Produção confirmada em ${dataBr(b.producao_confirmada_em)}${b.producao_confirmada_por ? ` por ${b.producao_confirmada_por}` : ""}.` : "");
    desenharValidacao();
    alterado = false;
}

const confirmar = (titulo, texto, botao) => Swal.fire({ icon: "warning", title: titulo, text: texto, showCancelButton: true, confirmButtonText: botao, cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f" }).then((r) => r.isConfirmed);

/** ClientId e ClientSecret digitados: os dois juntos. Devolve null quando falta um deles (e avisa). */
async function credencialDigitada(exigir) {
    const d = { client_id: $("#client_id").val().trim(), client_secret: $("#client_secret").val().trim() };
    const pendentes = [];
    if (!d.client_id && (d.client_secret || exigir)) pendentes.push(["#client_id", "ClientId"]);
    if (!d.client_secret && (d.client_id || exigir)) pendentes.push(["#client_secret", "ClientSecret"]);
    if (pendentes.length) {
        await Swal.fire({ icon: "warning", title: "Preencha os campos", html: `<ul class="text-left mb-0">${pendentes.map(([, t]) => `<li>${t}</li>`).join("")}</ul>` });
        $(pendentes[0][0]).trigger("focus");
        return null;
    }
    return d;
}

async function testar() {
    const d = await credencialDigitada(!atual.possui_credencial);
    if (!d) return;
    const digitada = !!d.client_id;
    const r = await api_requisicao("POST", rota("/testar"), digitada ? d : null);
    if (!r.ok) { avisarErroApi(r, "Não foi possível testar a credencial"); return; }
    const t = r.dados || {};
    if (!digitada) atual.teste = t;
    desenharTeste(t, digitada ? null : atual.validade, digitada);
    if (t.resultado === "ACEITA") toastr["success"](digitada ? "Credencial aceita pela Receita. Clique em Salvar para gravá-la." : "Credencial aceita pela Receita.");
    else if (t.resultado === "RECUSADA") Swal.fire({ icon: "error", title: "Credencial recusada pela Receita", text: t.mensagem || "Confira o ClientId, o ClientSecret e o ambiente." });
    else Swal.fire({ icon: "warning", title: "Sem resposta da Receita", text: t.mensagem || "Não foi possível confirmar agora. Tente de novo em instantes." });
}

async function salvar() {
    const credencial = await credencialDigitada(!atual.possui_credencial && $("#agendado").is(":checked"));
    if (!credencial) return;
    const d = { ...credencial, ambiente: $("#ambiente").val(), agendado: $("#agendado").is(":checked") };
    const trocou = d.ambiente !== atual.ambiente;
    // Para a Produção, a confirmação vem da API (aviso da produção beta); nos demais, só o aviso dos créditos apagados
    if (trocou && d.ambiente !== "PRODUCAO" && !await confirmar("Trocar o ambiente?", "Os créditos da CBS já recebidos são apagados da tela. As notas e o arquivo do IBS continuam.", "Trocar")) return;
    let r = await api_requisicao("PUT", rota(), d);
    if (!r.ok && r.status === 422 && r.dados && r.dados.confirmar_producao) {
        const html = escapar(r.mensagem || "Confirme a troca para a Produção.").replace(/\n/g, "<br>")
            + (trocou ? '<p class="small text-muted mb-0 mt-2">Os créditos da CBS já recebidos são apagados da tela. As notas e o arquivo do IBS continuam.</p>' : "");
        const c = await Swal.fire({ icon: "warning", title: "Usar a Produção?", html, showCancelButton: true, confirmButtonText: "Confirmar produção", cancelButtonText: "Cancelar", confirmButtonColor: "#1e1d3f" });
        if (!c.isConfirmed) return;
        r = await api_requisicao("PUT", rota(), { ...d, confirmar_producao: true });
    }
    if (!r.ok) { avisarErroApi(r, r.status === 422 ? "Credencial não gravada" : "Não foi possível salvar"); return; }
    preencher({ ...atual, ...r.dados });
    if (r.dados.aviso) Swal.fire({ icon: "warning", title: "Gravada sem confirmação da Receita", text: r.dados.aviso });
    else toastr["success"](r.dados.message);
}

async function remover() {
    if (!await confirmar("Remover a credencial?", "A busca na Receita para até uma nova credencial ser gravada. Os créditos já recebidos continuam na tela.", "Remover")) return;
    const r = await api_requisicao("DELETE", rota("/credencial"));
    if (!r.ok) { avisarErroApi(r, "Não foi possível remover"); return; }
    toastr["success"](r.dados.message);
    preencher({ ...atual, ...r.dados });
}

/* ---------- Validar integração ---------- */

let temporizador = null;

function desenharPassos($m, v) {
    const cfg = VALIDACAO[v.situacao] || ["badge-light border", v.situacao];
    const modo = v.modo === "PRODUCAO_LEITURA" ? '<span class="badge badge-light border">Produção (somente leitura)</span>' : "";
    const topo = `<div class="d-flex flex-wrap align-items-center mb-2" style="gap:.4rem">${selo(cfg)}${modo}
        <span class="small text-muted">Iniciada em ${escapar(dataBr(v.iniciada_em))}${v.iniciada_por ? ` por ${escapar(v.iniciada_por)}` : ""}${v.concluida_em ? ` · concluída em ${escapar(dataBr(v.concluida_em))}` : ""}</span></div>
        ${v.situacao === "EM_ANDAMENTO" ? '<p class="ajuda mt-0">A janela atualiza sozinha a cada 15 segundos enquanto a validação está em andamento.</p>' : ""}`;
    const passos = (v.passos || []).map((p) => {
        const [icone, classe, rotulo] = PASSO[p.situacao] || ["fa-circle text-muted", "badge-light border", p.situacao];
        // Estimativa: média das validações anteriores (ou o tempo informado pela Receita), enquanto o passo não terminou
        const estimativa = ["PENDENTE", "EM_ANDAMENTO"].includes(p.situacao) && p.estimado_segundos
            ? `estimativa ${segundos(p.estimado_segundos)}${p.estimado_origem === "HISTORICO" ? " (média das validações anteriores)" : " (informada pela Receita)"}` : "";
        const detalhes = [segundos(p.segundos), estimativa, p.http ? `HTTP ${escapar(p.http)}` : "", tamanho(p.tamanho)].filter(Boolean).join(" · ");
        return cartao(
            `<strong><i class="fas ${icone} mr-2" aria-hidden="true"></i>${escapar(p.rotulo || p.passo)}</strong><span class="badge ${classe}">${escapar(rotulo)}</span>`,
            `${detalhes ? `<div class="small text-muted">${detalhes}</div>` : ""}${p.mensagem ? `<div class="small text-break">${escapar(p.mensagem)}</div>` : ""}`,
        );
    }).join("");
    $m.find(".modal-body").html(topo + (passos || '<p class="text-muted mb-0">Nenhum passo registrado.</p>'));
    $m.find("#btnBaixarRelatorioJanela").toggleClass("d-none", v.situacao === "EM_ANDAMENTO");
}

async function abrirValidacao() {
    clearTimeout(temporizador);
    const $m = janela("Validação da integração", escapar(`${formatarBase(atual.base)} - ${atual.nome}`), "modal-lg");
    $m.find(".modal-footer").prepend('<button type="button" class="btn btn-light border d-none" id="btnBaixarRelatorioJanela"><i class="fas fa-download mr-1"></i> Baixar relatório</button>');
    let aberta = true;
    $m.on("hidden.bs.modal", () => { aberta = false; clearTimeout(temporizador); });
    const atualizar = async () => {
        const r = await api_requisicao("GET", rota("/validacao"));
        if (!aberta) return;
        if (!r.ok) {
            $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">${r.status === 403 ? r.mensagem : escapar(r.mensagem || "Não foi possível carregar a validação agora. Tente novamente.")}</div>`);
            return;
        }
        const v = r.dados;
        if (!v || !v.id) { $m.find(".modal-body").html('<p class="text-muted mb-0">Nenhuma validação feita nesta empresa.</p>'); return; }
        desenharPassos($m, v);
        $m.find("#btnBaixarRelatorioJanela").off("click").on("click", () => baixarRelatorio(v.id));
        atual.validacao = { id: v.id, situacao: v.situacao, modo: v.modo, iniciada_em: v.iniciada_em, concluida_em: v.concluida_em };
        desenharValidacao();
        if (v.situacao === "EM_ANDAMENTO") temporizador = setTimeout(atualizar, ATUALIZAR_A_CADA);
    };
    await atualizar();
}

async function validar() {
    if ($("#btnValidar").is("[data-sem-permissao]")) return; // o clique já mostra o "Acesso Negado"
    if (!SUPERVISOR()) return;
    const leitura = modoLeitura();
    const ok = await confirmar(leitura ? "Validar a integração na Produção (somente leitura)?" : "Validar a integração?",
        leitura
            ? "O Maestria ERP pede à Receita, na Produção, a chave de acesso e as buscas de créditos, débitos, pagamentos e recolhimentos, usando parte da cota do dia. Nenhum DARF é pedido. O que vier fica gravado como numa busca normal."
            : "O Maestria ERP pede à Receita créditos, débitos, pagamentos, recolhimentos e um DARF de cada tipo, usando parte da cota do dia. Leva alguns minutos e você pode acompanhar pela janela.",
        "Validar");
    if (!ok) return;
    const r = await api_requisicao("POST", rota("/validacao"), leitura ? { modo: "PRODUCAO_LEITURA" } : undefined);
    if (!r.ok) { avisarErroApi(r, "Não foi possível iniciar a validação"); return; }
    atual.validacao = { id: r.dados.id, situacao: "EM_ANDAMENTO", modo: r.dados.modo, iniciada_em: null, concluida_em: null };
    desenharValidacao();
    abrirValidacao();
}

/** Relatório da validação (JSON, sem token e sem URL assinada), baixado direto da API com os headers da sessão. */
async function baixarRelatorio(id) {
    const h = { ...window.headers };
    ["Content-Type", "Access-Control-Allow-Origin", "Access-Control-Allow-Headers"].forEach((k) => delete h[k]);
    const r = await fetch(`${api_url}${rota(`/validacao/${encodeURIComponent(id)}/relatorio`)}`, { headers: h }).catch(() => null);
    if (!r || !r.ok) {
        const j = r ? await r.json().catch(() => ({})) : {};
        toastr["warning"](j.message || "Não foi possível baixar o relatório agora.");
        return;
    }
    const nome = (/filename="([^"]+)"/.exec(r.headers.get("Content-Disposition") || "") || [])[1] || `validacao-cbs-${atual.base}-${id}.json`;
    const url = URL.createObjectURL(await r.blob());
    const a = Object.assign(document.createElement("a"), { href: url, download: nome });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
}

$(async function () {
    avisarContratoCbs();
    const r = await api_requisicao("GET", "/credito_ibscbs/configuracoes");
    const avisar = (texto) => $("#aviso_servidor").removeClass("d-none").text(texto);
    if (!r.ok) { avisarErroApi(r, "Não foi possível carregar a configuração"); return; }
    avisoSupervisor = $("#btnValidar").attr("data-sem-permissao") || null;
    const bases = r.dados.bases;
    if (!bases.length) { avisar("Nenhuma empresa com CNPJ liberada para você."); return; }
    const pedida = String($("#tela_configuracao").data("base") || "").padStart(8, "0");
    const escolhida = bases.find((b) => b.base === pedida);
    if (!escolhida) { location.replace(`${base()}/accounting/ibs_cbs_credits/configuracao?base=${bases[0].base}`); return; }
    const avisos = [];
    if (!r.dados.liberado) avisos.push("A busca na Receita está desligada neste servidor. Fale com o suporte da MaestriaTech para liberar.");
    if (!r.dados.cifra) avisos.push("O servidor está sem a chave que protege a credencial. Fale com o suporte da MaestriaTech antes de gravar.");
    if (r.dados.liberado && !r.dados.agendado) avisos.push("A rotina diária está desligada neste servidor. A busca manual funciona.");
    if (avisos.length) avisar(avisos.join(" "));
    $("#base").html(bases.map((b) => `<option value="${b.base}">${escapar(`${formatarBase(b.base)} - ${b.nome}`)}</option>`).join(""));
    preencher(escolhida);
    $("#form_configuracao").removeClass("d-none");
    iniciarHistorico({ tabela: "credito_ibscbs_configuracao", registroId: escolhida.base });

    $("#base").on("change", function () { alterado = false; location.href = `${base()}/accounting/ibs_cbs_credits/configuracao?base=${$(this).val()}`; });
    $("#form_configuracao").on("input change", "#client_id, #client_secret, #ambiente, #agendado", () => { alterado = true; });
    $("#btnSalvar").on("click", salvar);
    $("#btnTestar").on("click", testar);
    $("#btnRemover").on("click", remover);
    $("#btnValidar").on("click", validar);
    $("#btnVerValidacao").on("click", abrirValidacao);
    $("#btnBaixarRelatorio").on("click", () => atual.validacao && baixarRelatorio(atual.validacao.id));
    $(window).on("beforeunload", (e) => { if (alterado) { e.preventDefault(); return ""; } return undefined; });
});
