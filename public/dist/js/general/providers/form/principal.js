import { api_get } from "../../../helpers/api/get.js";
import { seloAvaliacao } from "../../../helpers/selo_avaliacao.js";
import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_post } from "../../../helpers/api/post.js";
import { api_put } from "../../../helpers/api/put.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { CarregaOutrosDados, SalvarOutrosDados, PrazoEntregaEstadoAdd } from "./outros_dados.js";
import { CarregaBancos, SalvarBancos } from "./banco.js";
import { carregarDadosPagamento, ligarDadosPagamento, pendenciasDadosPagamento, gravarDadosPagamento } from "./dados_pagamento.js";
import { CarregaIntegracao, SalvarIntegracao, TransportadoraMercosAdd, MarketplaceAdd } from "./integracoes.js";
import { iniciarContatos, carregarContatos, pendenciasContatos, contatosParaGravar } from "./contatos.js";
import { iniciarAnyMarketFornecedor, gravarAnyMarketFornecedor } from "./anymarket.js";
import {
    ModalAtividades, ModalClientes, ModalTransportadoras, ModalRedeGrupos, ModalDeparts, ModalCentrosCusto, ModalProjetos,
    ModalProjetoAtividades, ModalFormaPgtoCA, ModalTipoPgtoCA, ModalBancos, ModalMarketplace, ModalFilial, ModalTipoPgtoInt,
    ModalPlanoFinanceiroInt, ModalCentrosCustoInt, ModalProjetoInt, ModalAtividadeInt,
} from "./buscas.js";

const MASCARA = {
    J: "XX.XXX.XXX/XXXX-99", // X: letra ou número (CNPJ alfanumérico)
    F: "999.999.999-99",
    telefone: ["(99) 9999-9999", "(99) 99999-9999"],
    cep: "99999-999",
};

const OBRIGATORIOS = [
    ["fis_jur", "Pessoa"],
    ["cnpj", () => (pessoa() === "F" ? "CPF" : "CNPJ")],
    ["ativ_empr", "Atividade da empresa"],
    ["razao_social", () => (pessoa() === "F" ? "Nome completo" : "Razão social")],
    ["nome_fantasia", "Nome fantasia"],
    ["inscricao", "Inscrição estadual"],
    ["regime_tribut", "Regime tributário"],
    ["telefone", "Telefone"],
    ["email", "E-mail"],
    ["cep", "CEP"],
    ["logradouro", "Logradouro"],
    ["bairro", "Bairro"],
    ["cidade", "Cidade"],
    ["estado", "UF"],
    ["cod_cidade_ibge", "Cód. IBGE"],
];

// Campos de busca (texto + botão) e a função que abre cada listagem
const BUSCAS = {
    cnae: ModalAtividades,
    cliente_copia: ModalClientes,
    transportadora: ModalTransportadoras,
    rede_grupo: ModalRedeGrupos,
    depart: ModalDeparts,
    centro_custo: ModalCentrosCusto,
    projeto: ModalProjetos,
    atividade: ModalProjetoAtividades,
    forma_pgto_compra_automatica: ModalFormaPgtoCA,
    tipo_pgto_compra_automatica: ModalTipoPgtoCA,
    banco: ModalBancos,
    tipo_pagamento_split: ModalTipoPgtoInt,
    plano_financeiro_split: ModalPlanoFinanceiroInt,
    centro_custo_split: ModalCentrosCustoInt,
    projeto_split: ModalProjetoInt,
    atividade_split: ModalAtividadeInt,
    marketplace_id: ModalMarketplace,
    transportadora_mercos_filial: ModalFilial,
};

const somenteDigitos = (v) => String(v ?? "").replace(/\D/g, "");
// CPF/CNPJ sem pontuação; o CNPJ alfanumérico (Receita, a partir de 07/2026) tem letras nas 12 primeiras posições
const limparDoc = (v) => String(v ?? "").toUpperCase().replace(/[^0-9A-Z]/g, "");
const pessoa = () => $("#fis_jur").val() || "J";
const urlBase = () => window.base_url || "";

let alterado = false;

function cnpjValido(cnpj) {
    const d = limparDoc(cnpj);
    // Alfanumérico: cada posição vale (código ASCII - 48), então 0-9 seguem iguais e A=17 ... Z=42; os 2 DV são numéricos
    if (!/^[0-9A-Z]{12}\d{2}$/.test(d) || /^(\d)\1+$/.test(d)) return false;
    const calc = (base) => {
        const pesos = base.length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
        const soma = base.split("").reduce((s, n, i) => s + (n.charCodeAt(0) - 48) * pesos[i], 0);
        const resto = soma % 11;
        return resto < 2 ? 0 : 11 - resto;
    };
    const d1 = calc(d.slice(0, 12));
    const d2 = calc(d.slice(0, 12) + d1);
    return d.endsWith(`${d1}${d2}`);
}

function cpfValido(cpf) {
    const d = somenteDigitos(cpf);
    if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false;
    const calc = (base) => {
        const soma = base.split("").reduce((s, n, i) => s + n * (base.length + 1 - i), 0);
        const resto = (soma * 10) % 11;
        return resto === 10 ? 0 : resto;
    };
    const d1 = calc(d.slice(0, 9));
    const d2 = calc(d.slice(0, 9) + d1);
    return d.endsWith(`${d1}${d2}`);
}

function documentoValido() {
    return pessoa() === "F" ? cpfValido($("#cnpj").val()) : cnpjValido($("#cnpj").val());
}

function aplicarMascaras() {
    const $doc = $("#cnpj");
    const digitos = pessoa() === "F" ? somenteDigitos($doc.val()) : limparDoc($doc.val());
    $doc.inputmask("remove").inputmask({
        mask: MASCARA[pessoa()], clearIncomplete: false,
        definitions: { X: { validator: "[0-9A-Za-z]", casing: "upper" } },
    });
    $doc.val(digitos);
    $("#telefone, #celular").inputmask({ mask: MASCARA.telefone, keepStatic: true });
    $("#cep").inputmask({ mask: MASCARA.cep });
}

function atualizarRotulosPessoa() {
    const fisica = pessoa() === "F";
    $("#rotulo_documento").text(fisica ? "CPF" : "CNPJ");
    $("#rotulo_razao").text(fisica ? "Nome completo" : "Razão social");
    $("#btn_consultar_cnpj").prop("hidden", fisica);
}

function avisoDocumento(html, tipo = "muted") {
    $("#alerta_documento").attr("class", `campo-alerta text-${tipo}`).html(html);
}

function preencher(seletor, valor, sobrescrever) {
    const $campo = $(seletor);
    if (valor === undefined || valor === null || valor === "") return;
    if (!sobrescrever && String($campo.val() ?? "").trim() !== "") return;
    $campo.val(valor).trigger("change");
}

async function verificarDuplicado() {
    const digitos = limparDoc($("#cnpj").val());
    if (digitos.length < 11) return;

    const resposta = await api_get("/fornecedor/", { texto: digitos, limit: 5, offset: 0 }).catch(() => null);
    const atual = String($("#id").val() || "");
    const iguais = (resposta && Array.isArray(resposta.data) ? resposta.data : [])
        .filter((f) => limparDoc(f.cnpj) === digitos && String(f.codigo) !== atual);

    if (iguais.length) {
        const f = iguais[0];
        const nome = $("<span>").text(f.nome_fantasia || f.razao_social).html();
        avisoDocumento(
            `<i class="fas fa-exclamation-triangle mr-1"></i>Este documento já está cadastrado: ` +
            `<a href="${urlBase()}/general/providers/view/${f.codigo}" target="_blank" rel="noopener">cód. ${f.codigo} – ${nome}</a>`,
            "warning"
        );
    }
}

async function consultarReceita(sobrescrever) {
    const digitos = limparDoc($("#cnpj").val());
    if (pessoa() !== "J" || digitos.length !== 14) return;
    if (!cnpjValido(digitos)) {
        avisoDocumento("CNPJ inválido. Confira os números digitados.", "danger");
        return;
    }

    const $botao = $("#btn_consultar_cnpj").prop("disabled", true);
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
        const logradouro = [e.tipo_logradouro, e.logradouro].filter(Boolean).join(" ");
        const telefone = e.ddd1 && e.telefone1 ? `${e.ddd1}${e.telefone1}` : "";

        preencher("#razao_social", r.razao_social, sobrescrever);
        preencher("#nome_fantasia", e.nome_fantasia || r.razao_social, sobrescrever);
        preencher("#inscricao", ie ? ie.inscricao_estadual : "ISENTO", sobrescrever);
        if (r.simples) preencher("#regime_tribut", r.simples.simples === "Sim" ? "S" : "N", sobrescrever);
        preencher("#telefone", telefone, sobrescrever);
        preencher("#email", e.email, sobrescrever);
        preencher("#cep", e.cep, sobrescrever);
        preencher("#logradouro", logradouro, sobrescrever);
        preencher("#numero", e.numero, sobrescrever);
        preencher("#complemento", e.complemento, sobrescrever);
        preencher("#bairro", e.bairro, sobrescrever);
        preencher("#cidade", e.cidade ? e.cidade.nome : "", sobrescrever);
        preencher("#estado", uf, sobrescrever);
        preencher("#cod_cidade_ibge", e.cidade ? e.cidade.ibge_id : "", sobrescrever);

        const situacao = e.situacao_cadastral && e.situacao_cadastral !== "Ativa" ? ` <strong>Situação na Receita: ${e.situacao_cadastral}.</strong>` : "";
        avisoDocumento(
            `<i class="fas fa-check-circle mr-1"></i>Dados da Receita preenchidos${sobrescrever ? "" : " nos campos vazios"}.${situacao}`,
            situacao ? "warning" : "success"
        );
        verificarDuplicado();
    } catch (erro) {
        avisoDocumento("Não foi possível consultar a Receita agora. Preencha os dados manualmente.", "warning");
    } finally {
        $botao.prop("disabled", false);
    }
}

function consultarCep() {
    const cep = somenteDigitos($("#cep").val());
    if (cep.length !== 8) return;

    $.getJSON(`https://viacep.com.br/ws/${cep}/json/`).done((r) => {
        if (r.erro) {
            toastr["warning"]("CEP não encontrado. Preencha o endereço manualmente.");
            return;
        }
        preencher("#logradouro", r.logradouro, true);
        preencher("#bairro", r.bairro, true);
        preencher("#cidade", r.localidade, true);
        preencher("#estado", r.uf, true);
        preencher("#cod_cidade_ibge", r.ibge, true);
        preencher("#complemento", r.complemento, false);
        if (!$("#numero").val()) $("#numero").trigger("focus");
    });
}

// Opção do Simples para IBS/CBS: só com o script da reforma tributária na base (scripts_banco/script_reforma_tributaria_cadastros.sql)
let temOpcaoSimples = false;

function mostrarOpcaoSimples(tem) {
    temOpcaoSimples = tem;
    $("#grupo_opcao_simples_ibscbs").toggleClass("d-none", !tem);
}

// Código no Datafrete: só com a cotação de fretes Datafrete ligada em alguma empresa liberada (como a aba do desktop)
let temDatafrete = false;

function mostrarDatafrete(tem) {
    temDatafrete = tem;
    $("#grupo_datafrete").toggleClass("d-none", !tem);
}

/** Só vale com o regime Simples (S ou SE), como no desktop. */
function atualizarOpcaoSimples(view = false) {
    if (view) return;
    $("#opcao_simples_ibscbs").prop("disabled", !["S", "SE"].includes($("#regime_tribut").val()));
}

async function carregarParametros() {
    const p = await api_get("/fornecedor/parametros").catch(() => null);
    mostrarOpcaoSimples(!!(p && typeof p === "object" && p.tem_opcao_simples_ibscbs));
    mostrarDatafrete(!!(p && typeof p === "object" && p.tem_datafrete));
}

function coletar() {
    let fornecedor = {
        razao_social: $("#razao_social").val().trim(),
        nome_fantasia: $("#nome_fantasia").val().trim(),
        fis_jur: pessoa(),
        regime_tribut: $("#regime_tribut").val(),
        ...(temOpcaoSimples ? { opcao_simples_ibscbs: $("#opcao_simples_ibscbs").val() || "SIMPLES_DENTRO_DAS" } : {}),
        ...(temDatafrete ? { datafrete_id: $("#datafrete_id").val().trim() } : {}),
        ativ_empr: $("#ativ_empr").val(),
        cnpj: $("#cnpj").val(),
        contrib: $("#contrib").is(":checked") ? "S" : "N",
        para_consumo: $("#para_consumo").is(":checked") ? "S" : "N",
        inscricao: $("#inscricao").val().trim(),
        suframa: $("#suframa").val().trim(),
        cod_cidade_ibge: $("#cod_cidade_ibge").val(),
        ativo: $("#ativo").is(":checked") ? "S" : "N",
        telefone: somenteDigitos($("#telefone").val()) ? $("#telefone").val() : "",
        celular: somenteDigitos($("#celular").val()) ? $("#celular").val() : "",
        email: $("#email").val().trim(),
        cep: $("#cep").val(),
        endereco: $("#logradouro").val().trim(),
        numero: $("#numero").val().trim(),
        bairro: $("#bairro").val().trim(),
        complemento: $("#complemento").val().trim(),
        cidade: $("#cidade").val().trim(),
        estado: $("#estado").val(),
        pais: "1058",
        taf: $("#taf").val(),
        regestadual: $("#regestadual").val(),
    };

    fornecedor = SalvarOutrosDados(fornecedor);
    fornecedor = SalvarBancos(fornecedor);
    fornecedor = SalvarIntegracao(fornecedor);
    // Contatos só seguem quando mudaram (a API confere a permissão Contatos, 002.06)
    const contatos = contatosParaGravar();
    if (contatos) fornecedor.contatos = contatos;
    return fornecedor;
}

function validar() {
    const pendencias = [];
    $(".is-invalid").removeClass("is-invalid");

    OBRIGATORIOS.forEach(([id, rotulo]) => {
        const $campo = $("#" + id);
        if (String($campo.val() ?? "").trim() === "") {
            $campo.addClass("is-invalid");
            pendencias.push(typeof rotulo === "function" ? rotulo() : rotulo);
        }
    });

    if (limparDoc($("#cnpj").val()) && !documentoValido()) {
        $("#cnpj").addClass("is-invalid");
        pendencias.push(pessoa() === "F" ? "CPF inválido" : "CNPJ inválido");
    }
    const email = $("#email").val().trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        $("#email").addClass("is-invalid");
        pendencias.push("E-mail em formato inválido");
    }

    if (temDatafrete && !/^\d*$/.test($("#datafrete_id").val().trim())) {
        $("#datafrete_id").addClass("is-invalid");
        pendencias.push("Código no Datafrete: só números");
        $("#secao_integracoes").collapse("show");
    }

    // Contatos: nome obrigatório e e-mail válido; abre a seção para o campo aparecer
    pendenciasContatos().forEach((p) => {
        $(p.campo).addClass("is-invalid");
        pendencias.push(p.texto);
        $("#secao_contatos").collapse("show");
    });

    // Dados para o pagamento pelo banco (tipo da chave PIX, titular da conta): abre a seção para o campo aparecer
    pendenciasDadosPagamento().forEach((p) => {
        $(p.campo).addClass("is-invalid");
        pendencias.push(p.texto);
        $("#secao_bancos").collapse("show");
    });

    if (pendencias.length) {
        Swal.fire({
            icon: "warning",
            title: "Confira os campos",
            html: "<ul class='text-left mb-0'>" + pendencias.map((p) => `<li>${p}</li>`).join("") + "</ul>",
        }).then(() => {
            const primeiro = $(".is-invalid").first();
            if (primeiro.length) {
                primeiro[0].scrollIntoView({ behavior: "smooth", block: "center" });
                primeiro.trigger("focus");
            }
        });
    }
    return pendencias.length === 0;
}

async function salvar(modo) {
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const fornecedor = coletar();
    let resposta = null;

    try {
        if (modo === "edit") {
            fornecedor.codigo = $("#id").val();
            resposta = await api_put("/fornecedor/", $("#id").val(), JSON.stringify(fornecedor));
        } else {
            resposta = await api_post("/fornecedor/", JSON.stringify(fornecedor));
        }
    } catch (e) {
        resposta = e && e.status === 403 ? "HTTP error: 403" : e && e.status === 422 ? e : null;
    }

    // 422: algum código de vínculo (CNAE, projeto, centro de custo...) não existe mais no cadastro de origem
    if (resposta === "HTTP error: 422" || resposta instanceof Error) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        const detalhes = resposta instanceof Error ? resposta.message.split("; ") : [];
        Swal.fire({
            icon: "warning",
            title: "Vínculos inválidos",
            html: detalhes.length
                ? `Revise os campos abaixo e selecione novamente pela lupa:<ul class="text-left mt-2 mb-0">${detalhes.map((d) => `<li>${$("<div>").text(d).html()}</li>`).join("")}</ul>`
                : "Um dos códigos selecionados (CNAE, projeto, centro de custo, forma de pagamento etc.) não existe mais. Revise os campos e selecione novamente pela lupa.",
        });
        return;
    }

    if (resposta === "HTTP error: 403") {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        Swal.fire({
            icon: "warning",
            title: "Sem permissão",
            html: `Seu usuário não tem a permissão <b>${modo === "edit" ? "Alterar (002.03)" : "Novo (002.02)"}</b> em Fornecedores.<br><br>
                <small>Solicite a um supervisor a liberação em Cadastros &gt; Colaboradores &gt; Configurar Permissões &gt; Venda e Faturamento &gt; Cadastros &gt; 002 - Fornecedores.</small>`,
        });
        return;
    }

    if (!resposta || typeof resposta !== "object") {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        Swal.fire({
            icon: "error",
            title: "Não foi possível salvar o fornecedor",
            text: "Os dados continuam na tela. Verifique a conexão e tente novamente.",
        });
        return;
    }

    // Dados para o pagamento pelo banco: gravados depois do fornecedor (o cadastro novo já tem o código)
    const codigo = modo === "edit" ? $("#id").val() : resposta.codigo;
    const pagamento = await gravarDadosPagamento(codigo);
    if (!pagamento.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        const texto = pagamento.dados && Array.isArray(pagamento.dados.erros) && pagamento.dados.erros.length
            ? `<ul class="text-left mb-0">${pagamento.dados.erros.map((e) => `<li>${$("<div>").text(e).html()}</li>`).join("")}</ul>`
            : pagamento.status === 403 ? pagamento.mensagem : $("<div>").text(pagamento.mensagem || "Tente novamente.").html();
        await Swal.fire({
            icon: "warning",
            title: modo === "edit" ? "Fornecedor salvo, mas os dados para pagamento não" : "Fornecedor cadastrado, mas os dados para pagamento não",
            html: `${texto}<p class="small text-muted mt-2 mb-0">Corrija na seção Dados bancários e salve de novo.</p>`,
        });
        $("#secao_bancos").collapse("show");
        // Cadastro novo: segue na edição do fornecedor já criado (salvar de novo aqui duplicaria o cadastro)
        if (modo !== "edit" && codigo) {
            alterado = false;
            location.href = `${urlBase()}/general/providers/edit/${encodeURIComponent(codigo)}`;
        }
        return;
    }

    // Vínculo da transportadora com a AnyMarket (só com a integração ligada e se mudou)
    const anymarket = await gravarAnyMarketFornecedor(codigo);
    if (!anymarket.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        const texto = anymarket.mensagem; // a API manda o aviso já em HTML (caminho da permissão, códigos em uso)
        await Swal.fire({
            icon: "warning",
            title: modo === "edit" ? "Fornecedor salvo, mas o vínculo com a AnyMarket não" : "Fornecedor cadastrado, mas o vínculo com a AnyMarket não",
            html: `${texto}<p class="small text-muted mt-2 mb-0">Corrija na seção AnyMarket e salve de novo.</p>`,
        });
        $("#secao_anymarket").collapse("show");
        if (modo !== "edit" && codigo) {
            alterado = false;
            location.href = `${urlBase()}/general/providers/edit/${encodeURIComponent(codigo)}`;
        }
        return;
    }

    alterado = false;
    toastr["success"](modo === "edit" ? "Fornecedor atualizado." : "Fornecedor cadastrado.", "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/general/providers"), 600);
}

async function carregar(view) {
    const f = await api_get_id("/fornecedor/", $("#id").val());
    if (!f || typeof f !== "object") {
        Swal.fire({ icon: "error", title: "Fornecedor não encontrado" });
        return;
    }

    // Avaliação de fornecedores ligada: a classe ao lado do título
    if (f.avaliacao) $(".tela-cabecalho h1").first().append(` <span style="font-size:1rem;vertical-align:middle">${seloAvaliacao(f.avaliacao)}</span>`);
    $("#ativo").prop("checked", f.ativo === "S");
    $("#fis_jur").val(f.fis_jur || "J");
    atualizarRotulosPessoa();
    aplicarMascaras();
    $("#cnpj").val(f.cnpj);
    $("#razao_social").val(f.razao_social);
    $("#nome_fantasia").val(f.nome_fantasia);
    $("#regime_tribut").val(f.regime_tribut);
    $("#opcao_simples_ibscbs").val(f.opcao_simples_ibscbs || "SIMPLES_DENTRO_DAS");
    if (f.tem_opcao_simples_ibscbs !== undefined) mostrarOpcaoSimples(!!f.tem_opcao_simples_ibscbs);
    $("#datafrete_id").val(f.datafrete_id || "");
    if (f.tem_datafrete !== undefined) mostrarDatafrete(!!f.tem_datafrete);
    atualizarOpcaoSimples(view);
    $("#ativ_empr").val(f.ativ_empr);
    $("#contrib").prop("checked", f.contrib === "S");
    $("#para_consumo").prop("checked", f.para_consumo === "S");
    $("#inscricao").val(f.inscricao);
    $("#suframa").val(f.suframa);
    // Telefones gravados só com a máscara vazia, como "(  )     -", ficam em branco
    $("#telefone").val(somenteDigitos(f.telefone) ? f.telefone : "");
    $("#celular").val(somenteDigitos(f.celular) ? f.celular : "");
    $("#email").val(f.email);
    $("#cep").val(f.cep);
    $("#logradouro").val(f.endereco);
    $("#numero").val(f.numero);
    $("#complemento").val(f.complemento);
    $("#bairro").val(f.bairro);
    $("#cidade").val(f.cidade);
    $("#estado").val(f.estado);
    $("#cod_cidade_ibge").val(f.cod_cidade_ibge);
    $("#taf").val(f.taf);
    $("#regestadual").val(f.regestadual);

    await CarregaOutrosDados(f, !view);
    await CarregaBancos(f);
    await carregarDadosPagamento($("#id").val());
    await CarregaIntegracao(f, !view);
    carregarContatos(f.contatos);
    alterado = false;
}

function vincularBuscas() {
    Object.entries(BUSCAS).forEach(([prefixo, abrir]) => {
        $(`#${prefixo}-texto, #${prefixo}-buscar`).on("click", () => abrir());
    });

    $("#prazo_estado_btn").on("click", PrazoEntregaEstadoAdd);
    $("#marketplace-btn").on("click", MarketplaceAdd);
    $("#transportadora_mercos_filial-btn").on("click", TransportadoraMercosAdd);

    // Banco do Brasil: projeto/atividade próprios só quando não usa os da conta a receber
    $("#projetoatividade_ct_receb_split").on("change", (e) => {
        const usarDaConta = e.target.checked;
        ["projeto_split", "atividade_split"].forEach((p) => {
            $(`#${p}-texto`).css("background", usarDaConta ? "" : "#eee");
            $(`#${p}-buscar`).toggle(usarDaConta);
        });
    });
}

function modoLeitura() {
    Object.keys(BUSCAS).forEach((prefixo) => {
        $(`#${prefixo}-texto`).css("background-color", "#e9ecef").off("click");
        $(`#${prefixo}-buscar`).hide();
    });
    $(".form_tf").hide();
    $("#form-fornecedor").find("input, select, textarea").prop("disabled", true);
}

/**
 * Novo fornecedor a partir de um cliente (Clientes > Mais ações > Novo fornecedor, como o "Novo Fornecedor (Cópia do
 * Cliente)" do desktop): ?cliente=<código> preenche os dados e o "Cliente de origem"; o usuário revisa e salva.
 */
async function copiarDoCliente(codigo) {
    const c = await api_get_id("/cliente/", codigo).catch(() => null);
    if (!c || !c.codigo) {
        avisoDocumento("Não foi possível carregar o cliente de origem. Preencha os dados normalmente.", "warning");
        return;
    }
    if (c.tipo === "F" || c.tipo === "J") $("#fis_jur").val(c.tipo).trigger("change");
    const campos = {
        "#cnpj": c.doc, "#razao_social": c.nome, "#nome_fantasia": c.apelido, "#inscricao": c.tipo === "J" ? c.rg : "",
        "#telefone": c.telefone, "#celular": c.celular, "#email": c.email, "#cep": c.cep, "#logradouro": c.endereco, "#numero": c.numero,
        "#complemento": c.complemento, "#bairro": c.bairro, "#cidade": c.cidade, "#estado": c.estado, "#cod_cidade_ibge": c.codigo_ibge,
    };
    Object.entries(campos).forEach(([seletor, valor]) => preencher(seletor, typeof valor === "string" ? valor.trim() : valor, true));
    $("#cliente_copia_id").val(c.codigo);
    $("#cliente_copia-texto").text(`${c.codigo} - ${c.nome}`);
    alterado = true;
    avisoDocumento(`<i class="fas fa-copy mr-1"></i>Dados copiados do cliente cód. ${$("<span>").text(`${c.codigo} – ${c.apelido || c.nome}`).html()}. Revise e salve.`, "info");
    verificarDuplicado();
}

export function iniciarFormulario(modo) {
    $(async function () {
        const view = modo === "view";

        if (modo !== "create") iniciarHistorico({ tabela: "cad_forn", registroId: $("#id").val() });
        iniciarContatos({ somenteLeitura: view, alterou: () => (alterado = true) });

        atualizarRotulosPessoa();
        aplicarMascaras();

        if (view) {
            modoLeitura();
        } else {
            vincularBuscas();

            $("#fis_jur").on("change", () => {
                atualizarRotulosPessoa();
                aplicarMascaras();
                avisoDocumento("");
            });

            $("#cnpj").on("blur", () => {
                if (!limparDoc($("#cnpj").val())) return avisoDocumento("");
                if (!documentoValido()) {
                    avisoDocumento(pessoa() === "F" ? "CPF inválido. Confira os números digitados." : "CNPJ inválido. Confira os números digitados.", "danger");
                    return;
                }
                avisoDocumento("");
                // No cadastro novo a Receita preenche sozinha os campos vazios; na edição só pelo botão
                if (modo === "create" && pessoa() === "J") consultarReceita(false);
                else verificarDuplicado();
            });

            $("#btn_consultar_cnpj").on("click", () => consultarReceita(modo === "create"));
            $("#regime_tribut").on("change", () => atualizarOpcaoSimples());
            $("#cep").on("blur", consultarCep);
            ligarDadosPagamento();
            $("#btn_salvar").on("click", () => salvar(modo));

            $("#form-fornecedor").on("input change", "input, select, textarea", () => (alterado = true));
            $("#ativo").on("change", () => (alterado = true));
            window.addEventListener("beforeunload", (e) => {
                if (!alterado) return;
                e.preventDefault();
                e.returnValue = "";
            });
        }

        iniciarAnyMarketFornecedor({ modo, codigo: modo === "create" ? null : $("#id").val(), alterou: () => (alterado = true) });

        if (modo === "create") {
            await carregarParametros();
            atualizarOpcaoSimples();
            const clienteOrigem = new URLSearchParams(location.search).get("cliente");
            if (clienteOrigem) await copiarDoCliente(clienteOrigem);
            $("#cnpj").trigger("focus");
        } else {
            await carregar(view);
            if (view) modoLeitura();
            // "Editar contatos" do Mais ações: abre a seção de contatos
            if (location.hash === "#contatos") {
                $("#secao_contatos").collapse("show");
                setTimeout(() => document.getElementById("secao_contatos")?.scrollIntoView({ behavior: "smooth", block: "start" }), 300);
            }
        }
    });
}
