<?php

namespace App\Controllers\Crm;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * CRM e BI > Cadastros do CRM: base das telas de Mídias (197), Campanhas (196) e Eventos (195), os cadastros do
 * módulo CRM do SAX desktop. As três têm o mesmo funcionamento (listagem, cadastro em página única e exportação);
 * cada tela define o tipo, a rota, a permissão e os textos. Dados pela API: /crm_midia, /crm_campanha e /crm_evento.
 *
 * Permissões do desktop (Aba CRM > Cadastro): .01 Visualizar, .02 Inserir, .03 Alterar, .04 Excluir, .05 Filtrar.
 * O desktop não tem a função Relatórios nestes itens: a exportação segue a .01.
 */
abstract class CadastroCrm extends BaseController
{
    /** midia | campanha | evento */
    protected const TIPO = '';
    /** Código do item de permissão (195, 196, 197) */
    protected const PERMISSAO = '';
    /** Rota da tela (crm/midias...) */
    protected const ROTA = '';
    /** Textos: titulo (plural), singular, novo (botão), subtitulo, artigo (a/o) */
    protected const TEXTOS = [];
    /** Tabela do cadastro (histórico de alterações) */
    protected const TABELA = '';

    // Post da wiki com as três telas
    public const AJUDA = 'saxweb-midias-campanhas-e-eventos-do-crm';

    protected $context = [];
    protected $styles = ['/plugins/toastr/toastr.min.css'];
    protected $scripts = ['/plugins/toastr/toastr.min.js'];
    protected $scripts_m = [];
    protected $curl;

    public function __construct()
    {
        $this->context = [
            'pagetitle' => static::TEXTOS['titulo'],
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'tipo' => static::TIPO,
            'rota' => static::ROTA,
            'permissao' => static::PERMISSAO,
            'textos' => static::TEXTOS,
            'tabela' => static::TABELA,
            'ajuda' => self::AJUDA,
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function codigo(string $funcao): string
    {
        return static::PERMISSAO . '.' . $funcao;
    }

    /** Sem a permissão: aviso padrão e volta para a listagem (ou para a página anterior, sem acesso a ela). */
    private function semPermissao(string $funcao)
    {
        $codigo = $this->codigo($funcao);
        if (has_permission($codigo)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao($codigo));
        if ($funcao !== '01' && has_permission($this->codigo('01'))) {
            return redirect()->to(base_url(static::ROTA));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, static::ROTA) === false ? $anterior : base_url('modulos'));
    }

    public function index()
    {
        if ($negado = $this->semPermissao('01')) {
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
        $this->scripts_m[] = '/dist/js/crm/cadastros/index.js';
        $this->context['pode_excluir'] = has_permission($this->codigo('04'));
        return $this->tela('crm/cadastros/index');
    }

    public function create()
    {
        if ($negado = $this->semPermissao('02')) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/crm/cadastros/create.js';
        return $this->tela('crm/cadastros/form');
    }

    public function edit($id)
    {
        if ($negado = $this->semPermissao('03')) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/crm/cadastros/edit.js';
        $this->context['id'] = (int) $id;
        return $this->tela('crm/cadastros/form');
    }

    public function view($id)
    {
        if ($negado = $this->semPermissao('01')) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/crm/cadastros/view.js';
        $this->context['id'] = (int) $id;
        return $this->tela('crm/cadastros/form');
    }

    /**
     * Exporta com os filtros e a ordem da listagem.
     * GET <rota>/exportar/{csv|xlsx|pdf}?texto=&situacao=&vigencia=&midia=&campanha=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
     * XLSX e CSV seguem as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório.
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao('01')) {
            return $negado;
        }

        $get = fn($n) => trim((string) $this->request->getGet($n));
        $filtros = [
            'texto' => $get('texto'),
            'situacao' => in_array($get('situacao'), ['S', 'N'], true) ? $get('situacao') : '',
            'vigencia' => in_array($get('vigencia'), ['vigente', 'futuro', 'encerrado'], true) ? $get('vigencia') : '',
            'midia' => ctype_digit($get('midia')) ? $get('midia') : '',
            'campanha' => $get('campanha') === 'sem' || ctype_digit($get('campanha')) ? $get('campanha') : '',
            'avancado' => $get('avancado'),
        ];
        $colunas = preg_match('/^[a-z_,]+$/', $get('colunas')) ? $get('colunas') : '';
        $ordem = preg_match('/^[a-z_]+$/', $get('ordem')) ? $get('ordem') : '';
        $direcao = $get('direcao') === 'desc' ? 'desc' : 'asc';

        $query = array_filter($filtros + ['colunas' => $colunas], fn($v) => $v !== '') + ['offset' => 0, 'limit' => -1];
        if ($ordem !== '') {
            $query['ordem'] = json_encode([['campo' => $ordem, 'ordem' => $direcao]]);
        }
        $resposta = $this->curl->request('GET', 'crm_' . static::TIPO . '/', ['http_errors' => false, 'timeout' => 120, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = str_replace('/', '-', static::ROTA) . '-' . date('Ymd-Hi');
        $descricao = $this->descreverFiltros($filtros, $get('avancado_texto'));
        $titulo = static::TEXTOS['titulo'];

        if ($formato === 'pdf') {
            [$cols, $linhas] = $this->relatorio($dados->data);
            return $exportacao->pdf($arquivo, 'Relação de ' . mb_strtolower($titulo), $cols, $linhas, $descricao);
        }

        if ($colunas !== '') {
            $situacao = fn($c) => [[$c->rotulo, fn($r) => ($r->ativo ?? 'S') === 'N' ? 'Inativo' : 'Ativo', false]];
            $linhas = $exportacao->linhasDasColunas('crm_' . static::TIPO . 's', explode(',', $colunas), $dados->data, $colunasTexto, [
                'codigo' => fn($c) => [['Código', fn($r) => (int) $r->codigo, false]],
                'titulo' => fn($c) => [['Descrição', fn($r) => (string) $r->descricao, false]],
                'ativo' => $situacao,
                'periodo' => fn($c) => [['Início', fn($r) => self::data($r->data_inicial ?? null), false], ['Fim', fn($r) => self::data($r->data_final ?? null), false]],
                'contagem' => fn($c) => [[$c->rotulo, fn($r) => (int) ($r->{$c->dado} ?? 0), false]],
                'origem' => fn($c) => [[$c->rotulo, fn($r) => (int) ($r->saxweb_id ?? 0) ? 'Sim' : 'Não', false]],
            ]);
            if ($linhas) {
                return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, $colunasTexto, 'C2');
            }
        }

        [$cols, $linhasPdf] = $this->relatorio($dados->data, true);
        $linhas = array_merge([array_column($cols, 'titulo')], $linhasPdf);
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, [], 'C2');
    }

    /** Colunas e linhas do relatório em PDF (e da planilha sem colunas escolhidas). */
    private function relatorio(array $registros, bool $planilha = false): array
    {
        $situacao = fn($r) => ($r->ativo ?? 'S') === 'N' ? 'Inativo' : 'Ativo';
        $periodo = fn($r) => trim(self::data($r->data_inicial ?? null) . ' a ' . self::data($r->data_final ?? null), ' a');
        switch (static::TIPO) {
            case 'midia':
                $cols = [['titulo' => 'Cód.', 'largura' => '10%', 'classe' => 'num'], ['titulo' => 'Mídia', 'largura' => '60%'],
                    ['titulo' => 'Cadastro', 'largura' => '15%'], ['titulo' => 'Situação', 'largura' => '15%']];
                $linhas = array_map(fn($r) => [$r->codigo, $r->descricao, self::data($r->data_cadastro ?? null), $situacao($r)], $registros);
                break;
            case 'campanha':
                $cols = [['titulo' => 'Cód.', 'largura' => '9%', 'classe' => 'num'], ['titulo' => 'Campanha', 'largura' => '51%'],
                    ['titulo' => 'Período', 'largura' => '26%'], ['titulo' => 'Situação', 'largura' => '14%']];
                $linhas = array_map(fn($r) => [$r->codigo, $r->descricao, $periodo($r), $situacao($r)], $registros);
                break;
            default:
                $cols = [['titulo' => 'Cód.', 'largura' => '7%', 'classe' => 'num'], ['titulo' => 'Evento', 'largura' => '33%'],
                    ['titulo' => 'Mídia', 'largura' => '17%'], ['titulo' => 'Campanha', 'largura' => '17%'],
                    ['titulo' => 'Período', 'largura' => '16%'], ['titulo' => 'Situação', 'largura' => '10%']];
                $linhas = array_map(fn($r) => [
                    $r->codigo,
                    $planilha || empty($r->descricao_reduzida) ? $r->descricao : ['texto' => $r->descricao, 'sub' => $r->descricao_reduzida],
                    $r->midia_descricao ?? '', $r->campanha_descricao ?? '', $periodo($r), $situacao($r),
                ], $registros);
        }
        return [$cols, $linhas];
    }

    private function descreverFiltros(array $f, string $avancadoTexto): string
    {
        $a = static::TEXTOS['artigo'];
        $partes = [['S' => "Ativ{$a}s", 'N' => "Inativ{$a}s"][$f['situacao']] ?? "Ativ{$a}s e inativ{$a}s"];
        $vigencias = ['vigente' => 'Em andamento', 'futuro' => 'Ainda não começaram', 'encerrado' => 'Encerrad' . $a . 's'];
        if ($f['vigencia'] !== '') $partes[] = $vigencias[$f['vigencia']];
        // Nomes da mídia e da campanha escolhidas vêm da tela (midia_texto, campanha_texto)
        $nome = fn($campo) => trim((string) $this->request->getGet($campo . '_texto')) ?: $f[$campo];
        if ($f['midia'] !== '') $partes[] = 'Mídia: ' . $nome('midia');
        if ($f['campanha'] !== '') $partes[] = 'Campanha: ' . ($f['campanha'] === 'sem' ? 'sem campanha' : $nome('campanha'));
        if ($f['texto'] !== '') $partes[] = 'Busca: "' . $f['texto'] . '"';
        if ($f['avancado'] !== '') $partes[] = 'Filtro avançado: ' . ($avancadoTexto !== '' ? $avancadoTexto : 'aplicado');
        return implode(' · ', $partes);
    }

    private static function data($data): string
    {
        return $data && substr((string) $data, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $data, 0, 10))) : '';
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
