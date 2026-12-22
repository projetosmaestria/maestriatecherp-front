/*
 * Monitor interno da CBS (app/Views/auth/monitor_cbs.php, Auth::monitorCbs*): a saúde da integração com a Apuração
 * Assistida da CBS em todas as empresas atendidas pela API central, para a equipe da MaestriaTech (Acesso restrito).
 *
 * - Ao abrir: sem a chave do monitor na sessão, entra (POST monitor_cbs/entrar, com o login do Acesso restrito já
 *   conferido); depois carrega (GET monitor_cbs/carregar, resultado guardado 10 min na API). "Atualizar" lê de novo
 *   todas as empresas (atualizar=1), o que pode levar alguns minutos.
 * - Filtros na própria página (busca por nome/CNPJ, "Mostrar" e os quadros do resumo, que filtram pela situação),
 *   guardados no sessionStorage. "Não usa" fica escondida por padrão ("Todas" ou o quadro "Não usa" mostram).
 * - Cada empresa: nome, CNPJ, selo, motivos e, ao expandir, os detalhes técnicos de cada raiz. Só dados técnicos:
 *   nenhum valor em R$ (decisão 5 de api/docs/fiscal/monitor_cbs.md).
 * - "Entrar na empresa": o POST auth/restrito/empresa da escolha da empresa (vale enquanto a escolha não vence, 10 min
 *   depois do login restrito; depois disso a página leva ao login restrito).
 * - Exportar: XLSX/CSV da API, com os mesmos filtros (texto, a lista de situações visíveis e contratada=N no
 *   "Sem contrato").
 * - Contrato (fase 3): cada raiz traz contratada "S"/"N"; a empresa com alguma raiz sem contrato ganha o selo
 *   "Sem contrato" e o "Mostrar" tem a opção "Sem contrato". Documentos por mês de cada raiz: ver DOCUMENTOS_MES.
 */

const tela = document.getElementById("mcbTela");
const $ = (id) => document.getElementById(id);

const URL_ = {
    entrar: tela.dataset.urlEntrar,
    carregar: tela.dataset.urlCarregar,
    exportar: tela.dataset.urlExportar,
    restrito: tela.dataset.urlRestrito,
};
let temChave = tela.dataset.temChave === "1";
let escolhaAtiva = tela.dataset.escolhaAtiva === "1";
let empresasEscolha = [];
try { empresasEscolha = JSON.parse(tela.dataset.empresasEscolha || "[]"); } catch (e) { empresasEscolha = []; }

const SITUACOES = {
    ACAO_XKEY: { rotulo: "Ação da MaestriaTech", classe: "acao_xkey" },
    ACAO_CLIENTE: { rotulo: "Ação do cliente", classe: "acao_cliente" },
    OK: { rotulo: "OK", classe: "ok" },
    NAO_USA: { rotulo: "Não usa", classe: "nao_usa" },
    NAO_MONITORADA: { rotulo: "Não monitorada", classe: "nao_monitorada" },
    ERRO: { rotulo: "Erro", classe: "erro" },
};
// "Mostrar": o que cada opção deixa ver (o quadro clicado restringe a uma situação só)
const MOSTRAR = {
    "": ["ACAO_XKEY", "ERRO", "ACAO_CLIENTE", "OK", "NAO_MONITORADA"],
    ACAO: ["ACAO_XKEY", "ERRO", "ACAO_CLIENTE"],
    TODAS: Object.keys(SITUACOES),
    SEM_CONTRATO: Object.keys(SITUACOES), // todas as situações, só as empresas com alguma raiz sem contrato
};
/*
 * Documentos por mês de cada raiz (fase 3): campo da raiz com a lista por mês e as colunas mostradas.
 * PONTO DE AJUSTE: troque `campo`, `mes` e as `chave` das colunas pelos nomes que a API devolver
 * (ex.: r.documentos_mes = [{ mes: "2026-11", creditos: 10, debitos: 4, pagamentos: 1 }]).
 * Sem o campo na resposta, a tabela não aparece.
 */
// API: documentos: { mes_anterior, mes_atual: { periodo: "AAAA-MM", creditos, debitos, quantidade } } (só contagens)
const DOCUMENTOS_MES = {
    campo: "documentos",
    meses: ["mes_anterior", "mes_atual"],
    mes: "periodo",
    colunas: [
        { chave: "creditos", rotulo: "Créditos" },
        { chave: "debitos", rotulo: "Débitos" },
        { chave: "quantidade", rotulo: "Total" },
    ],
};
const CREDENCIAIS = {
    SEM: ["Sem credencial", "neutro"], ACEITA: ["Aceita", "ok"], RECUSADA: ["Recusada", "erro"],
    SEM_RESPOSTA: ["Sem resposta", "aviso"], NAO_TESTADA: ["Não testada", "neutro"],
};
// Situação da última validação da integração (credencial_cbs/validacao na API); outra situação aparece por extenso
const VALIDACOES = {
    CONCLUIDA: ["Concluída", "ok"], OK: ["Concluída", "ok"], FALHOU: ["Falhou", "erro"], ERRO: ["Falhou", "erro"],
    EM_ANDAMENTO: ["Em andamento", "neutro"], PENDENTE: ["Pendente", "neutro"], CANCELADA: ["Cancelada", "neutro"],
};
const textoEnum = (v) => { const t = String(v || "").replace(/_/g, " ").toLowerCase(); return t.charAt(0).toUpperCase() + t.slice(1); };
const APIS = { CREDITOS: "Créditos", DEBITOS: "Débitos", PAGAMENTOS: "Pagamentos", RECOLHIMENTOS: "Recolhimentos" };
// Onde o formato novo apareceu: as buscas, a situação do pedido e a recusa do token (api/services/fiscal/credito_ibscbs/recusa_token.js)
const APIS_FORMATO = { ...APIS, SITUACAO: "Situação das buscas", TOKEN: "Chave de acesso (token)" };
const CHAVE_FILTROS = "monitor_cbs_filtros";

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const semAcento = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const soDigitos = (t) => String(t || "").replace(/\D/g, "");
const cnpjFormatado = (c) => {
    const d = soDigitos(c);
    return d.length === 14 ? d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5") : String(c || "");
};
// Datas "AAAA-MM-DD" (sem fuso) ou com hora (ISO)
const data = (v) => {
    if (!v) return "";
    const s = String(v);
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s.split("-").reverse().join("/");
    const d = new Date(s);
    return Number.isNaN(d.getTime()) ? s : d.toLocaleDateString("pt-BR");
};
const dataHora = (v) => {
    if (!v) return "";
    const s = String(v);
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return data(s);
    const d = new Date(s);
    return Number.isNaN(d.getTime()) ? s : d.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
};
const simNao = (v) => (v === null || v === undefined || v === "" ? "—" : (v === true || v === "S" || v === 1 ? "Sim" : "Não"));
const contratada = (v) => (v === "S" || v === true ? true : (v === "N" || v === false ? false : null));
const semContrato = (e) => (e.raizes || []).some((r) => contratada(r.contratada) === false);
const mesAno = (v) => { const m = /^(\d{4})-(\d{2})/.exec(String(v || "")); return m ? `${m[2]}/${m[1]}` : String(v || ""); };
const selo = (texto, tipo) => `<span class="mcb-selo mcb-selo-${tipo}">${esc(texto)}</span>`;
const vazio = (v) => (v === null || v === undefined || v === "" ? "—" : esc(v));

let dados = null;
let carregando = false;
let continuar = null; // nova consulta enquanto a API ainda lê as empresas (em_andamento)
const filtros = { texto: "", mostrar: "", situacao: "" };
const abertas = new Set();

/* ---------- Comunicação com o front (Auth::monitorCbs*) ---------- */

async function pedir(url, metodo = "GET") {
    const resposta = await fetch(url, {
        method: metodo,
        headers: { Accept: "application/json", "X-Requested-With": "XMLHttpRequest" },
        credentials: "same-origin",
    });
    let corpo = {};
    try { corpo = await resposta.json(); } catch (e) { corpo = { message: "Resposta inesperada do servidor." }; }
    return { status: resposta.status, corpo };
}

function mostrarErro(mensagem, entrarDeNovo) {
    const caixa = $("mcbErro");
    if (!mensagem) { caixa.hidden = true; caixa.innerHTML = ""; return; }
    caixa.innerHTML = `<i class="fas fa-exclamation-circle" aria-hidden="true"></i><div>${esc(mensagem)}${entrarDeNovo
        ? ` <a href="${esc(URL_.restrito)}">Entrar de novo pelo Acesso restrito</a>` : ""}</div>`;
    caixa.hidden = false;
}

async function carregar(atualizar = false, seguindo = false) {
    if (carregando) return;
    if (continuar) { clearTimeout(continuar); continuar = null; }
    carregando = true;
    const botao = $("mcbAtualizar");
    botao.disabled = true;
    botao.setAttribute("aria-busy", "true");
    botao.querySelector("i").classList.add("fa-spin");
    if (!seguindo) {
        $("mcbGerado").textContent = atualizar
            ? "Lendo todas as empresas de novo… pode levar alguns minutos."
            : "Carregando a situação das empresas…";
    }
    mostrarErro("");
    try {
        if (!temChave) {
            const entrada = await pedir(URL_.entrar, "POST");
            if (entrada.status !== 200) {
                mostrarErro(entrada.corpo.message || "Não foi possível abrir o monitor.", entrada.status === 401);
                $("mcbGerado").textContent = "";
                return;
            }
            temChave = true;
        }
        const r = await pedir(URL_.carregar + (atualizar ? "?atualizar=1" : ""));
        if (typeof r.corpo.escolha_ativa === "boolean") escolhaAtiva = r.corpo.escolha_ativa;
        if (r.status !== 200) {
            if (r.status === 401) temChave = false;
            mostrarErro(r.corpo.message || "Não foi possível carregar o monitor.", r.status === 401);
            $("mcbGerado").textContent = dados ? textoGerado() : "";
            return;
        }
        dados = r.corpo;
        desenhar();
        if (dados.em_andamento) {
            // A API devolve as empresas já lidas e segue lendo as outras: consulta de novo, sem "atualizar", até terminar
            $("mcbExportar").disabled = true;
            continuar = setTimeout(() => carregar(false, true), 2000);
        } else {
            $("mcbExportar").disabled = false;
        }
    } catch (e) {
        mostrarErro("Não foi possível conectar ao servidor. Tente novamente em instantes.");
        $("mcbGerado").textContent = dados ? textoGerado() : "";
    } finally {
        carregando = false;
        botao.disabled = false;
        botao.removeAttribute("aria-busy");
        botao.querySelector("i").classList.remove("fa-spin");
    }
}

/* ---------- Desenho ---------- */

function textoGerado() {
    if (dados && dados.em_andamento) {
        const p = dados.progresso || {};
        return `Lendo as empresas… ${Number(p.lidas || 0)} de ${Number(p.total || 0)}. A lista se completa sozinha.`;
    }
    if (!dados || !dados.gerado_em) return "";
    return `Gerado em ${dataHora(dados.gerado_em)}${dados.em_cache ? " (do cache; “Atualizar” lê de novo)" : ""}`;
}

function desenhar() {
    $("mcbGerado").textContent = textoGerado();
    desenharInstabilidade();
    desenharResumo();
    desenharLista();
    desenharFormatos();
}

function desenharInstabilidade() {
    const faixa = $("mcbInstabilidade");
    const lista = (dados && dados.instabilidade) || [];
    if (!lista.length) { faixa.hidden = true; faixa.innerHTML = ""; return; }
    faixa.className = "mcb-aviso mcb-aviso-instavel";
    faixa.innerHTML = `<i class="fas fa-bolt" aria-hidden="true"></i><div>${lista.map((i) => {
        const n = Array.isArray(i.empresas) ? i.empresas.length : Number(i.empresas || 0);
        const rotulo = i.rotulo || APIS[i.api] || i.api;
        return `<p><strong>Instabilidade da Receita na API de ${esc(rotulo)}</strong>: a busca falhou hoje em ${n} de ${Number(i.total || 0)} empresas monitoradas.</p>`;
    }).join("")}</div>`;
    faixa.hidden = false;
}

function desenharResumo() {
    const resumo = (dados && dados.resumo) || {};
    document.querySelectorAll("#mcbResumo .mcb-quadro").forEach((q) => {
        const chave = q.dataset.situacao.toLowerCase();
        q.querySelector("[data-total]").textContent = String(resumo[chave] ?? 0);
        q.setAttribute("aria-pressed", filtros.situacao === q.dataset.situacao ? "true" : "false");
    });
}

function situacoesVisiveis() {
    return filtros.situacao ? [filtros.situacao] : MOSTRAR[filtros.mostrar] || MOSTRAR[""];
}

function filtradas() {
    const lista = (dados && dados.empresas) || [];
    const visiveis = situacoesVisiveis();
    const t = semAcento(filtros.texto.trim());
    const digitos = soDigitos(filtros.texto);
    return lista.filter((e) => {
        if (!visiveis.includes(e.situacao)) return false;
        if (!filtros.situacao && filtros.mostrar === "SEM_CONTRATO" && !semContrato(e)) return false;
        if (!t) return true;
        return semAcento(e.nome).includes(t) || semAcento(e.prefixo).includes(t) || (digitos !== "" && soDigitos(e.cnpj).includes(digitos));
    });
}

function desenharLista() {
    const lista = filtradas();
    const total = ((dados && dados.empresas) || []).length;
    const partes = [`<strong>${lista.length}</strong> de ${total} empresa${total === 1 ? "" : "s"}`];
    if (filtros.situacao) partes.push(`situação: ${esc(SITUACOES[filtros.situacao].rotulo)}`);
    else if (filtros.mostrar === "") partes.push("sem as que não usam");
    else if (filtros.mostrar === "ACAO") partes.push("só as que pedem ação");
    else if (filtros.mostrar === "SEM_CONTRATO") partes.push("só as sem contrato");
    if (filtros.texto.trim()) partes.push(`busca: “${esc(filtros.texto.trim())}”`);
    $("mcbContagem").innerHTML = partes.join(" · ");

    $("mcbLista").innerHTML = lista.map(cartaoEmpresa).join("");
    $("mcbVazia").hidden = lista.length > 0 || !dados;
}

function cartaoEmpresa(e) {
    const sit = SITUACOES[e.situacao] || { rotulo: e.situacao, classe: "nao_usa" };
    const aberta = abertas.has(e.cnpj);
    const id = `mcbDet_${soDigitos(e.cnpj) || Math.random().toString(36).slice(2)}`;
    const motivos = (e.motivos || []).length
        ? `<ul class="mcb-motivos">${e.motivos.map((m) => `<li>${esc(m)}</li>`).join("")}</ul>` : "";
    const s = e.semaforo;
    const semaforo = s ? `<span class="mcb-semaforo" title="Semáforo do Painel da CBS (só contagens)">
            <span class="mcb-luz mcb-luz-critico" title="Críticos"><i class="fas fa-circle" aria-hidden="true"></i> ${Number(s.criticos || 0)} <span class="sr-only">críticos</span></span>
            <span class="mcb-luz mcb-luz-atencao" title="Em atenção"><i class="fas fa-circle" aria-hidden="true"></i> ${Number(s.atencao || 0)} <span class="sr-only">em atenção</span></span>
            <span class="mcb-luz mcb-luz-em-dia" title="Em dia"><i class="fas fa-circle" aria-hidden="true"></i> ${Number(s.em_dia || 0)} <span class="sr-only">em dia</span></span>
        </span>` : "";
    return `<li class="mcb-empresa mcb-borda-${sit.classe}" data-cnpj="${esc(e.cnpj)}">
        <div class="mcb-empresa-topo">
            <div class="mcb-empresa-nome">
                <strong>${esc(e.nome || "(sem nome)")}</strong>
                <span class="grid-subtitulo grid-numero">CNPJ ${esc(cnpjFormatado(e.cnpj))}${e.prefixo ? ` · ${esc(e.prefixo)}` : ""}${e.servidor_proprio ? " · servidor próprio" : ""}</span>
            </div>
            <span class="mcb-selos-topo">${semContrato(e) ? selo("Sem contrato", "aviso") : ""}<span class="mcb-selo mcb-selo-sit-${sit.classe}">${esc(e.situacao_rotulo || sit.rotulo)}</span></span>
        </div>
        ${motivos}
        <div class="mcb-empresa-acoes">
            ${semaforo}
            <button type="button" class="btn btn-sm btn-outline-secondary mcb-detalhes" aria-expanded="${aberta}" aria-controls="${id}">
                <i class="fas fa-chevron-${aberta ? "up" : "down"} mr-1" aria-hidden="true"></i> Detalhes
            </button>
            <button type="button" class="btn btn-sm btn-outline-primary mcb-entrar" data-cnpj="${esc(e.cnpj)}" data-nome="${esc(e.nome || "")}">
                <i class="fas fa-sign-in-alt mr-1" aria-hidden="true"></i> Entrar na empresa
            </button>
        </div>
        <div class="mcb-detalhe" id="${id}" ${aberta ? "" : "hidden"}>${aberta ? detalhe(e) : ""}</div>
    </li>`;
}

function falha(v) {
    if (!v) return "—";
    if (typeof v === "object") {
        const quando = dataHora(v.em || v.data || v.quando);
        const texto = v.mensagem || v.erro || v.motivo || "";
        return `${esc(quando)}${texto ? `<span class="mcb-falha-texto">${esc(texto)}</span>` : ""}`;
    }
    return esc(dataHora(v));
}

function cota(v) {
    if (v === null || v === undefined || v === "") return "—";
    if (typeof v === "object") return `${Number(v.usadas || 0)}${v.limite ? ` de ${Number(v.limite)}` : ""}`;
    return esc(v);
}

function detalhe(e) {
    if (e.situacao === "NAO_MONITORADA") {
        return `<p class="mcb-nota">Empresa com servidor próprio: a API do cliente ainda não é consultada pelo monitor.</p>`;
    }
    const faltando = (e.script && e.script.faltando) || [];
    const script = e.script === null || e.script === undefined
        ? "—"
        : (faltando.length ? `${selo("Faltando", "erro")} <span class="mcb-pequeno">${esc(faltando.join(", "))}</span>` : selo("Aplicado", "ok"));
    const formatos = Array.isArray(e.formatos_novos) ? e.formatos_novos.length : Number(e.formatos_novos || 0);
    const geral = `<dl class="mcb-dados">
            <div><dt>Script da CBS</dt><dd>${script}</dd></div>
            <div><dt>Busca liberada no servidor</dt><dd>${e.liberado === null || e.liberado === undefined ? "—" : (e.liberado ? selo("Sim", "ok") : selo("Não", "aviso"))}</dd></div>
            <div><dt>Formatos novos da Receita</dt><dd>${formatos ? selo(String(formatos), "aviso") : "Nenhum"}</dd></div>
        </dl>`;
    const raizes = (e.raizes || []).map(raiz).join("");
    return geral + (raizes || `<p class="mcb-nota">Nenhuma raiz de CNPJ lida.</p>`);
}

function raiz(r) {
    const [credTexto, credTipo] = CREDENCIAIS[r.credencial] || [r.credencial || "—", "neutro"];
    const ambiente = !r.ambiente ? "—" : (r.ambiente === "PRODUCAO" ? "Produção" : (r.ambiente === "PRODUCAO_RESTRITA" || r.ambiente === "HOMOLOGACAO" ? "Produção restrita" : r.ambiente));
    const v = r.validacao || {};
    const apis = (r.apis || []).map((a) => `<tr>
            <td data-rotulo="API"><strong>${esc(APIS[a.api] || a.api)}</strong></td>
            <td data-rotulo="Última busca">${a.ultima_concluida ? esc(dataHora(a.ultima_concluida)) : "Nunca"}</td>
            <td data-rotulo="Dias sem busca" class="grid-numero">${a.dias_sem_busca === null || a.dias_sem_busca === undefined ? "—" : Number(a.dias_sem_busca)}</td>
            <td data-rotulo="Última falha">${falha(a.ultima_falha)}</td>
            <td data-rotulo="Cota hoje" class="grid-numero">${cota(a.usadas_hoje)}</td>
        </tr>`).join("");
    return `<div class="mcb-raiz">
        <h3>Raiz ${esc(r.base || "—")}</h3>
        <dl class="mcb-dados">
            <div><dt>Contratada</dt><dd>${contratada(r.contratada) === null ? "—" : (contratada(r.contratada) ? selo("Sim", "ok") : selo("Não", "aviso"))}</dd></div>
            <div><dt>Credencial</dt><dd>${selo(credTexto, credTipo)}</dd></div>
            <div><dt>Testada em</dt><dd>${vazio(dataHora(r.testada_em))}</dd></div>
            <div><dt>Validade</dt><dd>${vazio(data(r.validade))}</dd></div>
            <div><dt>Ambiente</dt><dd>${esc(ambiente)}</dd></div>
            <div><dt>Produção confirmada em</dt><dd>${vazio(dataHora(r.producao_confirmada_em))}</dd></div>
            <div><dt>Busca diária</dt><dd>${r.agendado === null || r.agendado === undefined ? "—" : (r.agendado ? selo("Ligada", "ok") : selo("Desligada", "aviso"))}</dd></div>
            <div><dt>Última validação</dt><dd>${v.situacao || v.concluida_em ? `${v.situacao ? selo(...(VALIDACOES[v.situacao] || [textoEnum(v.situacao), "neutro"])) : ""}${v.concluida_em ? ` <span class="mcb-pequeno">${esc(dataHora(v.concluida_em))}</span>` : ""}` : "—"}</dd></div>
        </dl>
        ${apis ? `<table class="table grid-padrao mcb-tabela mcb-apis">
            <thead><tr><th>API</th><th>Última busca</th><th>Dias sem busca</th><th>Última falha</th><th>Cota hoje</th></tr></thead>
            <tbody>${apis}</tbody>
        </table>` : ""}
        ${documentosMes(r)}
    </div>`;
}

function documentosMes(r) {
    const docs = r[DOCUMENTOS_MES.campo];
    const meses = docs ? DOCUMENTOS_MES.meses.map((k) => docs[k]).filter((m) => m && m[DOCUMENTOS_MES.mes]) : [];
    if (!meses.length) return "";
    const cols = DOCUMENTOS_MES.colunas;
    return `<table class="table grid-padrao mcb-tabela mcb-documentos">
            <caption class="mcb-pequeno">Documentos por mês</caption>
            <thead><tr><th>Mês</th>${cols.map((c) => `<th class="text-right">${esc(c.rotulo)}</th>`).join("")}</tr></thead>
            <tbody>${meses.map((m) => `<tr>
                <td data-rotulo="Mês"><strong>${esc(mesAno(m[DOCUMENTOS_MES.mes]))}</strong></td>
                ${cols.map((c) => `<td data-rotulo="${esc(c.rotulo)}" class="text-right grid-numero">${m[c.chave] === null || m[c.chave] === undefined ? "—" : Number(m[c.chave]).toLocaleString("pt-BR")}</td>`).join("")}
            </tr>`).join("")}</tbody>
        </table>`;
}

function desenharFormatos() {
    const lista = (dados && dados.formatos_novos) || [];
    $("mcbFormatos").hidden = !lista.length;
    $("mcbFormatosCorpo").innerHTML = lista.map((f) => `<tr>
        <td data-rotulo="API"><strong>${esc(APIS_FORMATO[f.api] || f.api)}</strong></td>
        <td data-rotulo="Caminho" class="mcb-caminho">${esc(f.caminho)}</td>
        <td data-rotulo="Empresas" class="text-right grid-numero">${Number(f.empresas || 0)}</td>
        <td data-rotulo="Primeira vez">${vazio(dataHora(f.primeira_vez))}</td>
        <td data-rotulo="Última vez">${vazio(dataHora(f.ultima_vez))}</td>
    </tr>`).join("");
}

/* ---------- Filtros ---------- */

function gravarFiltros() {
    try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(filtros)); } catch (e) { /* sem sessionStorage */ }
}

function restaurarFiltros() {
    try {
        const salvo = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
        if (salvo && typeof salvo === "object") {
            filtros.texto = String(salvo.texto || "");
            filtros.mostrar = MOSTRAR[salvo.mostrar] ? salvo.mostrar : "";
            filtros.situacao = SITUACOES[salvo.situacao] ? salvo.situacao : "";
        }
    } catch (e) { /* filtros padrão */ }
    $("mcbBusca").value = filtros.texto;
    $("mcbMostrar").value = filtros.mostrar;
}

function aplicar() {
    gravarFiltros();
    if (!dados) return;
    desenharResumo();
    desenharLista();
}

let espera = null;
$("mcbBusca").addEventListener("input", () => {
    clearTimeout(espera);
    espera = setTimeout(() => { filtros.texto = $("mcbBusca").value; aplicar(); }, 250);
});
$("mcbMostrar").addEventListener("change", () => {
    filtros.mostrar = $("mcbMostrar").value;
    filtros.situacao = "";
    aplicar();
});
$("mcbLimpar").addEventListener("click", () => {
    filtros.texto = ""; filtros.mostrar = ""; filtros.situacao = "";
    $("mcbBusca").value = "";
    $("mcbMostrar").value = "";
    aplicar();
});
$("mcbResumo").addEventListener("click", (ev) => {
    const quadro = ev.target.closest(".mcb-quadro");
    if (!quadro) return;
    filtros.situacao = filtros.situacao === quadro.dataset.situacao ? "" : quadro.dataset.situacao;
    aplicar();
});

/* ---------- Empresa: detalhes e entrar ---------- */

$("mcbLista").addEventListener("click", (ev) => {
    const botaoDetalhe = ev.target.closest(".mcb-detalhes");
    if (botaoDetalhe) {
        const item = botaoDetalhe.closest(".mcb-empresa");
        const cnpj = item.dataset.cnpj;
        const painel = item.querySelector(".mcb-detalhe");
        const abrir = painel.hidden;
        if (abrir) {
            const empresa = ((dados && dados.empresas) || []).find((e) => e.cnpj === cnpj);
            painel.innerHTML = empresa ? detalhe(empresa) : "";
            abertas.add(cnpj);
        } else {
            abertas.delete(cnpj);
        }
        painel.hidden = !abrir;
        botaoDetalhe.setAttribute("aria-expanded", String(abrir));
        botaoDetalhe.querySelector("i").className = `fas fa-chevron-${abrir ? "up" : "down"} mr-1`;
        return;
    }
    const botaoEntrar = ev.target.closest(".mcb-entrar");
    if (botaoEntrar) entrarNaEmpresa(botaoEntrar.dataset.cnpj, botaoEntrar.dataset.nome);
});

function entrarNaEmpresa(cnpj, nome) {
    if (!escolhaAtiva) {
        mostrarErro("O tempo da escolha da empresa do Acesso restrito acabou. Para entrar numa empresa, entre de novo com o seu e-mail e senha.", true);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
    }
    if (empresasEscolha.length && !empresasEscolha.includes(cnpj)) {
        mostrarErro(`A empresa ${nome || cnpjFormatado(cnpj)} não está na lista do Acesso restrito.`);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
    }
    $("mcbEntrarCnpj").value = cnpj;
    $("mcbFormEntrar").submit();
}

/* ---------- Exportar ---------- */

document.querySelectorAll(".mcb-exportar").forEach((link) => link.addEventListener("click", async (ev) => {
    ev.preventDefault();
    const formato = link.dataset.formato;
    const params = new URLSearchParams();
    if (filtros.texto.trim()) params.set("texto", filtros.texto.trim());
    if (filtros.situacao || (filtros.mostrar !== "TODAS" && filtros.mostrar !== "SEM_CONTRATO")) params.set("situacao", situacoesVisiveis().join(","));
    if (!filtros.situacao && filtros.mostrar === "SEM_CONTRATO") params.set("contratada", "N");
    const botao = $("mcbExportar");
    botao.disabled = true;
    try {
        const resposta = await fetch(`${URL_.exportar}/${formato}${params.toString() ? `?${params}` : ""}`, { credentials: "same-origin" });
        if (!resposta.ok) {
            let corpo = {};
            try { corpo = await resposta.json(); } catch (e) { corpo = {}; }
            mostrarErro(corpo.message || "Não foi possível exportar a lista.", resposta.status === 401);
            return;
        }
        const nome = (/filename="?([^";]+)"?/i.exec(resposta.headers.get("Content-Disposition") || "") || [])[1] || `monitor_cbs.${formato}`;
        const arquivo = await resposta.blob();
        const url = window.URL.createObjectURL(arquivo);
        const a = document.createElement("a");
        a.href = url;
        a.download = nome;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => window.URL.revokeObjectURL(url), 1000);
    } catch (e) {
        mostrarErro("Não foi possível exportar a lista. Tente novamente em instantes.");
    } finally {
        botao.disabled = false;
    }
}));

$("mcbAtualizar").addEventListener("click", () => carregar(true));

restaurarFiltros();
carregar(false);
