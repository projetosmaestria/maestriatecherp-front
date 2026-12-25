import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, moeda, base, janela, tabela, falhou, dataBr } from "../../../helpers/acoes_registro.js";
import { abrirExportacao } from "../../../helpers/exportacao.js";

/*
 * Documentos e consultas fiscais do Gerenciador de faturamentos (etapa 2 da migração do SAX desktop, VENDAS/ConsNF.pas),
 * chamados pelo menu "Mais ações" e pela visualização da nota:
 *
 *   abrirTributos(codigo, espelho)      033.19 / 033.35  janela só de leitura com os tributos da nota e dos itens
 *   imprimirFaturamento(codigo)         033.02  PDF do faturamento (nota sem NF-e/NFC-e/NFS-e), marca como impresso
 *   imprimirDeclaracao(codigo)          033.18  Declaração de isenção de CSLL e PIS/Pasep
 *   imprimirRemessa(codigo)             033.02  Formulário de remessa
 *   imprimirDeclaracaoEnvio(codigo)     033.02  Declaração de conteúdo para envio
 *   enviarFaturamentoEmail(codigo)      033.20  PDF do faturamento por e-mail (nota sem documento eletrônico)
 *   atualizarImpostosXml()              033.44  envia os XML das NF-e e atualiza os impostos das notas
 *   exportarInformacoesFiscais(filtros, formato)  033.05  XLSX/CSV com os itens das notas dos filtros da listagem
 *
 * A API confere a permissão, a visibilidade da nota e as regras do desktop; os PDFs são gerados pelo
 * App\Controllers\Financial\Billing_documents (rotas financial/billing_documents/*).
 */

const rota = (caminho) => `${base()}/financial/billing_documents/${caminho}`;
const num = (v, casas = 2) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
const pct = (v) => (Number(v) ? `${num(v)}%` : "");
const val = (v) => (Number(v) ? num(v) : "");

/* ------------------------------------------------------------------ impressos em PDF */

/** Confere as regras na API (?verificar=1) e abre o PDF em outra aba. */
async function abrirDocumento(codigo, tipo, titulo, confirmar = null) {
    const r = await api_requisicao("GET", `/faturamentos/${encodeURIComponent(codigo)}/documento/${tipo}?verificar=1`);
    if (!r.ok) {
        avisarErroApi(r, titulo);
        return;
    }
    if (confirmar) {
        const resposta = await Swal.fire({
            icon: "question",
            title: titulo,
            html: confirmar(r.dados),
            showCancelButton: true,
            confirmButtonText: "Imprimir",
            cancelButtonText: "Cancelar",
            confirmButtonColor: "#375265",
        });
        if (!resposta.isConfirmed) return;
    }
    const aba = window.open(rota(`${tipo}/${encodeURIComponent(codigo)}`), "_blank");
    if (!aba) {
        Swal.fire({ icon: "info", title: titulo, html: `O navegador bloqueou a nova aba. <a href="${rota(`${tipo}/${encodeURIComponent(codigo)}`)}" target="_blank" rel="noopener">Clique aqui para abrir o PDF</a>.` });
    }
}

export function imprimirFaturamento(codigo) {
    // Como o desktop: pergunta antes de imprimir/reimprimir (série-número com 9 dígitos)
    return abrirDocumento(codigo, "faturamento", "Imprimir faturamento", (d) =>
        `Tem certeza que deseja ${d.reimpressao ? "reimprimir" : "imprimir"} o faturamento <b>${escapar(d.serie)}-${escapar(String(d.numero).padStart(9, "0"))}</b>?`);
}

export function imprimirDeclaracao(codigo) {
    return abrirDocumento(codigo, "declaracao", "Declaração de isenção de CSLL e PIS/Pasep");
}

export function imprimirRemessa(codigo) {
    return abrirDocumento(codigo, "remessa", "Formulário de remessa");
}

export function imprimirDeclaracaoEnvio(codigo) {
    return abrirDocumento(codigo, "envio", "Declaração de conteúdo para envio");
}

/* ------------------------------------------------------------------ e-mail do faturamento não fiscal */

export async function enviarFaturamentoEmail(codigo) {
    const titulo = "Enviar faturamento por e-mail";
    const r = await api_requisicao("GET", `/faturamentos/${encodeURIComponent(codigo)}/email_faturamento`);
    if (!r.ok) {
        avisarErroApi(r, titulo);
        return;
    }
    const d = r.dados;
    if (d.envio_anterior) {
        const reenviar = await Swal.fire({
            icon: "question",
            title: titulo,
            text: `E-mail enviado anteriormente em ${dataBr(d.envio_anterior)}. Deseja reenviar?`,
            showCancelButton: true,
            confirmButtonText: "Reenviar",
            cancelButtonText: "Cancelar",
            confirmButtonColor: "#375265",
        });
        if (!reenviar.isConfirmed) return;
    }

    const sugestao = new Set(d.sugestao || []);
    const opcao = (email, rotulo, k) => `
        <div class="custom-control custom-checkbox text-left">
            <input type="checkbox" class="custom-control-input fe-email" id="fe_email_${k}" value="${escapar(email)}" ${sugestao.has(email) ? "checked" : ""}>
            <label class="custom-control-label" for="fe_email_${k}">${escapar(email)} <span class="text-muted small">(${rotulo})</span></label>
        </div>`;
    const rotuloPessoa = d.destinatario.tipo === "F" ? "fornecedor" : "cliente";
    const opcoes = [
        ...(d.destinatario.emails || []).map((e) => [e, rotuloPessoa]),
        ...(d.transportadora.emails || []).filter((e) => !(d.destinatario.emails || []).includes(e)).map((e) => [e, "transportadora"]),
    ];
    const formulario = await Swal.fire({
        title: titulo,
        html: `
            <div class="text-left small text-muted mb-2">Faturamento <b>${escapar(d.serie)}-${escapar(d.numero)}</b> · ${escapar(d.destinatario.nome || "")}. O PDF do faturamento vai em anexo, pelo e-mail da empresa da nota.</div>
            ${opcoes.length ? opcoes.map(([e, rot], k) => opcao(e, rot, k)).join("") : `<div class="alert alert-warning small text-left mb-2">O ${rotuloPessoa} e a transportadora não têm e-mail válido no cadastro. Informe abaixo.</div>`}
            <div class="form-group text-left mt-2 mb-2">
                <label for="fe_outros" class="small mb-1">Outros e-mails (separados por ponto e vírgula)</label>
                <input type="text" id="fe_outros" class="form-control" maxlength="500">
            </div>
            <div class="form-group text-left mb-0">
                <label for="fe_mensagem" class="small mb-1">Mensagem (opcional)</label>
                <textarea id="fe_mensagem" class="form-control" rows="3" maxlength="2000"></textarea>
            </div>`,
        showCancelButton: true,
        confirmButtonText: "Enviar",
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#375265",
        focusConfirm: false,
        didOpen: () => { if (!opcoes.length) document.getElementById("fe_outros").focus(); },
        preConfirm: async () => {
            const marcados = [...document.querySelectorAll(".fe-email:checked")].map((c) => c.value);
            const outros = String(document.getElementById("fe_outros").value || "").split(/[;,\s]+/).map((t) => t.trim()).filter(Boolean);
            const para = [...new Set([...marcados, ...outros])];
            if (!para.length) {
                Swal.showValidationMessage("Marque ou informe ao menos um e-mail.");
                return false;
            }
            const invalidos = para.filter((e) => !/^[^\s@;,]+@[^\s@;,]+\.[^\s@;,]+$/.test(e));
            if (invalidos.length) {
                Swal.showValidationMessage(`E-mail inválido: ${invalidos.join(", ")}`);
                return false;
            }
            let resposta = null;
            try {
                resposta = await fetch(rota(`email/${encodeURIComponent(codigo)}`), {
                    method: "POST",
                    headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
                    body: JSON.stringify({ para: para.join("; "), mensagem: document.getElementById("fe_mensagem").value }),
                });
            } catch (e) { resposta = null; }
            const dados = resposta ? await resposta.json().catch(() => null) : null;
            return { ok: !!(resposta && resposta.ok), status: resposta ? resposta.status : 0, dados, mensagem: (dados && dados.message) || "" };
        },
        allowOutsideClick: () => !Swal.isLoading(),
    });
    if (!formulario.isConfirmed || !formulario.value) return;
    const resultado = formulario.value;
    if (!resultado.ok) {
        avisarErroApi(resultado, titulo);
        return;
    }
    Swal.fire({ icon: "success", title: "E-mail enviado", text: resultado.mensagem || "Faturamento enviado por e-mail." });
}

/* ------------------------------------------------------------------ tributos (só leitura) */

const TOTAIS = [
    ["Base do ICMS", "base_icms"], ["Valor do ICMS", "valor_icms"], ["ICMS recolhido", "icms_recolhido"],
    ["Base do ICMS ST", "base_icms_st"], ["Valor do ICMS ST", "valor_icms_st"], ["ICMS desonerado", "valor_icms_desonerado"],
    ["Base do IPI", "base_ipi"], ["Valor do IPI", "valor_ipi"], ["IPI devolvido", "valor_ipi_devolvido"],
    ["Base do PIS", "base_pis"], ["Valor do PIS", "valor_pis"], ["Base do COFINS", "base_cofins"], ["Valor do COFINS", "valor_cofins"],
    ["Valor do CSLL", "valor_csll"], ["Base do FCP", "base_fcp"], ["Valor do FCP", "valor_fcp"], ["Base do FCP ST", "base_fcpst"],
    ["Valor do FCP ST", "valor_fcpst"], ["Valor do DIFAL", "valor_difal"], ["Base ICMS monofásico", "base_icms_monofasico"],
    ["Valor ICMS monofásico", "valor_icms_monofasico"], ["Base do II", "base_ii"], ["Valor do II", "valor_ii"],
    ["Base do ISS", "base_iss"], ["Valor do ISS", "valor_iss"],
];

function desenharTributos(d) {
    const t = d.totais || {};
    const principais = [["Produtos", "total_produtos"], ["Serviços", "total_servicos"], ["Total do faturamento", "total_nf"]];
    const cartoes = (lista, sempre = false) => lista.filter(([, c]) => sempre || Number(t[c])).map(([rot, c]) => `
        <div class="col-6 col-md-4 col-lg-3 mb-2"><div class="border rounded p-2 h-100">
            <div class="small text-muted">${rot}</div><div class="font-weight-bold">${moeda(t[c])}</div>
        </div></div>`).join("");
    const outros = cartoes(TOTAIS);
    const just = d.justificativas || {};
    const justificativas = [...(just.icms || []).map((j) => ["ICMS", j]), ...(just.ipi || []).map((j) => ["IPI", j])];
    const itens = (d.itens || []).map((i) => `<tr>
        <td>${escapar(i.item)}</td>
        <td><span class="grid-titulo">${escapar(i.descricao)}</span><div class="grid-subtitulo">Produto ${escapar(i.produto)} · ${moeda(Number(i.total) - Number(i.desconto))}</div></td>
        <td class="grid-numero">${escapar(i.cfop)}</td><td class="grid-numero">${escapar(i.cst)}</td>
        <td class="text-right">${val(i.base_icms)}</td><td class="text-right">${pct(i.aliq_icms)}</td><td class="text-right">${val(i.valor_icms)}</td>
        <td class="text-right">${val(i.base_st)}</td><td class="text-right">${pct(i.aliq_st)}</td><td class="text-right">${val(i.valor_st)}</td>
        <td class="grid-numero">${escapar(i.cst_ipi)}</td><td class="text-right">${val(i.base_ipi)}</td><td class="text-right">${i.tipo_ipi === "V" ? val(i.aliq_ipi) : pct(i.aliq_ipi)}</td><td class="text-right">${val(i.valor_ipi)}</td>
        <td class="grid-numero">${escapar(i.cst_pis)}</td><td class="text-right">${val(i.base_pis)}</td><td class="text-right">${pct(i.aliq_pis)}</td><td class="text-right">${val(i.valor_pis)}</td>
        <td class="grid-numero">${escapar(i.cst_cofins)}</td><td class="text-right">${val(i.base_cofins)}</td><td class="text-right">${pct(i.aliq_cofins)}</td><td class="text-right">${val(i.valor_cofins)}</td>
        <td class="text-right">${val(i.base_fcp)}</td><td class="text-right">${pct(i.aliq_fcp)}</td><td class="text-right">${val(i.valor_fcp)}</td>
        <td class="text-right">${val(i.valor_fcpst)}</td><td class="text-right">${val(i.valor_difal)}</td>
    </tr>`);
    const servicos = (d.servicos || []).map((s) => `<tr>
        <td>${escapar(s.item)}</td>
        <td><span class="grid-titulo">${escapar(s.descricao)}</span><div class="grid-subtitulo">Serviço ${escapar(s.servico)} · ${moeda(Number(s.total) - Number(s.desconto))}</div></td>
        <td class="grid-numero">${escapar(s.cfop)}</td>
        <td class="text-right">${val(s.base_iss)}</td><td class="text-right">${pct(s.aliq_iss)}</td><td class="text-right">${val(s.valor_iss)}</td>
        <td class="grid-numero">${escapar(s.cst_pis)}</td><td class="text-right">${val(s.base_pis)}</td><td class="text-right">${pct(s.aliq_pis)}</td><td class="text-right">${val(s.valor_pis)}</td>
        <td class="grid-numero">${escapar(s.cst_cofins)}</td><td class="text-right">${val(s.base_cofins)}</td><td class="text-right">${pct(s.aliq_cofins)}</td><td class="text-right">${val(s.valor_cofins)}</td>
    </tr>`);
    return `
        <div class="alert alert-info small"><i class="fas fa-info-circle mr-1"></i>${escapar(d.aviso)}</div>
        ${d.cancelada ? '<div class="alert alert-warning small mb-2">Faturamento cancelado.</div>' : ""}
        <h6 class="mb-2">Totais</h6>
        <div class="row">${cartoes(principais, true)}${outros}</div>
        ${outros ? "" : '<p class="text-muted small">Nenhum tributo com valor nesta nota.</p>'}
        ${justificativas.length ? `<h6 class="mt-2 mb-1">Justificativas</h6><ul class="small mb-3">${justificativas.map(([q, j]) => `<li><b>${q}:</b> ${escapar(j)}</li>`).join("")}</ul>` : ""}
        <h6 class="mt-2 mb-2">Produtos</h6>
        ${tabela([["Item"], ["Produto"], ["CFOP"], ["CST/CSOSN"], ["Base ICMS", 1], ["% ICMS", 1], ["ICMS", 1], ["Base ST", 1], ["% ST", 1], ["ICMS ST", 1],
            ["CST IPI"], ["Base IPI", 1], ["IPI (% ou R$)", 1], ["IPI", 1], ["CST PIS"], ["Base PIS", 1], ["% PIS", 1], ["PIS", 1],
            ["CST COFINS"], ["Base COFINS", 1], ["% COFINS", 1], ["COFINS", 1], ["Base FCP", 1], ["% FCP", 1], ["FCP", 1], ["FCP ST", 1], ["DIFAL", 1]],
            itens, "A nota não tem produtos.")}
        ${servicos.length ? `<h6 class="mt-3 mb-2">Serviços</h6>${tabela([["Item"], ["Serviço"], ["CFOP"], ["Base ISS", 1], ["% ISS", 1], ["ISS", 1],
            ["CST PIS"], ["Base PIS", 1], ["% PIS", 1], ["PIS", 1], ["CST COFINS"], ["Base COFINS", 1], ["% COFINS", 1], ["COFINS", 1]], servicos, "")}` : ""}`;
}

export async function abrirTributos(codigo, espelho = false) {
    const titulo = espelho ? "Tributos do faturamento espelho" : "Tributos do faturamento";
    const $m = janela(titulo, "Somente leitura");
    const r = await api_requisicao("GET", `/faturamentos/${encodeURIComponent(codigo)}/${espelho ? "espelho/" : ""}tributos`);
    if (!r.ok) {
        if (r.status === 403) $m.modal("hide");
        if (r.status === 403) avisarErroApi(r, titulo);
        else falhou($m, r);
        return;
    }
    $m.find(".grid-subtitulo").first().text(`NF ${r.dados.numero} · série ${r.dados.serie} · empresa ${r.dados.filial} · somente leitura`);
    $m.find(".modal-body").html(desenharTributos(r.dados));
}

/* ------------------------------------------------------------------ atualizar impostos via XML */

const SITUACOES_XML = {
    atualizada: ["success", "Atualizada"], encontrada: ["info", "Encontrada"], nao_encontrada: ["warning", "Não encontrada"],
    mes_fechado: ["warning", "Mês fechado"],
    chave_invalida: ["warning", "Sem chave"], invalido: ["danger", "Arquivo inválido"], repetido: ["secondary", "Repetido"],
};

function resumoXml(lista) {
    const linhas = lista.map((l) => {
        const [cor, rotulo] = SITUACOES_XML[l.situacao] || ["secondary", l.situacao];
        const nota = l.nota ? `NF ${escapar(l.nota.numero)} · série ${escapar(l.nota.serie)} · empresa ${escapar(l.nota.filial)}` : escapar(l.chave || "");
        const avisos = (l.avisos || []).length ? `<div class="small text-warning">${l.avisos.map(escapar).join("<br>")}</div>` : "";
        return `<tr><td><span class="grid-titulo">${escapar(l.arquivo)}</span><div class="grid-subtitulo">${nota}</div></td>
            <td><span class="badge badge-${cor}">${rotulo}</span></td><td class="small">${escapar(l.mensagem)}${avisos}</td></tr>`;
    });
    return tabela([["Arquivo"], ["Situação"], ["Detalhe"]], linhas, "Nenhum arquivo.");
}

const lerArquivo = (arquivo) => (typeof arquivo.text === "function" ? arquivo.text() : new Promise((ok, erro) => {
    const leitor = new FileReader();
    leitor.onload = () => ok(String(leitor.result || ""));
    leitor.onerror = erro;
    leitor.readAsText(arquivo);
}));

export async function atualizarImpostosXml() {
    const titulo = "Atualizar impostos via XML";
    const escolha = await Swal.fire({
        title: titulo,
        html: `<p class="text-left small">Selecione um ou mais XML de NF-e autorizada. Cada nota é localizada pela chave e recebe os valores dos impostos do XML (totais e itens), sem consultar a Receita. Antes de gravar, você vê quais notas foram encontradas.</p>
            <input type="file" id="xml_impostos" class="form-control-file" accept=".xml,text/xml,application/xml" multiple>`,
        showCancelButton: true,
        confirmButtonText: "Conferir arquivos",
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#375265",
        preConfirm: async () => {
            const arquivos = [...(document.getElementById("xml_impostos").files || [])];
            if (!arquivos.length) {
                Swal.showValidationMessage("Selecione ao menos um arquivo XML.");
                return false;
            }
            if (arquivos.length > 50) {
                Swal.showValidationMessage("Selecione no máximo 50 arquivos por vez.");
                return false;
            }
            const grandes = arquivos.filter((a) => a.size > 5 * 1024 * 1024).map((a) => a.name);
            if (grandes.length) {
                Swal.showValidationMessage(`Arquivo acima de 5 MB: ${grandes.join(", ")}`);
                return false;
            }
            return Promise.all(arquivos.map(async (a) => ({ nome: a.name, conteudo: await lerArquivo(a) })));
        },
    });
    if (!escolha.isConfirmed || !escolha.value) return;
    const arquivos = escolha.value;

    const conferencia = await api_requisicao("POST", "/faturamentos/impostos_xml?simular=1", { arquivos });
    if (!conferencia.ok) {
        avisarErroApi(conferencia, titulo);
        return;
    }
    const encontradas = conferencia.dados.encontradas || 0;
    const confirmacao = await Swal.fire({
        icon: encontradas ? "question" : "warning",
        title: titulo,
        width: 760,
        html: `<p class="text-left">${encontradas ? `<b>${encontradas}</b> ${encontradas === 1 ? "nota encontrada" : "notas encontradas"}. Deseja atualizar os valores dos impostos?` : "Nenhuma nota foi encontrada pelos arquivos enviados."}</p>
            <div class="text-left" style="max-height: 50vh; overflow:auto">${resumoXml(conferencia.dados.resumo || [])}</div>`,
        showCancelButton: !!encontradas,
        showConfirmButton: true,
        confirmButtonText: encontradas ? "Atualizar impostos" : "Fechar",
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#375265",
    });
    if (!encontradas || !confirmacao.isConfirmed) return;

    const r = await api_requisicao("POST", "/faturamentos/impostos_xml", { arquivos });
    if (!r.ok) {
        avisarErroApi(r, titulo);
        return;
    }
    await Swal.fire({
        icon: r.dados.atualizadas ? "success" : "warning",
        title: r.dados.atualizadas ? "Impostos atualizados" : titulo,
        width: 760,
        html: `<p class="text-left">${r.dados.atualizadas} ${r.dados.atualizadas === 1 ? "nota atualizada" : "notas atualizadas"}. A alteração fica no histórico de cada nota.</p>
            <div class="text-left" style="max-height: 50vh; overflow:auto">${resumoXml(r.dados.resumo || [])}</div>`,
        confirmButtonColor: "#375265",
    });
}

/* ------------------------------------------------------------------ informações fiscais dos produtos */

const FILTROS_LISTAGEM = ["texto", "ent_sai", "filial", "serie", "situacao_nfe", "data_inicial", "data_final", "avancado"];

/**
 * Exporta (XLSX ou CSV) os itens das notas com os filtros atuais da listagem: { texto, ent_sai, filial, serie,
 * situacao_nfe, data_inicial, data_final, avancado, avancado_texto }. Sem `formato`, pergunta.
 * Acima de 1.000 itens a exportação vai para o segundo plano (sino de notificações).
 */
export async function exportarInformacoesFiscais(filtros = {}, formato = null) {
    const titulo = "Informações fiscais dos produtos";
    if (!formato) {
        const escolha = await Swal.fire({
            icon: "question",
            title: titulo,
            text: "Exportar os itens das notas filtradas na listagem, com NCM, CFOP, CST e os impostos de cada item.",
            showDenyButton: true,
            showCancelButton: true,
            confirmButtonText: '<i class="fas fa-file-excel mr-1"></i>XLSX',
            denyButtonText: '<i class="fas fa-file-csv mr-1"></i>CSV',
            cancelButtonText: "Cancelar",
            confirmButtonColor: "#375265",
            denyButtonColor: "#5f7a8f",
        });
        if (escolha.isDismissed) return;
        formato = escolha.isConfirmed ? "xlsx" : "csv";
    }
    const params = new URLSearchParams();
    FILTROS_LISTAGEM.forEach((c) => { if (filtros[c] !== undefined && filtros[c] !== null && String(filtros[c]) !== "") params.set(c, filtros[c]); });
    const total = await api_requisicao("GET", `/faturamentos/informacoes_fiscais?somente_total=1&${params.toString()}`);
    if (!total.ok) {
        avisarErroApi(total, titulo);
        return;
    }
    if (!Number(total.dados.total)) {
        Swal.fire({ icon: "info", title: titulo, text: "Nenhum item nas notas filtradas." });
        return;
    }
    if (filtros.avancado_texto) params.set("avancado_texto", filtros.avancado_texto);
    await abrirExportacao({ url: `${rota(`exportar/fiscais/${formato}`)}?${params.toString()}`, formato, total: Number(total.dados.total), titulo });
}
