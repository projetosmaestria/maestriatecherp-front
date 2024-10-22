const api_url = 'http://localhost:3000';
//const api_url = 'https://linessl.xkeysti.com.br:3002';

const key_maps = 'AIzaSyD_BJ_pQVjqKYfYTv2DOoI88dnwyau6qWs'

let headers = {
    'Accept': 'application/json',
    'Content-Type': 'application/json',
    'token-api-sax': "17e721a855359a664c490ebac.69afb23afc3ffcf250bc463d3",
    'x-access-token': localStorage.getItem("x-access-token"),
    'Access-Control-Allow-Origin': '*',
    "Access-Control-Allow-Headers": "Origin, X-Request-Width, Content-Type, Accept"
};

function StatusPedidoExtenso(index){
    switch(index){
        case 'AI': return 'Aprovado Integral'
        case 'AP': return 'Aprovado Parcial'
        case 'EA': return 'Em andamento'
        case 'RE': return 'Reprovado'
        case 'FI': return 'Faturado Integral'
        case 'FP': return 'Faturado Parcial'
        case 'BM': return 'Baixa Manual'
        case 'CA': return 'Cancelado'
    }
}