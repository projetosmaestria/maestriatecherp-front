<?php

namespace App\Controllers\Sales;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Vendas > Ocorrências de entrega: ocorrências do arquivo OCOREN das transportadoras (layouts 3.1 e 5.0) importadas pela
 * tela, com a linha do tempo da nota, o vínculo/reprocessamento das pendentes, o configurador dos códigos e os dois
 * relatórios do desktop (por ocorrência e agrupado). Dados da API /ocorrencias_entrega (decisões em
 * api/docs/ocoren/decisoes.md). No desktop: Venda e Faturamento > Compra > Arquivos Transportadora > Arquivo OCORREN.
 *
 * Permissão 486 - Arquivo OCORREN: .01 Acessar (importar), .02 Consultar ocorrências, .03 Vincular/reprocessar,
 * .04 Relatórios (exportação e relatórios), .05 Configurar ocorrências. A API confere de novo em cada chamada.
 */
class Delivery_occurrences extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    private const PERMISSAO_IMPORTAR = '486.01';
    private const PERMISSAO_CONSULTAR = '486.02';
    private const PERMISSAO_VINCULAR = '486.03';
    private const PERMISSAO_RELATORIOS = '486.04';
    private const PERMISSAO_CONFIGURAR = '486.05';

    private const ORDENACOES = [
        'id', 'data_hora', 'codigo', 'numero_nf', 'cliente_nome', 'transportadora_nome', 'situacao', 'filial', 'pedido_id', 'vendedor_nome',
        'efeito', 'texto_livre', 'codigo_observacao', 'previsao', 'coleta', 'entrega', 'ct_numero', 'arquivo_id', 'importado_em', 'usuario_nome',
    ];
    public const SITUACOES = ['A' => 'Aplicada', 'N' => 'Nota não encontrada', 'M' => 'Mais de uma nota', 'E' => 'Empresa não encontrada'];
    public const EFEITOS = ['ENTREGUE' => 'Marca a entrega', 'COLETA' => 'Marca a coleta', 'PROBLEMA' => 'Problema', 'INFORMA' => 'Só informa'];
    private const ORIGENS = ['ARQUIVO_OCORREN' => 'Arquivo OCOREN', 'SAX_MANUAL' => 'Manual', 'SAX_AUTOMATICO' => 'Automático', 'API' => 'API', 'INTEGRACAO' => 'Integração', 'ARQUIVO_CONEMB' => 'Arquivo CONEMB'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Ocorrências de entrega',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function semPermissao(string $codigo)
    {
        if (has_permission($codigo)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao($codigo));
        if ($codigo !== self::PERMISSAO_CONSULTAR && (has_permission(self::PERMISSAO_CONSULTAR) || has_permission(self::PERMISSAO_IMPORTAR))) {
            return redirect()->to(base_url('sales/delivery_occurrences'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'sales/delivery_occurrences') === false ? $anterior : base_url('modulos'));
    }

    /**
     * A tela abre com Consultar (486.02) ou com Acessar (486.01): quem só importa no desktop continua importando aqui
     * (sem a .02 a grid mostra o aviso da API com o caminho da liberação).
     */
    public function index()
    {
        if (!has_permission(self::PERMISSAO_IMPORTAR) && ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR))) {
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
        $this->scripts_m[] = '/dist/js/sales/delivery_occurrences/index.js';
        $this->context['situacoes'] = self::SITUACOES;
        $this->context['efeitos'] = self::EFEITOS;
        $this->context['pode_consultar'] = has_permission(self::PERMISSAO_CONSULTAR);
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('sales/delivery_occurrences/index', $this->context);
    }

    /** Parâmetros da API a partir da querystring da tela (os mesmos da grid). */
    private function filtros(): array
    {
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $data = fn($c) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($c)) ? $g($c) : '';
        $lista = fn($c, $padrao) => preg_match($padrao, $g($c)) ? $g($c) : '';
        return array_filter([
            'data_inicial' => $data('data_inicial'),
            'data_final' => $data('data_final'),
            'transportadora' => $lista('transportadora', '/^[\w,-]+$/'),
            'empresa' => $lista('empresa', '/^[\d,]+$/'),
            'situacao' => $lista('situacao', '/^(pendente|[ANME](,[ANME])*)$/'),
            'efeito' => $lista('efeito', '/^[A-Z,]+$/'),
            'arquivo' => $lista('arquivo', '/^\d+$/'),
            'nota' => $lista('nota', '/^\d+$/'),
            'ultima_por_nota' => $g('ultima_por_nota') === '1' ? '1' : '',
            'texto' => mb_substr($g('texto'), 0, 100),
            'avancado' => $g('avancado'),
        ], fn($v) => $v !== '');
    }

    /**
     * Exporta as ocorrências com os filtros, o filtro avançado e a ordem da grid (todos os registros).
     * GET sales/delivery_occurrences/exportar/{csv|xlsx|pdf}?<filtros>&colunas=&ordem=&direcao=&avancado_texto=&transportadora_nome=
     * Planilha e CSV seguem as colunas escolhidas pelo usuário; o PDF tem o layout próprio do relatório.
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
        $filtros = $this->filtros();
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) ? $g('ordem') : 'data_hora';
        $direcao = $g('direcao') === 'asc' ? 'asc' : 'desc';

        $resposta = $this->curl->request('GET', 'ocorrencias_entrega/', [
            'http_errors' => false,
            'timeout' => 180,
            'query' => array_merge($filtros, array_filter(['colunas' => $colunas]), [
                'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())
                ->setBody(strip_tags(str_replace(['<br>', '&gt;'], [' ', '>'], $dados->message ?? 'Não foi possível exportar.')) . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação das ocorrências de entrega agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'ocorrencias-de-entrega-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);
        $nota = fn($r) => (int) ($r->numero_nf ?? 0) ? $r->numero_nf . (trim((string) ($r->serie ?? '')) !== '' ? '/' . trim($r->serie) : '') : '';

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Data/hora', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Ocorrência', 'largura' => '24%'],
                ['titulo' => 'Nota / pedido', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Cliente', 'largura' => '20%'],
                ['titulo' => 'Transportadora', 'largura' => '16%'],
                ['titulo' => 'Situação', 'largura' => '10%'],
                ['titulo' => 'Entrega', 'largura' => '10%', 'classe' => 'num'],
            ];
            $linhas = array_map(fn($r) => [
                self::dataHora($r->data_hora ?? ''),
                ['texto' => $r->descricao ?? '', 'sub' => trim(($r->texto_livre ?? '') . (($r->observacao_texto ?? '') !== '' ? ' · ' . $r->observacao_texto : ''))],
                ['texto' => $nota($r), 'sub' => (int) ($r->pedido_id ?? 0) ? 'Pedido ' . $r->pedido_id : ''],
                $r->cliente_nome ?: '—',
                $r->transportadora_nome ?: ($r->transportadora_cnpj ?? ''),
                ['texto' => $r->situacao_texto ?? '', 'cor' => ($r->situacao ?? '') === 'A' ? '#2e7d32' : '#b26a00'],
                self::dataHora($r->entrega ?? '') ?: '—',
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Ocorrências de entrega', $colunasPdf, $linhas, $descricaoFiltros, 'landscape');
        }

        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('ocorrencias_entrega', explode(',', $colunas), $dados->data, $colunasTexto, [
                'datahora' => fn($c) => [[$c->rotulo, fn($r) => self::dataHora($r->{$c->dado} ?? ''), false]],
                'ocorrencia' => fn($c) => [['Ocorrência', fn($r) => $r->descricao ?? '', false]],
                'nota' => fn($c) => [['Nota', fn($r) => (int) ($r->numero_nf ?? 0), false], ['Série', fn($r) => trim((string) ($r->serie ?? '')), true]],
                'situacao' => fn($c) => [[$c->rotulo, fn($r) => $r->situacao_texto ?? '', false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Ocorrências de entrega', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Data/hora', 'Ocorrência', 'Efeito', 'Situação', 'Empresa', 'Nota', 'Série', 'Pedido', 'Cliente', 'Vendedor', 'Transportadora',
            'CNPJ da transportadora', 'Texto da transportadora', 'Observação', 'Conhecimento (CT-e)', 'Previsão', 'Coleta', 'Entrega', 'Aviso', 'Arquivo', 'Importado em']];
        foreach ($dados->data as $r) {
            $linhas[] = [
                self::dataHora($r->data_hora ?? ''), $r->descricao ?? '', $r->efeito_texto ?? '', $r->situacao_texto ?? '', $r->empresa_nome ?? '',
                (int) ($r->numero_nf ?? 0), trim((string) ($r->serie ?? '')), (int) ($r->pedido_id ?? 0) ?: '', $r->cliente_nome ?? '', $r->vendedor_nome ?? '',
                $r->transportadora_nome ?? '', (string) ($r->transportadora_cnpj ?? ''), $r->texto_livre ?? '', $r->observacao_texto ?? '', (string) ($r->ct_numero ?? ''),
                self::dataHora($r->previsao ?? ''), self::dataHora($r->coleta ?? ''), self::dataHora($r->entrega ?? ''), $r->mensagem ?? '',
                $r->nome_arquivo ?? '', self::dataHora($r->importado_em ?? ''),
            ];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Ocorrências de entrega', $linhas, $descricaoFiltros, [7, 12, 15], 'C2');
    }

    /**
     * Os dois relatórios do desktop em PDF (relatorioOcorrenciasEntrega.fr3 e relatorioOcorrenciasAgrupado.fr3), com os
     * dados de GET /ocorrencias_entrega/relatorio (todo o histórico do rastreio das notas, de qualquer origem).
     * GET sales/delivery_occurrences/relatorio/{entregas|agrupado}?data_inicial=&data_final=&empresa=&transportadora=&ultima=S&previsao=S&origem=
     */
    public function relatorio($formato = 'entregas')
    {
        $formato = $formato === 'agrupado' ? 'agrupado' : 'entregas';
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $data = fn($c) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($c)) ? $g($c) : '';
        $query = array_filter([
            'formato' => $formato,
            'data_inicial' => $data('data_inicial'),
            'data_final' => $data('data_final'),
            'empresa' => preg_match('/^\d+$/', $g('empresa')) ? $g('empresa') : '',
            'transportadora' => preg_match('/^[\w-]+$/', $g('transportadora')) ? $g('transportadora') : '',
            'ultima' => $g('ultima') === 'S' ? 'S' : '',
            'previsao' => $g('previsao') === 'S' ? 'S' : '',
            'origem' => preg_match('/^[A-Z_,]+$/', $g('origem')) ? $g('origem') : '',
        ], fn($v) => $v !== '');
        $resposta = $this->curl->request('GET', 'ocorrencias_entrega/relatorio', ['http_errors' => false, 'timeout' => 180, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->formato)) {
            return $this->response->setStatusCode($resposta->getStatusCode() === 403 ? 403 : 502)
                ->setBody(strip_tags(str_replace(['<br>', '&gt;'], [' ', '>'], $dados->message ?? 'Não foi possível gerar o relatório de ocorrências de entrega agora. Volte e tente novamente.')));
        }

        // Filtros com os nomes que a tela mostrou (empresa e transportadora)
        $partes = [];
        if (isset($query['data_inicial']) || isset($query['data_final'])) {
            $partes[] = 'Período: ' . (isset($query['data_inicial']) ? self::dataBr($query['data_inicial']) : 'início') . ' a ' . (isset($query['data_final']) ? self::dataBr($query['data_final']) : 'hoje');
        }
        $partes[] = isset($query['empresa']) ? 'Empresa: ' . ($g('empresa_nome') !== '' ? mb_substr($g('empresa_nome'), 0, 80) : $query['empresa']) : 'Empresa: todas as liberadas';
        if (isset($query['transportadora'])) $partes[] = 'Transportadora: ' . ($g('transportadora_nome') !== '' ? mb_substr($g('transportadora_nome'), 0, 80) : $query['transportadora']);
        if (isset($query['origem'])) $partes[] = 'Origem: ' . implode(', ', array_map(fn($o) => self::ORIGENS[$o] ?? $o, explode(',', $query['origem'])));
        if (isset($query['ultima'])) $partes[] = 'Só a última ocorrência de cada nota';
        if (!empty($dados->truncado)) $partes[] = 'ATENÇÃO: limitado às primeiras ' . number_format((int) $dados->total, 0, ',', '.') . ' linhas; reduza o período';
        $descricao = implode(' · ', $partes);

        $e = fn($t) => esc((string) $t);
        $previsao = isset($query['previsao']);
        $cabecalho = '<table class="lista"><thead><tr><th style="width:9%">Data/hora</th><th style="width:8%" class="num">Nota</th><th style="width:7%" class="num">Pedido</th>'
            . '<th style="width:9%">Saída</th>' . ($previsao ? '<th style="width:8%">Previsão</th>' : '')
            . '<th>Cliente</th><th style="width:20%">Transportadora</th><th style="width:12%">Marketplace</th><th style="width:10%">Usuário</th></tr></thead><tbody>';
        $colspan = $previsao ? 9 : 8;
        $linha = fn($l, $comOcorrencia = false) => '<tr><td>' . $e(self::dataHora($l->data_hora ?? '')) . '</td><td class="num">' . $e(($l->numero_nf ?? '') . (($l->serie ?? '') !== '' ? '/' . $l->serie : '')) . '</td>'
            . '<td class="num">' . $e((int) ($l->pedido ?? 0) ?: '') . '</td><td>' . $e(self::dataBr($l->data_saida ?? '')) . '</td>' . ($previsao ? '<td>' . $e(self::dataBr($l->previsao ?? '')) . '</td>' : '')
            . '<td>' . $e($l->cliente_nome ?? '') . ($comOcorrencia ? '<div class="sub">' . $e($l->ocorrencia ?? '') . '</div>' : '') . '</td>'
            . '<td>' . $e($l->transportadora_nome ?? '') . (($l->transportadora_cidade ?? '') !== '' ? '<div class="sub">' . $e(trim($l->transportadora_cidade . ' - ' . ($l->transportadora_uf ?? ''), ' -')) . '</div>' : '') . '</td>'
            . '<td>' . $e($l->marketplace ?? '') . '</td><td>' . $e($l->usuario ?? '') . '</td></tr>';

        $html = '';
        $total = 0;
        if ($formato === 'agrupado') {
            foreach ($dados->grupos ?? [] as $grupo) {
                $html .= '<h3>' . $e($grupo->ocorrencia) . ' <span class="qtd">(' . number_format((int) $grupo->total, 0, ',', '.') . ')</span></h3>';
                foreach (array_chunk($grupo->notas, 100) as $bloco) {
                    $html .= $cabecalho . implode('', array_map(fn($l) => $linha($l), $bloco)) . '</tbody></table>';
                }
                $total += (int) $grupo->total;
            }
        } else {
            // Por ocorrência (como o desktop): título de cada ocorrência e as notas abaixo
            $atual = null;
            $abertas = 0;
            foreach ($dados->data ?? [] as $l) {
                if ($l->ocorrencia !== $atual || $abertas >= 100) {
                    if ($atual !== null) $html .= '</tbody></table>';
                    if ($l->ocorrencia !== $atual) $html .= '<h3>' . $e($l->ocorrencia ?: '(sem ocorrência)') . '</h3>';
                    $html .= $cabecalho;
                    $atual = $l->ocorrencia;
                    $abertas = 0;
                }
                $html .= $linha($l);
                $abertas++;
                $total++;
            }
            if ($atual !== null) $html .= '</tbody></table>';
        }
        if ($total === 0) {
            $html .= $cabecalho . '<tr><td colspan="' . $colspan . '">Nenhuma ocorrência com os filtros aplicados.</td></tr></tbody></table>';
        }
        $estilos = 'h3{font-size:10px;margin:10px 0 3px;color:#2b3a4a}h3 .qtd{color:#5b6b7c;font-weight:normal}'
            . '.lista{width:100%;border-collapse:collapse;font-size:7.6px;margin-bottom:4px}.lista th{background:#eef1f4;text-align:left;padding:3px 4px}'
            . '.lista td{border-bottom:1px solid #e3e8ee;padding:3px 4px;vertical-align:top}.lista .num{text-align:right}.sub{color:#5b6b7c;font-size:7px}';
        $titulo = $formato === 'agrupado' ? 'Ocorrências de entrega agrupadas' : 'Ocorrências de entrega por nota';
        return (new Exportacao($this->curl))->pdf('ocorrencias-de-entrega-' . $formato . '-' . date('Ymd-Hi'), $titulo, [], [], $descricao, 'landscape', [
            'corpo' => $html, 'estilos' => $estilos, 'total' => $total,
        ]);
    }

    private function descreverFiltros(array $f): string
    {
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $partes = [];
        if (!empty($f['data_inicial']) || !empty($f['data_final'])) {
            $partes[] = 'Período: ' . (!empty($f['data_inicial']) ? self::dataBr($f['data_inicial']) : 'início') . ' a ' . (!empty($f['data_final']) ? self::dataBr($f['data_final']) : 'hoje');
        }
        if (!empty($f['situacao'])) {
            $partes[] = 'Situação: ' . ($f['situacao'] === 'pendente' ? 'Pendentes de vínculo' : implode(', ', array_map(fn($s) => self::SITUACOES[$s] ?? $s, explode(',', $f['situacao']))));
        }
        if (!empty($f['efeito'])) $partes[] = 'Efeito: ' . implode(', ', array_map(fn($s) => self::EFEITOS[$s] ?? $s, explode(',', $f['efeito'])));
        if (!empty($f['transportadora'])) $partes[] = 'Transportadora: ' . ($g('transportadora_nome') !== '' ? mb_substr($g('transportadora_nome'), 0, 80) : $f['transportadora']);
        if (!empty($f['empresa'])) $partes[] = 'Empresa: ' . ($g('empresa_nome') !== '' ? mb_substr($g('empresa_nome'), 0, 80) : $f['empresa']);
        if (!empty($f['arquivo'])) $partes[] = 'Arquivo nº ' . $f['arquivo'];
        if (!empty($f['ultima_por_nota'])) $partes[] = 'Só a última ocorrência de cada nota';
        if (!empty($f['texto'])) $partes[] = 'Busca: "' . $f['texto'] . '"';
        if (!empty($f['avancado'])) {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') !== '' ? $g('avancado_texto') : 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todas as ocorrências';
    }

    private static function dataHora(string $valor): string
    {
        return preg_match('/^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})/', $valor, $m) ? "{$m[3]}/{$m[2]}/{$m[1]} {$m[4]}:{$m[5]}" : '';
    }

    private static function dataBr(string $valor): string
    {
        return preg_match('/^(\d{4})-(\d{2})-(\d{2})/', $valor, $m) && $m[1] > '1900' ? "{$m[3]}/{$m[2]}/{$m[1]}" : '';
    }
}
