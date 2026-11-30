import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { buscarProduto, textoProduto } from "../../../helpers/buscas/produto.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar, telefoneValido } from "../utils/listagem.js";

/*
 * Listas vinculadas ao cliente que só existiam no desktop (app/Views/general/clients/form_listas.php):
 * sócios (com escritório/contador, restrições e nº da consulta), avalistas, especialidades, descontos por produto,
 * inscrições estaduais e municipais adicionais e transação/série por empresa. A API grava só as listas enviadas
 * (controllers/geral/cliente_complemento.js) e confere as permissões de avalistas (001.23) e descontos (001.12).
 *
 *   iniciarListas(modo, leitura)   eventos e opções (especialidades, empresas, transações)
 *   preencherListas(cliente)       listas do cliente lido (cliente.complemento_listas)
 *   coletarListas()                objeto a mesclar no corpo do POST/PUT
 *   validarListas()                pendências [{ campo, texto }] no formato do validar() do formulário
 */

const UFS = ["AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA", "MG", "MS", "MT", "PA", "PB", "PE", "PI", "PR", "RJ", "RN", "RO", "RR", "RS", "SC", "SE", "SP", "TO"];
const estado = { socios: [], avalistas: [], especialidades: [], descontos: [], ies: [], cmcs: [], transacoes: [] };
let opcoes = { especialidades: [], empresas: [], transacoes: [] };
let leituraAtual = true;
let outrasEmpresas = 0;

const digitos = (v) => String(v || "").replace(/\D/g, "");
const numero = (v) => Number(String(v ?? "").replace(",", ".")) || 0;
const pct = (v) => Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
const dataBr = (d) => (d ? String(d).split("-").reverse().join("/") : "");
const mascararCpf = (v) => digitos(v).slice(0, 11).replace(/^(\d{3})(\d)/, "$1.$2").replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d{1,2})$/, ".$1-$2");

function cpfValido(cpf) {
    if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;
    for (const t of [9, 10]) {
        let soma = 0;
        for (let i = 0; i < t; i++) soma += Number(cpf[i]) * (t + 1 - i);
        if (((soma * 10) % 11) % 10 !== Number(cpf[t])) return false;
    }
    return true;
}

// Ação que exige permissão especial (avalistas, descontos): sem ela o clique mostra "Acesso Negado"
function permitido(acao) {
    const aviso = avisoPermissao(acao);
    if (!aviso) return true;
    Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#758da6", confirmButtonText: "Entendi" });
    return false;
}

// Avisa o formulário (aviso de alterações não salvas)
const marcarAlterado = () => $("#listas_alteradas").val("1").trigger("change");

function contagem(secao, qtd) {
    $(`#${secao}_qtd`).text(qtd).toggleClass("d-none", !qtd);
}

const campo = (lista, i, nome, rotulo, classe, extra = "", obrigatorio = false) => `
    <div class="${classe}">
        <div class="form-group mb-2">
            <label class="small mb-0${obrigatorio ? " obrigatorio" : ""}">${rotulo}</label>
            <input type="text" class="form-control form-control-sm campo-lista" data-lista="${lista}" data-indice="${i}" data-campo="${nome}" value="${escapar(estado[lista][i][nome] ?? "")}" ${extra}>
        </div>
    </div>`;
const remover = (lista, i, titulo) => `<button type="button" class="btn btn-sm btn-outline-danger mb-2 btn-remover-lista" data-lista="${lista}" data-indice="${i}" title="${titulo}"><i class="fas fa-trash-alt"></i></button>`;
const ativa = (lista, i) => `
    <div class="custom-control custom-checkbox mb-2">
        <input type="checkbox" class="custom-control-input marca-lista" id="ativa_${lista}_${i}" data-lista="${lista}" data-indice="${i}" data-campo="ativa" ${estado[lista][i].ativa !== "N" ? "checked" : ""}>
        <label class="custom-control-label small" for="ativa_${lista}_${i}">Ativa</label>
    </div>`;
const cartao = (titulo, detalhes, selos = []) => `
    <div class="border rounded p-2 mb-2">
        <div class="grid-titulo">${escapar(titulo)} ${selos.map((t) => `<span class="badge badge-light border">${escapar(t)}</span>`).join(" ")}</div>
        ${detalhes.filter(Boolean).length ? `<div class="grid-subtitulo">${escapar(detalhes.filter(Boolean).join(" · "))}</div>` : ""}
    </div>`;

// ---------- Desenho ----------

function desenharSocios() {
    const l = estado.socios;
    contagem("secao_socios", l.length);
    $("#socios_vazio").toggleClass("d-none", l.length > 0);
    $("#lista_socios").html(l.map((s, i) => (leituraAtual
        ? cartao(s.nome, [s.cpf, s.data_nasc ? `nasc. ${dataBr(s.data_nasc)}` : "", Number(s.quota) ? `${pct(s.quota)}% das quotas` : ""])
        : `<div class="border rounded p-2 mb-2"><div class="row">
            ${campo("socios", i, "nome", "Nome", "col-12 col-md-5", 'maxlength="50"', true)}
            ${campo("socios", i, "cpf", "CPF", "col-6 col-md-3", 'maxlength="14" inputmode="numeric"')}
            <div class="col-6 col-md-2"><div class="form-group mb-2"><label class="small mb-0">Nascimento</label>
                <input type="date" class="form-control form-control-sm campo-lista" data-lista="socios" data-indice="${i}" data-campo="data_nasc" value="${escapar(s.data_nasc || "")}"></div></div>
            ${campo("socios", i, "quota", "Quota (%)", "col-8 col-md-1", 'inputmode="decimal" maxlength="6"')}
            <div class="col-4 col-md-1 d-flex align-items-end justify-content-end">${remover("socios", i, "Remover sócio")}</div>
        </div></div>`)).join(""));
    const soma = l.reduce((t, s) => t + numero(s.quota), 0);
    $("#socios_soma").text(l.length ? `Soma das quotas: ${pct(soma)}%${soma > 100 ? " — passa de 100%" : ""}` : "").toggleClass("text-danger", soma > 100);
}

function desenharAvalistas() {
    const l = estado.avalistas;
    contagem("secao_avalistas", l.length);
    $("#avalistas_vazio").toggleClass("d-none", l.length > 0);
    $("#lista_avalistas").html(l.map((a, i) => (leituraAtual
        ? cartao(a.nome, [telefoneValido(a.telefone) + (a.ramal ? ` r. ${a.ramal}` : ""), telefoneValido(a.celular), a.fax ? `fax ${a.fax}` : "", a.email, a.setor, a.observacoes])
        : `<div class="border rounded p-2 mb-2"><div class="row">
            ${campo("avalistas", i, "nome", "Nome", "col-12 col-md-4", 'maxlength="50"', true)}
            ${campo("avalistas", i, "setor", "Setor", "col-6 col-md-2", 'maxlength="20"')}
            ${campo("avalistas", i, "telefone", "Telefone", "col-6 col-md-3", 'maxlength="15" inputmode="tel" data-telefone="1"')}
            ${campo("avalistas", i, "celular", "Celular", "col-6 col-md-3", 'maxlength="15" inputmode="tel" data-telefone="1"')}
            ${campo("avalistas", i, "ramal", "Ramal", "col-3 col-md-1", 'maxlength="5" inputmode="numeric"')}
            ${campo("avalistas", i, "fax", "Fax", "col-3 col-md-2", 'maxlength="15" inputmode="tel" data-telefone="1"')}
            ${campo("avalistas", i, "email", "E-mail", "col-12 col-md-4", 'maxlength="50" inputmode="email"')}
            ${campo("avalistas", i, "observacoes", "Observações", "col-10 col-md-4", 'maxlength="255"')}
            <div class="col-2 col-md-1 d-flex align-items-end justify-content-end">${remover("avalistas", i, "Remover avalista")}</div>
        </div></div>`)).join(""));
}

function desenharEspecialidades() {
    const l = estado.especialidades;
    contagem("secao_especialidades", l.length);
    $("#especialidades_vazio").toggleClass("d-none", l.length > 0);
    $("#lista_especialidades").html(l.map((e, i) => `
        <span class="badge badge-light border p-2 text-wrap text-left">
            ${escapar(e.descricao || e.codigo)}${e.especificacao ? ` <small class="text-muted">${escapar(e.especificacao)}</small>` : ""}
            ${leituraAtual ? "" : `<a href="#" class="text-danger ml-1 btn-remover-lista" data-lista="especialidades" data-indice="${i}" title="Remover"><i class="fas fa-times"></i></a>`}
        </span>`).join(""));
    if (!leituraAtual) {
        const usadas = l.map((e) => String(e.codigo));
        $("#incluir_especialidade").html('<option value="">Incluir especialidade…</option>' + opcoes.especialidades
            .filter((e) => !usadas.includes(String(e.codigo)))
            .map((e) => `<option value="${escapar(e.codigo)}">${escapar(e.descricao)}${e.especificacao ? ` (${escapar(e.especificacao)})` : ""}</option>`).join(""));
    }
}

function desenharDescontos() {
    const l = estado.descontos;
    contagem("secao_descontos", l.length);
    $("#descontos_vazio").toggleClass("d-none", l.length > 0);
    $("#lista_descontos").html(l.map((d, i) => (leituraAtual
        ? cartao(`${d.codigo} - ${d.descricao || ""}`, [`Desconto de ${pct(d.desconto)}%`])
        : `<div class="border rounded p-2 mb-2"><div class="row align-items-end">
            <div class="col-12 col-md-8"><div class="form-group mb-2"><label class="small mb-0">Produto</label>
                <div class="form-control form-control-sm text-truncate bg-light" title="${escapar(`${d.codigo} - ${d.descricao || ""}`)}">${escapar(`${d.codigo} - ${d.descricao || ""}`)}</div></div></div>
            ${campo("descontos", i, "desconto", "Desconto (%)", "col-8 col-md-3", 'inputmode="decimal" maxlength="6"', true)}
            <div class="col-4 col-md-1 d-flex justify-content-end">${remover("descontos", i, "Remover desconto")}</div>
        </div></div>`)).join(""));
}

function desenharInscricoes() {
    contagem("secao_inscricoes", estado.ies.length + estado.cmcs.length);
    $("#ies_vazio").toggleClass("d-none", estado.ies.length > 0);
    $("#cmcs_vazio").toggleClass("d-none", estado.cmcs.length > 0);
    $("#lista_ies").html(estado.ies.map((x, i) => (leituraAtual
        ? cartao(x.inscricao, [x.uf], x.ativa === "N" ? ["Inativa"] : [])
        : `<div class="border rounded p-2 mb-2"><div class="row align-items-end">
            ${campo("ies", i, "inscricao", "Inscrição estadual", "col-12 col-sm-6", 'maxlength="15"', true)}
            <div class="col-5 col-sm-3"><div class="form-group mb-2"><label class="small mb-0 obrigatorio">UF</label>
                <select class="form-control form-control-sm campo-lista" data-lista="ies" data-indice="${i}" data-campo="uf"><option value=""></option>${UFS.map((u) => `<option ${u === x.uf ? "selected" : ""}>${u}</option>`).join("")}</select></div></div>
            <div class="col-4 col-sm-2">${ativa("ies", i)}</div>
            <div class="col-3 col-sm-1 d-flex justify-content-end">${remover("ies", i, "Remover inscrição")}</div>
        </div></div>`)).join(""));
    $("#lista_cmcs").html(estado.cmcs.map((x, i) => (leituraAtual
        ? cartao(x.inscricao, [], x.ativa === "N" ? ["Inativa"] : [])
        : `<div class="border rounded p-2 mb-2"><div class="row align-items-end">
            ${campo("cmcs", i, "inscricao", "Inscrição municipal", "col-12 col-sm-8", 'maxlength="15"', true)}
            <div class="col-8 col-sm-3">${ativa("cmcs", i)}</div>
            <div class="col-4 col-sm-1 d-flex justify-content-end">${remover("cmcs", i, "Remover inscrição")}</div>
        </div></div>`)).join(""));
}

function desenharTransacoes() {
    const l = estado.transacoes;
    contagem("secao_transacoes", l.length);
    $("#transacoes_vazio").toggleClass("d-none", l.length > 0);
    $("#lista_transacoes").html(l.map((t, i) => `
        <div class="border rounded p-2 mb-2 d-flex align-items-center">
            <div class="flex-grow-1" style="min-width:0">
                <div class="grid-titulo">${escapar(`${t.transacao} - ${t.transacao_nome || ""}`)}</div>
                <div class="grid-subtitulo">${escapar(`Empresa ${String(t.empresa).padStart(2, "0")}${t.empresa_nome ? ` - ${t.empresa_nome}` : ""} · Série ${t.serie_nome || t.serie}${t.serie_numero ? ` (${t.serie_numero})` : ""}`)}</div>
            </div>
            ${leituraAtual ? "" : `<button type="button" class="btn btn-sm btn-outline-danger ml-2 btn-remover-lista" data-lista="transacoes" data-indice="${i}" title="Remover"><i class="fas fa-trash-alt"></i></button>`}
        </div>`).join(""));
    $("#transacoes_outras").toggleClass("d-none", !outrasEmpresas)
        .text(outrasEmpresas ? `Há mais ${outrasEmpresas} vínculo(s) em empresas que não estão liberadas para você; eles continuam gravados.` : "");
}

function desenharTudo() {
    desenharSocios();
    desenharAvalistas();
    desenharEspecialidades();
    desenharDescontos();
    desenharInscricoes();
    desenharTransacoes();
}

const DESENHO = { socios: desenharSocios, avalistas: desenharAvalistas, especialidades: desenharEspecialidades, descontos: desenharDescontos, ies: desenharInscricoes, cmcs: desenharInscricoes, transacoes: desenharTransacoes };
const PERMISSAO_LISTA = { avalistas: "avalistas", descontos: "descontos" };

// ---------- Transação e série ----------

function opcoesTransacao() {
    const empresa = Number($("#trans_empresa").val()) || 0;
    const lista = opcoes.transacoes.filter((t) => Number(t.empresa) === empresa);
    $("#trans_transacao").prop("disabled", !empresa)
        .html(`<option value="">${empresa ? (lista.length ? "Escolha…" : "Nenhuma transação com série") : "Escolha a empresa"}</option>` + lista.map((t) => `<option value="${t.codigo}">${escapar(`${t.codigo} - ${t.nome}`)}</option>`).join(""));
    opcoesSerie();
}

function opcoesSerie() {
    const empresa = Number($("#trans_empresa").val()) || 0;
    const transacao = opcoes.transacoes.find((t) => Number(t.empresa) === empresa && String(t.codigo) === String($("#trans_transacao").val()));
    const series = transacao ? transacao.series : [];
    $("#trans_serie").prop("disabled", !transacao)
        .html(`<option value="">${transacao ? "Escolha…" : "Escolha a transação"}</option>` + series.map((s) => `<option value="${s.codigo}">${escapar(s.nome)}${s.serie ? ` (${escapar(s.serie)})` : ""}</option>`).join(""));
    if (series.length === 1) $("#trans_serie").val(String(series[0].codigo));
}

function incluirTransacao() {
    const empresa = Number($("#trans_empresa").val()) || 0;
    const transacao = opcoes.transacoes.find((t) => Number(t.empresa) === empresa && String(t.codigo) === String($("#trans_transacao").val()));
    const serie = transacao && transacao.series.find((s) => String(s.codigo) === String($("#trans_serie").val()));
    if (!empresa || !transacao || !serie) {
        Swal.fire({ icon: "info", title: "Transação e série", text: "Escolha a empresa, a transação e a série." });
        return;
    }
    if (estado.transacoes.some((t) => Number(t.empresa) === empresa && Number(t.transacao) === Number(transacao.codigo) && Number(t.serie) === Number(serie.codigo))) {
        Swal.fire({ icon: "info", title: "Transação e série", text: "Esta transação e série já estão na lista desta empresa." });
        return;
    }
    const emp = opcoes.empresas.find((e) => Number(e.codigo) === empresa) || {};
    estado.transacoes.push({ empresa, empresa_nome: emp.nome, transacao: Number(transacao.codigo), transacao_nome: transacao.nome, serie: Number(serie.codigo), serie_nome: serie.nome, serie_numero: serie.serie });
    $("#trans_transacao").val("");
    opcoesSerie();
    desenharTransacoes();
    marcarAlterado();
}

// ---------- Interface pública ----------

export async function iniciarListas(modo, leitura) {
    leituraAtual = leitura;
    desenharTudo();
    if (leitura) return;

    const r = await api_requisicao("GET", "/cliente/opcoes_complemento");
    if (r.ok && r.dados) opcoes = { especialidades: r.dados.especialidades || [], empresas: r.dados.empresas || [], transacoes: r.dados.transacoes || [] };
    $("#trans_empresa").html('<option value="">Escolha…</option>' + opcoes.empresas.map((e) => `<option value="${e.codigo}">${escapar(`${String(e.codigo).padStart(2, "0")} - ${e.nome}`)}</option>`).join(""));
    if (opcoes.empresas.length === 1) $("#trans_empresa").val(String(opcoes.empresas[0].codigo));
    opcoesTransacao();
    desenharEspecialidades();

    const $listas = $("#listas_cliente");
    // Enter nos campos das listas não grava o cliente
    $listas.on("keydown", "input", (e) => {
        if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); }
    });
    $listas.on("input change", ".campo-lista", function () {
        const lista = $(this).data("lista");
        if (PERMISSAO_LISTA[lista] && !permitido(PERMISSAO_LISTA[lista])) {
            DESENHO[lista]();
            return;
        }
        const nome = $(this).data("campo");
        let valor = $(this).val();
        if (nome === "cpf") { valor = mascararCpf(valor); $(this).val(valor); }
        if ($(this).data("telefone")) { valor = mascararTelefone(valor); $(this).val(valor); }
        estado[lista][$(this).data("indice")][nome] = valor;
        if (lista === "socios" && nome === "quota") {
            const soma = estado.socios.reduce((t, s) => t + numero(s.quota), 0);
            $("#socios_soma").text(`Soma das quotas: ${pct(soma)}%${soma > 100 ? " — passa de 100%" : ""}`).toggleClass("text-danger", soma > 100);
        }
    });
    $listas.on("change", ".marca-lista", function () {
        estado[$(this).data("lista")][$(this).data("indice")][$(this).data("campo")] = this.checked ? "S" : "N";
    });
    $listas.on("click", ".btn-remover-lista", function (e) {
        e.preventDefault();
        const lista = $(this).data("lista");
        if (PERMISSAO_LISTA[lista] && !permitido(PERMISSAO_LISTA[lista])) return;
        estado[lista].splice(Number($(this).data("indice")), 1);
        DESENHO[lista]();
        marcarAlterado();
    });
    const incluir = (lista, item, foco) => {
        if (PERMISSAO_LISTA[lista] && !permitido(PERMISSAO_LISTA[lista])) return;
        estado[lista].push(item);
        DESENHO[lista]();
        marcarAlterado();
        if (foco) $(`.campo-lista[data-lista="${lista}"][data-indice="${estado[lista].length - 1}"][data-campo="${foco}"]`).trigger("focus");
    };
    $("#btn_add_socio").on("click", () => incluir("socios", { nome: "", cpf: "", data_nasc: "", quota: "" }, "nome"));
    $("#btn_add_avalista").on("click", () => incluir("avalistas", { nome: "", setor: "", telefone: "", celular: "", ramal: "", fax: "", email: "", observacoes: "" }, "nome"));
    $("#btn_add_ie").on("click", () => incluir("ies", { inscricao: "", uf: "", ativa: "S" }, "inscricao"));
    $("#btn_add_cmc").on("click", () => incluir("cmcs", { inscricao: "", ativa: "S" }, "inscricao"));
    $("#btn_add_especialidade").on("click", () => {
        const codigo = $("#incluir_especialidade").val();
        if (!codigo) { $("#incluir_especialidade").trigger("focus"); return; }
        const e = opcoes.especialidades.find((x) => String(x.codigo) === String(codigo));
        if (e && !estado.especialidades.some((x) => String(x.codigo) === String(codigo))) incluir("especialidades", { ...e });
    });
    $("#btn_add_desconto").on("click", () => {
        if (!permitido("descontos")) return;
        buscarProduto({
            titulo: "Produto com desconto especial",
            detalhe: (p) => (estado.descontos.some((d) => String(d.produto_id) === String(p.codigo)) ? "Já está na lista" : ""),
            aoSelecionar: (p) => {
                if (estado.descontos.some((d) => String(d.produto_id) === String(p.codigo))) {
                    Swal.fire({ icon: "info", title: "Descontos por produto", text: `${textoProduto(p)} já está na lista.` });
                    return;
                }
                const descricao = textoProduto(p).replace(/^[^-]*-\s*/, "");
                incluir("descontos", { produto_id: p.codigo, codigo: p.codigo, descricao, desconto: "" }, "desconto");
            },
        });
    });
    $("#trans_empresa").on("change", opcoesTransacao);
    $("#trans_transacao").on("change", opcoesSerie);
    $("#btn_add_transacao").on("click", incluirTransacao);
}

function mascararTelefone(valor) {
    const d = digitos(valor).slice(0, 11);
    if (d.length <= 2) return d ? `(${d}` : "";
    if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
    if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
    return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

export function preencherListas(cliente) {
    const c = (cliente && cliente.complemento_listas) || {};
    estado.socios = (c.socios || []).map((s) => ({ ...s, quota: Number(s.quota) ? String(s.quota).replace(".", ",") : "" }));
    estado.avalistas = (c.avalistas || []).map((a) => ({ ...a, telefone: telefoneValido(a.telefone), celular: telefoneValido(a.celular) }));
    estado.especialidades = (c.especialidades || []).map((e) => ({ ...e }));
    estado.descontos = (c.descontos || []).map((d) => ({ ...d, desconto: String(d.desconto).replace(".", ",") }));
    estado.ies = (c.inscricoes_estaduais || []).map((x) => ({ ...x }));
    estado.cmcs = (c.inscricoes_municipais || []).map((x) => ({ ...x }));
    estado.transacoes = (c.transacoes || []).map((t) => ({ ...t }));
    outrasEmpresas = Number(c.transacoes_outras_empresas) || 0;
    $("#socios_contabil").val(c.contabil || "");
    $("#socios_contabil_tel").val(telefoneValido(c.contabil_tel || ""));
    $("#socios_restricoes").val(c.restricoes === "S" ? "S" : "N");
    $("#socios_num_consulta").val(Number(c.num_consulta) ? String(c.num_consulta) : "");
    desenharTudo();
}

export function coletarListas() {
    const t = (v) => String(v ?? "").trim();
    return {
        contabil: t($("#socios_contabil").val()),
        contabil_tel: t($("#socios_contabil_tel").val()),
        restricoes: $("#socios_restricoes").val() === "S" ? "S" : "N",
        num_consulta: Number(digitos($("#socios_num_consulta").val())) || 0,
        socios: estado.socios.map((s) => ({ nome: t(s.nome), cpf: t(s.cpf), data_nasc: t(s.data_nasc), quota: numero(s.quota) })),
        avalistas: estado.avalistas.map((a) => ({
            nome: t(a.nome), setor: t(a.setor), telefone: t(a.telefone), celular: t(a.celular), ramal: t(a.ramal), fax: t(a.fax), email: t(a.email).toLowerCase(), observacoes: t(a.observacoes),
        })),
        especialidades: estado.especialidades.map((e) => Number(e.codigo)),
        descontos: estado.descontos.map((d) => ({ produto_id: d.produto_id ?? d.codigo, desconto: numero(d.desconto) })),
        inscricoes_estaduais: estado.ies.map((x) => ({ inscricao: t(x.inscricao), uf: t(x.uf), ativa: x.ativa === "N" ? "N" : "S" })),
        inscricoes_municipais: estado.cmcs.map((x) => ({ inscricao: t(x.inscricao), ativa: x.ativa === "N" ? "N" : "S" })),
        transacoes: estado.transacoes.map((x) => ({ empresa: Number(x.empresa), transacao: Number(x.transacao), serie: Number(x.serie) })),
    };
}

export function validarListas() {
    const pendentes = [];
    const sel = (lista, i, nome) => `.campo-lista[data-lista="${lista}"][data-indice="${i}"][data-campo="${nome}"]`;
    let soma = 0;
    estado.socios.forEach((s, i) => {
        if (!String(s.nome || "").trim()) pendentes.push({ campo: sel("socios", i, "nome"), texto: `Nome do sócio ${i + 1}` });
        const cpf = digitos(s.cpf);
        if (cpf && !cpfValido(cpf)) pendentes.push({ campo: sel("socios", i, "cpf"), texto: `CPF do sócio ${i + 1} inválido` });
        const q = numero(s.quota);
        if (q < 0 || q > 100) pendentes.push({ campo: sel("socios", i, "quota"), texto: `Quota do sócio ${i + 1} deve ficar entre 0 e 100%` });
        soma += q;
    });
    if (soma > 100) pendentes.push({ campo: sel("socios", 0, "quota"), texto: `A soma das quotas dos sócios (${pct(soma)}%) passa de 100%` });
    estado.avalistas.forEach((a, i) => {
        if (!String(a.nome || "").trim()) pendentes.push({ campo: sel("avalistas", i, "nome"), texto: `Nome do avalista ${i + 1}` });
        if (a.email && !/^\S+@\S+\.\S+$/.test(String(a.email).trim())) pendentes.push({ campo: sel("avalistas", i, "email"), texto: `E-mail do avalista ${i + 1} inválido` });
    });
    estado.descontos.forEach((d, i) => {
        const v = numero(d.desconto);
        if (v <= 0 || v > 100) pendentes.push({ campo: sel("descontos", i, "desconto"), texto: `Desconto do produto ${d.codigo} deve ser maior que 0 e no máximo 100%` });
    });
    const ativas = {};
    estado.ies.forEach((x, i) => {
        if (!String(x.inscricao || "").trim()) pendentes.push({ campo: sel("ies", i, "inscricao"), texto: `Número da inscrição estadual ${i + 1}` });
        if (!x.uf) pendentes.push({ campo: sel("ies", i, "uf"), texto: `UF da inscrição estadual ${i + 1}` });
        else if (x.ativa !== "N") {
            if (ativas[x.uf]) pendentes.push({ campo: sel("ies", i, "uf"), texto: `Já existe uma inscrição estadual ativa para ${x.uf}` });
            ativas[x.uf] = true;
        }
    });
    const cmcs = new Set();
    estado.cmcs.forEach((x, i) => {
        const v = String(x.inscricao || "").trim().toUpperCase();
        if (!v) pendentes.push({ campo: sel("cmcs", i, "inscricao"), texto: `Número da inscrição municipal ${i + 1}` });
        else if (cmcs.has(v)) pendentes.push({ campo: sel("cmcs", i, "inscricao"), texto: `Inscrição municipal ${x.inscricao} repetida` });
        cmcs.add(v);
    });
    return pendentes;
}
