import { formularioRecibo, lerRecibo, validarRecibo, ligarValidacaoRecibo, confirmarEnvio, postarEnvio } from "../../../helpers/recibo_proprietario.js";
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
            // Formulário comum do recibo (helpers/recibo_proprietario.js), também usado pela Consulta recibos do proprietário
            $m.find(".modal-body").html(formularioRecibo({
                dataFaturamento: d.data_faturamento, referencia: d.referencia, modelos: lista(d.modelos_email), comProprietario: true, comTipoPessoa: true,
            }));
            if (window.iniciarSegmentos) window.iniciarSegmentos($m.get(0));
            $m.find(".modal-footer").prepend(`
                <button type="button" class="btn btn-outline-secondary" id="rc_enviar"><i class="fas fa-envelope mr-1"></i>Enviar por e-mail</button>
                <button type="button" class="btn btn-primary" id="rc_gerar"><i class="fas fa-file-pdf mr-1"></i>Gerar PDF</button>`);
            $("#rc_data_pagamento").trigger("focus");
        }
        desenharProprietarios();
    }

    $m.on("change", "#rc_tipo_pessoa", carregar);
    ligarValidacaoRecibo($m);
    $m.on("click", "#rc_gerar", () => {
        if (!validarRecibo()) return;
        const { modelo, mensagem, ...p } = lerRecibo();
        const params = new URLSearchParams(Object.fromEntries(Object.entries(p).filter(([, v]) => v !== "")));
        abrirAba(`${base()}/realty/transfer_orders/recibo/${encodeURIComponent(r.codigo)}?${params}`);
    });
    $m.on("click", "#rc_enviar", async () => {
        if (!validarRecibo()) return;
        const p = lerRecibo();
        const alvo = p.proprietario ? proprietarios.filter((x) => String(x.proprietario) === String(p.proprietario)) : proprietarios;
        if (!alvo.length) return Swal.fire({ icon: "info", title: "Nada a enviar", text: "Nenhum proprietário com recibo no filtro escolhido." });
        if (!(await confirmarEnvio(alvo.map((x) => ({ codigo: x.proprietario, nome: x.nome, email_valido: x.email_valido }))))) return;
        // POST realty/transfer_orders/recibo_enviar/{id} (rota do front, que monta os PDFs e chama a API a cada proprietário)
        await postarEnvio(`${base()}/realty/transfer_orders/recibo_enviar/${encodeURIComponent(r.codigo)}`, {
            proprietarios: p.proprietario ? [Number(p.proprietario)] : [],
            data_pagamento: p.data_pagamento, tipo_pessoa: Number(p.tipo_pessoa) || 0,
            data_faturamento: p.data_faturamento, referencia: p.referencia,
            modelo: p.modelo, mensagem: p.mensagem,
        }, $("#rc_enviar"));
        carregar();
    });
    carregar();
}
