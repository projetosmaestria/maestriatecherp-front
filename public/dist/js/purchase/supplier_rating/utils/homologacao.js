import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, dataBr, janela, consultar, falhou } from "../../../helpers/acoes_registro.js";

/*
 * Homologação e documentos do fornecedor (Avaliação de fornecedores, etapa 3; decisão 9 de 13/11/2026), numa janela:
 * situação (em homologação, homologado, reprovado), criticidade, categorias que ele atende, documentos exigidos pela
 * parametrização e entregues (com validade) e pendências. API: /fornecedor_homologacao/:fornecedor (002.01 ou 1029.01
 * para ver; 002.03 para alterar — sem a permissão os botões aparecem e a API responde com o caminho da liberação).
 * O arquivo do documento fica também nos anexos do fornecedor do SAX desktop.
 */

const VALIDADE = {
    em_dia: ["badge-success", "Em dia"],
    vence: ["badge-warning", "Vence logo"],
    vencido: ["badge-danger", "Vencido"],
    sem_validade: ["badge-light border", "Sem validade"],
};
const SITUACAO_COR = { H: "badge-success", E: "badge-warning", R: "badge-danger", "": "badge-light border" };
const TIPOS = ["application/pdf", "image/jpeg", "image/png"];
const url = (f, resto = "") => `/fornecedor_homologacao/${encodeURIComponent(f)}${resto}`;

function lerArquivo(input) {
    const arq = input && input.files && input.files[0];
    if (!arq) return Promise.resolve(null);
    if (!TIPOS.includes(arq.type)) return Promise.reject(new Error("Envie o documento em PDF, JPG ou PNG."));
    if (arq.size > 5 * 1024 * 1024) return Promise.reject(new Error("O arquivo passa de 5 MB."));
    return new Promise((ok, erro) => {
        const leitor = new FileReader();
        leitor.onload = () => ok({ nome: arq.name, tipo: arq.type, conteudo: String(leitor.result) });
        leitor.onerror = () => erro(new Error("Não foi possível ler o arquivo."));
        leitor.readAsDataURL(arq);
    });
}

/** Abre o arquivo do documento (a API exige os cabeçalhos de acesso, então vem por fetch). */
async function abrirArquivo(fornecedor, id, nome) {
    try {
        const r = await fetch(`${window.api_url}${url(fornecedor, `/documentos/${id}/arquivo`)}`, { headers: window.headers });
        if (!r.ok) {
            const d = await r.json().catch(() => null);
            return avisarErroApi({ ok: false, status: r.status, dados: d, mensagem: (d && d.message) || "" }, "Arquivo do documento");
        }
        const blob = await r.blob();
        const link = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = link;
        a.target = "_blank";
        a.rel = "noopener";
        if (!/pdf|image/.test(blob.type)) a.download = nome || "documento";
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(link), 60000);
    } catch (e) {
        Swal.fire("Arquivo do documento", "Não foi possível abrir o arquivo agora. Tente novamente.", "warning");
    }
}

function desenhar($m, d, fornecedor) {
    const opcoesSituacao = Object.entries(d.situacoes || {}).map(([v, t]) => `<option value="${v}"${d.situacao === v ? " selected" : ""}>${escapar(t)}</option>`).join("");
    const opcoesCrit = Object.entries(d.criticidades || {}).map(([v, t]) => `<option value="${v}"${d.criticidade === v ? " selected" : ""}>${escapar(t)}</option>`).join("");
    const pend = (d.pendencias || []).length
        ? `<div class="alert alert-warning py-2"><b>Pendências para homologar:</b><ul class="mb-0 pl-3">${d.pendencias.map((p) => `<li>${escapar(p.nome)}: ${escapar(p.motivo)}</li>`).join("")}</ul></div>`
        : (d.documentos_tipos || []).some((t) => t.exigido) ? '<div class="alert alert-success py-2 mb-2"><i class="fas fa-check-circle mr-1"></i>Documentos exigidos em dia.</div>' : "";
    const cats = (d.categorias || []).length
        ? d.categorias.map((c) => `<span class="badge badge-light border mr-1" title="${c.permite_sem_homologacao ? "Fornecedor sem homologação pode receber pedido desta categoria" : "Só fornecedor homologado recebe pedido desta categoria"}">${escapar(c.nome)}${c.permite_sem_homologacao ? "" : ' <i class="fas fa-lock"></i>'}</span>`).join("")
        : '<span class="text-muted">nenhuma compra nos últimos 24 meses</span>';
    const linhas = (d.documentos || []).map((x) => {
        const [cor, rotulo] = VALIDADE[x.validade_situacao] || VALIDADE.sem_validade;
        const dias = x.validade_situacao === "vence" ? ` (${x.dias_para_vencer} dia(s))` : "";
        return `<tr>
            <td>${escapar(x.documento)}${x.observacao ? `<div class="grid-subtitulo">${escapar(x.observacao)}</div>` : ""}</td>
            <td class="text-nowrap">${x.validade ? dataBr(x.validade) : "—"} <span class="badge ${cor}">${rotulo}${dias}</span></td>
            <td>${x.tem_arquivo ? `<a href="#" data-hom-arquivo="${x.id}" data-nome="${escapar(x.nome_arquivo)}"><i class="far fa-file mr-1"></i>${escapar(x.nome_arquivo || "Abrir")}</a>` : '<span class="text-muted">sem arquivo</span>'}
                <div class="grid-subtitulo">${escapar(x.usuario_nome || "")} · ${escapar(x.data_cadastro || "")}</div></td>
            <td class="text-right text-nowrap">
                <button type="button" class="btn btn-sm btn-outline-secondary" data-hom-editar="${x.id}" data-validade="${escapar(x.validade || "")}" data-observacao="${escapar(x.observacao || "")}" title="Renovar: nova validade ou novo arquivo"><i class="fas fa-sync-alt"></i></button>
                <button type="button" class="btn btn-sm btn-outline-danger" data-hom-excluir="${x.id}" data-nome="${escapar(x.documento)}" title="Excluir o documento"><i class="fas fa-trash-alt"></i></button>
            </td></tr>`;
    });
    const tipos = (d.documentos_tipos || []).map((t) => `<option value="${t.id}" data-validade="${t.exige_validade ? "S" : "N"}">${escapar(t.nome)}${t.exigido ? " (exigido)" : ""}</option>`).join("");
    const exigidos = (d.documentos_tipos || []).filter((t) => t.exigido).map((t) => escapar(t.nome));
    $m.find(".modal-body").html(`
        <div class="row">
            <div class="col-lg-5 mb-3">
                <h6 class="mb-2">Situação <span class="badge ${SITUACAO_COR[d.situacao] || SITUACAO_COR[""]}">${escapar(d.situacao_rotulo)}</span></h6>
                ${d.data_situacao ? `<p class="small text-muted mb-2">Desde ${escapar(d.data_situacao)}${d.usuario_nome ? ` · ${escapar(d.usuario_nome)}` : ""}</p>` : ""}
                <form id="hom_form" novalidate>
                    <div class="form-group mb-2"><label for="hom_situacao" class="obrigatorio">Situação</label>
                        <select id="hom_situacao" class="form-control">${d.situacao ? "" : '<option value="">Escolha</option>'}${opcoesSituacao}</select></div>
                    <div class="form-group mb-2"><label for="hom_criticidade">Criticidade</label>
                        <select id="hom_criticidade" class="form-control"><option value="">Não informada</option>${opcoesCrit}</select>
                        <small class="ajuda">Peso do fornecedor para a empresa (estratégico, alavancagem, gargalo, rotina).</small></div>
                    <div class="form-group mb-2"><label for="hom_observacao">Observação</label>
                        <textarea id="hom_observacao" class="form-control" rows="2" maxlength="500">${escapar(d.observacao)}</textarea>
                        <small class="ajuda">Obrigatória para reprovar (conte o motivo).</small></div>
                    <button type="submit" class="btn btn-primary">Gravar homologação</button>
                </form>
                <h6 class="mt-3 mb-1">Categorias que atende</h6>
                <div>${cats}</div>
                <p class="small text-muted mt-1 mb-0">Pelos produtos e serviços dos orçamentos e pedidos dos últimos 24 meses. <i class="fas fa-lock"></i> = só fornecedor homologado recebe pedido.</p>
            </div>
            <div class="col-lg-7">
                ${pend}
                ${exigidos.length ? `<p class="small mb-2">Exigidos pela parametrização para as categorias dele: ${exigidos.join(", ")}.</p>` : '<p class="small text-muted mb-2">Nenhum documento é exigido para as categorias que ele atende (Parametrização da avaliação de fornecedores).</p>'}
                <div class="table-responsive"><table class="table table-sm grid-padrao mb-2"><thead><tr><th>Documento</th><th>Validade</th><th>Arquivo</th><th class="text-right"><span class="sr-only">Ações</span></th></tr></thead>
                    <tbody>${linhas.join("") || '<tr><td colspan="4" class="text-muted">Nenhum documento entregue.</td></tr>'}</tbody></table></div>
                <form id="hom_doc_form" class="border rounded p-2" novalidate>
                    <h6 class="mb-2">Anexar documento</h6>
                    <div class="form-row">
                        <div class="form-group col-md-6 mb-2"><label for="hom_doc_tipo" class="obrigatorio">Documento</label><select id="hom_doc_tipo" class="form-control">${tipos}</select></div>
                        <div class="form-group col-md-6 mb-2"><label for="hom_doc_validade" id="hom_doc_validade_rotulo">Validade</label><input type="date" id="hom_doc_validade" class="form-control"></div>
                    </div>
                    <div class="form-group mb-2"><label for="hom_doc_arquivo" class="obrigatorio">Arquivo (PDF, JPG ou PNG, até 5 MB)</label><input type="file" id="hom_doc_arquivo" class="form-control-file" accept="application/pdf,image/jpeg,image/png"></div>
                    <div class="form-group mb-2"><label for="hom_doc_obs">Observação</label><input type="text" id="hom_doc_obs" class="form-control" maxlength="255"></div>
                    <button type="submit" class="btn btn-outline-secondary"><i class="fas fa-paperclip mr-1"></i>Anexar</button>
                    <small class="ajuda d-block mt-1">O arquivo também aparece nos anexos do cadastro do fornecedor no SAX desktop.</small>
                </form>
            </div>
        </div>`);
    const marcarValidade = () => {
        const exige = $("#hom_doc_tipo option:selected").data("validade") === "S";
        $("#hom_doc_validade_rotulo").toggleClass("obrigatorio", exige);
    };
    $m.find("#hom_doc_tipo").on("change", marcarValidade);
    marcarValidade();
    $m.find("#hom_situacao").trigger("focus");

    $m.find("#hom_form").on("submit", async (e) => {
        e.preventDefault();
        const corpo = { situacao: $("#hom_situacao").val(), criticidade: $("#hom_criticidade").val(), observacao: String($("#hom_observacao").val() || "").trim() };
        if (!corpo.situacao) return Swal.fire("Homologação", "Escolha a situação.", "warning");
        if (corpo.situacao === "R" && !corpo.observacao) { $("#hom_observacao").trigger("focus"); return Swal.fire("Homologação", "Conte o motivo da reprovação na observação.", "warning"); }
        const r = await api_requisicao("PUT", url(fornecedor), corpo);
        if (!r.ok) return avisarErroApi(r, "Não foi possível gravar a homologação");
        toastr.success(r.mensagem || "Homologação gravada.");
        recarregar($m, fornecedor);
    });
    $m.find("#hom_doc_form").on("submit", async (e) => {
        e.preventDefault();
        const pendentes = [];
        const exige = $("#hom_doc_tipo option:selected").data("validade") === "S";
        if (!$("#hom_doc_tipo").val()) pendentes.push("Documento");
        if (exige && !$("#hom_doc_validade").val()) pendentes.push("Validade");
        if (!$("#hom_doc_arquivo")[0].files.length) pendentes.push("Arquivo");
        if (pendentes.length) return Swal.fire("Anexar documento", `Preencha: ${pendentes.join(", ")}.`, "warning");
        let arquivo;
        try { arquivo = await lerArquivo($("#hom_doc_arquivo")[0]); } catch (err) { return Swal.fire("Anexar documento", err.message, "warning"); }
        const r = await api_requisicao("POST", url(fornecedor, "/documentos"), {
            documento_id: Number($("#hom_doc_tipo").val()), validade: $("#hom_doc_validade").val() || "", observacao: String($("#hom_doc_obs").val() || "").trim(), arquivo,
        });
        if (!r.ok) return avisarErroApi(r, "Não foi possível anexar o documento");
        toastr.success(r.mensagem || "Documento anexado.");
        recarregar($m, fornecedor);
    });
    $m.find("[data-hom-arquivo]").on("click", function (e) {
        e.preventDefault();
        abrirArquivo(fornecedor, $(this).data("hom-arquivo"), $(this).data("nome"));
    });
    $m.find("[data-hom-excluir]").on("click", async function () {
        const id = $(this).data("hom-excluir");
        const c = await Swal.fire({ icon: "warning", title: "Excluir o documento?", text: `${$(this).data("nome")}: o arquivo também sai dos anexos do fornecedor.`, showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#dc2626" });
        if (!c.isConfirmed) return;
        const r = await api_requisicao("DELETE", url(fornecedor, `/documentos/${id}`));
        if (!r.ok) return avisarErroApi(r, "Não foi possível excluir o documento");
        toastr.success(r.mensagem || "Documento excluído.");
        recarregar($m, fornecedor);
    });
    $m.find("[data-hom-editar]").on("click", async function () {
        const id = $(this).data("hom-editar");
        const f = await Swal.fire({
            title: "Renovar o documento",
            html: `<div class="text-left"><label for="hom_ren_validade">Nova validade</label><input type="date" id="hom_ren_validade" class="form-control mb-2" value="${escapar($(this).data("validade") || "")}">
                <label for="hom_ren_obs">Observação</label><input type="text" id="hom_ren_obs" class="form-control mb-2" maxlength="255" value="${escapar($(this).data("observacao") || "")}">
                <label for="hom_ren_arquivo">Novo arquivo (opcional)</label><input type="file" id="hom_ren_arquivo" class="form-control-file" accept="application/pdf,image/jpeg,image/png"></div>`,
            showCancelButton: true, confirmButtonText: "Gravar", cancelButtonText: "Voltar", focusConfirm: false,
            preConfirm: async () => {
                try {
                    return { validade: $("#hom_ren_validade").val() || "", observacao: String($("#hom_ren_obs").val() || "").trim(), arquivo: await lerArquivo($("#hom_ren_arquivo")[0]) };
                } catch (err) { Swal.showValidationMessage(err.message); return false; }
            },
        });
        if (!f.isConfirmed) return;
        const corpo = { validade: f.value.validade, observacao: f.value.observacao };
        if (f.value.arquivo) corpo.arquivo = f.value.arquivo;
        const r = await api_requisicao("PUT", url(fornecedor, `/documentos/${id}`), corpo);
        if (!r.ok) return avisarErroApi(r, "Não foi possível alterar o documento");
        toastr.success(r.mensagem || "Documento alterado.");
        recarregar($m, fornecedor);
    });
}

async function recarregar($m, fornecedor) {
    let d;
    try { d = await consultar(url(fornecedor)); } catch (e) { return falhou($m, e); }
    $m.find(".grid-subtitulo").first().text(`${d.fornecedor.codigo} · ${d.fornecedor.nome}`);
    desenhar($m, d, fornecedor);
    aoAlterar();
}

let aoAlterar = () => {};

/** Abre a homologação do fornecedor. aoFechar: chamado depois de gravar algo (ex.: recarregar a prévia). */
export async function abrirHomologacao(fornecedor, { nome = "", alterou = null } = {}) {
    if (alterou) aoAlterar = alterou;
    const $m = janela("Homologação e documentos", `${escapar(fornecedor)}${nome ? ` · ${escapar(nome)}` : ""}`);
    let d;
    try { d = await consultar(url(fornecedor)); } catch (e) { return falhou($m, e); }
    desenhar($m, d, fornecedor);
}
