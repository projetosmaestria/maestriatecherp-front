import { abrirBusca } from "../../../helpers/modal_busca.js";
import { configBuscaNota } from "../../../helpers/buscas/nota.js";
import { configBuscaCte } from "../../../helpers/buscas/cte.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, moeda } from "../../../helpers/acoes_registro.js";
import { criarLista } from "./listas.js";

/*
 * Documentos referenciados do MDF-e (aba "Notas Referenciadas" do desktop): NF-e e CT-e próprios escolhidos nas buscas
 * (vários de uma vez, como a seleção de CT-e do desktop) ou chave de documento de terceiro. Ao incluir ou remover, a
 * carga é recalculada pelos documentos próprios (VerPesoBruto do desktop) e o produto predominante é sugerido quando
 * está vazio (VerProdutoPredominante). O tipo do documento vem do modelo da chave (55 NF-e, 57 CT-e).
 */

const MODELOS = { 55: "NFE", 57: "CTE" };
const NOMES = { NFE: "NF-e", CTE: "CT-e" };
// Tipo de emitente → documento aceito (1 só CT-e; 2 e 3 só NF-e, como a transmissão)
const DO_EMITENTE = { 1: "CTE", 2: "NFE", 3: "NFE" };
const digitos = (v) => String(v || "").replace(/\D/g, "");
const chaveFormatada = (c) => String(c || "").replace(/(\d{4})(?=\d)/g, "$1 ");

/** Chave de acesso com 44 dígitos e dígito verificador (módulo 11). */
export function chaveValida(chave) {
    if (!/^\d{44}$/.test(chave)) return false;
    let soma = 0;
    let peso = 2;
    for (let i = 42; i >= 0; i--) {
        soma += Number(chave[i]) * peso;
        peso = peso === 9 ? 2 : peso + 1;
    }
    const resto = soma % 11;
    return (resto < 2 ? 0 : 11 - resto) === Number(chave[43]);
}

/**
 * @param {object} o { filial: () => número, emitente: () => "1"|"2"|"3", aoMudar(), aoRecalcular({ valor, peso, produtos }) }
 */
export function criarDocumentos({ filial, emitente, aoMudar, aoRecalcular }) {
    // Dados de cada documento próprio (valor, peso, produto) para os totais da carga: chave → dados
    const dados = new Map();
    const lista = criarLista({
        container: "#lista_documentos",
        vazio: "Nenhum documento. Adicione as NF-e ou os CT-e transportados.",
        chave: (d) => d.chave,
        aoMudar: () => {
            resumo();
            recalcular();
            aoMudar();
        },
        colunas: [
            { titulo: "Documento", valor: (d) => `<span class="badge badge-light border">${NOMES[d.tipo] || d.tipo}</span> ${d.numero ? `nº ${escapar(d.numero)}${d.serie ? `/${escapar(d.serie)}` : ""}` : ""}` },
            { titulo: "Cliente/tomador", valor: (d) => escapar(d.nome || (d.codigo ? "" : "Documento de terceiro")) },
            { titulo: "Total", classe: "text-right text-nowrap", valor: (d) => (d.total ? moeda(d.total) : "") },
            { titulo: "Chave de acesso", valor: (d) => `<span class="text-monospace small text-break">${escapar(chaveFormatada(d.chave))}</span>` },
        ],
    });

    function resumo() {
        const itens = lista.itens();
        const nfe = itens.filter((d) => d.tipo === "NFE").length;
        const cte = itens.filter((d) => d.tipo === "CTE").length;
        $("#resumo_documentos").text(itens.length ? `${nfe} NF-e e ${cte} CT-e referenciados. Os totais são somados dos documentos emitidos pela empresa; confira os de terceiros.` : "");
    }

    /** Soma valor e peso dos documentos próprios já lidos (VerPesoBruto). */
    function recalcular() {
        const proprios = lista.itens().filter((d) => d.codigo && dados.has(d.chave)).map((d) => dados.get(d.chave));
        aoRecalcular({
            valor: proprios.reduce((s, d) => s + (Number(d.valor) || 0), 0),
            peso: proprios.reduce((s, d) => s + (Number(d.peso) || 0), 0),
            produtos: [...new Set(proprios.map((d) => String(d.produto || "").trim()).filter(Boolean))],
        });
    }

    async function lerProprio(tipo, codigo) {
        const r = await api_requisicao("GET", `/mdfe/cadastro/documento?filial=${encodeURIComponent(filial())}&tipo=${tipo}&codigo=${encodeURIComponent(codigo)}`);
        if (!r.ok) return { erro: r };
        dados.set(r.dados.chave, r.dados);
        return { doc: r.dados };
    }

    function conferirEmitente(tipo) {
        const esperado = DO_EMITENTE[emitente()];
        if (esperado && esperado !== tipo) {
            toastr["warning"](`Com o tipo de emitente escolhido, o MDF-e só pode ter ${NOMES[esperado]}.`);
            return false;
        }
        return true;
    }

    async function adicionarProprios(tipo, registros) {
        const falhas = [];
        for (const r of registros) {
            const { doc, erro } = await lerProprio(tipo, tipo === "CTE" ? r.id : r.codigo);
            if (erro) {
                falhas.push(erro.mensagem || `Documento ${r.numero || r.numero_nf || ""} não pôde ser lido.`);
                continue;
            }
            if (!lista.adicionar({ tipo, codigo: doc.codigo, chave: doc.chave, numero: doc.numero, serie: doc.serie, nome: doc.nome, total: doc.total })) {
                falhas.push(`${NOMES[tipo]} ${doc.numero} já está na lista.`);
            }
        }
        if (falhas.length) {
            Swal.fire({ icon: "warning", title: "Alguns documentos não entraram", html: `<ul class="text-left mb-0">${falhas.map((f) => `<li>${escapar(f.replace(/<[^>]+>/g, " "))}</li>`).join("")}</ul>` });
        }
        return true;
    }

    function abrir(tipo) {
        if (!filial()) {
            toastr["warning"]("Escolha a empresa antes dos documentos.");
            return;
        }
        if (!conferirEmitente(tipo)) return;
        const config = tipo === "CTE"
            ? configBuscaCte({ titulo: "Adicionar CT-e", params: { empresa: filial() } })
            : configBuscaNota({ titulo: "Adicionar NF-e", params: { filial: filial(), situacao_nfe: "A" } });
        abrirBusca({
            ...config,
            aoSelecionar: (r) => adicionarProprios(tipo, [r]),
            multiplo: { rotulo: "Adicionar os marcados", resumo: (m) => `${m.length} marcado(s)`, aoConfirmar: (m) => adicionarProprios(tipo, m) },
        });
    }

    function adicionarChave() {
        const chave = digitos($("#doc_chave").val());
        const tipo = MODELOS[chave.slice(20, 22)];
        if (!chaveValida(chave)) {
            $("#doc_chave").addClass("is-invalid");
            toastr["warning"]("Chave de acesso inválida: confira os 44 dígitos.");
            return;
        }
        if (!tipo) {
            $("#doc_chave").addClass("is-invalid");
            toastr["warning"]("A chave não é de NF-e (modelo 55) nem de CT-e (modelo 57).");
            return;
        }
        $("#doc_chave").removeClass("is-invalid");
        if (!conferirEmitente(tipo)) return;
        if (!lista.adicionar({ tipo, codigo: 0, chave, numero: Number(chave.slice(25, 34)), serie: String(Number(chave.slice(22, 25))), nome: "" })) {
            toastr["info"]("Este documento já está na lista.");
            return;
        }
        $("#doc_chave").val("").trigger("focus");
    }

    /** Relê os documentos próprios (valor, peso e produto) e recalcula a carga. */
    async function recalcularPelosDocumentos() {
        const proprios = lista.itens().filter((d) => d.codigo);
        if (!proprios.length) {
            toastr["info"]("Nenhum documento emitido pela empresa para somar: informe o valor e o peso da carga.");
            return;
        }
        for (const d of proprios) if (!dados.has(d.chave)) await lerProprio(d.tipo, d.codigo);
        recalcular();
    }

    $("#btn_doc_nfe").on("click", () => abrir("NFE"));
    $("#btn_doc_cte").on("click", () => abrir("CTE"));
    $("#btn_doc_chave").on("click", adicionarChave);
    $("#doc_chave").on("keydown", (e) => {
        if (e.key === "Enter") {
            e.preventDefault();
            adicionarChave();
        }
    });
    $("#btn_recalcular").on("click", recalcularPelosDocumentos);

    return {
        itens: () => lista.itens().map(({ tipo, codigo, chave }) => ({ tipo, codigo, chave })),
        definir: (itens) => {
            lista.definir(itens);
            resumo();
        },
        /** Avisa na ajuda quais documentos o tipo de emitente aceita. */
        emitenteMudou() {
            const esperado = DO_EMITENTE[emitente()];
            $("#btn_doc_nfe").prop("disabled", esperado === "CTE");
            $("#btn_doc_cte").prop("disabled", esperado === "NFE");
            $("#ajuda_documentos").text(esperado ? `Este tipo de emitente aceita só ${NOMES[esperado]}.` : "");
            const errados = lista.itens().filter((d) => esperado && d.tipo !== esperado);
            if (errados.length) toastr["warning"](`Há ${errados.length} documento(s) que não valem para este tipo de emitente: remova-os.`);
        },
        avisarErro: (r, titulo) => avisarErroApi(r, titulo),
    };
}
