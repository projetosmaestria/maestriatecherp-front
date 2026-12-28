import { api_requisicao, avisarErroApi } from "./api/requisicao.js";
import { escapar } from "./acoes_registro.js";

/*
 * Campos de acesso (usuário, senha e cartão) e de remetente dos Correios, iguais na configuração da empresa (Integrações > Correios)
 * e no contrato do cliente (Clientes > Mais ações). `p` é o prefixo dos ids. A senha nunca volta da API: em branco, mantém a atual.
 */

const REMETENTE = [
    ["nome", "Nome", 100, "col-lg-6 col-12"], ["cep", "CEP", 9, "col-lg-3 col-sm-6 col-12"], ["uf", "UF", 2, "col-lg-3 col-sm-6 col-12"], ["logradouro", "Endereço", 100, "col-lg-6 col-12"],
    ["numero", "Número", 10, "col-lg-2 col-4"], ["complemento", "Complemento", 100, "col-lg-4 col-8"], ["bairro", "Bairro", 100, "col-lg-6 col-12"], ["cidade", "Cidade", 100, "col-lg-6 col-12"],
];
const UFS = "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" ");
const digitos = (t) => String(t || "").replace(/\D/g, "");
const cepFormatado = (t) => digitos(t).slice(0, 8).replace(/^(\d{5})(\d)/, "$1-$2");

export const htmlAcesso = (p, classe = "col-lg-4 col-12") => `
    <div class="${classe} form-group"><label for="${p}_usuario" class="obrigatorio">Usuário</label><input type="text" id="${p}_usuario" class="form-control" maxlength="100" autocomplete="off" spellcheck="false">
        <p class="ajuda mb-0">Usuário do site Meu Correios (CWS).</p></div>
    <div class="${classe} form-group"><label for="${p}_senha" class="obrigatorio">Senha</label><input type="password" id="${p}_senha" class="form-control" maxlength="255" autocomplete="new-password">
        <p class="ajuda mb-0" id="${p}_senha_ajuda"></p></div>
    <div class="${classe} form-group"><label for="${p}_cartao" class="obrigatorio">Cartão de postagem</label><input type="text" id="${p}_cartao" class="form-control" maxlength="50" inputmode="numeric" autocomplete="off">
        <p class="ajuda mb-0">Só os números, com os zeros à esquerda.</p></div>`;

export const htmlRemetente = (p) => REMETENTE.map(([k, rotulo, max, classe]) => `<div class="${classe} form-group"><label for="${p}_rem_${k}"${k === "complemento" ? "" : ' class="obrigatorio"'}>${rotulo}</label>${k === "uf"
    ? `<select id="${p}_rem_uf" class="form-control"><option value="">Escolha</option>${UFS.map((u) => `<option>${u}</option>`).join("")}</select>`
    : `<input type="text" id="${p}_rem_${k}" class="form-control" maxlength="${max}" autocomplete="off"${k === "cep" ? ' inputmode="numeric" placeholder="00000-000"' : ""}>`}</div>`).join("");

export function preencherAcesso(p, d) {
    $(`#${p}_usuario`).val(d.usuario);
    $(`#${p}_cartao`).val(d.cartao);
    $(`#${p}_senha`).val("").attr("placeholder", d.acesso_configurado ? "•••••• configurada" : "Não configurada");
    $(`#${p}_senha_ajuda`).text(d.acesso_configurado ? "Em branco, mantém a senha atual." : "Código de acesso à API, gerado no Meu Correios.");
}
export function lerAcesso(p) {
    const d = { usuario: $(`#${p}_usuario`).val().trim(), cartao: $(`#${p}_cartao`).val().trim() };
    const senha = $(`#${p}_senha`).val().trim();
    if (senha) d.senha = senha;
    return d;
}
export function preencherRemetente(p, r) {
    REMETENTE.forEach(([k]) => $(`#${p}_rem_${k}`).val(k === "cep" ? cepFormatado(r[k]) : (r[k] || "")));
}
export const lerRemetente = (p) => Object.fromEntries(REMETENTE.map(([k]) => [k, k === "cep" ? digitos($(`#${p}_rem_cep`).val()) : String($(`#${p}_rem_${k}`).val() || "").trim()]));

/** Mesmas regras da API: [[id do campo, mensagem]]. `exigir`: o acesso é obrigatório (integração ligada ou contrato ativo). */
export function validarCampos(p, d, { exigir, senhaConfigurada }) {
    const f = [];
    if (exigir && !d.usuario) f.push([`${p}_usuario`, "Informe o usuário"]);
    if (exigir && !d.senha && !senhaConfigurada) f.push([`${p}_senha`, "Informe a senha"]);
    if (exigir && !d.cartao) f.push([`${p}_cartao`, "Informe o cartão de postagem"]);
    if (d.cartao && !/^\d+$/.test(d.cartao)) f.push([`${p}_cartao`, "Cartão de postagem: use só números"]);
    if (d.remetente.cep && !/^(?!0{8})\d{8}$/.test(d.remetente.cep)) f.push([`${p}_rem_cep`, "CEP do remetente: use os 8 números"]);
    return f;
}

/** Lista todas as pendências numa mensagem e foca a primeira. Devolve true quando não há nenhuma. */
export function mostrarPendencias($area, pendencias, titulo) {
    $area.find(".is-invalid").removeClass("is-invalid");
    if (!pendencias.length) return true;
    pendencias.forEach(([id]) => $(`#${id}`).addClass("is-invalid"));
    $area.off("input.pendencia change.pendencia").on("input.pendencia change.pendencia", ".is-invalid", function () { $(this).removeClass("is-invalid"); });
    Swal.fire({ icon: "warning", title: titulo, html: `<ul class="text-left mb-0">${pendencias.map(([, m]) => `<li>${escapar(m)}</li>`).join("")}</ul>`, didClose: () => $(`#${pendencias[0][0]}`).trigger("focus") });
    return false;
}

/** CEP com máscara; completo, preenche só os campos vazios do endereço. */
export function ligarCep(p, aoMudar = () => {}) {
    $(`#${p}_rem_cep`).on("input", function () {
        this.value = cepFormatado(this.value);
        const cep = digitos(this.value);
        if (cep.length !== 8) return;
        $.getJSON(`https://viacep.com.br/ws/${cep}/json/`).done((r) => {
            if (digitos($(`#${p}_rem_cep`).val()) !== cep) return;
            if (r.erro) { toastr.warning("CEP não encontrado. Preencha o endereço manualmente."); return; }
            [["logradouro", r.logradouro], ["bairro", r.bairro], ["cidade", r.localidade], ["uf", r.uf]].forEach(([k, v]) => { const $c = $(`#${p}_rem_${k}`); if (v && !$c.val()) $c.val(v); });
            aoMudar();
        });
    });
}

/** Troca o remetente pelo endereço do cadastro, confirmando antes quando já há dados diferentes. */
export async function copiarRemetente(p, origem, de) {
    const atual = lerRemetente(p);
    if (Object.values(atual).some(Boolean) && Object.keys(atual).some((k) => atual[k] !== String(origem[k] || ""))) {
        const r = await Swal.fire({ icon: "question", title: "Trocar o remetente?", text: `Os dados do remetente serão trocados pelos do cadastro ${de}.`, showCancelButton: true, confirmButtonText: "Trocar", cancelButtonText: "Cancelar" });
        if (!r.isConfirmed) return false;
    }
    preencherRemetente(p, origem);
    return true;
}

/** Pede o acesso aos Correios, sem criar etiqueta, e mostra o resultado em $resultado. */
export async function testarAcesso({ url, corpo, $botao, $resultado }) {
    const mostrar = (tipo, icone, html) => $resultado.removeClass("d-none alert-success alert-warning alert-danger").addClass(`alert-${tipo}`).html(`<i class="fas ${icone} mr-1"></i> ${html}`);
    $botao.prop("disabled", true);
    mostrar("warning", "fa-spinner fa-spin", "Pedindo o acesso aos Correios…");
    const r = await api_requisicao("POST", url, corpo, { silencioso: true });
    $botao.prop("disabled", false);
    if (!r.ok) { $resultado.addClass("d-none"); avisarErroApi(r, "Não foi possível testar"); return; }
    if (r.dados.ok) mostrar("success", "fa-check-circle", "<b>Conectado.</b> Os Correios aceitaram o usuário, a senha e o cartão de postagem. Nenhuma etiqueta foi criada.");
    else mostrar(r.dados.nao_liberado ? "warning" : "danger", r.dados.nao_liberado ? "fa-exclamation-triangle" : "fa-times-circle", escapar(r.dados.motivo));
}
