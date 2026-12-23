import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { buscarColaborador, textoColaborador } from "../../../helpers/buscas/colaborador.js";
import { buscarCliente, nomeCliente, documento } from "../../../helpers/buscas/cliente.js";
import { buscarVeiculo } from "../../../helpers/buscas/veiculo.js";
import { buscarSeguradora, textoSeguradora } from "../../../helpers/buscas/seguradora.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar } from "../../../helpers/acoes_registro.js";
import { criarLista, criarEtiquetas } from "./listas.js";
import { criarDocumentos } from "./documentos.js";
import { mostrarDicas } from "./dicas.js";
import { criarPagamentos } from "./pagamento.js";
import { iniciarSelect2, preencherMunicipios } from "../utils/municipios.js";
import { acompanharAbertos } from "../utils/abertos.js";
import { criarAcoes } from "../utils/acoes.js";

/*
 * Cadastro de MDF-e (SAX desktop: VENDAS/form_cadastro/u_cadastroMDFE.pas). Um módulo para incluir e alterar:
 * empresa → transações de MDF-e → séries (numeração), percurso com as cidades por UF, documentos, carga, veículo,
 * condutores e as seções complementares (reboque, seguros, CIOT, vale-pedágio, pagamento do frete, contratante, observações).
 * A API confere tudo de novo e devolve todos os problemas numa lista (422); a gravação não transmite (é na tela do MDF-e).
 */

const urlBase = () => window.base_url || "";
const digitos = (v) => String(v ?? "").replace(/\D/g, "");
const hoje = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const numeroBr = (v, casas = 2) => (v === "" || v === null || v === undefined ? "" : Number(v).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas, useGrouping: false }));
const lerNumero = (v) => {
    const s = String(v ?? "").trim();
    if (!s) return 0;
    const n = Number(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s);
    return Number.isFinite(n) ? n : NaN;
};
const placaFormatada = (v) => {
    const p = String(v || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    return p.length === 7 ? `${p.slice(0, 3)}-${p.slice(3)}` : String(v || "").toUpperCase();
};
const cep = (v) => {
    const d = digitos(v);
    return d.length === 8 ? `${d.slice(0, 5)}-${d.slice(5)}` : v;
};

function cpfValido(c) {
    if (!/^\d{11}$/.test(c) || /^(\d)\1+$/.test(c)) return false;
    const dv = (n) => {
        let soma = 0;
        for (let i = 0; i < n; i++) soma += Number(c[i]) * (n + 1 - i);
        const r = (soma * 10) % 11;
        return r === 10 ? 0 : r;
    };
    return dv(9) === Number(c[9]) && dv(10) === Number(c[10]);
}

let opcoes = null;
let empresa = null;
let modo = "create";
let alterado = false;
let carregando = false;
let documentos = null;
let condutores = null;
let ciots = null;
let seguros = null;
let trajeto = null;
let fracionada = null;
/** null quando o banco não tem as tabelas do pagamento: a seção não aparece e a gravação não envia o campo. */
let pagamentos = null;
/** Aviso de MDF-e em aberto para o veículo (não impede gravar). */
let abertos = null;

const marcar = () => {
    if (carregando) return;
    alterado = true;
    atualizarDicas();
    abertos.conferir();
};
/** Dicas de CIOT, NCM e pagamento conforme o que está na tela. */
const atualizarDicas = () => mostrarDicas({
    emitente: $("#emitente").val(), modal: $("#modal").val(), veiculoProprio: $("#veiculo_proprio").is(":checked"),
    documentos: documentos.itens().length, ciots: ciots.itens().length, ncm: digitos($("#carga_ncm").val()),
    pagamentos: pagamentos ? pagamentos.quantidade() : null,
});
const opcoesHtml = (lista, primeiro) => (primeiro !== undefined ? `<option value="">${escapar(primeiro)}</option>` : "")
    + lista.map((o) => `<option value="${escapar(o.valor)}">${escapar(o.texto)}</option>`).join("");

// ------------------------------------------------------------------ empresa, transação e série
const transacaoAtual = () => (empresa ? empresa.transacoes.find((t) => String(t.codigo) === String($("#transacao").val())) : null);
const serieAtual = () => {
    const t = transacaoAtual();
    return t ? t.series.find((s) => String(s.codigo) === String($("#serie").val())) : null;
};

async function carregarEmpresa(filial, { transacao = "", padroes = false } = {}) {
    empresa = null;
    $("#transacao").html('<option value="">Carregando...</option>');
    if (!filial) return;
    const r = await api_requisicao("GET", `/mdfe/cadastro/empresa/${encodeURIComponent(filial)}${transacao ? `?transacao=${encodeURIComponent(transacao)}` : ""}`);
    if (!r.ok) {
        $("#transacao").html('<option value="">—</option>');
        return avisarErroApi(r, "Não foi possível carregar a empresa");
    }
    empresa = r.dados;
    $("#transacao").html(opcoesHtml(empresa.transacoes.map((t) => ({ valor: t.codigo, texto: `${t.codigo} - ${t.nome}` })),
        empresa.transacoes.length ? "Selecione" : "Nenhuma transação de MDF-e com série modelo 58"));
    if (padroes) {
        if (empresa.rntrc && !digitos($("#rntrc").val())) $("#rntrc").val(empresa.rntrc);
        if (empresa.uf) {
            $("#carregamento_uf").val(empresa.uf);
            await preencherMunicipios("#carregamento_municipio", empresa.uf, empresa.municipio);
        }
        if (empresa.transacoes.length === 1) {
            $("#transacao").val(String(empresa.transacoes[0].codigo));
            transacaoMudou(true);
        }
    }
}

function transacaoMudou(padroes) {
    const t = transacaoAtual();
    if (modo === "create") {
        $("#serie").html(t ? opcoesHtml(t.series.map((s) => ({ valor: s.codigo, texto: s.texto })), t.series.length > 1 ? "Selecione" : undefined) : '<option value="">—</option>');
        // Vendedor padrão como o desktop (cmbTransacaoChange): transação com comissão e sem referenciar
        if (padroes && t && t.vendedor_padrao && opcoes.vendedor_padrao && !$("#vendedor").val()) {
            $("#vendedor").val(opcoes.vendedor_padrao.codigo);
            $("#vendedor_texto").val(textoColaborador(opcoes.vendedor_padrao));
        }
        serieMudou(padroes);
    }
}

function numeracao(tipo, proximo) {
    const $n = $("#numero");
    if (tipo === "3") {
        $n.prop("disabled", false).attr("placeholder", "Informe o número");
        $("#ajuda_numero").text("Série de número informado.");
        $n.closest(".form-group").find("label").addClass("obrigatorio");
    } else if (tipo === "2") {
        $n.prop("disabled", false).attr("placeholder", "");
        if (!$n.val() && proximo) $n.val(proximo);
        $("#ajuda_numero").text("Número sugerido pela série; pode ser alterado.");
        $n.closest(".form-group").find("label").removeClass("obrigatorio");
    } else {
        $n.prop("disabled", true).val(modo === "create" ? "" : $n.val()).attr("placeholder", "Automático");
        $("#ajuda_numero").text(modo === "create" && proximo ? `Próximo da série: ${proximo}.` : "");
        $n.closest(".form-group").find("label").removeClass("obrigatorio");
    }
}

function serieMudou(padroes) {
    const s = serieAtual();
    numeracao(s ? s.numeracao : "0", s ? s.proximo : 0);
    // Dados adicionais da série (cmbSERIEChange do desktop), só no MDF-e novo e sem apagar o que já foi digitado
    if (padroes && s) s.dados_adicionais.forEach((d, i) => { if (d && !$(`#dados_${i + 1}`).val()) $(`#dados_${i + 1}`).val(d); });
}

// ------------------------------------------------------------------ veículo, reboque e proprietários
function proprietarioVisivel(prefixo) {
    $(`#grupo_${prefixo}_prop`).toggleClass("d-none", $(`#${prefixo}_proprio`).is(":checked"));
}

function preencherProprietario(prefixo, p) {
    $(`#${prefixo}_prop_nome`).val(p.nome || "");
    $(`#${prefixo}_prop_documento`).val(documento(p.cpf_cnpj || ""));
    $(`#${prefixo}_prop_ie`).val(p.ie || "");
    $(`#${prefixo}_prop_rntrc`).val(p.rntrc || "");
    $(`#${prefixo}_prop_uf`).val(p.uf || "");
    $(`#${prefixo}_prop_tipo`).val(String(p.tipo ?? "1"));
}

function preencherVeiculo(v) {
    $("#veiculo_placa").val(v.placa || "");
    $("#veiculo_uf").val(v.uf || "");
    $("#veiculo_renavam").val(v.renavam || "");
    $("#veiculo_tara").val(v.tara ? Math.round(v.tara) : "");
    $("#veiculo_peso").val(v.peso ? Math.round(v.peso) : "");
    $("#veiculo_carroceria").val(v.carroceria || "00");
    $("#veiculo_rodado").val(v.rodado || "");
    if (v.eixos) $("#veiculo_eixos").val(v.eixos);
    if (v.lacre !== undefined) $("#veiculo_lacre").val(v.lacre);
    $("#veiculo_proprio").prop("checked", v.proprio !== false);
    preencherProprietario("veiculo", v.proprietario || {});
    proprietarioVisivel("veiculo");
}

function reboqueVisivel() {
    const tem = $("#tem_reboque").is(":checked");
    $("#grupo_reboque").toggleClass("d-none", !tem);
    $("#btn_reboque").prop("disabled", !tem);
}

function preencherReboque(r) {
    $("#tem_reboque").prop("checked", !!r);
    if (r) {
        $("#reboque_placa").val(r.placa || "");
        $("#reboque_uf").val(r.uf || "");
        $("#reboque_renavam").val(r.renavam || "");
        $("#reboque_tara").val(r.tara ? Math.round(r.tara) : "");
        $("#reboque_capacidade").val(r.capacidade ? Math.round(r.capacidade) : "");
        $("#reboque_carroceria").val(r.carroceria || "00");
        $("#reboque_proprio").prop("checked", r.proprio !== false);
        preencherProprietario("reboque", r.proprietario || {});
        proprietarioVisivel("reboque");
    }
    reboqueVisivel();
}

async function escolherVeiculo(reboque) {
    buscarVeiculo({
        titulo: reboque ? "Reboque do cadastro de veículos" : "Veículo do cadastro de veículos",
        aoSelecionar: async (v) => {
            const r = await api_requisicao("GET", `/mdfe/cadastro/veiculo/${encodeURIComponent(v.codigo)}?filial=${encodeURIComponent($("#empresa").val() || "")}`);
            if (!r.ok) return avisarErroApi(r, "Não foi possível ler o veículo");
            if (reboque) {
                if (placaFormatada(r.dados.reboque.placa) === placaFormatada($("#veiculo_placa").val())) {
                    toastr["warning"]("O reboque não pode ser o mesmo veículo da tração.");
                    return;
                }
                preencherReboque(r.dados.reboque);
            } else {
                preencherVeiculo(r.dados.tracao);
            }
            marcar();
        },
    });
}

const proprietarioDe = (prefixo) => ({
    nome: $(`#${prefixo}_prop_nome`).val().trim(), cpf_cnpj: $(`#${prefixo}_prop_documento`).val(), ie: $(`#${prefixo}_prop_ie`).val().trim(),
    rntrc: $(`#${prefixo}_prop_rntrc`).val(), uf: $(`#${prefixo}_prop_uf`).val(), tipo: $(`#${prefixo}_prop_tipo`).val(),
});

// ------------------------------------------------------------------ listas
function criarListas() {
    documentos = criarDocumentos({
        filial: () => $("#empresa").val(),
        emitente: () => $("#emitente").val(),
        aoMudar: marcar,
        aoRecalcular: ({ valor, peso, produtos }) => {
            if (carregando) return;
            // Como o desktop (VerPesoBruto): os totais seguem os documentos próprios
            if (valor > 0) $("#carga_valor").val(numeroBr(valor));
            if (peso > 0) $("#carga_peso").val(numeroBr(peso));
            if (produtos.length && !$("#carga_produto").val().trim()) $("#carga_produto").val(produtos.join(", ").slice(0, 50));
        },
    });
    condutores = criarLista({
        container: "#lista_condutores", vazio: "Nenhum condutor. Informe ao menos um.", aoMudar: marcar, chave: (c) => digitos(c.cpf),
        colunas: [{ titulo: "Nome do condutor", valor: (c) => escapar(c.nome) }, { titulo: "CPF", valor: (c) => escapar(c.cpf) }],
    });
    ciots = criarLista({
        container: "#lista_ciots", vazio: "Nenhum CIOT.", aoMudar: marcar, chave: (c) => c.numero,
        colunas: [{ titulo: "Número", valor: (c) => escapar(c.numero) }, { titulo: "Responsável", valor: (c) => escapar(c.responsavel) }, { titulo: "CPF/CNPJ", valor: (c) => escapar(c.cpf_cnpj) }],
    });
    seguros = criarLista({
        container: "#lista_seguros", vazio: "Nenhum seguro.", aoMudar: marcar, chave: (s) => `${s.seguradora}|${s.apolice}|${s.averbacao}`.toUpperCase(),
        colunas: [
            { titulo: "Seguradora", valor: (s) => `${escapar(s.nome || s.seguradora)}${s.cnpj ? `<div class="small text-muted">CNPJ ${escapar(s.cnpj)}</div>` : ""}` },
            { titulo: "Apólice", valor: (s) => escapar(s.apolice) }, { titulo: "Averbação", valor: (s) => escapar(s.averbacao) },
        ],
    });
    trajeto = criarEtiquetas({ container: "#lista_trajeto", texto: (uf) => uf, vazio: "Nenhuma UF no meio do caminho.", aoMudar: marcar, chave: (uf) => uf });
    fracionada = criarEtiquetas({ container: "#lista_fracionada", texto: (m) => m.nome, vazio: "Só a cidade de descarregamento.", aoMudar: marcar, chave: (m) => String(m.ibge) });
    if (opcoes.pagamento && opcoes.pagamento.disponivel) {
        pagamentos = criarPagamentos({ opcoes: opcoes.pagamento, empresa: empresaPagadora, sugerirEmpresa: () => !$("#veiculo_proprio").is(":checked"), aoMudar: marcar });
        $("#cartao_pagamento").removeClass("d-none");
    }
}

/** Nome e CNPJ da empresa do MDF-e (o texto da lista é "001 - Nome"). */
function empresaPagadora() {
    const e = opcoes.empresas.find((x) => String(x.filial) === String($("#empresa").val()));
    return e ? { nome: e.nome || String(e.texto || "").replace(/^\d+\s*-\s*/, ""), documento: e.cnpj } : null;
}

function adicionarCondutor(c) {
    const cpf = digitos(c.cpf);
    if (!c.nome) return toastr["warning"]("Informe o nome do condutor.");
    if (!cpfValido(cpf)) return toastr["warning"]("CPF do condutor inválido.");
    if (!condutores.adicionar({ codigo: c.codigo || 0, nome: c.nome, cpf: documento(cpf) })) return toastr["info"]("Este condutor já está na lista.");
    $("#condutor_nome, #condutor_cpf").val("");
    return true;
}

// ------------------------------------------------------------------ MDF-e em aberto
function criarAvisoAbertos() {
    const acoes = criarAcoes({ atualizar: () => abertos.conferir(true) });
    abertos = acompanharAbertos({
        $alvo: $("#aviso_abertos"), encerrar: acoes.encerrar,
        parametros: () => {
            const filial = $("#empresa").val();
            const placa = placaFormatada($("#veiculo_placa").val());
            if (!filial || !/^[A-Z]{3}-\d[A-Z0-9]\d{2}$/.test(placa)) return null;
            return {
                filial, placa, tipo_emitente: $("#emitente").val() || "", uf_carregamento: $("#carregamento_uf").val() || "", uf_descarregamento: $("#descarregamento_uf").val() || "",
                ...(modo === "edit" ? { ignorar: $("#id").val() } : {}),
            };
        },
    });
}

// ------------------------------------------------------------------ carregar e coletar
function preencherSelectsFixos() {
    const ufs = opcoes.ufs.map((u) => ({ valor: u, texto: u }));
    $("select[data-ufs]").html(opcoesHtml(ufs, "UF"));
    $("#emitente").html(opcoesHtml(opcoes.emitentes, "Selecione"));
    $("#transportador").html(opcoesHtml(opcoes.transportadores, "Selecione"));
    $("#modal").html(opcoesHtml(opcoes.modais, "Selecione"));
    $("#unidade_carga").html(opcoesHtml(opcoes.unidades_carga, "Selecione"));
    $("#veiculo_carroceria, #reboque_carroceria").html(opcoesHtml(opcoes.carrocerias));
    $("#veiculo_rodado").html(opcoesHtml(opcoes.rodados, "Selecione"));
    $("#veiculo_eixos").html(opcoesHtml(opcoes.eixos));
    $("#veiculo_prop_tipo, #reboque_prop_tipo").html(opcoesHtml(opcoes.proprietarios));
    $("#carga_unidade").html(opcoesHtml(opcoes.unidades_peso));
    $("#carga_tipo").html(opcoesHtml(opcoes.tipos_carga));
    $("#seguro_responsavel").html(opcoesHtml(opcoes.responsaveis_seguro));
    $("#empresa").html(opcoesHtml(opcoes.empresas.map((e) => ({ valor: e.filial, texto: e.texto })), opcoes.empresas.length > 1 ? "Selecione" : undefined));
    if (!opcoes.recursos.carga_fracionada) $("#carga_fracionada").closest(".col-12").addClass("d-none");
    if (!opcoes.recursos.eixos) $("#veiculo_eixos").closest(".col-12").addClass("d-none");
}

function padroesNovo() {
    $("#data_emissao").val(hoje());
    $("#emitente").val("2");
    $("#transportador").val("2");
    $("#modal").val("1");
    $("#veiculo_carroceria, #reboque_carroceria").val("00");
    $("#veiculo_eixos").val("02");
    $("#carga_unidade").val("01");
    $("#carga_tipo").val("05");
    $("#seguro_responsavel").val("1");
    $("#veiculo_prop_tipo, #reboque_prop_tipo").val("1");
}

async function preencher(m) {
    $("#titulo_numero").text(m.numero);
    $("#empresa").val(String(m.filial)).prop("disabled", true);
    await carregarEmpresa(m.filial, { transacao: m.transacao });
    $("#transacao").val(String(m.transacao));
    $("#serie").html(`<option value="${m.serie}">${escapar(m.serie_texto)}</option>`).prop("disabled", true);
    $("#numero").val(m.numero);
    numeracao(m.numeracao, 0);
    $("#data_emissao").val(m.data_emissao);
    $("#vendedor").val(m.vendedor || "");
    $("#vendedor_texto").val(m.vendedor ? `${m.vendedor} - ${m.vendedor_nome}` : "");
    ["emitente", "transportador", "modal", "unidade_carga", "rntrc", "codigo_porto"].forEach((c) => $(`#${c}`).val(m[c] || ""));
    for (const lado of ["carregamento", "descarregamento"]) {
        $(`#${lado}_uf`).val(m[lado].uf);
        await preencherMunicipios(`#${lado}_municipio`, m[lado].uf, m[lado].municipio);
        $(`#${lado}_cep`).val(m[lado].cep);
    }
    $("#carga_fracionada").prop("checked", m.carga_fracionada);
    await fracionadaMudou();
    fracionada.definir(m.municipios_descarga.filter((x) => x.ibge !== m.descarregamento.municipio));
    trajeto.definir(m.trajeto);
    documentos.definir(m.documentos);
    $("#carga_valor").val(numeroBr(m.carga.valor));
    $("#carga_peso").val(numeroBr(m.carga.peso));
    $("#carga_unidade").val(m.carga.unidade);
    $("#carga_tipo").val(m.carga.tipo);
    $("#carga_produto").val(m.carga.produto);
    $("#carga_ncm").val(m.carga.ncm);
    preencherVeiculo(m.veiculo);
    preencherReboque(m.reboque);
    condutores.definir(m.condutores);
    ciots.definir(m.ciots);
    seguros.definir(m.seguros);
    $("#seguro_responsavel").val(m.seguro_responsavel);
    $("#pedagio_fornecedor").val(documento(m.pedagio.fornecedor));
    $("#pedagio_responsavel").val(m.pedagio.responsavel);
    $("#pedagio_comprovante").val(m.pedagio.comprovante);
    $("#pedagio_valor").val(m.pedagio.valor ? numeroBr(m.pedagio.valor) : "");
    $("#contratante_nome").val(m.contratante.nome);
    $("#contratante_documento").val(m.contratante.documento);
    $("#observacoes").val(m.observacoes);
    m.dados_adicionais.forEach((d, i) => $(`#dados_${i + 1}`).val(d));
    if (pagamentos && Array.isArray(m.pagamentos)) pagamentos.definir(m.pagamentos);
    else if (pagamentos) {
        // Sem a lista gravada, enviar o campo apagaria o que existe
        pagamentos = null;
        $("#cartao_pagamento").addClass("d-none");
    }
    documentos.emitenteMudou();
    // Abre as seções que têm algo preenchido
    if (m.reboque) $("#secao_reboque").collapse("show");
    if (m.seguros.length) $("#secao_seguros").collapse("show");
    if (m.ciots.length) $("#secao_ciot").collapse("show");
    if (m.pedagio.fornecedor) $("#secao_pedagio").collapse("show");
    if (pagamentos && pagamentos.quantidade()) $("#secao_pagamento").collapse("show");
    if (m.contratante.nome) $("#secao_contratante").collapse("show");
}

function coletar() {
    const lado = (l) => ({ uf: $(`#${l}_uf`).val(), municipio: $(`#${l}_municipio`).val(), cep: $(`#${l}_cep`).val() });
    const temReboque = $("#tem_reboque").is(":checked");
    return {
        filial: $("#empresa").val(), transacao: $("#transacao").val(), serie: $("#serie").val(), numero: $("#numero").prop("disabled") ? "" : $("#numero").val(),
        data_emissao: $("#data_emissao").val(), vendedor: $("#vendedor").val(),
        emitente: $("#emitente").val(), transportador: $("#transportador").val(), modal: $("#modal").val(), unidade_carga: $("#unidade_carga").val(),
        rntrc: $("#rntrc").val(), codigo_porto: $("#codigo_porto").val(),
        carregamento: lado("carregamento"), descarregamento: lado("descarregamento"),
        carga_fracionada: $("#carga_fracionada").is(":checked"), municipios_descarga: fracionada.itens().map((m) => m.ibge),
        trajeto: trajeto.itens(),
        veiculo: {
            placa: $("#veiculo_placa").val(), uf: $("#veiculo_uf").val(), renavam: $("#veiculo_renavam").val(), tara: lerNumero($("#veiculo_tara").val()),
            peso: lerNumero($("#veiculo_peso").val()), carroceria: $("#veiculo_carroceria").val(), rodado: $("#veiculo_rodado").val(),
            eixos: $("#veiculo_eixos").val() || "NENHUM", lacre: $("#veiculo_lacre").val(), proprio: $("#veiculo_proprio").is(":checked"),
            proprietario: proprietarioDe("veiculo"),
        },
        reboque: temReboque ? {
            placa: $("#reboque_placa").val(), uf: $("#reboque_uf").val(), renavam: $("#reboque_renavam").val(), tara: lerNumero($("#reboque_tara").val()),
            capacidade: lerNumero($("#reboque_capacidade").val()), carroceria: $("#reboque_carroceria").val(), proprio: $("#reboque_proprio").is(":checked"),
            proprietario: proprietarioDe("reboque"),
        } : null,
        pedagio: { fornecedor: $("#pedagio_fornecedor").val(), responsavel: $("#pedagio_responsavel").val(), comprovante: $("#pedagio_comprovante").val(), valor: lerNumero($("#pedagio_valor").val()) },
        seguro_responsavel: $("#seguro_responsavel").val(),
        seguros: seguros.itens().map(({ seguradora, apolice, averbacao }) => ({ seguradora, apolice, averbacao })),
        condutores: condutores.itens(), ciots: ciots.itens(), documentos: documentos.itens(),
        carga: { valor: lerNumero($("#carga_valor").val()), peso: lerNumero($("#carga_peso").val()), unidade: $("#carga_unidade").val(), tipo: $("#carga_tipo").val(), produto: $("#carga_produto").val(), ncm: $("#carga_ncm").val() },
        contratante: { nome: $("#contratante_nome").val(), documento: $("#contratante_documento").val() },
        observacoes: $("#observacoes").val(), dados_adicionais: [1, 2, 3, 4, 5].map((i) => $(`#dados_${i}`).val()),
        ...(pagamentos ? { pagamentos: pagamentos.itens() } : {}),
    };
}

// ------------------------------------------------------------------ validar e salvar
function validar() {
    const pendencias = [];
    $(".is-invalid").removeClass("is-invalid");
    const exigir = (seletor, texto, ok = (v) => String(v ?? "").trim() !== "") => {
        if (!ok($(seletor).val())) {
            $(seletor).addClass("is-invalid");
            pendencias.push(texto);
        }
    };
    exigir("#empresa", "Empresa");
    exigir("#transacao", "Transação");
    exigir("#serie", "Série");
    if (!$("#numero").prop("disabled") && $("#numero").closest(".form-group").find("label").hasClass("obrigatorio")) exigir("#numero", "Número do MDF-e");
    exigir("#data_emissao", "Data de emissão");
    exigir("#emitente", "Tipo de emitente");
    exigir("#transportador", "Tipo de transportador");
    exigir("#modal", "Tipo de transporte");
    exigir("#unidade_carga", "Unidade de carga");
    exigir("#rntrc", "RNTRC com 8 dígitos", (v) => digitos(v).length === 8);
    exigir("#carregamento_uf", "UF de carregamento");
    exigir("#carregamento_municipio", "Cidade de carregamento");
    exigir("#descarregamento_uf", "UF de descarregamento");
    exigir("#descarregamento_municipio", "Cidade de descarregamento");
    if (!documentos.itens().length) pendencias.push("Ao menos um documento referenciado (NF-e ou CT-e)");
    exigir("#carga_valor", "Valor total da carga", (v) => lerNumero(v) > 0);
    exigir("#carga_peso", "Peso bruto total da carga", (v) => lerNumero(v) > 0);
    exigir("#carga_produto", "Produto predominante");
    exigir("#veiculo_placa", "Placa do veículo", (v) => /^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(String(v || "").toUpperCase().replace(/[^A-Z0-9]/g, "")));
    exigir("#veiculo_uf", "UF da placa do veículo");
    exigir("#veiculo_renavam", "RENAVAM do veículo (9 a 11 dígitos)", (v) => digitos(v).length >= 9 && digitos(v).length <= 11);
    exigir("#veiculo_tara", "Tara do veículo", (v) => lerNumero(v) > 0);
    exigir("#veiculo_rodado", "Tipo de rodado");
    const proprietario = (prefixo, rotulo, secao) => {
        const antes = pendencias.length;
        exigir(`#${prefixo}_prop_nome`, `Proprietário ${rotulo}`);
        exigir(`#${prefixo}_prop_documento`, `CPF/CNPJ do proprietário ${rotulo}`, (v) => [11, 14].includes(digitos(v).length));
        exigir(`#${prefixo}_prop_ie`, `Inscrição estadual do proprietário ${rotulo} (ou ISENTO)`);
        exigir(`#${prefixo}_prop_uf`, `UF do proprietário ${rotulo}`);
        if (pendencias.length > antes && secao) $(secao).collapse("show");
    };
    if (!$("#veiculo_proprio").is(":checked")) proprietario("veiculo", "do veículo");
    if ($("#tem_reboque").is(":checked")) {
        const antes = pendencias.length;
        exigir("#reboque_placa", "Placa do reboque", (v) => /^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(String(v || "").toUpperCase().replace(/[^A-Z0-9]/g, "")));
        exigir("#reboque_uf", "UF do reboque");
        exigir("#reboque_renavam", "RENAVAM do reboque");
        exigir("#reboque_tara", "Tara do reboque", (v) => lerNumero(v) > 0);
        exigir("#reboque_capacidade", "Capacidade do reboque", (v) => lerNumero(v) > 0);
        if (!$("#reboque_proprio").is(":checked")) {
            proprietario("reboque", "do reboque", "#secao_reboque");
            exigir("#reboque_prop_rntrc", "RNTRC do proprietário do reboque (8 dígitos)", (v) => digitos(v).length === 8);
        }
        if (pendencias.length > antes) $("#secao_reboque").collapse("show");
    }
    const doPagamento = pagamentos ? pagamentos.validar() : [];
    if (doPagamento.length) {
        pendencias.push(...doPagamento);
        $("#secao_pagamento").collapse("show");
    }
    if (!condutores.itens().length) {
        pendencias.push("Ao menos um condutor");
        $("#condutor_nome").addClass("is-invalid");
    }
    if (pendencias.length) {
        Swal.fire({ icon: "warning", title: "Confira os campos", html: `<ul class="text-left mb-0">${pendencias.map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>` }).then(() => {
            const primeiro = $(".is-invalid").first();
            if (primeiro.length) {
                primeiro[0].scrollIntoView({ behavior: "smooth", block: "center" });
                primeiro.trigger("focus");
            }
        });
    }
    return pendencias.length === 0;
}

async function salvar() {
    if (!validar()) return;
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const editar = modo === "edit";
    const r = await api_requisicao(editar ? "PUT" : "POST", editar ? `/mdfe/${encodeURIComponent($("#id").val())}` : "/mdfe", coletar());
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (!r.ok) return avisarErroApi(r, "Não foi possível gravar o MDF-e");
    alterado = false;
    const lista = Array.isArray(r.dados.avisos) ? r.dados.avisos : [];
    const avisos = lista.length ? `<ul class="text-left small mt-2 mb-0">${lista.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul>` : "";
    await Swal.fire({ icon: "success", title: editar ? "MDF-e alterado" : `MDF-e nº ${r.dados.numero} gravado`, html: `Para autorizar na SEFAZ, use "Transmitir" na tela do MDF-e.${avisos}`, confirmButtonText: "Ver o MDF-e" });
    location.href = `${urlBase()}/sales/mdfe/view/${encodeURIComponent(r.dados.codigo)}`;
}

// ------------------------------------------------------------------ eventos
async function fracionadaMudou() {
    const ligada = $("#carga_fracionada").is(":checked");
    $("#grupo_fracionada").toggleClass("d-none", !ligada);
    if (ligada) await preencherMunicipios("#fracionada_municipio", $("#descarregamento_uf").val());
    else fracionada.definir([]);
}

function ligarEventos() {
    $("#empresa").on("change", async () => {
        await carregarEmpresa($("#empresa").val(), { padroes: true });
        transacaoMudou(true);
        if (pagamentos) pagamentos.empresaMudou();
        abertos.conferir();
    });
    $("#transacao").on("change", () => transacaoMudou(true));
    $("#serie").on("change", () => serieMudou(true));
    $("#emitente").on("change", () => documentos.emitenteMudou());
    $("#carregamento_uf").on("change", () => preencherMunicipios("#carregamento_municipio", $("#carregamento_uf").val()));
    $("#descarregamento_uf").on("change", async () => {
        await preencherMunicipios("#descarregamento_municipio", $("#descarregamento_uf").val());
        // Carga fracionada: as cidades da lista eram da UF anterior (como o desktop)
        fracionada.definir([]);
        if ($("#carga_fracionada").is(":checked")) await preencherMunicipios("#fracionada_municipio", $("#descarregamento_uf").val());
    });
    $("#carga_fracionada").on("change", fracionadaMudou);
    $("#btn_fracionada_adicionar").on("click", () => {
        const ibge = $("#fracionada_municipio").val();
        if (!ibge) return toastr["warning"]("Escolha a cidade.");
        if (ibge === $("#descarregamento_municipio").val()) return toastr["info"]("A cidade de descarregamento já entra na lista.");
        if (!fracionada.adicionar({ ibge: Number(ibge), nome: $("#fracionada_municipio option:selected").text() })) toastr["info"]("Esta cidade já está na lista.");
    });
    $("#btn_trajeto_adicionar").on("click", () => {
        const uf = $("#trajeto_uf").val();
        if (!uf) return toastr["warning"]("Escolha a UF.");
        if (!trajeto.adicionar(uf)) toastr["info"](`A UF ${uf} já está no percurso.`);
    });

    $("#btn_vendedor").on("click", () => buscarColaborador({
        titulo: "Vendedor/comprador", params: { ativo: "S" },
        aoSelecionar: (c) => { $("#vendedor").val(c.codigo); $("#vendedor_texto").val(textoColaborador(c)); marcar(); },
        aoLimpar: () => { $("#vendedor, #vendedor_texto").val(""); marcar(); }, temValor: () => !!$("#vendedor").val(),
    }));
    $("#btn_vendedor_limpar").on("click", () => { $("#vendedor, #vendedor_texto").val(""); marcar(); });

    $("#btn_veiculo").on("click", () => escolherVeiculo(false));
    $("#btn_reboque").on("click", () => escolherVeiculo(true));
    $("#veiculo_proprio").on("change", () => proprietarioVisivel("veiculo"));
    $("#reboque_proprio").on("change", () => proprietarioVisivel("reboque"));
    $("#tem_reboque").on("change", reboqueVisivel);
    $("#veiculo_placa, #reboque_placa").on("blur", function () { $(this).val(placaFormatada($(this).val())); });
    $("#carregamento_cep, #descarregamento_cep").on("blur", function () { $(this).val(cep($(this).val())); });
    $("#veiculo_prop_documento, #reboque_prop_documento, #ciot_documento, #pedagio_fornecedor, #pedagio_responsavel, #contratante_documento, #condutor_cpf")
        .on("blur", function () { $(this).val(documento($(this).val())); });

    $("#btn_condutor_buscar").on("click", () => buscarColaborador({
        titulo: "Condutor", params: { ativo: "S" },
        aoSelecionar: async (c) => {
            const r = await api_requisicao("GET", `/mdfe/cadastro/condutor/${encodeURIComponent(c.codigo)}`);
            if (!r.ok) return avisarErroApi(r, "Não foi possível ler o colaborador");
            if (cpfValido(digitos(r.dados.cpf))) adicionarCondutor(r.dados);
            else {
                $("#condutor_nome").val(r.dados.nome);
                $("#condutor_cpf").val("").trigger("focus");
                toastr["info"]("O colaborador não tem CPF válido no cadastro: informe o CPF e clique em Adicionar.");
            }
        },
    }));
    $("#btn_condutor_adicionar").on("click", () => adicionarCondutor({ nome: $("#condutor_nome").val().trim(), cpf: $("#condutor_cpf").val() }));

    $("#btn_ciot_adicionar").on("click", () => {
        const numero = digitos($("#ciot_numero").val());
        const responsavel = $("#ciot_responsavel").val().trim();
        const doc = digitos($("#ciot_documento").val());
        if (numero.length !== 12) return toastr["warning"]("O CIOT deve ter 12 dígitos.");
        if (!responsavel) return toastr["warning"]("Informe o responsável do CIOT.");
        if (![11, 14].includes(doc.length)) return toastr["warning"]("Informe o CPF/CNPJ do responsável.");
        if (!ciots.adicionar({ numero, responsavel, cpf_cnpj: documento(doc) })) return toastr["info"]("Este CIOT já está na lista.");
        $("#ciot_numero, #ciot_responsavel, #ciot_documento").val("");
    });

    $("#btn_seguradora").on("click", () => buscarSeguradora({
        aoSelecionar: (s) => {
            $("#seguro_seguradora").val(s.codigo).data("seguradora", s);
            $("#seguro_texto").val(textoSeguradora(s));
            if (!$("#seguro_apolice").val()) $("#seguro_apolice").val(s.numero_apolice || "");
            if (!$("#seguro_averbacao").val()) $("#seguro_averbacao").val(s.numero_averbacao || "");
        },
    }));
    $("#btn_seguro_adicionar").on("click", () => {
        const s = $("#seguro_seguradora").data("seguradora");
        if (!$("#seguro_seguradora").val() || !s) return toastr["warning"]("Escolha a seguradora pela lupa.");
        if (!seguros.adicionar({ seguradora: s.codigo, nome: s.nome, cnpj: s.cnpj, apolice: $("#seguro_apolice").val().trim(), averbacao: $("#seguro_averbacao").val().trim() })) {
            return toastr["info"]("Este seguro já está na lista.");
        }
        $("#seguro_seguradora, #seguro_texto, #seguro_apolice, #seguro_averbacao").val("");
    });

    $("#btn_contratante").on("click", () => buscarCliente({
        titulo: "Contratante (cliente)",
        aoSelecionar: (c) => { $("#contratante_nome").val(nomeCliente(c)); $("#contratante_documento").val(documento(c.doc || c.cpf)); marcar(); },
    }));

    $("#btn_salvar").on("click", salvar);
    $("#form-mdfe").on("input change", "input, select, textarea", function () {
        $(this).removeClass("is-invalid");
        marcar();
    });
    window.addEventListener("beforeunload", (e) => {
        if (!alterado) return;
        e.preventDefault();
        e.returnValue = "";
    });
}

export function iniciarFormulario(modoTela) {
    modo = modoTela;
    $(async function () {
        carregando = true;
        const r = await api_requisicao("GET", "/mdfe/cadastro/opcoes");
        if (!r.ok) {
            await avisarErroApi(r, "Cadastro de MDF-e");
            location.href = `${urlBase()}/sales/mdfe`;
            return;
        }
        opcoes = r.dados;
        preencherSelectsFixos();
        criarListas();
        criarAvisoAbertos();
        iniciarSelect2("#carregamento_municipio, #descarregamento_municipio, #fracionada_municipio");
        ligarEventos();

        if (modo === "edit") {
            iniciarHistorico({ tabela: "cad_mdfe", registroId: $("#id").val() });
            const m = await api_requisicao("GET", `/mdfe/${encodeURIComponent($("#id").val())}/edicao`);
            if (!m.ok) {
                await avisarErroApi(m, "MDF-e não encontrado");
                location.href = `${urlBase()}/sales/mdfe`;
                return;
            }
            if (!m.dados.editavel) {
                await Swal.fire({ icon: "info", title: "Este MDF-e não pode ser alterado", text: m.dados.motivo_bloqueio });
                location.href = `${urlBase()}/sales/mdfe/view/${encodeURIComponent($("#id").val())}`;
                return;
            }
            await preencher(m.dados);
        } else {
            padroesNovo();
            if (opcoes.empresas.length === 1) {
                $("#empresa").val(String(opcoes.empresas[0].filial));
                await carregarEmpresa(opcoes.empresas[0].filial, { padroes: true });
                transacaoMudou(true);
            }
            documentos.emitenteMudou();
            preencherReboque(null);
            proprietarioVisivel("veiculo");
        }
        carregando = false;
        alterado = false;
        atualizarDicas();
        abertos.conferir();
    });
}
