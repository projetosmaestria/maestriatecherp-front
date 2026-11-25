import { avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, dataBr, base, janela, consultar, falhou } from "../../../helpers/acoes_registro.js";

/*
 * Relatórios da ordem de faturamento de repasse (menu "Mais ações", permissão 456.05), gerados pelo próprio front
 * (Transfer_orders::relatorioMovimento, ::recibo e ::reciboEnviar) com os dados da API:
 *   - Movimento da ordem: filtros de proprietário, locatário e box/imóvel (opções em GET /ordem_repasse/:id/relatorio_movimento),
 *     nova página por proprietário e total geral; o PDF abre em outra aba;
 *   - Recibo do proprietário (Emissão do Recibo desta Ordem do desktop): data do pagamento (obrigatória), tipo de pessoa,
 *     proprietário, data de faturamento e referência (valores iniciais em GET /ordem_repasse/:id/recibo/opcoes);
 *     "Gerar PDF" abre o recibo em outra aba (com a ordem faturada grava a emissão) e "Enviar por e-mail" manda um
 *     e-mail por proprietário com o PDF anexo, com o modelo de e-mail escolhido.
 */

const lista = (v) => (Array.isArray(v) ? v : []);
const subtituloOrdem = (r) => `Ordem ${escapar(r.codigo)}${r.descricao ? ` · ${escapar(r.descricao)}` : ""}`;
const rotuloOpcao = (o) => {
    const codigo = o.codigo ?? o.id ?? "";
    const nome = o.nome || o.descricao || "";
    const fantasia = o.fantasia && o.fantasia !== nome ? ` (${o.fantasia})` : "";
    return `${codigo}${nome ? ` - ${nome}` : ""}${fantasia}`;
};
const selectTodos = (id, itens, rotuloTodos = "Todos") => `<select id="${id}" class="form-control"><option value="">${rotuloTodos}</option>${itens.map((o) => `<option value="${escapar(o.codigo ?? o.id)}">${escapar(rotuloOpcao(o))}</option>`).join("")}</select>`;
const abrirAba = (url) => { window.open(url, "_blank", "noopener"); };

/* ---------- Movimento da ordem ---------- */

export async function relatorioMovimento(r) {
    const $m = janela("Relatório do movimento", `${subtituloOrdem(r)} · lançamentos do repasse por proprietário e locação`, "modal-lg");
    let opcoes;
    try { opcoes = ((await consultar(`/ordem_repasse/${encodeURIComponent(r.codigo)}/relatorio_movimento`)) || {}).opcoes || {}; } catch (erro) { return falhou($m, erro); }
    $m.find(".modal-body").html(`
        <div class="form-row">
            <div class="form-group col-12"><label for="rm_proprietario">Proprietário</label>${selectTodos("rm_proprietario", lista(opcoes.proprietarios))}</div>
            <div class="form-group col-12 col-md-6"><label for="rm_locatario">Locatário</label>${selectTodos("rm_locatario", lista(opcoes.locatarios))}</div>
            <div class="form-group col-12 col-md-6"><label for="rm_imovel">Box / imóvel</label>${selectTodos("rm_imovel", lista(opcoes.imoveis))}</div>
        </div>
        <div class="custom-control custom-checkbox mb-1">
            <input type="checkbox" class="custom-control-input" id="rm_total_geral" checked>
            <label class="custom-control-label" for="rm_total_geral">Mostrar o total geral no fim</label>
        </div>
        <div class="custom-control custom-checkbox">
            <input type="checkbox" class="custom-control-input" id="rm_nova_pagina">
            <label class="custom-control-label" for="rm_nova_pagina">Cada proprietário em uma nova página</label>
        </div>`);
    $m.find(".modal-footer").prepend('<button type="button" class="btn btn-primary" id="rm_gerar"><i class="fas fa-file-pdf mr-1"></i>Gerar PDF</button>');
    $m.on("click", "#rm_gerar", () => {
        const params = new URLSearchParams({
            proprietario: $("#rm_proprietario").val() || "",
            locatario: $("#rm_locatario").val() || "",
            imovel: $("#rm_imovel").val() || "",
            nova_pagina: $("#rm_nova_pagina").is(":checked") ? "S" : "N",
            total_geral: $("#rm_total_geral").is(":checked") ? "S" : "N",
        });
        abrirAba(`${base()}/realty/transfer_orders/relatorio_movimento/${encodeURIComponent(r.codigo)}?${params}`);
    });
}

/* ---------- Recibo do proprietário ---------- */

const TIPOS_PESSOA = [["0", "Todos"], ["1", "Jurídica"], ["2", "Física"]];

export function reciboProprietario(r) {
    const $m = janela("Recibo do proprietário", `${subtituloOrdem(r)} · um recibo por proprietário`, "modal-lg");
    let proprietarios = [];
    let carregou = false;

    const opcaoProprietario = (p) => {
        const extras = [p.email_valido ? "" : "sem e-mail válido", p.data_envio_email && /^\d{4}/.test(p.data_envio_email) && !/^0000/.test(p.data_envio_email) ? `enviado em ${dataBr(p.data_envio_email)}` : ""].filter(Boolean);
        return `<option value="${escapar(p.proprietario)}">${escapar(`${p.proprietario} - ${p.nome || ""}`)}${extras.length ? ` (${escapar(extras.join(", "))})` : ""}</option>`;
    };
    const desenharProprietarios = () => {
        const atual = $("#rc_proprietario").val() || "";
        $("#rc_proprietario").html(`<option value="">Todos (${proprietarios.length.toLocaleString("pt-BR")})</option>${proprietarios.map(opcaoProprietario).join("")}`).val(atual);
        if ($("#rc_proprietario").val() === null) $("#rc_proprietario").val("");
        const semEmail = proprietarios.filter((p) => !p.email_valido).length;
        $("#rc_resumo").html(proprietarios.length
            ? `${proprietarios.length.toLocaleString("pt-BR")} proprietário(s) com recibo${semEmail ? ` · <span class="text-warning">${semEmail.toLocaleString("pt-BR")} sem e-mail válido</span>` : ""}`
            : "Nenhum proprietário desta ordem tem recibo (só entram os proprietários com taxa de administração na pré-nota).");
    };

    async function carregar() {
        const tipo = $("#rc_tipo_pessoa").length ? $("#rc_tipo_pessoa").val() : "0";
        let d;
        try { d = await consultar(`/ordem_repasse/${encodeURIComponent(r.codigo)}/recibo/opcoes?tipo_pessoa=${encodeURIComponent(tipo || "0")}`); } catch (erro) { return falhou($m, erro); }
        d = d || {};
        proprietarios = lista(d.proprietarios);
        if (!carregou) {
            carregou = true;
            const modelos = lista(d.modelos_email);
            $m.find(".modal-body").html(`
                <div class="form-row">
                    <div class="form-group col-12 col-md-6">
                        <label for="rc_data_pagamento" class="obrigatorio">Data do pagamento</label>
                        <input type="date" id="rc_data_pagamento" class="form-control">
                    </div>
                    <div class="form-group col-12 col-md-6">
                        <label for="rc_tipo_pessoa">Tipo de pessoa</label>
                        <select id="rc_tipo_pessoa" class="form-control" data-segmentos>${TIPOS_PESSOA.map(([v, t]) => `<option value="${v}">${t}</option>`).join("")}</select>
                    </div>
                    <div class="form-group col-12">
                        <label for="rc_proprietario">Proprietário</label>
                        <select id="rc_proprietario" class="form-control"></select>
                        <div class="ajuda" id="rc_resumo"></div>
                    </div>
                    <div class="form-group col-12 col-md-6">
                        <label for="rc_data_faturamento">Data de faturamento</label>
                        <input type="date" id="rc_data_faturamento" class="form-control" value="${escapar(String(d.data_faturamento || "").slice(0, 10))}">
                    </div>
                    <div class="form-group col-12 col-md-6">
                        <label for="rc_referencia">Referência</label>
                        <input type="text" id="rc_referencia" class="form-control" maxlength="200" value="${escapar(d.referencia || "")}">
                        <div class="ajuda">Texto impresso no recibo.</div>
                    </div>
                </div>
                <div class="campo-alerta d-none mb-2" id="rc_alerta"></div>
                <div>
                    <details class="border rounded p-2">
                        <summary class="font-weight-bold">Envio por e-mail</summary>
                        <div class="form-row mt-2">
                            <div class="form-group col-12">
                                <label for="rc_modelo">Modelo de e-mail</label>
                                <select id="rc_modelo" class="form-control"><option value="">Sem modelo (texto padrão)</option>${modelos.map((x) => `<option value="${escapar(x.id ?? x.codigo)}">${escapar(x.descricao || x.nome || x.id)}</option>`).join("")}</select>
                            </div>
                            <div class="form-group col-12 mb-0">
                                <label for="rc_mensagem">Mensagem</label>
                                <textarea id="rc_mensagem" class="form-control" rows="3" placeholder="Opcional: acrescentada ao texto do modelo"></textarea>
                                <div class="ajuda">Um e-mail para cada proprietário, com o recibo dele em PDF, pelo servidor de e-mail do financeiro da empresa da ordem.</div>
                            </div>
                        </div>
                    </details>
                </div>`);
            if (window.iniciarSegmentos) window.iniciarSegmentos($m.get(0));
            $m.find(".modal-footer").prepend(`
                <button type="button" class="btn btn-outline-secondary" id="rc_enviar"><i class="fas fa-envelope mr-1"></i>Enviar por e-mail</button>
                <button type="button" class="btn btn-primary" id="rc_gerar"><i class="fas fa-file-pdf mr-1"></i>Gerar PDF</button>`);
            $("#rc_data_pagamento").trigger("focus");
        }
        desenharProprietarios();
    }

    const parametros = () => ({
        data_pagamento: $("#rc_data_pagamento").val() || "",
        tipo_pessoa: $("#rc_tipo_pessoa").val() || "0",
        proprietario: $("#rc_proprietario").val() || "",
        data_faturamento: $("#rc_data_faturamento").val() || "",
        referencia: String($("#rc_referencia").val() || "").trim(),
    });
    const validar = () => {
        $("#rc_data_pagamento").toggleClass("is-invalid", !$("#rc_data_pagamento").val());
        if ($("#rc_data_pagamento").val()) { $("#rc_alerta").addClass("d-none"); return true; }
        $("#rc_alerta").removeClass("d-none").text("Informe a data do pagamento.");
        $("#rc_data_pagamento").trigger("focus");
        return false;
    };

    $m.on("change", "#rc_tipo_pessoa", carregar);
    $m.on("input change", "#rc_data_pagamento", () => { if ($("#rc_data_pagamento").val()) validar(); });
    $m.on("click", "#rc_gerar", () => {
        if (!validar()) return;
        const p = parametros();
        const params = new URLSearchParams(Object.fromEntries(Object.entries(p).filter(([, v]) => v !== "")));
        abrirAba(`${base()}/realty/transfer_orders/recibo/${encodeURIComponent(r.codigo)}?${params}`);
    });
    $m.on("click", "#rc_enviar", async () => {
        if (!validar()) return;
        const p = parametros();
        const alvo = p.proprietario ? proprietarios.filter((x) => String(x.proprietario) === String(p.proprietario)) : proprietarios;
        if (!alvo.length) return Swal.fire({ icon: "info", title: "Nada a enviar", text: "Nenhum proprietário com recibo no filtro escolhido." });
        const semEmail = alvo.filter((x) => !x.email_valido);
        const ok = await Swal.fire({
            icon: "question",
            title: `Enviar o recibo por e-mail para ${alvo.length === 1 ? "1 proprietário" : `${alvo.length.toLocaleString("pt-BR")} proprietários`}?`,
            html: semEmail.length
                ? `<p class="text-left mb-1">${semEmail.length === alvo.length ? "Nenhum deles" : `${semEmail.length.toLocaleString("pt-BR")} deles não`} tem e-mail válido no cadastro e ${semEmail.length === 1 ? "fica" : "ficam"} de fora:</p>
                   <ul class="text-left small mb-0" style="max-height:160px;overflow:auto">${semEmail.map((x) => `<li>${escapar(`${x.proprietario} - ${x.nome || ""}`)}</li>`).join("")}</ul>`
                : "",
            showCancelButton: true, confirmButtonText: "Enviar", cancelButtonText: "Voltar",
        });
        if (!ok.isConfirmed) return;
        await enviarRecibo(r, {
            proprietarios: p.proprietario ? [Number(p.proprietario)] : [],
            data_pagamento: p.data_pagamento, tipo_pessoa: Number(p.tipo_pessoa) || 0,
            data_faturamento: p.data_faturamento, referencia: p.referencia,
            modelo: Number($("#rc_modelo").val()) || 0, mensagem: String($("#rc_mensagem").val() || ""),
        });
        carregar();
    });
    carregar();
}

/** POST realty/transfer_orders/recibo_enviar/{id} (rota do front, que monta os PDFs e chama a API a cada proprietário). */
async function enviarRecibo(r, corpo) {
    const $botao = $("#rc_enviar");
    const htmlBotao = $botao.html();
    $botao.prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1" aria-hidden="true"></span>Enviando…');
    let status = 0;
    let dados = null;
    try {
        const resposta = await fetch(`${base()}/realty/transfer_orders/recibo_enviar/${encodeURIComponent(r.codigo)}`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
            body: JSON.stringify(corpo),
        });
        status = resposta.status;
        dados = await resposta.json().catch(() => null);
    } catch (e) {
        console.error(e);
    } finally {
        $botao.prop("disabled", false).html(htmlBotao);
    }
    if (status !== 200 || !dados) {
        return avisarErroApi({ ok: false, status, dados, mensagem: (dados && dados.message) || "" }, "Não foi possível enviar o recibo");
    }
    const falhas = lista(dados.falhas);
    const enviados = Number(dados.enviados) || 0;
    return Swal.fire({
        icon: falhas.length ? (enviados ? "warning" : "error") : "success",
        title: enviados ? `Recibo enviado (${enviados.toLocaleString("pt-BR")})` : "Nenhum e-mail enviado",
        html: `<div class="text-left">${escapar(dados.message || "")}
            ${falhas.length ? `<p class="mt-2 mb-1"><b>Não enviados</b></p><ul class="small mb-0" style="max-height:200px;overflow:auto">${falhas.map((f) => `<li><b>${escapar(`${f.proprietario} - ${f.nome || ""}`)}</b>: ${escapar(f.motivo || "")}</li>`).join("")}</ul>` : ""}
        </div>`,
    });
}
