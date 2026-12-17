/*
 * Ticket da pesagem, impresso pelo navegador em dois papéis: "80" (bobina de 80 mm, o papel do ticketpesagem.fr3 do
 * desktop) e "A5" (folha). O formato escolhido na pesagem fica lembrado no computador (formatoTicket/guardarFormato).
 * Campos do ticket do desktop: entrada/saída com data e hora, operador, placa, cavalo, motorista, produto, origem/
 * destino, revisão, traço, temperatura, observações, peso da nota, diferença, cliente, transportadora, pesos de
 * entrada, saída e líquido (o tipo do peso quando manual, com o parâmetro "informar pesagem manual") e o volume em m³.
 */

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const kg = (v) => `${(Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 3 })} kg`;
const data = (d, h) => (d ? `${String(d).split("-").reverse().join("/")}${h ? ` ${h}` : ""}` : "");

function corpo(p, { mostrarTipo }) {
    const tipo = (t) => (mostrarTipo && t === "MANUAL" ? " (MANUAL)" : "");
    const campos = [
        ["Entrada", data(p.data_ent, p.hora_ent)], ["Saída", data(p.data_sai, p.hora_sai)], ["Operador", p.operador_nome],
        ["Placa", p.placa], ["Cavalo", p.placa_cavalo], ["Motorista", p.motorista_nome], ["Produto", p.produto_nome], ["Dest/Orig", p.contato_nome],
        ["Revisão", p.revisao], ["Traço", p.traco], ["Temp.", p.temperatura ? String(p.temperatura).replace(".", ",") : ""],
        ["Cliente", p.cliente_nome], ["Transp.", p.transportadora_nome], ["Peso nota", p.peso_nota ? kg(p.peso_nota) : ""], ["Difer.", p.peso_nota && p.situacao === "ENTRADA_SAIDA" ? kg(p.diferenca) : ""],
    ].filter(([, v]) => v);
    const pesos = [
        ["Entrada", p.peso_1 || p.data_ent ? `${kg(p.peso_1)}${tipo(p.tipo_peso_1)}` : ""],
        ["Saída", p.peso_2 || p.data_sai ? `${kg(p.peso_2)}${tipo(p.tipo_peso_2)}` : ""],
        ["Tara/desc.", p.tara_desconto ? kg(p.tara_desconto) : ""],
        ["Peso líquido", p.situacao === "ENTRADA_SAIDA" ? kg(p.peso_liquido) : ""],
        ["Volume", p.metro_cubico ? `${p.metro_cubico.toLocaleString("pt-BR")} m³` : ""],
    ].filter(([, v]) => v);
    const linhas = (l) => l.map(([r, v]) => `<tr><th>${escapar(r)}:</th><td>${escapar(v)}</td></tr>`).join("");
    return `<table class="campos">${linhas(campos)}</table>
        ${p.observacao ? `<div class="obs"><b>Observações:</b> ${escapar(p.observacao)}</div>` : ""}
        <table class="pesos">${linhas(pesos)}</table>`;
}

function html(p, { formato, empresa, mostrarTipo }) {
    const estreito = formato === "80";
    const agora = new Date();
    return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Ticket ${p.id}</title><style>
        @page { size: ${estreito ? "80mm 297mm" : "A5 portrait"}; margin: ${estreito ? "3mm" : "10mm"}; }
        * { box-sizing: border-box; }
        body { font-family: ${estreito ? "'Courier New', monospace" : "Arial, Helvetica, sans-serif"}; font-size: ${estreito ? "11px" : "12px"}; color: #000; margin: 0; width: ${estreito ? "72mm" : "auto"}; }
        h1 { font-size: ${estreito ? "13px" : "16px"}; text-align: center; margin: 0 0 2px; }
        .empresa { text-align: center; margin-bottom: 4px; }
        .numero { text-align: center; font-weight: bold; font-size: ${estreito ? "13px" : "15px"}; border-top: 1px dashed #000; border-bottom: 1px dashed #000; padding: 3px 0; margin-bottom: 6px; }
        table { width: 100%; border-collapse: collapse; }
        th { text-align: left; white-space: nowrap; padding: 1px 6px 1px 0; vertical-align: top; width: 1%; }
        td { padding: 1px 0; word-break: break-word; }
        .pesos { margin-top: 6px; border-top: 1px dashed #000; padding-top: 4px; font-size: ${estreito ? "12px" : "14px"}; }
        .pesos tr:nth-last-child(1) td, .pesos tr:nth-last-child(1) th { font-weight: bold; }
        .obs { margin-top: 4px; }
        .rodape { margin-top: 8px; font-size: 10px; text-align: right; }
    </style></head><body>
        <h1>TICKET DE BALANÇA</h1>
        ${empresa ? `<div class="empresa">${escapar(empresa)}</div>` : ""}
        <div class="numero">TICKET: ${String(p.id).padStart(7, "0")}</div>
        ${corpo(p, { mostrarTipo })}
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

/** Altura da página da bobina igual à do ticket: o @page não aceita "80mm auto" e a sobra sairia em papel em branco. */
function ajustarBobina(doc) {
    const mm = Math.ceil((doc.body.getBoundingClientRect().height * 25.4) / 96) + 8;
    const estilo = doc.createElement("style");
    estilo.textContent = `@page { size: 80mm ${Math.max(mm, 81)}mm; margin: 3mm; }`;
    doc.head.appendChild(estilo);
}

/** Imprime o ticket num iframe oculto (o navegador abre a janela de impressão). */
export function imprimirTicket(pesagem, opcoes = {}) {
    const anterior = document.getElementById("ticket-pesagem");
    if (anterior) anterior.remove();
    const quadro = document.createElement("iframe");
    quadro.id = "ticket-pesagem";
    quadro.setAttribute("aria-hidden", "true");
    quadro.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
    document.body.appendChild(quadro);
    const doc = quadro.contentWindow.document;
    doc.open();
    doc.write(html(pesagem, opcoes));
    doc.close();
    if (opcoes.formato === "80") ajustarBobina(doc);
    setTimeout(() => { quadro.contentWindow.focus(); quadro.contentWindow.print(); }, 150);
}

export { html as htmlTicket };
