import { api_requisicao, avisarErroApi } from "./api/requisicao.js";

/*
 * Modelos de documentos (Parâmetros > Modelos de documentos): peças usadas pela tela dos modelos e pelas telas que
 * imprimem com eles (Vendas > Orçamentos e Pedidos; Contratos pode usar o mesmo).
 *
 *   imprimirComModelo(codigo, { tipo })   escolhe o modelo liberado ao usuário (o padrão vem marcado) e, com previsão de viagem, o
 *                               frete junto (CIF) ou separado (FOB); abre o PDF em outra aba
 *                               (GET param/document_models/imprimir → POST /documento_modelo/render + Dompdf).
 *                               tipo: "ordem_producao" quando o código é de uma ordem de produção
 *   previaPdf(modelo)           PDF do modelo em edição (POST param/document_models/pdf → POST /documento_modelo/previa)
 *   baixarArquivoModelo(m)      arquivo .json do modelo (para levar a outra base: "Importar > Arquivo do modelo")
 *   lerArquivoModelo(arquivo)   lê e confere o .json; devolve o modelo ou lança Error com a mensagem
 */

const base = () => window.base_url || "";
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const FORMATO_ARQUIVO = "saxweb-modelo-documento";
// Arquivo importado na listagem, lido pelo cadastro (sessionStorage)
export const CHAVE_ARQUIVO = "modelo_documento_importado";

function abrirAba(url) {
    const aba = window.open(url, "_blank");
    if (!aba) location.href = url;
}

/** Escolhe o modelo e abre o PDF do orçamento/pedido/contrato em outra aba. */
export async function imprimirComModelo(codigo, { tipo = "" } = {}) {
    const doTipo = tipo ? `&tipo=${encodeURIComponent(tipo)}` : "";
    const r = await api_requisicao("GET", `/documento_modelo/disponiveis?registro=${encodeURIComponent(codigo)}${doTipo}`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível imprimir");
    const lista = (r.dados && r.dados.data) || [];
    if (!r.dados.tipo) return Swal.fire({ icon: "info", title: "Sem modelo para este registro", text: r.dados.message || "" });
    if (!lista.length) {
        return Swal.fire({
            icon: "info", title: "Nenhum modelo liberado",
            html: `Não há modelo de <b>${escapar(String(r.dados.tipo_nome || "").toLowerCase())}</b> ativo e liberado para você nesta empresa.<br><br>
                Cadastre em <b>Parâmetros &gt; Modelos de documentos</b> (ou importe o do SAX desktop), ou peça a liberação do modelo a um supervisor.`,
        });
    }
    let modelo = lista[0].codigo;
    // Previsão de viagem (chamado 51693): frete junto com o produto (CIF) ou separado (FOB); começa pela modalidade gravada
    const previsao = r.dados.previsao_viagem;
    let frete = "";
    if (lista.length > 1 || previsao) {
        const opcoes = lista.map((m) => `<option value="${escapar(m.codigo)}"${m === lista[0] ? " selected" : ""}>${escapar(m.descricao)}${m.padrao ? " (padrão)" : ""}${m.filial ? "" : " · todas as empresas"}</option>`).join("");
        const padraoFrete = previsao && previsao.modalidade === "CIF" ? "CIF" : "FOB";
        const escolha = await Swal.fire({
            title: `Imprimir ${escapar(codigo)}`,
            html: `<div class="text-left">
                ${lista.length > 1 ? `<label for="doc_modelo_escolha" class="small font-weight-bold">Modelo</label>
                <select id="doc_modelo_escolha" class="form-control mb-3">${opcoes}</select>` : ""}
                ${previsao ? `<label for="doc_frete_escolha" class="small font-weight-bold">Frete da previsão de viagem</label>
                <select id="doc_frete_escolha" class="form-control">
                    <option value="CIF"${padraoFrete === "CIF" ? " selected" : ""}>CIF: frete junto com o produto</option>
                    <option value="FOB"${padraoFrete === "FOB" ? " selected" : ""}>FOB: frete separado do produto</option>
                </select>
                <div class="ajuda mt-1">CIF: o frete vai no valor unitário dos produtos. FOB: os produtos saem sem o frete e o frete aparece no total. O total do documento é o mesmo.</div>` : ""}
            </div>`,
            showCancelButton: true, confirmButtonText: '<i class="fas fa-file-pdf mr-1"></i> Gerar PDF', cancelButtonText: "Voltar",
            preConfirm: () => ({ modelo: lista.length > 1 ? $("#doc_modelo_escolha").val() : lista[0].codigo, frete: previsao ? $("#doc_frete_escolha").val() : "" }),
        });
        if (!escolha.isConfirmed) return null;
        modelo = escolha.value.modelo;
        frete = escolha.value.frete;
    }
    abrirAba(`${base()}/param/document_models/imprimir?registro=${encodeURIComponent(codigo)}&modelo=${encodeURIComponent(modelo)}${frete ? `&frete=${frete}` : ""}${doTipo}`);
    return modelo;
}

/** Prévia em PDF do modelo em edição: { tipo, conteudo, cabecalho, rodape, pagina, filial, registro? }. */
export function previaPdf(modelo) {
    const $form = $("<form>", { method: "post", action: `${base()}/param/document_models/pdf`, target: "_blank" }).appendTo("body");
    $form.append($("<input>", { type: "hidden", name: "modelo", value: JSON.stringify(modelo) }));
    $form.trigger("submit").remove();
}

/** Arquivo .json do modelo (sem código, empresa e usuários: são da base de origem). */
export function baixarArquivoModelo(m) {
    const conteudo = {
        formato: FORMATO_ARQUIVO, versao: 1, exportado_em: new Date().toISOString(),
        tipo: m.tipo, descricao: m.descricao, conteudo: m.conteudo || "", cabecalho: m.cabecalho || "", rodape: m.rodape || "", pagina: m.pagina || {},
    };
    const blob = new Blob([JSON.stringify(conteudo, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `modelo-${String(m.descricao || "documento").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.json`;
    document.body.appendChild(link);
    link.click();
    setTimeout(() => { URL.revokeObjectURL(link.href); link.remove(); }, 500);
}

export async function lerArquivoModelo(arquivo) {
    if (!arquivo) throw new Error("Escolha o arquivo do modelo.");
    if (arquivo.size > 8 * 1024 * 1024) throw new Error("O arquivo passa de 8 MB.");
    let dados;
    try { dados = JSON.parse(await arquivo.text()); } catch (e) { throw new Error("O arquivo não é um modelo do Maestria ERP (JSON inválido)."); }
    if (!dados || dados.formato !== FORMATO_ARQUIVO) throw new Error("O arquivo não é um modelo de documento exportado pelo Maestria ERP.");
    if (!dados.tipo || typeof dados.conteudo !== "string") throw new Error("O arquivo está incompleto (sem o tipo ou o texto do modelo).");
    return dados;
}
