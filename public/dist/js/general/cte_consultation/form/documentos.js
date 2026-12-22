import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { configBuscaNota } from "../../../helpers/buscas/nota.js";
import { documento as cpfCnpj } from "../../../helpers/buscas/cliente.js";
import { escapar, moeda, dataBr } from "../../../helpers/acoes_registro.js";
import { criarLista } from "../../../sales/mdfe/form/listas.js";
import { chaveValida } from "../../../sales/mdfe/form/documentos.js";
import { digitos, hoje, lerNumero } from "./numeros.js";

/*
 * Documentos transportados: notas de saída do Maestria ERP (uma ou várias), XML da NF-e (um ou vários arquivos) ou digitados. A nota
 * e o XML trazem também as partes, o percurso e a carga, entregues à tela em aoOrigem; ao remover, aoRemover devolve a carga
 * do documento para ser descontada.
 */
const chaveFormatada = (c) => String(c || "").replace(/(\d{4})(?=\d)/g, "$1 ");
const NOMES = { NFE: "NF-e", OUT: "Outro" };
const identidade = (d) => d.chave || `${d.tipo}|${d.numero}|${(d.emissor || {}).cnpj || ""}`;

export function criarDocumentos({ tipos, limite, somenteLeitura = false, aoMudar, aoOrigem, aoRemover }) {
    const cargas = new Map();
    let anteriores = [];
    let lista = null;

    lista = criarLista({
        container: "#lista_documentos", vazio: "Nenhum documento. Inclua ao menos um.", chave: identidade, somenteLeitura: () => somenteLeitura,
        aoMudar: () => {
            const atuais = new Set(lista.itens().map(identidade));
            anteriores.filter((d) => !atuais.has(identidade(d))).forEach((d) => {
                if (cargas.has(identidade(d))) { aoRemover(cargas.get(identidade(d))); cargas.delete(identidade(d)); }
            });
            anteriores = lista.itens();
            aoMudar();
        },
        colunas: [
            { titulo: "Documento", valor: (d) => `<b>${escapar(NOMES[d.tipo] || d.tipo)} ${escapar(d.numero)}</b>${d.data_emissao ? `<div class="grid-subtitulo">${escapar(dataBr(d.data_emissao))}</div>` : ""}` },
            { titulo: "Emissor e chave", valor: (d) => `${escapar(d.emissor.nome || cpfCnpj(d.emissor.cnpj) || "")}${d.chave ? `<div class="small text-muted text-break">${escapar(chaveFormatada(d.chave))}</div>` : ""}` },
            { titulo: "Valor", classe: "text-right text-nowrap", valor: (d) => (d.total ? moeda(d.total) : "—") },
        ],
    });

    /** Inclui o documento lido (nota ou XML) e passa os dados dele à tela. */
    function incluirOrigem(o, avisos) {
        if (lista.itens().length >= limite) { avisos.push(`São aceitos até ${limite} documentos: o ${o.documento.numero} não entrou.`); return; }
        const primeiro = !lista.itens().length;
        cargas.set(identidade(o.documento), o.carga);
        if (!lista.adicionar(o.documento)) { avisos.push(`O documento ${o.documento.numero} já está na lista.`); return; }
        avisos.push(...o.avisos);
        avisos.push(...aoOrigem(o, primeiro));
    }

    function mostrarAvisos(avisos) {
        const unicos = [...new Set(avisos)];
        if (unicos.length) Swal.fire({ icon: "warning", title: "Confira", html: `<ul class="text-left mb-0">${unicos.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul>` });
    }
    const textoErro = (r, padrao) => (r.mensagem ? r.mensagem.replace(/<[^>]+>/g, " ") : padrao);

    async function incluirNotas(notas) {
        const avisos = [];
        for (const n of notas) {
            const r = await api_requisicao("GET", `/consulta_cte/cadastro/nota/${encodeURIComponent(n.codigo)}`);
            if (r.ok) incluirOrigem(r.dados, avisos);
            else avisos.push(textoErro(r, `A nota ${n.numero_nf} não pôde ser lida.`));
        }
        mostrarAvisos(avisos);
        return true;
    }

    async function incluirXml(arquivos) {
        const avisos = [];
        for (const arquivo of arquivos) {
            const r = await api_requisicao("POST", "/consulta_cte/cadastro/xml", { xml: await arquivo.text() });
            if (r.ok) incluirOrigem(r.dados, avisos);
            else avisos.push(`${arquivo.name}: ${textoErro(r, "não foi possível ler o arquivo.")}`);
        }
        mostrarAvisos(avisos);
    }

    function adicionarDigitado() {
        const tipo = $("#doc_tipo").val();
        const nfe = tipo === "NFE";
        const chave = nfe ? digitos($("#doc_chave").val()) : "";
        const total = lerNumero($("#doc_total").val());
        const recusar = (campo, texto) => { $(campo).addClass("is-invalid").trigger("focus"); toastr["warning"](texto); };
        if (nfe && !chaveValida(chave)) return recusar("#doc_chave", "Chave de acesso inválida: confira os 44 dígitos.");
        if (nfe && chave.slice(20, 22) !== "55") return recusar("#doc_chave", "A chave não é de NF-e (modelo 55).");
        if (!nfe && !$("#doc_numero").val().trim()) return recusar("#doc_numero", "Informe o número do documento.");
        if (!(total >= 0)) return recusar("#doc_total", "Valor inválido.");
        const doc = {
            nota: 0, tipo, chave, numero: nfe ? String(Number(chave.slice(25, 34))) : $("#doc_numero").val().trim(), data_emissao: $("#doc_data").val(), total,
            emissor: { nome: "", cnpj: nfe ? chave.slice(6, 20) : "", ie: "", uf: "" },
        };
        if (!lista.adicionar(doc)) return toastr["info"]("Este documento já está na lista.");
        $("#doc_chave, #doc_numero, #doc_total").val("").removeClass("is-invalid");
        return undefined;
    }

    const tipoMudou = () => {
        const nfe = $("#doc_tipo").val() === "NFE";
        $(".doc-nfe").toggleClass("d-none", !nfe);
        $(".doc-outro").toggleClass("d-none", nfe);
    };

    if (!somenteLeitura) {
        $("#doc_tipo").html(tipos.map((t) => `<option value="${escapar(t.valor)}">${escapar(t.texto)}</option>`).join("")).on("change", tipoMudou);
        $("#doc_data").val(hoje());
        tipoMudou();
        $("#btn_doc_adicionar").on("click", adicionarDigitado);
        $("#btn_doc_nota").on("click", () => abrirBusca({
            ...configBuscaNota({ titulo: "Notas transportadas", params: { situacao_nfe: "A" } }),
            aoSelecionar: (n) => incluirNotas([n]),
            multiplo: { rotulo: "Adicionar as marcadas", resumo: (m) => `${m.length} marcada(s)`, aoConfirmar: incluirNotas },
        }));
        $("#btn_doc_xml").on("click", () => $("#arquivo_xml").trigger("click"));
        $("#arquivo_xml").on("change", async function () {
            const arquivos = [...this.files];
            this.value = "";
            await incluirXml(arquivos);
        });
    }

    return {
        itens: lista.itens,
        definir(itens) { lista.definir(itens); anteriores = lista.itens(); },
    };
}
