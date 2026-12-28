import { consultarApi } from "../../helpers/api/consulta.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { buscarCliente, textoCliente } from "../../helpers/buscas/cliente.js";
import { escapar } from "../../helpers/acoes_registro.js";

/*
 * Enviar Email Personalizado (/gestao_vendas/email), como o TFRM_EnviarEmailPersonalizado do desktop: empresa que
 * envia, cliente (e-mails do cadastro e dos contatos para marcar), modelo (o texto vem com os dados da empresa e do
 * cliente), formato, assunto, mensagem e até 5 anexos. O envio usa o servidor do e-mail do financeiro da empresa e fica
 * registrado no log e no histórico de contatos do cliente.
 */

const API = "/gestao_vendas/email";
let tela = null; // opções: empresas, modelos, limites
let cliente = null;
let anexos = []; // [{ nome, tipo, tamanho, conteudo (base64) }]

const tamanho = (b) => (b >= 1048576 ? `${(b / 1048576).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const totalAnexos = () => anexos.reduce((s, a) => s + a.tamanho, 0);

function avisoEmpresa() {
    const e = tela.empresas.find((x) => x.codigo === Number($("#empresa").val()));
    $("#aviso_empresa").toggleClass("d-none", !e || e.email_configurado);
}

// ---------------------------------------------------------------- cliente e destinatários

function desenharContatos() {
    if (!cliente) return;
    const html = cliente.contatos.map((c, i) => `<label class="contato-email mb-0" for="ct_${i}">
        <input type="checkbox" class="marcar-contato" id="ct_${i}" value="${escapar(c.email)}" ${c.valido ? "" : "disabled"}>
        <span class="flex-grow-1"><b>${escapar(c.nome || "Cadastro do cliente")}</b><br><span class="${c.valido ? "" : "text-danger"}">${escapar(c.email)}${c.valido ? "" : " (e-mail inválido)"}</span></span>
    </label>`).join("");
    $("#contatos").removeClass("text-muted").html(html || '<span class="text-muted">O cliente não tem e-mail no cadastro nem nos contatos. Digite o destinatário em "Para".</span>');
}

async function escolherCliente(r) {
    const resp = await consultarApi(`${API}/cliente/${r.codigo}`);
    if (!resp.ok) { avisarErroApi(resp, "Cliente"); return; }
    cliente = resp.dados;
    $("#cliente_texto").val(textoCliente(r));
    desenharContatos();
    // O primeiro e-mail válido já vem marcado (como o desktop, que sugeria o e-mail do cadastro)
    const primeiro = $(".marcar-contato:not(:disabled)").first().prop("checked", true);
    $("#para").val(primeiro.length ? primeiro.val() : "");
    if ($("#modelo").val()) aplicarModelo();
}

function atualizarPara() {
    const marcados = $(".marcar-contato:checked").toArray().flatMap((c) => c.value.split(/[;,]/)).map((e) => e.trim()).filter(Boolean);
    $("#para").val([...new Set(marcados)].join("; "));
}

// ---------------------------------------------------------------- modelo

async function aplicarModelo() {
    const modelo = Number($("#modelo").val());
    if (!modelo) return;
    const r = await api_requisicao("POST", `${API}/montar`, { modelo, empresa: Number($("#empresa").val()), cliente: cliente ? cliente.codigo : 0 });
    if (!r.ok) { avisarErroApi(r, "Modelo"); return; }
    $(`#formato_${r.dados.formato}`).prop("checked", true).trigger("change");
    $("#mensagem").val(r.dados.mensagem);
    if (!cliente) toastr["info"]("Escolha o cliente para preencher os dados dele no texto.");
}

/** Modelo vindo de outra tela: escolhe também a empresa dele, para o texto sair com os dados certos. */
function escolherModelo(id) {
    const modelo = tela.modelos.find((m) => m.id === id);
    if (!modelo) { toastr["warning"]("O modelo escolhido não foi encontrado entre os modelos de clientes."); return; }
    if (tela.empresas.some((e) => e.codigo === modelo.empresa)) $("#empresa").val(modelo.empresa);
    avisoEmpresa();
    $("#modelo").val(id);
    aplicarModelo();
}

// ---------------------------------------------------------------- anexos

function desenharAnexos() {
    $("#anexos").html(anexos.map((a, i) => `<li><span class="text-truncate"><i class="fas fa-file mr-1 text-muted"></i>${escapar(a.nome)} <small class="text-muted">${tamanho(a.tamanho)}</small></span>
        <button type="button" class="btn btn-sm btn-link text-danger tirar-anexo" data-i="${i}" aria-label="Tirar ${escapar(a.nome)}"><i class="fas fa-times"></i></button></li>`).join(""));
    $("#resumo_anexos").text(anexos.length ? `(${anexos.length} de ${tela.limites.anexos} · ${tamanho(totalAnexos())})` : `(até ${tela.limites.anexos}, ${tamanho(tela.limites.anexos_bytes)} no total)`);
}

const lerArquivo = (f) => new Promise((ok, erro) => {
    const leitor = new FileReader();
    leitor.onload = () => ok({ nome: f.name, tipo: f.type, tamanho: f.size, conteudo: String(leitor.result).split(",")[1] || "" });
    leitor.onerror = erro;
    leitor.readAsDataURL(f);
});

async function anexar(arquivos) {
    for (const f of arquivos) {
        if (anexos.length >= tela.limites.anexos) { toastr["warning"](`Máximo de ${tela.limites.anexos} anexos.`); break; }
        if (!f.size) { toastr["warning"](`${escapar(f.name)} está vazio.`); continue; }
        if (totalAnexos() + f.size > tela.limites.anexos_bytes) { toastr["warning"](`${escapar(f.name)} passa do limite de ${tamanho(tela.limites.anexos_bytes)} nos anexos.`); continue; }
        try { anexos.push(await lerArquivo(f)); } catch (e) { toastr["error"](`Não foi possível ler ${escapar(f.name)}.`); }
    }
    desenharAnexos();
}

// ---------------------------------------------------------------- envio

function limpar() {
    cliente = null;
    anexos = [];
    $("#cliente_texto, #para, #assunto, #mensagem").val("");
    $("#modelo").val("");
    $("#formato_M").prop("checked", true).trigger("change");
    $("#contatos").addClass("text-muted").text("Escolha o cliente para ver os e-mails do cadastro e dos contatos.");
    desenharAnexos();
}

async function enviar() {
    if (!cliente) { toastr["warning"]("Escolha o cliente."); return; }
    const corpo = {
        empresa: Number($("#empresa").val()), cliente: cliente.codigo, modelo: Number($("#modelo").val()) || 0, para: $("#para").val(),
        assunto: $("#assunto").val().trim(), mensagem: $("#mensagem").val(), formato: $("input[name=formato]:checked").val(),
        anexos: anexos.map(({ nome, tipo, conteudo }) => ({ nome, tipo, conteudo })),
    };
    if (!corpo.para.trim()) { toastr["warning"]("Informe o e-mail do destinatário."); $("#para").trigger("focus"); return; }
    if (!corpo.assunto) { Swal.fire({ icon: "info", title: "Enviar e-mail", text: "Assunto em branco. Favor verificar!" }); return; }
    if (!corpo.mensagem.trim()) { toastr["warning"]("Escreva a mensagem."); $("#mensagem").trigger("focus"); return; }
    const ok = await Swal.fire({
        icon: "question", title: "Enviar e-mail", html: `Enviar para <b>${escapar(corpo.para)}</b>${anexos.length ? ` com ${anexos.length} anexo(s)` : ""}?`,
        showCancelButton: true, confirmButtonText: "Enviar", cancelButtonText: "Voltar",
    });
    if (!ok.isConfirmed) return;
    const $b = $("#btnEnviar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Enviando…');
    const r = await api_requisicao("POST", `${API}/enviar`, corpo);
    $b.prop("disabled", false).html('<i class="fas fa-paper-plane mr-1"></i> Enviar');
    if (!r.ok) { avisarErroApi(r, "Enviar o e-mail"); return; }
    Swal.fire({ icon: "success", title: r.dados.message, text: `Para: ${r.dados.para.join("; ")}` });
    anexos = [];
    desenharAnexos();
}

$(async function () {
    const op = await consultarApi(`${API}/opcoes`);
    if (!op.ok) { avisarErroApi(op, "Enviar Email Personalizado"); return; }
    tela = op.dados;
    $("#empresa").html(tela.empresas.map((e) => `<option value="${e.codigo}">${escapar(e.texto)}</option>`).join(""));
    $("#modelo").append(tela.modelos.map((m) => `<option value="${m.id}">${escapar(m.descricao)} (${m.empresa})</option>`).join(""));
    avisoEmpresa();
    desenharAnexos();

    $("#empresa").on("change", () => { avisoEmpresa(); if ($("#modelo").val()) aplicarModelo(); });
    $("#btnCliente").on("click", () => buscarCliente({ titulo: "Cliente do e-mail", aoSelecionar: escolherCliente }));
    $("#contatos").on("change", ".marcar-contato", atualizarPara);
    $("#modelo").on("change", async () => {
        if ($("#mensagem").val().trim() && $("#modelo").val()) {
            const ok = await Swal.fire({ icon: "question", title: "Trocar a mensagem", text: "A mensagem escrita será trocada pelo texto do modelo.", showCancelButton: true, confirmButtonText: "Trocar", cancelButtonText: "Manter" });
            if (!ok.isConfirmed) return;
        }
        aplicarModelo();
    });
    $("input[name=formato]").on("change", () => $("#mensagem").toggleClass("html", $("#formato_H").is(":checked")));
    $("#arquivos").on("change", async function () { await anexar([...this.files]); this.value = ""; });
    $("#anexos").on("click", ".tirar-anexo", function () { anexos.splice(Number(this.dataset.i), 1); desenharAnexos(); });
    $("#btnLimpar").on("click", limpar);
    $("#form-email").on("submit", enviar);

    // Aberta de outra tela: "Enviar e-mail" do Dashboard da Gestão de Vendas (?cliente=<código>&nome=&apelido=) e
    // "Enviar e-mail com este modelo" da Configuração de Email (?modelo=<código>). Aqui nada é enviado sozinho
    const url = new URLSearchParams(location.search);
    if (/^\d+$/.test(url.get("modelo") || "")) escolherModelo(Number(url.get("modelo")));
    if (/^\d+$/.test(url.get("cliente") || "")) {
        escolherCliente({ codigo: Number(url.get("cliente")), nome: url.get("nome") || "", apelido: url.get("apelido") || "" });
    }
});
