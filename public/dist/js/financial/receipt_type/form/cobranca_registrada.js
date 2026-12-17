import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { abrirTelaFiltrada } from "../../../helpers/acoes_registro.js";
import { escapar } from "../utils/listagem.js";
import { buscarFornecedor, textoFornecedor, nomeFornecedor } from "../../../helpers/buscas/fornecedor.js";

/*
 * Quadro "Cobrança registrada" do tipo de recebimento (visualizar e editar): convênio da cobrança registrada pelo Maestria ERP
 * (boletos registrados, alterados e baixados no banco). API /cobranca_bancaria/convenio/:tipo. Dois canais:
 *   API      registro direto na API do banco. O que cada banco tem vem em bancos[].capacidades da API:
 *            Sicoob (credenciais "certificado"): client ID, certificado A1, Pix, aviso de pagamento, testar conexão;
 *            Cresol (credenciais "usuario_senha"): usuário e senha da API (ou os do SAX desktop), sem Pix, sem aviso de
 *            pagamento (conferência de hora em hora) e o nosso número sempre do Maestria ERP.
 *   CNAB240 ou CNAB400  arquivo de remessa, no layout do banco (240: Sicoob e Caixa; 400: Bradesco e Sicredi; Caixa,
 *            Bradesco e Sicredi só têm o arquivo): o boleto nasce com nosso número e linha digitável
 *            na fila, a remessa é gerada em Recebimentos > Remessas de cobrança e o retorno é importado lá. Pix fica "Não"
 *            e o Maestria ERP gera o nosso número; client ID, certificado, aviso de pagamento e teste de conexão não se aplicam
 *            (ficam ocultos: é configuração, não permissão).
 * Tem gravação própria (botão "Gravar cobrança registrada", permissão 113.05), separada do Salvar do tipo (101.03):
 * o convênio tem log próprio e credenciais que nunca voltam para a tela (só "informado", titular e validade).
 * Consultar exige 101.01 (a mesma da tela); gravar, testar, aviso de pagamento e processar/conferir, 113.05 — sem ela os
 * botões continuam visíveis e o clique mostra o "Acesso Negado" (bloqueio_permissao na view).
 * Rateio no banco (bancos com capacidades.rateio, hoje o Sicoob): até rateio_maximo fornecedores com o percentual de
 * cada um; a empresa (conta do convênio) fica com o restante. Vai no mesmo PUT (rateio: { ativo, destinatarios }) e a
 * API confere os dados bancários de cada fornecedor (422 com a lista do que falta).
 */

let tipoId = "";
let conv = null;
let alterado = false;
let conferidoAte = ""; // última data conferida (resumo): padrão do "Conferir a partir de"
let registrados = 0; // boletos registrados em aberto (resumo): estimativa do aviso da conferência boleto a boleto
let rateioLinhas = []; // [{ fornecedor, nome, percentual, faltas, ativo }] da seção "Rateio no banco"

const SITUACOES = [
    ["PENDENTE", "Na fila", "warning", "Aguardando o envio ao banco"],
    ["ENVIADO", "Enviados em remessa", "info", "Na remessa enviada ao banco, aguardando a confirmação no retorno"],
    ["REGISTRADO", "Registrados", "info", "Registrados no banco e em aberto"],
    ["REJEITADO", "Rejeitados", "danger", "Recusados pelo banco: corrija o título (ex.: endereço do cliente) e registre de novo em Cobranças"],
    ["LIQUIDADO", "Pagos no banco", "success", "Pagos e baixados pelo Maestria ERP"],
    ["BAIXADO", "Baixados no banco", "secondary", "Boletos baixados no banco"],
];
const OCORRENCIAS = { LIQUIDACAO: "Pagamento", BAIXA: "Baixa no banco", ALTERACAO: "Alteração", REGISTRO: "Registro", ESTORNO: "Estorno", ENTRADA: "Entrada confirmada", REJEICAO: "Entrada rejeitada", PROTESTO: "Protesto", RATEIO: "Rateio de crédito" };
// Versão padrão do layout CNAB 240 de cada banco no Maestria ERP (arquivo/lote), mostrada como exemplo nos campos avançados
const LAYOUT_PADRAO = { 756: ["081", "040"], 104: ["101", "060"] };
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

/** Perfil do banco (nome e capacidades) — o escolhido em #cr_banco, ou o do código informado. */
function perfilBanco(codigo) {
    const cod = String(codigo === undefined ? $("#cr_banco").val() : codigo);
    return ((conv && conv.bancos) || []).find((x) => String(x.codigo) === cod) || {};
}
const capacidades = (codigo) => perfilBanco(codigo).capacidades || {};
/** Como o banco autentica na API: "certificado" (client ID + certificado A1), "usuario_senha" (Cresol) ou "cliente_secreto" (Itaú e Inter: client ID + client secret + .crt/.key do banco). */
const tipoCredencial = (codigo) => capacidades(codigo).credenciais || "certificado";

/** O banco escolhido tem o canal? (capacidades do perfil do banco na API) */
function bancoTem(canal) {
    const cap = capacidades();
    return canal === "API" ? cap.api !== false : !!cap[canal.toLowerCase()];
}

const CANAIS_ARQUIVO = ["CNAB240", "CNAB400"];
const ehArquivo = (canal) => CANAIS_ARQUIVO.includes(String(canal || ""));
const nomeCanal = (canal) => String(canal || "").replace("CNAB", "CNAB ");
/** Canal por arquivo do banco escolhido ("" quando ele só tem API). */
const canalArquivo = () => CANAIS_ARQUIVO.find(bancoTem) || "";
const ehCnab = () => ehArquivo($("#cr_canal").val());

function atualizarVisibilidade() {
    // Canal: banco sem API (Caixa, Bradesco e Sicredi) só tem o arquivo de remessa, e cada banco tem um layout
    const temApi = bancoTem("API");
    const arquivo = canalArquivo();
    if (!temApi && arquivo && $("#cr_canal").val() !== arquivo) {
        $("#cr_canal").val(arquivo);
        if (alterado) toastr["info"](`Este banco não tem registro pela API no Maestria ERP: a cobrança é por arquivo de remessa (${nomeCanal(arquivo)}).`);
    }
    if (ehCnab() && !bancoTem($("#cr_canal").val())) {
        $("#cr_canal").val(arquivo || "API");
        if (alterado && !arquivo) toastr["info"]("Este banco ainda não tem arquivo de remessa no Maestria ERP: a cobrança é pela API do banco.");
    }
    // Só os canais que o banco tem aparecem no seletor (ex.: a Cresol não tem arquivo de remessa; a Caixa não tem API)
    for (const canal of ["API", ...CANAIS_ARQUIVO]) {
        const tem = bancoTem(canal);
        $(`#cr_canal option[value=${canal}]`).prop("disabled", !tem);
        $("#cr_canal").prev(".tn-segmentos").find(`.tn-segmento[data-valor=${canal}]`).toggleClass("d-none", !tem);
    }
    const cnab = ehCnab();
    const cnab400 = $("#cr_canal").val() === "CNAB400";
    const cap = capacidades();
    const semPix = cap.pix === false;
    const semWebhook = cap.webhook === false;
    const semNossoNumeroBanco = cap.nossoNumeroBanco === false;
    const nome = perfilBanco().nome || "do banco";
    const artigo = /cresol|caixa/i.test(nome) ? "a" : "o";
    // Texto do canal API conforme o banco: sem aviso de pagamento, a conferência é de hora em hora (ex.: Cresol)
    const textoApi = semWebhook
        ? `O Maestria ERP ${cap.alterarValor === false ? "registra e baixa" : "registra, altera e baixa"} cada boleto direto na API ${artigo === "a" ? "da" : "do"} ${nome} e confere os pagamentos de hora em hora (${artigo} ${nome} não avisa o pagamento na hora).${cap.alterarValor === false ? " A API não altera o valor do boleto: mudar o valor baixa o boleto e registra um novo." : ""}`
        : "O Maestria ERP registra, altera e baixa cada boleto direto na API do banco, na hora, e os pagamentos voltam sozinhos.";
    $("#cr_canal_ajuda").text(cnab
        ? `O Maestria ERP gera o arquivo de remessa com os boletos novos, as alterações e as baixas (em Recebimentos > Remessas de cobrança); a empresa envia o arquivo pelo Internet Banking e importa o retorno do banco na mesma tela.${temApi ? "" : " Este banco só tem cobrança por arquivo no Maestria ERP."}${cnab && cap.alterarValor === false ? ` O arquivo do ${nome} não altera o valor do boleto: mudar o valor baixa o boleto e gera um novo, e os dois vão na próxima remessa.` : ""}`
        : textoApi);
    $("#cr_bloco_api, #cr_grupo_ambiente, #cr_testar, #cr_conferir").toggleClass("d-none", cnab);
    // Pix, aviso de pagamento e "quem gera o nosso número" somem no CNAB e nos bancos que não têm o recurso (é configuração, não permissão)
    $("#cr_grupo_pix").toggleClass("d-none", cnab || semPix);
    $("#cr_webhook").toggleClass("d-none", cnab || semWebhook);
    $("#cr_grupo_quem").toggleClass("d-none", cnab || semNossoNumeroBanco);
    $("#cr_bloco_cnab").toggleClass("d-none", !cnab);
    // Modalidade e versão do layout não existem no CNAB 400; remessa de teste e prazo de baixa, só nos bancos em que o arquivo leva
    $("#cr_grupo_modalidade, #cr_avancado_cnab").toggleClass("d-none", cnab400);
    $("#cr_grupo_teste").toggleClass("d-none", cap.arquivoTeste === false);
    $("#cr_grupo_dias_baixa").toggleClass("d-none", cap.prazoBaixa === false);
    if (cap.arquivoTeste === false) $("#cr_arquivo_teste").val("N");
    // No CNAB: sem Pix e o nosso número é sempre do Maestria ERP (o boleto é impresso antes de ir ao banco)
    if (cnab || semPix) $("#cr_pix").val("N");
    if (cnab || semNossoNumeroBanco) $("#cr_quem_nosso_numero").val("C");
    // Credenciais da API: client ID + certificado (Sicoob), usuário e senha (Cresol) ou client ID + secret + .crt/.key (Itaú e Inter)
    const login = tipoCredencial() === "usuario_senha";
    const secreto = tipoCredencial() === "cliente_secreto";
    $("#cr_bloco_login").toggleClass("d-none", !login);
    $("#cr_bloco_acesso_certificado").toggleClass("d-none", login);
    $("#cr_grupo_origem_certificado").toggleClass("d-none", secreto);
    $("#cr_bloco_secreto").toggleClass("d-none", !secreto);
    $("#cr_grupo_chave_pix").toggleClass("d-none", !secreto || !cap.chavePix || $("#cr_pix").val() !== "S");
    // Código do beneficiário: o Inter identifica a conta pela própria aplicação (não pede); o Itaú usa agência + conta + dígito
    $("#cr_grupo_numero_cliente").toggleClass("d-none", cap.numeroCliente === false);
    const rotuloCliente = perfilBanco().rotulo_numero_cliente;
    $("#cr_numero_cliente_ajuda").text(rotuloCliente ? `Informe ${rotuloCliente}.` : "Código do cliente no banco (cedente).");
    $("#cr_numero_cliente").attr("maxlength", rotuloCliente && !cnab400 ? 12 : 20);
    const padrao = LAYOUT_PADRAO[$("#cr_banco").val()] || ["", ""];
    $("#cr_layout_arquivo").attr("placeholder", padrao[0] ? `padrão ${padrao[0]}` : "padrão do banco");
    $("#cr_layout_lote").attr("placeholder", padrao[1] ? `padrão ${padrao[1]}` : "padrão do banco");
    $("#cr_processar").attr("title", cnab
        ? "Põe na fila da remessa agora os títulos novos, as alterações e as baixas (a rotina automática faz isso a cada 5 minutos)"
        : "Registra no banco os títulos novos e envia agora as alterações e baixas pendentes")
        .find("span").text(cnab ? "Atualizar a fila agora" : "Processar agora");

    const automatico = $("#cr_registro").val() === "A";
    $("#cr_grupo_a_partir").toggleClass("d-none", !automatico);
    $("#cr_registro_ajuda").text(automatico
        ? (cnab
            ? "Todo título novo deste tipo, de qualquer rotina — faturamento, contratos, lançamento manual, SAX desktop — entra sozinho na fila da próxima remessa, já com nosso número e linha digitável."
            : "Todo título novo deste tipo, de qualquer rotina — faturamento, contratos, lançamento manual, SAX desktop — é registrado sozinho.")
        : (cnab
            ? "Os títulos só entram na fila da remessa quando alguém usar \"Registrar no banco\" em Recebimentos > Cobranças."
            : "Os títulos só vão ao banco quando alguém usar \"Registrar no banco\" em Recebimentos > Cobranças."));
    const saxWeb = $("#cr_quem_nosso_numero").val() === "C";
    $("#cr_grupo_proximo").toggleClass("d-none", !saxWeb);
    $("#cr_nosso_numero_ajuda").text(saxWeb
        ? "O Maestria ERP numera os boletos em sequência, sem repetir."
        : "O banco devolve o nosso número ao registrar o boleto.");
    // Rateio no banco: só nos bancos que têm o recurso e com o script do banco instalado (é configuração, não permissão)
    $("#cr_bloco_rateio").toggleClass("d-none", !(cap.rateio && conv && conv.rateio_instalado));
    $("#cr_rateio_conteudo").toggleClass("d-none", !$("#cr_rateio_ativo").is(":checked"));
    const proprio = $("input[name=cr_certificado_origem]:checked").val() !== "D";
    $("#cr_grupo_certificado").toggleClass("d-none", !proprio || login || secreto);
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

/** Certificado .crt + .key gravado (Itaú e Inter). */
function certificadoPemAtual() {
    const c = (conv && conv.credenciais) || {};
    if (!c.certificado_pem) {
        const desk = c.desktop_disponivel ? " O SAX desktop já tem o client ID, o secret e o certificado deste tipo: ao ligar a cobrança em branco, o Maestria ERP usa os mesmos." : "";
        $("#cr_rotulo_crt, #cr_rotulo_key").addClass("obrigatorio");
        return `<p class="ajuda mb-0">Nenhum certificado enviado ainda.${desk}</p>`;
    }
    $("#cr_rotulo_crt, #cr_rotulo_key").removeClass("obrigatorio");
    const dias = Number(c.dias_para_vencer);
    let alerta = "";
    if (c.dias_para_vencer !== null && c.dias_para_vencer !== undefined && dias < 0) alerta = '<div class="alert alert-danger py-1 px-2 mt-2 mb-0 small"><i class="fas fa-exclamation-triangle mr-1"></i>O certificado está vencido: gere um novo no portal do banco e envie os dois arquivos.</div>';
    else if (c.dias_para_vencer !== null && c.dias_para_vencer !== undefined && dias <= 30) alerta = `<div class="alert alert-warning py-1 px-2 mt-2 mb-0 small"><i class="fas fa-exclamation-triangle mr-1"></i>O certificado vence em ${dias} ${dias === 1 ? "dia" : "dias"}: gere um novo no portal do banco e envie os dois arquivos.</div>`;
    return `<div class="border rounded p-2 small"><i class="fas fa-certificate text-muted mr-1"></i><b>Certificado atual:</b> ${escapar(c.titular || "enviado")}${c.documento ? ` · ${escapar(documento(c.documento))}` : ""}${c.validade ? ` · válido até ${dataBr(c.validade)}` : ""} <span class="text-muted">(envie os dois arquivos só para trocar)</span>${alerta}</div>`;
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
    $("#cr_canal").val(ehArquivo(c.canal) ? c.canal : "API");
    $("#cr_arquivo_teste").val(c.arquivo_teste === "S" ? "S" : "N");
    $("#cr_layout_arquivo").val(c.layout_arquivo || "");
    $("#cr_layout_lote").val(c.layout_lote || "");
    $("#cr_avancado_cnab").prop("open", !!(c.layout_arquivo || c.layout_lote));
    $("#cr_seq_remessa").val(c.seq_remessa || 1);
    $("#cr_dias_baixa").val(Number(c.dias_baixa) ? `${c.dias_baixa} ${Number(c.dias_baixa) === 1 ? "dia" : "dias"} depois do vencimento` : "Padrão do banco");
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
    // Client secret e certificado .crt/.key (Itaú e Inter): nunca voltam para a tela
    $("#cr_client_secret").val("").attr("placeholder", cred.possui_secret ? "Informado — deixe em branco para manter" : "Não informado");
    $("#cr_client_secret_ajuda").text(cred.possui_secret
        ? "Já informado (não é exibido por segurança). Preencha só para trocar."
        : cred.desktop_disponivel
            ? "O SAX desktop já tem o secret deste tipo: deixe em branco para usar o mesmo ao ligar a cobrança."
            : "Segredo da aplicação criada no portal do banco, junto com o client ID.");
    $("#cr_chave_pix").val(c.chave_pix || "");
    $("#cr_certificado_crt, #cr_certificado_key").val("");
    $("#cr_certificado_pem_atual").html(certificadoPemAtual());
    // Usuário e senha da API (Cresol): nunca voltam para a tela; em branco mantém os gravados (ou usa os do SAX desktop)
    const informado = cred.login_api ? "Informado — deixe em branco para manter" : "";
    $("#cr_usuario_api").val("").attr("placeholder", informado);
    $("#cr_senha_api").val("").attr("placeholder", informado);
    $("#cr_login_ajuda").text(cred.login_desktop && !cred.login_api
        ? "O SAX desktop já tem o usuário e a senha da Cresol deste tipo: deixe em branco para usar os mesmos."
        : cred.login_api
            ? "Já informados (não são exibidos por segurança). Preencha os dois só para trocar."
            : "Usuário e senha de acesso à API de cobrança fornecidos pela Cresol (Governar TI).");
    $("#cr_ativo").prop("checked", !!c.ativo);
    $("#cr_rateio_ativo").prop("checked", c.rateio === "S");
    rateioLinhas = (Array.isArray(c.rateio_destinatarios) ? c.rateio_destinatarios : []).map((x) => ({ ...x }));
    desenharRateio();
    $("#cr_certificado_atual").html(certificadoAtual());
    if (!c.configurado && (sug.numero_cliente || sug.conta_corrente)) {
        $("#cr_numero_cliente").next(".ajuda").text("Código do cliente no banco (cedente). Sugerido pelo cadastro do SAX desktop: confira.");
    }
    atualizarVisibilidade();
    selo();
    alterado = false;
}

const percentualTexto = (v) => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 3 });
const lerPercentual = (v) => {
    // "12,5" ou "12.5"; com vírgula, o ponto é separador de milhar
    const t = String(v ?? "").trim();
    const x = t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t;
    const num = Number(x);
    return x === "" || Number.isNaN(num) ? 0 : Math.round(num * 1000) / 1000;
};
const maximoRateio = () => Number(conv && conv.rateio_maximo) || 5;

/** Linhas da seção "Rateio no banco": fornecedor (busca única de fornecedor), percentual e o que falta no cadastro dele. */
function desenharRateio() {
    const $l = $("#cr_rateio_linhas");
    if (!rateioLinhas.length) {
        $l.html('<p class="text-muted small mb-0">Nenhum fornecedor. Inclua quem recebe parte de cada pagamento.</p>');
    } else {
        $l.html(rateioLinhas.map((x, i) => {
            const nome = x.fornecedor ? `${x.fornecedor} - ${x.nome || ""}` : "";
            const alertas = [];
            if (x.fornecedor && x.ativo === false) alertas.push("Fornecedor inativo.");
            if (x.fornecedor && Array.isArray(x.faltas) && x.faltas.length) alertas.push(`Falta no cadastro do fornecedor: ${x.faltas.join(", ")} (Dados bancários e Split).`);
            return `<div class="form-row align-items-start cr-rateio-linha" data-i="${i}">
                <div class="col-12 col-md-8 form-group mb-2">
                    <label class="sr-only" for="cr_rateio_forn_${i}">Fornecedor ${i + 1}</label>
                    <div class="input-group">
                        <input type="text" id="cr_rateio_forn_${i}" class="form-control cr-rateio-buscar" readonly placeholder="Escolha o fornecedor" value="${escapar(nome)}" style="cursor:pointer;background:#fff">
                        <div class="input-group-append"><button type="button" class="btn btn-outline-secondary cr-rateio-buscar" title="Buscar fornecedor"><i class="fas fa-search"></i></button></div>
                    </div>
                    ${alertas.length ? `<div class="campo-alerta text-danger small mt-1"><i class="fas fa-exclamation-triangle mr-1"></i>${escapar(alertas.join(" "))}</div>` : ""}
                </div>
                <div class="col-8 col-md-3 form-group mb-2">
                    <label class="sr-only" for="cr_rateio_pct_${i}">Percentual do fornecedor ${i + 1}</label>
                    <div class="input-group">
                        <input type="text" id="cr_rateio_pct_${i}" class="form-control text-right cr-rateio-pct" inputmode="decimal" maxlength="7" autocomplete="off" value="${x.percentual ? escapar(percentualTexto(x.percentual)) : ""}">
                        <div class="input-group-append"><span class="input-group-text">%</span></div>
                    </div>
                </div>
                <div class="col-4 col-md-1 form-group mb-2 text-right">
                    <button type="button" class="btn btn-outline-danger cr-rateio-remover" title="Tirar do rateio" aria-label="Tirar o fornecedor ${i + 1} do rateio"><i class="fas fa-trash-alt"></i></button>
                </div>
            </div>`;
        }).join(""));
    }
    $("#cr_rateio_incluir").prop("disabled", rateioLinhas.length >= maximoRateio());
    atualizarEmpresaRateio();
}

/** Percentual que fica com a empresa (conta do convênio). */
function atualizarEmpresaRateio() {
    const soma = Math.round(rateioLinhas.reduce((s, x) => s + (Number(x.percentual) || 0), 0) * 1000) / 1000;
    const resto = Math.round((100 - soma) * 1000) / 1000;
    $("#cr_rateio_empresa").html(resto > 0
        ? `<i class="fas fa-building text-muted mr-1"></i>Fica com a empresa (conta do convênio): <b>${percentualTexto(resto)}%</b>`
        : `<span class="text-danger"><i class="fas fa-exclamation-triangle mr-1"></i>A soma dos fornecedores (${percentualTexto(soma)}%) precisa ficar abaixo de 100%: a empresa fica com o restante.</span>`);
}

function escolherFornecedorRateio(i) {
    buscarFornecedor({
        titulo: "Fornecedor do rateio",
        aoSelecionar: (r) => {
            const codigo = Number(r.codigo);
            if (rateioLinhas.some((x, j) => j !== i && Number(x.fornecedor) === codigo)) {
                Swal.fire({ icon: "warning", title: "Fornecedor repetido", text: `${textoFornecedor(r)} já está no rateio.` });
                return;
            }
            // O que falta no cadastro (dados bancários, split) a API confere ao gravar
            rateioLinhas[i] = { ...rateioLinhas[i], fornecedor: codigo, nome: nomeFornecedor(r), faltas: [], ativo: r.ativo !== "N" };
            alterado = true;
            desenharRateio();
            $(`#cr_rateio_pct_${i}`).trigger("focus");
        },
    });
}

/** Confere a seção na tela (a API confere de novo, com os dados bancários dos fornecedores). */
function pendenciasRateio(ativo) {
    const p = [];
    const linhas = rateioLinhas.filter((x) => x.fornecedor || x.percentual);
    if (ativo && !linhas.length) p.push({ campo: "#cr_rateio_incluir", texto: "Rateio no banco: inclua ao menos um fornecedor (ou desligue o rateio)" });
    rateioLinhas.forEach((x, i) => {
        if (!x.fornecedor && !x.percentual) return;
        if (!x.fornecedor) p.push({ campo: `#cr_rateio_forn_${i}`, texto: `Rateio no banco: escolha o fornecedor da linha ${i + 1}` });
        if (!(x.percentual > 0) || x.percentual >= 100) p.push({ campo: `#cr_rateio_pct_${i}`, texto: `Rateio no banco: percentual da linha ${i + 1} maior que 0 e menor que 100` });
    });
    const soma = linhas.reduce((s, x) => s + (Number(x.percentual) || 0), 0);
    if (linhas.length && soma >= 100) p.push({ campo: "#cr_rateio_pct_0", texto: "Rateio no banco: a soma dos fornecedores precisa ficar abaixo de 100% (a empresa fica com o restante)" });
    return p;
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
    const cnab = ehCnab();
    const d = {
        banco: $("#cr_banco").val() || "",
        canal: cnab ? $("#cr_canal").val() : "API",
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
    if (cnab) {
        Object.assign(d, {
            pix: "N", quem_nosso_numero: "C", arquivo_teste: $("#cr_arquivo_teste").val() === "S" ? "S" : "N",
            layout_arquivo: String($("#cr_layout_arquivo").val() || "").trim(), layout_lote: String($("#cr_layout_lote").val() || "").trim(),
        });
    }
    const cap = capacidades(d.banco);
    if (cap.pix === false) d.pix = "N";
    if (cap.nossoNumeroBanco === false) d.quem_nosso_numero = "C";
    // Credenciais só no canal API (no CNAB os campos ficam ocultos e não vão para a API)
    const login = !cnab && tipoCredencial(d.banco) === "usuario_senha";
    const secreto = !cnab && tipoCredencial(d.banco) === "cliente_secreto";
    const clientId = cnab || login ? "" : String($("#cr_client_id").val() || "").trim();
    const arquivo = cnab || login || secreto ? null : $("#cr_certificado_arquivo")[0].files[0];
    const clientSecret = secreto ? String($("#cr_client_secret").val() || "").trim() : "";
    const arquivoCrt = secreto ? $("#cr_certificado_crt")[0].files[0] : null;
    const arquivoKey = secreto ? $("#cr_certificado_key")[0].files[0] : null;
    if (secreto) {
        d.certificado_origem = "P";
        if (cap.chavePix) d.chave_pix = d.pix === "S" ? String($("#cr_chave_pix").val() || "").trim() : (conv.chave_pix || "");
    }
    if (cap.numeroCliente === false) d.numero_cliente = d.numero_cliente || "";
    const senha = String($("#cr_certificado_senha").val() || "");
    const usuarioApi = login ? String($("#cr_usuario_api").val() || "").trim() : "";
    const senhaApi = login ? String($("#cr_senha_api").val() || "") : "";

    const pendentes = [];
    const exigir = (ok, campo, texto) => { if (!ok) pendentes.push({ campo, texto }); };
    exigir(d.banco, "#cr_banco", "Banco");
    if (cap.numeroCliente !== false) exigir(d.numero_cliente, "#cr_numero_cliente", "Código do beneficiário (só números)");
    exigir(d.conta_corrente, "#cr_conta_corrente", "Conta corrente (só números)");
    if (d.quem_nosso_numero === "C") exigir(d.proximo_nosso_numero > 0, "#cr_proximo_nosso_numero", "Próximo nosso número");
    if (cnab) {
        if (d.layout_arquivo && !/^\d{3}$/.test(d.layout_arquivo)) pendentes.push({ campo: "#cr_layout_arquivo", texto: "Versão do layout (arquivo): 3 números, ou em branco para o padrão do banco" });
        if (d.layout_lote && !/^\d{3}$/.test(d.layout_lote)) pendentes.push({ campo: "#cr_layout_lote", texto: "Versão do layout (lote): 3 números, ou em branco para o padrão do banco" });
        if (pendentes.some((p) => /layout/.test(p.campo))) $("#cr_avancado_cnab").prop("open", true);
    }
    if (login) {
        // Digitou um, precisa do outro; em branco os dois = mantém os gravados ou usa os do SAX desktop
        const digitou = !!(usuarioApi || senhaApi);
        if (digitou || (d.ativo === "S" && !cred.login_api && !cred.login_desktop)) {
            const sufixo = digitou ? "" : " (para ligar a cobrança)";
            exigir(usuarioApi, "#cr_usuario_api", `Usuário da API${sufixo}`);
            exigir(senhaApi, "#cr_senha_api", `Senha da API${sufixo}`);
        }
    } else if (secreto) {
        // Um arquivo sem o outro não serve; ao ligar, o que faltar pode vir do SAX desktop
        if (!!arquivoCrt !== !!arquivoKey) exigir(false, arquivoCrt ? "#cr_certificado_key" : "#cr_certificado_crt", "Envie os dois arquivos do certificado: o .crt e o .key");
        if (d.ativo === "S" && !cred.desktop_disponivel) {
            exigir(clientId || cred.client_id, "#cr_client_id", "Client ID (para ligar a cobrança)");
            exigir(clientSecret || cred.possui_secret, "#cr_client_secret", "Client secret (para ligar a cobrança)");
            exigir(arquivoCrt || cred.certificado_pem, "#cr_certificado_crt", "Certificado (.crt) e chave (.key) (para ligar a cobrança)");
        }
        if (d.ativo === "S" && cap.chavePix && d.pix === "S") exigir(d.chave_pix, "#cr_chave_pix", "Chave Pix do boleto (ou desligue o Pix no boleto)");
    } else if (d.ativo === "S" && !cnab) {
        exigir(clientId || cred.client_id, "#cr_client_id", "Client ID (para ligar a cobrança)");
        if (d.certificado_origem === "P") exigir(arquivo || cred.titular, "#cr_certificado_arquivo", "Arquivo do certificado (.pfx) (para ligar a cobrança)");
    }
    const comRateio = !$("#cr_bloco_rateio").hasClass("d-none");
    if (comRateio) {
        const rateioAtivo = $("#cr_rateio_ativo").is(":checked");
        pendentes.push(...pendenciasRateio(rateioAtivo));
        d.rateio = {
            ativo: rateioAtivo ? "S" : "N",
            destinatarios: rateioLinhas.filter((x) => x.fornecedor).map((x) => ({ fornecedor: x.fornecedor, percentual: x.percentual })),
        };
    }
    if (arquivo && !/\.(pfx|p12)$/i.test(arquivo.name)) pendentes.push({ campo: "#cr_certificado_arquivo", texto: "O certificado precisa ser um arquivo .pfx (ou .p12)" });
    if (pendentes.length) {
        pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
        Swal.fire({ icon: "warning", title: "Revise a cobrança registrada", html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>` })
            .then(() => $(pendentes[0].campo).trigger("focus"));
        return;
    }
    if (clientId) d.client_id = clientId;
    if (clientSecret) d.client_secret = clientSecret;
    if (arquivoCrt && arquivoKey) {
        try {
            d.certificado = { crt: await lerArquivo(arquivoCrt), key: await lerArquivo(arquivoKey) };
        } catch (e) {
            Swal.fire({ icon: "error", title: "Certificado não lido", text: "Não foi possível ler os arquivos do certificado. Escolha os dois arquivos de novo." });
            return;
        }
    }
    if (usuarioApi) d.usuario_api = usuarioApi;
    if (senhaApi) d.senha_api = senhaApi;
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
    toastr["success"](ligou
        ? (ehArquivo(r.dados.canal)
            ? "Cobrança pelo Maestria ERP ligada. Os boletos novos entram na fila da remessa (Recebimentos > Remessas de cobrança)."
            : capacidades(r.dados.banco).webhook === false
                ? "Cobrança pelo Maestria ERP ligada. Teste a conexão."
                : "Cobrança pelo Maestria ERP ligada. Teste a conexão e ative o aviso de pagamento.")
        : "Cobrança registrada gravada.", "Sucesso");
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

// A API confere no máximo 31 dias para trás por vez (services/financeiro/cobranca_bancaria/conferencia.js)
const MAX_DIAS_CONFERIR = 31;
const isoDe = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const diasAtras = (dias) => { const d = new Date(); d.setDate(d.getDate() - dias); return isoDe(d); };

/** "Conferir agora": pergunta desde quando buscar no banco (padrão: de onde a última conferência parou). Devolve a data ou null. */
async function perguntarDesde() {
    const max = isoDe(new Date());
    const min = diasAtras(MAX_DIAS_CONFERIR);
    let padrao = conferidoAte || diasAtras(30);
    if (padrao < min) padrao = min;
    if (padrao > max) padrao = max;
    const r = await Swal.fire({
        title: "Conferir pagamentos no banco",
        html: `<p class="text-left small mb-3">O Maestria ERP busca no banco os boletos pagos e baixados a partir da data abaixo e dá baixa nos títulos. Para buscar de novo um período que ficou para trás (ex.: boleto pago antes de ligar a cobrança registrada), escolha uma data anterior, até ${MAX_DIAS_CONFERIR} dias atrás. Pagamento já baixado não é baixado de novo.</p>
            <label class="d-block text-left mb-1" for="cr_conferir_desde">Conferir a partir de</label>
            <input type="date" id="cr_conferir_desde" class="form-control" value="${padrao}" min="${min}" max="${max}">`,
        showCancelButton: true, confirmButtonText: "Conferir", cancelButtonText: "Cancelar", focusConfirm: false,
        preConfirm: () => {
            const v = String($("#cr_conferir_desde").val() || "");
            if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return Swal.showValidationMessage("Informe a data.");
            if (v > max) return Swal.showValidationMessage("A data não pode ser futura.");
            if (v < min) return Swal.showValidationMessage(`Informe uma data a partir de ${dataBr(min)}.`);
            return v;
        },
    });
    return r.isConfirmed ? r.value : null;
}

async function rotina(conferir) {
    const botao = conferir ? "#cr_conferir" : "#cr_processar";
    let corpo = { conferir };
    if (conferir && capacidades(conv && conv.banco).conferenciaPorTitulo) {
        // Banco consultado boleto a boleto (Cresol): a conferência pela tela consulta todos os boletos em aberto, sem data
        corpo = { conferir, tipo: Number(tipoId) };
    } else if (conferir) {
        const desde = await perguntarDesde();
        if (!desde) return;
        corpo = { conferir, tipo: Number(tipoId), desde };
    }
    const porTitulo = conferir && !corpo.desde;
    const estimativa = porTitulo && registrados ? ` (cerca de ${registrados.toLocaleString("pt-BR")} ${registrados === 1 ? "boleto" : "boletos"})` : "";
    const $b = $(botao);
    const textoBotao = $b.html();
    $b.prop("disabled", true).html(`<span class="spinner-border spinner-border-sm mr-1" role="status" aria-hidden="true"></span> ${conferir ? "Consultando…" : "Processando…"}`);
    // Aviso enquanto espera: a conferência boleto a boleto (Cresol) pode levar minutos; o resultado substitui este aviso
    Swal.fire({
        title: conferir ? "Consultando o banco…" : "Processando…",
        html: conferir
            ? (porTitulo
                ? `<p class="mb-0">O Maestria ERP está consultando no banco, um a um, os boletos dos títulos em aberto${escapar(estimativa)}. Isso pode levar alguns minutos; não feche esta tela.</p>`
                : `<p class="mb-0">O Maestria ERP está buscando no banco os boletos pagos e baixados desde ${escapar(dataBr(corpo.desde))}. Aguarde.</p>`)
            : '<p class="mb-0">Enviando ao banco os boletos novos, alterações e baixas pendentes. Aguarde.</p>',
        allowOutsideClick: false, allowEscapeKey: false, showConfirmButton: false,
        didOpen: () => Swal.showLoading(),
    });
    const r = await api_requisicao("POST", "/cobranca_bancaria/rotina", corpo);
    $b.prop("disabled", false).html(textoBotao);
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
        else partes.push(`conferência${c.consultados !== undefined ? ` (${c.consultados} ${c.consultados === 1 ? "boleto consultado" : "boletos consultados"})` : ""}: ${c.eventos || 0} ${c.eventos === 1 ? "ocorrência nova" : "ocorrências novas"}, ${c.baixados || 0} ${c.baixados === 1 ? "título baixado" : "títulos baixados"}${c.erros ? `, ${c.erros} com erro` : ""}${c.completo === false ? " (o arquivo do banco ainda não ficou pronto; tente mais tarde)" : ""}`);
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
    conferidoAte = d.conferido_ate || "";
    registrados = Number((d.situacoes || {}).REGISTRADO) || 0;
    const sit = d.situacoes || {};
    const fila = d.fila || {};
    const cnab = ehArquivo(conv.canal);
    const condicao = (valor, rotulo) => JSON.stringify({ op: "E", itens: [{ campo: "boleto_banco", operador: "em", valor: [valor], rotulos: { [valor]: rotulo } }] });
    const chips = SITUACOES.filter(([chave]) => cnab || chave !== "ENVIADO").map(([chave, rotuloApi, cor, dicaApi]) => {
        const rotulo = cnab && chave === "PENDENTE" ? "Na fila da remessa" : rotuloApi;
        const dica = cnab && chave === "PENDENTE" ? "Boletos já gerados (com nosso número), que vão na próxima remessa" : cnab && chave === "REGISTRADO" ? "Confirmados pelo banco no retorno e em aberto" : dicaApi;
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
    const naFila = Number(fila.PENDENTE) || 0;
    const remessas = `${window.base_url || ""}/financial/collection_remittance`;
    const blocoRemessa = cnab ? `
        <div class="border rounded p-2 mb-2 d-flex flex-wrap align-items-center" style="gap:.5rem">
            <div class="mr-auto small"><b>Na fila para a próxima remessa:</b> ${naFila ? `${naFila.toLocaleString("pt-BR")} ${naFila === 1 ? "comando" : "comandos"} (boletos novos, alterações e baixas)` : "nada"} · próxima remessa nº ${escapar(conv.seq_remessa || 1)}</div>
            <a class="btn btn-sm btn-outline-secondary" href="${remessas}?tipo=${encodeURIComponent(tipoId)}"><i class="fas fa-exchange-alt mr-1"></i>Remessas de cobrança</a>
            ${naFila && conv.ativo ? `<a class="btn btn-sm btn-primary" href="${remessas}?gerar=${encodeURIComponent(tipoId)}"><i class="fas fa-file-export mr-1"></i>Gerar remessa</a>` : ""}
        </div>` : "";
    $r.html(`
        <div class="d-flex flex-wrap">${chips}</div>
        ${blocoRemessa}
        ${comandos && !cnab ? `<p class="small mb-2">Comandos ao banco: ${comandos}</p>` : ""}
        <div class="small mb-2${cnab ? " d-none" : ""}">
            <div><b>Última conferência:</b> ${d.ultima_conferencia ? escapar(dataHora(d.ultima_conferencia)) : "ainda não feita"}${d.conferido_ate ? ` · movimento conferido até ${dataBr(d.conferido_ate)}` : ""}</div>
            ${d.ultima_mensagem ? `<div class="text-muted">${escapar(d.ultima_mensagem)}</div>` : ""}
            <div${capacidades(conv.banco).webhook === false ? " class=\"d-none\"" : ""}><b>Aviso de pagamento:</b> ${webhook.id ? `ativo${webhook.situacao ? ` (${escapar(webhook.situacao)})` : ""}` : "não ativado"}${webhook.url ? `<div class="text-muted" style="word-break:break-all">${escapar(webhook.url)}</div>` : ""}</div>
        </div>
        <details${ocorr.length ? "" : " class=\"d-none\""}><summary class="small font-weight-bold mb-1">Últimas ocorrências do banco</summary>
            <div class="table-responsive"><table class="table table-sm grid-padrao mb-0"><thead><tr><th>Data</th><th>Ocorrência</th><th>Título</th><th class="text-right">Valor pago</th><th>Mensagem</th></tr></thead><tbody>${linhas}</tbody></table></div>
        </details>`);
}

async function confirmarAtivo() {
    const ligar = $("#cr_ativo").is(":checked");
    const automatico = $("#cr_registro").val() === "A";
    const cnab = ehCnab();
    const semAlterarValor = capacidades().alterarValor === false;
    const nomeBanco = perfilBanco().nome || "do banco";
    const r = await Swal.fire({
        icon: "question",
        title: ligar ? "Ligar a cobrança pelo Maestria ERP?" : "Desligar a cobrança pelo Maestria ERP?",
        html: ligar
            ? `<div class="text-left"><p>${cnab
                ? `Depois de gravar, o Maestria ERP gera os boletos deste tipo (com nosso número e linha digitável) e junta os boletos novos, as alterações e as baixas no arquivo de remessa${automatico ? " — todo título novo, de qualquer rotina (faturamento, contratos, lançamento manual, SAX desktop), entra sozinho na fila" : ""}. A remessa é gerada e o retorno importado em Recebimentos &gt; Remessas de cobrança.`
                : `Depois de gravar, o Maestria ERP ${semAlterarValor ? "registra e baixa" : "registra, altera e baixa"} no banco os boletos deste tipo${automatico ? " — todo título novo, de qualquer rotina (faturamento, contratos, lançamento manual, SAX desktop), é registrado sozinho" : ""}.${semAlterarValor ? ` A API da ${nomeBanco} não altera o valor do boleto: quando o valor do título muda, o Maestria ERP baixa o boleto e registra um novo, que precisa ser enviado de novo ao cliente.` : ""}`}</p>
                <p class="mb-0"><b>O SAX desktop deixa de gerar boleto novo, arquivo de remessa e registro pela API para este tipo.</b> A 2ª via dos boletos continua funcionando nele.</p></div>`
            : `<div class="text-left"><p>${cnab ? "Os boletos já enviados continuam no banco; importe os retornos que o banco ainda devolver em Recebimentos &gt; Remessas de cobrança." : "Os boletos já registrados continuam no banco e as baixas pelo banco continuam chegando até você conferir."}</p><p class="mb-0">Títulos novos deste tipo deixam de ser registrados pelo Maestria ERP, e o SAX desktop volta a gerar boleto, remessa e registro para este tipo.</p></div>`,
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
        if (this.id === "cr_banco") $("#cr_certificado_pem_atual").html(certificadoPemAtual());
        atualizarVisibilidade();
    });
    // Rateio no banco
    $card.on("click", ".cr-rateio-buscar", function () { escolherFornecedorRateio(Number($(this).closest(".cr-rateio-linha").attr("data-i"))); });
    $card.on("input", ".cr-rateio-pct", function () {
        const i = Number($(this).closest(".cr-rateio-linha").attr("data-i"));
        rateioLinhas[i].percentual = lerPercentual($(this).val());
        alterado = true;
        atualizarEmpresaRateio();
    });
    $card.on("click", ".cr-rateio-remover", function () {
        rateioLinhas.splice(Number($(this).closest(".cr-rateio-linha").attr("data-i")), 1);
        alterado = true;
        desenharRateio();
    });
    $("#cr_rateio_incluir").on("click", () => {
        if (rateioLinhas.length >= maximoRateio()) return;
        rateioLinhas.push({ fornecedor: 0, nome: "", percentual: 0, faltas: [], ativo: true });
        alterado = true;
        desenharRateio();
        escolherFornecedorRateio(rateioLinhas.length - 1);
    });
    $("#cr_rateio_ativo").on("change", () => {
        if ($("#cr_rateio_ativo").is(":checked") && !rateioLinhas.length) $("#cr_rateio_incluir").trigger("click");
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
