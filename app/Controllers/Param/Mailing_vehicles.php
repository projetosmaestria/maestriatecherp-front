<?php

namespace App\Controllers\Param;

/** Parâmetros > Mala direta de veículos (SAX desktop: Utilitários > Etiquetas > 318 - Veículos, TForm_EtiqVeiculos). */
class Mailing_vehicles extends Mailing_base
{
    protected const PERMISSAO = '318.01';
    protected const TITULO = 'Mala direta de veículos';
    protected const PAGINA = 'mailing_vehicles';
    protected const ROTA = 'veiculos';
    protected const FILTROS = ['texto', 'vendedor', 'cliente', 'atividade', 'cliente_de', 'cliente_ate', 'pessoa', 'ativo', 'cidade', 'estado', 'combustivel', 'ordem'];
    protected const CABECALHO = ['Código', 'Placa', 'Modelo', 'Marca', 'Ano', 'Combustível', 'Frota', 'Cód. cliente', 'Cliente', 'Nome fantasia',
        'CPF/CNPJ', 'Endereço', 'Bairro', 'CEP', 'Cidade', 'Telefone', 'Cliente ativo'];
    protected const COLUNAS_TEXTO = [5, 7, 11, 14, 16];

    protected function linhaDaPlanilha(object $v): array
    {
        return [
            (int) $v->codigo, $v->placa, $v->modelo, $v->marca, $v->ano, $v->combustivel, $v->frota, (int) $v->cliente, $v->nome, $v->apelido,
            $v->documento, $v->endereco, $v->bairro, $v->cep, $v->cidade_uf, $v->telefone, $this->simNao($v->cliente_ativo),
        ];
    }
}
