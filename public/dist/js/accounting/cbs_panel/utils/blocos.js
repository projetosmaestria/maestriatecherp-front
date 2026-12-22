import { escapar, moeda, dataBr } from "../../../helpers/acoes_registro.js";

/*
 * Painel da CBS: desenho de cada empresa (selo do semáforo, motivos e os blocos Buscas, Débitos, Créditos, DARF e
 * Pagamentos). Os atalhos não levam o destino no HTML: ficam em `atalhos` (índice em data-atalho) e index.js grava o
 * filtro no sessionStorage da tela de destino antes de abri-la.
 */

const dois = (n) => String(n).padStart(2, "0");
const hoje = new Date();
const HOJE = `${hoje.getFullYear()}-${dois(hoje.getMonth() + 1)}-${dois(hoje.getDate())}`;
const MES = `${hoje.getFullYear()}-${dois(hoje.getMonth() + 1)}`;

export const SEMAFORO = {
    CRITICO: { classe: "cbs-critico", icone: "fa-times-circle", rotulo: "Crítica", plural: "Críticas" },
    ATENCAO: { classe: "cbs-atencao", icone: "fa-exclamation-triangle", rotulo: "Atenção", plural: "Atenção" },
    EM_DIA: { classe: "cbs-em-dia", icone: "fa-check-circle", rotulo: "Em dia", plural: "Em dia" },
};
export const ORDEM = { CRITICO: 0, ATENCAO: 1, EM_DIA: 2 };

const BLOCO = { BUSCAS: "Buscas", DEBITOS: "Débitos", CREDITOS: "Créditos", DARF: "DARF", PAGAMENTOS: "Pagamentos" };
const TELA_DA_API = { CREDITOS: "accounting/ibs_cbs_credits", DEBITOS: "accounting/cbs_debits", PAGAMENTOS: "accounting/cbs_payments", RECOLHIMENTOS: "accounting/cbs_payments" };
const SITUACAO_API = {
    OK: ["cbs-selo-ok", "Em dia"], ATRASADA: ["cbs-selo-critico", "Atrasada"], NUNCA: ["cbs-selo-neutro", "Nunca buscou"], FALHOU: ["cbs-selo-critico", "Falhou"],
};

const TESTE_CREDENCIAL = { ACEITA: ["cbs-selo-ok", "Teste: aceita pela Receita"], RECUSADA: ["cbs-selo-critico", "Teste: recusada"], SEM_RESPOSTA: ["cbs-atencao", "Teste: sem resposta"] };

export const cnpj = (v) => {
    const d = String(v || "").replace(/\D/g, "");
    if (d.length === 14) return d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");
    if (d.length === 8) return d.replace(/^(\d{2})(\d{3})(\d{3})$/, "$1.$2.$3");
    return String(v || "");
};
const inteiro = (n) => Number(n || 0).toLocaleString("pt-BR");
const plural = (n, um, varios) => `${inteiro(n)} ${Number(n) === 1 ? um : varios}`;
/** "AAAA-MM" → { de, ate } do mês; vazio vale o mês atual. */
function mes(periodo) {
    const p = /^\d{4}-\d{2}/.test(String(periodo || "")) ? String(periodo).slice(0, 7) : MES;
    const [a, m] = p.split("-").map(Number);
    return { de: `${p}-01`, ate: `${p}-${dois(new Date(a, m, 0).getDate())}` };
}
const mesBr = (periodo) => (/^\d{4}-\d{2}/.test(String(periodo || "")) ? `${String(periodo).slice(5, 7)}/${String(periodo).slice(0, 4)}` : String(periodo || ""));
const data = (d) => dataBr(d).slice(0, 10);

/** Filtros gravados nas telas de destino (o mesmo formato que cada tela grava ao trocar os filtros). */
export const filtroDebitos = (e, situacao = "PENDENTES", periodo = "") => ({ texto: "", empresa: String(e.filial), situacao, ...mes(periodo || (e.debitos && e.debitos.periodo)) });
export const filtroCreditos = (e, extra = {}) => ({ texto: "", tributo: "CBS", empresa: String(e.filial), situacao: "", ...mes(""), ...extra });
export const filtroPagamentos = (e, situacao = "PENDENTES") => ({ texto: "", origem: "", de: "", ate: "", situacao, empresa: String(e.filial) });
/** Crédito travado: "Aguardando o fornecedor" desde a nota mais antiga parada (ou 12 meses atrás) até hoje. */
function filtroTravado(e, texto = "") {
    const desdes = ((e.creditos && e.creditos.travado && e.creditos.travado.fornecedores) || []).map((f) => String(f.desde || "").slice(0, 10)).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
    const antes = new Date(hoje.getFullYear() - 1, hoje.getMonth(), 1);
    const de = desdes[0] || `${antes.getFullYear()}-${dois(antes.getMonth() + 1)}-01`;
    return filtroCreditos(e, { texto, situacao: "AGUARDANDO_FORNECEDOR", de, ate: HOJE });
}

export function criarDesenho(atalhos) {
    /** Atributos de um atalho (índice em `atalhos`): rota da tela e o filtro a gravar antes de abrir. */
    const atalho = (link, filtro = null) => `data-atalho="${atalhos.push({ link, filtro }) - 1}"`;
    const botaoAbrir = (rotulo, link, filtro = null) => `<button type="button" class="btn btn-link btn-sm cbs-abrir" ${atalho(link, filtro)}>${rotulo} <i class="fas fa-arrow-right ml-1" aria-hidden="true"></i></button>`;

    function selo(semaforo, texto) {
        const s = SEMAFORO[semaforo] || SEMAFORO.EM_DIA;
        return `<span class="cbs-selo ${s.classe}"><i class="fas ${s.icone} mr-1" aria-hidden="true"></i>${escapar(texto || s.rotulo)}</span>`;
    }

    function bloco(icone, titulo, corpo, rodape = "", classe = "") {
        return `<section class="cbs-bloco ${classe}" aria-label="${escapar(titulo)}">
            <h3 class="cbs-bloco-titulo"><i class="fas ${icone} mr-2" aria-hidden="true"></i>${escapar(titulo)}</h3>
            <div class="cbs-bloco-corpo">${corpo}</div>${rodape ? `<div class="cbs-bloco-rodape">${rodape}</div>` : ""}</section>`;
    }

    /** Bloco sem a permissão da tela de origem: aparece com o cadeado e o clique mostra o caminho para liberar. */
    function bloqueado(icone, titulo, b) {
        const aviso = b.mensagem || "Você não tem permissão para ver este bloco.";
        const caminho = b.caminho && !String(aviso).includes(b.caminho) ? `<br><small>${b.caminho}</small>` : "";
        return bloco(icone, titulo, `<a href="#" class="cbs-bloqueado" data-sem-permissao="${escapar(aviso + caminho)}"><i class="fas fa-lock mr-2" aria-hidden="true"></i>Sem permissão para ver ${escapar(titulo.toLowerCase())}</a>`, "", "cbs-bloco-bloqueado");
    }

    const linha = (rotulo, valor, classe = "") => `<div class="cbs-linha ${classe}"><span>${rotulo}</span><strong>${valor}</strong></div>`;

    function motivos(e) {
        const lista = e.motivos || [];
        if (!lista.length) return `<p class="cbs-sem-motivos"><i class="fas fa-check mr-1" aria-hidden="true"></i>Nenhum ponto pendente.</p>`;
        return `<ul class="cbs-motivos">${lista.map((m) => {
            const critico = m.nivel === "CRITICO";
            // o texto da API já pode vir com o nome do bloco ("Débitos: …", o mesmo do resumo no sino): não repete
            const rotulo = BLOCO[m.bloco] || m.bloco || "";
            const prefixo = new RegExp(`^${rotulo.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}:?\\s*`, "i");
            const texto = `<span class="cbs-motivo-bloco">${escapar(rotulo)}</span> ${escapar(String(m.texto || "").replace(prefixo, ""))}`;
            const icone = `<i class="fas ${critico ? "fa-times-circle" : "fa-exclamation-triangle"} mr-2" aria-hidden="true"></i>`;
            const nivel = `<span class="sr-only">${critico ? "Crítico: " : "Atenção: "}</span>`;
            return `<li class="${critico ? "cbs-motivo-critico" : "cbs-motivo-atencao"}">${m.link
                ? `<button type="button" class="cbs-motivo" ${atalho(m.link, m.filtro || null)}>${icone}${nivel}<span>${texto}</span><i class="fas fa-chevron-right ml-auto pl-2" aria-hidden="true"></i></button>`
                : `<div class="cbs-motivo">${icone}${nivel}<span>${texto}</span></div>`}</li>`;
        }).join("")}</ul>`;
    }

    function buscas(e) {
        const b = e.buscas || {};
        if (b.bloqueado) return bloqueado("fa-cloud-download-alt", "Buscas", b);
        const c = b.credencial || {};
        const configurar = `accounting/ibs_cbs_credits/configuracao?base=${encodeURIComponent(e.base || "")}`;
        // Último "Testar credencial" (Configurar): data e, quando difere do estado da credencial, o selo do resultado
        const testada = c.testada_em || (c.teste && c.teste.em);
        const resultado = c.teste_resultado || (c.teste && c.teste.resultado);
        const difere = resultado && !((resultado === "ACEITA" && c.situacao === "OK") || (resultado === "RECUSADA" && c.situacao === "RECUSADA"));
        const teste = testada ? `<span class="text-muted small">Testada em ${escapar(dataBr(testada))}</span>${difere && TESTE_CREDENCIAL[resultado]
            ? ` <span class="cbs-selo ${TESTE_CREDENCIAL[resultado][0]}">${escapar(TESTE_CREDENCIAL[resultado][1])}</span>` : ""}` : "";
        const credencial = c.situacao === "OK"
            ? `<div class="cbs-credencial"><span class="cbs-selo cbs-selo-ok"><i class="fas fa-key mr-1" aria-hidden="true"></i>${escapar(c.rotulo || "Credencial válida")}</span>${teste}</div>`
            : `<div class="cbs-credencial"><span class="cbs-selo cbs-selo-critico"><i class="fas fa-key mr-1" aria-hidden="true"></i>${escapar(c.rotulo || (c.situacao === "RECUSADA" ? "Credencial recusada" : "Sem credencial"))}</span>
                ${c.recusada_em ? `<span class="text-muted small">em ${escapar(dataBr(c.recusada_em))}</span>` : ""}${teste}
                ${c.mensagem ? `<div class="small text-muted w-100">${escapar(c.mensagem)}</div>` : ""}
                <button type="button" class="btn btn-outline-secondary btn-sm" ${atalho(configurar)}>${c.situacao === "RECUSADA" ? "Gerar nova credencial" : "Cadastrar a credencial"}</button></div>`;
        const extras = [
            b.ambiente && b.ambiente !== "PRODUCAO" ? `<span class="badge badge-warning">${escapar(b.ambiente_rotulo || "Ambiente de testes da Receita")}</span>` : "",
            b.agendado === false ? `<span class="badge badge-light border">Busca automática desligada</span>` : b.agendado ? `<span class="badge badge-light border">Busca automática ligada</span>` : "",
        ].filter(Boolean).join(" ");
        const apis = (b.apis || []).map((a) => {
            const [classe, rotulo] = SITUACAO_API[a.situacao] || ["cbs-selo-neutro", a.situacao || ""];
            const ultima = a.ultima_concluida ? `${escapar(dataBr(a.ultima_concluida))}${a.dias_sem_busca !== null && a.dias_sem_busca !== undefined ? ` <span class="text-muted">(${a.dias_sem_busca === 0 ? "hoje" : plural(a.dias_sem_busca, "dia", "dias")})</span>` : ""}` : "Nunca";
            const usadas = Number(a.usadas_hoje || 0);
            const restantes = a.restantes_hoje === null || a.restantes_hoje === undefined ? null : Number(a.restantes_hoje);
            const cota = restantes === null ? inteiro(usadas) : `${inteiro(usadas)} de ${inteiro(usadas + restantes)} <span class="text-muted">(${plural(restantes, "restante", "restantes")})</span>`;
            const falha = a.ultima_falha ? `<div class="cbs-falha"><i class="fas fa-exclamation-circle mr-1" aria-hidden="true"></i>Falhou em ${escapar(dataBr(a.ultima_falha.em))}${a.ultima_falha.mensagem ? `: ${escapar(a.ultima_falha.mensagem)}` : ""}</div>` : "";
            return `<button type="button" class="cbs-api" ${atalho(TELA_DA_API[a.api] || "accounting/ibs_cbs_credits")} title="Abrir a tela de ${escapar(String(a.rotulo || "").toLowerCase())}">
                <span class="cbs-api-topo"><strong>${escapar(a.rotulo || a.api)}</strong><span class="cbs-selo ${classe}">${escapar(rotulo)}</span></span>
                <span class="cbs-linha"><span>Última busca</span><strong>${ultima}</strong></span>
                <span class="cbs-linha"><span>Cota de hoje</span><strong>${cota}</strong></span>
                <span class="cbs-linha"><span>Próxima automática</span><strong>${a.proxima_automatica ? escapar(dataBr(a.proxima_automatica)) : "—"}</strong></span>${falha}</button>`;
        }).join("");
        return bloco("fa-cloud-download-alt", "Buscas na Receita",
            `${credencial}${extras ? `<div class="cbs-extras">${extras}</div>` : ""}<div class="cbs-apis">${apis || `<p class="text-muted small mb-0">Nenhuma busca registrada.</p>`}</div>`,
            "", "cbs-bloco-buscas");
    }

    function debitos(e) {
        const d = e.debitos || {};
        if (d.bloqueado) return bloqueado("fa-file-invoice-dollar", "Débitos", d);
        const pendentes = (d.pendentes || []).filter((p) => Number(p.quantidade));
        return bloco("fa-file-invoice-dollar", `Débitos${d.periodo ? ` de ${mesBr(d.periodo)}` : ""}`,
            `${linha("Saldo devedor", moeda(d.saldo_devedor), "cbs-destaque")}${linha("Apurado", moeda(d.apurado))}
             ${pendentes.length ? `<div class="cbs-sub">Pendentes</div>${pendentes.map((p) => `<button type="button" class="cbs-item" ${atalho("accounting/cbs_debits", filtroDebitos(e, p.situacao, d.periodo))}><span>${escapar(p.rotulo || p.situacao)}</span><strong>${inteiro(p.quantidade)}</strong></button>`).join("")}`
                : `<p class="cbs-vazio">Nenhum documento pendente.</p>`}`,
            botaoAbrir(Number(d.total_pendentes) ? `Ver ${plural(d.total_pendentes, "pendente", "pendentes")}` : "Abrir Débitos", "accounting/cbs_debits", filtroDebitos(e, Number(d.total_pendentes) ? "PENDENTES" : "", d.periodo)));
    }

    function creditos(e) {
        const c = e.creditos || {};
        if (c.bloqueado) return bloqueado("fa-percentage", "Créditos", c);
        const t = c.travado || {};
        const fornecedores = t.fornecedores || [];
        const MAX = 5;
        const lista = fornecedores.slice(0, MAX).map((f) => `<button type="button" class="cbs-item" ${atalho("accounting/ibs_cbs_credits", filtroTravado(e, String(f.cnpj || "").replace(/\D/g, "") || f.nome || ""))}>
            <span class="cbs-item-nome"><span>${escapar(f.nome || cnpj(f.cnpj))}</span><small class="text-muted">${escapar(cnpj(f.cnpj))}${f.notas ? ` · ${plural(f.notas, "nota", "notas")}` : ""}${f.desde ? ` · desde ${escapar(data(f.desde))}` : ""}</small></span>
            <strong>${moeda(f.valor)}</strong></button>`).join("");
        const travado = Number(t.total)
            ? `<div class="cbs-travado"><div class="cbs-sub">Crédito travado <span class="text-muted">(aguardando o fornecedor há mais de ${plural(t.dias || e.parametros_dias || 30, "dia", "dias")})</span></div>
                ${linha("Total parado", moeda(t.total), "cbs-destaque cbs-texto-atencao")}${lista}
                ${fornecedores.length > MAX ? `<p class="small text-muted mb-1">E mais ${plural(fornecedores.length - MAX, "fornecedor", "fornecedores")}.</p>` : ""}</div>`
            : `<p class="cbs-vazio">Nenhum crédito travado.</p>`;
        return bloco("fa-percentage", "Créditos",
            `${linha("A apropriar", moeda(c.a_apropriar), "cbs-destaque")}${linha("Apropriado", moeda(c.apropriado))}${travado}`,
            Number(t.total) ? botaoAbrir("Ver os créditos travados", "accounting/ibs_cbs_credits", filtroTravado(e)) : botaoAbrir("Abrir Créditos", "accounting/ibs_cbs_credits", filtroCreditos(e)));
    }

    function darf(e) {
        const d = e.darf || {};
        if (d.bloqueado) return bloqueado("fa-barcode", "DARF", d);
        const item = (x, vencido) => `<button type="button" class="cbs-item" data-darf="${escapar(x.id)}">
            <span class="cbs-item-nome"><span>DARF nº ${escapar(x.id)}${x.periodo ? ` · ${escapar(mesBr(x.periodo))}` : ""}</span>
            <small class="${vencido ? "cbs-texto-critico" : "text-muted"}">${vencido ? "Venceu" : "Vence"} em ${escapar(data(x.vencimento))}${x.tipo ? ` · ${escapar(x.tipo === "ADQUIRENTE" ? "notas do fornecedor" : x.tipo === "CONTRIBUINTE" ? "saldo do período" : String(x.tipo).toLowerCase())}` : ""}</small></span>
            <strong>${moeda(x.total)}</strong></button>`;
        const vencidos = d.vencidos || [];
        const vencendo = d.vencendo || [];
        return bloco("fa-barcode", "DARF",
            `${vencidos.length ? `<div class="cbs-sub cbs-texto-critico">Vencidos</div>${vencidos.map((x) => item(x, true)).join("")}` : ""}
             ${vencendo.length ? `<div class="cbs-sub">Vencendo</div>${vencendo.map((x) => item(x, false)).join("")}` : ""}
             ${!vencidos.length && !vencendo.length ? `<p class="cbs-vazio">Nenhum DARF vencido ou vencendo.</p>` : ""}`);
    }

    function pagamentos(e) {
        const p = e.pagamentos || {};
        if (p.bloqueado) return bloqueado("fa-receipt", "Pagamentos", p);
        const pendentes = (p.pendentes || []).filter((x) => Number(x.quantidade));
        return bloco("fa-receipt", "Pagamentos",
            pendentes.length
                ? `<div class="cbs-sub">Pendentes</div>${pendentes.map((x) => `<button type="button" class="cbs-item" ${atalho("accounting/cbs_payments", filtroPagamentos(e, x.situacao))}>
                    <span class="cbs-item-nome"><span>${escapar(x.rotulo || x.situacao)}</span><small class="text-muted">${plural(x.quantidade, "pagamento", "pagamentos")}</small></span><strong>${moeda(x.total)}</strong></button>`).join("")}`
                : `<p class="cbs-vazio">Nenhum pagamento pendente.</p>`,
            botaoAbrir(Number(p.total_pendentes) ? `Ver ${plural(p.total_pendentes, "pendente", "pendentes")}` : "Abrir Pagamentos", "accounting/cbs_payments", filtroPagamentos(e, Number(p.total_pendentes) ? "PENDENTES" : "")));
    }

    /** Card da empresa. */
    return function empresa(e) {
        const s = SEMAFORO[e.semaforo] || SEMAFORO.EM_DIA;
        return `<article class="card cbs-empresa ${s.classe}" data-filial="${escapar(e.filial)}">
            <div class="cbs-empresa-topo">
                ${selo(e.semaforo, e.semaforo_rotulo)}
                <div class="cbs-empresa-nome"><h2>${escapar(e.nome || `Empresa ${e.filial}`)}</h2>
                    <span class="text-muted small">Filial ${escapar(dois(e.filial))}${e.cnpj ? ` · CNPJ ${escapar(cnpj(e.cnpj))}` : ""}</span></div>
            </div>
            ${motivos(e)}
            <div class="cbs-blocos">${buscas(e)}${debitos(e)}${creditos(e)}${darf(e)}${pagamentos(e)}</div>
        </article>`;
    };
}
