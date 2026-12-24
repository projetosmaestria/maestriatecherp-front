import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { Transmitir } from "./transmitir.js";
import { abrirGeracaoEtiquetas } from "../../helpers/etiquetas.js";
import { SITUACOES_NFE } from "./utils/listagem.js";
import { lerExif } from "../../helpers/exif.js";
import { itensMenu, lembrar, ligarAcoesFaturamento } from "./utils/acoes.js";
import { alterarCfopItem, alterarCustoItem, abrirDestino } from "./utils/alteracoes.js";
import { carregarComposicao, botaoComposicao, abrirComposicao } from "./utils/composicao.js";
import { atualizarSysnf, ligarSysnf } from "./utils/sysnf.js";
import { textoRastro } from "./utils/rastreabilidade_nfe.js";
import { textoVeiculo, verDadosVeiculo } from "./utils/dados_veiculo_nfe.js";
import { corpoComposicao } from "./utils/composicao_produto.js";
import { janela } from "../../helpers/acoes_registro.js";

/*
 * Financeiro > Gerenciador de faturamentos > visualização: cabeçalho, itens, resumo, parcelas com a
 * aprovação do pagamento (115.16), fotos enviadas pelo aplicativo (032.01 para incluir/remover em nota
 * de entrada), confirmações por WhatsApp e histórico (cad_nf). Contrato: api/docs/faturamento_app_whatsapp.md.
 */

const urlBase = () => window.base_url || "";
let nota = null;
let fotos = [];
let fotoAberta = -1;
const urlsFotos = new Map(); // id da foto -> objectURL da imagem (carregada com os headers da API)
const metasFotos = new Map(); // id da foto -> metadados EXIF (data/hora, localização, aparelho) ou null

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");

function data(d) {
    const texto = String(d || "").slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(texto) && texto > "1900-01-01" ? texto.split("-").reverse().join("/") : "";
}

function dataHora(d) {
    const [dia, hora = ""] = String(d || "").replace("T", " ").split(" ");
    const texto = data(dia);
    return texto ? `${texto}${hora ? " " + hora.slice(0, 5) : ""}` : "";
}

function moeda(valor) {
    return (parseFloat(valor) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function numero(valor, casas = 2) {
    const n = parseFloat(valor) || 0;
    return n.toLocaleString("pt-BR", { minimumFractionDigits: Number.isInteger(n) ? 0 : Math.min(casas, 4), maximumFractionDigits: 4 });
}

function tamanho(bytes) {
    const n = parseInt(bytes, 10) || 0;
    return n >= 1048576 ? `${(n / 1048576).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
}

function hoje() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const ehEntrada = () => nota && nota.transacao_info && nota.transacao_info.ent_sai === "E";

// Headers da API sem o Content-Type (multipart e download)
function headersApi() {
    return { "token-api-sax": headers["token-api-sax"], "x-access-token": headers["x-access-token"] };
}

// ---------- Cabeçalho ----------

function preencherCabecalho(n) {
    const t = n.transacao_info || {};
    const situacao = SITUACOES_NFE[n.situacao_nfe] || { texto: n.situacao_nfe || "—", cor: "light border" };
    const tipo = t.ent_sai === "E" ? '<span class="badge badge-primary">Entrada</span>' : t.ent_sai === "S" ? '<span class="badge badge-danger">Saída</span>' : "";

    $("#titulo_nota").text(`nº ${n.numero_nf}`);
    $("#subtitulo_nota").text(`Código ${n.codigo}${t.nome ? " · " + t.nome : ""}`);
    $("#selos_nota").html(`${tipo} <span class="badge badge-${situacao.cor}">NF-e: ${escapar(situacao.texto)}</span>`);
    document.title = `Faturamento nº ${n.numero_nf}`;

    const p = n.cli_for === "F" ? n.fornecedor : n.cliente;
    $("#rotulo_pessoa").text(n.cli_for === "F" ? "Fornecedor" : "Cliente");
    if (p) {
        const fantasia = textoValido(n.cli_for === "F" ? p.nome_fantasia : p.apelido);
        const razao = textoValido(n.cli_for === "F" ? p.razao_social : p.nome);
        const documento = n.cli_for === "F" ? p.cnpj : p.doc;
        const cidade = [n.cidade_cli_for || p.cidade, n.estado_cli_for || p.estado].filter(Boolean).join(" - ");
        const telefone = [p.celular, p.telefone].map((x) => String(x || "").trim()).find((x) => x.replace(/\D/g, "").length >= 10) || "";
        const link = n.cli_for === "F" ? `${urlBase()}/general/providers/view/${p.codigo}` : `${urlBase()}/general/clients/view/${p.codigo}`;
        $("#pessoa_nome").html(`<a href="${link}">${escapar(fantasia || razao)}</a> <small class="text-muted">cód. ${escapar(p.codigo)}</small>`);
        $("#pessoa_detalhes").html([fantasia && razao && fantasia !== razao ? razao : "", documento, cidade, telefone].filter(Boolean).map(escapar).join(" · "));
        if (n.cli_for === "F" && textoValido(p.chave_pix)) {
            $("#pessoa_pix_texto").text(p.chave_pix);
            $("#pessoa_pix").removeClass("d-none");
        }
    } else {
        $("#pessoa_nome").text(n.codigo_cli_for ? `Código ${n.codigo_cli_for}` : "—");
    }

    $("#nota_empresa").text(n.filial);
    $("#nota_serie").text(`${n.serie && n.serie.nome ? n.serie.nome : ""} / ${n.numero_nf}`);
    $("#nota_data").text(dataHora(`${n.dt_saida_entrada} ${n.hora_saida_entrada || ""}`.trim()));
    $("#nota_transacao").text(t.nome ? `${t.codigo} - ${t.nome}` : n.transacao || "");
    $("#nota_emissao").text(data(n.data_emissao) || "—");
    $("#nota_situacao").html(`<span class="badge badge-${situacao.cor}">${escapar(situacao.texto)}</span>`);
    $("#nota_total").text(moeda(n.total_nf));
    const obs = String(n.observacoes || "").trim();
    $("#nota_observacoes").text(obs);
    $("#bloco_observacoes").toggleClass("d-none", !obs);

    $("#btn_transmitir").toggleClass("d-none", n.situacao_nfe !== "N");
}

// ---------- Itens e resumo ----------

// Quantidade na unidade do documento (como na nota) e, quando a unidade tem fator, a quantidade na unidade base
function quantidadeItem(i) {
    const base = parseFloat(i.fator) && parseFloat(i.fator) !== 1 && i.unidade_base
        ? `<div class="grid-subtitulo" title="Quantidade na unidade base do produto (fator ${numero(i.fator, 4)})">= ${numero(i.quantidade_base, 4)} ${escapar(i.unidade_base)}</div>` : "";
    return `${numero(i.quantidade, 4)}${i.unidade ? " " + escapar(i.unidade) : ""}${base}`;
}

// Lotes/séries do item (033.14; sem a permissão a API devolve lotes: null e o aviso em lotes_bloqueado)
function lotesItem(i) {
    if (!Array.isArray(i.lotes) || !i.lotes.length) return i.lotes === null ? '<div class="grid-subtitulo"><i class="fas fa-lock" aria-hidden="true"></i> lotes/séries</div>' : "";
    return `<div class="grid-subtitulo">${i.lotes.map((l) => [l.lote ? `lote ${escapar(l.lote)}` : "", l.serie ? `série ${escapar(l.serie)}` : "",
        l.validade ? `val. ${data(l.validade)}` : "", `${numero(l.quantidade, 4)}`].filter(Boolean).join(" ")).join(" · ")}</div>`;
}

// Menu do item: CFOP (033.15 produto / 033.16 serviço) e custo (033.16); bloqueados na API com a NF-e autorizada
function menuItem(tipo, i) {
    return `<div class="btn-group">
        <button type="button" class="btn btn-sm btn-light border dropdown-toggle" data-toggle="dropdown" data-boundary="window" aria-expanded="false" title="Ações do item"><span class="sr-only">Ações do item</span></button>
        <div class="dropdown-menu dropdown-menu-right">
            <a class="dropdown-item rf-item" href="#" data-acao="cfop" data-tipo="${tipo}" data-item="${escapar(i.item)}"><i class="fas fa-exchange-alt fa-fw mr-2 text-muted"></i>Alterar o CFOP</a>
            <a class="dropdown-item rf-item" href="#" data-acao="custo" data-tipo="${tipo}" data-item="${escapar(i.item)}"><i class="fas fa-coins fa-fw mr-2 text-muted"></i>Alterar o custo</a>
            ${i.composicao && i.composicao.length ? `<a class="dropdown-item rf-item" href="#" data-acao="composicao" data-tipo="${tipo}" data-item="${escapar(i.item)}"><i class="fas fa-sitemap fa-fw mr-2 text-muted"></i>Composição do produto</a>` : ""}
            ${i.dados_veiculo ? `<a class="dropdown-item rf-item" href="#" data-acao="dados_veiculo" data-tipo="${tipo}" data-item="${escapar(i.item)}"><i class="fas fa-car fa-fw mr-2 text-muted"></i>Dados do veículo</a>` : ""}
        </div></div>`;
}

function preencherItens(itens) {
    const lista = Array.isArray(itens) ? itens : [];
    $("#itens_total").text(lista.length ? `· ${lista.length} ${lista.length === 1 ? "item" : "itens"}` : "");
    $("#tabela_itens tbody").html(lista.length ? lista.map((i) => `
        <tr>
            <td class="grid-numero">${escapar(i.item)}</td>
            <td><div class="grid-titulo">${escapar(i.descricao || "Produto " + i.produto_id)}</div><div class="grid-subtitulo">cód. ${escapar(i.produto_id)}${i.unidade ? " · " + escapar(i.unidade) : ""}${i.setor ? ` · <span title="Setor de estoque"><i class="fas fa-warehouse" aria-hidden="true"></i> setor ${escapar(i.setor)}${i.setor_nome ? " · " + escapar(i.setor_nome) : ""}</span>` : ""}<span class="d-sm-none"> · ${numero(i.quantidade)} × ${moeda(i.valor_unitario)}</span></div>${lotesItem(i)}${i.rastreabilidade ? `<div class="grid-subtitulo"><i class="fas fa-route" aria-hidden="true"></i> Rastreabilidade da NF-e: ${escapar(textoRastro(i.rastreabilidade))}</div>` : ""}${i.dados_veiculo ? `<div class="grid-subtitulo"><i class="fas fa-car" aria-hidden="true"></i> ${escapar(textoVeiculo(i.dados_veiculo))}</div>` : ""}</td>
            <td class="grid-numero d-none d-md-table-cell">${escapar(i.cfop || "")}</td>
            <td class="text-right grid-numero">${quantidadeItem(i)}</td>
            <td class="text-right grid-numero d-none d-sm-table-cell">${moeda(i.valor_unitario)}</td>
            <td class="text-right grid-numero d-none d-md-table-cell">${parseFloat(i.valor_desconto) ? moeda(i.valor_desconto) : "—"}</td>
            <td class="text-right grid-numero font-weight-bold">${moeda(i.total)}</td>
            <td class="text-right">${menuItem("P", i)}</td>
        </tr>`).join("") : '<tr><td colspan="8" class="text-muted text-center">Nenhum item lançado nesta nota.</td></tr>');
    const aviso = nota && nota.lotes_bloqueado;
    $("#aviso_lotes").toggleClass("d-none", !aviso).html(aviso || "");
}

function preencherServicos(servicos) {
    const lista = Array.isArray(servicos) ? servicos : [];
    $("#card_servicos").toggleClass("d-none", !lista.length);
    $("#servicos_total").text(lista.length ? `· ${lista.length}` : "");
    $("#tabela_servicos tbody").html(lista.map((i) => `
        <tr>
            <td class="grid-numero">${escapar(i.item)}</td>
            <td><div class="grid-titulo">${escapar(i.descricao)}</div>${i.complemento ? `<div class="grid-subtitulo">${escapar(i.complemento)}</div>` : ""}</td>
            <td class="grid-numero d-none d-md-table-cell">${escapar(i.cfop || "")}</td>
            <td class="text-right grid-numero">${numero(i.quantidade, 4)}</td>
            <td class="text-right grid-numero d-none d-sm-table-cell">${moeda(i.valor_unitario)}</td>
            <td class="text-right grid-numero font-weight-bold">${moeda(i.total)}</td>
            <td class="text-right">${menuItem("S", i)}</td>
        </tr>`).join(""));
}

function preencherResumo(n) {
    const linhas = [
        ["Produtos", n.total_produtos],
        ["Serviços", n.total_servicos],
        ["Desconto em produtos", n.desc_prod, true],
        ["Desconto em serviços", n.desc_serv, true],
        ["Frete", n.valor_frete],
        ["Base do ICMS", n.base_icms],
        ["ICMS", n.valor_icms],
    ].filter(([, valor], i) => i < 1 || parseFloat(valor));
    const fretes = { S: "Sem frete", C: "Por conta do emitente", F: "Por conta do destinatário", T: "Por conta de terceiros", R: "Próprio do remetente", D: "Próprio do destinatário" };

    $("#tabela_resumo tbody").html(
        linhas.map(([rotulo, valor, negativo]) => `<tr data-rotulo="${rotulo}"><th class="font-weight-normal">${rotulo}</th><td class="text-right grid-numero">${negativo ? "− " : ""}${moeda(valor)}</td></tr>`).join("") +
        (n.frete ? `<tr><th class="font-weight-normal">Modalidade do frete</th><td class="text-right">${escapar(fretes[n.frete] || n.frete)}</td></tr>` : "") +
        `<tr><th>Total da nota</th><td class="text-right grid-numero font-weight-bold">${moeda(n.total_nf)}</td></tr>`
    );
}

// ---------- Parcelas ----------

function situacaoParcela(p) {
    if (parseFloat(p.valor_pago) > 0 || data(p.data_pagamento)) return { texto: `Pago${data(p.data_pagamento) ? " em " + data(p.data_pagamento) : ""}`, cor: "success" };
    const venc = String(p.vencimento || "").slice(0, 10);
    if (venc && venc < hoje()) return { texto: "Vencido", cor: "danger" };
    if (venc === hoje()) return { texto: "Vence hoje", cor: "warning" };
    return { texto: "A vencer", cor: "light border" };
}

function blocoAprovacao(p) {
    if (!ehEntrada()) return "";
    const aviso = avisoPermissao("aprovar");
    const atributos = aviso ? `data-sem-permissao="${escapar(aviso)}"` : `data-codigo="${p.codigo}" data-aprovar="${p.aprovado ? 0 : 1}"`;
    const pago = parseFloat(p.valor_pago) > 0 || data(p.data_pagamento);
    const texto = p.aprovado
        ? `<span class="badge badge-success"><i class="fas fa-check mr-1"></i>Aprovado</span> <span class="grid-subtitulo">${p.aprovador ? "por " + escapar(p.aprovador.nome || p.aprovador.codigo) : ""}${p.data_aprovacao ? " em " + escapar(dataHora(p.data_aprovacao)) : ""}</span>`
        : '<span class="badge badge-warning">Aguardando aprovação</span>';
    const botao = p.aprovado
        ? (pago ? "" : `<button type="button" class="btn btn-sm btn-outline-secondary btn-aprovacao" ${atributos}>Retirar aprovação</button>`)
        : `<button type="button" class="btn btn-sm btn-success btn-aprovacao" ${atributos}><i class="fas fa-check mr-1"></i>Aprovar</button>`;
    return `<div class="d-flex flex-wrap align-items-center mt-2" style="gap:.5rem">${texto}${botao}</div>`;
}

function preencherParcelas(parcelas) {
    const lista = Array.isArray(parcelas) ? parcelas : [];
    const entrada = ehEntrada();
    $("#titulo_parcelas").text(entrada ? "Parcelas a pagar" : "Parcelas a receber");
    if (!lista.length) {
        const gera = nota.transacao_info && nota.transacao_info.gera_financeiro === "S";
        $("#lista_parcelas").html(`<p class="text-muted mb-0">${gera ? "Nenhuma parcela lançada para esta nota." : "A transação desta nota não gera financeiro, por isso não há parcelas."}</p>`);
        return;
    }
    const tela = entrada ? "financial/payments/view/" : "financial/receipts/view/";
    $("#lista_parcelas").html(`<div class="lista-editavel">${lista.map((p) => {
        const s = situacaoParcela(p);
        return `
            <div class="item-editavel pb-2">
                <div class="d-flex flex-wrap justify-content-between align-items-start" style="gap:.5rem">
                    <div>
                        <div class="grid-titulo">Parcela ${escapar(p.parcela)}${lista.length > 1 ? "/" + lista.length : ""} · <span class="grid-numero">${moeda(p.valor)}</span></div>
                        <div class="grid-subtitulo">Vencimento ${data(p.vencimento)} · doc. ${escapar(p.documento)} · título ${escapar(p.codigo)}</div>
                        ${p.agrup_destino ? `<div class="grid-subtitulo">Agrupada em outro título · <a href="#" class="rf-destino" data-agrup="${escapar(p.agrup_destino)}">ver o destino</a></div>` : ""}
                    </div>
                    <div class="text-right">
                        <span class="badge badge-${s.cor}">${s.texto}</span>
                        <a class="btn btn-sm btn-light border ml-1" href="${urlBase()}/${tela}${p.codigo}">Abrir título</a>
                    </div>
                </div>
                ${blocoAprovacao(p)}
            </div>`;
    }).join("")}</div>`);
}

async function alterarAprovacao(codigo, aprovar) {
    if (!aprovar) {
        const confirmacao = await Swal.fire({
            icon: "question", title: "Retirar a aprovação?", text: "O título volta a aguardar aprovação para ser pago.",
            showCancelButton: true, confirmButtonText: "Retirar aprovação", cancelButtonText: "Cancelar",
        });
        if (!confirmacao.isConfirmed) return;
    }
    const resultado = await api_requisicao("PUT", `/contas_pagar/${codigo}/aprovacao`, { aprovado: aprovar });
    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível alterar a aprovação");
        return;
    }
    toastr["success"](aprovar ? "Pagamento aprovado." : "Aprovação retirada.");
    carregar();
}

// ---------- WhatsApp ----------

function preencherWhatsapp(envios) {
    const lista = Array.isArray(envios) ? envios : [];
    $("#card_whatsapp").toggleClass("d-none", !lista.length);
    const cores = { APROVADO: "success", ENVIADO: "info", RESPONDIDO: "warning", RECUSADO: "danger", FALHA: "danger", EXPIRADO: "secondary" };
    const textos = { APROVADO: "Aprovado pelo fornecedor", ENVIADO: "Enviado, aguardando resposta", RESPONDIDO: "Respondido (sem confirmação)", RECUSADO: "Recusado", FALHA: "Falha no envio", EXPIRADO: "Expirado" };
    $("#lista_whatsapp").html(lista.map((w) => `
        <div class="historico-item">
            <div class="historico-cabecalho">
                <span class="badge badge-${cores[w.status] || "secondary"}">${escapar(textos[w.status] || w.status)}</span>
                <strong>${escapar(dataHora(w.data_envio))}</strong>
                <span class="grid-numero">${escapar(w.telefone || "")}</span>
            </div>
            ${w.resposta ? `<div class="grid-subtitulo">Resposta${w.data_resposta ? " em " + escapar(dataHora(w.data_resposta)) : ""}: "${escapar(w.resposta)}"</div>` : ""}
            ${w.erro ? `<div class="grid-subtitulo text-danger">${escapar(w.erro)}</div>` : ""}
        </div>`).join(""));
}

// ---------- Fotos ----------

async function urlFoto(foto) {
    if (urlsFotos.has(foto.id)) return urlsFotos.get(foto.id);
    const resposta = await fetch(api_url + foto.url, { headers: headersApi() });
    if (!resposta.ok) throw new Error("HTTP " + resposta.status);
    const blob = await resposta.blob();
    metasFotos.set(foto.id, await lerExif(blob));
    const url = URL.createObjectURL(blob);
    urlsFotos.set(foto.id, url);
    return url;
}

/** Data/hora e local gravados pelo aparelho na foto (EXIF), quando existem. */
function textoExif(meta, comMapa) {
    if (!meta) return "";
    const partes = [];
    if (meta.data) partes.push(`<span title="Data e hora gravadas pelo aparelho na foto"><i class="far fa-clock mr-1"></i>Tirada em ${escapar(data(meta.data))}${meta.hora ? " às " + escapar(meta.hora.slice(0, 5)) : ""}</span>`);
    if (meta.latitude !== null) {
        const coord = `${meta.latitude.toFixed(6)}, ${meta.longitude.toFixed(6)}`;
        partes.push(comMapa
            ? `<a href="https://www.google.com/maps?q=${meta.latitude},${meta.longitude}" target="_blank" rel="noopener" title="Abrir o local no mapa"><i class="fas fa-map-marker-alt mr-1"></i>${coord}</a>`
            : `<span title="Localização gravada na foto"><i class="fas fa-map-marker-alt mr-1"></i>${coord}</span>`);
    }
    if (comMapa && meta.aparelho) partes.push(`<span title="Aparelho"><i class="fas fa-mobile-alt mr-1"></i>${escapar(meta.aparelho)}</span>`);
    return partes.join(" · ");
}

function mostrarExifModal(f) {
    const meta = metasFotos.get(f.id);
    const html = metasFotos.has(f.id)
        ? (textoExif(meta, true) || '<span class="text-muted">A foto não traz data, hora nem localização gravadas pelo aparelho.</span>')
        : "";
    $("#modal_foto_exif").html(html);
}

function podeAlterarFotos() {
    return ehEntrada() ? avisoPermissao("fotos") : "";
}

function preencherFotos(lista) {
    fotos = Array.isArray(lista) ? lista : [];
    $("#fotos_total").text(fotos.length ? `· ${fotos.length}` : "");
    $("#fotos_vazio").toggleClass("d-none", fotos.length > 0);
    $("#galeria_fotos").html(fotos.map((f, i) => `
        <figure class="foto-produto" data-indice="${i}">
            <a href="#" class="foto-abrir d-block" data-indice="${i}" title="Ampliar">
                <img src="" alt="${escapar(f.nome)}" data-foto="${f.id}" loading="lazy">
            </a>
            <figcaption>
                <div class="text-truncate" title="${escapar(f.nome)}">${escapar(f.nome)}</div>
                <div class="grid-subtitulo">${escapar(dataHora(f.data))}${f.usuario ? " · " + escapar(f.usuario) : ""}</div>
                <div class="grid-subtitulo foto-exif" data-foto="${f.id}"></div>
            </figcaption>
        </figure>`).join(""));

    fotos.forEach((f) => {
        urlFoto(f)
            .then((url) => {
                $(`#galeria_fotos img[data-foto="${f.id}"]`).attr("src", url);
                $(`#galeria_fotos .foto-exif[data-foto="${f.id}"]`).html(textoExif(metasFotos.get(f.id), false));
            })
            .catch(() => $(`#galeria_fotos img[data-foto="${f.id}"]`).replaceWith('<div class="text-muted small py-5">Imagem indisponível</div>'));
    });
}

async function abrirFoto(indice) {
    if (!fotos.length) return;
    fotoAberta = (indice + fotos.length) % fotos.length;
    const f = fotos[fotoAberta];
    $("#modal_foto_titulo").text(f.nome);
    $("#modal_foto_detalhes").text([`Foto ${fotoAberta + 1} de ${fotos.length}`, dataHora(f.data), f.usuario, tamanho(f.tamanho)].filter(Boolean).join(" · "));
    $("#modal_foto_imagem").attr({ src: "", alt: f.nome });
    $("#modal_foto_exif").html("");
    $("#modal_foto_anterior, #modal_foto_proxima").prop("disabled", fotos.length < 2);
    const aviso = podeAlterarFotos();
    $("#modal_foto_remover").attr("data-sem-permissao", aviso || null);
    $("#modal-foto").modal("show");
    try {
        $("#modal_foto_imagem").attr("src", await urlFoto(f));
        if (fotos[fotoAberta] === f) mostrarExifModal(f);
    } catch (e) {
        $("#modal_foto_detalhes").text("Não foi possível carregar a imagem agora.");
    }
}

async function baixarFoto() {
    const f = fotos[fotoAberta];
    if (!f) return;
    try {
        const resposta = await fetch(`${api_url}${f.url}?download=1`, { headers: headersApi() });
        if (!resposta.ok) throw new Error("HTTP " + resposta.status);
        const url = URL.createObjectURL(await resposta.blob());
        const link = document.createElement("a");
        link.href = url;
        link.download = f.nome || `foto-${f.id}`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (e) {
        toastr["error"]("Não foi possível baixar a foto agora. Tente novamente.");
    }
}

async function removerFoto() {
    if ($("#modal_foto_remover").attr("data-sem-permissao")) return; // aviso exibido pelo template
    const f = fotos[fotoAberta];
    if (!f) return;
    const confirmacao = await Swal.fire({
        icon: "warning", title: "Remover esta foto?", text: `"${f.nome}" será apagada do faturamento.`,
        showCancelButton: true, confirmButtonText: "Remover", cancelButtonText: "Cancelar", confirmButtonColor: "#d33",
    });
    if (!confirmacao.isConfirmed) return;

    const resultado = await api_requisicao("DELETE", `/faturamentos/${nota.codigo}/fotos/${f.id}`);
    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível remover a foto");
        return;
    }
    $("#modal-foto").modal("hide");
    urlsFotos.delete(f.id);
    preencherFotos(resultado.dados && resultado.dados.fotos);
    toastr["success"]("Foto removida.");
}

async function enviarFotos(arquivos) {
    const lista = Array.from(arquivos || []);
    if (!lista.length) return;
    const invalidos = lista.filter((a) => !["image/jpeg", "image/png"].includes(a.type) || a.size > 10 * 1024 * 1024);
    if (invalidos.length) {
        Swal.fire({ icon: "warning", title: "Fotos não enviadas", html: `Envie só imagens JPG ou PNG de até 10 MB.<br><small>${invalidos.map((a) => escapar(a.name)).join("<br>")}</small>` });
        return;
    }
    const corpo = new FormData();
    lista.forEach((a) => corpo.append("fotos", a, a.name));
    const $botao = $("#btn_adicionar_fotos").addClass("disabled").html('<span class="spinner-border spinner-border-sm mr-1"></span> Enviando...');
    try {
        const resposta = await fetch(`${api_url}/faturamentos/${nota.codigo}/fotos`, { method: "POST", headers: headersApi(), body: corpo });
        const dados = await resposta.json().catch(() => null);
        if (!resposta.ok) {
            avisarErroApi({ status: resposta.status, mensagem: (dados && dados.message) || "" }, "Não foi possível enviar as fotos");
            return;
        }
        preencherFotos(dados && dados.fotos);
        toastr["success"](lista.length === 1 ? "Foto enviada." : `${lista.length} fotos enviadas.`);
    } catch (e) {
        avisarErroApi({ status: 0 }, "Não foi possível enviar as fotos");
    } finally {
        $botao.removeClass("disabled").html('<i class="fas fa-camera mr-1"></i> Adicionar fotos');
        $("#arquivo_fotos").val("");
    }
}

// ---------- Composição de outras despesas ----------

// Linha "Outras despesas" no resumo (valor da nota) e, quando a nota tem a composição gravada, o botão "Composição"
// ao lado (só leitura). O valor e a composição vêm de GET /composicao_despesa/faturamento/:id.
let composicao = null;
async function mostrarComposicao(n) {
    composicao = null;
    const codigo = n.codigo;
    const c = await carregarComposicao(codigo);
    if (!c || !nota || nota.codigo !== codigo || !(c.outras_despesas > 0 || c.despesas.length)) return;
    composicao = c.despesas.length ? c : null;
    const linha = `<tr id="linha_outras_despesas"><th class="font-weight-normal">Outras despesas${composicao ? botaoComposicao() : ""}</th><td class="text-right grid-numero">${moeda(c.outras_despesas)}</td></tr>`;
    // Logo depois dos valores que somam na nota (produtos, serviços, descontos e frete), antes das bases de impostos
    const antes = $("#tabela_resumo tbody tr").filter((i, tr) => ["Produtos", "Serviços", "Desconto em produtos", "Desconto em serviços", "Frete"].includes(tr.dataset.rotulo)).last();
    if (antes.length) antes.after(linha); else $("#tabela_resumo tbody").prepend(linha);
}

// ---------- Carga ----------

async function carregar() {
    const resultado = await api_requisicao("GET", "/faturamentos/" + $("#id").val());
    if (!resultado.ok || !resultado.dados || !resultado.dados.codigo) {
        await avisarErroApi(resultado.status ? resultado : { status: 404, mensagem: "Faturamento não encontrado." }, "Faturamento não disponível");
        location.href = urlBase() + "/financial/billings";
        return;
    }
    nota = resultado.dados;
    preencherCabecalho(nota);
    preencherItens(nota.itens);
    preencherServicos(nota.servicos);
    preencherResumo(nota);
    mostrarComposicao(nota);
    // Mais ações da barra: as mesmas da listagem (vendedores, dados, rastreamento, XML...)
    lembrar({ ...nota, numero: nota.numero_nf, situacao_nfe: nota.situacao_nfe, tipo: nota.transacao_info && nota.transacao_info.ent_sai });
    $("#menu_mais_acoes").html(itensMenu({ ...nota, numero: nota.numero_nf, tipo: nota.transacao_info && nota.transacao_info.ent_sai }));
    preencherParcelas(nota.parcelas);
    preencherWhatsapp(nota.whatsapp);
    preencherFotos(nota.fotos);
    // Empresa que emite o documento pelo SysNF: card com a situação fiscal e as ações; uma nota rejeitada pode ser transmitida de novo
    atualizarSysnf(nota.codigo).then((fiscal) => {
        if (fiscal && fiscal.situacao === "R") $("#btn_transmitir").removeClass("d-none");
    });

    // Incluir/remover fotos de nota de entrada exige 032.01 (o aviso aparece no clique)
    const aviso = podeAlterarFotos();
    $("#btn_adicionar_fotos").attr("data-sem-permissao", aviso || null).attr("for", aviso ? null : "arquivo_fotos");

    $("#carregando_nota").addClass("d-none");
    $("#conteudo_nota").removeClass("d-none");
}

$(function () {
    carregar();
    ligarAcoesFaturamento();
    ligarSysnf();
    $(document).on("click", ".btn-composicao-despesas", (e) => {
        e.preventDefault();
        if (nota) abrirComposicao(nota.codigo, nota.numero_nf, composicao);
    });
    // Depois de uma alteração pelo Mais ações ou pelos itens, recarrega a nota (e o histórico)
    document.addEventListener("faturamento-alterado", () => carregar());

    const itemDa = (tipo, numeroItem) => {
        const lista = tipo === "S" ? nota.servicos : nota.itens;
        const i = (lista || []).find((x) => String(x.item) === String(numeroItem)) || {};
        return { ...i, item: numeroItem, tipo, descricao: i.descricao || "" };
    };
    const cfopsDaNota = () => [...(nota.itens || []), ...(nota.servicos || [])].map((x) => x.cfop);
    $("#conteudo_nota").on("click", ".rf-item", function (e) {
        e.preventDefault();
        const item = itemDa($(this).data("tipo"), $(this).data("item"));
        if ($(this).data("acao") === "composicao") {
            janela("Composição do produto", `${escapar(item.descricao)} · ${numero(item.quantidade, 4)} ${escapar(item.unidade || "")}`, "").find(".modal-body").html(corpoComposicao(item.composicao));
            return;
        }
        if ($(this).data("acao") === "dados_veiculo") return void verDadosVeiculo(item.dados_veiculo, escapar(item.descricao));
        const aoMudar = () => document.dispatchEvent(new CustomEvent("faturamento-alterado", { detail: { codigo: nota.codigo } }));
        if ($(this).data("acao") === "cfop") alterarCfopItem(nota.codigo, item, cfopsDaNota(), aoMudar);
        else alterarCustoItem(nota.codigo, item, aoMudar);
    });
    $("#lista_parcelas").on("click", ".rf-destino", function (e) {
        e.preventDefault();
        abrirDestino(nota.codigo, $(this).data("agrup"), `NF ${nota.numero_nf}`);
    });
    iniciarHistorico({ tabela: "cad_nf", registroId: $("#id").val() });

    $("#lista_parcelas").on("click", ".btn-aprovacao[data-codigo]", function () {
        alterarAprovacao($(this).data("codigo"), String($(this).data("aprovar")) === "1");
    });
    $("#galeria_fotos").on("click", ".foto-abrir", function (e) {
        e.preventDefault();
        abrirFoto(parseInt($(this).data("indice"), 10));
    });
    $("#modal_foto_anterior").on("click", () => abrirFoto(fotoAberta - 1));
    $("#modal_foto_proxima").on("click", () => abrirFoto(fotoAberta + 1));
    $("#modal_foto_baixar").on("click", baixarFoto);
    $("#modal_foto_remover").on("click", removerFoto);
    $("#modal-foto").on("keydown", (e) => {
        if (e.key === "ArrowLeft") abrirFoto(fotoAberta - 1);
        if (e.key === "ArrowRight") abrirFoto(fotoAberta + 1);
    });
    $("#arquivo_fotos").on("change", function () { enviarFotos(this.files); });

    $("#btn_transmitir").on("click", () => $("#nota_id").val(nota ? nota.codigo : ""));
    $("#transmitirButton").on("click", () => Transmitir($("#nota_id").val()));
    $("#btn_etiquetas").on("click", function () {
        if (!$(this).is("[data-sem-permissao]")) abrirGeracaoEtiquetas({ origem: "FATURAMENTO", ids: [$("#id").val()] });
    });
});
