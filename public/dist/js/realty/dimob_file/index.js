import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { escapar, moeda } from "../../helpers/acoes_registro.js";

/*
 * Imobiliária > Imposto de renda > Dimob (arquivo da Receita) (desktop: u_cadastroDimob.pas): dados da declaração e do
 * declarante (do cadastro da empresa), validação de todos os campos numa mensagem, a prévia (POST /dimob_arquivo/previa:
 * locações que entram, as sem valor, totais por mês e avisos) e "Gerar arquivo" (POST /dimob_arquivo/gerar → DimobAAAA.txt).
 * "Gerar arquivo" só fica liberado depois de uma prévia sem erro com os mesmos dados.
 */

const CHAVE = "dimob_arquivo_tela";
const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
let previaDe = null;

const soNumero = (v) => String(v || "").replace(/\D/g, "");
function cpfValido(cpf) {
    if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;
    for (const t of [9, 10]) {
        let soma = 0;
        for (let i = 0; i < t; i++) soma += Number(cpf[i]) * (t + 1 - i);
        if (((soma * 10) % 11) % 10 !== Number(cpf[t])) return false;
    }
    return true;
}

function corpo() {
    const retificadora = $("#retificadora").val() === "S";
    const especial = $("#situacao_especial").val() === "S";
    return {
        filial: Number($("#filial").val()) || 0,
        ano: Number($("#ano").val()) || 0,
        cod_municipio: $("#cod_municipio").val().trim(),
        cpf_responsavel: $("#cpf_responsavel").val(),
        retificadora: retificadora ? "S" : "N",
        recibo: retificadora ? Number(soNumero($("#recibo").val())) || 0 : 0,
        situacao_especial: especial ? "S" : "N",
        data_situacao: especial ? $("#data_situacao").val() : "",
        tipo_situacao: especial ? Number($("#tipo_situacao").val()) || 0 : 0,
        razao_social: $("#razao_social").val().trim(),
        endereco: $("#endereco").val().trim(),
        numero: $("#numero").val().trim(),
        estado: $("#estado").val().trim().toUpperCase(),
    };
}

/** As validações do desktop (btnGravarClick), todas numa mensagem; foco no primeiro campo. */
function validar() {
    const c = corpo();
    const pendentes = [];
    if (!c.filial) pendentes.push(["#filial", "Empresa (declarante)"]);
    if (!c.ano || c.ano < 2000) pendentes.push(["#ano", "Ano-calendário"]);
    const cod = Number(c.cod_municipio);
    if (!/^\d{1,4}$/.test(c.cod_municipio) || cod <= 0) pendentes.push(["#cod_municipio", "Código do município do declarante (tabela da Receita, até 4 dígitos)"]);
    if (!cpfValido(soNumero(c.cpf_responsavel))) pendentes.push(["#cpf_responsavel", "CPF do responsável válido"]);
    if (c.retificadora === "S" && !c.recibo) pendentes.push(["#recibo", "Número do recibo da declaração retificada"]);
    if (c.situacao_especial === "S" && !c.data_situacao) pendentes.push(["#data_situacao", "Data do evento da situação especial"]);
    if (c.situacao_especial === "S" && !c.tipo_situacao) pendentes.push(["#tipo_situacao", "Tipo da situação especial"]);
    if (!pendentes.length) return c;
    Swal.fire({ icon: "warning", title: "Confira os campos", html: `Informe:<br><b>${pendentes.map((p) => escapar(p[1])).join("<br>")}</b>` })
        .then(() => $(pendentes[0][0]).trigger("focus"));
    return null;
}

function guardar() {
    try {
        sessionStorage.setItem(CHAVE, JSON.stringify({ filial: $("#filial").val(), ano: $("#ano").val(), cpf: $("#cpf_responsavel").val() }));
    } catch (e) { /* armazenamento indisponível */ }
}

/** Qualquer mudança nos dados exige uma nova prévia antes de gerar. */
function invalidarPrevia() {
    previaDe = null;
    $("#btn_gerar").prop("disabled", true);
}

function habilitarCampos() {
    const ret = $("#retificadora").val() === "S";
    $("#recibo").prop("disabled", !ret);
    $("label[for=recibo]").toggleClass("obrigatorio", ret);
    if (!ret) $("#recibo").val("");
    const esp = $("#situacao_especial").val() === "S";
    $("#data_situacao, #tipo_situacao").prop("disabled", !esp);
    $("label[for=data_situacao], label[for=tipo_situacao]").toggleClass("obrigatorio", esp);
    if (!esp) { $("#data_situacao").val(""); $("#tipo_situacao").val(""); }
}

/** Dados do declarante do cadastro da empresa. */
async function carregarDeclarante() {
    invalidarPrevia();
    const filial = $("#filial").val();
    $("#cnpj, #razao_social, #endereco, #numero, #estado, #cod_municipio").val("");
    $("#ajuda_responsavel").text("Pessoa física responsável perante a Receita Federal.");
    if (!filial) return;
    const r = await api_requisicao("GET", `/dimob_arquivo/declarante/${encodeURIComponent(filial)}`);
    if (!r.ok) { avisarErroApi(r, "Não foi possível carregar os dados da empresa"); return; }
    const d = r.dados;
    $("#cnpj").val(d.cnpj || "");
    $("#razao_social").val(d.razao_social || "");
    $("#endereco").val(d.endereco || "");
    $("#numero").val(d.numero || "");
    $("#estado").val(d.estado || "");
    $("#cod_municipio").val(d.cod_municipio || "");
    if (d.responsavel_nome) $("#ajuda_responsavel").text(`Responsável no cadastro da empresa: ${d.responsavel_nome}. Pessoa física responsável perante a Receita Federal.`);
}

function listaAvisos(titulo, itens, id) {
    if (!itens || !itens.length) return "";
    return `<div class="mb-2">
        <a class="d-inline-block font-weight-bold" data-toggle="collapse" href="#${id}" role="button" aria-expanded="false" aria-controls="${id}">
            <i class="fas fa-exclamation-triangle text-warning mr-1"></i>${escapar(titulo)} <span class="badge badge-warning">${itens.length}</span>
        </a>
        <ul class="collapse small mb-0 mt-1" id="${id}">${itens.map((x) => `<li>${escapar(x)}</li>`).join("")}</ul>
    </div>`;
}

function mostrarPrevia(p) {
    const a = p.avisos || {};
    const qtdAvisos = ["municipios", "nomes_cortados", "sem_documento", "sem_inicio"].reduce((s, k) => s + ((a[k] || []).length), 0);
    const linhas = (p.meses || []).map((m) => `<tr><td>${MESES[m.mes - 1]}</td><td class="text-right grid-numero">${moeda(m.aluguel)}</td>
        <td class="text-right grid-numero">${moeda(m.taxa)}</td><td class="text-right grid-numero">${moeda(m.ir)}</td></tr>`).join("");
    $("#previa").html(`
        <div class="row">
            <div class="col-12 col-lg-4 mb-3">
                <div class="pd-linha"><span>Arquivo</span><b>${escapar(p.nome)}</b></div>
                <div class="pd-linha"><span>Locações no arquivo</span><b>${Number(p.locacoes).toLocaleString("pt-BR")}</b></div>
                <div class="pd-linha"><span>Sem valor no ano (ficam de fora)</span><span>${Number(p.sem_valor).toLocaleString("pt-BR")}</span></div>
                <div class="pd-linha"><span>Aluguel do ano</span><b>${moeda(p.total && p.total.aluguel)}</b></div>
                <div class="pd-linha"><span>Taxa de administração</span><span>${moeda(p.total && p.total.taxa)}</span></div>
                <div class="pd-linha"><span>I.R.</span><span>${moeda(p.total && p.total.ir)}</span></div>
                <div class="mt-3">${qtdAvisos ? `<p class="small text-muted mb-2">Avisos (o arquivo pode ser gerado; confira no programa da Dimob):</p>` : '<p class="small text-success mb-0"><i class="fas fa-check mr-1"></i>Nenhum aviso.</p>'}
                    ${listaAvisos("Cidades fora da tabela de municípios", a.municipios, "av_municipios")}
                    ${listaAvisos("Nomes cortados em 60 letras", a.nomes_cortados, "av_nomes")}
                    ${listaAvisos("Sem CPF/CNPJ", a.sem_documento, "av_documentos")}
                    ${listaAvisos("Contrato sem data de início", a.sem_inicio, "av_inicio")}
                </div>
            </div>
            <div class="col-12 col-lg-8">
                <div class="table-responsive">
                    <table class="table table-sm mb-0" id="previa_meses">
                        <thead><tr><th>Mês</th><th class="text-right">Aluguel</th><th class="text-right">Taxa de administração</th><th class="text-right">I.R.</th></tr></thead>
                        <tbody>${linhas}</tbody>
                    </table>
                </div>
            </div>
        </div>`);
}

async function conferir() {
    const c = validar();
    if (!c) return;
    guardar();
    const $b = $("#btn_conferir").prop("disabled", true);
    const r = await api_requisicao("POST", "/dimob_arquivo/previa", c);
    $b.prop("disabled", false);
    if (!r.ok) {
        invalidarPrevia();
        if (r.status === 422 && r.dados && Array.isArray(r.dados.erros)) {
            Swal.fire({ icon: "warning", title: "Confira os dados", html: `<ul class="text-left mb-0">${r.dados.erros.map((e) => `<li>${escapar(e)}</li>`).join("")}</ul>` });
            return;
        }
        avisarErroApi(r, "Não foi possível conferir o arquivo");
        return;
    }
    mostrarPrevia(r.dados);
    previaDe = JSON.stringify(c);
    $("#btn_gerar").prop("disabled", !r.dados.locacoes);
    if (!r.dados.locacoes) Swal.fire({ icon: "info", title: "Arquivo da Dimob", text: "Nenhuma locação com valor no ano: gere o movimento em Consulta imposto de renda." });
    $("#card_previa")[0].scrollIntoView({ behavior: "smooth", block: "start" });
}

async function gerar() {
    const c = corpo();
    if (!previaDe || previaDe !== JSON.stringify(c)) {
        invalidarPrevia();
        Swal.fire({ icon: "info", title: "Confira antes", text: "Os dados mudaram: clique em Conferir (prévia) antes de gerar o arquivo." });
        return;
    }
    const ok = await Swal.fire({
        icon: "question", title: `Confirma a geração do Dimob do ano-calendário ${c.ano}?`,
        showCancelButton: true, confirmButtonText: "Gerar", cancelButtonText: "Cancelar", confirmButtonColor: "#375265",
    });
    if (!ok.isConfirmed) return;
    const $b = $("#btn_gerar").prop("disabled", true);
    let resposta;
    try {
        resposta = await fetch(`${window.api_url}/dimob_arquivo/gerar`, { method: "POST", headers: { ...window.headers, "x-access-token": window.headers["x-access-token"], Accept: "text/plain, application/json" }, body: JSON.stringify(c) });
    } catch (e) {
        resposta = null;
    }
    $b.prop("disabled", false);
    const tipo = resposta ? resposta.headers.get("Content-Type") || "" : "";
    if (!resposta || !resposta.ok || tipo.includes("application/json")) {
        let dados = null;
        try { dados = resposta ? await resposta.json() : null; } catch (e) { dados = null; }
        const mensagem = (dados && dados.message) || "";
        if (resposta && resposta.status === 422 && dados && Array.isArray(dados.erros)) {
            Swal.fire({ icon: "warning", title: "Confira os dados", html: `<ul class="text-left mb-0">${dados.erros.map((e) => `<li>${escapar(e)}</li>`).join("")}</ul>` });
            return;
        }
        avisarErroApi({ ok: false, status: resposta ? resposta.status : 0, dados, mensagem }, "Não foi possível gerar o arquivo");
        return;
    }
    const nome = ((resposta.headers.get("Content-Disposition") || "").match(/filename="?([^";]+)"?/) || [])[1] || `Dimob${c.ano}.txt`;
    const blob = await resposta.blob();
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = nome;
    document.body.appendChild(link);
    link.click();
    setTimeout(() => { URL.revokeObjectURL(link.href); link.remove(); }, 1000);
    const qtd = Number(resposta.headers.get("X-Dimob-Locacoes")) || 0;
    toastr["success"](`${nome} gerado com ${qtd.toLocaleString("pt-BR")} locação(ões). Importe-o no programa da Dimob da Receita Federal.`, "Arquivo gerado");
}

$(async function () {
    const opcoes = await api_get("/dimob_arquivo/opcoes").catch(() => null);
    (opcoes && Array.isArray(opcoes.empresas) ? opcoes.empresas : []).forEach((e) => $("#filial").append(new Option(`${e.filial} - ${e.nome}`, e.filial)));
    $("#ano").val(opcoes && opcoes.ano_inicial ? opcoes.ano_inicial : new Date().getFullYear() - 1);
    try {
        const salvo = JSON.parse(sessionStorage.getItem(CHAVE) || "null");
        if (salvo) {
            if (salvo.filial && $(`#filial option[value="${salvo.filial}"]`).length) $("#filial").val(salvo.filial);
            if (/^\d{4}$/.test(salvo.ano || "")) $("#ano").val(salvo.ano);
            if (salvo.cpf) $("#cpf_responsavel").val(salvo.cpf);
        }
    } catch (e) { /* armazenamento indisponível */ }
    if (!$("#filial").val() && $("#filial option").length === 2) $("#filial").val($("#filial option").eq(1).val());
    if ($.fn.inputmask) {
        $("#cpf_responsavel").inputmask({ mask: "999.999.999-99", clearIncomplete: false });
        $("#cod_municipio").inputmask({ mask: "9999", placeholder: "", clearIncomplete: false });
    }
    habilitarCampos();
    await carregarDeclarante();

    $("#filial").on("change", () => { guardar(); carregarDeclarante(); });
    $("#retificadora, #situacao_especial").on("change", () => { habilitarCampos(); invalidarPrevia(); });
    $("#form-dimob").on("input change", "input, select", invalidarPrevia);
    $("#btn_conferir").on("click", (e) => { if (!$(e.currentTarget).is("[data-sem-permissao]")) conferir(); });
    $("#btn_gerar").on("click", (e) => { if (!$(e.currentTarget).is("[data-sem-permissao]")) gerar(); });
});
