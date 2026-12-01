import { api_requisicao, avisarErroApi } from "./api/requisicao.js";

/*
 * Nota manual de 1 a 5 do fornecedor num pedido de compra (Avaliação de fornecedores, decisão 8 de 13/11/2026):
 *   A = atendimento (quem compra: ao finalizar o orçamento ou em "Avaliar o fornecedor" do pedido)
 *   C = conformidade da entrega (quem recebe: ao encerrar a conferência do recebimento)
 * A API diz se a avaliação está ligada e se a nota é obrigatória (parâmetros do sistema); notas 1 e 2 pedem comentário
 * quando a nota é obrigatória. Usado pela avaliação de fornecedores, pela conferência do recebimento e pelos pedidos.
 *
 *   pedirNota({ situacao, titulo, atual })  → { nota, observacao } | null (sem nota, quando opcional) | undefined (cancelou)
 *   avaliarPedido(pedido, { tipo })          → abre as notas do pedido e grava a escolhida; true se gravou
 */

const ESCALA = { 1: "Péssimo", 2: "Ruim", 3: "Regular", 4: "Bom", 5: "Ótimo" };
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function estrelas(atual) {
    return `<div class="nf-estrelas" role="radiogroup" aria-label="Nota de 1 a 5">
        ${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="nf-estrela${atual && n <= atual ? " ativa" : ""}" data-nota="${n}" role="radio"
            aria-checked="${atual === n ? "true" : "false"}" aria-label="${n} - ${ESCALA[n]}" title="${n} - ${ESCALA[n]}"><i class="fas fa-star"></i></button>`).join("")}
        <span class="nf-rotulo">${atual ? `${atual} - ${ESCALA[atual]}` : "Escolha de 1 a 5"}</span>
    </div>`;
}

const ESTILO = `<style>
    .nf-estrelas{display:flex;align-items:center;justify-content:center;gap:4px;flex-wrap:wrap;margin:6px 0 10px}
    .nf-estrela{border:0;background:none;font-size:1.75rem;line-height:1;color:#c9d1d8;padding:4px;cursor:pointer;min-width:40px;min-height:40px}
    .nf-estrela.ativa{color:#e0a800}
    .nf-estrela:focus-visible{outline:2px solid #375265;border-radius:6px}
    .nf-rotulo{width:100%;text-align:center;font-size:.9rem;color:#4a5560}
</style>`;

/** Pergunta a nota. Com a nota opcional, o botão "Sem nota" devolve null. */
export async function pedirNota({ situacao, titulo, atual = null }) {
    if (!situacao || !situacao.ativa) return null;
    const obrigatoria = Boolean(situacao.obrigatoria);
    let escolhida = atual && atual.nota ? Number(atual.nota) : 0;
    const r = await Swal.fire({
        title: titulo || `Nota de ${String(situacao.rotulo || "").toLowerCase()}`,
        html: `${ESTILO}<p class="mb-1">${esc(situacao.pergunta || "")}</p>${estrelas(escolhida)}
            <textarea id="nf_observacao" class="form-control" rows="2" maxlength="255" placeholder="Comentário${obrigatoria ? " (obrigatório para nota 1 ou 2)" : " (opcional)"}">${esc(atual && atual.observacao)}</textarea>
            <div class="small text-muted mt-1">A nota entra na avaliação do fornecedor (critério ${esc(situacao.rotulo || "")}).</div>`,
        showCancelButton: true,
        showDenyButton: !obrigatoria,
        confirmButtonText: "Gravar nota",
        denyButtonText: "Sem nota",
        cancelButtonText: "Voltar",
        focusConfirm: false,
        didOpen: (el) => {
            $(el).on("click", ".nf-estrela", function () {
                escolhida = Number($(this).data("nota"));
                $(el).find(".nf-estrela").each(function () {
                    const n = Number($(this).data("nota"));
                    $(this).toggleClass("ativa", n <= escolhida).attr("aria-checked", n === escolhida ? "true" : "false");
                });
                $(el).find(".nf-rotulo").text(`${escolhida} - ${ESCALA[escolhida]}`);
            });
        },
        preConfirm: () => {
            const observacao = String($("#nf_observacao").val() || "").trim();
            if (!escolhida) { Swal.showValidationMessage("Escolha uma nota de 1 a 5."); return false; }
            if (obrigatoria && escolhida <= 2 && !observacao) { Swal.showValidationMessage(`Nota ${escolhida} (${ESCALA[escolhida].toLowerCase()}): conte em poucas palavras o que aconteceu.`); return false; }
            return { nota: escolhida, observacao };
        },
    });
    if (r.isConfirmed) return r.value;
    if (r.isDenied) return null;
    return undefined;
}

/** Notas do pedido (todas) e gravação da nota do usuário. tipo: "A" ou "C" (sem tipo, pergunta qual). */
export async function avaliarPedido(pedido, { tipo = null } = {}) {
    const r = await api_requisicao("GET", `/avaliacao_fornecedor/pedido/${encodeURIComponent(pedido)}/notas`);
    if (!r.ok) { avisarErroApi(r, "Notas do fornecedor"); return false; }
    const d = r.dados || {};
    const tipos = d.tipos || {};
    if (!(tipos.A && tipos.A.ativa)) {
        Swal.fire("Avaliação desligada", "A avaliação de fornecedores não está ligada (Parâmetros > Parâmetros do sistema > Compras: avaliação de fornecedores).", "info");
        return false;
    }
    let escolha = tipo;
    if (!escolha) {
        const lista = (d.notas || []).map((n) => `<li><b>${esc(n.rotulo)}</b>: ${esc(n.nota)} - ${esc(n.escala)}${n.observacao ? ` <span class="text-muted">(${esc(n.observacao)})</span>` : ""}
            <div class="small text-muted">${esc(n.usuario_nome || `Usuário ${n.usuario}`)} · ${esc(n.data || "")}</div></li>`).join("");
        const p = await Swal.fire({
            title: `Notas do pedido ${esc(d.pedido)}`,
            html: `<p class="mb-2">${esc(d.fornecedor && d.fornecedor.nome)}</p>
                ${lista ? `<ul class="text-left pl-3 mb-2">${lista}</ul>` : '<p class="text-muted">Nenhuma nota dada ainda.</p>'}
                <p class="small text-muted mb-0">Cada pessoa dá uma nota de cada tipo por pedido; dar de novo troca a sua.</p>`,
            showCancelButton: true,
            showDenyButton: true,
            confirmButtonText: "Nota de atendimento",
            denyButtonText: "Nota da entrega",
            cancelButtonText: "Fechar",
        });
        if (p.isConfirmed) escolha = "A";
        else if (p.isDenied) escolha = "C";
        else return false;
    }
    if (d.pode && d.pode[escolha] === false) {
        // A API responde 403 com o caminho da permissão
        const g = await api_requisicao("PUT", `/avaliacao_fornecedor/pedido/${encodeURIComponent(pedido)}/notas`, { tipo: escolha, nota: 0 });
        avisarErroApi(g, "Nota do fornecedor");
        return false;
    }
    const minha = (d.notas || []).find((n) => n.minha && n.tipo === escolha) || null;
    const valor = await pedirNota({ situacao: { ...tipos[escolha], obrigatoria: tipos[escolha].obrigatoria }, atual: minha, titulo: `${escolha === "A" ? "Atendimento" : "Conformidade da entrega"} · pedido ${esc(d.pedido)}` });
    if (!valor) return false;
    const g = await api_requisicao("PUT", `/avaliacao_fornecedor/pedido/${encodeURIComponent(pedido)}/notas`, { tipo: escolha, ...valor });
    if (!g.ok) { avisarErroApi(g, "Nota do fornecedor"); return false; }
    Swal.fire({ icon: "success", title: "Nota gravada", text: (g.dados && g.dados.message) || "Nota gravada.", timer: 2500, showConfirmButton: false });
    return true;
}
