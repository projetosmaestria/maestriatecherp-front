import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { escapar, moeda, dataBr, base, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { itensMenu, lembrar } from "./acoes.js";

/*
 * Prévia da empresa na listagem (helpers/painel_detalhe.js), com os dados de GET /empresa/:id/resumo:
 * selos (ativa/inativa, empresa do login, ambiente da NF-e), identificação fiscal, contato, certificado,
 * faturamento do mês (033.01), contas a receber (102.01) e a pagar (115.01) em aberto, usuários liberados,
 * séries/transações e integrações ativas (só os nomes).
 */

export async function carregarResumo(codigo) {
    const r = await api_requisicao("GET", `/empresa/${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
const digitos = (t) => String(t || "").replace(/\D/g, "");
const telefoneValido = (t) => { const d = digitos(t); return d.length >= 10 && !/^0+$/.test(d.slice(2)) ? String(t).trim() : ""; };
const bloqueado = (b, texto) => `<a href="#" class="pd-bloqueado" data-sem-permissao="${escapar(b.mensagem)}"><i class="fas fa-lock mr-1"></i>${texto}: sem permissão</a>`;

function contato(e) {
    const partes = [];
    const t = telefoneValido(e.telefone);
    if (t) partes.push(`<div class="pd-contato"><i class="fas fa-phone fa-fw"></i><a href="tel:+55${digitos(t)}">${escapar(t)}</a></div>`);
    if (e.email) partes.push(`<div class="pd-contato"><i class="fas fa-envelope fa-fw"></i><a href="mailto:${escapar(e.email)}">${escapar(e.email)}</a></div>`);
    if (e.site) partes.push(`<div class="pd-contato"><i class="fas fa-globe fa-fw"></i><a href="${/^https?:/i.test(e.site) ? "" : "https://"}${escapar(e.site)}" target="_blank" rel="noopener">${escapar(e.site)}</a></div>`);
    const endereco = [[e.endereco, e.numero].filter(Boolean).join(", "), e.complemento, e.bairro, [e.cidade, e.estado].filter(Boolean).join(" - "), e.cep].filter(Boolean).join(" · ");
    if (endereco) partes.push(`<div class="pd-contato"><i class="fas fa-map-marker-alt fa-fw"></i><span>${escapar(endereco)}</span><a class="btn btn-sm btn-outline-secondary py-0 ml-auto" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(endereco)}" target="_blank" rel="noopener" title="Ver no mapa"><i class="fas fa-map"></i></a></div>`);
    return partes.join("") || '<p class="text-muted mb-0">Sem contato cadastrado.</p>';
}

function certificado(c) {
    if (!c.vencimento) return '<p class="text-muted mb-0">Vencimento do certificado não informado (o SAX desktop grava ao configurar o certificado).</p>';
    const situacao = c.dias < 0 ? `<span class="badge badge-danger">Vencido há ${Math.abs(c.dias)} dia(s)</span>`
        : c.alerta ? `<span class="badge badge-warning">Vence em ${c.dias} dia(s)</span>` : `<span class="badge badge-light border">${c.dias} dia(s) para vencer</span>`;
    return `${linha("Vencimento", `${dataBr(c.vencimento)} ${situacao}`)}${linha("Aviso de vencimento", c.avisa ? `${c.dias_aviso} dia(s) antes` : "Desligado")}`;
}

function financeiro(f, rotulo, extra = "") {
    if (f.bloqueado) return bloqueado(f, rotulo);
    if (!f.titulos) return `<p class="text-muted mb-0">Nenhum título em aberto.${extra}</p>`;
    return `<div class="pd-indicadores">
        <div class="pd-indicador"><small>Em aberto</small><strong>${moeda(f.total)}</strong><small>${f.titulos.toLocaleString("pt-BR")} título(s)</small></div>
        <div class="pd-indicador"><small>Vencido</small><strong class="${f.vencido ? "text-danger" : ""}">${moeda(f.vencido)}</strong><small>&nbsp;</small></div>
    </div>${extra ? `<div class="grid-subtitulo mt-1">${extra}</div>` : ""}`;
}

export function desenharResumo(e) {
    lembrar(e);
    const nome = e.nome_fantasia || e.razao_social;
    const selos = [
        e.situacao === "I" ? '<span class="badge badge-secondary">Inativa</span>' : '<span class="badge badge-success">Ativa</span>',
        e.empresa_login ? '<span class="badge badge-info" title="Empresa do CNPJ usado no login">Empresa do login</span>' : "",
        e.ambiente_nfe ? `<span class="badge ${e.ambiente_nfe === "Homologação" ? "badge-warning" : "badge-light border"}">NF-e: ${escapar(e.ambiente_nfe)}</span>` : "",
    ].filter(Boolean).join(" ");
    const titulo = `${escapar(nome)} <span class="d-inline-block">${selos}</span>`;
    const subtitulo = `${escapar(e.razao_social && e.razao_social !== nome ? e.razao_social + " · " : "")}Cód. ${escapar(e.codigo)}`;
    const fat = e.faturamento;
    const corpo = `
        <section class="pd-secao">
            <h3>Identificação</h3>
            ${linha("CNPJ", `<span class="grid-numero">${escapar(e.cnpj || "")}</span>`)}
            ${linha("Inscrição estadual", `<span class="grid-numero">${escapar(e.inscricao || "")}</span>${e.contrib === "S" ? ' <small class="text-muted">contribuinte</small>' : ""}`)}
            ${linha("Inscrição municipal", escapar(e.cmc || ""))}
            ${linha("Regime", escapar([e.regime_texto, e.regime === "N" ? `lucro ${String(e.lucro_texto || "").toLowerCase()}` : ""].filter(Boolean).join(" · ")))}
            ${linha("CNAE", e.cnae && e.cnae !== "0000-0/00" ? escapar(e.cnae) : "")}
            ${linha("Contador", escapar(e.contador || ""))}
        </section>
        <section class="pd-secao"><h3>Contato</h3>${contato(e)}</section>
        <section class="pd-secao"><h3>Certificado digital</h3>${certificado(e.certificado)}</section>
        <section class="pd-secao"><h3>Faturamento do mês</h3>${fat.bloqueado ? bloqueado(fat, "Faturamento") : `<div class="pd-indicadores"><div class="pd-indicador"><small>Notas de saída</small><strong>${moeda(fat.total)}</strong><small>${fat.notas.toLocaleString("pt-BR")} nota(s), sem as canceladas</small></div></div>`}</section>
        <section class="pd-secao"><h3>Contas a receber</h3>${financeiro(e.receber, "Contas a receber", e.receber.so_os_seus ? "Só os títulos dos seus clientes." : "")}</section>
        <section class="pd-secao"><h3>Contas a pagar</h3>${financeiro(e.pagar, "Contas a pagar", e.pagar.somente_aprovados ? "Só os títulos aprovados para pagamento." : "")}</section>
        <section class="pd-secao">
            <h3>Configuração</h3>
            ${linha("Usuários liberados", e.usuarios.toLocaleString("pt-BR"))}
            ${linha("Séries que geram nota", e.series.toLocaleString("pt-BR"))}
            ${linha("Transações", e.transacoes.toLocaleString("pt-BR"))}
            ${linha("Integrações ativas", e.integracoes.length ? escapar(e.integracoes.map((i) => i.nome).join(", ")) : "Nenhuma")}
        </section>`;
    const rodape = rodapePrevia({
        abrir: `${base()}/param/companies/view/${encodeURIComponent(e.codigo)}`,
        editar: linkPermitido(`${base()}/param/companies/edit/${encodeURIComponent(e.codigo)}`, "alterar"),
        menu: itensMenu(e),
    });
    return { titulo, subtitulo, corpo, rodape };
}
