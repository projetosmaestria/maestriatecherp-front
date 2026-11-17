import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { escapar, moeda, dataBr, base, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { documento } from "../../../helpers/buscas/cliente.js";
import { SITUACOES, vigencia, aprovacao, nomeLocatario } from "./listagem.js";
import { itensMenu, lembrar } from "./acoes.js";

/*
 * Prévia do contrato de locação na listagem (painel lateral, helpers/painel_detalhe.js), com os dados de
 * GET /locacao/:id/resumo: locatário e contato, imóveis, vigência e valores, e o movimento das parcelas (abertas,
 * faturadas, próxima a vencer). Blocos sem permissão chegam como { bloqueado, mensagem } e aparecem com cadeado.
 */

export async function carregarResumo(codigo) {
    const r = await api_requisicao("GET", `/locacao/${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
const bloqueado = (texto, mensagem) => `<a href="#" class="pd-bloqueado" data-sem-permissao="${escapar(mensagem || "")}"><i class="fas fa-lock mr-1"></i>${texto}</a>`;
const telefoneValido = (t) => { const d = String(t || "").replace(/\D/g, ""); return d.length >= 8 && !/^0+$/.test(d) ? String(t).trim() : ""; };

function contato(r) {
    const c = r.contato || r;
    const itens = [];
    const fone = telefoneValido(c.locatario_telefone || c.telefone);
    const celular = telefoneValido(c.locatario_celular || c.celular);
    const email = String(c.locatario_email || c.email || "").trim();
    const cidade = [c.locatario_cidade || c.cidade, c.locatario_uf || c.uf].filter(Boolean).join("/");
    if (fone) itens.push(`<a class="btn btn-sm btn-light border" href="tel:${escapar(fone.replace(/\D/g, ""))}"><i class="fas fa-phone mr-1"></i>${escapar(fone)}</a>`);
    if (celular) itens.push(`<a class="btn btn-sm btn-light border" target="_blank" rel="noopener" href="https://wa.me/55${escapar(celular.replace(/\D/g, ""))}"><i class="fab fa-whatsapp mr-1"></i>${escapar(celular)}</a>`);
    if (email) itens.push(`<a class="btn btn-sm btn-light border" href="mailto:${escapar(email)}"><i class="fas fa-envelope mr-1"></i>E-mail</a>`);
    return `${cidade ? `<div class="grid-subtitulo mb-1">${escapar(cidade)}</div>` : ""}${itens.length ? `<div class="d-flex flex-wrap" style="gap:.4rem">${itens.join("")}</div>` : '<p class="text-muted mb-0">Sem telefone ou e-mail no cadastro do cliente.</p>'}`;
}

function imoveis(r) {
    const lista = Array.isArray(r.imoveis) ? r.imoveis : [];
    if (!lista.length) return '<p class="text-muted mb-0">Nenhum imóvel no contrato.</p>';
    // Último reajuste do imóvel no contrato (data, valor anterior e índice aplicado), quando houver
    const reajuste = (i) => (i.data_ultimo_reajuste && String(i.data_ultimo_reajuste).slice(0, 4) > "1900"
        ? ` · reajuste ${dataBr(i.data_ultimo_reajuste)}${Number(i.valor_ultimo_reajuste) ? ` (antes ${moeda(i.valor_ultimo_reajuste)})` : ""}${i.indice_reajuste !== null && i.indice_reajuste !== undefined ? ` · índice ${Number(i.indice_reajuste).toLocaleString("pt-BR", { maximumFractionDigits: 3 })}` : ""}`
        : "");
    return lista.map((i) => `<div class="pd-linha"><span style="flex-shrink:1;min-width:0">${escapar(i.nome || `Imóvel ${i.imovel}`)}<span class="grid-subtitulo d-block">Cód. ${escapar(i.imovel)}${i.tipo_imovel === "S" ? " · sub-box" : ""}${reajuste(i)}</span></span>
        <span class="grid-numero">${moeda(i.valor_locacao)}</span></div>`).join("");
}

function movimento(r) {
    const p = r.parcelas;
    if (!p) return '<p class="text-muted mb-0">Sem informação das parcelas.</p>';
    if (p.bloqueado) return bloqueado("Parcelas: sem permissão", p.mensagem);
    const proxima = p.proxima && p.proxima.vencimento
        ? `${moeda(p.proxima.valor)}<small>${dataBr(p.proxima.vencimento)}</small>`
        : "—<small>nenhuma em aberto</small>";
    return `
        <div class="pd-indicadores">
            <div class="pd-indicador"><small>Em aberto</small><strong>${Number(p.abertas || 0).toLocaleString("pt-BR")}</strong><small>${Number(p.valor_aberto) ? moeda(p.valor_aberto) : "—"}</small></div>
            <div class="pd-indicador"><small>Próxima parcela</small><strong>${proxima}</strong></div>
            <div class="pd-indicador"><small>Faturadas</small><strong>${Number(p.faturadas || 0).toLocaleString("pt-BR")}</strong><small>${p.ultima_faturada ? `última ${dataBr(p.ultima_faturada)}` : "&nbsp;"}</small></div>
        </div>`;
}

export function desenharResumo(r) {
    lembrar(r);
    const titulo = `Contrato ${escapar(r.codigo)} · ${escapar(nomeLocatario(r))}`;
    const subtitulo = `${SITUACOES[r.situacao] || ""} ${aprovacao(r).includes("Pendente") ? '<span class="badge badge-warning">Aprovação pendente</span>' : '<span class="badge badge-light border">Aprovado</span>'}`;
    const corpo = `
        <section class="pd-secao">
            <h3>Locatário</h3>
            <div class="grid-titulo">${escapar(nomeLocatario(r))}</div>
            ${r.locatario_fantasia && r.locatario_fantasia !== r.locatario_nome ? `<div class="grid-subtitulo">${escapar(r.locatario_fantasia)}</div>` : ""}
            ${linha("Código", escapar(r.locatario))}
            ${linha("CPF/CNPJ", escapar(documento(r.locatario_documento)))}
            ${contato(r)}
        </section>
        <section class="pd-secao">
            <h3>Contrato</h3>
            ${linha("Empresa", escapar(`${r.filial}${r.empresa_nome ? ` - ${r.empresa_nome}` : ""}`))}
            <div class="pd-linha"><span>Vigência</span><span class="text-right">${vigencia(r)}</span></div>
            ${linha("Dia de vencimento", r.dia_vencimento ? escapar(r.dia_vencimento) : "")}
            ${linha("Aprovação", aprovacao(r))}
            ${r.data_cancelamento && String(r.data_cancelamento).slice(0, 4) > "1900" ? linha("Cancelado em", dataBr(r.data_cancelamento)) : ""}
            ${linha("Fiador", escapar(r.fiador1_nome || ""))}
            ${linha("Anexos", r.qtd_anexos ? String(r.qtd_anexos) : "")}
        </section>
        <section class="pd-secao">
            <h3>Imóveis</h3>
            ${imoveis(r)}
            ${linha("Total mensal", `<b>${moeda(r.valor_total)}</b>`)}
        </section>
        <section class="pd-secao"><h3>Parcelas</h3>${movimento(r)}</section>`;
    const rodape = rodapePrevia({
        abrir: `${base()}/realty/leases/view/${encodeURIComponent(r.codigo)}`,
        rotuloAbrir: "Abrir contrato",
        editar: linkPermitido(`${base()}/realty/leases/edit/${encodeURIComponent(r.codigo)}`, "alterar"),
        menu: itensMenu(r),
    });
    return { titulo, subtitulo, corpo, rodape };
}
