<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\LeitorPlanilha;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;

/**
 * Venda e Faturamento > Utilitários > Importação de Produtos (TFrmImportarProdutos do desktop). O front lê a planilha
 * (general/product_import/ler), a API mostra a prévia (POST /importacao_produtos/previa) e importa os produtos novos
 * numa transação (POST /importacao_produtos). Permissão 009.02 (o desktop não pedia nenhuma).
 */
class Product_import extends BaseController
{
    private const PERMISSAO = '009.02';
    private const COLUNAS = ['DESCRICAO DO PRODUTO', 'DESCRICAO RES', 'IDENT 1', 'IDENTIFICACAO 2', 'COD. BARRA', 'UNIDADE', 'UNIDADE DESCRIÇÃO',
        'GRUPO', 'SUBGRUPO', 'MARCA', 'TIPO DE PRODUTO', 'COD.NCM', 'QUANTIDADE', 'CUSTO MEDIO', 'P.VENDA'];
    private const LIMITE = 5000;
    private const TIPOS = ['Consumível', 'Matéria-prima', 'Material de consumo', 'Material de montagem', 'Material p/ constr./refor.', 'Material p/ escritório',
        'Patrimônio', 'Produto acabado', 'Produto para revenda', 'Produto para locação', 'Mão de Obra', 'Maquina/Ferramenta'];

    public function index()
    {
        if ($negado = sem_permissao(self::PERMISSAO)) {
            return $negado;
        }
        return view('general/product_import/index', [
            'pagetitle' => 'Importação de Produtos',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'colunas' => self::COLUNAS,
            'styles' => ['/plugins/toastr/toastr.min.css'],
            'scripts' => ['/plugins/toastr/toastr.min.js'],
            'scripts_m' => ['/dist/js/general/product_import/index.js'],
        ]);
    }

    /** POST general/product_import/ler (multipart: arquivo) — as linhas da planilha, na ordem das colunas do modelo. */
    public function ler()
    {
        if (!has_permission(self::PERMISSAO)) {
            return $this->response->setStatusCode(403)->setJSON(['message' => aviso_permissao(self::PERMISSAO)]);
        }
        $r = (new LeitorPlanilha())->ler($this->request->getFile('arquivo'), count(self::COLUNAS), self::LIMITE);
        return isset($r['erro']) ? $this->response->setStatusCode(422)->setJSON(['message' => $r['erro']]) : $this->response->setJSON($r);
    }

    /** GET general/product_import/modelo — planilha modelo (a da wiki) com exemplo e a aba dos tipos de produto. */
    public function modelo()
    {
        if (!has_permission(self::PERMISSAO)) {
            return $this->response->setStatusCode(403)->setBody('Sem permissão (009.02).');
        }
        $planilha = new Spreadsheet();
        $aba = $planilha->getActiveSheet();
        $aba->setTitle('Produtos');
        $aba->fromArray([self::COLUNAS, ['PRODUTO DE EXEMPLO 10MM', 'PRODUTO EXEMPLO', '513', 'EX10', '7891234567895', 'UN', 'UNIDADE', 'ACESSORIOS', 'ABRACADEIRAS',
            'MARCA EXEMPLO', 8, '7326.90.90', 0, 1.99, 6.42]], null, 'A1', true);
        $aba->getStyle('A1:O1')->getFont()->setBold(true);
        foreach (range('A', 'O') as $coluna) {
            $aba->getColumnDimension($coluna)->setAutoSize(true);
        }
        // Códigos como texto (não perdem zeros nem viram notação científica)
        foreach (['C', 'D', 'E', 'L'] as $coluna) {
            $aba->getStyle("{$coluna}:{$coluna}")->getNumberFormat()->setFormatCode('@');
        }
        $tipos = $planilha->createSheet();
        $tipos->setTitle('Tipos de produto');
        $tipos->fromArray(array_merge([['CÓDIGO', 'TIPO DE PRODUTO (coluna K)']], array_map(fn($t, $i) => [$i, $t], self::TIPOS, array_keys(self::TIPOS))), null, 'A1', true);
        $tipos->getStyle('A1:B1')->getFont()->setBold(true);
        $tipos->getColumnDimension('B')->setAutoSize(true);
        $planilha->setActiveSheetIndex(0);
        ob_start();
        (new Xlsx($planilha))->save('php://output');
        return $this->response->download('modelo_importacao_produtos.xlsx', ob_get_clean())
            ->setContentType('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    }
}
