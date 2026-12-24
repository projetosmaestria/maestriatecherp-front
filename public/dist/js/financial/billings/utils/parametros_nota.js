import { api_get } from "../../../helpers/api/get.js";
import { escapar } from "../../../helpers/modal_busca.js";

/*
 * Parâmetros do sistema na nota de entrada (api/docs/nota_entrada/09_parametros.md): busca de setor só da empresa da nota,
 * soma do produto repetido e o código do produto mostrado nos itens. Sem a resposta da API valem os padrões abaixo.
 */

const ROTULOS = { 1: "Nº fabricante", 2: "Nº original", 3: "Outro código" };
let regras = { agrupar_repetido: false, setor_da_empresa: false, codigo_produto: 0 };
const codigos = new Map(); // produto -> código escolhido no parâmetro ("" = produto sem esse código)
let buscando = false;

const carregadas = api_get("/faturamentos/entrada/parametros", {})
    .then((r) => { if (r && r.codigo_produto !== undefined) regras = r; })
    .catch(() => {});

/** Empresa que filtra a busca de setor: a da nota só com o parâmetro "Setor de estoque só da empresa". */
export const empresaDoSetor = () => (regras.setor_da_empresa ? $("#filial_id").val() : "");

/* ------------------------------------------------------------------ código do produto nos itens */

/** Linha com o código escolhido no parâmetro, abaixo da descrição. */
export const linhaCodigo = (p) => {
    const codigo = regras.codigo_produto ? codigos.get(String(p.id)) : "";
    return codigo ? `<div class="grid-subtitulo">${ROTULOS[regras.codigo_produto]}: ${escapar(codigo)}</div>` : "";
};

/** Busca os códigos que ainda faltam e chama aoCarregar só quando chegou algum. */
export async function carregarCodigos(itens, aoCarregar) {
    await carregadas;
    if (!regras.codigo_produto || buscando) return;
    const faltam = [...new Set(itens.map((p) => String(p.id)))].filter((id) => /^\d+$/.test(id) && !codigos.has(id)).slice(0, 200);
    if (!faltam.length) return;
    buscando = true;
    const r = await api_get("/faturamentos/entrada/codigos", { produtos: faltam.join(",") }).catch(() => null);
    buscando = false;
    const achados = (r && r.codigos) || {};
    faltam.forEach((id) => codigos.set(id, achados[id] || ""));
    if (faltam.some((id) => codigos.get(id)) || itens.length > faltam.length) aoCarregar();
}

/* ------------------------------------------------------------------ produto repetido */

const livre = (p) => !p.xml && !p.pedido && !p.origem;

/**
 * Parâmetro "Agrupar produto repetido": soma a quantidade na linha que já existe, que mantém o preço, como no desktop.
 * Só na mesma unidade e fora de item de XML, de pedido ou de nota de origem. Devolve true quando somou.
 */
export function somarRepetido(existente, novo) {
    if (!regras.agrupar_repetido || !livre(existente) || !livre(novo) || String(existente.unidade_id || "") !== String(novo.unidade_id || "")) return false;
    existente.quantidade = Math.round((existente.quantidade + novo.quantidade) * 1e7) / 1e7;
    if (existente.descontoTipo === "valor" && novo.descontoTipo === "valor") existente.descontoValor = Math.round((existente.descontoValor + novo.descontoValor) * 100) / 100;
    return true;
}

/* ------------------------------------------------------------------ data de entrada */

/** Data de entrada para salvar: sem a 032.03 o campo é só leitura e a API grava a de hoje. */
export const dataEntradaParaSalvar = () => ($("#data_entrada").prop("readonly") ? undefined : $("#data_entrada").val() || undefined);

/** Problema da data de entrada ('' quando está certa); a API confere de novo. */
export function problemaDataEntrada() {
    const entrada = dataEntradaParaSalvar();
    if ($("#data_entrada").prop("readonly")) return "";
    if (!entrada) return "Informe a data de entrada";
    if (entrada > $("#data_entrada").attr("max")) return "A data de entrada não pode ser maior que a data de hoje";
    if ($("#data_emissao").val() && entrada < $("#data_emissao").val()) return "A data de entrada não pode ser menor que a data de emissão";
    return "";
}
