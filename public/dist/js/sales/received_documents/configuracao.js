import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { escapar, dataBr, base } from "../../helpers/acoes_registro.js";
import { iniciarHistorico } from "../../helpers/historico.js";

/*
 * Documentos fiscais recebidos > Certificado digital e configuração (permissão 1043.06): por empresa, quem busca e
 * manifesta (SAX desktop ou Maestria ERP), ambiente, busca automática, CT-e, prazos reduzidos, o certificado A1 (enviado
 * em base64; a senha nunca volta), testar conexão, a situação do NSU e o log da comunicação com a SEFAZ.
 */

const filialAtual = Number($("#tela_configuracao").data("empresa")) || 0;
let atual = null;
let alterado = false;

// Hora de Brasília (a API devolve o instante em UTC)
const FORMATO_HORA = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
const horaBrasilia = (v) => { const d = new Date(v); return Number.isNaN(d.getTime()) ? "" : FORMATO_HORA.format(d).replace(",", ""); };

const selo = (texto, classe) => `<span class="badge ${classe}">${escapar(texto)}</span>`;
const seloProcessado = (e) => (e.processado_por === "WEB" ? selo("Maestria ERP", "badge-success") : selo("SAX desktop", "badge-light border"));
function seloCertificado(c) {
    if (!c) return selo("Sem certificado", "badge-light border");
    if (c.vencido) return selo("Certificado vencido", "badge-danger");
    if (c.dias_para_vencer !== null && c.dias_para_vencer <= 30) return selo(`Vence em ${c.dias_para_vencer} dia(s)`, "badge-warning");
    return selo(`Válido até ${dataBr(c.validade).slice(0, 10)}`, "badge-success");
}

function desenharEmpresas(lista) {
    $("#lista_empresas").html(lista.map((e) => `
        <a role="listitem" href="${base()}/sales/received_documents/configuracao?empresa=${e.filial}" class="border rounded p-2 text-reset text-decoration-none ${e.filial === filialAtual ? "border-primary bg-light" : ""}" style="min-width:14rem">
            <div class="grid-titulo">${escapar(`${String(e.filial).padStart(2, "0")} - ${e.nome}`)}</div>
            <div class="grid-subtitulo mb-1">${escapar(e.cnpj)}${e.qive_ativa ? " · Qive ativa" : ""}</div>
            ${seloProcessado(e)} ${seloCertificado(e.certificado)}
        </a>`).join(""));
}

function desenharCertificado(c) {
    if (!c) {
        $("#dados_certificado").html('<p class="text-muted small">Nenhum certificado enviado para esta empresa.</p>');
        return;
    }
    const linha = (r, v) => `<div class="pd-linha"><span>${r}</span><span>${v}</span></div>`;
    $("#dados_certificado").html(`<div class="mb-3">
        ${linha("Titular", escapar(c.titular))}${linha("CNPJ", escapar(c.cnpj))}${linha("Emissor", escapar(c.emissor))}
        ${linha("Validade", `${escapar(dataBr(c.valido_de).slice(0, 10))} a ${escapar(dataBr(c.validade).slice(0, 10))} ${seloCertificado(c)}`)}
        ${linha("Senha", c.possui_senha ? "Informada (não é exibida)" : "Sem senha")}${linha("Enviado em", escapar(dataBr(c.enviado_em)))}
    </div>`);
}

function desenharSituacao(e) {
    const bloco = (titulo, s) => `<div class="col-md-6"><h3 class="h6">${titulo}</h3>
        <div class="pd-linha"><span>Último NSU</span><span class="grid-numero">${escapar(s.ult_nsu)}</span></div>
        <div class="pd-linha"><span>Maior NSU na SEFAZ</span><span class="grid-numero">${escapar(s.max_nsu)}</span></div>
        <div class="pd-linha"><span>Última consulta</span><span>${escapar(dataBr(s.ultima_consulta)) || "—"}</span></div>
        <div class="pd-linha"><span>Próxima busca permitida</span><span>${escapar(dataBr(s.proxima)) || "agora"}</span></div>
        ${s.bloqueio ? `<div class="pd-linha"><span>Último bloqueio (656)</span><span class="text-danger">${escapar(dataBr(s.bloqueio))}</span></div>` : ""}
        <div class="pd-linha"><span>Último retorno</span><span>${escapar(s.ultimo_retorno) || "—"}</span></div></div>`;
    $("#situacao_busca").html(`<div class="row">${bloco("NF-e", e.nfe)}${bloco("CT-e", e.cte)}</div>
        <p class="small text-muted mb-0 mt-2">A SEFAZ pede 1 hora de espera quando não há documentos novos e bloqueia o CNPJ por 1 hora (656) se insistir. O NSU fica no mesmo lugar que o SAX desktop usa.</p>`);
}

async function carregarLog() {
    const r = await api_requisicao("GET", `/dfe/empresas/${filialAtual}/log?limite=50`);
    if (!r.ok) { $("#log_chamadas").html('<p class="text-muted small mb-0">Não foi possível carregar o log.</p>'); return; }
    const dados = r.dados.dados || [];
    $("#log_chamadas").html(dados.length ? `<div class="table-responsive"><table class="table table-sm small mb-0">
        <thead><tr><th>Quando</th><th>Serviço</th><th>Ambiente</th><th class="text-right">HTTP</th><th class="text-right">cStat</th><th class="text-right">Docs</th><th>Origem</th><th>Resumo</th></tr></thead>
        <tbody>${dados.map((l) => `<tr><td class="text-nowrap">${escapar(horaBrasilia(l.data))}</td><td>${escapar(l.servico)}</td><td>${Number(l.ambiente) === 1 ? "Produção" : "Homologação"}</td>
            <td class="text-right">${escapar(l.status_http)}</td><td class="text-right">${escapar(l.cstat ?? "")}</td><td class="text-right">${escapar(l.documentos)}</td><td>${escapar(l.origem || "")}</td><td>${escapar(l.resumo || "")}</td></tr>`).join("")}</tbody></table></div>`
        : '<p class="text-muted small mb-0">Nenhuma chamada nos últimos 30 dias.</p>');
}

function preencher(e) {
    atual = e;
    $(`input[name=processado_por][value=${e.processado_por}]`).prop("checked", true);
    const motivos = e.motivos_desktop || [];
    $("#processado_web").prop("disabled", e.processado_por !== "WEB" && motivos.length > 0);
    $("#motivos_desktop").toggleClass("d-none", !motivos.length).html(motivos.length ? `<b>Para usar o Maestria ERP:</b><ul class="mb-0 pl-3">${motivos.map((m) => `<li>${escapar(m)}</li>`).join("")}</ul>` : "");
    $("#ambiente").val(String(e.ambiente));
    $("#agendado").prop("checked", !!e.agendado);
    $("#consultar_cte").prop("checked", !!e.consultar_cte);
    $("#prazos_reduzidos").prop("checked", !!e.prazos_reduzidos);
    $("#prazo_conclusiva_dias").val(e.prazo_conclusiva_dias || "");
    $("#grupo_prazo").toggleClass("d-none", !e.prazos_reduzidos);
    $("#btnRemoverCertificado").prop("disabled", !e.certificado);
    desenharCertificado(e.certificado);
    desenharSituacao(e);
    alterado = false;
}

function lerForm() {
    return {
        processado_por: $("input[name=processado_por]:checked").val() || "DESKTOP", ambiente: Number($("#ambiente").val()),
        agendado: $("#agendado").is(":checked") ? "S" : "N", consultar_cte: $("#consultar_cte").is(":checked") ? "S" : "N",
        prazos_reduzidos: $("#prazos_reduzidos").is(":checked") ? "S" : "N", prazo_conclusiva_dias: $("#prazo_conclusiva_dias").val() === "" ? null : Number($("#prazo_conclusiva_dias").val()),
    };
}

function validar(d) {
    const pendentes = [];
    if (d.prazos_reduzidos === "S" && !(Number.isInteger(d.prazo_conclusiva_dias) && d.prazo_conclusiva_dias >= 10 && d.prazo_conclusiva_dias <= 70)) {
        pendentes.push(["#prazo_conclusiva_dias", "Informe o prazo da manifestação conclusiva entre 10 e 70 dias."]);
    }
    if (!pendentes.length) return true;
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${pendentes.map(([, t]) => `<li>${escapar(t)}</li>`).join("")}</ul>` }).then(() => $(pendentes[0][0]).trigger("focus"));
    return false;
}

const mostrarErro = (r, titulo) => {
    const erros = r.dados && Array.isArray(r.dados.erros) && r.dados.erros.length > 1 ? r.dados.erros : null;
    if (r.status === 422 && erros) return Swal.fire({ icon: "warning", title: titulo, html: `<ul class="text-left small mb-0">${erros.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>` });
    return avisarErroApi(r, titulo);
};

async function salvar() {
    const d = lerForm();
    if (!validar(d)) return;
    if (d.processado_por === "WEB" && atual.processado_por !== "WEB") {
        const ok = await Swal.fire({
            icon: "warning", title: "Passar a busca e a manifestação para o Maestria ERP?",
            html: "Depois de salvar, quem busca os documentos desta empresa na SEFAZ, faz a manifestação e baixa o XML passa a ser o Maestria ERP; o SAX desktop deixa de fazer isso para ela (continua consultando e lançando os documentos já baixados). Antes, confira o certificado com \"Testar conexão\".",
            showCancelButton: true, confirmButtonText: "Salvar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
        });
        if (!ok.isConfirmed) return;
    }
    const r = await api_requisicao("PUT", `/dfe/empresas/${filialAtual}`, d);
    if (!r.ok) { mostrarErro(r, "Não foi possível salvar"); return; }
    toastr["success"](r.dados.message, "Sucesso");
    preencher(r.dados);
}

const lerArquivo = (arquivo) => new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => resolve(String(leitor.result).replace(/^data:[^,]*,/, ""));
    leitor.onerror = () => reject(leitor.error);
    leitor.readAsDataURL(arquivo);
});

async function enviarCertificado() {
    const arquivo = $("#arquivo_certificado")[0].files[0];
    if (!arquivo) { Swal.fire({ icon: "warning", title: "Escolha o arquivo", text: "Selecione o arquivo do certificado A1 (.pfx ou .p12)." }).then(() => $("#arquivo_certificado").trigger("focus")); return; }
    if (arquivo.size > 200 * 1024) { Swal.fire({ icon: "warning", title: "Arquivo grande demais", text: "Um certificado A1 tem poucos KB. Confira se escolheu o arquivo certo (.pfx ou .p12)." }); return; }
    const r = await api_requisicao("POST", `/dfe/empresas/${filialAtual}/certificado`, { arquivo: await lerArquivo(arquivo), senha: $("#senha_certificado").val() });
    $("#senha_certificado").val("");
    if (!r.ok) { mostrarErro(r, "Certificado não aceito"); return; }
    $("#arquivo_certificado").val("");
    toastr["success"](r.dados.message, "Sucesso");
    preencher(r.dados);
}

async function removerCertificado() {
    const ok = await Swal.fire({
        icon: "warning", title: "Remover o certificado?", text: "O arquivo e a senha gravados para esta empresa são apagados do Maestria ERP.",
        showCancelButton: true, confirmButtonText: "Remover", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return;
    const r = await api_requisicao("DELETE", `/dfe/empresas/${filialAtual}/certificado`);
    if (!r.ok) { mostrarErro(r, "Não foi possível remover"); return; }
    toastr["success"](r.dados.message, "Sucesso");
    preencher(r.dados);
}

async function testar() {
    $("#resultado_teste").html('<span class="text-muted small"><i class="fas fa-spinner fa-spin mr-1"></i>Testando...</span>');
    const r = await api_requisicao("POST", `/dfe/empresas/${filialAtual}/testar`, {});
    if (!r.ok) { $("#resultado_teste").html(""); mostrarErro(r, "Não foi possível testar"); return; }
    $("#resultado_teste").html(`<div class="alert ${r.dados.ok ? "alert-success" : "alert-warning"} small mb-0">
        <b>${r.dados.ok ? "Conexão funcionando" : "Há problemas na conexão"}</b> (${escapar(r.dados.ambiente)})
        <ul class="mb-0 pl-3">${r.dados.etapas.map((e) => `<li><i class="fas ${e.ok ? "fa-check text-success" : "fa-times text-danger"} mr-1"></i>${escapar(e.etapa)}: ${escapar(e.mensagem)}</li>`).join("")}</ul></div>`);
    carregarLog();
}

$(async function () {
    const r = await api_requisicao("GET", "/dfe/empresas");
    if (!r.ok) { avisarErroApi(r, "Não foi possível carregar as empresas"); return; }
    const lista = r.dados.empresas || [];
    if (!lista.length) { $("#lista_empresas").html('<p class="text-muted mb-0">Nenhuma empresa liberada para você.</p>'); return; }
    if (!filialAtual || !lista.some((e) => e.filial === filialAtual)) {
        location.replace(`${base()}/sales/received_documents/configuracao?empresa=${lista[0].filial}`);
        return;
    }
    const avisos = [];
    if (!r.dados.cifra) avisos.push("A chave de criptografia do certificado não está configurada no servidor da API (DFE_CHAVE_CRIPTOGRAFIA): o envio do certificado fica recusado. Fale com o suporte da MaestriaTech.");
    if (!r.dados.liberado) avisos.push("Neste servidor as chamadas à SEFAZ estão desligadas: só o simulador de testes responde.");
    if (avisos.length) $("#aviso_servidor").removeClass("d-none").html(avisos.map(escapar).join("<br>"));
    desenharEmpresas(lista);
    preencher(lista.find((e) => e.filial === filialAtual));
    $("#form_configuracao").removeClass("d-none");
    iniciarHistorico({ tabela: "dfe_configuracao", registroId: filialAtual });

    $("#form_configuracao").on("change input", "input, select", (e) => { if (!["arquivo_certificado", "senha_certificado"].includes(e.target.id)) alterado = true; });
    $("#prazos_reduzidos").on("change", function () { $("#grupo_prazo").toggleClass("d-none", !$(this).is(":checked")); });
    $("#ambiente").on("change", async function () {
        if ($(this).val() !== "1") return;
        const ok = await Swal.fire({
            icon: "warning", title: "Usar o ambiente de produção?",
            html: "Em produção as manifestações têm <b>valor fiscal</b> e não podem ser desfeitas, e a busca consome o controle de NSU da empresa na SEFAZ. Use só depois de testar em homologação.",
            showCancelButton: true, confirmButtonText: "Usar produção", cancelButtonText: "Continuar em homologação", confirmButtonColor: "#d33",
        });
        if (!ok.isConfirmed) $(this).val("2");
    });
    $("#btnSalvar").on("click", salvar);
    $("#btnEnviarCertificado").on("click", enviarCertificado);
    $("#btnRemoverCertificado").on("click", removerCertificado);
    $("#btnTestar").on("click", testar);
    $("#secao_log").on("show.bs.collapse", carregarLog);
    window.addEventListener("beforeunload", (e) => { if (alterado) { e.preventDefault(); e.returnValue = ""; } });
    $("#lista_empresas").on("click", "a", () => { if (alterado && !window.confirm("Há alterações não salvas. Sair mesmo assim?")) return false; alterado = false; return true; });
});
