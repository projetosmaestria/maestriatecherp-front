import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, moeda, dataBr, janela, falhou } from "../../../helpers/acoes_registro.js";

/*
 * Etiqueta dos Correios do faturamento (pré-postagem; API: services/logistica/correios). A janela mostra a etiqueta da nota
 * ou, antes dela, o que falta, com a embalagem e o peso para completar. PDF ainda não pronto: pede de novo a mesma etiqueta.
 * Outra etiqueta só pelo botão próprio, com confirmação; a anterior fica no histórico.
 */

export const urlCorreios = (codigo, fim = "") => `/faturamentos/${encodeURIComponent(codigo)}/correios${fim}`;

/** A integração está ligada na empresa? (data-correios-empresas da .tela) */
export const correiosNaEmpresa = (filial) => String($(".tela[data-correios-empresas]").attr("data-correios-empresas") || "").split(",").includes(String(filial));

export const listaErros = (erros) => `<ul class="mb-0 pl-3">${erros.map((e) => `<li>${escapar(e)}</li>`).join("")}</ul>`;

/** Mostra um PDF na aba aberta no clique (depois da espera o navegador bloquearia uma nova). */
export function mostrarPdf(aba, blob) {
    const endereco = URL.createObjectURL(blob);
    if (aba) aba.location.href = endereco; else window.open(endereco, "_blank");
    setTimeout(() => URL.revokeObjectURL(endereco), 60000);
}

export function abaDeEspera(texto) {
    const aba = window.open("", "_blank");
    if (aba) aba.document.body.textContent = texto;
    return aba;
}

async function imprimirEtiqueta(codigo) {
    const aba = abaDeEspera("Buscando a etiqueta nos Correios…");
    try {
        const r = await fetch(api_url + urlCorreios(codigo, "/pdf"), { headers: { "token-api-sax": headers["token-api-sax"], "x-access-token": headers["x-access-token"] } });
        if (r.ok) return mostrarPdf(aba, await r.blob());
        const dados = await r.json().catch(() => ({}));
        if (aba) aba.close();
        if (dados.processando) return Swal.fire({ icon: "info", title: "Etiqueta em preparo", text: dados.message, confirmButtonText: "Entendi" });
        avisarErroApi({ ok: false, status: r.status, dados, mensagem: dados.message || "" }, "Não foi possível imprimir a etiqueta");
    } catch (e) {
        if (aba) aba.close();
        toastr.error("Não foi possível buscar a etiqueta agora. Tente novamente.");
    }
}

const n = (v) => (Number(v) > 0 ? String(v).replace(".", ",") : "");
const MEDIDAS = [["altura", "Altura (cm)"], ["largura", "Largura (cm)"], ["comprimento", "Comprimento (cm)"], ["diametro", "Diâmetro (cm)"]];

function resumoMedidas(e) {
    const m = e.tipo === "003" ? [e.comprimento, `ø ${n(e.diametro)}`] : [e.altura, e.largura, e.comprimento];
    return e.tipo === "001" ? "" : ` ${m.map((v) => (typeof v === "string" ? v : n(v) || "0")).join(" × ")} cm`;
}

function formulario(d) {
    const vazia = !d.embalagem.tipo;
    const atual = vazia ? d.embalagens.find((e) => e.padrao) || d.embalagem : d.embalagem;
    const cadastradas = d.embalagens.length ? `<div class="form-group"><label for="co_modelo">Embalagem cadastrada</label><select id="co_modelo" class="form-control">
        <option value="">Informar as medidas</option>${d.embalagens.map((e) => `<option value="${e.id}" ${vazia && e.padrao ? "selected" : ""}>${escapar(d.tipos[e.tipo])}${escapar(resumoMedidas(e))}${e.padrao ? " (padrão)" : ""}</option>`).join("")}</select></div>` : "";
    return `<div class="row">
        <div class="col-12 col-md-6">${cadastradas}</div>
        <div class="col-6 col-md-3"><div class="form-group"><label for="co_tipo" class="obrigatorio">Tipo</label><select id="co_tipo" class="form-control"><option value="">Escolha</option>
            ${Object.entries(d.tipos).map(([k, v]) => `<option value="${k}" ${k === atual.tipo ? "selected" : ""}>${escapar(v)}</option>`).join("")}</select></div></div>
        <div class="col-6 col-md-3"><div class="form-group"><label for="co_peso" class="obrigatorio">Peso (kg)</label><input id="co_peso" class="form-control" inputmode="decimal" autocomplete="off" value="${n(d.peso)}"></div></div>
        ${MEDIDAS.map(([k, r]) => `<div class="col-6 col-md-3" data-medida="${k}"><div class="form-group"><label for="co_${k}" class="obrigatorio">${r}</label><input id="co_${k}" class="form-control" inputmode="decimal" autocomplete="off" value="${n(atual[k])}"></div></div>`).join("")}
    </div><p class="ajuda mb-0">A embalagem fica gravada na nota. O peso vale só para a etiqueta: o da nota não muda.</p>`;
}

const pessoa = (p) => `<b>${escapar(p.nome || "Sem nome")}</b><br>${escapar([p.logradouro, p.numero, p.complemento].filter(Boolean).join(", "))}<br>${escapar([p.bairro, [p.cidade, p.uf].filter(Boolean).join("/"), p.cep].filter(Boolean).join(" · "))}`;

export async function abrirCorreios(codigo, titulo, aoMudar = () => {}) {
    const $m = janela("Etiqueta dos Correios", titulo, "modal-lg");
    let d = null;
    let nova = false;
    let erros = [];
    let avisos = [];
    let ocupado = false;

    function desenhar() {
        const e = d.etiqueta;
        const gerando = !e || nova;
        // O que se completa na própria janela não aparece como pendência do cadastro
        const cadastro = d.pendencias.filter((p) => !/^Informe /.test(p));
        const mostrar = erros.length ? erros : cadastro;
        $m.find(".modal-body").html(`
            ${avisos.map((a) => `<div class="alert alert-warning py-2">${escapar(a)}</div>`).join("")}
            ${e ? `<div class="border rounded p-2 mb-3"><div class="d-flex flex-wrap justify-content-between" style="gap:.25rem .75rem">
                <div><div class="grid-titulo grid-numero">${escapar(e.codigo)}</div><div class="grid-subtitulo">Gerada em ${dataBr(e.gerada_em)}${e.frete > 0 ? ` · frete ${moeda(e.frete)}` : ""}${e.titulo ? ` · título a receber ${e.titulo}` : ""}</div></div>
                <div><span class="badge badge-${e.impressa ? "success" : "info"}">${e.impressa ? "Impressa" : "Não impressa"}</span></div></div></div>` : ""}
            ${d.cobranca_pendente ? '<div class="alert alert-warning py-2">O título do frete do contrato do cliente ainda não foi gerado. <button type="button" class="btn btn-sm btn-outline-secondary ml-1" id="co_cobrar">Gerar o título</button></div>' : ""}
            ${gerando && mostrar.length ? `<div class="alert alert-warning" role="alert"><b>Falta completar:</b>${listaErros(mostrar)}</div>` : ""}
            ${gerando && !d.nota.autorizada ? '<div class="alert alert-light border py-2">A NF-e desta nota não está autorizada: a etiqueta sai sem a chave.</div>' : ""}
            <div class="row small mb-2"><div class="col-12 col-md-6 mb-2"><div class="text-muted">Destinatário</div>${pessoa(d.destinatario)}</div>
                <div class="col-12 col-md-6 mb-2"><div class="text-muted">Envio</div>${escapar(d.nota.transportadora || "Sem transportadora")}${d.nota.servico ? ` · serviço ${escapar(d.nota.servico)}` : ""}<br>
                Remetente: ${escapar(d.remetente.nome || "não informado")}${d.contrato ? " (contrato do cliente)" : ""}</div></div>
            ${gerando ? formulario(d) : ""}
            ${d.anteriores.length ? `<div class="mt-3 small"><div class="text-muted">Etiquetas anteriores</div>${d.anteriores.map((a) => `<div><span class="grid-numero">${escapar(a.codigo)}</span> · ${dataBr(a.gerada_em)}</div>`).join("")}</div>` : ""}`);
        $m.find(".modal-footer .co-acao").remove();
        $m.find(".modal-footer").prepend(gerando
            ? `${nova ? '<button type="button" class="btn btn-outline-secondary co-acao" id="co_voltar">Voltar</button>' : ""}<button type="button" class="btn btn-primary co-acao" id="co_gerar" ${cadastro.length ? "disabled" : ""}><i class="fas fa-mail-bulk mr-1"></i>${nova ? "Gerar outra etiqueta" : "Gerar etiqueta"}</button>`
            : `<button type="button" class="btn btn-outline-secondary co-acao" id="co_nova">Gerar outra</button>
               <button type="button" class="btn btn-outline-secondary co-acao" id="co_declaracao"><i class="fas fa-file-alt mr-1"></i>Declaração de conteúdo</button>
               <button type="button" class="btn btn-primary co-acao" id="co_imprimir"><i class="fas fa-print mr-1"></i>Imprimir etiqueta</button>`);
        medidas();
    }

    /** Só as medidas que o tipo da embalagem usa. */
    function medidas() {
        const usa = d.exigidas[$m.find("#co_tipo").val()] || [];
        $m.find("[data-medida]").each(function () { $(this).toggleClass("d-none", !usa.includes($(this).data("medida"))); });
    }

    async function carregar() {
        const r = await api_requisicao("GET", urlCorreios(codigo));
        if (!r.ok) { falhou($m, r); return false; }
        d = r.dados;
        desenhar();
        return true;
    }

    async function comBotao(botao, texto, fn) {
        if (ocupado) return;
        ocupado = true;
        const $b = $(botao);
        const html = $b.html();
        $b.prop("disabled", true).html(`<span class="spinner-border spinner-border-sm mr-1"></span>${texto}`);
        try { await fn(); } finally { ocupado = false; $b.prop("disabled", false).html(html); }
    }

    const lerEmbalagem = () => {
        const tipo = $m.find("#co_tipo").val();
        const usa = d.exigidas[tipo] || [];
        return { tipo, ...Object.fromEntries(MEDIDAS.map(([k]) => [k, usa.includes(k) ? $m.find(`#co_${k}`).val().trim() : ""])) };
    };

    $m.on("click", "#co_gerar", function () {
        const embalagem = lerEmbalagem();
        const peso = $m.find("#co_peso").val().trim();
        erros = [];
        if (!peso) erros.push("Informe o peso do pacote.");
        if (!embalagem.tipo) erros.push("Escolha o tipo da embalagem.");
        const faltam = MEDIDAS.filter(([k]) => (d.exigidas[embalagem.tipo] || []).includes(k) && !(Number(embalagem[k].replace(",", ".")) > 0));
        if (faltam.length) erros.push(`Informe da embalagem: ${faltam.map(([, r]) => r.replace(" (cm)", "").toLowerCase()).join(", ")}.`);
        if (erros.length) {
            // Mostra a lista sem redesenhar, para não perder o que foi digitado
            $m.find(".modal-body > .alert[role=alert]").remove();
            $m.find(".modal-body").prepend(`<div class="alert alert-warning" role="alert"><b>Falta completar:</b>${listaErros(erros)}</div>`);
            erros = [];
            return $m.find(!peso ? "#co_peso" : !embalagem.tipo ? "#co_tipo" : `#co_${faltam[0][0]}`).trigger("focus");
        }
        return comBotao(this, "Gerando…", async () => {
            const r = await api_requisicao("POST", urlCorreios(codigo), { nova, peso, embalagem });
            if (!r.ok) {
                const lista = (r.dados && r.dados.erros) || [];
                if (lista.length) {
                    $m.find(".modal-body > .alert[role=alert]").remove();
                    $m.find(".modal-body").prepend(`<div class="alert alert-warning" role="alert"><b>Falta completar:</b>${listaErros(lista)}</div>`);
                    return;
                }
                return avisarErroApi(r, "Não foi possível gerar a etiqueta");
            }
            toastr.success(r.dados.message);
            avisos = r.dados.avisos || [];
            nova = false;
            await carregar();
            aoMudar();
        });
    });
    $m.on("click", "#co_nova", async () => {
        const ok = await Swal.fire({
            icon: "warning", title: "Gerar outra etiqueta?", html: `A nota já tem a etiqueta <b>${escapar(d.etiqueta.codigo)}</b>. Outra etiqueta cria um novo envio nos Correios, com outro código. A anterior fica no histórico.<br><br><small class="text-muted">Se o PDF só está demorando, use "Imprimir etiqueta" de novo.</small>`,
            showCancelButton: true, confirmButtonText: "Continuar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
        });
        if (!ok.isConfirmed) return;
        nova = true;
        desenhar();
    });
    $m.on("click", "#co_voltar", () => { nova = false; desenhar(); });
    $m.on("click", "#co_imprimir", function () { comBotao(this, "Buscando…", async () => { await imprimirEtiqueta(codigo); await carregar(); }); });
    // Declaração em HTML vinda dos Correios: quadro isolado, sem executar scripts, no lugar da etiqueta
    $m.on("click", "#co_declaracao", function () {
        comBotao(this, "Buscando…", async () => {
            const r = await api_requisicao("GET", urlCorreios(codigo, "/declaracao"));
            if (!r.ok) return avisarErroApi(r, "Não foi possível abrir a declaração de conteúdo");
            const quadro = $('<iframe id="co_quadro" title="Declaração de conteúdo" sandbox="allow-same-origin allow-modals" class="w-100 border rounded" style="height:55vh"></iframe>')[0];
            quadro.srcdoc = r.dados.html;
            $m.find(".modal-body").empty().append(quadro);
            $m.find(".modal-footer .co-acao").remove();
            $m.find(".modal-footer").prepend(`<button type="button" class="btn btn-outline-secondary co-acao" id="co_voltar">Voltar</button>
                <button type="button" class="btn btn-primary co-acao" id="co_imprimir_declaracao"><i class="fas fa-print mr-1"></i>Imprimir declaração</button>`);
        });
    });
    $m.on("click", "#co_imprimir_declaracao", () => $m.find("#co_quadro")[0].contentWindow.print());
    $m.on("click", "#co_cobrar", function () {
        comBotao(this, "Gerando…", async () => {
            const r = await api_requisicao("POST", urlCorreios(codigo, "/cobranca"), {});
            if (!r.ok) return avisarErroApi(r, "Não foi possível gerar o título do frete");
            toastr.success(r.dados.message);
            avisos = [];
            await carregar();
        });
    });
    $m.on("change", "#co_tipo", () => { $m.find("#co_modelo").val(""); medidas(); });
    $m.on("change", "#co_modelo", function () {
        const e = d.embalagens.find((x) => String(x.id) === String($(this).val()));
        if (!e) return;
        $m.find("#co_tipo").val(e.tipo);
        MEDIDAS.forEach(([k]) => $m.find(`#co_${k}`).val(n(e[k])));
        medidas();
    });

    await carregar();
}
