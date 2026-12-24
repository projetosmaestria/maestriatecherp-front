import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { api_get } from "../../helpers/api/get.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import { buscarCliente, textoCliente } from "../../helpers/buscas/cliente.js";
import { buscarFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";
import { buscarNota, textoNota } from "../../helpers/buscas/nota.js";
import {
    configBuscaPlanoFinanceiro, textoPlanoFinanceiro, configBuscaCentroCusto, textoCentroCusto,
    configBuscaProjeto, textoProjeto, configBuscaAtividade, textoAtividade,
} from "../../helpers/buscas/financeiro.js";
import { iniciarOutrasDespesas, dadosOutrasDespesas } from "./utils/composicao_nota.js";
import { estado, lerNum, fmt, reais, escapar, aoMudar, mudou, semPermissao, listarPendencias, guardarNome, nomeDe } from "./saida/util.js";
import { iniciarItens, desenharItens, atualizarSubtitulos, corpoItens, pendenciasItens, reprecificar, definirListas, trazerItensDevolucao } from "./saida/itens.js";
import { iniciarLote } from "./saida/itens_lote.js";
import { reaplicarSituacoes } from "./saida/situacao.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { oferecerGnre } from "./utils/gnre.js";
import { condicaoEm } from "../../helpers/acoes_registro.js";
import {
    iniciarFinanceiro, desenharParcelas, desenharVendedores, desenharReferenciadas, corpoParcelas, corpoHistoricos, pendenciasParcelas, definirTipos,
} from "./saida/financeiro.js";

/*
 * Nota de saída manual (etapa 2b do faturamento de saída, 05/12/2026; decisões em api/docs/faturamento_saida/02_nota_saida_manual.md).
 * Formulário único: cabeçalho na ordem Empresa → Transação → Série (a transação decide cliente ou fornecedor, os cards
 * de produtos/serviços, a devolução e o financeiro), itens com as ações do menu ▾ (saida/itens.js), parcelas,
 * vendedores e referenciadas (saida/financeiro.js), transporte, exportação (destinatário com UF EX) e observações.
 * A cada mudança a prévia da API (POST /faturamentos/saida/previa, com espera) mostra número, impostos, totais,
 * parcelas e a lista de problemas; Salvar grava pela API (POST /faturamentos/saida, uma transação só):
 *  - 422 lista o que corrigir; 403 mostra a permissão e o caminho; 409 do número repetido ou do bloqueio de venda
 *    (quem tem 031.08 libera e grava de novo com liberar_credito); os dados continuam na tela.
 * Depois de gravar: "Transmitir agora" (033.20, o mesmo caminho do Gerenciador de faturamentos; com a transmissão
 * automática da transação, sem perguntar) e "Abrir a nota". Nunca transmite sem o usuário estar na tela.
 */

const hoje = () => new Date().toLocaleDateString("sv-SE");
const ESPERA_PREVIA = 700;
let formaTocada = false;
let tabelaInicial = "";

/* ---------- carregamento ---------- */

async function listaApi(rota, params = {}) {
    const r = await api_get(rota, { limit: 500, offset: 0, ...params }).catch(() => null);
    return r && Array.isArray(r.data) ? r.data : [];
}

async function carregarOpcoes(filial = 0) {
    const r = await api_requisicao("GET", `/faturamentos/saida/opcoes${filial ? `?filial=${filial}` : ""}`);
    if (!r.ok) {
        await avisarErroApi(r, "Não foi possível abrir a nota de saída");
        return false;
    }
    estado.opcoes = r.dados;
    estado.filial = r.dados.filial;
    $("#ns_filial").html(r.dados.empresas.map((e) => `<option value="${e.codigo}" ${e.codigo === r.dados.filial ? "selected" : ""}>${escapar(e.codigo)} - ${escapar(e.nome)}</option>`).join("")
        || '<option value="">Nenhuma empresa liberada para você</option>');
    const porTipo = {};
    for (const t of r.dados.transacoes) (porTipo[t.tipo_nome] = porTipo[t.tipo_nome] || []).push(t);
    $("#ns_transacao").html('<option value="">Escolha a transação</option>' + Object.entries(porTipo).map(([tipo, lista]) =>
        `<optgroup label="${escapar(tipo.charAt(0).toUpperCase() + tipo.slice(1))}">${lista.map((t) => `<option value="${t.codigo}">${escapar(t.codigo)} - ${escapar(t.nome)}</option>`).join("")}</optgroup>`).join(""));
    if (!r.dados.transacoes.length) $("#ns_transacao").html('<option value="">Nenhuma transação de saída liberada para você nesta empresa</option>');
    const moedas = r.dados.moedas || [];
    $("#ns_moeda").html('<option value="">Real</option>' + moedas.map((m) => `<option value="${m.id}">${escapar(m.descricao)}</option>`).join(""));
    $(".ns-moeda").toggleClass("d-none", !r.dados.multiplas_moedas);
    const empresa = r.dados.empresas.find((e) => e.codigo === r.dados.filial);
    if (empresa && !$("#ns_uf_embarque").val()) $("#ns_uf_embarque").val(empresa.uf);
    return true;
}

async function carregarListas() {
    const [setores, tabelas, formas, tipos] = await Promise.all([
        listaApi("/setor/", { ativo: "S" }), listaApi("/tabela_precos"), listaApi("/forma_pagamento"), listaApi("/tipo_recebimento"),
    ]);
    const setoresSimples = setores.map((s) => ({ codigo: s.codigo, nome: s.nome, filial: s.filial && (s.filial.codigo ?? s.filial) }));
    estado.setores = setoresSimples;
    definirListas({ setores: setoresSimples, tabelas: tabelas.filter((t) => t.ativo !== "N") });
    definirTipos(tipos.map((t) => ({ codigo: t.codigo, nome: t.nome })));
    $("#ns_tabela").html('<option value="">A do cliente</option>' + tabelas.filter((t) => t.ativo !== "N").map((t) => `<option value="${t.codigo}">${escapar(t.codigo)} - ${escapar(t.descricao)}</option>`).join(""));
    $("#ns_forma").html('<option value="">Personalizada (parcelas digitadas)</option>' + formas.filter((f) => f.ativo !== "N").map((f) => `<option value="${f.codigo}">${escapar(f.descricao)}${f.num_parcelas ? ` (${f.num_parcelas}x)` : ""}</option>`).join(""));
}

function desenharSetores() {
    const lista = (estado.setores || []).filter((s) => !s.filial || Number(s.filial) === Number(estado.filial));
    const padrao = estado.transacao && estado.transacao.setor ? `O da transação (${estado.transacao.setor.codigo} - ${estado.transacao.setor.nome})` : "Escolha o setor";
    $("#ns_setor").html(`<option value="">${escapar(padrao)}</option>` + lista.map((s) => `<option value="${s.codigo}">${escapar(s.codigo)} - ${escapar(s.nome)}</option>`).join(""));
}

/* ---------- cabeçalho ---------- */

function limparDestinatario() {
    estado.destinatario = null;
    estado.responsavel = null;
    estado.notaDevolvida = null;
    $("#ns_destinatario, #ns_responsavel, #ns_nota_devolvida").val("");
    $("#ns_trazer_itens").prop("disabled", true);
    formaTocada = false;
}

function aplicarTransacao() {
    const t = estado.transacao;
    const fornecedor = t && t.cli_for === "F";
    if (estado.destinatario && t && estado.destinatario.tipo !== (fornecedor ? "F" : "C")) limparDestinatario();
    $("#rotulo_ns_destinatario").text(fornecedor ? "Fornecedor" : "Cliente");
    $("#ns_destinatario").attr("placeholder", fornecedor ? "Escolha o fornecedor" : "Escolha o cliente");
    $("#ns_card_produtos").toggleClass("d-none", !(t && t.produtos));
    $("#ns_card_servicos").toggleClass("d-none", !(t && t.servicos));
    $("#ns_card_devolucao").toggleClass("d-none", !(t && t.tipo === "D"));
    $(".ns-so-devolucao").toggleClass("d-none", !(t && t.tipo === "D"));
    $("#ns_card_parcelas").toggleClass("d-none", !(t && t.gera_financeiro));
    $(".ns-so-cliente").toggleClass("d-none", !!fornecedor);
    $("#ns_parcelas_titulo").text(fornecedor ? "Parcelas a pagar" : "Parcelas a receber");
    $("#ns_forma_ajuda").text(fornecedor ? "Escolha a forma ou digite as parcelas a pagar." : "A do cliente vem preenchida. Trocar exige 031.02; sem forma (parcelas digitadas), 031.11.");
    $("#ns_plano").attr("placeholder", t && t.plano ? `O da transação (${t.plano.codigo} - ${t.plano.nome})` : "Escolha o plano financeiro");
    $("#ns_centro").attr("placeholder", t && t.centro_custo ? `O da transação (${t.centro_custo.codigo} - ${t.centro_custo.nome})` : "Sem centro de custo");
    const ajuda = t ? `Nota de ${t.tipo_nome} para ${fornecedor ? "fornecedor" : "cliente"}${t.gera_financeiro ? `, gera ${fornecedor ? "contas a pagar" : "títulos a receber"}` : ", sem financeiro"}${t.referenciar ? "; exige nota referenciada" : ""}.`
        : "A transação decide o tipo da nota, se é para cliente ou fornecedor, o financeiro e o estoque.";
    $("#ns_transacao_ajuda").text(ajuda);
    // Itens que a transação não aceita saem da tela
    if (t && !t.produtos && estado.produtos.length) estado.produtos = [];
    if (t && !t.servicos && estado.servicos.length) estado.servicos = [];
    if (!(t && t.tipo === "D")) estado.produtos.forEach((i) => { delete i.origem; delete i.saldo; });
    reaplicarSituacoes();
    const series = t ? t.series : [];
    $("#ns_serie").html(series.length
        ? series.map((s) => `<option value="${s.codigo}">${escapar(s.nome)} - série ${escapar(s.serie)} (${escapar(s.modelo_nome || `modelo ${s.modelo}`)})</option>`).join("")
        : `<option value="">${t ? "A transação não tem série de NF-e, NFS-e ou não fiscal nesta empresa" : "Escolha a transação"}</option>`);
    escolherSerie();
    desenharSetores();
    desenharItens();
    desenharParcelas();
}

function escolherSerie() {
    const codigo = Number($("#ns_serie").val()) || 0;
    estado.serie = estado.transacao ? estado.transacao.series.find((s) => s.codigo === codigo) || null : null;
    const s = estado.serie;
    const $n = $("#ns_numero");
    $("#ns_numero_rotulo").toggleClass("obrigatorio", !!(s && s.numero_obrigatorio));
    if (!s) { $n.val("").prop("readonly", true); $("#ns_numero_ajuda").text(""); return; }
    $n.prop("readonly", !s.numero_editavel).val(s.numero_obrigatorio ? "" : (s.numero || ""));
    $("#ns_numero_ajuda").text(s.numero_obrigatorio ? "Série de numeração digitada: informe o número."
        : s.numero_editavel ? "Número sugerido pela série: pode ser trocado." : "Número automático: confirmado ao salvar.");
}

function escolherDestinatario() {
    if (!estado.transacao) return Swal.fire({ icon: "info", title: "Escolha a transação", text: "A transação decide se a nota é para cliente ou fornecedor." });
    const aoSelecionar = (tipo) => (r) => {
        const anterior = estado.destinatario && estado.destinatario.codigo;
        estado.destinatario = { tipo, codigo: Number(r.codigo), texto: tipo === "F" ? textoFornecedor(r) : textoCliente(r), uf: String(r.estado || r.uf || "").toUpperCase() };
        $("#ns_destinatario").val(estado.destinatario.texto);
        if (anterior !== estado.destinatario.codigo) {
            formaTocada = false;
            estado.notaDevolvida = null;
            $("#ns_nota_devolvida").val("");
            $("#ns_trazer_itens").prop("disabled", true);
            estado.produtos.forEach((i) => { if (i.origem) { delete i.origem; delete i.saldo; } });
        }
        mudou();
        reprecificar();
    };
    if (estado.transacao.cli_for === "F") buscarFornecedor({ titulo: "Fornecedor da nota", aoSelecionar: aoSelecionar("F") });
    else buscarCliente({ titulo: "Cliente da nota", aoSelecionar: aoSelecionar("C") });
}

const BUSCAS = {
    ns_destinatario: escolherDestinatario,
    ns_plano: () => abrirBusca({
        ...configBuscaPlanoFinanceiro({ titulo: "Plano financeiro dos títulos" }),
        aoSelecionar: (r) => { estado.plano = { codigo: r.codigo, texto: textoPlanoFinanceiro({ codigo: r.codigo, nome: r.nome ?? r.titulo }) }; $("#ns_plano").val(estado.plano.texto); mudou(); },
        aoLimpar: () => { estado.plano = null; $("#ns_plano").val(""); mudou(); }, temValor: () => !!estado.plano,
    }),
    ns_centro: () => abrirBusca({
        ...configBuscaCentroCusto({ titulo: "Centro de custo" }),
        aoSelecionar: (r) => { estado.centro = { codigo: r.codigo, texto: textoCentroCusto({ codigo: r.codigo, nome: r.nome ?? r.titulo }) }; $("#ns_centro").val(estado.centro.texto); mudou(); },
        aoLimpar: () => { estado.centro = null; $("#ns_centro").val(""); mudou(); }, temValor: () => !!estado.centro,
    }),
    ns_projeto: () => abrirBusca({
        ...configBuscaProjeto({ titulo: "Projeto" }),
        aoSelecionar: (r) => {
            estado.projeto = { codigo: r.id_projeto ?? r.codigo, texto: textoProjeto(r) };
            estado.atividade = null;
            $("#ns_projeto").val(estado.projeto.texto); $("#ns_atividade").val("").attr("placeholder", "Sem atividade");
            mudou();
        },
        aoLimpar: () => { estado.projeto = null; estado.atividade = null; $("#ns_projeto, #ns_atividade").val(""); $("#ns_atividade").attr("placeholder", "Escolha o projeto antes"); mudou(); },
        temValor: () => !!estado.projeto,
    }),
    ns_atividade: () => {
        if (!estado.projeto) return toastr.info("Escolha o projeto antes da atividade.");
        abrirBusca({
            ...configBuscaAtividade(estado.projeto.codigo),
            aoSelecionar: (r) => { estado.atividade = { codigo: r.id_atividade ?? r.codigo, texto: textoAtividade(r) }; $("#ns_atividade").val(estado.atividade.texto); mudou(); },
            aoLimpar: () => { estado.atividade = null; $("#ns_atividade").val(""); mudou(); }, temValor: () => !!estado.atividade,
        });
    },
    ns_transportadora: () => buscarFornecedor({
        titulo: "Transportadora",
        aoSelecionar: (r) => { estado.transportadora = { codigo: Number(r.codigo), texto: textoFornecedor(r) }; $("#ns_transportadora").val(estado.transportadora.texto); mudou(); },
        aoLimpar: () => { estado.transportadora = null; $("#ns_transportadora").val(""); mudou(); }, temValor: () => !!estado.transportadora,
    }),
    ns_responsavel: () => {
        if (semPermissao("responsavel")) return;
        buscarCliente({
            titulo: "Responsável financeiro",
            aoSelecionar: (r) => { estado.responsavel = { codigo: Number(r.codigo), texto: textoCliente(r) }; $("#ns_responsavel").val(estado.responsavel.texto); mudou(); },
            aoLimpar: () => { estado.responsavel = null; $("#ns_responsavel").val(""); mudou(); }, temValor: () => !!estado.responsavel,
        });
    },
    ns_nota_devolvida: () => {
        if (!estado.destinatario) return toastr.info(`Escolha o ${estado.transacao && estado.transacao.cli_for === "F" ? "fornecedor" : "cliente"} antes da nota de origem.`);
        const d = estado.destinatario;
        buscarNota({
            titulo: "Nota de origem da devolução",
            params: { filial: estado.filial, ent_sai: "E", cli_for: d.tipo, [d.tipo === "F" ? "fornecedor" : "cliente"]: d.codigo },
            aoSelecionar: (r) => {
                estado.notaDevolvida = { codigo: Number(r.codigo), texto: textoNota(r) };
                $("#ns_nota_devolvida").val(estado.notaDevolvida.texto);
                $("#ns_trazer_itens").prop("disabled", false);
                mudou();
                trazerItensDevolucao();
            },
            aoLimpar: () => { estado.notaDevolvida = null; $("#ns_nota_devolvida").val(""); $("#ns_trazer_itens").prop("disabled", true); mudou(); },
            temValor: () => !!estado.notaDevolvida,
        });
    },
};

/* ---------- corpo ---------- */

const valorCampo = (id) => { const v = lerNum($(id).val()); return Number.isFinite(v) ? v : 0; };
const textoCampo = (id) => String($(id).val() || "").trim();

function montarCorpo() {
    const t = estado.transacao;
    const d = estado.destinatario;
    const outras = dadosOutrasDespesas();
    const corpo = {
        filial: estado.filial,
        transacao: t ? t.codigo : 0,
        serie: estado.serie ? estado.serie.codigo : 0,
        destinatario: d ? { tipo: d.tipo, codigo: d.codigo } : undefined,
        data_emissao: $("#ns_data_emissao").val() || undefined,
        setor: Number($("#ns_setor").val()) || undefined,
        plano: estado.plano ? estado.plano.codigo : undefined,
        depart: estado.centro ? estado.centro.codigo : undefined,
        projeto: estado.projeto ? estado.projeto.codigo : undefined,
        atividade: estado.atividade ? estado.atividade.codigo : undefined,
        tabela: Number($("#ns_tabela").val()) || undefined,
        consumidor_final: $("#ns_consumidor_final").val() || undefined,
        presenca: $("#ns_presenca").val() === "" ? undefined : Number($("#ns_presenca").val()),
        ...corpoItens(),
        subtrair_iss_retido: estado.servicos.length && $("#ns_subtrair_iss").is(":checked") ? "S" : undefined,
        desconto_geral: valorCampo("#ns_desconto_geral") || undefined,
        nota_devolvida: t && t.tipo === "D" && estado.notaDevolvida ? estado.notaDevolvida.codigo : undefined,
        referenciadas: estado.referenciadas.map((r) => r.codigo),
        transporte: {
            frete: $("#ns_frete").val() || undefined,
            transportadora: estado.transportadora ? estado.transportadora.codigo : undefined,
            placa: textoCampo("#ns_placa") || undefined, uf_placa: $("#ns_uf_placa").val() || undefined, rntc: textoCampo("#ns_rntc") || undefined,
            valor_frete: valorCampo("#ns_valor_frete"), valor_seguro: valorCampo("#ns_valor_seguro"),
            outras_despesas: outras.valor_outras_despesas,
            volumes: {
                quantidade: valorCampo("#ns_vol_quantidade") || undefined, especie: textoCampo("#ns_vol_especie") || undefined,
                marca: textoCampo("#ns_vol_marca") || undefined, numero: textoCampo("#ns_vol_numero") || undefined,
                peso_bruto: valorCampo("#ns_vol_peso_bruto") || undefined, peso_liquido: valorCampo("#ns_vol_peso_liquido") || undefined,
            },
        },
        composicao_despesas: outras.composicao_despesas,
        observacoes: textoCampo("#ns_observacoes") || undefined,
        dados_adicionais: textoCampo("#ns_dados_adicionais") || undefined,
    };
    if (estado.serie && estado.serie.numero_editavel && textoCampo("#ns_numero")) corpo.numero_nf = Number(textoCampo("#ns_numero").replace(/\D/g, "")) || undefined;
    if (estado.vendedores) corpo.vendedores = estado.vendedores.map((v) => v.codigo);
    if (t && t.gera_financeiro) {
        const forma = Number($("#ns_forma").val()) || 0;
        if (formaTocada || forma) corpo.forma_pagamento = forma;
        corpo.parcelas = corpoParcelas();
        corpo.historico_parcelas = corpoHistoricos();
        if (d && d.tipo === "C") {
            if (estado.responsavel) corpo.responsavel_financeiro = estado.responsavel.codigo;
            if (valorCampo("#ns_adicional")) corpo.adicional_financeiro = valorCampo("#ns_adicional");
        }
    }
    if (d && d.uf === "EX") {
        corpo.exportacao = { local_embarque: textoCampo("#ns_local_embarque"), uf_embarque: $("#ns_uf_embarque").val() || "" };
        const moeda = Number($("#ns_moeda").val()) || 0;
        if (moeda) corpo.moeda = { id: moeda, indice: valorCampo("#ns_moeda_indice") };
    }
    return corpo;
}

/* ---------- prévia ---------- */

let temporizador = null;
let sequencia = 0;

function agendarPrevia() {
    clearTimeout(temporizador);
    temporizador = setTimeout(previa, ESPERA_PREVIA);
}

function pronto() {
    return estado.filial && estado.transacao && estado.serie && estado.destinatario;
}

async function previa() {
    if (!pronto()) {
        $("#ns_previa_situacao").text("Escolha a empresa, a transação, a série e o destinatário para calcular.");
        $("#ns_previa_problemas").empty();
        return;
    }
    const minha = ++sequencia;
    $("#ns_previa_situacao").html('<span class="spinner-border spinner-border-sm mr-1"></span>Calculando…');
    const r = await api_requisicao("POST", "/faturamentos/saida/previa", montarCorpo());
    if (minha !== sequencia) return;
    if (!r.ok) {
        $("#ns_previa_situacao").text(r.status === 403 ? "Sem permissão para calcular a prévia." : (r.mensagem || "Não foi possível calcular agora."));
        return;
    }
    aplicarPrevia(r.dados);
}

async function nomesVendedores(codigos) {
    await Promise.all(codigos.filter((c) => !nomeDe("vendedor", c)).map(async (c) => {
        const v = await api_get(`/colaborador/${c}`).catch(() => null);
        guardarNome("vendedor", c, v && v.nome ? `${c} - ${v.apelido || v.nome}` : `Vendedor ${c}`);
    }));
}

async function aplicarPrevia(p) {
    estado.previa = p;
    const t = p.totais || {};
    const pares = { produtos: t.produtos, servicos: t.servicos, desconto: t.desconto, acessorias: (t.frete || 0) + (t.seguro || 0) + (t.outras_despesas || 0), icms: t.icms, st: t.st, ipi: t.ipi, iss: t.iss, iss_retido: t.iss_retido, retencoes: t.retencoes, adicional_financeiro: t.adicional_financeiro };
    $("#ns_totais [data-so-servico]").toggleClass("d-none", !estado.servicos.length);
    Object.entries(pares).forEach(([k, v]) => $(`#ns_totais [data-total="${k}"]`).text(reais(v)));
    $("#ns_total").text(reais(t.total));
    // Padrões do destinatário (forma, exportação) e vendedores
    if (estado.destinatario) {
        estado.destinatario.uf = p.exportacao ? "EX" : (estado.destinatario.uf === "EX" ? "" : estado.destinatario.uf);
        if (estado.destinatario.tipo === "C" && !formaTocada) {
            estado.destinatario.forma = p.forma_pagamento || 0;
            $("#ns_forma").val(p.forma_pagamento || "").data("anterior", p.forma_pagamento || 0);
        }
        if (!tabelaInicial) tabelaInicial = String(p.tabela || "");
        // Tabela "A do cliente": a do cadastro dele vem na prévia; os itens com o preço calculado são refeitos com ela
        if (!$("#ns_tabela").val() && (estado.destinatario.tabela || 0) !== (Number(p.tabela) || 0)) {
            estado.destinatario.tabela = Number(p.tabela) || 0;
            if (estado.produtos.some((i) => i.precoAuto && !i.origem)) reprecificar();
        }
    }
    $("#ns_card_exportacao").toggleClass("d-none", !p.exportacao);
    estado.vendedoresPadrao = Array.isArray(p.vendedores) ? p.vendedores : [];
    if (!estado.vendedores) {
        await nomesVendedores(estado.vendedoresPadrao);
        desenharVendedores();
    }
    if (p.numero && estado.serie && !estado.serie.numero_editavel) $("#ns_numero").val(p.numero.numero || "");
    atualizarSubtitulos();
    desenharParcelas();
    // Problemas (os mesmos que a gravação vai recusar), permissões que faltam, bloqueio de venda e avisos
    const semItens = (x) => /Inclua pelo menos um produto ou serviço/.test(x);
    const erros = (p.erros || []).filter((x) => !(semItens(x) && !estado.produtos.length && !estado.servicos.length));
    const blocos = [];
    if (erros.length) blocos.push(`<div class="alert alert-warning py-2 px-2 mb-2 small"><b>Antes de salvar:</b><ul class="mb-0 pl-3">${erros.map((e) => `<li>${escapar(e)}</li>`).join("")}</ul></div>`);
    if ((p.permissoes_faltando || []).length) {
        blocos.push(`<div class="alert alert-danger py-2 px-2 mb-2 small"><b>Falta permissão para:</b><ul class="mb-0 pl-3">${p.permissoes_faltando.map((x) => `<li>${escapar(x.acao)} (${escapar(x.codigo)} - ${escapar(x.nome)})</li>`).join("")}</ul></div>`);
    }
    if (p.credito && p.credito.bloqueado) {
        blocos.push(`<div class="alert alert-danger py-2 px-2 mb-2 small"><b>Venda bloqueada para o cliente:</b><ul class="mb-0 pl-3">${(p.credito.motivos || []).map((m) => `<li>${escapar(m)}</li>`).join("")}</ul>${p.credito.pode_liberar ? "Você pode liberar ao salvar (031.08)." : "Peça a liberação a quem tem a permissão 031.08."}</div>`);
    }
    if ((p.avisos || []).length) blocos.push(`<div class="alert alert-light border py-2 px-2 mb-0 small"><b>Confira:</b><ul class="mb-0 pl-3">${p.avisos.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul></div>`);
    $("#ns_previa_problemas").html(blocos.join(""));
    const tipoNota = p.tipo ? `Nota de ${p.tipo.nome}` : "Nota";
    const numero = p.numero && p.numero.numero ? ` nº ${p.numero.numero}` : "";
    $("#ns_previa_situacao").text(p.pode_gravar ? `${tipoNota}${numero}: pronta para salvar.` : `${tipoNota}${numero}: confira os pontos abaixo.`);
}

/* ---------- gravação ---------- */

function pendenciasLocais() {
    const p = [];
    if (!estado.filial) p.push({ texto: "Escolha a empresa.", campo: "#ns_filial" });
    if (!estado.transacao) p.push({ texto: "Escolha a transação.", campo: "#ns_transacao" });
    else {
        if (!estado.serie) p.push({ texto: "Escolha a série da nota.", campo: "#ns_serie" });
        else if (estado.serie.numero_obrigatorio && !(Number(textoCampo("#ns_numero")) > 0)) p.push({ texto: "Informe o número da nota (a série é de numeração digitada).", campo: "#ns_numero" });
        if (!estado.destinatario) p.push({ texto: `Escolha o ${estado.transacao.cli_for === "F" ? "fornecedor" : "cliente"}.`, campo: "#ns_destinatario" });
        if (!estado.produtos.length && !estado.servicos.length) p.push({ texto: "Inclua pelo menos um produto ou serviço.", campo: estado.transacao.produtos ? "#ns_produto_incluir" : "#ns_servico_incluir" });
        if (estado.transacao.tipo === "D" && !estado.notaDevolvida) p.push({ texto: "Escolha a nota de origem (a nota que está sendo devolvida).", campo: "#ns_nota_devolvida" });
        if (estado.transacao.gera_financeiro && estado.destinatario && !Array.isArray(estado.parcelas) && !Number($("#ns_forma").val())) {
            p.push({ texto: `Escolha a forma de pagamento ou digite as parcelas ${estado.destinatario.tipo === "F" ? "a pagar" : "a receber"} (em "Editar parcelas").`, campo: "#ns_forma" });
        }
        if ((estado.transacao.tipo === "L" || estado.transacao.referenciar) && !estado.referenciadas.length) {
            p.push({ texto: "Inclua a nota referenciada (em \"Notas referenciadas\").", campo: "#ns_referenciada_incluir" });
        }
    }
    if (estado.destinatario && estado.destinatario.uf === "EX") {
        if (!textoCampo("#ns_local_embarque")) p.push({ texto: "Exportação: informe o local de embarque.", campo: "#ns_local_embarque" });
        if (!$("#ns_uf_embarque").val()) p.push({ texto: "Exportação: informe a UF de embarque.", campo: "#ns_uf_embarque" });
    }
    return [...p, ...pendenciasItens(), ...pendenciasParcelas()];
}

async function salvar(liberarCredito = false) {
    if (estado.gravando) return;
    const pend = pendenciasLocais();
    if (pend.length) {
        if (pend.some((x) => String(x.campo || "").startsWith("#ns_referenciada"))) $("#ns_secao_referenciadas").collapse("show");
        return listarPendencias("Confira antes de salvar", pend);
    }
    const corpo = montarCorpo();
    if (liberarCredito) corpo.liberar_credito = true;
    estado.gravando = true;
    const $b = $("#ns_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando…');
    const r = await api_requisicao("POST", "/faturamentos/saida", corpo);
    estado.gravando = false;
    $b.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (r.ok) {
        estado.alterado = false;
        return concluido(r.dados || {});
    }
    const d = r.dados || {};
    if (r.status === 409 && d.codigo === "credito") return bloqueioCredito(d);
    if (r.status === 409) {
        await Swal.fire({ icon: "warning", title: "Número já usado", text: d.message || r.mensagem || "Este número já existe na série." });
        if (estado.serie && estado.serie.numero_editavel) $("#ns_numero").trigger("focus").trigger("select");
        return;
    }
    if (r.status === 422 && Array.isArray(d.erros) && d.erros.length) return listarPendencias("Corrija antes de salvar", d.erros, "Nada foi gravado. Os dados continuam na tela.");
    if (r.status === 403) {
        const perm = d.permissao || {};
        return Swal.fire({
            icon: "error", title: "Acesso Negado",
            html: `${escapar(d.message || "Você não tem permissão para esta ação.")}${perm.caminho ? `<p class="small text-left mt-3 mb-0"><b>Solicite a um supervisor a liberação no caminho:</b><br>${perm.caminho} &gt; Marcar ${escapar(perm.nome || "")} (${escapar(perm.codigo || "")})</p>` : ""}`,
            confirmButtonColor: "#758da6", confirmButtonText: "Entendi",
        });
    }
    return avisarErroApi(r, "Não foi possível salvar a nota");
}

/** Venda bloqueada para o cliente: mostra os motivos; quem pode liberar (031.08 ou supervisor) libera e grava. */
async function bloqueioCredito(d) {
    const motivos = (d.motivos || []).map((m) => `<li>${escapar(m)}</li>`).join("");
    const caminho = d.permissao && d.permissao.caminho
        ? `<p class="small text-left mt-3 mb-0"><b>Para liberar, peça a um supervisor a permissão no caminho:</b><br>${d.permissao.caminho} &gt; Marcar ${escapar(d.permissao.nome || "Liberar venda")} (${escapar(d.permissao.codigo || "031.08")})</p>` : "";
    const resposta = await Swal.fire({
        icon: "warning", title: "Venda bloqueada para este cliente",
        html: `<ul class="text-left mb-0">${motivos}</ul>${d.pode_liberar ? '<p class="small text-left mt-3 mb-0">Você pode liberar a venda desta nota: a liberação fica registrada no histórico.</p>' : caminho}`,
        showCancelButton: !!d.pode_liberar,
        confirmButtonText: d.pode_liberar ? "Liberar e salvar" : "Entendi",
        confirmButtonColor: d.pode_liberar ? "#d97706" : "#758da6",
        cancelButtonText: "Voltar", focusCancel: !!d.pode_liberar,
    });
    if (resposta.isConfirmed && d.pode_liberar) return salvar(true);
}

const abrirNota = (nota) => { window.location.href = `${window.base_url}/financial/billings/view/${encodeURIComponent(nota)}`; };

/**
 * Atalho para as comissões da nota: o Gerenciador de comissões (que edita por item) em outra aba, já filtrado pela nota. O
 * número só filtra com os dados restritos (072.04); o cliente vale sempre. Sem a 072.01, o aviso aparece na própria janela.
 */
function abrirComissoes(d) {
    const aviso = avisoPermissao("comissoes");
    if (aviso) return $("#ns_comissoes_aviso").html(aviso).removeClass("d-none");
    const cliente = estado.destinatario;
    try {
        sessionStorage.setItem("comissoes_filtros", JSON.stringify({ filial: String(estado.filial), faturamento: String(d.numero), data_inicial: "", data_final: "" }));
        sessionStorage.setItem("comissoes_filtro_avancado", JSON.stringify({ aplicado: condicaoEm("cliente", cliente.codigo, cliente.texto), carregado: null }));
    } catch (e) { /* armazenamento indisponível: abre sem o filtro */ }
    // Sem noopener: a aba nova recebe uma cópia do sessionStorage, com o filtro
    window.open(`${window.base_url}/sales/commissions`, "_blank");
}

/** Nota gravada: resumo, avisos, atalho às comissões e "Transmitir agora" (automático quando a transação manda). */
async function concluido(d) {
    const titulos = Array.isArray(d.titulos) ? d.titulos : [];
    const avisos = Array.isArray(d.avisos) ? d.avisos : [];
    const fiscal = d.serie && ["55", "99"].includes(String(d.serie.modelo));
    const comissoes = Number(d.comissoes) || 0;
    const didOpen = () => $("#ns_ver_comissoes").on("click", () => abrirComissoes(d));
    const html = `
        <p class="mb-2">Nota <b>${escapar(d.serie ? d.serie.nome : "")}-${escapar(d.numero)}</b> gravada, total <b>${reais(d.total)}</b>.</p>
        ${titulos.length ? `<p class="small text-left mb-2">${titulos.length} título(s): ${titulos.map((t) => `${escapar(t.documento || "")} ${reais(t.valor)}${t.responsavel ? " (responsável)" : ""}`).join("; ")}.</p>` : ""}
        ${comissoes ? `<p class="mb-2"><button type="button" class="btn btn-sm btn-outline-secondary" id="ns_ver_comissoes"><i class="fas fa-percentage mr-1"></i> ${comissoes === 1 ? "Ver a comissão gerada" : `Ver as ${comissoes} comissões geradas`}</button></p>
            <div class="alert alert-warning small text-left d-none" id="ns_comissoes_aviso"></div>` : ""}
        ${avisos.length ? `<div class="text-left small"><b>Confira:</b><ul class="mb-0">${avisos.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul></div>` : ""}`;
    if (fiscal && d.transmitir_automatico) {
        await Swal.fire({ icon: "success", title: "Nota gravada", html, didOpen, confirmButtonText: "Transmitir", allowOutsideClick: false });
        return transmitir(d.nota);
    }
    const r = await Swal.fire({
        icon: avisos.length ? "warning" : "success", title: "Nota gravada", html, didOpen,
        showDenyButton: true, showCancelButton: !!fiscal, allowOutsideClick: false,
        confirmButtonText: fiscal ? "Transmitir agora" : "Abrir a nota",
        denyButtonText: fiscal ? "Abrir a nota" : "Nova nota",
        cancelButtonText: "Nova nota",
        confirmButtonColor: "#375265", denyButtonColor: "#6c757d",
    });
    if (r.isConfirmed && fiscal) return transmitir(d.nota);
    await oferecerGnre([d.nota]);
    if ((r.isConfirmed && !fiscal) || (r.isDenied && fiscal)) return abrirNota(d.nota);
    window.location.reload();
}

/** Transmite pelo mesmo caminho do Gerenciador de faturamentos (POST /faturamentos/transmitir, 033.20). */
async function transmitir(nota) {
    if (semPermissao("transmitir")) return abrirNota(nota);
    Swal.fire({ title: "Transmitindo a nota…", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    const r = await api_requisicao("POST", "/faturamentos/transmitir", { nota_fiscal_id: nota, xml: false, pdf: false, email: false });
    if (!r.ok) {
        await avisarErroApi(r, "Não foi possível transmitir a nota");
        return abrirNota(nota);
    }
    const resposta = r.dados || {};
    if (resposta.erro) {
        await Swal.fire({ icon: "error", title: "A nota não foi autorizada", html: `${escapar(resposta.mensagem || "")}<p class="small mt-2 mb-0">A nota continua gravada: corrija e transmita de novo pelo Gerenciador de faturamentos.</p>`, confirmButtonText: "Abrir a nota" });
        return abrirNota(nota);
    }
    await Swal.fire({ icon: "success", title: "Nota transmitida", confirmButtonText: "Continuar" });
    await oferecerGnre([nota]);
    abrirNota(nota);
}

/* ---------- ligação ---------- */

async function trocarEmpresa() {
    const nova = Number($("#ns_filial").val()) || 0;
    if (estado.produtos.length || estado.servicos.length) {
        const c = await Swal.fire({ icon: "question", title: "Trocar a empresa?", text: "A transação, a série e os itens serão limpos, como no desktop.", showCancelButton: true, confirmButtonText: "Trocar", cancelButtonText: "Voltar" });
        if (!c.isConfirmed) { $("#ns_filial").val(estado.filial); return; }
    }
    estado.transacao = null;
    estado.produtos = [];
    estado.servicos = [];
    estado.parcelas = null;
    estado.referenciadas = [];
    limparDestinatario();
    $("#ns_uf_embarque").val("");
    await carregarOpcoes(nova);
    aplicarTransacao();
    desenharReferenciadas();
    mudou();
}

function ligar() {
    $("#ns_filial").on("change", trocarEmpresa);
    $("#ns_subtrair_iss").on("change", () => mudou());
    $("#ns_transacao").on("change", function () {
        estado.transacao = estado.opcoes ? estado.opcoes.transacoes.find((t) => t.codigo === Number(this.value)) || null : null;
        estado.parcelas = null;
        aplicarTransacao();
        mudou();
    });
    $("#ns_serie").on("change", () => { escolherSerie(); mudou(); });
    $(".nota-saida").on("click", ".ns-buscar, .ns-busca", function () {
        const f = BUSCAS[$(this).data("busca")];
        if (f) f();
    });
    $("#ns_data_emissao").on("change", function () {
        if (this.value && this.value !== hoje() && semPermissao("data")) { this.value = hoje(); return; }
        mudou();
    });
    $("#ns_tabela").on("change", function () {
        if (this.value && semPermissao("tabela")) { this.value = ""; return; }
        reprecificar();
        mudou();
    });
    // saida/financeiro.js confere as permissões antes (pode voltar a forma anterior); aqui só marca se saiu do padrão
    $("#ns_forma").on("change", function () {
        formaTocada = (Number(this.value) || 0) !== (Number(estado.destinatario && estado.destinatario.forma) || 0);
        reprecificar();
    });
    $("#ns_adicional").on("change", function () {
        const v = lerNum(this.value);
        if (v > 0 && semPermissao("adicional")) { this.value = "0,00"; return; }
        this.value = fmt(Number.isFinite(v) ? v : 0);
        mudou();
    });
    $("#ns_numero").on("input", () => mudou());
    $("#ns_setor, #ns_consumidor_final, #ns_presenca, #ns_frete, #ns_uf_placa, #ns_uf_embarque, #ns_moeda").on("change", () => mudou());
    $("#ns_valor_frete, #ns_valor_seguro, #ns_desconto_geral, #ns_vol_quantidade, #ns_vol_peso_bruto, #ns_vol_peso_liquido, #ns_moeda_indice").on("input", () => mudou());
    $("#ns_valor_frete, #ns_valor_seguro, #ns_desconto_geral").on("blur", function () { const v = lerNum(this.value); this.value = fmt(Number.isFinite(v) && v >= 0 ? v : 0); });
    $("#ns_placa, #ns_rntc, #ns_local_embarque, #ns_vol_especie, #ns_vol_marca, #ns_vol_numero, #ns_observacoes, #ns_dados_adicionais").on("input", () => mudou({ previa: false }));
    $("#ns_local_embarque").on("change", () => mudou());
    $("#ns_salvar").on("click", () => salvar(false));
    $("#ns_cancelar").on("click", async function (e) {
        if (!estado.alterado) return;
        e.preventDefault();
        const c = await Swal.fire({ icon: "question", title: "Sair sem salvar?", text: "A nota ainda não foi gravada; o que foi digitado será perdido.", showCancelButton: true, confirmButtonText: "Sair", cancelButtonText: "Continuar aqui" });
        if (c.isConfirmed) { estado.alterado = false; window.location.href = this.href; }
    });
    window.addEventListener("beforeunload", (e) => {
        if (!estado.alterado) return;
        e.preventDefault();
        e.returnValue = "";
    });
}

async function iniciar() {
    aoMudar(agendarPrevia);
    iniciarItens();
    iniciarLote();
    iniciarFinanceiro();
    iniciarOutrasDespesas({ aoMudar: () => mudou() });
    ligar();
    await carregarListas();
    if (!(await carregarOpcoes())) return;
    aplicarTransacao();
    desenharVendedores();
    desenharReferenciadas();
    estado.alterado = false;
}

iniciar();
