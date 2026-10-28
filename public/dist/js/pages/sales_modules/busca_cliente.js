import { api_get } from "../../helpers/api/get.js";

const POR_PAGINA = 20;

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function formatarDocumento(doc) {
    const d = String(doc ?? "").replace(/\D/g, "");
    if (d.length === 14) return d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");
    if (d.length === 11) return d.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4");
    return String(doc ?? "").trim();
}

function telefoneValido(telefone) {
    const d = String(telefone ?? "").replace(/\D/g, "");
    return d.length >= 10 && !/^0+$/.test(d.slice(2));
}

// Fantasia preenchida só com símbolos (ex.: "********") é tratada como vazia
function textoValido(texto) {
    const t = String(texto ?? "").trim();
    return /[\p{L}\p{N}]/u.test(t) ? t : "";
}

function renderizarItem(cliente, indice) {
    const fantasia = textoValido(cliente.apelido);
    const razao = textoValido(cliente.nome);
    const titulo = fantasia || razao;
    const subtitulo = fantasia && razao && fantasia !== razao ? razao : "";
    const cidade = [cliente.cidade, cliente.estado].filter(Boolean).join(" - ");

    const detalhes = [];
    if (cliente.doc) detalhes.push(`<span><i class="far fa-id-card"></i> ${escapar(formatarDocumento(cliente.doc))}</span>`);
    if (cidade) detalhes.push(`<span><i class="fas fa-map-marker-alt"></i> ${escapar(cidade)}</span>`);
    if (telefoneValido(cliente.telefone)) detalhes.push(`<span><i class="fas fa-phone-alt"></i> ${escapar(cliente.telefone)}</span>`);

    return `
        <li class="busca-cliente-item" role="option" id="busca_cliente_opcao_${indice}" data-indice="${indice}" aria-selected="false">
            <div class="busca-cliente-dados">
                <div class="busca-cliente-titulo">${escapar(titulo)}</div>
                ${subtitulo ? `<div class="busca-cliente-razao">${escapar(subtitulo)}</div>` : ""}
                <div class="busca-cliente-detalhes">${detalhes.join("")}</div>
            </div>
            <div class="busca-cliente-acoes">
                <span class="busca-cliente-codigo">Cód. ${escapar(cliente.codigo)}</span>
                <button type="button" class="btn btn-sm btn-light btn-edit-cliente" data-id="${escapar(cliente.codigo)}" title="Alterar cadastro do cliente" aria-label="Alterar cadastro de ${escapar(titulo)}">
                    <i class="fas fa-pen"></i>
                </button>
            </div>
        </li>`;
}

export function criarBuscaCliente({ onSelecionar }) {
    const $modal = $("#modal-cliente");
    const $input = $("#busca_cliente_texto");
    const $limpar = $("#busca_cliente_limpar");
    const $lista = $("#lista_busca_cliente");
    const $info = $("#busca_cliente_info");
    const $mais = $("#busca_cliente_mais");

    let clientes = [];
    let total = 0;
    let ultimaRequisicao = 0;
    let temporizador = null;
    let indiceAtivo = -1;

    function marcarAtivo(indice, rolar = true) {
        const $itens = $lista.children(".busca-cliente-item");
        if ($itens.length === 0) return;
        indiceAtivo = Math.max(0, Math.min(indice, $itens.length - 1));
        $itens.removeClass("ativo").attr("aria-selected", "false");
        const $atual = $itens.eq(indiceAtivo).addClass("ativo").attr("aria-selected", "true");
        $input.attr("aria-activedescendant", $atual.attr("id"));
        if (rolar) $atual[0].scrollIntoView({ block: "nearest" });
    }

    function atualizarInfo(termo) {
        const qtd = total.toLocaleString("pt-BR");
        if (termo) {
            $info.text(total === 1 ? `1 cliente encontrado para "${termo}"` : `${qtd} clientes encontrados para "${termo}"`);
        } else {
            $info.text(total === 1 ? "1 cliente" : `${qtd} clientes · mais recentes primeiro`);
        }
        $mais.prop("hidden", clientes.length >= total);
    }

    async function carregar(reiniciar) {
        const termo = $input.val().trim();
        const requisicao = ++ultimaRequisicao;

        if (reiniciar) {
            clientes = [];
            indiceAtivo = -1;
            $input.removeAttr("aria-activedescendant");
            $lista.html('<li class="busca-cliente-status"><span class="spinner-border spinner-border-sm text-primary mr-2" role="status"></span>Buscando clientes...</li>');
            $mais.prop("hidden", true);
        } else {
            $mais.prop("disabled", true).text("Carregando...");
        }

        let resposta = null;
        try {
            resposta = await api_get("/cliente/", {
                offset: clientes.length,
                limit: POR_PAGINA,
                texto: termo,
                ativo: "S",
                vendedor_id: window.userId,
                // Sem busca: mais recentes primeiro (clientes novos costumam ser os orçados). Com busca: ordem alfabética
                ordem: JSON.stringify([termo ? { campo: "apelido", ordem: "asc" } : { campo: "codigo", ordem: "desc" }]),
            });
        } catch (e) {
            resposta = null;
        }

        // Ignora respostas antigas quando o usuário já digitou outra busca
        if (requisicao !== ultimaRequisicao) return;

        $mais.prop("disabled", false).text("Carregar mais clientes");

        if (!resposta || !Array.isArray(resposta.data)) {
            $lista.html('<li class="busca-cliente-status text-danger">Não foi possível buscar os clientes. Verifique a conexão e tente de novo.</li>');
            $info.text("");
            return;
        }

        const inicio = clientes.length;
        clientes = clientes.concat(resposta.data);
        total = parseInt(resposta.total, 10) || clientes.length;

        if (clientes.length === 0) {
            $lista.html(`<li class="busca-cliente-status">Nenhum cliente encontrado${termo ? ` para "<strong>${escapar(termo)}</strong>"` : ""}.<br><small>Busque por nome, fantasia, CNPJ/CPF, cidade ou código.</small></li>`);
        } else if (reiniciar) {
            $lista.html(clientes.map(renderizarItem).join(""));
        } else {
            $lista.append(resposta.data.map((c, i) => renderizarItem(c, inicio + i)).join(""));
        }

        atualizarInfo(termo);
        if (reiniciar && clientes.length > 0) marcarAtivo(0, false);
    }

    function selecionar(indice) {
        const cliente = clientes[indice];
        if (!cliente) return;
        $modal.modal("hide");
        onSelecionar(cliente);
    }

    $input.on("input", () => {
        $limpar.prop("hidden", $input.val() === "");
        clearTimeout(temporizador);
        temporizador = setTimeout(() => carregar(true), 300);
    });

    $input.on("keydown", (e) => {
        if (e.key === "ArrowDown") {
            e.preventDefault();
            marcarAtivo(indiceAtivo + 1);
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            marcarAtivo(indiceAtivo - 1);
        } else if (e.key === "Enter") {
            e.preventDefault();
            if (indiceAtivo >= 0) selecionar(indiceAtivo);
        }
    });

    $limpar.on("click", () => {
        $input.val("").trigger("input").trigger("focus");
    });

    $lista.on("click", ".busca-cliente-item", function (e) {
        if ($(e.target).closest(".btn-edit-cliente").length) return;
        selecionar(parseInt($(this).data("indice"), 10));
    });

    $mais.on("click", () => carregar(false));

    $modal.on("shown.bs.modal", () => $input.trigger("focus"));

    return {
        abrir() {
            $input.val("");
            $limpar.prop("hidden", true);
            $modal.modal("show");
            carregar(true);
        },
    };
}
