import { base, escapar, brl, inteiro, dataBr, iso, carregarEmpresas, lerSalvos, guardarSalvos, consultar, avisar as avisarPermissao } from "../../helpers/tela_inicial.js";
import { abrirPacoteXml } from "../../helpers/pacote_xml.js";

/*
 * Contábil e Escrita > Tela inicial (área do contador): situação do mês, prazos e documentos emitidos de uma empresa
 * (GET /contabil_area_contador) e o semáforo da CBS (GET /painel_cbs, que é de hoje, não do mês). Os links gravam no
 * sessionStorage o filtro da tela de destino (mesma chave e formato que ela usa) e a abrem já no mês e na empresa.
 */

const CHAVE = "contabil_tela_inicial_filtros";
const SELOS = {
    OK: ["ti-selo-ok", "fa-check"], PENDENTE: ["ti-selo-aviso", "fa-clock"], ATENCAO: ["ti-selo-alerta", "fa-exclamation-triangle"],
    ANDAMENTO: ["ti-selo-neutro", "fa-spinner"], NEUTRO: ["ti-selo-neutro", "fa-minus"],
};
const CBS = { CRITICO: "ATENCAO", ATENCAO: "PENDENTE", EM_DIA: "OK" };

let pedido = 0;
const mesBr = (m) => `${m.slice(5, 7)}/${m.slice(0, 4)}`;
const aviso = (chave) => $(".tela-inicial").attr(`data-aviso-${chave}`) || "";
const mesEscolhido = () => $("#ti_mes").val();
const filial = () => $("#ti_filial").val();

/** Telas de destino: rota, aviso de permissão, chave do filtro (e do avançado, limpo ao abrir) e o filtro do mês. */
const DESTINOS = {
    xml: {
        rota: "general/batch_export", aviso: "xml", chave: "exportacao_lote_filtros",
        filtro: () => {
            const [ano, mes] = mesEscolhido().split("-").map(Number);
            return { documento: "notas", empresa: filial(), movimento: "todos", origem: "propria", emissao_de: `${mesEscolhido()}-01`, emissao_ate: iso(new Date(ano, mes, 0)), autorizadas: "S", canceladas: "S", nao_exportadas: "N" };
        },
    },
    sped_fiscal: { rota: "accounting/sped_fiscal", aviso: "sped", chave: "contabil_sped_fiscal_filtros", avancado: "contabil_sped_fiscal_filtro_avancado", filtro: () => ({ texto: "", filial: filial(), periodo_inicio: mesEscolhido(), periodo_fim: mesEscolhido() }) },
    sped_contribuicoes: { rota: "accounting/sped_contributions", aviso: "sped", chave: "contabil_sped_contribuicoes_filtros", avancado: "contabil_sped_contribuicoes_filtro_avancado", filtro: () => ({ texto: "", filial: filial(), periodo_inicio: mesEscolhido(), periodo_fim: mesEscolhido() }) },
    competencia: { rota: "accounting/competences", aviso: "competencia", chave: "competencias_contabeis_filtros", avancado: "competencias_contabeis_filtro_avancado", filtro: () => ({ texto: mesBr(mesEscolhido()), filial: filial() }) },
    cbs: { rota: "accounting/cbs_panel", aviso: "cbs", chave: "painel_cbs_filtros", filtro: () => ({ empresa: filial(), semaforo: "" }) },
};

function link(destino, texto, rotulo = "") {
    const d = DESTINOS[destino];
    const bloqueio = aviso(d.aviso);
    const attrs = bloqueio ? `href="#" data-sem-permissao="${escapar(bloqueio)}"` : `href="${base()}/${d.rota}" data-destino="${destino}"`;
    return `<a ${attrs} class="ti-link-acao"${rotulo ? ` aria-label="${escapar(rotulo)}"` : ""}>${bloqueio ? '<i class="fas fa-lock mr-1" aria-hidden="true"></i>' : ""}${escapar(texto)}</a>`;
}

const selo = (situacao, nome) => {
    const [classe, icone] = SELOS[situacao] || SELOS.NEUTRO;
    return `<span class="ti-selo ${classe}"><i class="fas ${icone}" aria-hidden="true"></i>${escapar(nome)}</span>`;
};

function linhaSituacao(titulo, bloco, destino) {
    const b = bloco.bloqueado ? { situacao: "NEUTRO", situacao_nome: "Sem permissão", texto: "Você não tem permissão para ver este item" } : bloco;
    const abrir = link(destino, "Abrir", `Abrir: ${titulo}`);
    return `<tr><td>${escapar(titulo)}<span class="ti-sub">${escapar(b.texto)}</span><span class="ti-so-celular mt-1">${abrir}</span></td><td>${selo(b.situacao, b.situacao_nome)}</td>
        <td class="text-right ti-ocultar-celular">${abrir}</td></tr>`;
}

function desenharSituacao(d, cbs) {
    const linhas = [
        ["Documentos emitidos", d.blocos.documentos, "xml"],
        ["SPED Fiscal", d.blocos.sped_fiscal, "sped_fiscal"],
        ["SPED PIS/COFINS", d.blocos.sped_contribuicoes, "sped_contribuicoes"],
        ["Competência contábil", d.blocos.competencia, "competencia"],
        ["CBS (situação de hoje)", cbs, "cbs"],
    ];
    $("#ti_situacao").html(`<table class="table table-sm ti-tabela"><thead><tr><th>Item</th><th>Situação</th><th class="ti-ocultar-celular"></th></tr></thead><tbody>${linhas.map((l) => linhaSituacao(...l)).join("")}</tbody></table>`);
}

function seloPrazo(p) {
    if (p.feito) return selo("OK", "Transmitido");
    if (p.data === null) return "";
    // O SAX não sabe se a guia foi paga ou se o arquivo saiu por outro programa: passou o prazo é aviso, não erro
    if (p.faltam < 0) return selo("NEUTRO", "Encerrado");
    if (p.faltam === 0) return selo("ATENCAO", "É hoje");
    return selo(p.faltam <= 5 ? "PENDENTE" : "NEUTRO", p.faltam === 1 ? "Amanhã" : `Em ${inteiro(p.faltam)} dias`);
}

function desenharPrazos(d) {
    $("#ti_prazos").html(`<table class="table table-sm ti-tabela"><thead><tr><th>Obrigação</th><th>Data</th></tr></thead><tbody>${d.prazos.map((p) => `<tr>
        <td>${escapar(p.titulo)}<span class="ti-sub">${escapar(p.detalhe)}</span></td>
        <td>${p.data ? dataBr(p.data) : p.sem_parametro ? "Não informada" : "Confira no estado"}<span class="ti-sub">${seloPrazo(p)}</span></td></tr>`).join("")}</tbody></table>`);
}

function desenharDocumentos(b) {
    if (b.bloqueado) {
        $("#ti_documentos").html(`<p class="ti-vazio"><i class="fas fa-lock mr-1" aria-hidden="true"></i> Você não tem permissão para ver os documentos. ${link("xml", "Ver como liberar")}</p>`);
        return;
    }
    const entradas = `<p class="ti-rodape px-3 pb-3 pt-2">Notas de terceiros com entrada no mês: <b>${inteiro(b.entradas.quantidade)}</b>, no total de <b>${brl(b.entradas.valor)}</b>.</p>`;
    if (!b.modelos.length) {
        $("#ti_documentos").html(`<p class="ti-vazio">Nenhum documento emitido no mês.</p>${entradas}`);
        return;
    }
    const cel = (rotulo, v) => `<td class="ti-num" data-rotulo="${rotulo}">${v}</td>`;
    const linha = (nome, m, tag = "td") => `<tr><${tag}>${escapar(nome)}</${tag}>${cel("Autorizados", inteiro(m.autorizadas))}${cel("Valor", brl(m.valor))}${cel("Cancelados", inteiro(m.canceladas))}${cel("Denegados", inteiro(m.denegadas))}${cel("Sem autorização", inteiro(m.pendentes))}</tr>`;
    $("#ti_documentos").html(`<div class="pp-tabela px-3 pt-2"><table class="table table-sm ti-tabela">
        <thead><tr><th>Modelo</th><th class="ti-num">Autorizados</th><th class="ti-num">Valor</th><th class="ti-num">Cancelados</th><th class="ti-num">Denegados</th><th class="ti-num">Sem autorização</th></tr></thead>
        <tbody>${b.modelos.map((m) => linha(m.nome, m)).join("")}${b.modelos.length > 1 ? linha("Total", b.totais) : ""}</tbody></table></div>
        <p class="px-3 pt-3 mb-0">${link("xml", "Baixar os XML do mês")}</p>${entradas}`);
}

/** Semáforo da CBS da empresa. Só consulta com a permissão; falha ou banco sem o recurso não atrapalha o resto. */
async function situacaoCbs(empresa) {
    if (aviso("cbs")) return { bloqueado: true };
    const r = await consultar("/painel_cbs");
    const e = r.ok && r.dados.data.empresas.find((x) => String(x.filial) === String(empresa));
    if (!e) return { situacao: "NEUTRO", situacao_nome: "Indisponível", texto: "O painel da CBS não tem dados desta empresa" };
    const q = e.motivos.length;
    return { situacao: CBS[e.semaforo], situacao_nome: e.semaforo_rotulo, texto: q ? e.motivos[0].texto + (q > 1 ? ` (e mais ${q - 1})` : "") : "Nenhuma pendência" };
}

/** Janela do pacote de XML; sem a permissão da exportação em lote, mostra o caminho para liberar. */
function abrirPacote() {
    if (aviso("xml")) { avisarPermissao(aviso("xml")); return; }
    abrirPacoteXml({ empresas: $("#ti_filial option").map((i, o) => ({ codigo: Number(o.value), texto: o.text })).get(), filial: filial(), mes: mesEscolhido() });
}

function avisar(texto) {
    $("#ti_aviso").toggleClass("d-none", !texto).text(texto);
    $("#ti_painel").toggleClass("d-none", !!texto);
}

async function carregar() {
    if (!filial()) { avisar("Nenhuma empresa está liberada para você. Peça a um supervisor a liberação em Colaboradores > Liberação de filial."); return; }
    if (!/^\d{4}-\d{2}$/.test(mesEscolhido())) return;
    guardarSalvos(CHAVE, { mes: mesEscolhido(), filial: filial() });
    const meu = ++pedido;
    $("#ti_resumo").text("Carregando…");
    const empresa = filial();
    const cbs = situacaoCbs(empresa);
    const r = await consultar(`/contabil_area_contador?${new URLSearchParams({ filial: empresa, mes: mesEscolhido() })}`);
    if (meu !== pedido) return; // o filtro mudou enquanto carregava
    if (!r.ok) {
        $("#ti_resumo").text("");
        avisar(r.mensagem || "Não foi possível carregar a situação do mês. Tente de novo.");
        return;
    }
    const d = r.dados.data;
    avisar("");
    desenharSituacao(d, { situacao: "ANDAMENTO", situacao_nome: "Carregando", texto: "Consultando o painel da CBS" });
    desenharPrazos(d);
    desenharDocumentos(d.blocos.documentos);
    $("#ti_situacao_mes, #ti_prazos_mes").text(`· ${mesBr(d.mes)}`);
    $("#ti_resumo").text([d.empresa.nome, d.empresa.cnpj, d.empresa.uf, d.empresa.simples ? "Simples Nacional" : "", d.mes_atual ? "mês em andamento" : ""].filter(Boolean).join(" · "));
    const c = await cbs;
    if (meu === pedido) desenharSituacao(d, c);
}

$(async function () {
    const salvos = lerSalvos(CHAVE);
    const h = new Date();
    $("#ti_mes").val(salvos.mes || iso(new Date(h.getFullYear(), h.getMonth() - 1, 1)).slice(0, 7));
    await carregarEmpresas("#ti_filial", salvos.filial);
    // Primeiro acesso: a empresa de menor código (a lista vem por nome)
    if (!salvos.filial) $("#ti_filial").val(Math.min(...$("#ti_filial option").map((i, o) => Number(o.value)).get()));

    // Aberta pelo aviso do sino: accounting/home?pacote=AAAA-MM&filial=N
    const url = new URLSearchParams(window.location.search);
    const pacote = /^\d{4}-(0[1-9]|1[0-2])$/.test(url.get("pacote") || "") ? url.get("pacote") : "";
    if (pacote) {
        $("#ti_mes").val(pacote);
        if ($("#ti_filial option").get().some((o) => o.value === url.get("filial"))) $("#ti_filial").val(url.get("filial"));
        window.history.replaceState(null, "", window.location.pathname);
        abrirPacote();
    }

    $("#btnPacoteXml").on("click", abrirPacote);
    $("#ti_mes, #ti_filial").on("change", carregar);
    $("#ti_atualizar").on("click", carregar);
    $(document).on("click", "a[data-destino]", function () {
        const d = DESTINOS[$(this).data("destino")];
        try {
            sessionStorage.setItem(d.chave, JSON.stringify(d.filtro()));
            if (d.avancado) sessionStorage.removeItem(d.avancado);
        } catch (e) { /* armazenamento indisponível: abre sem o filtro */ }
    });
    carregar();
});
