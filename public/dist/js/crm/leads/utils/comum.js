import { escapar } from "../../../helpers/acoes_registro.js";
import { corParaHex, corDoTexto } from "../../../general/status/utils/cores.js";

/*
 * Peças comuns da tela de leads do CRM (listagem, prévia, Mais ações e formulário).
 */

export const PROBABILIDADES = { QUENTE: ["Quente", "danger", "fa-fire"], MEDIA: ["Média", "warning", "fa-temperature-low"], FRIA: ["Fria", "info", "fa-snowflake"] };

export const rota = (caminho = "") => `${window.base_url || ""}/crm/leads${caminho}`;
export const digitos = (t) => String(t ?? "").replace(/\D/g, "");
/** CPF/CNPJ sem pontuação; o CNPJ alfanumérico (Receita, a partir de 07/2026) tem letras nas 12 primeiras posições. */
export const limparDoc = (t) => String(t ?? "").toUpperCase().replace(/[^0-9A-Z]/g, "");
export const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");

/** Data de hoje no formato AAAA-MM-DD (fuso do navegador). */
export const hoje = () => { const d = new Date(); const p = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
export const somarDias = (data, dias) => {
    const d = new Date(`${data}T12:00:00`);
    d.setDate(d.getDate() + (Number(dias) || 0));
    return d.toISOString().slice(0, 10);
};
/** Data válida gravada (o desktop grava 1899-12-30 e 0000-00-00 para "sem data"). */
export const dataValida = (d) => /^\d{4}-\d{2}-\d{2}/.test(String(d || "")) && String(d).slice(0, 4) > "1900";

/** Selo da probabilidade (Quente/Média/Fria). */
export function seloProbabilidade(p) {
    const [texto, cor, icone] = PROBABILIDADES[String(p || "").toUpperCase()] || [];
    return texto ? `<span class="badge badge-${cor}"><i class="fas ${icone} mr-1"></i>${texto}</span>` : '<span class="grid-subtitulo">—</span>';
}

/** Selo colorido com a cor gravada pelo desktop (fase e situação). */
export function seloCor(texto, cor) {
    if (!texto) return '<span class="grid-subtitulo">—</span>';
    if (!Number(cor)) return `<span class="badge badge-light border">${escapar(texto)}</span>`;
    const hex = corParaHex(cor);
    return `<span class="badge" style="background:${hex};color:${corDoTexto(hex)}">${escapar(texto)}</span>`;
}

const verdadeiro = (v) => v === true || v === "S" || v === 1 || v === "1" || v === "True";
export const convertido = (l) => verdadeiro(l && l.convertido);
export const vencido = (l) => verdadeiro(l && l.vencido);
export const duplicado = (l) => Number(l && l.duplicado_de) > 0;

export const seloConvertido = (l) => (convertido(l) ? '<span class="badge badge-success"><i class="fas fa-user-check mr-1"></i>Convertido</span>' : "");
export const seloVencido = (l) => (vencido(l) && !convertido(l) ? '<span class="badge badge-danger" title="Vencimento do lead já passou">Vencido</span>' : "");
export const seloDuplicado = (l) => (duplicado(l)
    ? `<span class="badge badge-warning" title="Gravado mesmo parecido com o lead nº ${escapar(l.duplicado_de)}"><i class="fas fa-clone mr-1"></i>Possível duplicado</span>`
    : "");

/** Fases da estratégia do GET /crm_lead/opcoes (aceita os dois formatos: codigo/fase e encerra booleano/"S"). */
export const codigoFase = (f) => Number(f.codigo ?? f.fase);
export const faseEncerra = (f) => f.encerra === true || f.encerra === "S";
export const faseManual = (f) => f.manual === true || f.manual === "S";
export const nomeOpcao = (o) => String(o.descricao ?? o.texto ?? o.nome ?? "").trim();
export const codigoOpcao = (o) => o.codigo ?? o.valor ?? o.id;

/** Retorno agendado: "hoje", "atrasado" ou "" (concluído ou no futuro). */
export function situacaoRetorno(dataHora, concluido) {
    if (!dataValida(dataHora) || verdadeiro(concluido)) return "";
    const dia = String(dataHora).slice(0, 10);
    if (dia < hoje()) return "atrasado";
    return dia === hoje() ? "hoje" : "";
}

export function textoRetorno(dataHora) {
    if (!dataValida(dataHora)) return "";
    const s = String(dataHora).replace("T", " ");
    const hora = s.slice(11, 16);
    return `${s.slice(0, 10).split("-").reverse().join("/")}${hora && hora !== "00:00" ? ` ${hora}` : ""}`;
}

export function seloRetorno(dataHora, concluido) {
    const texto = textoRetorno(dataHora);
    if (!texto) return "";
    if (verdadeiro(concluido)) return `<span class="text-muted" title="Retorno concluído"><i class="fas fa-check mr-1"></i>${texto}</span>`;
    const s = situacaoRetorno(dataHora, concluido);
    if (s === "atrasado") return `<span class="text-danger font-weight-bold" title="Retorno atrasado"><i class="fas fa-exclamation-circle mr-1"></i>${texto}</span>`;
    if (s === "hoje") return `<span class="text-warning font-weight-bold" title="Retorno para hoje"><i class="fas fa-bell mr-1"></i>${texto}</span>`;
    return `<span>${texto}</span>`;
}

/* ---------- CPF/CNPJ e telefone ---------- */

export function mascararDoc(valor, tipo) {
    if (tipo === "F") {
        const d = digitos(valor).slice(0, 11);
        return d.replace(/^(\d{3})(\d)/, "$1.$2").replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d{1,2})$/, ".$1-$2");
    }
    const d = limparDoc(valor).slice(0, 14);
    const c = "[0-9A-Z]";
    return d.replace(new RegExp(`^(${c}{2})(${c})`), "$1.$2").replace(new RegExp(`^(${c}{2})\\.(${c}{3})(${c})`), "$1.$2.$3")
        .replace(new RegExp(`\\.(${c}{3})(${c})`), ".$1/$2").replace(new RegExp(`(${c}{4})(${c}{1,2})$`), "$1-$2");
}

export function mascararTelefone(valor) {
    const d = digitos(valor).slice(0, 11);
    if (d.length <= 2) return d ? `(${d}` : "";
    if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
    if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
    return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

export function cpfValido(cpf) {
    if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;
    for (const t of [9, 10]) {
        let soma = 0;
        for (let i = 0; i < t; i++) soma += Number(cpf[i]) * (t + 1 - i);
        if (((soma * 10) % 11) % 10 !== Number(cpf[t])) return false;
    }
    return true;
}

export function cnpjValido(cnpj) {
    // Alfanumérico: cada posição vale (código ASCII - 48), então 0-9 seguem iguais e A=17 ... Z=42; os 2 DV são numéricos
    if (!/^[0-9A-Z]{12}\d{2}$/.test(cnpj) || /^(\d)\1{13}$/.test(cnpj)) return false;
    const calc = (base) => {
        const pesos = base.length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
        const resto = base.split("").reduce((s, d, i) => s + (d.charCodeAt(0) - 48) * pesos[i], 0) % 11;
        return resto < 2 ? 0 : 11 - resto;
    };
    return calc(cnpj.slice(0, 12)) === Number(cnpj[12]) && calc(cnpj.slice(0, 13)) === Number(cnpj[13]);
}

/** Tipo de pessoa gravado (FISICA/JURIDICA, como o desktop) para F/J. */
export const tipoPessoa = (t) => (/^F/i.test(String(t || "")) ? "F" : /^J/i.test(String(t || "")) ? "J" : "");

/** Telefone que vale a pena mostrar (sem os de preenchimento, como (00)0000-0000). */
export const telefoneValido = (t) => { const d = digitos(t); return d.length >= 8 && !/^0+$/.test(d.slice(2)) ? String(t).trim() : ""; };

/** Ligar, WhatsApp e e-mail de um contato (prévia e formulário). */
export function linhaContato(telefone, rotulo = "") {
    const t = telefoneValido(telefone);
    if (!t) return "";
    const d = digitos(t);
    const comDdd = d.length >= 10 ? d : "";
    const zap = comDdd && (d.length === 11 || /whats/i.test(rotulo))
        ? `<a class="btn btn-sm btn-outline-success py-0 ml-auto" href="https://wa.me/55${comDdd}" target="_blank" rel="noopener" title="Conversar no WhatsApp"><i class="fab fa-whatsapp"></i></a>` : "";
    return `<div class="pd-contato"><i class="fas fa-phone fa-fw"></i><a href="tel:${comDdd ? `+55${comDdd}` : d}">${escapar(t)}</a>${rotulo ? ` <span class="grid-subtitulo ml-1">${escapar(rotulo)}</span>` : ""}${zap}</div>`;
}

export const linhaEmail = (email) => (email && /@/.test(email)
    ? `<div class="pd-contato"><i class="fas fa-envelope fa-fw"></i><a href="mailto:${escapar(email)}">${escapar(email)}</a></div>` : "");
