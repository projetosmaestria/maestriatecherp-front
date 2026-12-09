<?php

namespace App\Controllers\Param;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Parâmetros e Configurações > Novidades: o que aparece no modal ao entrar num módulo (public/dist/js/helpers/novidades.js).
 * Cadastro na API (/novidade, services/geral/novidade.js): título, descrição, link da wiki, módulo, período e 1 a 3 prints.
 * As novidades da MaestriaTech (pasta novidades/ da API) aparecem na listagem só para consulta.
 * Acesso: só supervisor e acesso restrito (não há permissão própria).
 */
class Novidades extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    public const AVISO_SUPERVISOR = 'Somente um supervisor (ou o acesso restrito) pode acessar as novidades.<br><br><small>Parâmetros e Configurações &gt; Novidades</small>';

    private const ORDENACOES = ['codigo', 'titulo', 'modulo', 'data_inicio', 'data_fim', 'origem', 'situacao', 'qtd_vistos', 'qtd_imagens'];
    private const SITUACOES = ['V' => 'No ar', 'F' => 'Agendada', 'E' => 'Encerrada', 'I' => 'Inativa'];
    private const ORIGENS = ['M' => 'Cadastrada na empresa', 'X' => 'MaestriaTech'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Novidades',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    /** Supervisor (o acesso restrito também vale como supervisor em acesso_usuario()). */
    public static function supervisor(): bool
    {
        return (acesso_usuario()['supervisor'] ?? 'N') === 'S';
    }

    /** Atributo do menu e dos botões: sem supervisor o clique mostra o aviso. */
    public static function bloqueio(string $atributo = 'data-sem-permissao'): string
    {
        return self::supervisor() ? '' : $atributo . '="' . esc(self::AVISO_SUPERVISOR, 'attr') . '"';
    }

    private function semSupervisor()
    {
        if (self::supervisor()) {
            return null;
        }
        session()->setFlashdata('error_permissao', self::AVISO_SUPERVISOR);
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'param/novidades') === false ? $anterior : base_url('modulos'));
    }

    public function index()
    {
        if ($negado = $this->semSupervisor()) {
            return $negado;
        }
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        $this->styles[] = '/plugins/select2/css/select2.min.css';
        $this->styles[] = '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css';
        array_unshift($this->scripts,
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js',
            '/plugins/select2/js/select2.full.min.js',
            '/plugins/select2/js/i18n/pt-BR.js'
        );
        $this->scripts_m[] = '/dist/js/param/novidades/index.js';
        return $this->tela('param/novidades/index');
    }

    public function create()
    {
        if ($negado = $this->semSupervisor()) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/param/novidades/create.js';
        return $this->tela('param/novidades/form');
    }

    public function edit($id)
    {
        if ($negado = $this->semSupervisor()) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/param/novidades/edit.js';
        $this->context['id'] = (int) $id;
        return $this->tela('param/novidades/form');
    }

    public function view($id)
    {
        if ($negado = $this->semSupervisor()) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/param/novidades/view.js';
        $this->context['id'] = (int) $id;
        return $this->tela('param/novidades/form');
    }

    /**
     * Exporta as novidades com os mesmos filtros e ordem da listagem.
     * GET param/novidades/exportar/{csv|xlsx|pdf}?texto=&situacao=&origem=&modulo=&avancado=&colunas=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semSupervisor()) {
            return $negado;
        }

        $g = fn($c) => trim((string) $this->request->getGet($c));
        $situacao = in_array($g('situacao'), ['V', 'F', 'E', 'I', ''], true) ? $g('situacao') : '';
        $origem = in_array($g('origem'), ['M', 'X', ''], true) ? $g('origem') : '';
        $modulo = preg_match('/^\d{1,4}$/', $g('modulo')) ? $g('modulo') : '';
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $avancado = $g('avancado');
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'data_inicio';
        $direcao = $g('direcao') === 'asc' ? 'asc' : 'desc';

        $resposta = $this->curl->request('GET', 'novidade/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter(['avancado' => $avancado, 'colunas' => $colunas, 'situacao' => $situacao, 'origem' => $origem, 'modulo' => $modulo], fn($v) => $v !== '') + [
                'texto' => $g('texto'), 'offset' => 0, 'limit' => -1,
                'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação das novidades agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'novidades-' . date('Ymd-Hi');
        $partes = [$situacao !== '' ? self::SITUACOES[$situacao] : 'Todas as situações'];
        if ($origem !== '') {
            $partes[] = self::ORIGENS[$origem];
        }
        if ($g('texto') !== '') {
            $partes[] = 'Busca: "' . $g('texto') . '"';
        }
        if ($avancado !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') !== '' ? $g('avancado_texto') : 'sim', 0, 400, '…');
        }
        $descricaoFiltros = implode(' · ', $partes);
        $data = fn($v) => $v ? date('d/m/Y', strtotime(substr((string) $v, 0, 10))) : '';
        $periodo = fn($r) => $data($r->data_inicio ?? '') . ' a ' . $data($r->data_fim ?? '');
        $situacaoTexto = fn($r) => self::SITUACOES[$r->situacao ?? ''] ?? '';
        $origemTexto = fn($r) => self::ORIGENS[$r->origem ?? ''] ?? '';

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Título', 'largura' => '34%'],
                ['titulo' => 'Módulo', 'largura' => '18%'],
                ['titulo' => 'Período', 'largura' => '18%'],
                ['titulo' => 'Origem', 'largura' => '12%'],
                ['titulo' => 'Já viram', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '10%'],
            ];
            $linhas = array_map(fn($r) => [$r->titulo, $r->modulo_nome ?? '', $periodo($r), $origemTexto($r), $r->qtd_vistos ?? 0, $situacaoTexto($r)], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de novidades', $colunasPdf, $linhas, $descricaoFiltros);
        }

        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('novidades', explode(',', $colunas), $dados->data, $colunasTexto, [
                'novidade' => fn($c) => [[$c->rotulo, fn($r) => (string) $r->titulo, false]],
                'modulo'   => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->modulo_nome ?? ''), false]],
                'periodo'  => fn($c) => [['Início', fn($r) => $data($r->data_inicio ?? ''), false], ['Fim', fn($r) => $data($r->data_fim ?? ''), false]],
                'origem'   => fn($c) => [[$c->rotulo, $origemTexto, false]],
                'situacao' => fn($c) => [[$c->rotulo, $situacaoTexto, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Novidades', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código', 'Título', 'Módulo', 'Início', 'Fim', 'Origem', 'Link da wiki', 'Prints', 'Já viram', 'Situação']];
        foreach ($dados->data as $r) {
            $linhas[] = [$r->codigo, $r->titulo, $r->modulo_nome ?? '', $data($r->data_inicio ?? ''), $data($r->data_fim ?? ''), $origemTexto($r), $r->link_wiki ?? '', $r->qtd_imagens ?? 0, $r->qtd_vistos ?? 0, $situacaoTexto($r)];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Novidades', $linhas, $descricaoFiltros, [], 'C2');
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['bloqueio_supervisor'] = self::bloqueio();
        return view($view, $this->context);
    }
}
