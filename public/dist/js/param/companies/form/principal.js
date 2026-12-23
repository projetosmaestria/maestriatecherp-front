import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";

/*
 * Formulário de Parâmetros > Empresas (editar e visualizar; a criação é feita pelo suporte).
 * Dados de GET /empresa/:id/cadastro (lista branca, sem senhas); grava com PUT /empresa/:id (315.03).
 * O CNPJ é só leitura (troca pelo suporte); a situação só o supervisor altera (a API confere de novo).
 */

let alterado = false;
let empresa = null;
const logos = {};

const TEXTOS = [
    "razao_social", "nome_fantasia", "nome_reduz", "inscricao", "cmc", "cnae", "suframa",
    "cep", "endereco", "numero", "complemento", "bairro", "cidade", "cod_cidade_ibge", "telefone", "fax", "site", "email",
    "nome_con", "crc_con", "cpf_con", "cnpj_con", "cep_con", "end_con", "num_con", "com_con", "bai_con", "cid_con", "tel_con", "cel_con", "ema_con",
    "msg1", "msg2", "msg3", "garantia", "validade", "observacoes", "dias_certificado",
    "nome_email", "host_email", "usuario_email", "porta_email", "host_email_finan", "usuario_email_finan", "porta_email_finan",
    "nome_email_orcamento", "host_email_orcamento", "usuario_email_orcamento", "porta_email_orcamento", "assinatura_email_orcamento",
];
const SELECOES = [
    "ativ_empr", "situacao", "regime_tribut", "regime_tribut_servico", "lucro", "estado", "est_con",
    "decimal_prod_unit", "decimal_prod_qtde", "decimal_prod_unit_vendas", "decimal_prod_qtde_vendas",
    "decimal_prod_unit_compras", "decimal_prod_qtde_compras", "decimal_prod_unit_servico", "decimal_prod_qtde_servico",
    "tls_financeiro_tipo", "tls_orcamento_tipo", "tipo_config_email_orcamento",
];
const MARCACOES = ["contrib", "avisa_vencimento_certificado", "autent_email", "autent_email_finan", "tls_financeiro", "autenticacao_email_orcamento", "tls_orcamento"];
const SENHAS = ["senha_email", "senha_email_finan", "senha_email_orcamento"];
const MODELOS = { 55: "NF-e", 65: "NFC-e", 57: "CT-e", 58: "MDF-e", 99: "NFS-e" };

const urlBase = () => window.base_url || "";
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(d || "") ? d.slice(0, 10).split("-").reverse().join("/") : "");
const digitos = (t) => String(t || "").replace(/\D/g, "");
const ehSupervisor = () => $(".tela").data("supervisor") === 1;

function preencher(e) {
    TEXTOS.forEach((c) => $("#" + c).val(e[c] === null || e[c] === undefined ? "" : String(e[c])));
    SELECOES.forEach((c) => { if (e[c] !== null && e[c] !== undefined) $("#" + c).val(String(e[c])); });
    MARCACOES.forEach((c) => $("#" + c).prop("checked", e[c] === "S"));
    $("#cnpj").val(e.cnpj || "");
    $("#data_cadastro_texto").val(dataBr(e.data_cadastro) || "—");
    $("#ambiente_texto").val(e.ambiente_nfe === 0 ? "Produção" : e.ambiente_nfe === 1 ? "Homologação" : "Não configurado");
    $("#selos_empresa").html([
        e.situacao === "I" ? '<span class="badge badge-secondary">Inativa</span>' : '<span class="badge badge-success">Ativa</span>',
        e.empresa_login ? '<span class="badge badge-info">Empresa do login</span>' : "",
    ].join(" "));

    // Certificado: vencimento e alerta (o vencimento vem do desktop)
    if (e.data_vencimento_certificado) {
        const dias = Math.round((new Date(e.data_vencimento_certificado + "T12:00:00") - new Date(new Date().toISOString().slice(0, 10) + "T12:00:00")) / 86400000);
        $("#vencimento_texto").val(`${dataBr(e.data_vencimento_certificado)} (${dias < 0 ? `vencido há ${-dias} dia(s)` : `${dias} dia(s)`})`);
        if (dias <= Math.max(Number(e.dias_certificado) || 0, 30)) $("#vencimento_texto").addClass(dias < 0 ? "is-invalid" : "border-warning");
    } else $("#vencimento_texto").val("Não informado");
    $("#lista_series").html(e.series && e.series.length
        ? `<h6>Séries que geram nota</h6><div class="d-flex flex-wrap" style="gap:.5rem">${e.series.map((s) => `<span class="badge badge-light border p-2">${escapar(s.nome)} · série ${escapar(s.serie)} · ${escapar(MODELOS[s.modelo] || s.modelo)} · última ${Number(s.ultima || 0).toLocaleString("pt-BR")}</span>`).join("")}</div>`
        : '<p class="text-muted mb-0">Nenhuma série própria que gere nota.</p>');

    // Senhas: só se estão configuradas
    [["senha_email", e.acesso_email_configurado], ["senha_email_finan", e.acesso_email_finan_configurado], ["senha_email_orcamento", e.acesso_email_orcamento_configurado]].forEach(([c, ok]) => {
        $("#ajuda_" + c).text(ok ? "Senha configurada (nunca é exibida). Deixe em branco para manter; digite para alterar." : "Nenhuma senha configurada.");
        $("#" + c).attr("placeholder", ok ? "••••••••" : "");
    });
}

async function carregarLogo(tipo, configurada) {
    if (!configurada) return;
    const r = await api_requisicao("GET", `/empresa/${$("#id").val()}/logo?tipo=${tipo}`);
    if (r.ok && r.dados && r.dados.base64) mostrarLogo(tipo, `data:${r.dados.mime};base64,${r.dados.base64}`);
}

function mostrarLogo(tipo, src) {
    $("#img_" + tipo).attr("src", src || "").toggleClass("d-none", !src);
    $("#sem_" + tipo).toggleClass("d-none", !!src);
}

function coletar() {
    const d = {};
    TEXTOS.forEach((c) => (d[c] = String($("#" + c).val() ?? "").trim()));
    SELECOES.forEach((c) => (d[c] = $("#" + c).val()));
    MARCACOES.forEach((c) => (d[c] = $("#" + c).is(":checked") ? "S" : "N"));
    if (!ehSupervisor()) delete d.situacao;
    SENHAS.forEach((c) => { if ($("#" + c).val()) d[c] = $("#" + c).val(); });
    Object.entries(logos).forEach(([tipo, valor]) => {
        if (valor === null) d[`${tipo}_remover`] = true;
        else d[tipo] = valor;
    });
    return d;
}

function validar() {
    const pendentes = [];
    $(".is-invalid").not("#vencimento_texto").removeClass("is-invalid");
    const d = coletar();
    const exigir = (campo, texto, secao) => { if (!d[campo]) pendentes.push({ campo: "#" + campo, texto, secao }); };
    exigir("razao_social", "Razão social");
    exigir("nome_fantasia", "Nome fantasia");
    exigir("nome_reduz", "Nome reduzido");
    exigir("inscricao", "Inscrição estadual (ou ISENTO)");
    exigir("cmc", "Inscrição municipal");
    if (digitos(d.cep).length !== 8) pendentes.push({ campo: "#cep", texto: "CEP com 8 dígitos" });
    exigir("cidade", "Cidade");
    exigir("estado", "UF");
    const email = (v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
    if (!email(d.email)) pendentes.push({ campo: "#email", texto: "E-mail" });
    if (!email(d.ema_con)) pendentes.push({ campo: "#ema_con", texto: "E-mail do contador", secao: "#secao_contador" });
    if (d.host_email_orcamento && !(Number(d.porta_email_orcamento) > 0)) pendentes.push({ campo: "#porta_email_orcamento", texto: "Porta do e-mail dos orçamentos", secao: "#secao_email" });
    if (d.dias_certificado && (!/^\d+$/.test(d.dias_certificado) || Number(d.dias_certificado) > 365)) pendentes.push({ campo: "#dias_certificado", texto: "Dias de antecedência do aviso (0 a 365)", secao: "#secao_certificado" });
    if (!pendentes.length) return true;
    pendentes.forEach((p) => {
        $(p.campo).addClass("is-invalid");
        if (p.secao) $(p.secao).collapse("show");
    });
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${p.texto}</li>`).join("")}</ul>` })
        .then(() => $(pendentes[0].campo).trigger("focus"));
    return false;
}

async function salvar() {
    if (!validar()) return;
    const d = coletar();
    // Inativar/ativar: aviso forte antes (a empresa some das telas e do login)
    if (ehSupervisor() && d.situacao && d.situacao !== empresa.situacao) {
        const r = await Swal.fire({
            icon: "warning",
            title: d.situacao === "I" ? "Inativar a empresa?" : "Ativar a empresa?",
            html: d.situacao === "I"
                ? "A empresa deixa de aparecer nas telas e nos selects de empresa e <b>não pode mais ser usada no login</b> do Maestria ERP. Notas, títulos e pedidos já lançados continuam gravados."
                : "A empresa volta a aparecer nas telas e no login.",
            showCancelButton: true,
            confirmButtonText: d.situacao === "I" ? "Inativar" : "Ativar",
            cancelButtonText: "Cancelar",
            confirmButtonColor: d.situacao === "I" ? "#dc3545" : undefined,
        });
        if (!r.isConfirmed) return;
    }
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const resultado = await api_requisicao("PUT", "/empresa/" + $("#id").val(), d);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar a empresa");
        return;
    }
    alterado = false;
    toastr["success"]("Empresa atualizada.", "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/param/companies"), 600);
}

function consultarCep(substituir) {
    const cep = digitos($("#cep").val());
    if (cep.length !== 8) {
        if (substituir) toastr["warning"]("Informe o CEP com 8 dígitos.");
        return;
    }
    $.getJSON(`https://viacep.com.br/ws/${cep}/json/`).done((r) => {
        if (r.erro) {
            toastr["warning"]("CEP não encontrado. Preencha o endereço manualmente.");
            return;
        }
        // Consulta externa só preenche campos vazios, salvo quando o usuário pede (botão)
        const preencherCampo = (id, valor) => { if (valor && (substituir || !$(id).val())) $(id).val(valor); };
        preencherCampo("#endereco", r.logradouro);
        preencherCampo("#bairro", r.bairro);
        preencherCampo("#cidade", r.localidade);
        preencherCampo("#estado", r.uf);
        preencherCampo("#cod_cidade_ibge", r.ibge);
        if (!$("#numero").val()) $("#numero").trigger("focus");
        alterado = true;
    }).fail(() => toastr["warning"]("Não foi possível consultar o CEP agora. Preencha o endereço manualmente."));
}

// ---------- Alíquota do Simples Nacional ----------

async function carregarSimples() {
    const leitura = !$("#btn_incluir_simples").length;
    const r = await api_requisicao("GET", `/empresa/${$("#id").val()}/aliquota_simples`);
    if (!r.ok) {
        $("#lista_simples").html('<p class="text-muted mb-0">Não foi possível carregar as alíquotas.</p>');
        return;
    }
    const lista = r.dados.data;
    $("#lista_simples").html(lista.length ? `<div class="table-responsive"><table class="table table-sm grid-padrao mb-0"><thead><tr><th>Mês</th><th class="text-right">Alíquota</th><th>Lançada em</th><th></th></tr></thead><tbody>${lista.map((a) => `
        <tr><td>${escapar(String(a.mes).charAt(0) + String(a.mes).slice(1).toLowerCase())}/${escapar(a.ano)}</td><td class="text-right grid-numero">${a.aliquota.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}%</td>
        <td>${dataBr(a.data)}${a.utilizada ? ' <span class="badge badge-light border">usada em nota</span>' : ""}</td>
        <td class="text-right">${leitura || a.utilizada ? "" : `<button type="button" class="btn btn-sm btn-link text-danger p-0 excluir-simples" data-id="${a.id}" title="Excluir"><i class="fas fa-trash-alt"></i></button>`}</td></tr>`).join("")}</tbody></table></div>`
        : '<p class="text-muted mb-0">Nenhuma alíquota lançada.</p>');
}

function iniciarSimples() {
    let carregado = false;
    $("#secao_simples").on("show.bs.collapse", () => { if (!carregado) { carregado = true; carregarSimples(); } });
    $("#btn_incluir_simples").on("click", async () => {
        const aliquota = $("#simples_aliquota").val().trim();
        if (!aliquota) { $("#simples_aliquota").addClass("is-invalid").trigger("focus"); return; }
        const r = await api_requisicao("POST", `/empresa/${$("#id").val()}/aliquota_simples`, { aliquota, mes: $("#simples_mes").val() });
        if (!r.ok) { avisarErroApi(r, "Não foi possível incluir a alíquota"); return; }
        $("#simples_aliquota").val("").removeClass("is-invalid");
        toastr["success"]("Alíquota incluída.");
        carregarSimples();
    });
    $("#lista_simples").on("click", ".excluir-simples", async function () {
        const c = await Swal.fire({ icon: "question", title: "Excluir esta alíquota?", showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar" });
        if (!c.isConfirmed) return;
        const r = await api_requisicao("DELETE", `/empresa/${$("#id").val()}/aliquota_simples/${$(this).data("id")}`);
        if (!r.ok) { avisarErroApi(r, "Não foi possível excluir a alíquota"); return; }
        toastr["success"]("Alíquota excluída.");
        carregarSimples();
    });
}

async function carregar() {
    const r = await api_requisicao("GET", `/empresa/${$("#id").val()}/cadastro`);
    if (!r.ok || !r.dados) {
        await avisarErroApi(r.status ? r : { status: 404, mensagem: "Empresa não encontrada." }, "Empresa não disponível");
        location.href = urlBase() + "/param/companies";
        return;
    }
    empresa = r.dados;
    preencher(empresa);
    carregarLogo("logomarca", empresa.logomarca_configurada);
    carregarLogo("logonfe", empresa.logonfe_configurada);
}

/**
 * "Testar envio" (POST /empresa/:id/email_teste, 315.03): manda um e-mail de teste com os dados da tela (campos
 * vazios usam os gravados; a senha em branco usa a gravada) para o endereço informado.
 */
async function testarEmail($botao) {
    const conta = $botao.data("conta");
    const sufixo = conta === "orcamento" ? "_orcamento" : "";
    const escolha = await Swal.fire({
        title: conta === "orcamento" ? "Testar a conta dos orçamentos" : "Testar a conta das notas fiscais",
        input: "email", inputLabel: "Mandar o e-mail de teste para", inputValue: $("#email").val() || "",
        validationMessage: "Informe um e-mail válido.", showCancelButton: true, confirmButtonText: "Enviar teste", cancelButtonText: "Voltar",
    });
    if (!escolha.isConfirmed) return;
    const v = (c) => String($("#" + c).val() ?? "").trim();
    const corpo = {
        conta, para: escolha.value.trim(), email: v("email"),
        nome: v(conta === "orcamento" ? "nome_email_orcamento" : "nome_email"),
        host: v("host_email" + sufixo), porta: v("porta_email" + sufixo), usuario: v("usuario_email" + sufixo),
        autenticar: $(conta === "orcamento" ? "#autenticacao_email_orcamento" : "#autent_email").is(":checked") ? "S" : "N",
    };
    if (v("senha_email" + sufixo)) corpo.senha = $("#senha_email" + sufixo).val();
    if (conta === "orcamento") {
        corpo.tls = $("#tls_orcamento").is(":checked") ? "S" : "N";
        corpo.tls_tipo = v("tls_orcamento_tipo");
        corpo.assinatura = v("assinatura_email_orcamento");
    }
    $botao.prop("disabled", true);
    toastr["info"]("Enviando o e-mail de teste…");
    const r = await api_requisicao("POST", `/empresa/${$("#id").val()}/email_teste`, corpo);
    $botao.prop("disabled", false);
    if (!r.ok) return avisarErroApi(r, "O e-mail de teste não foi enviado");
    Swal.fire({ icon: "success", title: "E-mail de teste enviado", text: r.mensagem || "Confira a caixa de entrada (e o spam)." });
}

export function iniciarFormulario(modo) {
    $(function () {
        carregar();
        iniciarHistorico({ tabela: "empresas", registroId: $("#id").val() });
        iniciarSimples();
        if (modo === "view") return;

        if ($.fn.inputmask) {
            $("#cep, #cep_con").inputmask({ mask: "99999-999", showMaskOnHover: false });
        }
        $("#cep").on("blur", () => consultarCep(false));
        $("#btn_cep").on("click", () => consultarCep(true));

        $(".arquivo-logo").on("change", function () {
            const tipo = $(this).data("logo");
            const arquivo = this.files && this.files[0];
            if (!arquivo) return;
            if (!/^image\/(png|jpe?g|gif|bmp)$/.test(arquivo.type)) { toastr["warning"]("Use uma imagem JPG, PNG, GIF ou BMP."); return; }
            if (arquivo.size > 1024 * 1024) { toastr["warning"]("A imagem pode ter até 1 MB."); return; }
            const leitor = new FileReader();
            leitor.onload = () => { logos[tipo] = leitor.result; mostrarLogo(tipo, leitor.result); alterado = true; };
            leitor.readAsDataURL(arquivo);
            this.value = "";
        });
        $(".remover-logo").on("click", function () {
            const tipo = $(this).data("logo");
            logos[tipo] = null;
            mostrarLogo(tipo, "");
            alterado = true;
        });

        $("#form-empresa").on("input change", () => (alterado = true));
        $("#btn_salvar").on("click", salvar);
        $(".btn-testar-email").on("click", function () { testarEmail($(this)); });
        $("#form-empresa").on("keydown", "input:not(#simples_aliquota)", (e) => {
            if (e.key === "Enter") { e.preventDefault(); salvar(); }
        });
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        $("#razao_social").trigger("focus");
    });
}
