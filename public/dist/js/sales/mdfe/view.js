import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { seloSituacao } from "./utils/listagem.js";

/*
 * Detalhe do MDF-e (SAX desktop: abas de _Shared/uConsMDFe.pas, com veículo, reboque, carga e percurso que no
 * desktop só se viam no cadastro). Baixar o XML exige a 033.20 e excluir, a 033.04 e a 033.09 (a API confere).
 */

const urlBase = () => window.base_url || "";
const id = () => $("#id").val();
const escapar = (texto) => String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const dataBr = (iso) => (/^\d{4}-\d{2}-\d{2}/.test(iso || "") ? iso.slice(0, 10).split("-").reverse().join("/") : "");
const numero = (v, casas = 2) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
// Chave de acesso em grupos de 4 dígitos, como no DAMDFE
const chaveFormatada = (chave) => (chave || "").replace(/(\d{4})(?=\d)/g, "$1 ");

/** Lista de pares rótulo/valor; itens vazios ficam de fora. */
function pares(itens) {
    const visiveis = itens.filter(([, valor]) => valor !== "" && valor !== null && valor !== undefined && valor !== false);
    if (!visiveis.length) return '<p class="text-muted mb-0">Nada informado.</p>';
    return `<dl class="row mb-0">${visiveis.map(([rotulo, valor, html]) => `
        <dt class="col-sm-5 text-muted font-weight-normal">${escapar(rotulo)}</dt>
        <dd class="col-sm-7">${html ? valor : escapar(valor)}</dd>`).join("")}</dl>`;
}

/** Tabela simples; sem linhas mostra o texto de vazio. */
function tabela(cabecalho, linhas, vazio) {
    if (!linhas.length) return `<p class="text-muted m-3">${escapar(vazio)}</p>`;
    return `<div class="table-responsive"><table class="table table-sm mb-0">
        <thead><tr>${cabecalho.map((c) => `<th>${escapar(c)}</th>`).join("")}</tr></thead>
        <tbody>${linhas.map((l) => `<tr>${l.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}

const dataHora = (data, hora) => (data ? `${dataBr(data)}${hora ? " " + String(hora).slice(0, 5) : ""}` : "");
const local = (l) => [l.uf, l.municipio].filter(Boolean).join(" - ") + (l.cep ? ` (CEP ${l.cep})` : "");

function preencher(m) {
    $("#titulo_mdfe").html(`MDF-e ${escapar(m.serie_nome || "")} série ${escapar(m.serie || "")} nº ${escapar(m.numero)} <small class="text-muted">${escapar(m.empresa)}</small>`);
    $("#situacao_mdfe").html(seloSituacao(m.situacao, m.situacao_nome, m.cancelada));
    $("#aviso_erro_gravacao").toggleClass("d-none", !m.erro_gravacao);
    $("#grupo_xml").toggleClass("d-none", !m.xml.autorizado && !m.xml.cancelamento);
    $("#btn_xml").toggleClass("d-none", !m.xml.autorizado);
    $("#btn_xml_cancelamento").toggleClass("d-none", !m.xml.cancelamento);
    $("#btn_excluir").toggleClass("d-none", !m.pode_excluir);
    // Alterar: não transmitido ou rejeitado, sem protocolo (a mesma regra da exclusão)
    $("#btn_alterar").toggleClass("d-none", !m.pode_excluir);

    const tr = m.transmissao;
    $("#secao_transmissao").html(pares([
        ["Chave de acesso", tr.chave ? `<span class="text-monospace">${escapar(chaveFormatada(tr.chave))}</span>` : "", true],
        ["Protocolo", tr.protocolo], ["Ambiente", tr.ambiente], ["Transação", m.transacao],
        ["Emissão", dataHora(tr.data_emissao, tr.hora_emissao)], ["Transmissão", dataHora(tr.data_transmissao, tr.hora_transmissao)],
        ["Encerramento", dataHora(tr.data_encerramento, tr.hora_encerramento)], ["Lote", tr.lote], ["Recibo", tr.recibo],
        ["Último retorno da SEFAZ", tr.ultimo_retorno],
    ]));

    const tp = m.transporte;
    $("#secao_transporte").html(pares([
        ["Emitente", tp.emitente], ["Transportador", tp.transportador], ["Tipo de transporte", tp.tipo_transporte],
        ["Unidade de carga", tp.unidade_carga], ["RNTRC", tp.rntrc], ["Carroceria", tp.carroceria], ["Rodado", tp.rodado],
        ["Carga fracionada", tp.carga_fracionada ? "Sim" : ""],
    ]));

    const p = m.percurso;
    $("#secao_percurso").html(pares([
        ["Carregamento", local(p.carregamento)], ["Descarregamento", local(p.descarregamento)],
        ["Passa por", p.trajeto.join(" › ")],
    ]));

    const v = m.veiculo;
    const r = m.reboque;
    $("#secao_veiculo").html(pares([
        ["Placa", [v.placa, v.uf].filter(Boolean).join(" / ")], ["RENAVAM", v.renavam], ["Tara (kg)", v.tara ? numero(v.tara, 0) : ""],
        ["Eixos", v.eixos], ["Proprietário", v.proprio ? "Do emitente" : (v.proprietario ? `${v.proprietario.nome} (${v.proprietario.cpf_cnpj}) - ${v.proprietario.tipo}` : "")],
        ["Reboque", r ? `${r.placa}${r.uf ? " / " + r.uf : ""}` : ""], ["RENAVAM do reboque", r ? r.renavam : ""],
        ["Tara / capacidade do reboque (kg)", r ? `${numero(r.tara, 0)} / ${numero(r.capacidade, 0)}` : ""], ["Carroceria do reboque", r ? r.carroceria : ""],
    ]));

    const c = m.carga;
    $("#secao_carga").html(pares([
        ["Valor da carga", c.valor ? `R$ ${numero(c.valor)}` : ""], ["Peso bruto", c.peso_bruto ? `${numero(c.peso_bruto, 3)} ${c.unidade_peso}` : ""],
        ["Quantidade de NF-e", c.quantidade_nfe || ""], ["Quantidade de CT-e", c.quantidade_cte || ""],
        ["Produto predominante", [c.produto, c.ncm ? `NCM ${c.ncm}` : ""].filter(Boolean).join(" - ")], ["Lacre", c.lacre],
        ["Contratante", [c.contratante, c.contratante_documento].filter(Boolean).join(" - ")],
    ]));

    $("#secao_condutores").html(tabela(["Nome", "CPF/CNPJ"], m.condutores.map((x) => [escapar(x.nome), escapar(x.cpf_cnpj)]), "Nenhum condutor."));
    $("#secao_ciot").html(tabela(["Responsável", "CPF/CNPJ", "Número"], m.ciots.map((x) => [escapar(x.responsavel), escapar(x.cpf_cnpj), escapar(x.numero)]), "Nenhum CIOT."));
    $("#secao_seguros").html(tabela(["Seguradora", "Apólice", "Averbação"],
        m.seguros.map((x) => [escapar([x.seguradora, x.cnpj].filter(Boolean).join(" - ")), escapar(x.apolice), escapar(x.averbacao)]), "Nenhum seguro."));
    // Modelo do documento pela chave (posições 21-22): 55 = NF-e (abre o faturamento), 57 = CT-e
    $("#secao_notas").html(tabela(["Documento", "Chave de acesso", "Faturamento"], m.notas.map((n) => {
        const modelo = (n.chave || "").slice(20, 22);
        const faturamento = modelo === "55" && Number(n.faturamento) > 0
            ? `<a href="${urlBase()}/financial/billings/view/${encodeURIComponent(n.faturamento)}">${escapar(n.faturamento)}</a>` : escapar(n.faturamento || "");
        return [modelo === "57" ? "CT-e" : "NF-e", `<span class="text-monospace small">${escapar(chaveFormatada(n.chave))}</span>`, faturamento];
    }), "Nenhuma nota referenciada."));
    $("#secao_observacoes").html(m.observacoes.length ? m.observacoes.map((o) => `<p class="mb-1">${escapar(o)}</p>`).join("") : '<p class="text-muted mb-0">Nenhuma observação.</p>');
}

// Headers da API para download (sem o Content-Type)
function headersDownload() {
    const h = { ...window.headers };
    delete h["Content-Type"];
    delete h["Access-Control-Allow-Origin"];
    delete h["Access-Control-Allow-Headers"];
    return h;
}

async function baixarXml(cancelamento) {
    try {
        const resposta = await fetch(`${window.api_url}/mdfe/${encodeURIComponent(id())}/xml${cancelamento ? "?tipo=cancelamento" : ""}`, { headers: headersDownload() });
        if (!resposta.ok) {
            const dados = await resposta.json().catch(() => null);
            return avisarErroApi({ ok: false, status: resposta.status, dados, mensagem: (dados && dados.message) || "" }, "Não foi possível baixar o XML");
        }
        const nome = ((resposta.headers.get("Content-Disposition") || "").match(/filename="([^"]+)"/) || [])[1] || `mdfe-${id()}.xml`;
        const url = URL.createObjectURL(await resposta.blob());
        const link = document.createElement("a");
        link.href = url;
        link.download = nome;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (e) {
        toastr["error"]("Não foi possível baixar o XML agora. Tente novamente.");
    }
}

async function excluir() {
    const confirmacao = await Swal.fire({
        icon: "warning", title: "Excluir este MDF-e?", showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar",
        text: "O MDF-e não foi autorizado pela SEFAZ. Condutores, CIOT, notas, trajeto, seguros e XML guardados também serão apagados.",
        confirmButtonColor: "#dc3545",
    });
    if (!confirmacao.isConfirmed) return;
    const resultado = await api_requisicao("DELETE", "/mdfe/" + id());
    if (!resultado.ok) return avisarErroApi(resultado, "Não foi possível excluir o MDF-e");
    toastr["success"](resultado.dados.message, "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/sales/mdfe"), 600);
}

$(async function () {
    const resultado = await api_requisicao("GET", "/mdfe/" + id());
    if (!resultado.ok) {
        await avisarErroApi(resultado, "MDF-e não encontrado");
        location.href = urlBase() + "/sales/mdfe";
        return;
    }
    preencher(resultado.dados);
    $("#btn_xml").on("click", () => baixarXml(false));
    $("#btn_xml_cancelamento").on("click", () => baixarXml(true));
    $("#btn_excluir").on("click", excluir);
});
