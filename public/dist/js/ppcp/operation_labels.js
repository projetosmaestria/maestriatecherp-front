import { api_requisicao, avisarErroApi } from "../helpers/api/requisicao.js";
import { buscarOrdemProducao } from "../helpers/buscas/ordem_producao.js";

/*
 * PPCP > Etiquetas: etiqueta da OP/produto (uma por ordem de produção, não por etapa; mesma do app). Abre a OP pelo ID da
 * produção (QR), pela busca compartilhada ou pelo código de barras de uma operação (só para achar a OP) e envia a etiqueta
 * para a impressora da célula de trabalho do usuário logado (POST /celula_trabalho/impressora/imprimir; a API monta o
 * ZPL/ESC-POS/PPLA e decide o código de barras: o da etapa da célula nesta OP ou, sem ela, o ID da OP).
 * ?op=<id> na URL abre a OP direto (usado por Ordens de produção e Operações/Apontamentos).
 */
const CHAVE_LINGUAGEM = "ppcp_etiqueta_linguagem";
const LINGUAGENS = ["ZPL", "ESCPOS", "PPLA"];
const MAX_COPIAS = 500;

const base = () => window.base_url || "";
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const plural = (n, um, varios) => `${n.toLocaleString("pt-BR")} ${n === 1 ? um : varios}`;
const etiquetas = (n) => plural(n, "etiqueta", "etiquetas");
const mostrar = (seletor, sim) => $(seletor).toggleClass("d-none", !sim);

let impressora = null; // { celula, celula_nome, impressora_tipo, impressora_endereco, impressora_linguagem }
let albunsInfo = null; // { albuns: [{ nome, arquivos: [] }], total_arquivos } da pasta de produção, quando a OP tem
let ordem = null; // { id, cod, produto, cliente, os }
let abrindo = false;
let imprimindo = false;

// ----- impressora da célula do usuário -----

const podeEnviar = () => !!impressora && ["IP", "API"].includes(impressora.impressora_tipo) && !!impressora.impressora_endereco;

/** [situação, html] (success = pronta para imprimir; warning = não imprime) conforme a impressora cadastrada na célula do usuário. */
function situacaoImpressora() {
    if (!impressora) return ["warning", "Não foi possível consultar a impressora da sua célula agora. Recarregue a página para tentar de novo."];
    const celula = `<strong>${escapar(impressora.celula_nome)}</strong>`;
    const endereco = `<strong>${escapar(impressora.impressora_endereco)}</strong>`;
    if (!impressora.celula) return ["warning", "O seu usuário não tem célula de trabalho, e sem ela não é possível imprimir. Peça para informá-la em Cadastros &gt; Colaboradores."];
    if (!impressora.impressora_endereco) return ["warning", `A célula ${celula} não tem impressora cadastrada. Informe a impressora em PPCP &gt; Células de trabalho.`];
    if (impressora.impressora_tipo === "API") return ["success", `Célula ${celula}, serviço de impressão ${endereco}. As etiquetas saem em até 1 minuto.`];
    if (impressora.impressora_tipo === "IP") return ["success", `Célula ${celula}, impressora ${endereco}.`];
    return ["warning", `A impressora da célula ${celula} é local (ligada a um computador). Para imprimir por aqui, ela precisa ser de rede (IP) ou de serviço de impressão (API).`];
}

async function carregarImpressora() {
    const r = await api_requisicao("GET", "/celula_trabalho/impressora/usuario", null, { silencioso: true });
    impressora = r.ok && r.dados ? r.dados : null;
    const [cor, html] = situacaoImpressora();
    // Pronta: aviso neutro com o ícone verde; só o que impede a impressão ganha destaque
    $("#aviso_impressora").toggleClass("alert-warning", cor === "warning").toggleClass("alert-light border", cor !== "warning").attr("data-situacao", cor);
    $("#aviso_impressora > i").attr("class", cor === "success" ? "fas fa-print text-success mr-1" : "fas fa-exclamation-triangle mr-1");
    $("#texto_impressora").html(html);
    // Linguagem cadastrada na célula (Células de trabalho > Impressora): o usuário não precisa escolher
    const cadastrada = impressora && impressora.impressora_linguagem;
    if (cadastrada) $("#linguagem").val(cadastrada);
    mostrar("#grupo_linguagem", !cadastrada);
}

// ----- abrir a OP -----

const ehIdProducao = (cod) => /^\d{1,10}$/.test(cod);

/** Fecha a OP aberta: nada da anterior fica na tela enquanto (ou se) a próxima não abrir. */
function fecharOrdem() {
    ordem = null;
    albunsInfo = null;
    mostrar("#secao_ordem", false);
}

/** ID da produção do que foi lido; null quando não achou (o aviso já foi mostrado). */
async function idDaLeitura(cod) {
    if (ehIdProducao(cod)) return cod;
    // Código de barras de uma operação: serve só para achar a produção (a etiqueta é da OP, não da operação).
    // somente_localizar: sem ele, a API lança a entrada automática da operação, como no Apontamento direto
    const r = await api_requisicao("GET", `/apontamento/barras/${encodeURIComponent(cod)}?somente_localizar=1`);
    if (!r.ok) {
        await avisarErroApi(r, "Operação não encontrada");
        return null;
    }
    const dado = r.dados && r.dados.data;
    if (dado && dado.producao_id) return String(dado.producao_id);
    await Swal.fire({ icon: "warning", title: "Operação não encontrada", text: `Nenhuma operação tem o código ${cod}.` });
    return null;
}

/** Cliente "código - nome" e número da OS (cad_orca.CODIGO) de cada pedido de origem da OP, sem repetir. */
function origens(pedidos) {
    const clientes = new Set();
    const ordensServico = new Set();
    (pedidos || []).forEach((p) => {
        const nome = String(p.cliente_nome || "").trim();
        if (nome) clientes.add(Number(p.cliente) === 0 || String(p.cliente ?? "").trim() === "" ? nome : `${p.cliente} - ${nome}`);
        const os = String(p.pedido || "").trim();
        if (os && os !== "0") ordensServico.add(os);
    });
    return { cliente: [...clientes].join(" / "), os: [...ordensServico].join(" / ") };
}

async function abrir(texto) {
    const cod = String(texto || "").trim();
    if (!cod || abrindo || imprimindo) return;
    abrindo = true;
    fecharOrdem();
    try {
        const id = await idDaLeitura(cod);
        if (!id) return;
        const r = await api_requisicao("GET", `/ordens_producao/${encodeURIComponent(id)}/resumo`);
        if (!r.ok || !r.dados) {
            await avisarErroApi(r, "Não foi possível abrir a ordem de produção");
            return;
        }
        const resumo = r.dados;
        const aberta = {
            id: String(resumo.codigo || id),
            cod: String(resumo.cod_producao || ""),
            produto: [resumo.produto, resumo.produto_descricao].filter(Boolean).join(" - "),
            ...origens(resumo.pedidos),
        };
        // Álbuns da OP na pasta de produção do servidor (se não houver, só a etiqueta da OP)
        const ra = await api_requisicao("GET", `/ordens_producao/${encodeURIComponent(aberta.id)}/albuns`);
        if (ra.ok && ra.dados && ra.dados.existe && (ra.dados.albuns || []).length) albunsInfo = ra.dados;
        if (!ra.ok) toastr["warning"](ra.mensagem || "Não foi possível ler os álbuns desta ordem. Só a etiqueta da ordem está disponível.", "Etiquetas");
        ordem = aberta;
        desenhar();
    } finally {
        abrindo = false;
        if (!ordem) $("#codigo").trigger("focus").trigger("select");
    }
}

function desenhar() {
    $("#op_id").text(ordem.id);
    $("#op_cod").text(ordem.cod || "-");
    $("#op_produto").text(ordem.produto || "Produto não informado");
    $("#op_cliente").text(ordem.cliente || "Sem cliente (ordem sem pedido de origem)");
    $("#op_os").text(ordem.os || "-");
    $("#link_op").attr("href", `${base()}/ppcp/production_orders/view/${encodeURIComponent(ordem.id)}`);
    desenharAlbuns();
    atualizarBotao();
    mostrar("#secao_ordem", true);
}

// ----- álbuns da pasta de produção -----

function desenharAlbuns() {
    mostrar("#bloco_albuns", !!albunsInfo);
    $("#modo_op, #sub_so_album").prop("checked", true);
    mostrar("#sub_album", false);
    if (!albunsInfo) return;
    const lista = albunsInfo.albuns;
    const total = albunsInfo.total_arquivos;
    $("#resumo_albuns").text(`Esta ordem tem ${plural(lista.length, "álbum", "álbuns")} e ${plural(total, "arquivo", "arquivos")} (JPG/PNG) na pasta de produção.`);
    $("#txt_modo_albuns").text(`Uma etiqueta por álbum (${etiquetas(lista.length)})`);
    $("#txt_modo_arquivos").text(`Uma etiqueta por arquivo de todos os álbuns (${etiquetas(total)})`);
    $("#album").html(lista.map((a) => `<option value="${escapar(a.nome)}">${escapar(a.nome)} (${plural(a.arquivos.length, "arquivo", "arquivos")})</option>`).join(""));
    $("#modo_arquivos").prop("disabled", total === 0);
    atualizarSubAlbum();
}

const albumEscolhido = () => (albunsInfo ? albunsInfo.albuns.find((a) => a.nome === $("#album").val()) : null);
const arquivosDoAlbum = () => (albumEscolhido() || { arquivos: [] }).arquivos.length;

function atualizarSubAlbum() {
    const n = arquivosDoAlbum();
    $("#txt_sub_arquivos").text(`Uma etiqueta por arquivo do álbum (${etiquetas(n)})`);
    $("#sub_arquivos").prop("disabled", n === 0);
    if (n === 0) $("#sub_so_album").prop("checked", true);
}

/** O que o usuário pediu: { modo, album, etiquetas } (etiquetas = quantas serão geradas, sem contar as cópias). */
function escolha() {
    const modo = albunsInfo ? $("input[name=modo_impressao]:checked").val() : "op";
    if (modo === "albuns") return { modo, etiquetas: albunsInfo.albuns.length };
    if (modo === "arquivos_todos") return { modo, etiquetas: albunsInfo.total_arquivos };
    if (modo === "album") {
        const album = $("#album").val();
        if ($("input[name=sub_album]:checked").val() === "arquivos_album") return { modo: "arquivos_album", album, etiquetas: arquivosDoAlbum() };
        return { modo, album, etiquetas: 1 };
    }
    return { modo: "op", etiquetas: 1 };
}

// ----- imprimir -----

/** Cópias de cada etiqueta; null quando o valor não serve. */
function copias() {
    const n = Number($("#copias").val());
    return Number.isInteger(n) && n >= 1 && n <= MAX_COPIAS ? n : null;
}

function atualizarBotao() {
    const n = copias();
    $("#copias").toggleClass("is-invalid", n === null);
    $("#copias_alerta").text(n === null ? `Informe de 1 a ${MAX_COPIAS} cópias.` : "");
    $("#txt_imprimir").text(n === null ? "Imprimir" : `Imprimir ${etiquetas(escolha().etiquetas * n)}`);
    $("#btn_imprimir").prop("disabled", imprimindo);
}

function registrar(ok, titulo, detalhe) {
    mostrar("#card_impressoes", true);
    $("#lista_impressoes").prepend(
        `<li class="list-group-item"><i class="fas ${ok ? "fa-check-circle text-success" : "fa-times-circle text-danger"} mr-2" aria-hidden="true"></i><strong>${escapar(titulo)}</strong>
        <span class="text-muted small ml-1">${escapar(new Date().toLocaleTimeString("pt-BR"))}</span>
        <div class="small ${ok ? "text-muted" : "text-danger"}">${escapar(detalhe)}</div></li>`
    );
}

const ALVOS = {
    albuns: () => "uma por álbum",
    arquivos_todos: () => "uma por arquivo de todos os álbuns",
    album: (album) => `o álbum ${escapar(album)}`,
    arquivos_album: (album) => `uma por arquivo do álbum ${escapar(album)}`,
};

async function imprimir() {
    if (imprimindo || abrindo || !ordem) return;
    const quantidade = copias();
    if (quantidade === null) return $("#copias").trigger("focus");
    if (!podeEnviar()) return Swal.fire({ icon: "warning", title: "Impressora indisponível", html: situacaoImpressora()[1] });
    const pedido = escolha();
    if (!pedido.etiquetas) return Swal.fire({ icon: "info", title: "Nada para imprimir", text: "A opção escolhida não tem etiquetas." });

    imprimindo = true;
    atualizarBotao();
    const total = etiquetas(pedido.etiquetas * quantidade);
    const titulo = `Ordem ${ordem.id} (${total})`;
    let enviada = false;
    try {
        if (pedido.modo !== "op") {
            const confirmar = await Swal.fire({
                icon: "question",
                title: `Imprimir ${total}?`,
                html: `Ordem <strong>${escapar(ordem.id)}</strong>: ${ALVOS[pedido.modo](pedido.album)}${quantidade > 1 ? `, ${quantidade} cópias de cada` : ""}.`,
                showCancelButton: true,
                confirmButtonText: "Imprimir",
                cancelButtonText: "Cancelar",
                returnFocus: false, // o foco volta para a leitura (abaixo), não para o botão
            });
            if (!confirmar.isConfirmed) return;
        }
        const r = await api_requisicao("POST", "/celula_trabalho/impressora/imprimir", {
            modo: pedido.modo,
            producao_id: Number(ordem.id),
            album: pedido.album,
            cod_barras: ordem.id,
            produto: ordem.produto,
            cliente: ordem.cliente,
            os: ordem.os,
            op: ordem.id,
            copias: quantidade,
            linguagem: $("#linguagem").val(),
        });
        if (!r.ok) {
            registrar(false, titulo, r.mensagem || "A impressora não recebeu a etiqueta.");
            await avisarErroApi(r, "Não foi possível imprimir");
            return;
        }
        enviada = true;
        const d = r.dados || {};
        const codigo = d.codigo_barras ? ` Código de barras: ${d.origem_codigo === "etapa" ? "etapa da sua célula" : "número da ordem"} (${d.codigo_barras}).` : "";
        registrar(true, titulo, (d.message || "Etiquetas enviadas.") + codigo);
        toastr["success"](d.enfileirada ? `${titulo}: na fila do serviço de impressão.` : `${titulo}: enviada para a impressora da célula.`, "Etiquetas");
    } finally {
        imprimindo = false;
        atualizarBotao();
        // Pronto para a próxima leitura; no celular o foco abriria o teclado por cima da tela
        if (enviada && window.matchMedia("(pointer: fine)").matches) $("#codigo").trigger("focus").trigger("select");
    }
}

// ----- eventos -----

$(function () {
    $("#form_leitura").on("submit", () => abrir($("#codigo").val()));
    $("#btn_buscar").on("click", () => buscarOrdemProducao({
        aoSelecionar: (o) => {
            $("#codigo").val(o.codigo);
            abrir(o.codigo);
        },
    }));
    $("#btn_limpar").on("click", () => {
        if (abrindo || imprimindo) return;
        fecharOrdem();
        $("#codigo").val("").trigger("focus");
    });
    $("#form_imprimir").on("submit", imprimir);
    $("input[name=modo_impressao]").on("change", function () { mostrar("#sub_album", this.value === "album"); });
    $("#album").on("change", atualizarSubAlbum);
    $("#form_imprimir").on("input change", atualizarBotao);

    try {
        const salva = localStorage.getItem(CHAVE_LINGUAGEM);
        if (LINGUAGENS.includes(salva)) $("#linguagem").val(salva);
    } catch (e) { /* sem armazenamento local */ }
    $("#linguagem").on("change", function () {
        try { localStorage.setItem(CHAVE_LINGUAGEM, this.value); } catch (e) { /* ignora */ }
    });

    carregarImpressora();
    const inicial = new URLSearchParams(location.search).get("op");
    if (inicial) {
        $("#codigo").val(inicial);
        abrir(inicial);
    } else {
        $("#codigo").trigger("focus");
    }
});
