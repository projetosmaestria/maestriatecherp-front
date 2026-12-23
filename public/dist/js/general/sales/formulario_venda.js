import { abrirBusca } from "../../helpers/modal_busca.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { tratarConflitoVenda, versaoDoFormulario } from "../../helpers/conflito_venda.js";
import { configBuscaProjeto, textoProjeto, configBuscaAtividade, textoAtividade } from "../../helpers/buscas/financeiro.js";
// "Cotar frete" na Datafrete (só com a integração ativa)
import "./utils/cotacao_datafrete.js";
import { corpoEntrega } from "./utils/endereco_entrega.js";

/*
 * Complementos do formulário único de Vendas (sales/budget, gravado por pages/sales_new.js em /pedidos_venda):
 *   - seção "Ordem de serviço" (tipo de OS, técnicos e produto do cliente pelo modal de busca padrão);
 *   - pedido aprovado: só os dados gerais ficam editáveis e são gravados aqui (itens e pagamento só estornando);
 *   - fotos da OS: adicionar (reduzidas e enviadas a /uploadsFotos), ver e remover; a lista vai no Salvar (caminho_fotos);
 *   - projeto e atividade (só com o módulo Projetos liberado; obrigatórios no orçamento pelos parâmetros da empresa);
 *   - regras dos parâmetros do formulário (window.regrasFormularioVenda: setor_da_empresa usado pela busca de setor);
 *   - aviso de alterações não salvas ao sair.
 */

const ehOs = () => $("#tipo_venda").val() === "3";
const soDadosGerais = () => $("#modo_edicao").val() === "dados_gerais";

// Campos editáveis em pedido aprovado (mesma lista da API: DADOS_GERAIS em pedido_venda_gravacao.js)
const DADOS_GERAIS = [
    "contato", "previsao_entrega", "observacoes", "observacoes2", "complemento", "frete", "transportadora_id", "quantidade", "quantidade_fiscal",
    "especie", "marca", "numero", "placa_veiculo", "estado_veiculo", "rntc_veiculo", "placa_reboque_1", "estado_reboque_1", "rntc_reboque_1",
    "placa_reboque_2", "estado_reboque_2", "rntc_reboque_2", "cotacao_datafrete_id", "valor_frete_api",
];

/** Campos da OS enviados junto com o formulário (chamado pelo Salvar de sales_new.js). */
window.camposOrdemServico = () => (ehOs() ? {
    ext_int_os: $("input[name=os_ext_int]:checked").val() || "I",
    tipo_os: $("#os_tipo_id").val() || 0,
    tecnico_orcamento_os_id: $("#os_tecnico_orcamento_id").val() || 0,
    tecnico_execucao_os_id: $("#os_tecnico_execucao_id").val() || 0,
    cod_prod_os: $("#os_produto_cliente_id").val() || 0,
    data_inicio: $("#os_data_inicio").val(),
    hora_inicio: $("#os_hora_inicio").val(),
    data_termino: $("#os_data_termino").val() || null,
    hora_termino: $("#os_hora_termino").val() || null,
    ...(fotosCarregadas ? { caminho_fotos: JSON.stringify(fotosOs) } : {}),
} : {});

// ---------- Fotos da OS (cad_orca.CAMINHO_FOTOS: lista JSON de { name }, a mesma do aplicativo) ----------

let fotosOs = [];
let fotosCarregadas = false; // só envia caminho_fotos depois de ler as fotos gravadas (não apaga as do aplicativo)
const imagens = new Map(); // nome -> data URL para exibir
const LADO_MAXIMO = 1600;

const escaparFoto = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function desenharFotos() {
    const $grade = $("#caminho_fotos");
    if (!fotosOs.length) {
        $grade.html('<p class="text-muted mb-0">Nenhuma foto nesta ordem de serviço.</p>');
        return;
    }
    $grade.html(fotosOs.map((f, i) => {
        const src = imagens.get(f.name);
        return `<div class="grid-item">
            ${src ? `<img src="${escaparFoto(src)}" alt="Foto ${i + 1} da OS" class="img-thumbnail img-click" style="cursor: pointer" data-src="${escaparFoto(src)}">`
                : '<div class="d-flex h-100 align-items-center justify-content-center text-muted small p-2 text-center">Foto não encontrada</div>'}
            <button type="button" class="btn btn-sm btn-danger foto-os-remover" data-indice="${i}" title="Remover foto" aria-label="Remover foto ${i + 1}"><i class="fas fa-times"></i></button>
        </div>`;
    }).join(""));
}

/** Lê as fotos gravadas na OS (chamado pelo BuscarFotos de pages/sales_new.js ao abrir o formulário). */
window.carregarFotosOs = async function (codigo) {
    if (!ehOs()) {
        $("#div_fotos").hide();
        return;
    }
    $("#div_fotos").show();
    if (soDadosGerais()) $("#btn_fotos_os").hide();
    fotosOs = [];
    if (codigo) {
        const r = await api_requisicao("GET", `/pedido/${codigo}`);
        if (!r.ok) {
            $("#caminho_fotos").html('<p class="text-danger mb-0">Não foi possível carregar as fotos. Salvar agora não altera as fotos gravadas.</p>');
            return;
        }
        try { fotosOs = JSON.parse((r.dados && r.dados.caminho_fotos) || "[]"); } catch (e) { fotosOs = []; }
        if (!Array.isArray(fotosOs)) fotosOs = [];
        fotosOs = fotosOs.filter((f) => f && f.name);
        if (fotosOs.length) {
            $("#caminho_fotos").html('<p class="text-muted mb-0">Carregando fotos…</p>');
            const resposta = await fetch(`${api_url}/searchFotos?files=${encodeURIComponent(JSON.stringify(fotosOs.map((f) => f.name)))}`, { headers })
                .then((x) => x.json()).catch(() => []);
            (Array.isArray(resposta) ? resposta : []).forEach((f) => { if (f.status === "success") imagens.set(f.file_name, f.image); });
        }
    }
    fotosCarregadas = true;
    desenharFotos();
};

/** Reduz a foto (lado maior até 1600 px, JPEG) antes de enviar. */
function reduzir(arquivo) {
    return new Promise((resolve, reject) => {
        const leitor = new FileReader();
        leitor.onerror = () => reject(new Error("não foi possível ler o arquivo"));
        leitor.onload = () => {
            const img = new Image();
            img.onerror = () => reject(new Error("arquivo de imagem inválido"));
            img.onload = () => {
                const escala = Math.min(1, LADO_MAXIMO / Math.max(img.width, img.height));
                const canvas = document.createElement("canvas");
                canvas.width = Math.round(img.width * escala);
                canvas.height = Math.round(img.height * escala);
                canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
                resolve(canvas.toDataURL("image/jpeg", 0.85));
            };
            img.src = leitor.result;
        };
        leitor.readAsDataURL(arquivo);
    });
}

async function adicionarFotos(arquivos) {
    const lista = [...arquivos].filter((a) => /^image\/(jpeg|png)$/.test(a.type));
    const recusados = arquivos.length - lista.length;
    let falhas = 0;
    for (const arquivo of lista) {
        $("#caminho_fotos").append(`<div class="grid-item d-flex align-items-center justify-content-center text-muted small foto-enviando"><i class="fas fa-spinner fa-spin mr-1"></i> Enviando…</div>`);
        try {
            const imagem = await reduzir(arquivo);
            const r = await fetch(`${api_url}/uploadsFotos`, {
                method: "POST", headers: { ...headers, "Content-Type": "application/json" },
                body: JSON.stringify({ image: imagem, mime_type: "image/jpeg" }),
            });
            const dados = await r.json().catch(() => null);
            if (!r.ok || !dados || dados.status !== "success") throw new Error((dados && dados.message) || `HTTP ${r.status}`);
            fotosOs.push({ name: dados.file_name });
            imagens.set(dados.file_name, imagem);
        } catch (e) {
            falhas++;
        }
    }
    desenharFotos();
    if (lista.length) window.formularioVendaAlterado = true;
    if (falhas || recusados) {
        Swal.fire({
            icon: "warning", title: "Algumas fotos não foram adicionadas",
            text: [falhas ? `${falhas} não puderam ser enviadas (verifique a conexão).` : "", recusados ? `${recusados} não são JPEG ou PNG.` : ""].filter(Boolean).join(" "),
        });
    }
}

/** Par campo oculto + texto (formato "código / nome", o mesmo exibido ao abrir um registro salvo). */
function campo(nome, texto) {
    return {
        aoSelecionar: (r) => {
            $(`#${nome}_id`).val(r.codigo).trigger("change");
            $(`#${nome}`).text(`${r.codigo} / ${texto(r)}`);
        },
        aoLimpar: () => {
            $(`#${nome}_id`).val("").trigger("change");
            $(`#${nome}`).text("");
        },
        temValor: () => !!$(`#${nome}_id`).val() && $(`#${nome}_id`).val() !== "0",
    };
}

/** Par campo oculto + texto "código - descrição" (projeto e atividade, o mesmo texto exibido ao abrir o registro). */
function campoTexto(nome, codigo, texto, aoMudar) {
    return {
        aoSelecionar: (r) => {
            const mudou = String($(`#${nome}_id`).val()) !== String(codigo(r));
            $(`#${nome}_id`).val(codigo(r)).trigger("change");
            $(`#${nome}`).text(texto(r));
            $(`#${nome}`).removeClass("is-invalid");
            if (mudou && aoMudar) aoMudar();
        },
        aoLimpar: () => {
            $(`#${nome}_id`).val("").trigger("change");
            $(`#${nome}`).text("");
            if (aoMudar) aoMudar();
        },
        temValor: () => !!$(`#${nome}_id`).val() && $(`#${nome}_id`).val() !== "0",
    };
}

// Trocar o projeto limpa a atividade (ela é de um projeto)
const limparAtividade = () => {
    $("#atividade_id").val("");
    $("#atividade").text("");
};

const BUSCAS = {
    projeto: () => ({
        ...configBuscaProjeto({ titulo: "Selecionar projeto" }),
        ...campoTexto("projeto", (r) => r.id_projeto, textoProjeto, limparAtividade),
    }),
    atividade: () => {
        const projeto = $("#projeto_id").val();
        if (!projeto || projeto === "0") {
            Swal.fire({ icon: "info", title: "Escolha o projeto", text: "A atividade é escolhida entre as do projeto: informe o projeto primeiro." });
            return null;
        }
        return {
            ...configBuscaAtividade(projeto),
            ...campoTexto("atividade", (r) => r.id_atividade, textoAtividade),
        };
    },
    os_tipo: () => ({
        titulo: "Selecionar tipo de OS", endpoint: "/tipo_os/", placeholder: "Descrição ou código",
        ordem: { campo: "descricao", ordem: "asc" },
        item: (r) => ({ codigo: r.codigo, titulo: r.descricao }),
        ...campo("os_tipo", (r) => r.descricao),
    }),
    os_tecnico_orcamento: () => buscaTecnico("os_tecnico_orcamento", "Selecionar técnico do orçamento"),
    os_tecnico_execucao: () => buscaTecnico("os_tecnico_execucao", "Selecionar técnico da execução"),
    os_produto_cliente: () => ({
        titulo: "Selecionar produto do cliente", endpoint: "/prod_clie/", placeholder: "Descrição, patrimônio, série ou modelo",
        params: () => ({ cliente: $("#cliente_id").val() || "" }),
        ordem: { campo: "descricao", ordem: "asc" },
        item: (r) => ({
            codigo: r.codigo, titulo: r.descricao,
            detalhes: [
                r.patrimonio ? { icone: "fa-barcode", texto: `Patrimônio ${r.patrimonio}` } : null,
                r.serie ? { icone: "fa-hashtag", texto: `Série ${r.serie}` } : null,
                r.modelo ? { icone: "fa-tag", texto: r.modelo } : null,
            ].filter(Boolean),
        }),
        ...campo("os_produto_cliente", (r) => r.descricao),
    }),
};

function buscaTecnico(nome, titulo) {
    return {
        titulo, endpoint: "/colaborador/", placeholder: "Nome, apelido ou código", params: { ativo: "S" },
        ordem: { campo: "nome", ordem: "asc" },
        item: (r) => ({ codigo: r.codigo, titulo: r.nome || r.apelido, subtitulo: r.apelido && r.apelido !== r.nome ? r.apelido : "" }),
        ...campo(nome, (r) => r.nome || r.apelido),
    };
}

/* ---------- Regras dos parâmetros (GET /pedidos_venda/parametros?filial=) ---------- */

window.regrasFormularioVenda = {};

/** Projeto/atividade: aparecem com o módulo Projetos liberado (ou se o registro já tem projeto); obrigatórios só no orçamento. */
function aplicarRegrasProjeto(regras) {
    const temProjeto = !!$("#projeto_id").val() && $("#projeto_id").val() !== "0";
    const mostrar = !!regras.projeto_ativo || temProjeto;
    $("#campo_projeto, #campo_atividade").toggleClass("d-none", !mostrar);
    const orcamento = !["3", "4"].includes($("#tipo_venda").val());
    $("#projeto_obrigatorio").toggleClass("d-none", !(mostrar && orcamento && regras.projeto_obrigatorio));
    $("#atividade_obrigatoria").toggleClass("d-none", !(mostrar && orcamento && regras.atividade_obrigatoria));
}

async function carregarRegras(filial = $("#filial_id").val()) {
    const r = await api_requisicao("GET", `/pedidos_venda/parametros?filial=${encodeURIComponent(filial || "")}`);
    if (!r.ok || !r.dados) return;
    window.regrasFormularioVenda = r.dados;
    aplicarRegrasProjeto(r.dados);
    validadePadrao(r.dados.dias_validade);
}

/** Orçamento novo: mostra a validade que a API vai gravar (hoje + dias da empresa), até o usuário mudar a data. */
function validadePadrao(dias) {
    const $data = $("#data_validade");
    if (!$data.length || $("#codigo").val() || $data.attr("data-alterada")) return;
    const d = new Date();
    d.setDate(d.getDate() + (Number(dias) || 0));
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    $data.val(Number(dias) > 0 ? iso : "");
}

/** Chamado por pages/sales_new.js ao escolher a empresa: a obrigatoriedade de projeto/atividade é da empresa. */
window.aoTrocarEmpresaVenda = (filial) => carregarRegras(filial);

/** Pedido aprovado: bloqueia tudo menos os dados gerais e grava só eles. */
function prepararDadosGerais() {
    const permitidos = new Set(DADOS_GERAIS.flatMap((c) => [c, c.replace(/_id$/, ""), c.replace(/_id$/, "_btn")]));
    $("#desc-form").find("input, select, textarea, button").each(function () {
        if (!permitidos.has(this.id) && this.type !== "hidden" && !this.dataset.livreAprovado && !$(this).closest(".pedido-acoes").length) $(this).prop("disabled", true);
    });
    $("#desc-form .campo-busca").each(function () {
        const $span = $(this).find(".span_input");
        if (!permitidos.has($span.attr("id"))) $(this).addClass("campo-bloqueado");
    });

    $("#salvar_btn").on("click", async function () {
        if (window.formularioVendaConflito) return;
        const corpo = { ...corpoEntrega() };
        if (versaoDoFormulario()) corpo.versao = versaoDoFormulario();
        for (const c of DADOS_GERAIS) {
            const $c = $("#" + c);
            if ($c.length) corpo[c] = $c.val();
        }
        const $botao = $(this).prop("disabled", true);
        const resposta = await api_requisicao("PUT", `/pedidos_venda/${$("#codigo").val()}`, corpo);
        $botao.prop("disabled", false);
        if (!resposta.ok) {
            if (await tratarConflitoVenda(resposta)) return;
            return avisarErroApi(resposta, "Não foi possível salvar");
        }
        window.formularioVendaSalvo = true;
        // Pedido aprovado não recalcula os impostos: ao trocar a modalidade do frete a API devolve um aviso
        const aviso = resposta.dados && resposta.dados.aviso;
        if (aviso) await Swal.fire({ icon: "warning", title: "Pedido salvo", text: aviso, confirmButtonText: "Entendido" });
        else toastr["success"](resposta.mensagem || "Salvo.", "Sucesso");
        location.href = `${window.base_url || ""}/sales/details_view/${$("#codigo").val()}`;
    });
}

$(function () {
    for (const [nome, config] of Object.entries(BUSCAS)) {
        if (!$(`#${nome}_btn`).length) continue;
        const abrir = () => {
            const c = config();
            if (c) abrirBusca(c);
        };
        $(`#${nome}_btn`).on("click", abrir);
        $(`#${nome}`).on("click", abrir);
    }
    $("#data_validade").on("change", function () { $(this).attr("data-alterada", "S"); });
    carregarRegras();
    if (soDadosGerais()) prepararDadosGerais();

    // Fotos da OS
    $("#fotos_os_arquivos").on("change", async function () {
        const arquivos = this.files;
        if (arquivos && arquivos.length) await adicionarFotos(arquivos);
        this.value = "";
    });
    $("#caminho_fotos").on("click", ".foto-os-remover", function () {
        fotosOs.splice(Number($(this).data("indice")), 1);
        window.formularioVendaAlterado = true;
        desenharFotos();
    });
    $("#caminho_fotos").on("click", ".img-click", function () {
        $("#lightbox-img").attr("src", $(this).data("src"));
        $("#lightbox").css("display", "flex").fadeIn();
    });
    // OS nova: o cartão de fotos aparece quando o tipo é OS
    if (!$("#codigo").val()) window.carregarFotosOs("");

    // Aviso de alterações não salvas ao sair da tela
    let alterado = false;
    // Só conta o que o usuário fez: ao carregar, o formulário dispara "change" por código
    $("#desc-form").on("change input", "input, select, textarea", (e) => { if (e.originalEvent && e.originalEvent.isTrusted) alterado = true; });
    $(document).on("click", "#btnModalProduto, #btnModalServico, .remover_produto, .remover_servico", () => { alterado = true; });
    window.addEventListener("beforeunload", (e) => {
        if ((alterado || window.formularioVendaAlterado) && !window.formularioVendaSalvo) {
            e.preventDefault();
            e.returnValue = "";
        }
    });
});
