<?php

namespace App\Libraries;

/**
 * Lista das telas de cada módulo para a busca "O que você quer fazer?" da tela inicial (modulos/novo).
 *
 * Não há uma segunda lista para manter: a fonte é o próprio menu lateral (templates/admin_sidebar.php).
 * O menu é desenhado uma vez para cada módulo (com o módulo trocado só durante o desenho) e os links são
 * lidos do HTML: título (<p>), grupo (menu pai), ícone e o aviso de permissão (data-sem-permissao de
 * bloqueio_permissao()). Uma tela nova colocada no menu entra na busca sozinha.
 *
 * As permissões vêm de acesso_usuario(), que consulta a API uma vez por requisição, então desenhar o menu
 * de todos os módulos custa uma consulta só.
 */
class MapaTelas
{
    /** Módulos com menu no Maestria ERP: id => [nome, ícone Font Awesome, o que contém] */
    public const MODULOS = [
        1  => ['Venda e Faturamento', 'fa-cash-register', 'Pedidos, orçamentos, clientes, produtos e faturamento'],
        2  => ['Compra e Estoque', 'fa-boxes', 'Orçamentos de compra, estoque, margens e lotes de montagem'],
        3  => ['Financeiro', 'fa-wallet', 'Recebimentos, pagamentos, conciliações, DRE e painéis'],
        4  => ['Contábil e Escrita', 'fa-calculator', 'Competências, lançamentos contábeis, livros e SPED'],
        5  => ['Pedagogia', 'fa-graduation-cap', 'Turmas, chamadas, avaliações, cursos e atividades extra classe'],
        6  => ['CRM', 'fa-handshake', 'Leads, oportunidades, funis, reativação de clientes e marketing'],
        // Até 28/12/2026 o CRM e o BI eram um módulo só (6 - CRM e BI); as rotas dos painéis continuam em crm/*
        self::BI => ['BI', 'fa-chart-pie', 'Painéis de vendas, clientes, produtos, estoque e financeiro'],
        7  => ['Gerenciamento de Projetos', 'fa-project-diagram', 'Projetos e acompanhamento das etapas'],
        8  => ['Imobiliária', 'fa-building', 'Imóveis, locatários, proprietários e tipos de administração'],
        9  => ['PPCP', 'fa-industry', 'Ordens de produção, apontamentos e roteiros'],
        10 => ['Editora', 'fa-book', 'Especialidades, periódicos, edições e direitos autorais'],
        11 => ['Parâmetros e Configurações', 'fa-sliders-h', 'Colaboradores, empresas, parâmetros e integrações'],
        // O 12 é de um módulo contratado à parte (Food, saxweb-modulos)
        self::SHOPPING => ['Shopping', 'fa-store', 'Boxes, clientes, locações, extras e faturamento do condomínio'],
    ];

    /** Só aparece na empresa com o módulo liberado (modulo_shopping(), como o ModuloBool do desktop) */
    public const SHOPPING = 13;

    /** BI: os painéis que ficavam no módulo 6 (CRM e BI) */
    public const BI = 14;

    private static ?array $cache = null;

    /**
     * Módulos da tela inicial: os do Maestria ERP + os contratados à parte instalados (saxweb-modulos) que a empresa tem
     * liberados (Modulos_helper.php). Sem a licença, o módulo instalado fica em naoContratados().
     * @return array<int, array{0:string, 1:string, 2:string}>
     */
    public static function modulos(): array
    {
        // Módulos contratados à parte (ex.: Food) entram antes de Parâmetros e Configurações, que fica sempre por último
        $ultimo = [11 => self::MODULOS[11]];
        $lista = array_diff_key(self::MODULOS, $ultimo);
        if (!modulo_shopping()) {
            unset($lista[self::SHOPPING]);
        }
        foreach (modulos_licenciados() as $modulo) {
            $lista[$modulo['id']] = [$modulo['rotulo'], $modulo['icone'], $modulo['descricao']];
        }
        return $lista + $ultimo;
    }

    /** Módulos contratados à parte instalados sem a licença da empresa: id => [nome, ícone] ("não contratado"). */
    public static function naoContratados(): array
    {
        $lista = [];
        foreach (modulos_instalados() as $modulo) {
            if (!modulo_licenciado($modulo['nome'])) {
                $lista[$modulo['id']] = [$modulo['rotulo'], $modulo['icone']];
            }
        }
        return $lista;
    }

    /**
     * @return array<int, array{m:int, modulo:string, grupo:string, titulo:string, rota:string, icone:string, bloqueio:string}>
     */
    public static function telas(): array
    {
        if (self::$cache !== null) {
            return self::$cache;
        }

        $sessao = session();
        $moduloAntes = $sessao->get('modulo');
        $base = rtrim(base_url(), '/') . '/';
        $telas = [];

        foreach (self::modulos() as $id => [$nomeModulo]) {
            $sessao->set('modulo', $id);
            try {
                $html = view('templates/admin_sidebar', ['controller' => '', 'method' => ''], ['saveData' => false]);
            } catch (\Throwable $e) {
                log_message('error', 'MapaTelas: falha ao desenhar o menu do módulo {id}: {erro}', ['id' => $id, 'erro' => $e->getMessage()]);
                continue;
            }
            foreach (self::lerLinks($html, $base) as $tela) {
                $tela['m'] = $id;
                $tela['modulo'] = $nomeModulo;
                $telas[$id . '|' . $tela['rota']] = $tela;
            }
        }

        if ($moduloAntes === null) {
            $sessao->remove('modulo');
        } else {
            $sessao->set('modulo', $moduloAntes);
        }

        return self::$cache = array_values($telas);
    }

    /**
     * A tela (ou uma página dela, ex.: general/clients/relatorio) pertence ao menu do módulo?
     * Evita usar modulos/ir como redirecionamento aberto.
     */
    public static function existe(int $modulo, string $rota): bool
    {
        if (!preg_match('#^[A-Za-z0-9_-]+(/[A-Za-z0-9_-]+)*$#', $rota)) {
            return false;
        }
        foreach (self::telas() as $tela) {
            if ($tela['m'] === $modulo && ($tela['rota'] === $rota || strpos($rota, $tela['rota'] . '/') === 0)) {
                return true;
            }
        }
        return false;
    }

    private static function lerLinks(string $html, string $base): array
    {
        $dom = new \DOMDocument();
        libxml_use_internal_errors(true);
        $dom->loadHTML('<?xml encoding="utf-8"?><div>' . $html . '</div>');
        libxml_clear_errors();
        $xpath = new \DOMXPath($dom);
        $links = [];

        foreach ($xpath->query('//a[contains(concat(" ", normalize-space(@class), " "), " nav-link ")]') as $a) {
            $href = (string) $a->getAttribute('href');
            if (strpos($href, $base) !== 0) {
                continue;
            }
            $rota = trim(substr($href, strlen($base)), '/');
            // Menus pai (com submenu) e o próprio "Módulos" não são telas
            $li = $a->parentNode;
            if ($rota === '' || $rota === 'modulos' || ($li && $xpath->query('./ul', $li)->length)) {
                continue;
            }
            $p = $xpath->query('./p', $a)->item(0);
            $titulo = trim(preg_replace('/\s+/u', ' ', $p ? $p->textContent : $a->textContent));
            if ($titulo === '') {
                continue;
            }
            $i = $xpath->query('./i', $a)->item(0);
            $icone = '';
            if ($i && preg_match('/\bfa-(?!fw\b)[a-z0-9-]+/', (string) $i->getAttribute('class'), $m)) {
                $icone = $m[0];
            }
            // Grupo: o menu pai (ul.nav-treeview > li > a > p)
            $grupo = '';
            $ul = $li ? $li->parentNode : null;
            if ($ul instanceof \DOMElement && strpos(' ' . $ul->getAttribute('class') . ' ', ' nav-treeview ') !== false) {
                $pai = $xpath->query('./a/p', $ul->parentNode)->item(0);
                if ($pai) {
                    $grupo = trim(preg_replace('/\s+/u', ' ', $pai->firstChild ? $pai->firstChild->textContent : $pai->textContent));
                }
            }
            $links[] = [
                'grupo'    => $grupo,
                'titulo'   => $titulo === 'Tela Inicial' ? 'Tela inicial' : $titulo,
                'rota'     => $rota,
                'icone'    => $icone ?: 'fa-file-alt',
                'bloqueio' => (string) $a->getAttribute('data-sem-permissao'),
            ];
        }
        return $links;
    }
}
