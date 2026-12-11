<?php

namespace App\Controllers\Purchase;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Compras > Estoque > Acertos MPT (mercadoria em poder de terceiros): listagem dos movimentos de clientes ou de
 * fornecedores (de notas e de acertos manuais) com a visão de saldos por produto, filtro avançado, colunas e
 * exportação; Novo acerto (vários produtos de um cliente/fornecedor, com o acerto de estoque junto se pedido) e
 * visualização com o estorno e o histórico. Como o desktop (VENDAS/AcertosSaldos.pas e CadAcertoSaldo.pas, menus
 * "Acertos MPT de Clientes" e "de Fornecedores"): não há alterar nem excluir; a correção é o estorno.
 * API: /acerto_mpt (api/controllers/compra/acerto_mpt.js).
 */
class Mpt_adjustments extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Venda e Faturamento > Estoque > 324 - Acertos de saldos/R.M.A.
    private const PERMISSAO_CONSULTAR = '324.01';
    private const PERMISSAO_NOVO = '324.02';
    private const PERMISSAO_RELATORIOS = '324.03';

    public const TIPOS = ['C' => 'Clientes', 'F' => 'Fornecedores'];
    private const ENT_SAI = ['E' => 'Entrada', 'S' => 'Saída'];
    public const ORIGENS = ['acerto' => 'Acertos manuais', 'nota' => 'Notas'];
    public const SITUACOES = ['nota' => 'Movimento de nota', 'normal' => 'Acerto', 'estornado' => 'Acerto estornado', 'estorno' => 'Estorno de outro acerto'];
    private const ORDENACOES = ['codigo', 'data', 'terceiro', 'produto', 'ent_sai', 'quantidade', 'quantidade_base', 'origem', 'situacao', 'responsavel', 'empresa'];
    private const ORDENACOES_SALDOS = ['terceiro', 'produto', 'saldo', 'entradas', 'saidas', 'ultimo'];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Acertos MPT',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    /** Sem a permissão, volta com a mensagem padrão (para a listagem, se puder consultar). */
    private function semPermissao(string $codigo)
    {
        if (has_permission($codigo)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao($codigo));
        if ($codigo !== self::PERMISSAO_CONSULTAR && has_permission(self::PERMISSAO_CONSULTAR)) {
            return redirect()->to(base_url('purchase/mpt_adjustments'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'purchase/mpt_adjustments') === false ? $anterior : base_url('modulos'));
    }

    /** Clientes (C) ou fornecedores (F), pelo ?tipo= do menu; sem ele, null (a tela usa o último escolhido). */
    private function tipo(): ?string
    {
        $tipo = strtoupper(trim((string) $this->request->getGet('tipo')));
        return array_key_exists($tipo, self::TIPOS) ? $tipo : null;
    }

    public function index() {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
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
        $this->scripts_m[] = '/dist/js/purchase/mpt_adjustments/index.js';
        $this->context['tipo'] = $this->tipo();
        $this->context['origens'] = self::ORIGENS;
        $this->context['situacoes'] = self::SITUACOES;
        return $this->tela('purchase/mpt_adjustments/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/mpt_adjustments/create.js';
        $this->context['tipo'] = $this->tipo() ?? 'C';
        return $this->tela('purchase/mpt_adjustments/form');
    }

    public function view($codigo) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/mpt_adjustments/view.js';
        $this->context['id'] = (int) $codigo;
        $this->context['tipo'] = 'C';
        return $this->tela('purchase/mpt_adjustments/form');
    }

    /**
     * Exporta com os mesmos filtros, filtro avançado e ordem da tela. Na visão "Movimentos", a planilha e o CSV seguem
     * as colunas escolhidas na grid e o PDF lista cada movimento; na visão "Saldos", os três trazem o saldo por
     * cliente/fornecedor e produto.
     * GET purchase/mpt_adjustments/exportar/{csv|xlsx|pdf}?visao=movimentos|saldos&cli_for=&texto=&origem=&ent_sai=
     *     &situacao=&data_inicial=&data_final=&codigos=&saldo=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }

        $g = fn($c) => trim((string) $this->request->getGet($c));
        $data = fn($c) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($c)) ? $g($c) : '';
        $tipo = array_key_exists($g('cli_for'), self::TIPOS) ? $g('cli_for') : 'C';
        $nomeTipo = $tipo === 'F' ? 'fornecedores' : 'clientes';
        $exportacao = new Exportacao($this->curl);
        $direcao = $g('direcao') === 'asc' ? 'asc' : 'desc';

        if ($g('visao') === 'saldos') {
            $filtros = array_filter([
                'cli_for' => $tipo,
                'texto' => $g('texto'),
                'saldo' => $g('saldo') === 'todos' ? 'todos' : '',
            ], fn($v) => $v !== '');
            $ordem = in_array($g('ordem'), self::ORDENACOES_SALDOS, true) ? $g('ordem') : 'terceiro';
            $resposta = $this->curl->request('GET', 'acerto_mpt/saldos', [
                'http_errors' => false,
                'query' => array_merge($filtros, ['offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])]),
            ]);
            $dados = json_decode((string) $resposta->getBody());
            if ($erro = $this->erroApi($resposta, $dados)) {
                return $erro;
            }
            $descricao = 'Saldos de ' . $nomeTipo . (isset($filtros['texto']) ? ' · Busca: "' . $filtros['texto'] . '"' : '') . (isset($filtros['saldo']) ? ' · inclusive os zerados' : ' · só com saldo');
            $arquivo = 'saldos-mpt-' . $nomeTipo . '-' . date('Ymd-Hi');
            $titulo = 'Saldos MPT de ' . $nomeTipo;
            $rotuloTerceiro = $tipo === 'F' ? 'Fornecedor' : 'Cliente';
            if ($formato === 'pdf') {
                $linhas = array_map(fn($r) => [(int) $r->cod_cli_for . ' - ' . $r->terceiro_nome, (int) $r->produto . ' - ' . $r->produto_descricao, (string) ($r->unidade ?? ''),
                    self::qtd($r->entradas), self::qtd($r->saidas), self::qtd($r->saldo), self::data($r->ultimo ?? null)], $dados->data);
                return $exportacao->pdf($arquivo, $titulo, [
                    ['titulo' => $rotuloTerceiro, 'largura' => '28%'], ['titulo' => 'Produto', 'largura' => '32%'], ['titulo' => 'Unid.'],
                    ['titulo' => 'Entradas', 'classe' => 'direita'], ['titulo' => 'Saídas', 'classe' => 'direita'], ['titulo' => 'Saldo', 'classe' => 'direita'], ['titulo' => 'Último movimento'],
                ], $linhas, $descricao, 'landscape');
            }
            $linhas = [['Cód. ' . strtolower($rotuloTerceiro), $rotuloTerceiro, 'Cód. produto', 'Produto', 'Unidade', 'Entradas', 'Saídas', 'Saldo', 'Último movimento', 'Movimentos']];
            foreach ($dados->data as $r) {
                $linhas[] = [(int) $r->cod_cli_for, (string) $r->terceiro_nome, (int) $r->produto, (string) $r->produto_descricao, (string) ($r->unidade ?? ''),
                    (float) $r->entradas, (float) $r->saidas, (float) $r->saldo, self::data($r->ultimo ?? null), (int) $r->movimentos];
            }
            return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, [], 'C2');
        }

        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'data';
        $filtros = array_filter([
            'cli_for' => $tipo,
            'texto' => $g('texto'),
            'origem' => array_key_exists($g('origem'), self::ORIGENS) ? $g('origem') : '',
            'ent_sai' => array_key_exists($g('ent_sai'), self::ENT_SAI) ? $g('ent_sai') : '',
            'situacao' => array_key_exists($g('situacao'), self::SITUACOES) ? $g('situacao') : '',
            'data_inicial' => $data('data_inicial'),
            'data_final' => $data('data_final'),
            'codigos' => preg_match('/^[\d,]+$/', $g('codigos')) ? $g('codigos') : '',
            'avancado' => $g('avancado'),
        ], fn($v) => $v !== '');
        $resposta = $this->curl->request('GET', 'acerto_mpt/', [
            'http_errors' => false,
            'query' => array_merge($filtros, array_filter(['colunas' => $colunas]), ['offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($erro = $this->erroApi($resposta, $dados)) {
            return $erro;
        }

        $descricao = $this->descreverFiltros($filtros, $nomeTipo, $g('avancado_texto'));
        $arquivo = 'acertos-mpt-' . $nomeTipo . '-' . date('Ymd-Hi');
        $titulo = 'Movimentos MPT de ' . $nomeTipo;
        $origem = fn($r) => ($r->origem ?? '') === 'nota' ? 'Nota ' . ($r->nota ?? $r->nota_codigo ?? '') : 'Acerto manual';
        $situacao = fn($r) => self::situacaoTexto($r);
        $terceiro = fn($r) => (int) $r->cod_cli_for . ' - ' . (string) ($r->terceiro_nome ?? '');

        if ($formato === 'pdf') {
            $linhas = array_map(fn($r) => [(int) $r->codigo, self::data($r->data ?? null) . (!empty($r->hora) ? ' ' . $r->hora : ''), $terceiro($r),
                (int) $r->produto . ' - ' . (string) ($r->produto_descricao ?? ''), self::ENT_SAI[$r->ent_sai ?? ''] ?? '',
                self::qtd($r->quantidade ?? 0) . ' ' . (string) ($r->unidade ?? ''), $origem($r), (string) ($r->historico ?? ''), $situacao($r)], $dados->data);
            return $exportacao->pdf($arquivo, $titulo, [
                ['titulo' => 'Nº'], ['titulo' => 'Data'], ['titulo' => $tipo === 'F' ? 'Fornecedor' : 'Cliente', 'largura' => '18%'], ['titulo' => 'Produto', 'largura' => '20%'],
                ['titulo' => 'E/S'], ['titulo' => 'Quantidade', 'classe' => 'direita'], ['titulo' => 'Origem'], ['titulo' => 'Histórico', 'largura' => '20%'], ['titulo' => 'Situação'],
            ], $linhas, $descricao, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('acertos_mpt', explode(',', $colunas), $dados->data, $colunasTexto, [
                'data_hora' => fn($c) => [[$c->rotulo, fn($r) => self::data($r->data ?? null) . (!empty($r->hora) ? ' ' . $r->hora : ''), false]],
                'terceiro' => fn($c) => [['Código', fn($r) => (int) $r->cod_cli_for, false], [$c->rotulo, fn($r) => (string) ($r->terceiro_nome ?? ''), false]],
                'produto' => fn($c) => [['Cód. produto', fn($r) => (int) $r->produto, false], ['Produto', fn($r) => (string) ($r->produto_descricao ?? ''), false]],
                'ent_sai' => fn($c) => [[$c->rotulo, fn($r) => self::ENT_SAI[$r->ent_sai ?? ''] ?? '', false]],
                'quantidade_unidade' => fn($c) => [['Quantidade', fn($r) => (float) ($r->quantidade ?? 0), false], ['Unidade', fn($r) => (string) ($r->unidade ?? ''), false]],
                'origem_mpt' => fn($c) => [[$c->rotulo, $origem, false]],
                'historico' => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->historico ?? ''), false]],
                'situacao_mpt' => fn($c) => [[$c->rotulo, $situacao, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Nº', 'Data', 'Hora', 'Código', $tipo === 'F' ? 'Fornecedor' : 'Cliente', 'Cód. produto', 'Produto', 'Entrada/saída', 'Quantidade', 'Unidade', 'Origem', 'Responsável', 'Histórico', 'Situação']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->codigo, self::data($r->data ?? null), (string) ($r->hora ?? ''), (int) $r->cod_cli_for, (string) ($r->terceiro_nome ?? ''), (int) $r->produto,
                (string) ($r->produto_descricao ?? ''), self::ENT_SAI[$r->ent_sai ?? ''] ?? '', (float) ($r->quantidade ?? 0), (string) ($r->unidade ?? ''), $origem($r),
                (string) ($r->responsavel_nome ?? ''), (string) ($r->historico ?? ''), $situacao($r)];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, [], 'B2');
    }

    private function erroApi($resposta, $dados)
    {
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação dos acertos MPT agora. Volte e tente novamente.');
        }
        return null;
    }

    public static function situacaoTexto($r): string
    {
        if (!empty($r->estornado_por)) return 'Estornado pelo acerto ' . $r->estornado_por;
        if (!empty($r->estorno_de)) return 'Estorno do acerto ' . $r->estorno_de;
        return ($r->origem ?? '') === 'nota' ? 'Movimento de nota' : 'Acerto';
    }

    private function descreverFiltros(array $f, string $nomeTipo, string $avancadoTexto): string
    {
        $partes = ['Movimentos de ' . $nomeTipo];
        if (isset($f['codigos'])) $partes[] = count(explode(',', $f['codigos'])) . ' movimento(s) selecionado(s)';
        if (isset($f['data_inicial']) || isset($f['data_final'])) {
            $partes[] = 'Período: ' . (isset($f['data_inicial']) ? self::data($f['data_inicial']) : 'início') . ' a ' . (isset($f['data_final']) ? self::data($f['data_final']) : 'hoje');
        }
        if (isset($f['origem'])) $partes[] = 'Origem: ' . self::ORIGENS[$f['origem']];
        if (isset($f['ent_sai'])) $partes[] = self::ENT_SAI[$f['ent_sai']] . 's';
        if (isset($f['situacao'])) $partes[] = 'Situação: ' . self::SITUACOES[$f['situacao']];
        if (isset($f['texto'])) $partes[] = 'Busca: "' . $f['texto'] . '"';
        if (isset($f['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($avancadoTexto !== '' ? $avancadoTexto : 'sim', 0, 400, '…');
        return implode(' · ', $partes);
    }

    public static function qtd($v): string
    {
        $t = number_format((float) $v, 4, ',', '.');
        return rtrim(rtrim($t, '0'), ',');
    }

    public static function data($data): string
    {
        return $data && substr((string) $data, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $data, 0, 10))) : '';
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
