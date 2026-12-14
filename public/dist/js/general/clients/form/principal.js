import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { configBuscaFornecedor, textoFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar, telefoneValido, textoValido } from "../utils/listagem.js";
import { iniciarCampoProjuris, preencherProjuris, valorProjuris, problemaProjuris } from "../../../helpers/projuris_campo.js";
import { iniciarListas, preencherListas, coletarListas, validarListas } from "./listas.js";
import { iniciarArquivos } from "./arquivos.js";
import { iniciarDadosAdicionais, preencherDadosAdicionais, coletarDadosAdicionais, validarDadosAdicionais } from "./dados_adicionais.js";

let alterado = false;
let cliente = null;
let subregioes = [];
let contatos = [];
let regras = null;
let opcoes = null;
let atividades = [];
// Listas vinculadas: itens { codigo, descricao, ativo } e o código padrão de cada uma
const vinculos = { formas: [], tipos: [], tabelas: [] };
const padroes = { formas: null, tipos: null, tabelas: null };

const TEXTOS = ["nome", "apelido", "rg", "telefone", "celular", "telefone_res", "email", "email_fiscal", "site", "cep", "endereco", "numero", "complemento", "bairro", "cidade", "estado", "codigo_ibge", "pais"];
// Campos do cadastro completo (fiscal, entrega, cobrança, crédito): gravados como estão na tela
const ENDERECOS = ["endereco", "numero", "complemento", "bairro", "cidade", "estado", "pais", "cep", "email", "codigo_ibge"];
const SIMPLES = [
    "consumidor_final", "contrib", "ativ_empr", "atac_varejo", "regime_tribut", "data_nasc", "cmc", "suframa", "estrangeiro",
    "indicador_presenca", "frete", "dia_venc_padrao", "dias_bloqueio", "janela_inicio", "janela_fim",
    ...ENDERECOS.map((c) => `${c}_e`), ...ENDERECOS.map((c) => `${c}_c`),
];
const OPCOES_PADRAO = { consumidor_final: "N", contrib: "N", ativ_empr: "U", atac_varejo: "V", regime_tribut: "N", estrangeiro: "N", indicador_presenca: "-1", frete: "" };
const DOC_CORINGA = ["999.999.999-99", "99999999999", "00000000000", "00000000000000"];

function urlBase() {
    return window.base_url || "";
}

const somenteDigitos = (v) => String(v || "").replace(/\D/g, "");
// CPF/CNPJ sem pontuação; o CNPJ alfanumérico (Receita, a partir de 07/2026) tem letras nas 12 primeiras posições
const limparDoc = (v) => String(v || "").toUpperCase().replace(/[^0-9A-Z]/g, "");
const pessoa = () => ($("#tipo_f").is(":checked") ? "F" : "J");

// ---------- Máscaras e validação de documento ----------

function mascararDoc(valor, tipo) {
    if (tipo === "F") {
        const d = somenteDigitos(valor).slice(0, 11);
        return d.replace(/^(\d{3})(\d)/, "$1.$2").replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d{1,2})$/, ".$1-$2");
    }
    const d = limparDoc(valor).slice(0, 14);
    const c = "[0-9A-Z]";
    return d.replace(new RegExp(`^(${c}{2})(${c})`), "$1.$2").replace(new RegExp(`^(${c}{2})\\.(${c}{3})(${c})`), "$1.$2.$3")
        .replace(new RegExp(`\\.(${c}{3})(${c})`), ".$1/$2").replace(new RegExp(`(${c}{4})(${c}{1,2})$`), "$1-$2");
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
    // Alfanumérico: cada posição vale (código ASCII - 48), então 0-9 seguem iguais e A=17 ... Z=42; os 2 DV são numéricos
    if (!/^[0-9A-Z]{12}\d{2}$/.test(cnpj) || /^(\d)\1{13}$/.test(cnpj)) return false;
    const calc = (base) => {
        const pesos = base.length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
        const resto = base.split("").reduce((s, d, i) => s + (d.charCodeAt(0) - 48) * pesos[i], 0) % 11;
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
    const digitos = limparDoc($("#doc").val());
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
        .find((c) => limparDoc(c.doc) === digitos && String(c.codigo) !== atual);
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
    const digitos = limparDoc($("#doc").val());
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

        preencherCampo("#nome", r.razao_social, sobrescrever);
        preencherCampo("#apelido", e.nome_fantasia || r.razao_social, sobrescrever);
        preencherCampo("#rg", ie ? ie.inscricao_estadual : "", sobrescrever);
        preencherCampo("#telefone", e.ddd1 && e.telefone1 ? mascararTelefone(`${e.ddd1}${e.telefone1}`) : "", sobrescrever);
        preencherCampo("#email", e.email ? String(e.email).toLowerCase() : "", sobrescrever);
        preencherCampo("#cep", e.cep ? String(e.cep).replace(/^(\d{5})(\d{3})$/, "$1-$2") : "", sobrescrever);
        preencherCampo("#endereco", [e.tipo_logradouro, e.logradouro].filter(Boolean).join(" "), sobrescrever);
        preencherCampo("#numero", e.numero, sobrescrever);
        preencherCampo("#complemento", e.complemento, sobrescrever);
        preencherCampo("#bairro", e.bairro, sobrescrever);
        preencherCampo("#cidade", e.cidade && e.cidade.nome, sobrescrever);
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

/** Busca o CEP do endereço principal (sufixo "") ou de entrega/cobrança ("_e"/"_c"). */
function consultarCep(sobrescrever, s = "") {
    const cep = somenteDigitos($(`#cep${s}`).val());
    if (cep.length !== 8) return;
    $.getJSON(`https://viacep.com.br/ws/${cep}/json/`).done((r) => {
        if (r.erro) {
            toastr["warning"]("CEP não encontrado. Preencha o endereço manualmente.");
            return;
        }
        preencherCampo(`#endereco${s}`, String(r.logradouro || ""), sobrescrever);
        preencherCampo(`#bairro${s}`, String(r.bairro || ""), sobrescrever);
        preencherCampo(`#cidade${s}`, String(r.localidade || ""), sobrescrever);
        preencherCampo(`#estado${s}`, r.uf, sobrescrever);
        preencherCampo(s ? `#codigo_ibge${s}` : "#codigo_ibge", r.ibge, sobrescrever);
        preencherCampo(`#complemento${s}`, String(r.complemento || ""), false);
        preencherCampo(`#pais${s}`, "1058", false);
        if (!$(`#numero${s}`).val()) $(`#numero${s}`).trigger("focus");
    });
}

/** Copia o endereço principal para o de entrega ("_e") ou cobrança ("_c"). */
function copiarEndereco(s) {
    ["cep", "endereco", "numero", "complemento", "bairro", "cidade", "estado", "pais"].forEach((c) => $(`#${c}${s}`).val($(`#${c}`).val()));
    $(`#codigo_ibge${s}`).val($("#codigo_ibge").val());
    alterado = true;
}

// ---------- Parâmetros do cadastro (Parâmetros > Parâmetros do sistema) ----------

async function carregarParametros() {
    const r = await api_requisicao("GET", "/cliente/parametros");
    if (!r.ok || !r.dados) return;
    regras = r.dados.regras;
    opcoes = r.dados.opcoes;
    // Rótulos dos campos obrigatórios pelos parâmetros
    const obrigar = (seletor, sim) => $(seletor).toggleClass("obrigatorio", !!sim);
    obrigar("label[for=rg]", regras.exigir_rg);
    ["cep", "endereco", "numero", "cidade", "estado", "codigo_ibge", "pais", "telefone"].forEach((c) => obrigar(`label[for=${c}]`, regras.exigir_endereco));
    obrigar("label[for=vendedor_id_texto]", regras.exigir_vendedor);
    obrigar("label[for=rede_grupo_id_texto]", regras.exigir_rede_grupo);
    obrigar("#rotulo_tabelas", regras.exigir_tabela_preco);
    const listas = { formas: opcoes.formas, tipos: opcoes.tipos, tabelas: opcoes.tabelas };
    Object.entries(listas).forEach(([nome, itens]) => {
        (itens || []).forEach((i) => $(`#incluir_${nome}`).append(new Option(`${i.descricao}${i.ativo === "N" ? " (inativa)" : ""}`, i.codigo)));
    });
}

// ---------- Listas vinculadas: formas de pagamento, tipos de recebimento, tabelas de preço ----------

function desenharVinculos(nome, leitura) {
    const itens = vinculos[nome];
    $(`#lista_${nome}`).html(itens.length ? itens.map((i) => `
        <tr data-codigo="${escapar(i.codigo)}">
            <td style="width:2rem" class="text-center align-middle">
                ${leitura
                    ? (String(padroes[nome]) === String(i.codigo) ? '<i class="fas fa-dot-circle text-primary" title="Padrão"></i>' : "")
                    : `<input type="radio" name="padrao_${nome}" class="padrao-vinculo" data-lista="${nome}" value="${escapar(i.codigo)}" title="Padrão" ${String(padroes[nome]) === String(i.codigo) ? "checked" : ""}>`}
            </td>
            <td class="align-middle">${escapar(i.descricao || i.codigo)}${i.ativo === "N" ? ' <span class="badge badge-secondary">inativa</span>' : ""}${String(padroes[nome]) === String(i.codigo) ? ' <span class="badge badge-light border">padrão</span>' : ""}${i.sugerido ? ' <span class="badge badge-warning" title="Do cadastro antigo: será gravado ao salvar">cadastro antigo</span>' : ""}</td>
            ${leitura ? "" : `<td style="width:2rem" class="text-right align-middle"><button type="button" class="btn btn-sm btn-link text-danger p-0 btn-remover-vinculo" data-lista="${nome}" title="Remover"><i class="fas fa-times"></i></button></td>`}
        </tr>`).join("") : `<tr><td class="text-muted small">Nenhum${nome === "formas" ? "a forma" : nome === "tipos" ? " tipo" : "a tabela"}.</td></tr>`);
}

function desenharAtividades(leitura) {
    $("#atividades_vazio").toggleClass("d-none", atividades.length > 0);
    $("#lista_atividades .badge").remove();
    atividades.forEach((a) => {
        $("#lista_atividades").append(`
            <span class="badge badge-light border p-2 text-wrap text-left" data-codigo="${escapar(a.codigo)}">
                ${escapar(a.descricao)}${a.cnae ? ` <small class="text-muted">${escapar(a.cnae)}</small>` : ""}
                ${leitura ? "" : '<a href="#" class="text-danger ml-1 btn-remover-atividade" title="Remover"><i class="fas fa-times"></i></a>'}
            </span>`);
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
    // Busca de fornecedor única do projeto (helpers/buscas/fornecedor.js)
    transportadora_id: () => abrirBusca({
        ...configBuscaFornecedor({ titulo: "Transportadora" }),
        aoSelecionar: (f) => { definir("transportadora_id", f.codigo, textoFornecedor(f)); alterado = true; },
        aoLimpar: () => { definir("transportadora_id", 0, ""); alterado = true; },
        temValor: () => !!Number($("#transportadora_id").val()),
    }),
    atividade: () => abrirBusca({
        titulo: "Atividade / CNAE",
        endpoint: "/atividade/",
        params: { ativo: "S" },
        placeholder: "Nome ou CNAE",
        ordem: { campo: "nome", ordem: "asc" },
        item: (a) => ({ codigo: a.codigo, titulo: a.nome, subtitulo: a.cnae ? `CNAE ${a.cnae}` : "" }),
        aoSelecionar: (a) => {
            if (!atividades.some((x) => String(x.codigo) === String(a.codigo))) atividades.push({ codigo: a.codigo, descricao: a.nome, cnae: a.cnae });
            desenharAtividades(false);
            alterado = true;
        },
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
    Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
    return false;
}

const PERMISSAO_BUSCA = { vendedor_id: "vendedor", rede_grupo_id: "rede", subregiao: null, transportadora_id: null };

// ---------- Contatos ----------

// Data do contato (o desktop grava 1899-12-30 para "sem data")
const dataContato = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) && String(d).slice(0, 10) > "1900-01-01" ? String(d).slice(0, 10) : "");

function desenharContatos(leitura) {
    $("#contatos_vazio").toggleClass("d-none", contatos.length > 0);
    $("#lista_contatos").html(contatos.map((c, i) => {
        if (leitura) {
            const detalhes = [telefoneValido(c.telefone) + (c.ramal ? ` r. ${c.ramal}` : ""), telefoneValido(c.celular), c.email, c.setor, dataContato(c.data_nasc) ? `nasc. ${dataContato(c.data_nasc).split("-").reverse().join("/")}` : ""].filter((x) => x && x.trim());
            const selos = [c.comprador === "S" ? "Comprador" : "", c.receber_catalogo === "S" ? "Recebe catálogo" : "", c.ativo === "N" ? "Inativo" : ""].filter(Boolean);
            return `
                <div class="border rounded p-2 mb-2">
                    <div class="grid-titulo">${escapar(c.nome)} ${selos.map((t) => `<span class="badge badge-light border">${t}</span>`).join(" ")}</div>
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
        const campoData = (nome, rotulo, classe) => `
            <div class="${classe}">
                <div class="form-group mb-2">
                    <label class="small mb-0">${rotulo}</label>
                    <input type="date" class="form-control form-control-sm campo-contato" data-indice="${i}" data-campo="${nome}" value="${escapar(dataContato(c[nome]))}">
                </div>
            </div>`;
        const marca = (nome, rotulo, padrao = false) => `
            <div class="custom-control custom-checkbox">
                <input type="checkbox" class="custom-control-input marca-contato" id="ct_${nome}_${i}" data-indice="${i}" data-campo="${nome}" ${(c[nome] ? c[nome] === "S" : padrao) ? "checked" : ""}>
                <label class="custom-control-label small" for="ct_${nome}_${i}">${rotulo}</label>
            </div>`;
        return `
            <div class="border rounded p-2 mb-2 item-contato">
                <div class="row">
                    ${campo("nome", "Nome", "col-12 col-md-4", 'maxlength="50"')}
                    ${campo("setor", "Setor", "col-6 col-md-2", 'maxlength="20"')}
                    ${campo("telefone", "Telefone", "col-6 col-md-3", 'maxlength="15" inputmode="tel"')}
                    ${campo("celular", "Celular", "col-6 col-md-3", 'maxlength="15" inputmode="tel"')}
                    ${campo("ramal", "Ramal", "col-3 col-md-1", 'maxlength="5" inputmode="numeric"')}
                    ${campo("fax", "Fax", "col-4 col-md-2", 'maxlength="15" inputmode="tel"')}
                    ${campoData("data_nasc", "Nascimento", "col-5 col-md-2")}
                    ${campo("email", "E-mail", "col-12 col-md-4", 'maxlength="200"')}
                    ${campo("observacoes", "Observações", "col-10 col-md-6", 'maxlength="255"')}
                    <div class="col-12 col-md-5 d-flex flex-wrap align-items-center mb-2" style="gap:.75rem">
                        ${marca("comprador", "Comprador")}${marca("receber_catalogo", "Recebe catálogo")}${marca("ativo", "Ativo", true)}
                    </div>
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
    contatos = (c.contatos || []).map((ct) => ({ ...ct, data_nasc: dataContato(ct.data_nasc), ativo: ct.ativo || "S" }));

    // Cadastro completo
    SIMPLES.forEach((campo) => {
        let v = c[campo];
        if (v === null || v === undefined || v === "") v = OPCOES_PADRAO[campo] ?? "";
        if (/^cep_/.test(campo) && !/[1-9]/.test(String(v))) v = "";
        if (/^codigo_ibge_/.test(campo) && !Number(v)) v = "";
        if (/^janela_/.test(campo)) v = String(v || "").slice(0, 5);
        if (campo === "data_nasc") v = String(v || "").slice(0, 10) > "1900-01-01" ? String(v).slice(0, 10) : "";
        if ((campo === "dia_venc_padrao" || campo === "dias_bloqueio") && !Number(v)) v = "";
        $("#" + campo).val(String(v));
    });
    $("#limite_credito").val(Number(c.limite_credito) ? Number(c.limite_credito).toFixed(2) : "");
    $("#bloqueado").prop("checked", c.bloqueado === "S");
    $("#bloq_motivo").val(c.bloq_motivo && typeof c.bloq_motivo === "string" ? c.bloq_motivo : "").toggleClass("d-none", c.bloqueado !== "S");
    definir("transportadora_id", c.transportadora_id, c.transportadora ? `${c.transportadora.codigo} - ${textoValido(c.transportadora.nome_fantasia) || c.transportadora.razao_social}` : String(c.transportadora_id || ""));
    const l = c.listas || { formas: [], tipos: [], tabelas: [], atividades: [] };
    vinculos.formas = l.formas.map((i) => ({ ...i }));
    vinculos.tipos = l.tipos.map((i) => ({ ...i }));
    vinculos.tabelas = l.tabelas.map((i) => ({ ...i }));
    padroes.formas = Number(c.forma_pagamento_id) || (vinculos.formas[0] && vinculos.formas[0].codigo) || null;
    padroes.tipos = Number(c.tipo_recebimento_id) || (vinculos.tipos[0] && vinculos.tipos[0].codigo) || null;
    const tabPadrao = vinculos.tabelas.find((t) => t.padrao === "S");
    padroes.tabelas = tabPadrao ? tabPadrao.codigo : (vinculos.tabelas[0] && vinculos.tabelas[0].codigo) || null;
    // Tipo de recebimento só no campo antigo do cadastro: sugerido como padrão e gravado ao salvar
    if (!vinculos.tipos.length && c.tipo_recebimento_sugerido) {
        vinculos.tipos.push({ ...c.tipo_recebimento_sugerido, sugerido: true });
        padroes.tipos = c.tipo_recebimento_sugerido.codigo;
    }
    atividades = (l.atividades || []).map((a) => ({ ...a }));
    preencherProjuris(c.projuris_id);
    // MaestriaTech Chat: "Não receber mensagens por WhatsApp" (respeitado em todos os envios, manuais e automáticos)
    $("#nao_receber_whatsapp").prop("checked", c.nao_receber_whatsapp === "S");
    $("#aviso_nao_receber_whatsapp").toggleClass("d-none", c.nao_receber_whatsapp !== "S");
    // Sócios, avalistas, especialidades, descontos, inscrições adicionais e transação/série (form/listas.js)
    preencherListas(c);
    // Condições comerciais, CRM, dados pessoais, referências, Serasa... (form/dados_adicionais.js)
    preencherDadosAdicionais(c);
}

$(document).on("change", "#nao_receber_whatsapp", function () { $("#aviso_nao_receber_whatsapp").toggleClass("d-none", !this.checked); });

function coletar() {
    const dados = { tipo: pessoa(), doc: $("#doc").val().trim() };
    TEXTOS.forEach((campo) => {
        const valor = String($("#" + campo).val() ?? "").trim();
        dados[campo] = valor;
    });
    ["email", "email_fiscal", "site"].forEach((campo) => (dados[campo] = dados[campo].toLowerCase()));
    dados.codigo_ibge = Number(somenteDigitos(dados.codigo_ibge)) || 0;
    dados.ativo = $("#ativo").is(":checked") ? "S" : "N";
    dados.subregioes = subregioes.map((s) => s.codigo);
    if (fornecedorOrigem && !cliente) dados.fornecedor_copia_id = fornecedorOrigem;
    if (leadOrigem && !cliente) dados.lead = leadOrigem;

    // Cadastro completo
    SIMPLES.forEach((campo) => { dados[campo] = String($("#" + campo).val() ?? "").trim(); });
    ["email_e", "email_c"].forEach((campo) => (dados[campo] = dados[campo].toLowerCase()));
    ["codigo_ibge_e", "codigo_ibge_c", "dia_venc_padrao", "dias_bloqueio"].forEach((campo) => (dados[campo] = Number(somenteDigitos(dados[campo])) || 0));
    dados.indicador_presenca = Number(dados.indicador_presenca);
    dados.bloqueado = $("#bloqueado").is(":checked") ? "S" : "N";
    dados.bloq_motivo = dados.bloqueado === "S" ? String($("#bloq_motivo").val() || "").trim() : "";
    dados.transportadora_id = Number($("#transportadora_id").val()) || 0;
    // Limite de crédito só segue quando mudou (a API confere a permissão 001.21)
    const limite = Math.round((Number($("#limite_credito").val()) || 0) * 100) / 100;
    if (!cliente || limite !== Number(cliente.limite_credito || 0)) dados.limite_credito = limite;
    dados.formas_pagamento = vinculos.formas.map((i) => Number(i.codigo));
    dados.forma_pagamento_id = vinculos.formas.length ? Number(padroes.formas) || Number(vinculos.formas[0].codigo) : null;
    dados.tipos_recebimento = vinculos.tipos.map((i) => Number(i.codigo));
    dados.tipo_recebimento_id = vinculos.tipos.length ? Number(padroes.tipos) || Number(vinculos.tipos[0].codigo) : null;
    dados.tabelas_preco = vinculos.tabelas.map((i) => ({ tabela: Number(i.codigo), padrao: String(i.codigo) === String(padroes.tabelas) ? "S" : "N" }));
    dados.atividades = atividades.map((a) => Number(a.codigo));

    // Campos especiais só seguem quando mudaram: a API confere a permissão de cada um (001.14, 001.35, 001.06)
    const vendedor = Number($("#vendedor_id").val()) || 0;
    const rede = Number($("#rede_grupo_id").val()) || 0;
    if (!cliente || vendedor !== (Number(cliente.vendedor_id) || 0)) dados.vendedor_id = vendedor;
    if (!cliente || rede !== (Number(cliente.rede_grupo_id) || 0)) dados.rede_grupo_id = rede;
    const lista = contatos.map((c) => ({
        codigo: c.codigo, nome: String(c.nome || "").trim(), setor: String(c.setor || "").trim(),
        telefone: String(c.telefone || "").trim(), celular: String(c.celular || "").trim(),
        email: String(c.email || "").trim().toLowerCase(), observacoes: String(c.observacoes || "").trim(),
        ramal: String(c.ramal || "").trim(), fax: String(c.fax || "").trim(), data_nasc: dataContato(c.data_nasc),
        comprador: c.comprador === "S" ? "S" : "N", receber_catalogo: c.receber_catalogo === "S" ? "S" : "N", ativo: c.ativo === "N" ? "N" : "S",
    }));
    const CAMPOS_CONTATO = ["codigo", "nome", "setor", "telefone", "celular", "email", "observacoes", "ramal", "fax", "data_nasc", "comprador", "receber_catalogo", "ativo"];
    const comparar = (c) => CAMPOS_CONTATO.map((k) => String(k === "data_nasc" ? dataContato(c[k]) : (k === "ativo" ? c[k] || "S" : (["comprador", "receber_catalogo"].includes(k) ? c[k] || "N" : c[k] ?? ""))));
    const original = JSON.stringify((cliente && cliente.contatos || []).map(comparar));
    const novo = JSON.stringify(lista.map(comparar));
    if (!cliente || original !== novo) dados.contatos = lista;
    // Pessoa do ProJuris: só com a integração ligada (campo visível)
    const projuris = valorProjuris();
    if (projuris !== undefined) dados.projuris_id = projuris;
    dados.nao_receber_whatsapp = $("#nao_receber_whatsapp").is(":checked") ? "S" : "N";
    Object.assign(dados, coletarListas());
    coletarDadosAdicionais(dados, cliente);
    return dados;
}

function validar() {
    const pendentes = [];
    $(".is-invalid").removeClass("is-invalid");
    const d = coletar();
    const doc = limparDoc(d.doc);
    const rotuloDoc = d.tipo === "F" ? "CPF" : "CNPJ";
    if (!doc) pendentes.push({ campo: "#doc", texto: rotuloDoc });
    else if (d.tipo === "F" ? !cpfValido(doc) : !cnpjValido(doc)) pendentes.push({ campo: "#doc", texto: `${rotuloDoc} inválido` });
    if (!d.nome) pendentes.push({ campo: "#nome", texto: d.tipo === "F" ? "Nome" : "Razão social" });
    if (d.email && !/^\S+@\S+\.\S+/.test(d.email.split(/[;,]/)[0].trim())) pendentes.push({ campo: "#email", texto: "E-mail inválido" });
    contatos.forEach((c, i) => {
        if (!String(c.nome || "").trim()) pendentes.push({ campo: `.campo-contato[data-indice="${i}"][data-campo="nome"]`, texto: `Nome do contato ${i + 1}` });
    });
    pendentes.push(...validarListas());
    if (d.janela_inicio && d.janela_fim && d.janela_inicio > d.janela_fim) pendentes.push({ campo: "#janela_inicio", texto: "Janela de entrega: o início é depois do término" });
    if (d.dia_venc_padrao > 31) pendentes.push({ campo: "#dia_venc_padrao", texto: "Dia de vencimento deve ficar entre 0 e 31" });
    if (problemaProjuris()) pendentes.push({ campo: "#projuris_id", texto: problemaProjuris() });

    // Obrigatórios pelos parâmetros do sistema e da empresa (a API confere de novo ao gravar)
    if (regras) {
        const numeroVazio = (v) => !String(v || "").trim() || /^0+$/.test(String(v).trim());
        if (regras.exigir_rg && !d.rg) pendentes.push({ campo: "#rg", texto: d.tipo === "F" ? "RG (obrigatório pelos parâmetros)" : "Inscrição estadual ou ISENTO (obrigatória pelos parâmetros)" });
        if (regras.exigir_endereco) {
            if (somenteDigitos(d.cep).length !== 8) pendentes.push({ campo: "#cep", texto: "CEP" });
            if (!d.endereco) pendentes.push({ campo: "#endereco", texto: "Endereço" });
            if (numeroVazio(d.numero)) pendentes.push({ campo: "#numero", texto: "Número" });
            if (!d.cidade) pendentes.push({ campo: "#cidade", texto: "Cidade" });
            if (!d.estado) pendentes.push({ campo: "#estado", texto: "UF" });
            if (!d.pais) pendentes.push({ campo: "#pais", texto: "País" });
            if (!d.codigo_ibge) pendentes.push({ campo: "#codigo_ibge", texto: "Código IBGE" });
            if (somenteDigitos(d.telefone).length < 10) pendentes.push({ campo: "#telefone", texto: "Telefone comercial" });
            if (d.endereco_e && numeroVazio(d.numero_e)) pendentes.push({ campo: "#numero_e", texto: "Número do endereço de entrega" });
            if (d.endereco_c && numeroVazio(d.numero_c)) pendentes.push({ campo: "#numero_c", texto: "Número do endereço de cobrança" });
        }
        if (regras.exigir_vendedor && !Number($("#vendedor_id").val())) pendentes.push({ campo: "#vendedor_id_texto", texto: "Vendedor (obrigatório pelos parâmetros)" });
        if (regras.exigir_rede_grupo && !Number($("#rede_grupo_id").val())) pendentes.push({ campo: "#rede_grupo_id_texto", texto: "Rede/grupo (obrigatória pelos parâmetros)" });
        if (regras.exigir_tabela_preco && !vinculos.tabelas.length) pendentes.push({ campo: "#incluir_tabelas", texto: "Tabela de preço (obrigatória pelos parâmetros)" });
    }
    validarDadosAdicionais(pendentes);
    if (!pendentes.length) return true;

    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
    }).then(() => {
        // Campo dentro de uma seção recolhida: abre a seção antes de focar
        const $campo = $(pendentes[0].campo).first();
        $campo.closest(".collapse").collapse("show");
        $campo.trigger("focus");
    });
    return false;
}

/** Outros clientes com o mesmo endereço (aviso do desktop): devolve false se o usuário desistir. */
async function confirmarEnderecoRepetido(d) {
    if (!d.endereco || !somenteDigitos(d.cep)) return true;
    const r = await api_requisicao("GET", `/cliente/endereco_repetido?${new URLSearchParams({ endereco: d.endereco, numero: d.numero, complemento: d.complemento, cep: d.cep, cidade: d.cidade, estado: d.estado, codigo: $("#id").val() || "" })}`);
    const lista = r.ok && r.dados ? r.dados.data || [] : [];
    if (!lista.length) return true;
    const confirmacao = await Swal.fire({
        icon: "warning",
        title: "Endereço já usado em outro cliente",
        html: `O mesmo endereço está no cadastro de:<ul class="text-left mt-2">${lista.map((c) => `<li>${escapar(c.codigo)} - ${escapar(textoValido(c.apelido) || c.nome)}</li>`).join("")}</ul>Gravar mesmo assim?`,
        showCancelButton: true,
        confirmButtonText: "Gravar",
        cancelButtonText: "Revisar",
        confirmButtonColor: "#3d5170",
    });
    return confirmacao.isConfirmed;
}

async function salvar(modo) {
    if (!validar()) return;
    const dados = coletar();
    if (!(await confirmarEnderecoRepetido(dados))) return;
    // Parâmetro "alteração dinâmica de vendedor": pergunta se troca também os clientes da mesma rede/grupo
    const rede = Number($("#rede_grupo_id").val()) || 0;
    // Só pergunta quando há outros clientes na rede/grupo com vendedor diferente do novo
    const outrosNaRede = modo === "edit" && regras && regras.alteracao_dinamica_vendedor && rede && dados.vendedor_id !== undefined
        ? await api_requisicao("GET", `/cliente/alteracao_dinamica/rede?${new URLSearchParams({ rede, cliente: $("#id").val() || "", vendedor: dados.vendedor_id })}`)
            .then((r) => (r.ok && r.dados ? Number(r.dados.total) || 0 : 0))
        : 0;
    if (outrosNaRede) {
        const r = await Swal.fire({
            icon: "question",
            title: "Trocar o vendedor da rede/grupo?",
            text: `Existem outros ${outrosNaRede} cliente(s) na rede/grupo ${$("#rede_grupo_id_texto").val()} com outro vendedor. Deseja trocar também o vendedor deles?`,
            showCancelButton: true,
            confirmButtonText: "Trocar todos",
            cancelButtonText: "Só deste cliente",
            confirmButtonColor: "#3d5170",
        });
        dados.alterar_vendedor_rede = r.isConfirmed;
    }

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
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
    if (resultado.dados && resultado.dados.clientes_rede_alterados) toastr["info"](`Vendedor trocado também em ${resultado.dados.clientes_rede_alterados} cliente(s) da mesma rede/grupo.`);
    if (dados.lead && modo !== "edit") {
        // Cliente a partir do lead (Converter em cliente e oportunidade, 191.07): segue para a oportunidade do lead
        const r = await Swal.fire({
            icon: "success",
            title: `Cliente ${codigo || ""} cadastrado`,
            text: `O lead nº ${dados.lead} foi convertido. Quer criar agora a oportunidade, com o evento, a estratégia e o vendedor do lead?`,
            showCancelButton: true,
            confirmButtonText: '<i class="fas fa-handshake mr-1"></i> Criar a oportunidade',
            cancelButtonText: "Abrir o cliente",
            reverseButtons: true,
        });
        location.href = urlBase() + (r.isConfirmed ? `/crm/oportunidades/create?lead=${dados.lead}` : codigo ? `/general/clients/view/${codigo}` : "/general/clients");
        return;
    }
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
        <table class="table table-sm grid-padrao tabela-quebra mb-0">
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

// "Novo cliente a partir do fornecedor" (Mais ações de Fornecedores, 002.19): copia os dados do fornecedor
// como o desktop (uMapeamentoDados.copiarFornecedorParaCliente) e guarda o fornecedor de origem
let fornecedorOrigem = null;
async function copiarDoFornecedor(codigo) {
    const r = await api_requisicao("GET", `/fornecedor/${encodeURIComponent(codigo)}`);
    if (!r.ok || !r.dados) return avisarErroApi(r, "Não foi possível copiar os dados do fornecedor");
    const f = r.dados;
    if (Number(f.cliente_copia_id) > 0) {
        avisoDocumento(`<i class="fas fa-info-circle mr-1"></i>Este fornecedor foi criado a partir do cliente cód. ${escapar(f.cliente_copia_id)}: confira se o cliente já existe antes de salvar.`, "warning");
    }
    $(f.fis_jur === "F" ? "#tipo_f" : "#tipo_j").prop("checked", true);
    aplicarTipo();
    const valores = {
        nome: f.razao_social, apelido: f.nome_fantasia, rg: f.inscricao, telefone: telefoneValido(f.telefone), celular: telefoneValido(f.celular),
        email: f.email, cep: f.cep, endereco: f.endereco, numero: f.numero, complemento: f.complemento, bairro: f.bairro,
        cidade: f.cidade, estado: f.estado, codigo_ibge: Number(f.cod_cidade_ibge) || "", pais: f.pais || "1058",
        contrib: f.contrib === "S" ? "S" : "N", regime_tribut: f.regime_tribut || "N",
    };
    Object.entries(valores).forEach(([campo, v]) => { if (v !== undefined && v !== null && String(v).trim() !== "") $("#" + campo).val(String(v).trim()); });
    $("#doc").val(mascararDoc(f.cnpj || "", f.fis_jur === "F" ? "F" : "J"));
    $("#ativo").prop("checked", f.ativo !== "N");
    fornecedorOrigem = f.codigo;
    // A verificação de CPF/CNPJ repetido vem primeiro: o aviso de cópia só aparece quando ela não tem o que avisar
    await verificarDuplicado();
    if (!$("#doc_alerta").text().trim()) avisoDocumento(`<i class="fas fa-copy mr-1"></i>Dados copiados do fornecedor cód. ${escapar(`${f.codigo} – ${f.nome_fantasia || f.razao_social}`)}. Revise e salve.`, "info");
}

// "Converter em cliente e oportunidade" dos Leads do CRM (191.07): cadastro de clientes com ?lead=N pré-preenchido pelo
// lead (só os campos vazios ou com o valor padrão do formulário); ao gravar manda `lead`, e a API liga o cliente ao lead
// e marca o lead convertido
let leadOrigem = null;
async function copiarDoLead(codigo) {
    const r = await api_requisicao("GET", `/crm_lead/${encodeURIComponent(codigo)}`);
    if (!r.ok || !r.dados) return avisarErroApi(r, "Não foi possível copiar os dados do lead");
    const l = r.dados;
    const jaConvertido = l.convertido === true || l.convertido === "S" || (l.cliente && (l.cliente.id || l.cliente.codigo));
    const nome = String(l.nome || "").trim();
    const $aviso = $('<div class="alert alert-info" role="status" id="aviso_lead"></div>').prependTo(".tela > .container-fluid");
    if (jaConvertido) {
        const cli = l.cliente && (l.cliente.id || l.cliente.codigo);
        $aviso.removeClass("alert-info").addClass("alert-warning").html(`<i class="fas fa-exclamation-triangle mr-1"></i>O <a href="${urlBase()}/crm/leads/view/${encodeURIComponent(l.codigo)}">lead nº ${escapar(l.codigo)}</a> já foi convertido${cli ? ` no <a href="${urlBase()}/general/clients/view/${encodeURIComponent(cli)}">cliente ${escapar(cli)}</a>` : ""}: este cadastro não fica ligado a ele.`);
        return null;
    }
    leadOrigem = Number(l.codigo);
    $aviso.html(`<i class="fas fa-user-plus mr-1"></i>Cadastro a partir do <a href="${urlBase()}/crm/leads/view/${encodeURIComponent(l.codigo)}" target="_blank" rel="noopener">lead nº ${escapar(l.codigo)}</a>${nome ? ` – ${escapar(nome)}` : ""}. Ao salvar, o cliente fica ligado ao lead e o lead é marcado como convertido.`);

    const tipo = /^J/i.test(String(l.tipo_pessoa || "")) ? "J" : /^F/i.test(String(l.tipo_pessoa || "")) ? "F" : "";
    if (tipo) {
        $(tipo === "F" ? "#tipo_f" : "#tipo_j").prop("checked", true);
        aplicarTipo();
    }
    // O que o formulário já trouxe como padrão (cidade e UF dos parâmetros) conta como vazio
    const padrao = { cidade: regras && regras.cidade_padrao, estado: regras && regras.estado_padrao };
    const vazio = (campo) => { const v = String($("#" + campo).val() ?? "").trim(); return v === "" || (padrao[campo] && v === String(padrao[campo]).trim()); };
    const telefones = (l.contatos || []).map((c) => String(c.telefone || "").trim()).filter((t) => somenteDigitos(t).length >= 8);
    const primeiro = telefones[0] || "";
    const cep = somenteDigitos(l.cep);
    const valores = {
        nome,
        email: String(l.email || "").trim().toLowerCase(),
        [somenteDigitos(primeiro).length === 11 ? "celular" : "telefone"]: primeiro ? mascararTelefone(primeiro) : "",
        data_nasc: /^\d{4}-\d{2}-\d{2}/.test(String(l.nascimento || "")) && String(l.nascimento).slice(0, 4) > "1900" ? String(l.nascimento).slice(0, 10) : "",
        cep: cep.length === 8 ? `${cep.slice(0, 5)}-${cep.slice(5)}` : "",
        endereco: l.endereco, bairro: l.bairro, cidade: l.cidade, estado: String(l.uf || "").trim().toUpperCase(),
        observacoes: l.observacao,
    };
    Object.entries(valores).forEach(([campo, v]) => {
        if (v !== undefined && v !== null && String(v).trim() !== "" && vazio(campo)) $("#" + campo).val(String(v).trim());
    });
    if (limparDoc(l.cpf_cnpj) && !limparDoc($("#doc").val())) $("#doc").val(mascararDoc(l.cpf_cnpj, pessoa()));
    if (valores.observacoes && String(valores.observacoes).trim()) $("#secao_observacoes").addClass("show");
    await verificarDuplicado();
    return null;
}

export function iniciarFormulario(modo) {
    $(async function () {
        const leitura = modo === "view";
        await carregarParametros();
        iniciarDadosAdicionais({ modo, opcoes });
        if (modo !== "create") {
            if (!(await carregar())) return;
            iniciarInformacoes();
            iniciarHistorico({ tabela: "cad_clie", registroId: $("#id").val() });
            iniciarCampoProjuris({ lista: "clientes", modo });
            iniciarArquivos(modo, leitura, $("#id").val());
        } else {
            // Cliente novo: valores iniciais dos parâmetros (como o desktop)
            $("#pais").val("1058");
            Object.entries(OPCOES_PADRAO).forEach(([campo, v]) => $("#" + campo).val(v));
            if (regras) {
                $(regras.pessoa_padrao === "F" ? "#tipo_f" : "#tipo_j").prop("checked", true);
                aplicarTipo();
                $("#consumidor_final").val(regras.consumidor_final_padrao ? "S" : "N");
                if (regras.cidade_padrao) $("#cidade").val(regras.cidade_padrao);
                if (regras.estado_padrao) $("#estado").val(regras.estado_padrao);
                if (regras.limite_credito_padrao) $("#limite_credito").val(Number(regras.limite_credito_padrao).toFixed(2));
            }
            const origem = new URLSearchParams(location.search).get("fornecedor");
            if (origem) await copiarDoFornecedor(origem);
            const lead = Number(new URLSearchParams(location.search).get("lead")) || 0;
            if (lead && !origem) await copiarDoLead(lead);
        }
        desenharSubregioes(leitura);
        desenharContatos(leitura);
        Object.keys(vinculos).forEach((nome) => desenharVinculos(nome, leitura));
        desenharAtividades(leitura);
        iniciarListas(modo, leitura);

        if (leitura) {
            if (cliente.tipo === "J" && !cliente.id_empresa_dest) {
                // Sem Alterar (001.03) o botão leva o aviso do template no lugar da ação
                $("#btn_empresa").removeClass("d-none");
                if (!$("#btn_empresa").attr("data-sem-permissao")) $("#btn_empresa").on("click", transformarEmEmpresa);
            }
            return;
        }

        // Documento já gravado só muda com a permissão Alterar CPF/CNPJ (001.15)
        const docGravado = cliente && limparDoc(cliente.doc) && !DOC_CORINGA.includes(String(cliente.doc).trim());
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
        $("#form-cliente").on("input", ".campo-cep", function () {
            const d = somenteDigitos($(this).val()).slice(0, 8);
            $(this).val(d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d);
        }).on("blur", ".campo-cep", function () { consultarCep(false, $(this).data("sufixo")); });
        $("#form-cliente").on("click", ".btn-cep", function () { consultarCep(true, $(this).data("sufixo")); });
        $("#form-cliente").on("click", ".btn-copiar-endereco", function () { copiarEndereco($(this).data("sufixo")); });
        $("#bloqueado").on("change", function () {
            $("#bloq_motivo").toggleClass("d-none", !this.checked);
            if (this.checked) $("#bloq_motivo").trigger("focus");
        });
        // Limite de crédito exige 001.21: sem ela o campo não muda e o clique mostra o aviso
        if (avisoPermissao("credito")) {
            $("#limite_credito").prop("readonly", true).on("mousedown keydown", (e) => {
                if (e.key === "Tab") return;
                e.preventDefault();
                permitido("credito");
            });
        }

        // Listas vinculadas
        $("#form-cliente").on("click", ".btn-incluir-vinculo", function () {
            const nome = $(this).data("lista");
            const $select = $(`#incluir_${nome}`);
            const codigo = $select.val();
            if (!codigo) { $select.trigger("focus"); return; }
            if (!vinculos[nome].some((i) => String(i.codigo) === String(codigo))) {
                const origem = (opcoes[nome] || []).find((i) => String(i.codigo) === String(codigo)) || {};
                vinculos[nome].push({ codigo: Number(codigo), descricao: origem.descricao, ativo: origem.ativo });
                if (!padroes[nome]) padroes[nome] = Number(codigo);
            }
            $select.val("");
            desenharVinculos(nome, false);
            alterado = true;
        });
        $("#form-cliente").on("click", ".btn-remover-vinculo", function () {
            const nome = $(this).data("lista");
            const codigo = String($(this).closest("tr").data("codigo"));
            vinculos[nome] = vinculos[nome].filter((i) => String(i.codigo) !== codigo);
            if (String(padroes[nome]) === codigo) padroes[nome] = vinculos[nome][0] ? vinculos[nome][0].codigo : null;
            desenharVinculos(nome, false);
            alterado = true;
        });
        $("#form-cliente").on("change", ".padrao-vinculo", function () {
            padroes[$(this).data("lista")] = Number($(this).val());
            desenharVinculos($(this).data("lista"), false);
            alterado = true;
        });
        $("#btn_add_atividade").on("click", () => BUSCAS.atividade());
        $("#lista_atividades").on("click", ".btn-remover-atividade", function (e) {
            e.preventDefault();
            const codigo = String($(this).closest(".badge").data("codigo"));
            atividades = atividades.filter((a) => String(a.codigo) !== codigo);
            desenharAtividades(false);
            alterado = true;
        });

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
            contatos.push({ codigo: "", nome: "", setor: "", telefone: "", celular: "", email: "", observacoes: "", ramal: "", fax: "", data_nasc: "", comprador: "N", receber_catalogo: "N", ativo: "S" });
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
        $("#lista_contatos").on("change", ".marca-contato", function () {
            if (!permitido("contatos")) {
                desenharContatos(false);
                return;
            }
            contatos[$(this).data("indice")][$(this).data("campo")] = this.checked ? "S" : "N";
            alterado = true;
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
