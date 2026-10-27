import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar, telefoneValido, textoValido } from "../utils/listagem.js";

let alterado = false;
let cliente = null;
let subregioes = [];
let contatos = [];

const TEXTOS = ["nome", "apelido", "rg", "telefone", "celular", "telefone_res", "email", "email_fiscal", "site", "cep", "endereco", "numero", "complemento", "bairro", "cidade", "estado", "codigo_ibge", "pais"];
const MAIUSCULAS = ["nome", "apelido", "rg", "endereco", "numero", "complemento", "bairro", "cidade"];
const DOC_CORINGA = ["999.999.999-99", "99999999999", "00000000000", "00000000000000"];

function urlBase() {
    return window.base_url || "";
}

const somenteDigitos = (v) => String(v || "").replace(/\D/g, "");
const pessoa = () => ($("#tipo_f").is(":checked") ? "F" : "J");

// ---------- Máscaras e validação de documento ----------

function mascararDoc(valor, tipo) {
    const d = somenteDigitos(valor).slice(0, tipo === "F" ? 11 : 14);
    if (tipo === "F") return d.replace(/^(\d{3})(\d)/, "$1.$2").replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d{1,2})$/, ".$1-$2");
    return d.replace(/^(\d{2})(\d)/, "$1.$2").replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d)/, ".$1/$2").replace(/(\d{4})(\d{1,2})$/, "$1-$2");
}

function mascararTelefone(valor) {
    const d = somenteDigitos(valor).slice(0, 11);
    if (d.length <= 2) return d ? `(${d}` : "";
    if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
    if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
    return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

function cpfValido(cpf) {
    if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;
    for (const t of [9, 10]) {
        let soma = 0;
        for (let i = 0; i < t; i++) soma += Number(cpf[i]) * (t + 1 - i);
        if (((soma * 10) % 11) % 10 !== Number(cpf[t])) return false;
    }
    return true;
}

function cnpjValido(cnpj) {
    if (!/^\d{14}$/.test(cnpj) || /^(\d)\1{13}$/.test(cnpj)) return false;
    const calc = (base) => {
        const pesos = base.length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
        const resto = base.split("").reduce((s, d, i) => s + Number(d) * pesos[i], 0) % 11;
        return resto < 2 ? 0 : 11 - resto;
    };
    return calc(cnpj.slice(0, 12)) === Number(cnpj[12]) && calc(cnpj.slice(0, 13)) === Number(cnpj[13]);
}

function avisoDocumento(html, cor = "muted") {
    $("#doc_alerta").attr("class", `campo-alerta text-${cor}`).html(html || "");
}

function aplicarTipo() {
    const pf = pessoa() === "F";
    $(".rotulo-pf").toggleClass("d-none", !pf);
    $(".rotulo-pj").toggleClass("d-none", pf);
    $("#doc").attr("maxlength", pf ? 14 : 18).val(mascararDoc($("#doc").val(), pessoa()));
}

async function verificarDuplicado() {
    const digitos = somenteDigitos($("#doc").val());
    avisoDocumento("");
    if (!digitos) return;
    const valido = pessoa() === "F" ? cpfValido(digitos) : cnpjValido(digitos);
    if (!valido) {
        if (digitos.length >= (pessoa() === "F" ? 11 : 14)) avisoDocumento(`${pessoa() === "F" ? "CPF" : "CNPJ"} inválido. Confira os números digitados.`, "danger");
        return;
    }
    const resposta = await api_get("/cliente/", { texto: digitos, ativo: "", limit: 5, offset: 0 }).catch(() => null);
    const atual = String($("#id").val() || "");
    const igual = (resposta && Array.isArray(resposta.data) ? resposta.data : [])
        .find((c) => somenteDigitos(c.doc) === digitos && String(c.codigo) !== atual);
    if (igual) {
        avisoDocumento(
            `<i class="fas fa-exclamation-triangle mr-1"></i>Documento já cadastrado: ` +
            `<a href="${urlBase()}/general/clients/view/${igual.codigo}" target="_blank" rel="noopener">cód. ${escapar(igual.codigo)} – ${escapar(textoValido(igual.apelido) || igual.nome)}</a>`,
            "warning"
        );
    }
}

// ---------- Consultas externas (só preenchem campos vazios, salvo pedido explícito) ----------

function preencherCampo(seletor, valor, sobrescrever) {
    const $campo = $(seletor);
    if (valor === undefined || valor === null || valor === "") return;
    if (!sobrescrever && String($campo.val() ?? "").trim() !== "") return;
    $campo.val(valor);
    alterado = true;
}

async function consultarReceita(sobrescrever) {
    const digitos = somenteDigitos($("#doc").val());
    if (pessoa() !== "J" || digitos.length !== 14) {
        if (sobrescrever) avisoDocumento("Digite o CNPJ completo para consultar a Receita.", "warning");
        return;
    }
    if (!cnpjValido(digitos)) {
        avisoDocumento("CNPJ inválido. Confira os números digitados.", "danger");
        return;
    }

    const $botao = $("#btn_receita").prop("disabled", true);
    avisoDocumento('<span class="spinner-border spinner-border-sm mr-1"></span>Consultando a Receita...');
    try {
        const resposta = await fetch("https://publica.cnpj.ws/cnpj/" + digitos);
        if (resposta.status === 429) {
            avisoDocumento("Muitas consultas seguidas na Receita. Aguarde um minuto e tente de novo.", "warning");
            return;
        }
        if (!resposta.ok) {
            avisoDocumento("CNPJ não encontrado na Receita. Preencha os dados manualmente.", "warning");
            return;
        }
        const r = await resposta.json();
        const e = r.estabelecimento || {};
        const uf = e.estado ? e.estado.sigla : "";
        const ie = (e.inscricoes_estaduais || []).find((i) => i.ativo && i.estado && i.estado.sigla === uf);
        const maiusc = (v) => (v ? String(v).toUpperCase() : v);

        preencherCampo("#nome", maiusc(r.razao_social), sobrescrever);
        preencherCampo("#apelido", maiusc(e.nome_fantasia || r.razao_social), sobrescrever);
        preencherCampo("#rg", ie ? ie.inscricao_estadual : "", sobrescrever);
        preencherCampo("#telefone", e.ddd1 && e.telefone1 ? mascararTelefone(`${e.ddd1}${e.telefone1}`) : "", sobrescrever);
        preencherCampo("#email", e.email ? String(e.email).toLowerCase() : "", sobrescrever);
        preencherCampo("#cep", e.cep ? String(e.cep).replace(/^(\d{5})(\d{3})$/, "$1-$2") : "", sobrescrever);
        preencherCampo("#endereco", maiusc([e.tipo_logradouro, e.logradouro].filter(Boolean).join(" ")), sobrescrever);
        preencherCampo("#numero", maiusc(e.numero), sobrescrever);
        preencherCampo("#complemento", maiusc(e.complemento), sobrescrever);
        preencherCampo("#bairro", maiusc(e.bairro), sobrescrever);
        preencherCampo("#cidade", maiusc(e.cidade && e.cidade.nome), sobrescrever);
        preencherCampo("#estado", uf, sobrescrever);
        preencherCampo("#codigo_ibge", e.cidade && e.cidade.ibge_id, sobrescrever);
        preencherCampo("#pais", "1058", false);
        avisoDocumento(`<i class="fas fa-check mr-1"></i>Dados da Receita: ${escapar(e.situacao_cadastral || "consultado")}${sobrescrever ? "" : " (campos já preenchidos foram mantidos)"}.`, "success");
    } catch (erro) {
        avisoDocumento("Não foi possível consultar a Receita agora. Preencha os dados manualmente.", "warning");
    } finally {
        $botao.prop("disabled", false);
    }
}

function consultarCep(sobrescrever) {
    const cep = somenteDigitos($("#cep").val());
    if (cep.length !== 8) return;
    $.getJSON(`https://viacep.com.br/ws/${cep}/json/`).done((r) => {
        if (r.erro) {
            toastr["warning"]("CEP não encontrado. Preencha o endereço manualmente.");
            return;
        }
        preencherCampo("#endereco", String(r.logradouro || "").toUpperCase(), sobrescrever);
        preencherCampo("#bairro", String(r.bairro || "").toUpperCase(), sobrescrever);
        preencherCampo("#cidade", String(r.localidade || "").toUpperCase(), sobrescrever);
        preencherCampo("#estado", r.uf, sobrescrever);
        preencherCampo("#codigo_ibge", r.ibge, sobrescrever);
        preencherCampo("#complemento", String(r.complemento || "").toUpperCase(), false);
        preencherCampo("#pais", "1058", false);
        if (!$("#numero").val()) $("#numero").trigger("focus");
    });
}

// ---------- Vínculos: vendedor, rede/grupo, sub-regiões ----------

function definir(campo, valor, texto) {
    $("#" + campo).val(valor || 0);
    $("#" + campo + "_texto").val(valor && valor !== "0" ? texto : "");
}

function desenharSubregioes(leitura) {
    $("#subregioes_vazio").toggleClass("d-none", subregioes.length > 0);
    $("#lista_subregioes .badge").remove();
    subregioes.forEach((s) => {
        $("#lista_subregioes").append(`
            <span class="badge badge-light border p-2" data-codigo="${escapar(s.codigo)}">
                ${escapar(s.nome)}
                ${leitura ? "" : `<a href="#" class="text-danger ml-1 btn-remover-subregiao" title="Remover"><i class="fas fa-times"></i></a>`}
            </span>`);
    });
}

const BUSCAS = {
    vendedor_id: () => abrirBusca({
        titulo: "Vendedor",
        endpoint: "/colaborador/",
        params: { ativo: "S" },
        placeholder: "Nome, apelido ou código",
        ordem: { campo: "nome", ordem: "asc" },
        item: (v) => ({
            codigo: v.codigo,
            titulo: v.apelido || v.nome,
            subtitulo: v.apelido && v.apelido !== v.nome ? v.nome : "",
            detalhes: [{ icone: "fa-map-marker-alt", texto: [v.cidade, v.estado].filter(Boolean).join(" - ") }],
        }),
        aoSelecionar: (v) => { definir("vendedor_id", v.codigo, `${v.codigo} - ${v.apelido || v.nome}`); alterado = true; },
        aoLimpar: () => { definir("vendedor_id", 0, ""); alterado = true; },
        temValor: () => !!Number($("#vendedor_id").val()),
    }),
    rede_grupo_id: () => abrirBusca({
        titulo: "Rede/grupo",
        endpoint: "/rede_grupo/",
        placeholder: "Nome ou código",
        ordem: { campo: "nome", ordem: "asc" },
        item: (r) => ({ codigo: r.codigo, titulo: r.nome, selo: r.ativo === "N" ? { texto: "Inativa", cor: "secondary" } : null }),
        aoSelecionar: (r) => { definir("rede_grupo_id", r.codigo, `${r.codigo} - ${r.nome}`); alterado = true; },
        aoLimpar: () => { definir("rede_grupo_id", 0, ""); alterado = true; },
        temValor: () => !!Number($("#rede_grupo_id").val()),
    }),
    subregiao: () => abrirBusca({
        titulo: "Sub-região",
        endpoint: "/subregiao/",
        placeholder: "Nome ou código",
        ordem: { campo: "nome", ordem: "asc" },
        item: (s) => ({ codigo: s.codigo, titulo: s.nome }),
        aoSelecionar: (s) => {
            if (!subregioes.some((x) => String(x.codigo) === String(s.codigo))) subregioes.push({ codigo: s.codigo, nome: s.nome });
            desenharSubregioes(false);
            alterado = true;
        },
    }),
};

// Ação que depende de permissão especial: sem ela, o clique mostra o aviso padrão "Acesso Negado"
function permitido(acao) {
    const aviso = avisoPermissao(acao);
    if (!aviso) return true;
    Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#758da6", confirmButtonText: "Entendi" });
    return false;
}

const PERMISSAO_BUSCA = { vendedor_id: "vendedor", rede_grupo_id: "rede", subregiao: null };

// ---------- Contatos ----------

function desenharContatos(leitura) {
    $("#contatos_vazio").toggleClass("d-none", contatos.length > 0);
    $("#lista_contatos").html(contatos.map((c, i) => {
        if (leitura) {
            const detalhes = [telefoneValido(c.telefone), telefoneValido(c.celular), c.email, c.setor].filter(Boolean);
            return `
                <div class="border rounded p-2 mb-2">
                    <div class="grid-titulo">${escapar(c.nome)}</div>
                    ${detalhes.length ? `<div class="grid-subtitulo">${escapar(detalhes.join(" · "))}</div>` : ""}
                    ${c.observacoes ? `<div class="small text-muted">${escapar(c.observacoes)}</div>` : ""}
                </div>`;
        }
        const campo = (nome, rotulo, classe, extra = "") => `
            <div class="${classe}">
                <div class="form-group mb-2">
                    <label class="small mb-0${nome === "nome" ? " obrigatorio" : ""}">${rotulo}</label>
                    <input type="text" class="form-control form-control-sm campo-contato${nome === "telefone" || nome === "celular" ? " campo-telefone" : ""}" data-indice="${i}" data-campo="${nome}" value="${escapar(c[nome])}" ${extra}>
                </div>
            </div>`;
        return `
            <div class="border rounded p-2 mb-2 item-contato">
                <div class="row">
                    ${campo("nome", "Nome", "col-12 col-md-4", 'maxlength="50"')}
                    ${campo("setor", "Setor", "col-6 col-md-2", 'maxlength="20"')}
                    ${campo("telefone", "Telefone", "col-6 col-md-3", 'maxlength="15" inputmode="tel"')}
                    ${campo("celular", "Celular", "col-6 col-md-3", 'maxlength="15" inputmode="tel"')}
                    ${campo("email", "E-mail", "col-6 col-md-5", 'maxlength="200"')}
                    ${campo("observacoes", "Observações", "col-10 col-md-6", 'maxlength="255"')}
                    <div class="col-2 col-md-1 d-flex align-items-end justify-content-end">
                        <button type="button" class="btn btn-sm btn-outline-danger mb-2 btn-remover-contato" data-indice="${i}" title="Remover contato"><i class="fas fa-trash-alt"></i></button>
                    </div>
                </div>
            </div>`;
    }).join(""));
}

// ---------- Carga e gravação ----------

function preencher(c) {
    $(c.tipo === "F" ? "#tipo_f" : "#tipo_j").prop("checked", true);
    aplicarTipo();
    TEXTOS.forEach((campo) => $("#" + campo).val(c[campo] ?? ""));
    // Valores de preenchimento do desktop aparecem vazios
    ["telefone", "celular", "telefone_res"].forEach((campo) => $("#" + campo).val(telefoneValido(c[campo])));
    $("#doc").val(DOC_CORINGA.includes(String(c.doc || "").trim()) ? "" : c.doc || "");
    $("#codigo_ibge").val(Number(c.codigo_ibge) ? c.codigo_ibge : "");
    $("#ativo").prop("checked", c.ativo !== "N");
    definir("vendedor_id", c.vendedor_id, c.vendedor ? `${c.vendedor.codigo} - ${c.vendedor.apelido || c.vendedor.nome}` : String(c.vendedor_id));
    definir("rede_grupo_id", c.rede_grupo_id, c.rede_grupo ? `${c.rede_grupo.codigo} - ${c.rede_grupo.nome}` : String(c.rede_grupo_id));
    subregioes = (c.subregioes_dados || []).map((s) => ({ codigo: s.codigo, nome: s.nome }));
    contatos = (c.contatos || []).map((ct) => ({ ...ct }));
}

function coletar() {
    const dados = { tipo: pessoa(), doc: $("#doc").val().trim() };
    TEXTOS.forEach((campo) => {
        const valor = String($("#" + campo).val() ?? "").trim();
        dados[campo] = MAIUSCULAS.includes(campo) ? valor.toUpperCase() : valor;
    });
    ["email", "email_fiscal", "site"].forEach((campo) => (dados[campo] = dados[campo].toLowerCase()));
    dados.codigo_ibge = Number(somenteDigitos(dados.codigo_ibge)) || 0;
    dados.ativo = $("#ativo").is(":checked") ? "S" : "N";
    dados.subregioes = subregioes.map((s) => s.codigo);

    // Campos especiais só seguem quando mudaram: a API confere a permissão de cada um (001.14, 001.35, 001.06)
    const vendedor = Number($("#vendedor_id").val()) || 0;
    const rede = Number($("#rede_grupo_id").val()) || 0;
    if (!cliente || vendedor !== (Number(cliente.vendedor_id) || 0)) dados.vendedor_id = vendedor;
    if (!cliente || rede !== (Number(cliente.rede_grupo_id) || 0)) dados.rede_grupo_id = rede;
    const lista = contatos.map((c) => ({
        codigo: c.codigo, nome: String(c.nome || "").trim().toUpperCase(), setor: String(c.setor || "").trim().toUpperCase(),
        telefone: String(c.telefone || "").trim(), celular: String(c.celular || "").trim(),
        email: String(c.email || "").trim().toLowerCase(), observacoes: String(c.observacoes || "").trim(),
    }));
    const original = JSON.stringify((cliente && cliente.contatos || []).map((c) => [c.codigo, c.nome, c.setor, c.telefone, c.celular, c.email, c.observacoes].map((v) => String(v ?? ""))));
    const novo = JSON.stringify(lista.map((c) => [c.codigo, c.nome, c.setor, c.telefone, c.celular, c.email, c.observacoes].map((v) => String(v ?? ""))));
    if (!cliente || original !== novo) dados.contatos = lista;
    return dados;
}

function validar() {
    const pendentes = [];
    $(".is-invalid").removeClass("is-invalid");
    const d = coletar();
    const doc = somenteDigitos(d.doc);
    const rotuloDoc = d.tipo === "F" ? "CPF" : "CNPJ";
    if (!doc) pendentes.push({ campo: "#doc", texto: rotuloDoc });
    else if (d.tipo === "F" ? !cpfValido(doc) : !cnpjValido(doc)) pendentes.push({ campo: "#doc", texto: `${rotuloDoc} inválido` });
    if (!d.nome) pendentes.push({ campo: "#nome", texto: d.tipo === "F" ? "Nome" : "Razão social" });
    if (d.email && !/^\S+@\S+\.\S+/.test(d.email.split(/[;,]/)[0].trim())) pendentes.push({ campo: "#email", texto: "E-mail inválido" });
    contatos.forEach((c, i) => {
        if (!String(c.nome || "").trim()) pendentes.push({ campo: `.campo-contato[data-indice="${i}"][data-campo="nome"]`, texto: `Nome do contato ${i + 1}` });
    });
    if (!pendentes.length) return true;

    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].campo).first().trigger("focus"));
    return false;
}

async function salvar(modo) {
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = coletar();
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/cliente/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/cliente/", dados);
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');

    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível salvar o cliente");
        return;
    }
    alterado = false;
    const codigo = resultado.dados && resultado.dados.codigo;
    toastr["success"](modo === "edit" ? "Cliente atualizado." : `Cliente ${codigo || ""} cadastrado.`, "Sucesso");
    setTimeout(() => (location.href = urlBase() + (codigo ? `/general/clients/view/${codigo}` : "/general/clients")), 600);
}

// ---------- Todas as informações (somente leitura) ----------

function legivel(v) {
    if (v === null || v === undefined || v === "") return '<span class="text-muted">—</span>';
    if (typeof v === "object" && v.type === "Buffer") {
        const texto = new TextDecoder("latin1").decode(new Uint8Array(v.data || [])).trim();
        return texto ? escapar(texto.length > 300 ? `${texto.slice(0, 300)}…` : texto) : '<span class="text-muted">—</span>';
    }
    return escapar({ S: "Sim", N: "Não" }[v] ?? v);
}

async function carregarInformacoes() {
    const resposta = await api_requisicao("GET", `/cliente/${$("#id").val()}/informacoes`);
    if (!resposta.ok || !resposta.dados || !Array.isArray(resposta.dados.data)) {
        $("#informacoes_status").text(resposta.status === 403 ? "Sem permissão para consultar os detalhes deste cliente." : "Não foi possível carregar as informações.");
        return;
    }
    $("#informacoes_status").addClass("d-none");
    $("#lista_informacoes").html(`
        <table class="table table-sm grid-padrao mb-0">
            <tbody>${resposta.dados.data.map((c) => `
                <tr class="item-informacao" data-busca="${escapar(`${c.comentario} ${c.coluna}`.toLowerCase())}">
                    <td style="width:45%"><div class="grid-titulo">${escapar(c.comentario || c.coluna)}</div><div class="grid-subtitulo">${escapar(c.coluna)}</div></td>
                    <td>${c.protegido ? '<span class="text-muted"><i class="fas fa-lock mr-1"></i>Protegido</span>' : `<span class="grid-numero">${legivel(c.valor)}</span>`}</td>
                </tr>`).join("")}
            </tbody>
        </table>`);
}

function iniciarInformacoes() {
    let carregado = false;
    $("#secao_informacoes").on("show.bs.collapse", () => {
        if (carregado) return;
        carregado = true;
        carregarInformacoes();
    });
    $("#busca_informacao").on("input", function () {
        const termo = $(this).val().trim().toLowerCase();
        $(".item-informacao").each(function () {
            $(this).toggle(!termo || String($(this).data("busca")).includes(termo));
        });
    });
}

// ---------- Transformar em empresa (cliente PJ vira filial/empresa do sistema) ----------

async function transformarEmEmpresa() {
    if (cliente.id_empresa_dest) {
        toastr["warning"](`O cliente ${cliente.codigo} já tem o cadastro de empresa ${cliente.id_empresa_dest}.`);
        return;
    }
    const confirmacao = await Swal.fire({
        icon: "question",
        title: "Transformar em empresa?",
        text: `Será criado o cadastro de empresa com os dados de ${textoValido(cliente.apelido) || cliente.nome}.`,
        showCancelButton: true,
        confirmButtonText: "Criar empresa",
        cancelButtonText: "Cancelar",
    });
    if (!confirmacao.isConfirmed) return;

    const empresa = await api_requisicao("POST", "/empresa/", {
        razao_social: cliente.nome, nome_fantasia: cliente.apelido, cnpj: cliente.doc, inscricao: cliente.rg,
        telefone: telefoneValido(cliente.telefone), email: cliente.email, endereco: cliente.endereco, numero: cliente.numero,
        complemento: cliente.complemento, cep: cliente.cep, bairro: cliente.bairro, cidade: cliente.cidade, estado: cliente.estado,
        pais: cliente.pais, ativo: cliente.ativo, id_cliente_origem: cliente.codigo, indicador_presenca: 0,
        decimal_prod_unit_compras: 1, decimal_prod_qtde_compras: 2, decimal_prod_unit_vendas: 1, decimal_prod_qtde_vendas: 2,
        config_recibo: "", config_holerite: "", config_cabec: "", assinatura_email: "", local_arq_fin: "", local_remessa_tef: "",
        local_retorno_tef: "", host_email_finan: "", usuario_email_finan: "", senha_email_finan: "", correio_numero_contrato: "",
        correio_numero_cartao_postagem: "", correio_codigo_adm: "", correio_senha: "", correio_login: "", ASSINATURA_EMAIL_BOLETO: "",
    });
    if (!empresa.ok || !empresa.dados || !empresa.dados.codigo) {
        avisarErroApi(empresa, "Não foi possível criar a empresa");
        return;
    }
    const vinculo = await api_requisicao("PUT", "/cliente/" + cliente.codigo, { id_empresa_dest: empresa.dados.codigo });
    if (!vinculo.ok) {
        avisarErroApi(vinculo, `Empresa ${empresa.dados.codigo} criada, mas o vínculo com o cliente falhou`);
        return;
    }
    cliente.id_empresa_dest = empresa.dados.codigo;
    $("#btn_empresa").addClass("d-none");
    toastr["success"](`Empresa ${empresa.dados.codigo} criada a partir do cliente ${cliente.codigo}.`, "Sucesso");
}

async function carregar() {
    const resultado = await api_requisicao("GET", `/cliente/${$("#id").val()}?contexto=cadastro`);
    if (!resultado.ok || !resultado.dados || !resultado.dados.codigo) {
        await avisarErroApi(resultado.status ? resultado : { status: 404, mensagem: "Cliente não encontrado." }, "Cliente não disponível");
        location.href = urlBase() + "/general/clients";
        return false;
    }
    cliente = resultado.dados;
    $("#titulo_codigo").text(`nº ${cliente.codigo}`);
    preencher(cliente);
    return true;
}

export function iniciarFormulario(modo) {
    $(async function () {
        const leitura = modo === "view";
        if (modo !== "create") {
            if (!(await carregar())) return;
            iniciarInformacoes();
            iniciarHistorico({ tabela: "cad_clie", registroId: $("#id").val() });
        } else {
            $("#pais").val("1058");
        }
        desenharSubregioes(leitura);
        desenharContatos(leitura);

        if (leitura) {
            if (cliente.tipo === "J" && !cliente.id_empresa_dest) {
                // Sem Alterar (001.03) o botão leva o aviso do template no lugar da ação
                $("#btn_empresa").removeClass("d-none");
                if (!$("#btn_empresa").attr("data-sem-permissao")) $("#btn_empresa").on("click", transformarEmEmpresa);
            }
            return;
        }

        // Documento já gravado só muda com a permissão Alterar CPF/CNPJ (001.15)
        const docGravado = cliente && somenteDigitos(cliente.doc) && !DOC_CORINGA.includes(String(cliente.doc).trim());
        if (docGravado && avisoPermissao("documento")) {
            $("#doc, #tipo_j, #tipo_f").prop("readonly", true).on("mousedown keydown", (e) => {
                if (e.key === "Tab") return;
                e.preventDefault();
                permitido("documento");
            });
            $("#btn_receita").on("click", () => consultarReceita(false));
        } else {
            $("input[name=tipo]").on("change", () => { aplicarTipo(); verificarDuplicado(); });
            $("#doc").on("input", function () { $(this).val(mascararDoc($(this).val(), pessoa())); });
            $("#doc").on("blur", () => {
                verificarDuplicado();
                if (modo === "create") consultarReceita(false);
            });
            $("#btn_receita").on("click", () => consultarReceita(true));
        }

        $("#form-cliente").on("input", ".campo-telefone", function () { $(this).val(mascararTelefone($(this).val())); });
        $("#cep").on("input", function () {
            const d = somenteDigitos($(this).val()).slice(0, 8);
            $(this).val(d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d);
        }).on("blur", () => consultarCep(false));
        $("#btn_cep").on("click", () => consultarCep(true));

        $("#form-cliente").on("click", ".btn-buscar, .campo-busca", function () {
            const nome = $(this).data("campo");
            if (PERMISSAO_BUSCA[nome] && !permitido(PERMISSAO_BUSCA[nome])) return;
            if (BUSCAS[nome]) BUSCAS[nome]();
        });
        $("#form-cliente").on("click", ".btn-limpar", function () {
            const nome = $(this).data("campo");
            if (PERMISSAO_BUSCA[nome] && !permitido(PERMISSAO_BUSCA[nome])) return;
            definir(nome, 0, "");
            alterado = true;
        });
        $("#btn_add_subregiao").on("click", () => BUSCAS.subregiao());
        $("#lista_subregioes").on("click", ".btn-remover-subregiao", function (e) {
            e.preventDefault();
            const codigo = String($(this).closest(".badge").data("codigo"));
            subregioes = subregioes.filter((s) => String(s.codigo) !== codigo);
            desenharSubregioes(false);
            alterado = true;
        });

        $("#btn_add_contato").on("click", () => {
            if (!permitido("contatos")) return;
            contatos.push({ codigo: "", nome: "", setor: "", telefone: "", celular: "", email: "", observacoes: "" });
            desenharContatos(false);
            alterado = true;
            $(`.campo-contato[data-indice="${contatos.length - 1}"][data-campo="nome"]`).trigger("focus");
        });
        $("#lista_contatos").on("input", ".campo-contato", function () {
            if (!permitido("contatos")) {
                desenharContatos(false);
                return;
            }
            contatos[$(this).data("indice")][$(this).data("campo")] = $(this).val();
        });
        $("#lista_contatos").on("click", ".btn-remover-contato", function () {
            if (!permitido("contatos")) return;
            contatos.splice(Number($(this).data("indice")), 1);
            desenharContatos(false);
            alterado = true;
        });

        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cliente").on("keydown", "input:not(#busca_informacao)", (e) => {
            if (e.key === "Enter" && !$(e.target).hasClass("campo-contato")) {
                e.preventDefault();
                salvar(modo);
            }
        });
        $("#form-cliente").on("input change", "input, select, textarea", () => (alterado = true));
        $("#ativo").on("change", () => (alterado = true));
        window.addEventListener("beforeunload", (e) => {
            if (!alterado) return;
            e.preventDefault();
            e.returnValue = "";
        });

        if (modo === "create") $("#doc").trigger("focus");
        else $("#nome").trigger("focus");
    });
}
