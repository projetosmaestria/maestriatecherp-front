import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { abrirTelaFiltrada } from "../../../helpers/acoes_registro.js";
import { escapar } from "../utils/listagem.js";

/*
 * Quadro "Cobrança registrada" do tipo de recebimento (visualizar e editar): convênio da cobrança registrada pelo Maestria ERP
 * (boletos registrados, alterados e baixados na API do banco; etapa 1: Sicoob). API /cobranca_bancaria/convenio/:tipo.
 * Tem gravação própria (botão "Gravar cobrança registrada", permissão 113.05), separada do Salvar do tipo (101.03):
 * o convênio tem log próprio e credenciais que nunca voltam para a tela (só "informado", titular e validade).
 * Consultar exige 101.01 (a mesma da tela); gravar, testar, aviso de pagamento e processar/conferir, 113.05 — sem ela os
 * botões continuam visíveis e o clique mostra o "Acesso Negado" (bloqueio_permissao na view).
 */

let tipoId = "";
let conv = null;
let alterado = false;

const SITUACOES = [
    ["PENDENTE", "Na fila", "warning", "Aguardando o envio ao banco"],
    ["REGISTRADO", "Registrados", "info", "Registrados no banco e em aberto"],
    ["REJEITADO", "Rejeitados", "danger", "Recusados pelo banco: corrija o título (ex.: endereço do cliente) e registre de novo em Cobranças"],
    ["LIQUIDADO", "Pagos no banco", "success", "Pagos e baixados pelo Maestria ERP"],
    ["BAIXADO", "Baixados no banco", "secondary", "Boletos baixados no banco"],
];
const OCORRENCIAS = { LIQUIDACAO: "Pagamento", BAIXA: "Baixa no banco", ALTERACAO: "Alteração", REGISTRO: "Registro", ESTORNO: "Estorno" };
const COMANDOS = { PENDENTE: "na fila", PROCESSANDO: "enviando", ERRO: "com erro", FEITO: "enviados hoje" };

const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
const dataHora = (d) => {
    if (!d) return "";
    const x = new Date(d);
    return Number.isNaN(x.getTime()) ? "" : x.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
};
const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const documento = (d) => {
    const x = String(d || "").replace(/\D/g, "");
    if (x.length === 14) return x.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");
    if (x.length === 11) return x.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4");
    return x;
};

/** Há alterações não gravadas no quadro (o Salvar do tipo avisa antes de sair da tela). */
export function cobrancaPendente() {
    return alterado;
}

/** 422 com a lista de problemas (a API junta os erros na mensagem): mostra em lista. */
function avisarLista(r, titulo) {
    const erros = r.dados && Array.isArray(r.dados.erros) ? r.dados.erros.filter((e) => typeof e === "string") : [];
    if ((r.status === 422 || r.status === 409) && erros.length) {
        return Swal.fire({ icon: "warning", title: titulo, html: `<ul class="text-left mb-0">${erros.map((e) => `<li>${escapar(e)}</li>`).join("")}</ul>` });
    }
    return avisarErroApi(r, titulo);
}

function indisponivel(html) {
    $("#cr_carregando, #cr_conteudo").addClass("d-none");
    $("#cr_indisponivel").removeClass("d-none").html(html);
    $("#cr_selo").attr("class", "badge badge-light border ml-1").text("Indisponível");
}

function selo() {
    const [texto, cor] = !conv || !conv.configurado ? ["Não configurada", "light border"] : conv.ativo ? ["Ligada", "success"] : ["Desligada", "secondary"];
    $("#cr_selo").attr("class", `badge badge-${cor} ml-1`).text(texto);
}

function atualizarVisibilidade() {
    const automatico = $("#cr_registro").val() === "A";
    $("#cr_grupo_a_partir").toggleClass("d-none", !automatico);
    $("#cr_registro_ajuda").text(automatico
        ? "Todo título novo deste tipo, de qualquer rotina — faturamento, contratos, lançamento manual, SAX desktop — é registrado sozinho."
        : "Os títulos só vão ao banco quando alguém usar \"Registrar no banco\" em Recebimentos > Cobranças.");
    const saxWeb = $("#cr_quem_nosso_numero").val() === "C";
    $("#cr_grupo_proximo").toggleClass("d-none", !saxWeb);
    $("#cr_nosso_numero_ajuda").text(saxWeb
        ? "O Maestria ERP numera os boletos em sequência, sem repetir."
        : "O banco devolve o nosso número ao registrar o boleto.");
    const proprio = $("input[name=cr_certificado_origem]:checked").val() !== "D";
    $("#cr_grupo_certificado").toggleClass("d-none", !proprio);
}

function certificadoAtual() {
    const c = (conv && conv.credenciais) || {};
    if ($("input[name=cr_certificado_origem]:checked").val() === "D") return "";
    if (!c.titular) {
        $("#cr_rotulo_arquivo").addClass("obrigatorio");
        return '<p class="ajuda mb-0">Nenhum certificado enviado ainda.</p>';
    }
    $("#cr_rotulo_arquivo").removeClass("obrigatorio").text("Trocar o certificado (.pfx)");
    const dias = Number(c.dias_para_vencer);
    let alerta = "";
    if (c.dias_para_vencer !== null && c.dias_para_vencer !== undefined && dias < 0) alerta = '<div class="alert alert-danger py-1 px-2 mt-2 mb-0 small"><i class="fas fa-exclamation-triangle mr-1"></i>O certificado está vencido: envie o certificado novo.</div>';
    else if (c.dias_para_vencer !== null && c.dias_para_vencer !== undefined && dias <= 30) alerta = `<div class="alert alert-warning py-1 px-2 mt-2 mb-0 small"><i class="fas fa-exclamation-triangle mr-1"></i>O certificado vence em ${dias} ${dias === 1 ? "dia" : "dias"}: providencie a renovação e envie o novo.</div>`;
    return `<div class="border rounded p-2 small"><i class="fas fa-certificate text-muted mr-1"></i><b>Certificado atual:</b> ${escapar(c.titular)}${c.documento ? ` · ${escapar(documento(c.documento))}` : ""}${c.validade ? ` · válido até ${dataBr(c.validade)}` : ""}${alerta}</div>`;
}

function preencher(c) {
    conv = c;
    const bancos = Array.isArray(c.bancos) ? c.bancos : [];
    $("#cr_banco").html(bancos.map((b) => `<option value="${escapar(b.codigo)}">${escapar(`${b.codigo} - ${b.nome}`)}</option>`).join(""));
    $("#cr_banco").val(c.banco);
    const conta = c.conta || {};
    $("#cr_conta_texto").text(conta.codigo ? `Conta movimento do tipo: ${conta.nome}${conta.agencia ? ` · agência ${conta.agencia}` : ""}${conta.numero ? ` · conta ${conta.numero}` : ""}` : "");
    const sug = c.sugestoes || {};
    $("#cr_numero_cliente").val(c.numero_cliente || sug.numero_cliente || "");
    $("#cr_conta_corrente").val(c.conta_corrente || sug.conta_corrente || "");
    $("#cr_modalidade").val(String(c.modalidade || 1));
    if ($("#cr_modalidade").val() === null) $("#cr_modalidade").append(`<option value="${escapar(c.modalidade)}">${escapar(c.modalidade)}</option>`).val(String(c.modalidade));
    $("#cr_ambiente").val(c.ambiente === "T" ? "T" : "P");
    $("#cr_registro").val(c.registro === "M" ? "M" : "A");
    $("#cr_registrar_a_partir_de").val(c.registrar_a_partir_de || "");
    $("#cr_pix").val(c.pix === "N" ? "N" : "S");
    $("#cr_quem_nosso_numero").val(c.quem_nosso_numero === "B" ? "B" : "C");
    $("#cr_proximo_nosso_numero").val(c.proximo_nosso_numero || 1);
    $(`input[name=cr_certificado_origem][value=${c.certificado_origem === "D" ? "D" : "P"}]`).prop("checked", true);
    const cred = c.credenciais || {};
    $("#cr_client_id").val("").attr("placeholder", cred.client_id ? "Informado — deixe em branco para manter" : "Não informado");
    $("#cr_client_id_ajuda").text(cred.client_id
        ? "Já informado (não é exibido por segurança). Preencha só para trocar."
        : "Identificação do aplicativo criado no portal do desenvolvedor do banco.");
    $("#cr_certificado_arquivo").val("");
    $("#cr_certificado_senha").val("");
    $("#cr_ativo").prop("checked", !!c.ativo);
    $("#cr_certificado_atual").html(certificadoAtual());
    if (!c.configurado && (sug.numero_cliente || sug.conta_corrente)) {
        $("#cr_numero_cliente").next(".ajuda").text("Código do cliente no banco (cedente). Sugerido pelo cadastro do SAX desktop: confira.");
    }
    atualizarVisibilidade();
    selo();
    alterado = false;
}

async function carregar() {
    const r = await api_requisicao("GET", `/cobranca_bancaria/convenio/${encodeURIComponent(tipoId)}`);
    if (!r.ok) {
        if (r.status === 409 && r.dados && r.dados.sem_script) {
            return indisponivel('<i class="fas fa-info-circle mr-1"></i>A cobrança registrada pelo Maestria ERP ainda não foi instalada no banco de dados desta empresa. Fale com o suporte da MaestriaTech para liberar.');
        }
        if (r.status === 403) return indisponivel(r.mensagem);
        return indisponivel(`<i class="fas fa-exclamation-triangle mr-1"></i>Não foi possível carregar a configuração da cobrança registrada agora. ${escapar(r.mensagem || "")}`);
    }
    const c = r.dados;
    const bancos = Array.isArray(c.bancos) ? c.bancos : [];
    const conta = c.conta || {};
    if (!c.configurado && !conta.codigo) {
        return indisponivel('<i class="fas fa-info-circle mr-1"></i>Este tipo não tem conta movimento. Para usar a cobrança registrada, informe a conta do banco no quadro "Espécie e conta" e salve o tipo.');
    }
    if (!c.configurado && !bancos.some((b) => b.codigo === c.banco)) {
        const nomes = bancos.map((b) => b.nome).join(", ") || "nenhum";
        return indisponivel(`<i class="fas fa-info-circle mr-1"></i>A conta movimento deste tipo (${escapar(conta.nome || conta.codigo)}${conta.banco ? `, banco ${escapar(conta.banco)}` : ""}) não é de um banco com cobrança registrada pelo Maestria ERP. Bancos disponíveis por enquanto: ${escapar(nomes)}. Para usar, informe neste tipo a conta movimento do banco.`);
    }
    $("#cr_carregando, #cr_indisponivel").addClass("d-none");
    $("#cr_conteudo").removeClass("d-none");
    preencher(c);
    carregarResumo();
}

function lerArquivo(arquivo) {
    return new Promise((resolve, reject) => {
        const leitor = new FileReader();
        leitor.onload = () => resolve(String(leitor.result).split(",").pop());
        leitor.onerror = () => reject(leitor.error);
        leitor.readAsDataURL(arquivo);
    });
}

async function gravar() {
    $("#card_cobranca_registrada .is-invalid").removeClass("is-invalid");
    const cred = (conv && conv.credenciais) || {};
    const d = {
        banco: $("#cr_banco").val() || "",
        ambiente: $("#cr_ambiente").val(),
        numero_cliente: String($("#cr_numero_cliente").val() || "").replace(/\D/g, ""),
        conta_corrente: String($("#cr_conta_corrente").val() || "").replace(/\D/g, ""),
        modalidade: Number($("#cr_modalidade").val()) || 1,
        registro: $("#cr_registro").val(),
        registrar_a_partir_de: $("#cr_registro").val() === "A" ? ($("#cr_registrar_a_partir_de").val() || "") : (conv.registrar_a_partir_de || ""),
        pix: $("#cr_pix").val(),
        quem_nosso_numero: $("#cr_quem_nosso_numero").val(),
        proximo_nosso_numero: Number($("#cr_proximo_nosso_numero").val()) || 0,
        certificado_origem: $("input[name=cr_certificado_origem]:checked").val() === "D" ? "D" : "P",
        ativo: $("#cr_ativo").is(":checked") ? "S" : "N",
    };
    const clientId = String($("#cr_client_id").val() || "").trim();
    const arquivo = $("#cr_certificado_arquivo")[0].files[0];
    const senha = String($("#cr_certificado_senha").val() || "");

    const pendentes = [];
    const exigir = (ok, campo, texto) => { if (!ok) pendentes.push({ campo, texto }); };
    exigir(d.banco, "#cr_banco", "Banco");
    exigir(d.numero_cliente, "#cr_numero_cliente", "Código do beneficiário (só números)");
    exigir(d.conta_corrente, "#cr_conta_corrente", "Conta corrente (só números)");
    if (d.quem_nosso_numero === "C") exigir(d.proximo_nosso_numero > 0, "#cr_proximo_nosso_numero", "Próximo nosso número");
    if (d.ativo === "S") {
        exigir(clientId || cred.client_id, "#cr_client_id", "Client ID (para ligar a cobrança)");
        if (d.certificado_origem === "P") exigir(arquivo || cred.titular, "#cr_certificado_arquivo", "Arquivo do certificado (.pfx) (para ligar a cobrança)");
    }
    if (arquivo && !/\.(pfx|p12)$/i.test(arquivo.name)) pendentes.push({ campo: "#cr_certificado_arquivo", texto: "O certificado precisa ser um arquivo .pfx (ou .p12)" });
    if (pendentes.length) {
        pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
        Swal.fire({ icon: "warning", title: "Revise a cobrança registrada", html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>` })
            .then(() => $(pendentes[0].campo).trigger("focus"));
        return;
    }
    if (clientId) d.client_id = clientId;
    if (arquivo) {
        try {
            d.certificado = { arquivo: await lerArquivo(arquivo), senha };
        } catch (e) {
            Swal.fire({ icon: "error", title: "Certificado não lido", text: "Não foi possível ler o arquivo do certificado. Escolha o arquivo de novo." });
            return;
        }
    }

    const $b = $("#cr_gravar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');
    const r = await api_requisicao("PUT", `/cobranca_bancaria/convenio/${encodeURIComponent(tipoId)}`, d);
    $b.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Gravar cobrança registrada');
    if (!r.ok) {
        avisarLista(r, "A cobrança registrada não foi gravada");
        return;
    }
    const ligou = r.dados.ativo && !(conv && conv.ativo);
    preencher(r.dados);
    carregarResumo();
    toastr["success"](ligou ? "Cobrança pelo Maestria ERP ligada. Teste a conexão e ative o aviso de pagamento." : "Cobrança registrada gravada.", "Sucesso");
}

function mostrarEtapas(res) {
    const etapas = Array.isArray(res.etapas) ? res.etapas : [];
    const html = `<div class="border rounded p-2"><div class="font-weight-bold mb-1">${res.ok ? '<i class="fas fa-check-circle text-success mr-1"></i>Conexão com o banco funcionando' : '<i class="fas fa-times-circle text-danger mr-1"></i>A conexão com o banco tem problemas'}</div>
        <ul class="list-unstyled mb-0 small">${etapas.map((e) => `<li class="mb-1"><i class="fas ${e.ok ? "fa-check text-success" : "fa-times text-danger"} fa-fw mr-1" aria-label="${e.ok ? "ok" : "falhou"}"></i><b>${escapar(e.nome)}:</b> ${escapar(e.mensagem)}</li>`).join("")}</ul></div>`;
    $("#cr_resultado_teste").html(html);
    return html;
}

async function testar() {
    if (alterado) return Swal.fire({ icon: "info", title: "Grave antes de testar", text: "A configuração tem alterações não gravadas. Use \"Gravar cobrança registrada\" e depois teste a conexão." });
    const $b = $("#cr_testar").prop("disabled", true);
    const r = await api_requisicao("POST", `/cobranca_bancaria/convenio/${encodeURIComponent(tipoId)}/testar`, {});
    $b.prop("disabled", false);
    if (!r.ok) return avisarLista(r, "Não foi possível testar a conexão");
    const html = mostrarEtapas(r.dados);
    Swal.fire({ icon: r.dados.ok ? "success" : "warning", title: "Teste de conexão", html, width: 640 });
}

async function ativarWebhook() {
    if (alterado) return Swal.fire({ icon: "info", title: "Grave antes", text: "A configuração tem alterações não gravadas. Use \"Gravar cobrança registrada\" antes de ativar o aviso de pagamento." });
    const $b = $("#cr_webhook").prop("disabled", true);
    const r = await api_requisicao("POST", `/cobranca_bancaria/convenio/${encodeURIComponent(tipoId)}/webhook`, {});
    $b.prop("disabled", false);
    if (!r.ok) return avisarLista(r, "Não foi possível ativar o aviso de pagamento");
    Swal.fire({
        icon: "success", title: "Aviso de pagamento ativado",
        html: `<p class="mb-2">O banco passa a avisar o Maestria ERP assim que um boleto for pago, e a baixa do título é antecipada.</p>${r.dados.url ? `<p class="small text-muted mb-1">Endereço cadastrado no banco:</p><code style="word-break:break-all">${escapar(r.dados.url)}</code>` : ""}${r.dados.situacao ? `<p class="small mt-2 mb-0">Situação no banco: <b>${escapar(r.dados.situacao)}</b></p>` : ""}`,
    });
    await carregar();
}

async function rotina(conferir) {
    const botao = conferir ? "#cr_conferir" : "#cr_processar";
    const $b = $(botao).prop("disabled", true);
    const r = await api_requisicao("POST", "/cobranca_bancaria/rotina", { conferir });
    $b.prop("disabled", false);
    if (!r.ok) return avisarLista(r, conferir ? "Não foi possível conferir agora" : "Não foi possível processar agora");
    const d = r.dados || {};
    const fila = d.fila || {};
    const partes = [];
    if (d.novos) partes.push(`${d.novos} ${d.novos === 1 ? "título novo enviado" : "títulos novos enviados"} para registro`);
    if (d.alterar) partes.push(`${d.alterar} ${d.alterar === 1 ? "alteração" : "alterações"}`);
    if (d.baixar) partes.push(`${d.baixar} ${d.baixar === 1 ? "baixa" : "baixas"}`);
    if (fila.ocupado) partes.push("a fila já estava sendo processada; o que faltou vai na próxima rodada");
    else if (fila.processados) partes.push(`${fila.feitos || 0} ${fila.feitos === 1 ? "comando concluído" : "comandos concluídos"} no banco${fila.erros ? `, ${fila.erros} com erro` : ""}${fila.adiados ? `, ${fila.adiados} para tentar de novo` : ""}`);
    (d.conferencias || []).forEach((c) => {
        if (c.erro) partes.push(`conferência não feita: ${c.erro}`);
        else partes.push(`conferência: ${c.eventos || 0} ${c.eventos === 1 ? "ocorrência nova" : "ocorrências novas"}, ${c.baixados || 0} ${c.baixados === 1 ? "título baixado" : "títulos baixados"}${c.erros ? `, ${c.erros} com erro` : ""}${c.completo === false ? " (o arquivo do banco ainda não ficou pronto; tente mais tarde)" : ""}`);
    });
    Swal.fire({
        icon: "success", title: conferir ? "Conferência feita" : "Processamento feito",
        html: partes.length ? `<ul class="text-left mb-0">${partes.map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>` : "Nada pendente para enviar ao banco agora.",
    });
    carregarResumo();
}

async function carregarResumo() {
    const $r = $("#cr_resumo");
    if (!conv || !conv.configurado) {
        $r.html('<p class="ajuda mb-0">Os números aparecem depois de gravar a configuração.</p>');
        $("#cr_processar, #cr_conferir").prop("disabled", true);
        return;
    }
    $("#cr_processar, #cr_conferir").prop("disabled", !conv.ativo);
    const r = await api_requisicao("GET", `/cobranca_bancaria/convenio/${encodeURIComponent(tipoId)}/resumo`);
    if (!r.ok) {
        $r.html(`<div class="alert alert-warning small mb-0">${r.status === 403 ? r.mensagem : "Não foi possível carregar a situação da cobrança agora."}</div>`);
        return;
    }
    const d = r.dados || {};
    const sit = d.situacoes || {};
    const fila = d.fila || {};
    const condicao = (valor, rotulo) => JSON.stringify({ op: "E", itens: [{ campo: "boleto_banco", operador: "em", valor: [valor], rotulos: { [valor]: rotulo } }] });
    const chips = SITUACOES.map(([chave, rotulo, cor, dica]) => {
        const q = Number(sit[chave]) || 0;
        return `<button type="button" class="btn btn-light border btn-sm text-left mr-2 mb-2 cr-ver-titulos" data-condicao="${escapar(condicao(chave, rotulo))}" title="${escapar(dica)} — clique para ver os títulos em Cobranças" ${q ? "" : "disabled"}>
            <span class="badge badge-${cor} mr-1">${q.toLocaleString("pt-BR")}</span>${escapar(rotulo)}</button>`;
    }).join("");
    const comandos = Object.entries(COMANDOS).filter(([k]) => Number(fila[k])).map(([k, t]) => `<span class="badge ${k === "ERRO" ? "badge-danger" : "badge-light border"} mr-1">${Number(fila[k])} ${t}</span>`).join("");
    const webhook = conv.webhook || {};
    const ocorr = Array.isArray(d.ocorrencias) ? d.ocorrencias : [];
    const linhas = ocorr.slice(0, 10).map((o) => `<tr>
        <td class="text-nowrap">${dataBr(o.data) || dataHora(o.criado_em)}</td>
        <td>${escapar(OCORRENCIAS[o.tipo] || o.tipo)}</td>
        <td>${o.titulo ? `<a href="${window.base_url || ""}/financial/receipts/view/${encodeURIComponent(o.titulo)}" target="_blank" rel="noopener">Título ${escapar(o.titulo)}</a>` : "—"}<div class="grid-subtitulo">nosso número ${escapar(o.nosso_numero)}</div></td>
        <td class="text-right grid-numero">${Number(o.valor_pago) ? moeda(o.valor_pago) : ""}</td>
        <td class="small">${escapar(o.mensagem)}${o.situacao === "ERRO" ? ' <span class="badge badge-danger">erro</span>' : ""}</td></tr>`).join("");
    $r.html(`
        <div class="d-flex flex-wrap">${chips}</div>
        ${comandos ? `<p class="small mb-2">Comandos ao banco: ${comandos}</p>` : ""}
        <div class="small mb-2">
            <div><b>Última conferência:</b> ${d.ultima_conferencia ? escapar(dataHora(d.ultima_conferencia)) : "ainda não feita"}${d.conferido_ate ? ` · movimento conferido até ${dataBr(d.conferido_ate)}` : ""}</div>
            ${d.ultima_mensagem ? `<div class="text-muted">${escapar(d.ultima_mensagem)}</div>` : ""}
            <div><b>Aviso de pagamento:</b> ${webhook.id ? `ativo${webhook.situacao ? ` (${escapar(webhook.situacao)})` : ""}` : "não ativado"}${webhook.url ? `<div class="text-muted" style="word-break:break-all">${escapar(webhook.url)}</div>` : ""}</div>
        </div>
        <details${ocorr.length ? "" : " class=\"d-none\""}><summary class="small font-weight-bold mb-1">Últimas ocorrências do banco</summary>
            <div class="table-responsive"><table class="table table-sm grid-padrao mb-0"><thead><tr><th>Data</th><th>Ocorrência</th><th>Título</th><th class="text-right">Valor pago</th><th>Mensagem</th></tr></thead><tbody>${linhas}</tbody></table></div>
        </details>`);
}

async function confirmarAtivo() {
    const ligar = $("#cr_ativo").is(":checked");
    const automatico = $("#cr_registro").val() === "A";
    const r = await Swal.fire({
        icon: "question",
        title: ligar ? "Ligar a cobrança pelo Maestria ERP?" : "Desligar a cobrança pelo Maestria ERP?",
        html: ligar
            ? `<div class="text-left"><p>Depois de gravar, o Maestria ERP registra, altera e baixa no banco os boletos deste tipo${automatico ? " — todo título novo, de qualquer rotina (faturamento, contratos, lançamento manual, SAX desktop), é registrado sozinho" : ""}.</p>
                <p class="mb-0"><b>O SAX desktop deixa de gerar boleto novo, arquivo de remessa e registro pela API para este tipo.</b> A 2ª via dos boletos continua funcionando nele.</p></div>`
            : '<div class="text-left"><p>Os boletos já registrados continuam no banco e as baixas pelo banco continuam chegando até você conferir.</p><p class="mb-0">Títulos novos deste tipo deixam de ser registrados pelo Maestria ERP, e o SAX desktop volta a gerar boleto, remessa e registro para este tipo.</p></div>',
        showCancelButton: true, confirmButtonText: ligar ? "Ligar" : "Desligar", cancelButtonText: "Cancelar", confirmButtonColor: "#1e1d3f",
    });
    if (!r.isConfirmed) $("#cr_ativo").prop("checked", !ligar);
    else toastr["info"]("Use \"Gravar cobrança registrada\" para confirmar.");
}

export function iniciarCobrancaRegistrada(id) {
    tipoId = id;
    if (!$("#card_cobranca_registrada").length || !tipoId) return;
    const $card = $("#card_cobranca_registrada");
    // Carrega já ao abrir o tipo: o selo do cabeçalho do quadro mostra se a cobrança está ligada
    carregar();
    $card.on("input change", ".cr-campo", function () {
        alterado = true;
        if (this.id === "cr_certificado_arquivo" || this.name === "cr_certificado_origem") $("#cr_certificado_atual").html(certificadoAtual());
        atualizarVisibilidade();
    });
    // Enter num campo do quadro não salva o tipo
    $card.on("keydown", "input", (e) => { if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); } });
    $("#cr_ativo").on("change", confirmarAtivo);
    $("#cr_gravar").on("click", gravar);
    $("#cr_testar").on("click", testar);
    $("#cr_webhook").on("click", ativarWebhook);
    $("#cr_processar").on("click", () => rotina(false));
    $("#cr_conferir").on("click", () => rotina(true));
    $("#cr_atualizar_resumo").on("click", () => carregar());
    $card.on("click", ".cr-ver-titulos", function () {
        let condicao = null;
        try { condicao = JSON.parse($(this).attr("data-condicao")); } catch (e) { condicao = null; }
        if (!condicao) return;
        abrirTelaFiltrada({ chave: "cobranca", rota: "financial/collections", condicao, filtros: { situacao: "todos", tipo_recebimento: String(tipoId), tipo_data: "vencimento" } });
    });
    window.addEventListener("beforeunload", (e) => {
        if (!alterado) return;
        e.preventDefault();
        e.returnValue = "";
    });
}
