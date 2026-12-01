import { escapar, base, moeda, itensMenu as montarItens, janela, listaPaginada, tabela, consultar, falhou } from "../../../helpers/acoes_registro.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { buscarFornecedor, textoFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { documento } from "../../../helpers/buscas/cliente.js";

/*
 * Menu "Mais ações" da Consulta imposto de renda (linha da grid, rodapé da prévia e visualização), com as ações da
 * consulta do desktop (u_consultaOrdensIrpf.pas):
 *   - Movimento (458.04): Gerar movimento (todos os proprietários ou um proprietário) e Proprietários × Locatários (o
 *     quadro do desktop, de onde se gera o movimento de um par ou de todos os pares de um proprietário);
 *   - Informe de rendimentos (462.01): abre a tela do informe com a empresa e o ano da ordem;
 *   - Ordem: alterar (458.02), Corrigir ligações (só supervisor, com a 458.04) e excluir (458.03).
 * Sem a permissão o item aparece e o clique mostra o aviso (data-aviso-<ação> da .tela). A geração e a correção vão para
 * segundo plano na API: o sino avisa quando terminarem.
 */

const registros = new Map();
let aoMudar = null;
let supervisor = false;
const MESES = ["", "Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

export function configurarAcoes({ depoisDeMudar, ehSupervisor } = {}) {
    aoMudar = depoisDeMudar || null;
    supervisor = !!ehSupervisor;
}

export function lembrar(r) {
    if (!r || r.id === undefined) return;
    registros.set(String(r.id), { ...(registros.get(String(r.id)) || {}), ...r });
}

export const registro = (id) => registros.get(String(id)) || null;

export function itensMenu(r) {
    lembrar(r);
    return montarItens([
        ["Movimento do ano", [
            ["gerar", "fa-cogs", "Gerar movimento", { permissao: "gerar" }],
            ["pares", "fa-people-arrows", "Proprietários × Locatários"],
            ["informe", "fa-file-invoice", "Informe de rendimentos", { permissao: "informe" }],
        ]],
        ["Ordem", [
            ["alterar", "fa-pen", "Alterar", { permissao: "alterar" }],
            ["corrigir", "fa-link", "Corrigir ligações (supervisor)", { permissao: "gerar" }],
            ["excluir", "fa-trash-alt", "Excluir", { permissao: "excluir" }],
        ]],
    ], { atributo: "acao-irpf", codigo: r.id });
}

const nomeOrdem = (r) => `Ordem ${escapar(r.id)} · ${escapar(r.empresa_nome)} · ano-calendário ${escapar(r.ano)}`;

/** Avisa que a ação foi para segundo plano e atualiza o sino. */
function emSegundoPlano(resultado) {
    if (window.atualizarNotificacoes) window.atualizarNotificacoes();
    Swal.fire({
        icon: "info", title: "Em segundo plano",
        html: `${escapar(resultado.dados.message)}<br><br>Você pode continuar usando o sistema: o sino <i class="fas fa-bell"></i> no alto da tela avisa quando terminar.`,
        confirmButtonText: "Entendi", confirmButtonColor: "#375265",
    });
    if (aoMudar) aoMudar();
}

/** POST /imposto_renda/:id/gerar com o escopo, depois da confirmação com o texto do desktop. */
export async function gerarMovimento(r, escopo = {}, descricao = "") {
    const aviso = avisoPermissao("gerar");
    if (aviso) return Swal.fire({ icon: "warning", title: "Acesso Negado", html: aviso });
    const confirmar = await Swal.fire({
        icon: "question",
        title: "Gerar movimento Dimob",
        html: `Gerar movimento Dimob referente ao ano-calendário <b>${escapar(r.ano)}</b> da empresa <b>${escapar(r.filial)} - ${escapar(r.empresa_nome)}</b>${descricao ? `, ${descricao}` : ""}?
            <div class="small text-muted mt-2">O movimento ${escopo.proprietario ? "desse escopo" : "do ano"} é apagado e gerado de novo pelos recebimentos e pagamentos. Se der erro, nada muda.</div>`,
        showCancelButton: true, confirmButtonText: "Gerar", cancelButtonText: "Cancelar", confirmButtonColor: "#375265",
    });
    if (!confirmar.isConfirmed) return false;
    const resultado = await api_requisicao("POST", `/imposto_renda/${encodeURIComponent(r.id)}/gerar`, escopo);
    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível gerar o movimento");
        return false;
    }
    emSegundoPlano(resultado);
    return true;
}

/** Janela "Gerar movimento": todos os proprietários ou um proprietário. */
export function abrirGerar(r) {
    const aviso = avisoPermissao("gerar");
    if (aviso) return Swal.fire({ icon: "warning", title: "Acesso Negado", html: aviso });
    const $m = janela("Gerar movimento", nomeOrdem(r), "modal-md");
    let proprietario = null;
    $m.find(".modal-body").html(`
        <div class="form-group">
            <div class="custom-control custom-radio mb-2">
                <input type="radio" class="custom-control-input" id="ger_todos" name="ger_escopo" value="todos" checked>
                <label class="custom-control-label" for="ger_todos">Todos os proprietários</label>
            </div>
            <div class="custom-control custom-radio">
                <input type="radio" class="custom-control-input" id="ger_um" name="ger_escopo" value="um">
                <label class="custom-control-label" for="ger_um">Um proprietário</label>
            </div>
        </div>
        <div class="form-group d-none" id="ger_bloco_prop">
            <label for="ger_prop_texto" class="obrigatorio">Proprietário</label>
            <div class="input-group">
                <input type="text" id="ger_prop_texto" class="form-control" readonly placeholder="Escolha o proprietário">
                <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="ger_prop_buscar" title="Escolher o proprietário"><i class="fas fa-search"></i></button></div>
            </div>
        </div>
        <div class="ajuda">O movimento é gerado em segundo plano; o sino avisa quando terminar. Para gerar um par proprietário × locatário, use "Proprietários × Locatários".</div>`);
    $m.find(".modal-footer").prepend('<button type="button" class="btn btn-primary" id="ger_ok"><i class="fas fa-cogs mr-1"></i>Gerar</button>');
    $m.on("change", "input[name=ger_escopo]", () => $m.find("#ger_bloco_prop").toggleClass("d-none", $m.find("input[name=ger_escopo]:checked").val() !== "um"));
    $m.on("click", "#ger_prop_buscar, #ger_prop_texto", () => buscarFornecedor({
        titulo: "Selecionar proprietário",
        params: {},
        temValor: () => !!proprietario,
        aoSelecionar: (f) => { proprietario = f; $m.find("#ger_prop_texto").val(textoFornecedor(f)); },
        aoLimpar: () => { proprietario = null; $m.find("#ger_prop_texto").val(""); },
    }));
    $m.on("click", "#ger_ok", async () => {
        const um = $m.find("input[name=ger_escopo]:checked").val() === "um";
        if (um && !proprietario) {
            Swal.fire({ icon: "warning", title: "Confira os campos", html: "Escolha o <b>proprietário</b>." });
            return;
        }
        $m.modal("hide");
        await gerarMovimento(r, um ? { proprietario: proprietario.codigo } : {}, um ? `do proprietário <b>${escapar(textoFornecedor(proprietario))}</b>` : "");
    });
    return $m;
}

/** Meses do movimento de um par (mvto_irpf_dimob). */
export async function abrirMeses(r, par) {
    const $m = janela("Movimento do par, mês a mês", `${escapar(par.proprietario_nome)} × ${escapar(par.locatario_nome)} · Locação ${escapar(par.locacao)}`, "modal-xl");
    let d;
    try {
        d = await consultar(`/imposto_renda/${encodeURIComponent(r.id)}/meses?${new URLSearchParams({ proprietario: par.proprietario, locacao: par.locacao })}`);
    } catch (erro) { return falhou($m, erro); }
    const v = (x) => `<td class="text-right text-nowrap grid-numero">${Number(x) ? moeda(x) : ""}</td>`;
    const linhas = d.data.map((l) => `<tr>
        <td class="text-nowrap">${MESES[l.competencia] || l.competencia}</td>
        <td>${escapar(l.locatario)} - ${escapar(l.locatario_nome)}${l.empresa_assume === "S" ? ' <span class="badge badge-warning">Empresa assume</span>' : ""}</td>
        <td>${escapar(l.imovel_nome)}</td>
        ${v(l.aluguel_dimob)}${v(l.taxa_dimob)}${v(l.ir_dimob)}${v(l.base_informe)}${v(l.taxa_informe)}${v(l.ir_informe)}
        <td class="small">${escapar(l.observacao)}</td>
    </tr>`);
    $m.find(".modal-body").html(tabela([
        ["Mês"], ["Locatário"], ["Imóvel"], ["Aluguel (Dimob)", true], ["Taxa (Dimob)", true], ["I.R. (Dimob)", true],
        ["Rendimento (informe)", true], ["Taxa (informe)", true], ["I.R. (informe)", true], ["Observação"],
    ], linhas, "Nenhuma linha de movimento para este par."));
    return $m;
}

const docTexto = (doc) => (doc ? `<div class="grid-subtitulo">${escapar(documento(doc) || doc)}</div>` : "");

/**
 * Proprietários × Locatários do ano (quadro do desktop): busca, totais do par e, com a 458.04, "Gerar este par" e
 * "Gerar todos do proprietário"; "Meses" mostra o movimento do par.
 */
export function abrirPares(r, $alvo = null) {
    const pares = new Map();
    const config = {
        url: `/imposto_renda/${encodeURIComponent(r.id)}/pares`,
        vazio: "Nenhum par proprietário × locatário no ano. Gere o movimento para preencher.",
        filtros: '<div class="form-group mb-2"><input type="search" class="form-control ac-filtro-texto" placeholder="Proprietário, locatário, CPF/CNPJ, imóvel ou código" aria-label="Buscar nos pares"></div>',
        params: () => ({ texto: String(($alvo || $("#modal-acao-registro")).find(".ac-filtro-texto").val() || "").trim() }),
        resumo: (d) => `${Number(d.total).toLocaleString("pt-BR")} par(es) de ${Number(d.proprietarios).toLocaleString("pt-BR")} proprietário(s)`,
        cabecalho: [["Proprietário"], ["Locatário"], ["Imóvel / locação"], ["Meses", true], ["Aluguel (Dimob)", true], ["Rendimento", true], ["I.R.", true], [""]],
        desenhar: (p) => {
            pares.set(String(p.id), p);
            return `<tr>
                <td><div class="grid-titulo">${escapar(p.proprietario)} - ${escapar(p.proprietario_nome)}</div>${docTexto(p.proprietario_documento)}</td>
                <td><div>${escapar(p.locatario)} - ${escapar(p.locatario_nome)}</div>${docTexto(p.locatario_documento)}${p.empresa_assume ? `<span class="badge badge-warning">Empresa assume (${escapar(p.empresa_assume)})</span>` : ""}</td>
                <td><div>${escapar(p.imovel_nome || p.imovel)}</div><div class="grid-subtitulo">Locação ${escapar(p.locacao)}</div></td>
                <td class="text-right grid-numero">${escapar(p.meses)}</td>
                <td class="text-right text-nowrap grid-numero">${moeda(p.aluguel_dimob)}</td>
                <td class="text-right text-nowrap grid-numero">${moeda(p.base_informe)}</td>
                <td class="text-right text-nowrap grid-numero">${moeda(p.ir_informe)}</td>
                <td class="text-right text-nowrap">
                    <div class="btn-group btn-group-sm">
                        <button type="button" class="btn btn-light border" data-par-meses="${escapar(p.id)}" title="Movimento do par, mês a mês"><i class="fas fa-calendar-alt"></i><span class="sr-only">Meses</span></button>
                        <button type="button" class="btn btn-light border dropdown-toggle" data-toggle="dropdown" data-boundary="window" aria-expanded="false" title="Gerar o movimento"><i class="fas fa-cogs"></i></button>
                        <div class="dropdown-menu dropdown-menu-right">
                            <a class="dropdown-item" href="#" data-par-gerar="${escapar(p.id)}"><i class="fas fa-user-friends fa-fw mr-2 text-muted"></i>Gerar este par (proprietário e locatário)</a>
                            <a class="dropdown-item" href="#" data-par-gerar-prop="${escapar(p.id)}"><i class="fas fa-user-tie fa-fw mr-2 text-muted"></i>Gerar todos do proprietário</a>
                        </div>
                    </div>
                </td>
            </tr>`;
        },
    };
    const lista = $alvo
        ? listaPaginada({ ...config, $m: $alvo })
        : listaPaginada({ ...config, titulo: "Proprietários × Locatários", subtitulo: nomeOrdem(r) });
    const $m = lista.$m;
    $m.on("click", "[data-par-meses]", function () { abrirMeses(r, pares.get(String($(this).data("par-meses")))); });
    $m.on("click", "[data-par-gerar]", async function (e) {
        e.preventDefault();
        const p = pares.get(String($(this).data("par-gerar")));
        await gerarMovimento(r, { proprietario: p.proprietario, locatario: p.locatario, locacao: p.locacao },
            `do proprietário <b>${escapar(p.proprietario)} - ${escapar(p.proprietario_nome)}</b> e locatário <b>${escapar(p.locatario)} - ${escapar(p.locatario_nome)}</b> (locação ${escapar(p.locacao)})`);
    });
    $m.on("click", "[data-par-gerar-prop]", async function (e) {
        e.preventDefault();
        const p = pares.get(String($(this).data("par-gerar-prop")));
        await gerarMovimento(r, { proprietario: p.proprietario }, `todos os movimentos do proprietário <b>${escapar(p.proprietario)} - ${escapar(p.proprietario_nome)}</b>`);
    });
    return lista;
}

/** Corrigir ligações: só supervisor (como o desktop), com a 458.04; proprietário opcional. */
export function corrigirLigacoes(r) {
    if (!supervisor) {
        return Swal.fire({ icon: "warning", title: "Acesso Negado", html: "Só um supervisor pode corrigir as ligações (como no SAX desktop).<br><br><b>Peça a um supervisor que faça a correção.</b>" });
    }
    const aviso = avisoPermissao("gerar");
    if (aviso) return Swal.fire({ icon: "warning", title: "Acesso Negado", html: aviso });
    const $m = janela("Corrigir ligações", nomeOrdem(r), "modal-md");
    let proprietario = null;
    $m.find(".modal-body").html(`
        <p>Liga os recebimentos das ordens de aluguel de ${escapar(r.ano)} ao movimento das locações, pelo número da ordem e pelo histórico do título.</p>
        <div class="form-group">
            <label for="cl_prop_texto">Proprietário</label>
            <div class="input-group">
                <input type="text" id="cl_prop_texto" class="form-control" readonly placeholder="Todos os proprietários">
                <div class="input-group-append">
                    <button type="button" class="btn btn-outline-secondary" id="cl_prop_buscar" title="Escolher o proprietário"><i class="fas fa-search"></i></button>
                    <button type="button" class="btn btn-outline-secondary d-none" id="cl_prop_limpar" title="Todos os proprietários"><i class="fas fa-times"></i></button>
                </div>
            </div>
        </div>
        <div class="ajuda">Roda em segundo plano. Depois da correção, gere o movimento de novo.</div>`);
    $m.find(".modal-footer").prepend('<button type="button" class="btn btn-primary" id="cl_ok"><i class="fas fa-link mr-1"></i>Corrigir</button>');
    const mostrar = (f) => {
        proprietario = f;
        $m.find("#cl_prop_texto").val(f ? textoFornecedor(f) : "");
        $m.find("#cl_prop_limpar").toggleClass("d-none", !f);
    };
    $m.on("click", "#cl_prop_buscar, #cl_prop_texto", () => buscarFornecedor({ titulo: "Selecionar proprietário", params: {}, temValor: () => !!proprietario, aoSelecionar: mostrar, aoLimpar: () => mostrar(null) }));
    $m.on("click", "#cl_prop_limpar", () => mostrar(null));
    $m.on("click", "#cl_ok", async () => {
        const confirmar = await Swal.fire({
            icon: "question", title: "Corrigir ligações",
            html: `Confirma fazer correção das ligações da filial <b>${escapar(r.filial)}</b>${proprietario ? `<br>Proprietário: <b>${escapar(textoFornecedor(proprietario))}</b>` : ""}?`,
            showCancelButton: true, confirmButtonText: "Corrigir", cancelButtonText: "Cancelar", confirmButtonColor: "#375265",
        });
        if (!confirmar.isConfirmed) return;
        $m.modal("hide");
        const resultado = await api_requisicao("POST", `/imposto_renda/${encodeURIComponent(r.id)}/corrigir_ligacoes`, { proprietario: proprietario ? proprietario.codigo : 0 });
        if (!resultado.ok) return avisarErroApi(resultado, "Não foi possível corrigir as ligações");
        return emSegundoPlano(resultado);
    });
    return $m;
}

/** Exclui as ordens com o movimento do ano. Tudo ou nada: a API devolve o motivo (403, 404 ou 409). */
export async function excluirOrdens(lista, { depois } = {}) {
    const aviso = avisoPermissao("excluir");
    if (aviso) return Swal.fire({ icon: "warning", title: "Acesso Negado", html: aviso });
    const ids = lista.map((x) => String(x.id !== undefined ? x.id : x)).filter(Boolean);
    if (!ids.length) return false;
    const um = ids.length === 1 ? registro(ids[0]) : null;
    const confirmar = await Swal.fire({
        icon: "warning",
        title: um ? `Confirma exclusão do movimento IRPF do ano-calendário ${um.ano}?` : `Excluir ${ids.length} ordens IRPF?`,
        html: um
            ? `Ordem ${escapar(um.id)} da empresa ${escapar(um.filial)} - ${escapar(um.empresa_nome)}: a ordem e todo o movimento do ano da empresa são apagados.`
            : "As ordens e todo o movimento do ano de cada empresa são apagados.",
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar", confirmButtonColor: "#c0392b", focusCancel: true,
    });
    if (!confirmar.isConfirmed) return false;
    const resultado = await api_requisicao("DELETE", `/imposto_renda/${ids.join(",")}`);
    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível excluir");
        return false;
    }
    toastr["success"](resultado.dados.message, "Sucesso");
    if (depois) depois();
    return true;
}

/** Abre outra tela: sem a permissão, o aviso (o item do menu já mostra, isto é a segunda conferência). */
function irPara(permissao, url) {
    const aviso = avisoPermissao(permissao);
    if (aviso) return Swal.fire({ icon: "warning", title: "Acesso Negado", html: aviso });
    location.href = url;
    return null;
}

export const urlInforme = (r) => `${base()}/realty/income_reports?${new URLSearchParams({ filial: r.filial, ano: r.ano })}`;

/** Cliques do menu (linha, prévia, visualização). */
export function ligarAcoes() {
    $(document).on("click", "[data-acao-irpf]", function (e) {
        e.preventDefault();
        const acao = String($(this).data("acao-irpf"));
        const r = registro($(this).data("codigo"));
        if (!r) return null;
        if (acao === "gerar") return abrirGerar(r);
        if (acao === "pares") return abrirPares(r);
        if (acao === "informe") return irPara("informe", urlInforme(r));
        if (acao === "alterar") return irPara("alterar", `${base()}/realty/income_tax_orders/edit/${encodeURIComponent(r.id)}`);
        if (acao === "corrigir") return corrigirLigacoes(r);
        if (acao === "excluir") return excluirOrdens([r.id], { depois: aoMudar });
        return null;
    });
}
