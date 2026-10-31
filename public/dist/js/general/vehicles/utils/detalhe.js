import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { escapar, dataBr, base, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";

/*
 * Prévia do veículo na listagem (painel lateral, helpers/painel_detalhe.js), com os dados de GET /veiculos/:id/resumo:
 * identificação, cliente dono (com ligação e WhatsApp), quilometragem/horímetro, último atendimento e revisão,
 * as últimas observações (006.06) e as ordens de serviço.
 */

export async function carregarResumo(codigo) {
    const r = await api_requisicao("GET", `/veiculos/${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
const numero = (v) => (Number(v) || 0).toLocaleString("pt-BR");
const digitos = (t) => String(t || "").replace(/\D/g, "");
const telefoneValido = (t) => { const d = digitos(t); return d.length >= 10 && !/^0+$/.test(d.slice(2)) ? String(t).trim() : ""; };

function contatoCliente(v) {
    const t = telefoneValido(v.cliente_celular) || telefoneValido(v.cliente_telefone);
    if (!t) return "";
    const d = digitos(t);
    const zap = d.length === 11 ? `<a class="btn btn-sm btn-outline-success py-0 ml-auto" href="https://wa.me/55${d}" target="_blank" rel="noopener" title="Conversar no WhatsApp"><i class="fab fa-whatsapp"></i></a>` : "";
    return `<div class="pd-contato"><i class="fas fa-phone fa-fw"></i><a href="tel:+55${d}">${escapar(t)}</a>${zap}</div>`;
}

function uso(v) {
    const horas = v.controla === "HORAS";
    const atual = horas ? `${numero(v.horimetro)} h` : `${numero(v.ult_km)} km`;
    return `
        <div class="pd-indicadores">
            <div class="pd-indicador"><small>${horas ? "Horímetro" : "Quilometragem"}</small><strong>${atual}</strong><small>${horas && v.data_horimetro ? `em ${dataBr(v.data_horimetro)}` : "último registro"}</small></div>
            <div class="pd-indicador"><small>Último atendimento</small><strong>${v.ult_atendimento ? dataBr(v.ult_atendimento) : "—"}</strong><small>${v.ult_mecanico ? escapar(v.ult_mecanico) : "&nbsp;"}</small></div>
            <div class="pd-indicador"><small>Última revisão</small><strong>${v.ult_revisao ? dataBr(v.ult_revisao) : "—"}</strong><small>${v.ult_km_rev ? `${numero(v.ult_km_rev)} km` : "&nbsp;"}</small></div>
        </div>`;
}

function observacoes(v) {
    const o = v.observacoes_recentes;
    if (o && o.bloqueado) return `<a href="#" class="pd-bloqueado" data-sem-permissao="${escapar(o.mensagem)}"><i class="fas fa-lock mr-1"></i>Observações: sem permissão</a>`;
    if (!o || !o.length) return '<p class="text-muted mb-0">Nenhuma observação registrada.</p>';
    return o.map((x) => `<div class="mb-2"><div class="grid-subtitulo">${dataBr(x.data)}${x.usuario ? ` · ${escapar(x.usuario)}` : ""}</div><div style="white-space:pre-line">${escapar(x.observacao)}</div></div>`).join("");
}

export function desenharResumo(v) {
    const titulo = `${escapar(v.placa || "Sem placa")}${v.uf_placa ? ` <small class="text-muted">${escapar(v.uf_placa)}</small>` : ""}`;
    const subtitulo = `${escapar([v.marca, v.modelo].filter(Boolean).join(" "))}${v.ano ? ` · ${escapar(v.ano)}` : ""} · Cód. ${escapar(v.codigo)}`;
    const os = v.ordens;
    const corpo = `
        <section class="pd-secao">
            <h3>Cliente</h3>
            ${v.cliente ? `<div class="grid-titulo">${escapar(v.cliente)}</div><div class="grid-subtitulo mb-1">Cód. ${escapar(v.cliente_id)}</div>${contatoCliente(v)}` : '<p class="text-muted mb-0">Sem cliente vinculado.</p>'}
        </section>
        <section class="pd-secao">
            <h3>Identificação</h3>
            ${linha("Frota", escapar(v.frota || ""))}
            ${linha("RENAVAM", `<span class="grid-numero">${escapar(v.renavam || "")}</span>`)}
            ${linha("Combustível", escapar(v.combustivel || ""))}
            ${linha("Cadastro", dataBr(v.data_cadastro))}
        </section>
        <section class="pd-secao"><h3>Uso e manutenção</h3>${uso(v)}</section>
        <section class="pd-secao"><h3>Ordens de serviço</h3>${os.total ? `${linha("Registradas", numero(os.total))}${linha("Em aberto", numero(os.abertas))}${linha("Última", dataBr(os.ultima))}` : '<p class="text-muted mb-0">Nenhuma ordem de serviço.</p>'}</section>
        <section class="pd-secao"><h3>Observações recentes</h3>${observacoes(v)}</section>`;
    const rodape = rodapePrevia({
        abrir: `${base()}/general/vehicles/view/${encodeURIComponent(v.codigo)}`,
        editar: linkPermitido(`${base()}/general/vehicles/edit/${encodeURIComponent(v.codigo)}`, "alterar"),
        menu: itensMenu(v),
    });
    return { titulo, subtitulo, corpo, rodape };
}
