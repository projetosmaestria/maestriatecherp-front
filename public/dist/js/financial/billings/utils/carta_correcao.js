import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, janela, base } from "../../../helpers/acoes_registro.js";

/*
 * Carta de correção da NF-e (033.20), uma janela para os dois casos:
 *   abrirCartaPelaChave()            nota que não está no Maestria ERP, pela chave de acesso (desktop: "Gerar e enviar carta avulsa")
 *   abrirCartaDaNota(codigo, aoMudar) nota do Maestria ERP, pelo card "Documento fiscal"
 * Mostra as cartas já enviadas, com a impressão em PDF, e envia a próxima. API: api/docs/sysnf/carta_correcao.md.
 */

const COR = { autorizada: "success", cancelada: "danger", denegada: "dark" };
const NAO_CORRIGE = "Não corrige valores, impostos, quantidades, troca de remetente ou destinatário, nem as datas de emissão e saída.";
const digitos = (v) => String(v || "").replace(/\D/g, "");

function dataHora(valor) {
    const d = new Date(valor);
    return !valor || Number.isNaN(d.getTime()) ? "" : d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });
}

/** O que a API envia: uma linha só, sem acentos nem símbolos (para contar os caracteres certos). */
const comoVai = (v) => String(v || "").replace(/\s+/g, " ").normalize("NFKD").replace(/[^\x20-\x7e]/g, "").trim();

/** Abre o PDF em outra aba (aberta já no clique, para o navegador não bloquear). */
async function imprimir(url) {
    const aba = window.open("", "_blank");
    if (aba) aba.document.body.textContent = "Gerando a carta de correção…";
    try {
        const resposta = await fetch(`${api_url}${url}`, { headers: { "token-api-sax": headers["token-api-sax"], "x-access-token": headers["x-access-token"] } });
        if (!resposta.ok) {
            const corpo = await resposta.json().catch(() => ({}));
            if (aba) aba.close();
            avisarErroApi({ ok: false, status: resposta.status, dados: corpo, mensagem: corpo.message || "" }, "Não foi possível imprimir a carta de correção");
            return;
        }
        const endereco = URL.createObjectURL(await resposta.blob());
        if (aba) aba.location.href = endereco; else window.open(endereco, "_blank");
        setTimeout(() => URL.revokeObjectURL(endereco), 60000);
    } catch (e) {
        if (aba) aba.close();
        toastr.error("Não foi possível gerar a impressão agora. Tente novamente.");
    }
}

const desenharCarta = (c, atual) => `<div class="border rounded p-2 mb-2" data-carta="${c.sequencia}">
    <div class="d-flex justify-content-between align-items-start" style="gap:.5rem">
        <div style="min-width:0"><strong>Carta ${c.sequencia}</strong>${atual ? ' <span class="badge badge-success">Vale esta</span>' : ' <span class="badge badge-light border">Substituída</span>'}
            <div class="grid-subtitulo">${[dataHora(c.data), c.protocolo && `protocolo ${escapar(c.protocolo)}`].filter(Boolean).join(" · ")}</div></div>
        <button type="button" class="btn btn-sm btn-outline-secondary text-nowrap" data-imprimir-carta="${c.sequencia}" ${c.correcao && !c.cortada ? "" : 'disabled title="A SEFAZ não devolveu o texto completo desta carta"'}><i class="fas fa-print mr-1"></i>Imprimir</button>
    </div>
    <div class="small mt-1" style="overflow-wrap:anywhere">${c.correcao ? escapar(c.correcao) + (c.cortada ? "…" : "") : '<span class="text-muted">Texto não informado pela SEFAZ.</span>'}</div></div>`;

function desenharNota(d) {
    const [ano, mes] = d.emissao.split("-");
    return `<div class="card mb-3"><div class="card-body py-2">
        <div class="d-flex flex-wrap justify-content-between align-items-center" style="gap:.25rem .75rem">
            <div><strong>NF-e ${d.numero}</strong> · série ${d.serie}<div class="grid-subtitulo">${[d.empresa && escapar(d.empresa), `emitida em ${mes}/${ano}`].filter(Boolean).join(" · ")}</div></div>
            <div>${d.situacao_texto ? `<span class="badge badge-${COR[d.situacao] || "secondary"}">${escapar(d.situacao_texto)} na SEFAZ</span>` : ""}${d.ambiente === "homologacao" ? ' <span class="badge badge-info">Homologação (testes)</span>' : ""}</div>
        </div></div></div>`;
}

function desenharFormulario(d) {
    if (d.impedimento) return `<div class="alert alert-warning mb-0">${escapar(d.impedimento)}</div>`;
    return `<div class="form-group mb-0"><label class="obrigatorio" for="carta_texto">${d.cartas.length ? "Nova correção" : "Correção"}</label>
        <textarea id="carta_texto" class="form-control" rows="4" aria-describedby="carta_ajuda carta_contador"></textarea>
        <div class="d-flex justify-content-between" style="gap:.75rem"><div class="ajuda" id="carta_ajuda">${NAO_CORRIGE} Os acentos são retirados no envio.</div><div class="ajuda text-nowrap" id="carta_contador" aria-live="off"></div></div>
        ${d.cartas.length ? '<div class="alert alert-info py-2 mt-2 mb-0">A nova carta substitui as anteriores: repita nela tudo o que ainda deve valer.</div>' : ""}</div>`;
}

/**
 * Liga a janela já com o lugar do resultado (#carta_resultado).
 * origem: { ler() → resposta da API, enviar(correcao) → resposta da API, pdf(sequencia) → caminho, aoEnviar() }
 */
function ligar($m, origem) {
    let dados = null;
    let pedido = 0; // só a última consulta desenha (a chave pode mudar no meio)
    let enviando = false;
    const $enviar = $('<button type="button" class="btn btn-primary d-none" id="btnEnviarCarta"><i class="fas fa-paper-plane mr-1"></i> Enviar à SEFAZ</button>').appendTo($m.find(".modal-footer"));
    const $resultado = () => $m.find("#carta_resultado");

    function contar() {
        const n = comoVai($m.find("#carta_texto").val()).length;
        const { minimo, maximo } = dados.limites;
        $m.find("#carta_contador").text(`${n} de ${maximo}`).toggleClass("text-danger", n > maximo);
        $enviar.prop("disabled", enviando || n < minimo || n > maximo);
    }

    function limpar() {
        pedido += 1;
        dados = null;
        $resultado().empty();
        $enviar.addClass("d-none");
    }

    async function consultar({ foco = true } = {}) {
        limpar();
        const numero = pedido;
        $resultado().html('<div class="text-muted py-2"><span class="spinner-border spinner-border-sm mr-2"></span>Consultando a SEFAZ…</div>');
        const r = await origem.ler();
        if (numero !== pedido) return;
        if (!r.ok) {
            $resultado().html(`<div class="alert alert-warning mb-0">${r.status === 403 ? r.mensagem : escapar(r.mensagem || "Não foi possível consultar agora. Tente novamente.")}</div>`);
            return;
        }
        if (r.dados.nota) {
            const n = r.dados.nota;
            $resultado().html(`<div class="alert alert-info mb-0" data-nota-no-sax>${n.visivel
                ? `A NF-e ${n.numero} está no Maestria ERP. Envie a carta de correção pela própria nota, para ela ficar guardada lá.<div class="mt-2"><a class="btn btn-sm btn-primary" href="${base()}/financial/billings/view/${encodeURIComponent(n.codigo)}"><i class="fas fa-external-link-alt mr-1"></i>Abrir a nota</a></div>`
                : `A NF-e ${n.numero} está no Maestria ERP, mas não está entre as notas que você pode ver. Peça a quem tem acesso a ela.`}</div>`);
            return;
        }
        dados = r.dados;
        $resultado().html(`${desenharNota(dados)}
            ${dados.aviso ? `<div class="alert alert-warning py-2">${escapar(dados.aviso)}</div>` : ""}
            ${dados.cartas.length ? `<h6>Cartas já enviadas</h6>${dados.cartas.map((c, i) => desenharCarta(c, i === 0)).join("")}` : ""}
            ${desenharFormulario(dados)}`);
        if (dados.impedimento) return;
        $enviar.removeClass("d-none");
        contar();
        if (foco) $m.find("#carta_texto").trigger("focus");
    }

    async function enviar() {
        if (enviando || !dados) return;
        const correcao = $m.find("#carta_texto").val();
        const certeza = await Swal.fire({
            icon: "warning", title: "Enviar a carta de correção?",
            html: `NF-e ${dados.numero}, série ${dados.serie}.<br>Depois de registrada na SEFAZ, a carta não pode ser cancelada.${dados.cartas.length ? "<br><b>Ela substitui as anteriores.</b>" : ""}`,
            showCancelButton: true, confirmButtonText: "Enviar à SEFAZ", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
        });
        if (!certeza.isConfirmed || enviando) return;
        enviando = true;
        const $campos = $m.find("#carta_texto, #carta_chave, #btnConferirChave").prop("disabled", true);
        const rotulo = $enviar.html();
        $enviar.prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Enviando…');
        const r = await origem.enviar(correcao);
        enviando = false;
        $campos.prop("disabled", false);
        $enviar.html(rotulo);
        if (!r.ok) {
            contar(); // o texto continua na tela
            avisarErroApi(r, "Não foi possível enviar a carta de correção");
            return;
        }
        if (r.dados.guardada === false) await Swal.fire({ icon: "warning", title: "Carta registrada", text: r.dados.mensagem, confirmButtonText: "Entendi" });
        else toastr.success(`Carta de correção nº ${r.dados.sequencia} registrada.`);
        if (origem.aoEnviar) origem.aoEnviar();
        await consultar({ foco: false });
    }

    $m.on("input", "#carta_texto", contar);
    $enviar.on("click", enviar);
    $m.on("click", "[data-imprimir-carta]", function () { imprimir(origem.pdf($(this).data("imprimir-carta"))); });
    return { consultar, limpar };
}

/** Nota que não está no Maestria ERP. */
export function abrirCartaPelaChave() {
    const $m = janela("Carta de correção pela chave", "Para NF-e da sua empresa que não está no Maestria ERP", "modal-lg");
    $m.find(".modal-body").html(`
        <div class="form-group"><label class="obrigatorio" for="carta_chave">Chave de acesso</label>
            <div class="input-group"><input type="text" id="carta_chave" class="form-control" inputmode="numeric" autocomplete="off" maxlength="60" placeholder="44 números da chave">
                <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btnConferirChave"><i class="fas fa-search mr-1"></i>Conferir</button></div></div>
            <div class="ajuda" id="carta_chave_ajuda">A empresa, a série e o número saem da chave.</div></div>
        <div id="carta_resultado" aria-live="polite"></div>`);
    const chave = () => digitos($m.find("#carta_chave").val());
    const carta = ligar($m, {
        ler: () => api_requisicao("GET", `/sysnf/carta_correcao?chave=${chave()}`),
        enviar: (correcao) => api_requisicao("POST", "/sysnf/carta_correcao", { chave: chave(), correcao }),
        pdf: (sequencia) => `/sysnf/carta_correcao/pdf?chave=${chave()}&sequencia=${sequencia}`,
    });
    let conferida = "";
    const conferir = () => { conferida = chave(); carta.consultar(); };
    $m.on("input", "#carta_chave", () => {
        const n = chave().length;
        $m.find("#carta_chave_ajuda").text(n && n !== 44 ? `${n} de 44 números.` : "A empresa, a série e o número saem da chave.").toggleClass("text-danger", n > 44);
        if (chave() === conferida) return;
        conferida = "";
        carta.limpar();
        if (n === 44) conferir();
    });
    $m.on("keydown", "#carta_chave", (e) => { if (e.key === "Enter") { e.preventDefault(); conferir(); } });
    $m.on("click", "#btnConferirChave", conferir);
    $m.on("shown.bs.modal", () => $m.find("#carta_chave").trigger("focus"));
}

/** Nota do Maestria ERP: `codigo` do faturamento. */
export async function abrirCartaDaNota(codigo, aoMudar = () => {}) {
    const $m = janela("Carta de correção", "", "modal-lg");
    $m.find(".modal-body").html('<div id="carta_resultado" aria-live="polite"></div>');
    const url = `/sysnf/nfe/${encodeURIComponent(codigo)}/cce`;
    await ligar($m, {
        ler: () => api_requisicao("GET", url), enviar: (correcao) => api_requisicao("POST", url, { correcao }),
        pdf: (sequencia) => `${url}/pdf?sequencia=${sequencia}`, aoEnviar: aoMudar,
    }).consultar();
}

/** Mostra a opção só quando alguma empresa liberada emite NF-e pelo SysNF. */
export async function ligarCartaPelaChave($item) {
    $item.on("click", function (e) {
        e.preventDefault();
        if (!$(this).is("[data-sem-permissao]")) abrirCartaPelaChave();
    });
    const r = await api_requisicao("GET", "/sysnf/carta_correcao/disponivel");
    $item.toggleClass("d-none", !(r.ok && r.dados && r.dados.disponivel));
}
