import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { escapar, base } from "../../../helpers/acoes_registro.js";
import { iniciarAplicacao, coletarAplicacao, prioridadeAtual, problemasAplicacao } from "./produtos.js";
import { menuAcoes, ligarAcoes } from "../utils/acoes.js";
import { seloPrioridade, textoValidade } from "../utils/listagem.js";

/*
 * Regra de desconto (Nova, Alterar e Ver), como o TFrmCadastroRegraDesconto do desktop: desconto (percentual ou
 * valor), quantidade de produtos (acima de / a cada), em quais itens aplicar, validade, produtos (form/produtos.js) e
 * empresas. Nova com ?copiar= parte de outra regra (o "Copiar..." do desktop).
 */

let alterado = false;
let registro = null;
const tela = () => $(".tela").first();
const leitura = () => tela().data("modo") === "view";
const marcarAlterado = () => { alterado = true; atualizarPrioridade(); };
const num = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const lerNumero = (v) => {
    const t = String(v ?? "").trim();
    if (!t) return 0;
    const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
    return Number.isFinite(n) ? n : NaN;
};
const TEXTO_PRIORIDADE = {
    1: "Prioridade 1: específica. O PDV confere antes das condicionais e das gerais.",
    2: "Prioridade 2: condicional. Vale quando nenhuma regra específica se aplica ao produto.",
    3: "Prioridade 3: geral. Vale quando nenhuma regra específica ou condicional se aplica ao produto.",
    4: "Não aplicável: a regra fica cadastrada, mas o PDV não dá este desconto.",
};

function atualizarPrioridade() {
    if (!$("#aplicacao_produto").length) return;
    const p = prioridadeAtual();
    $("#ajuda_prioridade").html(`${seloPrioridade(p)} ${escapar(TEXTO_PRIORIDADE[p])}`);
}

/** Rótulos e ajudas que mudam com o tipo de desconto, a quantidade e a validade. */
function atualizarDependentes() {
    const valor = $("#tipo_desconto").val() === "VALOR";
    $("#rotulo_valor").text(valor ? "Desconto (R$)" : "Desconto (%)");
    const qtd = parseInt($("#quantidade").val(), 10) || 0;
    $("#ajuda_quantidade").text($("#tipo_quantidade").val() === "CADA"
        ? `O desconto vale quando a venda tem ${qtd || "N"} ou mais unidades do produto.`
        : qtd ? `O desconto vale quando a venda tem mais de ${qtd} unidade(s) do produto.` : "Com 0, o desconto vale para qualquer quantidade.");
    const definida = $("#validade").val() === "DEFINIDA";
    $("#data_validade").toggle(definida).prop("disabled", leitura() || !definida);
    $("#ajuda_validade").text(definida ? "O desconto vale até esta data (inclusive)." : "Sem data, o desconto vale até a regra ser alterada.");
}

function preencher(d, { copia = false } = {}) {
    $("#descricao").val(copia ? `${d.descricao || ""} (cópia)`.slice(0, 100) : d.descricao || "");
    $("#tipo_desconto").val(d.tipo_desconto === "VALOR" ? "VALOR" : "PERCENTUAL");
    $("#valor_desconto").val(num(d.valor_desconto));
    $("#tipo_quantidade").val(d.tipo_quantidade === "CADA" ? "CADA" : "ACIMA");
    $("#quantidade").val(d.quantidade || 0);
    $("#aplicar_produtos").val(d.aplicar_produtos === "ULTIMO" ? "ULTIMO" : "TODOS");
    $("#validade").val(d.validade === "DEFINIDA" ? "DEFINIDA" : "INDEFINIDA");
    $("#data_validade").val(d.data_validade || "");
    if (copia) return;
    $("#titulo_codigo").text(`nº ${d.codigo}`);
    $("#selos_regra").html(`<span class="badge badge-light border">${escapar(d.texto_desconto)}</span> <span class="badge badge-light border">${textoValidade(d.situacao_validade)}</span>`);
}

function coletar() {
    return {
        descricao: $("#descricao").val().trim(), tipo_desconto: $("#tipo_desconto").val(), valor_desconto: $("#valor_desconto").val(),
        tipo_quantidade: $("#tipo_quantidade").val(), quantidade: $("#quantidade").val().trim(), aplicar_produtos: $("#aplicar_produtos").val(),
        validade: $("#validade").val(), data_validade: $("#data_validade").val(), ...coletarAplicacao(),
    };
}

function validar(d) {
    $(".is-invalid").removeClass("is-invalid");
    const p = [];
    if (!d.descricao) p.push(["#descricao", "Informe a descrição."]);
    const valor = lerNumero(d.valor_desconto);
    if (!Number.isFinite(valor) || valor <= 0) p.push(["#valor_desconto", "Informe o desconto, maior que zero."]);
    else if (d.tipo_desconto === "PERCENTUAL" && valor > 100) p.push(["#valor_desconto", "O desconto percentual vai até 100%."]);
    if (d.quantidade !== "" && !/^\d{1,3}$/.test(d.quantidade)) p.push(["#quantidade", "A quantidade é um número inteiro de 0 a 999."]);
    else if (d.tipo_quantidade === "CADA" && !(Number(d.quantidade) >= 1)) p.push(["#quantidade", 'Com "a cada", informe a quantidade (pelo menos 1).']);
    if (d.validade === "DEFINIDA" && !d.data_validade) p.push(["#data_validade", "Informe a data de validade."]);
    problemasAplicacao().forEach((x) => p.push([x.alvo, x.texto]));
    if (!p.length) return true;
    p.forEach(([c]) => $(c).first().addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise a regra", html: `<ul class="text-left mb-0">${p.map(([, t]) => `<li>${escapar(t)}</li>`).join("")}</ul>` }).then(() => {
        const el = $(p[0][0]).first();
        if (el.length) { el[0].scrollIntoView({ behavior: "smooth", block: "center" }); el.trigger("focus"); }
    });
    return false;
}

async function salvar(modo) {
    const d = coletar();
    if (!validar(d)) return;
    const $b = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');
    const r = modo === "edit" ? await api_requisicao("PUT", `/regra_desconto/${tela().data("id")}`, d) : await api_requisicao("POST", "/regra_desconto/", d);
    $b.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (!r.ok) {
        // Equivalente a outra regra: mostra qual e oferece abri-la em outra aba
        if (r.status === 409 && r.dados && r.dados.conflito) {
            const ok = await Swal.fire({
                icon: "warning", title: "Já existe uma regra equivalente", text: r.mensagem || (r.dados && r.dados.message),
                showCancelButton: true, confirmButtonText: "Ver a outra regra", cancelButtonText: "Voltar e ajustar", confirmButtonColor: "#375265",
            });
            if (ok.isConfirmed) window.open(`${base()}/general/discount_rules/view/${r.dados.conflito}`, "_blank");
            return;
        }
        return avisarErroApi(r, "Não foi possível gravar a regra");
    }
    alterado = false;
    toastr["success"](r.dados.message, "Sucesso");
    setTimeout(() => (location.href = `${base()}/general/discount_rules/view/${r.dados.codigo}`), 700);
}

/** "Copiar de outra regra" (o "Copiar..." do desktop): escolhe a regra e reabre a nova a partir dela. */
function copiarDeOutra() {
    abrirBusca({
        titulo: "Copiar de outra regra", endpoint: "/regra_desconto/", placeholder: "Descrição ou código",
        item: (r) => ({ codigo: r.codigo, titulo: r.descricao || "(sem descrição)", subtitulo: `${r.texto_desconto} · ${r.texto_quantidade.toLowerCase()} · produtos: ${r.produtos.texto}` }),
        aoSelecionar: async (r) => {
            if (alterado) {
                const ok = await Swal.fire({ icon: "question", title: "Copiar de outra regra", text: "O que você já preencheu será substituído. Continuar?", showCancelButton: true, confirmButtonText: "Copiar", cancelButtonText: "Voltar", confirmButtonColor: "#375265" });
                if (!ok.isConfirmed) return;
            }
            alterado = false;
            location.href = `${base()}/general/discount_rules/create?copiar=${r.codigo}`;
        },
    });
}

export function iniciarFormulario(modo) {
    $(async function () {
        const meta = await api_get("/regra_desconto/filtros").catch(() => null);
        if (!meta || !meta.listas) {
            await Swal.fire({ icon: "error", title: "Não foi possível abrir a regra", text: "Verifique a conexão e tente de novo." });
            location.href = `${base()}/general/discount_rules`;
            return;
        }
        let dados = null;
        if (modo !== "create") {
            const r = await api_requisicao("GET", `/regra_desconto/${tela().data("id")}`);
            if (!r.ok || !r.dados) {
                await avisarErroApi(r.status ? r : { status: 404, mensagem: "Regra de desconto não encontrada." }, "Regra não disponível");
                location.href = `${base()}/general/discount_rules`;
                return;
            }
            registro = r.dados;
            dados = registro;
            preencher(registro);
            iniciarHistorico({ tabela: "regras_desconto", registroId: registro.historico_id });
        } else {
            const copiar = Number(tela().data("copiar")) || 0;
            const origem = copiar ? await api_requisicao("GET", `/regra_desconto/${copiar}`) : null;
            if (origem && origem.ok) {
                dados = origem.dados;
                preencher(dados, { copia: true });
                toastr["info"](`Copiado da regra ${dados.codigo}. Ajuste a regra: duas regras não podem ser equivalentes.`);
            }
        }
        await iniciarAplicacao({ meta, dados, modo, aoAlterar: marcarAlterado });
        atualizarDependentes();
        atualizarPrioridade();
        if (window.iniciarSegmentos) window.iniciarSegmentos(document.querySelector("#form-cadastro"));

        if (modo === "view") {
            $("#menu_regra").html(menuAcoes(registro));
            ligarAcoes({ registro: () => registro, aoConcluir: () => { location.href = `${base()}/general/discount_rules`; } });
            return;
        }
        $("#tipo_desconto, #tipo_quantidade, #quantidade, #validade").on("change input", atualizarDependentes);
        $("#quantidade").on("input", function () { $(this).val($(this).val().replace(/\D/g, "").slice(0, 3)); });
        $("#valor_desconto").on("blur", function () {
            const v = lerNumero($(this).val());
            if (String($(this).val()).trim() && Number.isFinite(v)) $(this).val(num(v));
        });
        $("#btn_copiar_regra").on("click", copiarDeOutra);
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("input change", "input, select, textarea", marcarAlterado);
        window.addEventListener("beforeunload", (e) => { if (!alterado) return; e.preventDefault(); e.returnValue = ""; });
        alterado = modo === "create" && Number(tela().data("copiar")) > 0;
        $("#descricao").trigger("focus");
    });
}
