/*
 * Ticket da pesagem, impresso pelo navegador em dois papéis: "80" (bobina de 80 mm, o papel do ticketpesagem.fr3 do
 * desktop) e "A5" (folha). O formato escolhido na pesagem fica lembrado no computador (formatoTicket/guardarFormato).
 *
 * Modelo da empresa do login (GET /pesagem/ticket; Empresas > Parâmetros da empresa > Vendas: pesagem, chamado 52517):
 * título, logo da empresa (GET /empresa/:id/logo) e os campos na ordem escolhida. Os pesos saem sempre depois dos
 * demais campos, separados por uma linha; campo sem valor na pesagem não sai. O tipo do peso (MANUAL) aparece com o
 * parâmetro do sistema "Mostrar se o peso foi manual ou da balança".
 */

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const kg = (v) => `${(Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 3 })} kg`;
const data = (d, h) => (d ? `${String(d).split("-").reverse().join("/")}${h ? ` ${h}` : ""}` : "");
const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

// Campos do ticket: rótulo impresso e valor (vazio = não sai). As chaves são as do catálogo da API (PESAGEM_TICKET_CAMPOS).
const DADOS = {
    entrada: (p) => ["Entrada", data(p.data_ent, p.hora_ent)],
    saida: (p) => ["Saída", data(p.data_sai, p.hora_sai)],
    operador: (p) => ["Operador", p.operador_nome],
    placa: (p) => ["Placa", p.placa],
    cavalo: (p) => ["Cavalo", p.placa_cavalo],
    motorista: (p) => ["Motorista", p.motorista_nome],
    produto: (p) => ["Produto", p.produto_nome],
    contato: (p) => ["Dest/Orig", p.contato_nome],
    nota: (p) => ["Nota", p.nota],
    numero_nf: (p) => ["NF", p.numero_nf ? String(p.numero_nf) : ""],
    cliente: (p) => ["Cliente", p.cliente_nome],
    transportadora: (p) => ["Transp.", p.transportadora_nome],
    fornecedor: (p) => ["Fornec.", p.fornecedor_nome],
    revisao: (p) => ["Revisão", p.revisao],
    traco: (p) => ["Traço", p.traco],
    temperatura: (p) => ["Temp.", p.temperatura ? String(p.temperatura).replace(".", ",") : ""],
    peso_nota: (p) => ["Peso nota", p.peso_nota ? kg(p.peso_nota) : ""],
    diferenca: (p) => ["Difer.", p.peso_nota && p.situacao === "ENTRADA_SAIDA" ? kg(p.diferenca) : ""],
    valor_ticket: (p) => ["Valor", Number(p.valor_ticket) > 0 ? moeda(p.valor_ticket) : ""],
};
const PESOS = {
    peso_1: (p, tipo) => ["Peso entrada", p.peso_1 || p.data_ent ? `${kg(p.peso_1)}${tipo(p.tipo_peso_1)}` : ""],
    peso_2: (p, tipo) => ["Peso saída", p.peso_2 || p.data_sai ? `${kg(p.peso_2)}${tipo(p.tipo_peso_2)}` : ""],
    tara_desconto: (p) => ["Tara/desc.", p.tara_desconto ? kg(p.tara_desconto) : ""],
    peso_liquido: (p) => ["Peso líquido", p.situacao === "ENTRADA_SAIDA" ? kg(p.peso_liquido) : ""],
    volume: (p) => ["Volume", p.metro_cubico ? `${p.metro_cubico.toLocaleString("pt-BR")} m³` : ""],
};
// Sem o modelo da API (base antiga ou falha de rede): todos os campos, menos a nota fiscal do sistema e o valor do ticket
const PADRAO = [...Object.keys(DADOS).filter((k) => !["numero_nf", "valor_ticket"].includes(k)), "observacao", ...Object.keys(PESOS)];

function corpo(p, campos, { mostrarTipo }) {
    const tipo = (t) => (mostrarTipo && t === "MANUAL" ? " (MANUAL)" : "");
    const linha = ([r, v]) => `<tr><th>${escapar(r)}:</th><td>${escapar(v)}</td></tr>`;
    // Campos e observações na ordem do modelo; a observação é um bloco de texto corrido
    let dados = "";
    let tabela = [];
    const fecharTabela = () => { if (tabela.length) dados += `<table class="campos">${tabela.join("")}</table>`; tabela = []; };
    for (const k of campos) {
        if (k === "observacao") {
            if (p.observacao) { fecharTabela(); dados += `<div class="obs"><b>Observações:</b> ${escapar(p.observacao)}</div>`; }
        } else if (DADOS[k]) {
            const par = DADOS[k](p);
            if (par[1]) tabela.push(linha(par));
        }
    }
    fecharTabela();
    const pesos = campos.filter((k) => PESOS[k]).map((k) => PESOS[k](p, tipo)).filter(([, v]) => v);
    return `${dados}${pesos.length ? `<table class="pesos">${pesos.map(linha).join("")}</table>` : ""}`;
}

function html(p, { formato, modelo = {}, logo = null, mostrarTipo }) {
    const estreito = formato === "80";
    const agora = new Date();
    const campos = Array.isArray(modelo.campos) && modelo.campos.length ? modelo.campos : PADRAO;
    const empresa = modelo.empresa ? modelo.empresa.nome : "";
    return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Ticket ${p.id}</title><style>
        @page { size: ${estreito ? "80mm 297mm" : "A5 portrait"}; margin: ${estreito ? "3mm" : "10mm"}; }
        * { box-sizing: border-box; }
        body { font-family: Arial, Helvetica, sans-serif; font-size: ${estreito ? "11px" : "12px"}; color: #000; margin: 0; width: ${estreito ? "72mm" : "auto"}; }
        .logo { text-align: center; margin-bottom: 4px; }
        .logo img { max-width: 100%; max-height: ${estreito ? "22mm" : "28mm"}; }
        h1 { font-size: ${estreito ? "13px" : "16px"}; text-align: center; margin: 0 0 2px; }
        .empresa { text-align: center; font-weight: bold; margin-bottom: 4px; }
        .numero { text-align: center; font-weight: bold; font-size: ${estreito ? "13px" : "15px"}; border-top: 1px solid #000; border-bottom: 1px solid #000; padding: 3px 0; margin-bottom: 6px; }
        table { width: 100%; border-collapse: collapse; font-size: inherit; }
        th { text-align: left; white-space: nowrap; padding: 1px 6px 1px 0; vertical-align: top; width: 1%; }
        td { padding: 1px 0; word-break: break-word; }
        .pesos { margin-top: 6px; border-top: 1px solid #000; padding-top: 4px; font-size: ${estreito ? "12px" : "14px"}; }
        .pesos tr:nth-last-child(1) td, .pesos tr:nth-last-child(1) th { font-weight: bold; }
        .obs { margin-top: 4px; word-break: break-word; }
        .rodape { margin-top: 8px; border-top: 1px solid #000; padding-top: 2px; font-size: 10px; text-align: right; }
    </style></head><body>
        ${logo ? `<div class="logo"><img src="${logo}" alt=""></div>` : ""}
        <h1>${escapar(modelo.titulo || "TICKET DE PESAGEM")}</h1>
        ${empresa ? `<div class="empresa">${escapar(empresa)}</div>` : ""}
        <div class="numero">TICKET: ${String(p.id).padStart(7, "0")}</div>
        ${corpo(p, campos, { mostrarTipo })}
        <div class="rodape">Impressão: ${agora.toLocaleDateString("pt-BR")} ${agora.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</div>
    </body></html>`;
}

const CHAVE_FORMATO = "pesagem_ticket_formato";
/** Papel do ticket usado neste computador: a bobina de 80 mm, como o desktop, até alguém escolher outro. */
export function formatoTicket() {
    try { return localStorage.getItem(CHAVE_FORMATO) === "A5" ? "A5" : "80"; } catch (e) { return "80"; }
}
export function guardarFormato(formato) {
    try { localStorage.setItem(CHAVE_FORMATO, formato === "A5" ? "A5" : "80"); } catch (e) { /* sem armazenamento */ }
}

/** Modelo do ticket e a logo, lidos uma vez por página (a impressão seguinte não espera a API). */
let modeloCarregado = null;
function carregarModelo() {
    if (!modeloCarregado) {
        modeloCarregado = (async () => {
            const ler = async (endpoint) => {
                try {
                    const r = await fetch(`${api_url}${endpoint}`, { method: "GET", headers });
                    return r.ok && r.status !== 204 ? await r.json() : null;
                } catch (e) { return null; }
            };
            const modelo = (await ler("/pesagem/ticket")) || {};
            const img = modelo.logo && modelo.empresa ? await ler(`/empresa/${modelo.empresa.codigo}/logo`) : null;
            return { modelo, logo: img && img.mime && img.base64 ? `data:${img.mime};base64,${img.base64}` : null };
        })();
        // Falha de rede não fica guardada: a próxima impressão tenta de novo
        modeloCarregado.then((m) => { if (!m.modelo.campos) modeloCarregado = null; });
    }
    return modeloCarregado;
}
/** Lê o modelo antes da primeira impressão (chamado ao abrir a tela). */
export const prepararTicket = () => { carregarModelo(); };

/** Altura da página da bobina igual à do ticket: o @page não aceita "80mm auto" e a sobra sairia em papel em branco. */
function ajustarBobina(doc) {
    const mm = Math.ceil((doc.body.getBoundingClientRect().height * 25.4) / 96) + 8;
    const estilo = doc.createElement("style");
    estilo.textContent = `@page { size: 80mm ${Math.max(mm, 81)}mm; margin: 3mm; }`;
    doc.head.appendChild(estilo);
}

/** Imprime o ticket num iframe oculto (o navegador abre a janela de impressão), depois de a logo carregar. */
export async function imprimirTicket(pesagem, opcoes = {}) {
    const { modelo, logo } = await carregarModelo();
    const anterior = document.getElementById("ticket-pesagem");
    if (anterior) anterior.remove();
    const quadro = document.createElement("iframe");
    quadro.id = "ticket-pesagem";
    quadro.setAttribute("aria-hidden", "true");
    quadro.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
    document.body.appendChild(quadro);
    const doc = quadro.contentWindow.document;
    doc.open();
    doc.write(html(pesagem, { ...opcoes, modelo, logo }));
    doc.close();
    const imagem = doc.querySelector(".logo img");
    if (imagem && !imagem.complete) await new Promise((ok) => { imagem.onload = ok; imagem.onerror = ok; setTimeout(ok, 2000); });
    if (opcoes.formato === "80") ajustarBobina(doc);
    setTimeout(() => { quadro.contentWindow.focus(); quadro.contentWindow.print(); }, 150);
}

export { html as htmlTicket };
