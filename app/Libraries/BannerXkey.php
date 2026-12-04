<?php

namespace App\Libraries;

/**
 * Banner de divulgação da MaestriaTech na tela inicial (modulos/novo).
 *
 * Configuração sem programar: o arquivo writable/banner_xkey.json (lista "banners"; vale o primeiro dentro do
 * período). Campos de cada banner:
 *   id            identificador (o "fechar" do usuário vale por banner; troque o id para mostrar de novo a todos)
 *   ativo         true/false
 *   selo          etiqueta curta acima do título (ex.: "Novidade")
 *   titulo, texto o que aparece no banner
 *   imagem        endereço da imagem (https://... ou caminho a partir de public/); sem imagem, mostra o ícone
 *   icone         ícone Font Awesome (ex.: "fa-credit-card")
 *   botao_texto, botao_link   botão de ação (link externo abre em outra aba)
 *   inicio, fim   período de exibição (AAAA-MM-DD; vazio = sem limite)
 *   cor           cor de fundo (#RRGGBB)
 *   ocultar_dias  por quantos dias o banner some quando o usuário fecha (padrão 7)
 * Sem arquivo, com JSON inválido ou fora do período, a tela fica sem banner.
 */
class BannerXkey
{
    public static function arquivo(): string
    {
        return WRITEPATH . 'banner_xkey.json';
    }

    public static function atual(): ?array
    {
        $arquivo = self::arquivo();
        if (!is_file($arquivo)) {
            return null;
        }
        $dados = json_decode((string) file_get_contents($arquivo), true);
        if (!is_array($dados)) {
            log_message('error', 'BannerXkey: JSON inválido em ' . $arquivo);
            return null;
        }
        $hoje = date('Y-m-d');
        foreach ((array) ($dados['banners'] ?? []) as $b) {
            if (!is_array($b) || empty($b['ativo']) || trim((string) ($b['titulo'] ?? '')) === '') {
                continue;
            }
            $inicio = (string) ($b['inicio'] ?? '');
            $fim = (string) ($b['fim'] ?? '');
            if (($inicio !== '' && $hoje < $inicio) || ($fim !== '' && $hoje > $fim)) {
                continue;
            }
            $cor = preg_match('/^#[0-9a-f]{6}$/i', (string) ($b['cor'] ?? '')) ? $b['cor'] : '#1e1d3f';
            $imagem = trim((string) ($b['imagem'] ?? ''));
            if ($imagem !== '' && !preg_match('#^https?://#i', $imagem)) {
                $imagem = base_url(ltrim($imagem, '/'));
            }
            $link = trim((string) ($b['botao_link'] ?? ''));
            if ($link !== '' && !preg_match('#^https?://#i', $link)) {
                $link = base_url(ltrim($link, '/'));
            }
            return [
                'id'           => preg_replace('/[^a-z0-9_-]/i', '', (string) ($b['id'] ?? 'banner')) ?: 'banner',
                'selo'         => (string) ($b['selo'] ?? ''),
                'titulo'       => (string) $b['titulo'],
                'texto'        => (string) ($b['texto'] ?? ''),
                'imagem'       => $imagem,
                'icone'        => preg_match('/^fa-[a-z0-9-]+$/', (string) ($b['icone'] ?? '')) ? $b['icone'] : 'fa-bullhorn',
                'botao_texto'  => (string) ($b['botao_texto'] ?? ''),
                'botao_link'   => $link,
                'externo'      => $link !== '' && strpos($link, rtrim(base_url(), '/')) !== 0,
                'cor'          => $cor,
                'escuro'       => self::escuro($cor),
                'ocultar_dias' => max(1, (int) ($b['ocultar_dias'] ?? 7)),
            ];
        }
        return null;
    }

    /** Cor de fundo escura pede texto claro */
    private static function escuro(string $cor): bool
    {
        [$r, $g, $b] = sscanf($cor, '#%02x%02x%02x');
        return (0.299 * $r + 0.587 * $g + 0.114 * $b) < 150;
    }
}
