import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { escapar, dataBr, base, moeda, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";
import { TIPOS, telefoneValido, seloSituacao, seloAcesso } from "./listagem.js";

/*
 * Prévia do colaborador na listagem (GET /colaborador/:id/resumo): identificação e selos, contato, vínculos,
 * acesso (só supervisor: permissões, empresas liberadas, último acesso e senha), vendas do mês/ano pela regra do
 * painel de vendas, compras como comprador e conta corrente (464.01). Os dados de RH não aparecem na prévia.
 */

export async function carregarResumo(codigo) {
    const r = await api_requisicao("GET", `/colaborador/${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
const digitos = (t) => String(t || "").replace(/\D/g, "");
const bloqueado = (texto, mensagem) => `<a href="#" class="pd-bloqueado" data-sem-permissao="${escapar(mensagem)}"><i class="fas fa-lock mr-1"></i>${texto}</a>`;

function contato(c) {
    const itens = [];
    const cel = telefoneValido(c.celular);
    const tel = telefoneValido(c.telefone);
    if (cel) {
        const d = digitos(cel);
        itens.push(`<div class="pd-contato"><i class="fas fa-mobile-alt fa-fw"></i><a href="tel:+55${d}">${escapar(cel)}</a>${d.length === 11 ? `<a class="btn btn-sm btn-outline-success py-0 ml-auto" href="https://wa.me/55${d}" target="_blank" rel="noopener" title="Conversar no WhatsApp"><i class="fab fa-whatsapp"></i></a>` : ""}</div>`);
    }
    if (tel && tel !== cel) itens.push(`<div class="pd-contato"><i class="fas fa-phone fa-fw"></i><a href="tel:+55${digitos(tel)}">${escapar(tel)}</a></div>`);
    if (c.email) itens.push(`<div class="pd-contato"><i class="fas fa-envelope fa-fw"></i><a href="mailto:${escapar(c.email)}">${escapar(c.email)}</a></div>`);
    const endereco = [[c.endereco, c.numero].filter(Boolean).join(", "), c.bairro, [c.cidade, c.estado].filter(Boolean).join(" - ")].filter(Boolean).join(" · ");
    if (endereco) itens.push(`<div class="pd-contato"><i class="fas fa-map-marker-alt fa-fw"></i><a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(endereco)}" target="_blank" rel="noopener">${escapar(endereco)}</a></div>`);
    return itens.join("") || '<p class="text-muted mb-0">Sem contato no cadastro.</p>';
}

function acesso(c) {
    const a = c.acesso_info || {};
    if (a.bloqueado) return `<p class="small text-muted mb-0">${escapar(a.mensagem)}</p>`;
    const senha = a.primeiro_acesso ? '<span class="badge badge-warning">Senha em branco: troca no 1º acesso</span>'
        : a.troca_proximo_acesso ? '<span class="badge badge-warning">Troca no próximo acesso</span>'
        : a.troca_obrigatoria ? '<span class="badge badge-warning">Senha vencida</span>' : (a.ultima_troca ? `trocada em ${dataBr(a.ultima_troca)}` : "");
    return `
        ${linha("Permissões", a.permissoes ? `${a.permissoes.toLocaleString("pt-BR")} função(ões)` : (String(c.supervisor) === "S" ? "todas (supervisor)" : '<span class="text-danger">nenhuma</span>'))}
        ${linha("Empresas liberadas", a.empresas && a.empresas.length ? escapar(a.empresas.map((e) => e.nome).join(", ")) : '<span class="text-danger">nenhuma</span>')}
        ${linha("Último acesso", a.ultimo_acesso ? dataBr(a.ultimo_acesso) : "—")}
        ${a.contador ? linha("Contador até", a.contador.vencido ? `<span class="text-danger">${dataBr(a.contador.valido_ate)} · vencido</span>` : (a.contador.valido_ate ? dataBr(a.contador.valido_ate) : "sem prazo")) : linha("Senha", senha)}
        ${a.bloqueado_tentativas ? `<div class="pd-linha"><span>Tentativas erradas</span><span class="text-danger">${a.tentativas} · bloqueado por 60 min</span></div>` : linha("Tentativas erradas", a.tentativas ? String(a.tentativas) : "")}`;
}

export function desenharResumo(c) {
    const foto = c.foto_perfil ? `<img src="${base()}/users/foto/${encodeURIComponent(c.codigo)}" alt="" class="rounded-circle mr-2" style="width:2.2rem;height:2.2rem;object-fit:cover">` : "";
    const titulo = `${foto}${escapar(c.nome || c.apelido || "Colaborador")}`;
    const subtitulo = `${escapar(c.apelido || "")} · ${escapar(TIPOS[c.tipo] || c.tipo || "")} · Cód. ${escapar(c.codigo)} ${seloSituacao(c)} ${seloAcesso(c)}`;
    const v = c.vendas;
    const vendas = v ? `<div class="pd-indicadores">
            <div class="pd-indicador"><small>Vendas no mês</small><strong>${moeda(v.mes)}</strong></div>
            <div class="pd-indicador"><small>Vendas no ano</small><strong>${moeda(v.ano)}</strong><small>${v.notas_ano.toLocaleString("pt-BR")} nota(s)</small></div>
        </div>${linha("Última nota", dataBr(v.ultima))}` : '<p class="text-muted mb-0">Sem informação de vendas.</p>';
    const cc = c.conta_corrente;
    const conta = cc && cc.bloqueado ? bloqueado("Conta corrente: sem permissão", cc.mensagem)
        : cc ? `${linha("Saldo", `<span class="${cc.saldo < 0 ? "text-danger" : ""}">${moeda(cc.saldo)}</span>`)}${linha("Limite negativo", cc.limite ? moeda(cc.limite) : "")}${linha("Cálculo", cc.ativa ? "ativo" : "desligado")}` : "";
    const corpo = `
        <section class="pd-secao">
            <h3>Identificação</h3>
            ${linha("CPF / CNPJ", c.cpf ? `<span class="grid-numero">${escapar(c.cpf)}</span>` : "")}
            ${linha("Função", escapar(c.funcao || ""))}
            ${linha("Grupo de usuário", escapar(c.grupo_usuario || ""))}
            ${linha("Departamento", escapar(c.departamento || ""))}
            ${linha("Centro de custo", escapar(c.centro_custo || ""))}
            ${linha("Cadastro", dataBr(c.data_cadastro))}
            ${linha("Ativação", dataBr(c.data_ativacao))}
        </section>
        <section class="pd-secao"><h3>Contato</h3>${contato(c)}</section>
        <section class="pd-secao"><h3>Acesso ao sistema</h3>${acesso(c)}</section>
        <section class="pd-secao"><h3>Vendas (empresas liberadas para você)</h3>${vendas}${linha("Clientes na carteira", c.clientes ? Number(c.clientes).toLocaleString("pt-BR") : "")}</section>
        ${c.compras ? `<section class="pd-secao"><h3>Compras como comprador</h3>${linha("Pedidos de compra", c.compras.pedidos.toLocaleString("pt-BR"))}${linha("Neste ano", String(c.compras.ano))}${linha("Último", dataBr(c.compras.ultima))}</section>` : ""}
        ${conta ? `<section class="pd-secao"><h3>Conta corrente</h3>${conta}</section>` : ""}`;
    const rodape = rodapePrevia({
        abrir: `${base()}/general/collaborators/view/${encodeURIComponent(c.codigo)}`,
        editar: linkPermitido(`${base()}/general/collaborators/edit/${encodeURIComponent(c.codigo)}`, "alterar"),
        menu: itensMenu(c),
    });
    return { titulo, subtitulo, corpo, rodape };
}
