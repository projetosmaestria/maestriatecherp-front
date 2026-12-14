import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { escapar, moeda, dataBr } from "../../helpers/acoes_registro.js";
import { buscarFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";

/*
 * Compras > Importação do arquivo DOCCOB (491.01), como a tela do SAX desktop: escolhe o arquivo de cobrança da
 * transportadora e os dados do pagamento (empresa, transportadora, plano financeiro, centro de custo, tipo de pagamento,
 * data de lançamento e competência). Cada mudança no arquivo, na empresa ou na transportadora refaz a prévia da API
 * (POST /doccob/previa, sem gravar): os documentos de cobrança com os conhecimentos, os CT-es sem nota de entrada, os
 * documentos já lançados e o vencimento de cada título, que pode ser mudado. "Lançar" grava todos os títulos numa
 * transação (POST /doccob/importar) e mostra o resultado, que pode ser impresso.
 */

const MAX_BYTES = 5 * 1024 * 1024;
const CORES_SITUACAO = { importar: "success", existente: "info", excluido: "secondary", sem_valor: "warning", repetido: "warning" };
const numero = (v) => (Number(v) || 0).toLocaleString("pt-BR");
const plural = (v, um, varios) => `${numero(v)} ${Number(v) === 1 ? um : varios}`;
const opcao = (v, t, sel) => `<option value="${escapar(v)}"${String(v) === String(sel) ? " selected" : ""}>${escapar(t)}</option>`;

const estado = { arquivo: null, previa: null, versao: 0, vencimentos: {}, confirmarExistentes: false };

function lerBase64(arquivo) {
    return new Promise((resolve, reject) => {
        const leitor = new FileReader();
        leitor.onload = () => resolve(String(leitor.result).replace(/^data:[^,]*,/, ""));
        leitor.onerror = () => reject(leitor.error);
        leitor.readAsDataURL(arquivo);
    });
}

function preencher($select, lista, { vazio = "Selecione", valor = "" } = {}) {
    $select.html(opcao("", vazio, valor) + lista.map((x) => opcao(x.codigo, x.nome, valor)).join(""));
}

/** Dados do pagamento, no formato da API. */
function dados() {
    const n = (id) => Number($(id).val()) || 0;
    return {
        empresa: n("#dc_empresa"), fornecedor: n("#dc_fornecedor"), plano: n("#dc_plano"), centro_custo: n("#dc_centro"),
        tipo_pagamento: n("#dc_tipo_pagamento"), data_lancamento: $("#dc_data_lancamento").val(), competencia: $("#dc_competencia").val().trim(),
        vencimentos: estado.vencimentos, confirmar_existentes: estado.confirmarExistentes,
    };
}

function definir(campo, codigo, texto) {
    $(`#dc_${campo}`).val(codigo || "");
    $(`#dc_${campo}_texto`).val(codigo ? texto : "");
}

/* ---------- Opções ---------- */

async function carregarOpcoes() {
    const r = await api_requisicao("GET", "/doccob/opcoes");
    if (!r.ok) {
        ["#dc_empresa", "#dc_plano", "#dc_centro", "#dc_tipo_pagamento"].forEach((id) => $(id).html(opcao("", "—")));
        return avisarErroApi(r, "Não foi possível carregar as opções");
    }
    const o = r.dados;
    preencher($("#dc_empresa"), o.empresas, { valor: o.empresas.length === 1 ? o.empresas[0].codigo : "" });
    preencher($("#dc_plano"), o.planos);
    preencher($("#dc_centro"), o.centros_custo, { vazio: "Nenhum" });
    preencher($("#dc_tipo_pagamento"), o.tipos_pagamento);
    $("#dc_data_lancamento").val(o.padroes.data_lancamento);
    $("#dc_competencia").val(o.padroes.competencia);
}

/* ---------- Prévia ---------- */

function contagens(itens) {
    return `<div class="dc-contagens">${itens.map(([t, v]) => `<div><small>${escapar(t)}</small><strong>${v}</strong></div>`).join("")}</div>`;
}

function textoCliente(c) {
    if (!c.cliente) return `<span class="text-muted">Sem cadastro</span> <span class="grid-subtitulo">${escapar(c.cnpj_destinatario_formatado || "")}</span>`;
    return `${escapar(`${c.cliente.codigo} - ${c.cliente.nome}`)}<div class="grid-subtitulo">${escapar(c.cnpj_destinatario_formatado || "")}</div>`;
}

function textoNotas(notas) {
    if (!notas.length) return '<span class="text-muted">—</span>';
    return notas.map((x) => `<div class="text-nowrap">${escapar(`${x.serie ? `${x.serie}-` : ""}${x.numero}`)} <span class="grid-subtitulo">${escapar(dataBr(x.emissao) || "")} · ${escapar(moeda(x.valor))}</span></div>`).join("");
}

function tabelaConhecimentos(lista) {
    if (!lista.length) return '<div class="small text-muted px-3 py-2">Documento sem conhecimentos no arquivo.</div>';
    return `
        <div class="dc-tabela table-responsive">
            <table class="table table-sm grid-padrao mb-0 w-100">
                <thead><tr><th>CT-e</th><th>Emissão</th><th class="text-right">Frete</th><th>Destinatário</th><th>Cidade / UF</th><th>Notas</th><th>Nota de entrada</th></tr></thead>
                <tbody>${lista.map((c) => `
                    <tr class="${c.lancado ? "" : "dc-cte-pendente"}">
                        <td class="grid-numero">${escapar(c.serie ? `${c.serie} - ` : "")}${escapar(c.numero)}</td>
                        <td class="text-nowrap">${escapar(dataBr(c.emissao))}</td>
                        <td class="text-right grid-numero">${escapar(moeda(c.valor_frete))}</td>
                        <td class="grid-quebra">${textoCliente(c)}</td>
                        <td>${c.cliente ? escapar([c.cliente.cidade, c.cliente.uf].filter(Boolean).join(" / ")) : '<span class="text-muted">—</span>'}</td>
                        <td>${textoNotas(c.notas || [])}</td>
                        <td>${c.lancado
                            ? `<span class="badge badge-success">Lançada</span><div class="grid-subtitulo">Nota ${escapar(c.lancado.nota)} · empresa ${escapar(c.lancado.empresa)}</div>`
                            : '<span class="badge badge-danger" title="Não há nota de entrada de conhecimento de transporte com este número">CT-e não lançado</span>'}</td>
                    </tr>`).join("")}</tbody>
            </table>
        </div>`;
}

function blocoDocumento(d) {
    const lancavel = d.situacao === "importar";
    const diferenca = lancavel && d.conhecimentos.length && Math.abs(d.diferenca) >= 0.01
        ? `<div class="small text-warning mt-1"><i class="fas fa-exclamation-triangle mr-1"></i>O valor do documento difere da soma dos fretes em ${escapar(moeda(d.diferenca))}.</div>` : "";
    const existentes = d.existentes.length
        ? `<div class="small text-info mt-1"><i class="fas fa-info-circle mr-1"></i>Já há ${plural(d.existentes.length, "título", "títulos")} com o documento ${escapar(d.titulo)}: ${d.existentes.map((x) => `código ${escapar(x.codigo)} (empresa ${escapar(x.empresa)}, fornecedor ${escapar(x.fornecedor)}, lançado em ${escapar(dataBr(x.data_lancamento))}, ${escapar(moeda(x.valor))})`).join("; ")}.</div>` : "";
    return `
        <div class="dc-documento">
            <div class="dc-documento-cabecalho">
                <div><small>Documento</small><strong class="grid-numero">${escapar(d.titulo)}</strong><div class="grid-subtitulo">Linha ${escapar(d.linha)} · ${escapar(d.tipo_descricao || "")}</div></div>
                <div><small>Emissão</small><strong>${escapar(dataBr(d.emissao))}</strong></div>
                <div><small>Vencimento do arquivo</small><strong>${escapar(dataBr(d.vencimento))}</strong></div>
                <div><small>Data limite / desconto</small><strong>${escapar(d.data_limite ? dataBr(d.data_limite) : "—")}</strong> <span class="grid-subtitulo">${escapar(moeda(d.valor_desconto))}</span></div>
                <div><small>Valor do documento</small><strong>${escapar(moeda(d.valor))}</strong><div class="grid-subtitulo">Fretes ${escapar(moeda(d.total_fretes))}</div></div>
                <div><label class="mb-0" for="dc_venc_${escapar(d.numero)}"><small>Vencimento do título</small></label>
                    <input type="date" class="form-control form-control-sm dc-vencimento" id="dc_venc_${escapar(d.numero)}" data-numero="${escapar(d.numero)}" value="${escapar(d.vencimento_titulo || "")}"${lancavel ? "" : " disabled"}></div>
                <div class="ml-auto"><span class="badge badge-${CORES_SITUACAO[d.situacao] || "secondary"}">${escapar(d.situacao_texto)}</span></div>
                <div class="w-100">${diferenca}${existentes}</div>
            </div>
            ${tabelaConhecimentos(d.conhecimentos)}
        </div>`;
}

function errosLinhas(erros) {
    if (!erros || !erros.length) return "";
    return `<div class="alert alert-warning py-2 small mt-2 mb-0"><strong>${plural(erros.length, "linha não lida", "linhas não lidas")}</strong> (${erros.length === 1 ? "fica de fora" : "ficam de fora"}):
        <ul class="mb-0 pl-3">${erros.slice(0, 30).map((e) => `<li>Linha ${escapar(e.linha)}: ${escapar(e.mensagem)}</li>`).join("")}</ul>
        ${erros.length > 30 ? `<div>… e mais ${numero(erros.length - 30)}.</div>` : ""}</div>`;
}

function desenharPrevia(p) {
    const t = p.arquivo.transportadora || {};
    $("#dc_arquivo_info").html(`<i class="fas fa-file-alt text-muted mr-1"></i>${escapar(p.arquivo.nome)}${t.nome ? ` · ${escapar(t.nome)} <span class="text-muted">${escapar(t.cnpj_formatado || "")}</span>` : ""}`);
    const r = p.resumo;
    const avisos = [];
    if (r.conhecimentos > r.conhecimentos_lancados) {
        avisos.push(`${plural(r.conhecimentos - r.conhecimentos_lancados, "conhecimento cobrado não tem", "conhecimentos cobrados não têm")} nota de entrada lançada (marcados em vermelho).`);
    }
    if (!r.total_confere) avisos.push(`O total do arquivo (${moeda(r.total_arquivo.valor)}) não bate com a soma dos documentos: o arquivo pode ter vindo incompleto.`);
    const confirmar = (r.existentes || estado.confirmarExistentes) ? `
        <div class="custom-control custom-checkbox mb-2">
            <input type="checkbox" class="custom-control-input" id="dc_confirmar_existentes"${estado.confirmarExistentes ? " checked" : ""}>
            <label class="custom-control-label" for="dc_confirmar_existentes">Lançar de novo os documentos que já têm título (o desktop perguntava "Deseja continuar?")</label>
        </div>` : "";
    $("#dc_previa").html(
        contagens([
            ["Documentos", numero(r.documentos)], ["Serão lançados", numero(r.importar)], ["Já lançados", numero(r.existentes)], ["Valor a lançar", moeda(r.valor_importar)],
            ["Conhecimentos", numero(r.conhecimentos)], ["CT-es com nota", numero(r.conhecimentos_lancados)], ["Total dos fretes", moeda(r.total_fretes)], ["Linhas não lidas", numero(r.erros)],
        ])
        + avisos.map((a) => `<div class="small text-muted mb-1"><i class="fas fa-info-circle mr-1"></i>${escapar(a)}</div>`).join("")
        + confirmar
        + p.documentos.map(blocoDocumento).join("")
        + errosLinhas(p.erros));
    atualizarBotao();
}

function atualizarBotao() {
    const qtd = estado.previa ? estado.previa.resumo.importar : 0;
    $("#dc_importar").prop("disabled", !estado.arquivo || !qtd)
        .html(`<i class="fas fa-check mr-1"></i>Lançar${qtd ? ` ${plural(qtd, "conta a pagar", "contas a pagar")}` : ""}`);
}

async function atualizarPrevia() {
    if (!estado.arquivo) return;
    const versao = ++estado.versao;
    const r = await api_requisicao("POST", "/doccob/previa", { ...estado.arquivo, dados: dados() });
    if (versao !== estado.versao) return; // outra mudança já pediu uma prévia mais nova
    if (!r.ok) {
        estado.previa = null;
        atualizarBotao();
        $("#dc_previa").html("");
        return avisarErroApi(r, "Não foi possível ler o arquivo");
    }
    estado.previa = r.dados;
    // Como o desktop: a transportadora vem do CNPJ do arquivo; a empresa, do CNPJ do remetente das notas
    const s = r.dados.sugestoes || {};
    let sugeriu = false;
    if (s.fornecedor && !$("#dc_fornecedor").val()) { definir("fornecedor", s.fornecedor.codigo, `${s.fornecedor.codigo} - ${s.fornecedor.nome}`); sugeriu = true; }
    if (s.empresa && !$("#dc_empresa").val() && $(`#dc_empresa option[value="${s.empresa.codigo}"]`).length) { $("#dc_empresa").val(String(s.empresa.codigo)); sugeriu = true; }
    if (sugeriu) return atualizarPrevia(); // os CT-es lançados dependem da transportadora
    desenharPrevia(r.dados);
}

/* ---------- Importação ---------- */

function desenharResultado(r) {
    const s = r.resumo;
    $("#dc_resultado_info").text(`${estado.arquivo.nome} · ${new Date().toLocaleString("pt-BR")} · Transportadora ${r.fornecedor.codigo} - ${r.fornecedor.nome}`);
    $("#dc_resultado").html(
        contagens([
            ["Documentos", numero(s.documentos)], ["Contas lançadas", numero(s.importados)], ["Não lançados", numero(s.ignorados)],
            ["Valor lançado", moeda(s.valor)], ["Conhecimentos", numero(s.conhecimentos)],
        ])
        + (r.importados.length ? `
            <h3 class="h6 mt-2">Contas a pagar lançadas</h3>
            <div class="dc-tabela table-responsive"><table class="table table-sm grid-padrao mb-0 w-100">
                <thead><tr><th>Linha</th><th>Título</th><th>Documento</th><th>Vencimento</th><th class="text-right">Valor</th><th class="text-right">Conhecimentos</th></tr></thead>
                <tbody>${r.importados.map((i) => `<tr>
                    <td class="grid-numero">${escapar(i.linha)}</td>
                    <td class="grid-numero">${escapar(i.codigo)}${i.ja_existia ? ' <span class="badge badge-info">lançado de novo</span>' : ""}</td>
                    <td class="grid-numero">${escapar(i.documento)}</td>
                    <td class="text-nowrap">${escapar(dataBr(i.vencimento))}</td>
                    <td class="text-right grid-numero">${escapar(moeda(i.valor))}</td>
                    <td class="text-right grid-numero">${escapar(numero(i.conhecimentos))}</td></tr>`).join("")}</tbody>
            </table></div>` : "")
        + (r.ignorados.length ? `
            <h3 class="h6 mt-3">Documentos não lançados</h3>
            <ul class="small mb-0">${r.ignorados.map((x) => `<li>Linha ${escapar(x.linha)}: documento ${escapar(x.numero)} — ${escapar(x.situacao_texto)}</li>`).join("")}</ul>` : "")
        + errosLinhas(r.erros));
    $("#dc_card_dados, #dc_card_previa").addClass("d-none");
    $("#dc_card_resultado").removeClass("d-none");
    window.scrollTo({ top: 0, behavior: "smooth" });
}

async function importar() {
    const p = estado.previa;
    if (!p || !estado.arquivo) return;
    const confirma = await Swal.fire({
        icon: "question",
        title: "Lançar as contas a pagar?",
        html: `${plural(p.resumo.importar, "documento será lançado", "documentos serão lançados")} como conta a pagar (${escapar(moeda(p.resumo.valor_importar))}).`
            + " Tudo é gravado de uma vez: se algum der erro, nada é gravado.",
        showCancelButton: true, confirmButtonText: "Lançar", cancelButtonText: "Cancelar", confirmButtonColor: "#375265",
    });
    if (!confirma.isConfirmed) return;
    const r = await api_requisicao("POST", "/doccob/importar", { ...estado.arquivo, dados: dados() });
    if (!r.ok) return avisarErroApi(r, "Não foi possível importar o arquivo");
    toastr.success(r.dados.message || "Arquivo importado.");
    desenharResultado(r.dados);
}

function recomecar() {
    Object.assign(estado, { arquivo: null, previa: null, vencimentos: {}, confirmarExistentes: false });
    $("#dc_arquivo").val("");
    $(".custom-file-label[for=dc_arquivo]").text("Escolha o arquivo da transportadora");
    $("#dc_previa").html("");
    $("#dc_arquivo_info").text("Escolha o arquivo para ver a prévia.");
    definir("fornecedor");
    atualizarBotao();
    $("#dc_card_resultado").addClass("d-none");
    $("#dc_card_dados, #dc_card_previa").removeClass("d-none");
}

/* ---------- Eventos ---------- */

$(async function () {
    $("#dc_arquivo").on("change", async function () {
        const f = this.files[0];
        $(".custom-file-label[for=dc_arquivo]").text(f ? f.name : "Escolha o arquivo da transportadora");
        Object.assign(estado, { arquivo: null, previa: null, vencimentos: {}, confirmarExistentes: false });
        $("#dc_previa").html("");
        atualizarBotao();
        if (!f) return;
        if (f.size > MAX_BYTES) return Swal.fire({ icon: "warning", title: "Arquivo grande demais", text: "O arquivo DOCCOB passa de 5 MB.", confirmButtonColor: "#758da6" });
        try {
            estado.arquivo = { nome: f.name, conteudo: await lerBase64(f) };
        } catch (e) {
            return Swal.fire({ icon: "error", title: "Não foi possível ler o arquivo", confirmButtonColor: "#758da6" });
        }
        // Outro arquivo pode ser de outra transportadora: a sugestão do anterior sai
        definir("fornecedor");
        atualizarPrevia();
    });
    $("#dc_empresa").on("change", atualizarPrevia);
    $("#dc_previa").on("change", ".dc-vencimento", function () {
        const n = String($(this).data("numero"));
        if (this.value) estado.vencimentos[n] = this.value; else delete estado.vencimentos[n];
    });
    $("#dc_previa").on("change", "#dc_confirmar_existentes", function () {
        estado.confirmarExistentes = this.checked;
        atualizarPrevia();
    });
    $("#dc_competencia").on("input", function () {
        const d = this.value.replace(/\D/g, "").slice(0, 6);
        this.value = d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
    });

    const abrirBusca = () => buscarFornecedor({
        titulo: "Transportadora (fornecedor)",
        temValor: !!$("#dc_fornecedor").val(),
        aoSelecionar: (r) => { definir("fornecedor", r.codigo, textoFornecedor(r)); atualizarPrevia(); },
        aoLimpar: () => { definir("fornecedor"); atualizarPrevia(); },
    });
    $("#dc_buscar_fornecedor, #dc_fornecedor_texto").on("click", abrirBusca);

    $("#dc_importar").on("click", importar);
    $("#dc_imprimir").on("click", () => window.print());
    $("#dc_novo").on("click", recomecar);

    await carregarOpcoes();
});
