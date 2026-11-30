<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\ListagemVendas;

class Sales extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-buttons/js/dataTables.buttons.min.js',
            '/plugins/datatables-buttons/js/buttons.bootstrap4.min.js',
            '/plugins/jszip/jszip.min.js',
            '/plugins/pdfmake/vfs_fonts.js',
            '/plugins/datatables-buttons/js/buttons.html5.min.js',
            '/plugins/datatables-buttons/js/buttons.print.min.js',
            '/plugins/datatables-buttons/js/buttons.colVis.min.js',
            '/plugins/datatables-buttons/js/pdfmake.min.js',
            '/plugins/datatables-buttons/js/vfs_fonts.js',
            '/plugins/moment/moment.min.js',
            '/plugins/inputmask/jquery.inputmask.min.js',
            '/plugins/toastr/toastr.min.js',
            '/plugins/select2/js/select2.full.min.js',
        ];

        $this->scripts_m = [];

        $this->context = [
            'pagetitle' => "Vendas",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => $this->styles,
            'scripts' => $this->scripts,
            'scripts_m' => $this->scripts_m
        ];
        helper(['url', 'Form', 'Curl', 'Params']);
    }

    // Listagem no padrão de telas (App\Libraries\ListagemVendas); os formulários abaixo continuam os antigos
    public function index() {
        return ListagemVendas::tela('pedidos');
    }

    public function exportar($formato = 'xlsx') {
        return ListagemVendas::exportar('pedidos', (string) $formato, $this->request);
    }

    /** Planilha dos produtos e serviços dos registros (filtrados, selecionados ou um só), 017.64 em orçamentos. */
    public function exportarItens($formato = 'xlsx') {
        return ListagemVendas::exportarItens('pedidos', (string) $formato, $this->request);
    }

    /**
     * Mais ações > Comissão marketplace > Imprimir: o demonstrativo do pedido em PDF no modelo de relatório padrão
     * (GET /pedidos_venda/:id/comissao_marketplace). Permissões 696.01 (Acessar) e 696.06 (Relatório).
     */
    public function comissaoMarketplacePdf($id = null)
    {
        foreach (['696.01', '696.06'] as $codigo) {
            if ($negado = sem_permissao($codigo)) {
                return $negado;
            }
        }
        $id = (int) $id;
        $curl = \Config\Services::curlrequest(curl_opts());
        $resposta = $curl->request('GET', 'pedidos_venda/' . $id . '/comissao_marketplace', ['http_errors' => false]);
        $d = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($d->pedido)) {
            $motivo = isset($d->message) ? strip_tags(str_replace('<br>', ' ', $d->message)) : '';
            return $this->response->setStatusCode($resposta->getStatusCode() === 403 ? 403 : ($resposta->getStatusCode() === 404 ? 404 : 502))
                ->setBody('Não foi possível gerar o demonstrativo da comissão marketplace. ' . ($motivo ?: 'Volte e tente novamente.'));
        }
        $moeda = fn($v) => ($v < 0 ? '− ' : '') . 'R$ ' . number_format(abs((float) $v), 2, ',', '.');
        $p = $d->pedido;
        $r = $d->resumo;
        $filtros = implode(' · ', array_filter([
            'Pedido ' . $p->codigo,
            $p->marketplace ? ($p->intermediador ?: 'Marketplace sem intermediador') : 'Venda sem marketplace',
            $p->id_interna ? 'Id. interna ' . $p->id_interna : '',
            $p->pedido_externo ? 'Pedido no canal ' . $p->pedido_externo : '',
            $p->cliente,
            'Resultado ' . $moeda($r->resultado) . ($r->margem === null ? '' : ' (margem ' . number_format($r->margem, 1, ',', '.') . '%)'),
        ]));
        $colunas = [
            ['titulo' => 'Quadro', 'largura' => '16%'], ['titulo' => 'Descrição', 'largura' => '44%'],
            ['titulo' => 'Origem', 'largura' => '22%'], ['titulo' => 'Valor', 'largura' => '18%', 'classe' => 'num direita'],
        ];
        $linhas = [];
        if (!empty($d->sem_dados)) {
            $linhas[] = ['—', $d->mensagem, '', ''];
        } else {
            foreach ($d->quadro_pedido as $l) {
                $linhas[] = ['Pedido', $l->descricao, $l->origem_rotulo, $moeda($l->valor)];
            }
            $linhas[] = ['Pedido', ['texto' => 'Total do pedido', 'sub' => ''], '', $moeda($d->total_pedido)];
            foreach ($d->detalhes as $l) {
                $obs = trim(($l->conta ? '' : 'Não somado. ') . ($l->observacao ?? ''));
                $linhas[] = ['Comissões e detalhes', ['texto' => $l->descricao, 'sub' => $obs], $l->origem_rotulo, $moeda($l->valor)];
            }
            $linhas[] = ['Comissões e detalhes', 'Total dos detalhes', '', $moeda($d->total_detalhes)];
            if (!empty($d->frete)) {
                $linhas[] = ['Frete', 'Frete real (informado pelo canal)', '', $moeda($d->frete->real)];
                $linhas[] = ['Frete', 'Cobrado pelo canal', '', $moeda($d->frete->canal)];
                $linhas[] = ['Frete', 'Empresa' . ($d->frete->empresa_dc === 'C' ? ' (a pagar)' : ' (sobra)'), '', $moeda($d->frete->empresa)];
            }
            $linhas[] = ['Resultado', ['texto' => 'Resultado do pedido', 'sub' => 'Margem ' . ($r->margem === null ? '—' : number_format($r->margem, 1, ',', '.') . '%') . ' (resultado ÷ valor de venda)'], '', $moeda($r->resultado)];
        }
        $exportacao = new \App\Libraries\Exportacao($curl);
        return $exportacao->pdf('comissao-marketplace-pedido-' . $p->codigo, 'Comissão marketplace do pedido ' . $p->codigo, $colunas, $linhas, $filtros);
    }

    /**
     * Mais ações > Laudo técnico > Relatório (PDF): o laudo da OS com as fotos, no modelo de relatório padrão, como o
     * "Visualizar" do laudo do desktop (LaudoTecnico.pas, 017.46). Dados de GET /pedidos_venda/:id/laudo?impressao=1.
     */
    public function laudoPdf($id = null)
    {
        foreach (['017.44', '017.46'] as $codigo) {
            if ($negado = sem_permissao($codigo)) {
                return $negado;
            }
        }
        $id = (int) $id;
        $curl = \Config\Services::curlrequest(curl_opts());
        $resposta = $curl->request('GET', 'pedidos_venda/' . $id . '/laudo', ['http_errors' => false, 'query' => ['impressao' => 1]]);
        $d = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($d->registro)) {
            $motivo = isset($d->message) ? strip_tags(str_replace('<br>', ' ', $d->message)) : '';
            return $this->response->setStatusCode(in_array($resposta->getStatusCode(), [403, 404], true) ? $resposta->getStatusCode() : 502)
                ->setBody('Não foi possível gerar o relatório do laudo técnico. ' . ($motivo ?: 'Volte e tente novamente.'));
        }
        $r = $d->registro;
        $l = $d->laudo;
        $dataBr = fn($v) => $v ? implode('/', array_reverse(explode('-', substr((string) $v, 0, 10)))) : '';
        $nome = $r->entidade . ' ' . $r->codigo;

        // Fotos (até 30) como data URI: o Dompdf não busca na API (isRemoteEnabled desligado) e a imagem exige o token
        $fotos = [];
        foreach (array_slice($d->fotos ?? [], 0, 30) as $f) {
            $img = $curl->request('GET', 'pedidos_venda/' . $id . '/laudo/fotos/' . (int) $f->codigo . '/imagem', ['http_errors' => false, 'query' => ['largura' => 900]]);
            $tipo = strtolower(trim(explode(';', $img->getHeaderLine('Content-Type'))[0]));
            if ($img->getStatusCode() === 200 && in_array($tipo, ['image/jpeg', 'image/png', 'image/gif'], true)) {
                $fotos[] = ['src' => 'data:' . $tipo . ';base64,' . base64_encode((string) $img->getBody()), 'descricao' => $f->descricao, 'seq' => $f->seq];
            } else {
                $fotos[] = ['src' => null, 'descricao' => $f->descricao, 'seq' => $f->seq];
            }
        }

        $e = fn($t) => esc((string) $t);
        $corpo = '<table class="laudo-dados"><tr>'
            . '<td><span class="rotulo">Cliente</span>' . $e(trim($r->cliente_codigo . ' - ' . ($r->cliente_nome ?? ''))) . (!empty($r->cliente_documento) ? '<div class="sub">' . $e($r->cliente_documento) . '</div>' : '') . '</td>'
            . '<td><span class="rotulo">Técnico</span>' . ($l && $l->tecnico ? $e($l->tecnico . ' - ' . $l->tecnico_nome) : '—') . '</td>'
            . '<td><span class="rotulo">Data e hora do laudo</span>' . ($l ? $e(trim($dataBr($l->data) . ' ' . ($l->hora ?? ''))) : '—') . '</td>'
            . '</tr></table>';
        $corpo .= '<h2>Laudo</h2><div class="laudo-texto">' . ($l && trim((string) $l->descricao) !== '' ? nl2br($e($l->descricao)) : '<span class="sub">' . ($l ? 'Laudo sem descrição.' : 'Esta OS ainda não tem laudo.') . '</span>') . '</div>';
        if ($fotos) {
            $corpo .= '<h2>Fotos (' . count($fotos) . ')</h2><table class="laudo-fotos">';
            foreach (array_chunk($fotos, 2) as $par) {
                $corpo .= '<tr>';
                foreach ($par as $f) {
                    $corpo .= '<td>' . ($f['src'] ? '<img src="' . $f['src'] . '" alt="">' : '<div class="sem-imagem">Imagem não encontrada</div>')
                        . '<div class="legenda">' . (int) $f['seq'] . '. ' . $e($f['descricao']) . '</div></td>';
                }
                $corpo .= count($par) === 1 ? '<td></td></tr>' : '</tr>';
            }
            $corpo .= '</table>';
            if (count($d->fotos) > 30) {
                $corpo .= '<p class="sub">Mostradas as 30 primeiras de ' . count($d->fotos) . ' fotos.</p>';
            }
        }
        $estilos = '.laudo-dados { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
            .laudo-dados td { width: 33%; vertical-align: top; padding: 4px 6px; border: 1px solid #dde2e8; }
            .rotulo { display: block; font-size: 7pt; text-transform: uppercase; color: #6b7280; }
            h2 { font-size: 10pt; color: #3d5170; margin: 10px 0 4px; }
            .laudo-texto { border: 1px solid #dde2e8; padding: 8px; line-height: 1.5; }
            .laudo-fotos { width: 100%; border-collapse: collapse; }
            .laudo-fotos td { width: 50%; padding: 4px; vertical-align: top; text-align: center; page-break-inside: avoid; }
            .laudo-fotos img { max-width: 100%; max-height: 260px; }
            .legenda { font-size: 7.5pt; color: #374151; margin-top: 2px; }
            .sem-imagem { padding: 40px 0; border: 1px dashed #c4c9d0; color: #6b7280; }';
        $filtros = implode(' · ', array_filter([$nome, $r->empresa ?? '', !empty($r->data_cadastro) ? 'Cadastro ' . $dataBr($r->data_cadastro) : '', !empty($r->contato) ? 'Contato ' . $r->contato : '']));
        $exportacao = new \App\Libraries\Exportacao($curl);
        $extra = ['corpo' => $corpo, 'estilos' => $estilos, 'total' => 1];
        if (!empty($d->empresa)) {
            $extra['empresa'] = $d->empresa;
        }
        return $exportacao->pdf('laudo-tecnico-' . $r->codigo, 'Laudo técnico · ' . $nome, [], [], $filtros, 'portrait', $extra);
    }

    public function type()
    {
        return view('general/sales/type', $this->context);
    }

    public function create(){
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        $this->scripts[] = '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js';
        $this->scripts[] = '/plugins/bs-custom-file-input/bs-custom-file-input.min.js';
        $this->scripts[] = '/plugins/toastr/toastr.min.js';
        $this->scripts[] = '/plugins/datatables/dataTables.editor.min.js';
        $this->scripts[] = '/dist/js/pages/sales_contents.js';
        // sales_new.js usa import: precisa ir como módulo (antes ia em scripts e dava "Cannot use import statement outside a module")
        $this->scripts_m[] = '/dist/js/api_config.js';
        $this->scripts_m[] = '/dist/js/pages/sales_new.js';
        $this->scripts_m[] = '/dist/js/pages/sales.js';
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['scripts'] = $this->scripts;

        return view('sales/create', $this->context);
    }

    public function edit($id) {
        $this->scripts[] = '/plugins/bootstrap-switch/js/bootstrap-switch.min.js';
        $this->scripts_m[] = '/dist/js/general/sales/edit.js';
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['id'] = $id;
        return view('general/sales/form', $this->context);
    }

    public function view($id) {
        $this->scripts[] = '/plugins/bootstrap-switch/js/bootstrap-switch.min.js';
        $this->scripts_m[] = '/dist/js/general/sales/view.js';
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['id'] = $id;
        return view('general/sales/form', $this->context);
    }

    // Nova OS: no desktop usa o formulário único (Sales::budget com tipo 3); no celular continua a tela própria
    public function work_order(){
        if (!session()->get('mobile')) {
            return redirect()->to(base_url('sales/budget?tipo=3'));
        }
        $this->styles[] = '/plugins/bs-stepper/css/bs-stepper.min.css';
        //$this->scripts_m[] = '/dist/js/pages/sales_modules/helper_form_sale.js';

        if(session()->get('mobile'))
            $this->scripts_m[] = '/dist/js/pages/sales_mobile.js';
        else
            $this->scripts_m[] = '/dist/js/pages/sales_new.js';

        $this->scripts_m[] = '/dist/js/pages/sales.js';
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['styles'] = $this->styles;
        $this->context['estados'] = get_uf();
        $this->context['baseURI'] = api_url_empresa(true);
        
        if (session()->get('mobile')) {
            return view('general/sales/m_work_order', $this->context);
        }
        return view('general/sales/work_order', $this->context);
    }

}
