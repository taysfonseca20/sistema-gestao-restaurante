import {novo,calcular} from '../../js/fechamento.js?v=20261226-2a';
export const dataDemo='2026-12-18';
const nomes=['Unidade Centro','Unidade Jardim','Unidade Praça'];
const pontos=nomes.map((nome,i)=>({id:'p'+i,nome,codigo:['CENTRO','JARDIM','PRACA'][i],status:'confirmado'}));
const maquinas=[['CENTRO-01',0,'Crédito, Pix','ValeCard, Ticket VR'],['CENTRO-02',0,'Débito',''],['JARDIM-01',1,'Crédito, Débito, Pix',''],['JARDIM-02',1,'Benefício','Vale Shopping'],['PRACA-01',2,'Crédito, Débito, Pix','']].map(([codigo,p,modalidades,beneficios])=>({id:codigo,nome:codigo,codigo,ponto:pontos[p].id,operadora:'Operadora fictícia',modalidades,beneficios,status:'confirmado'}));
const ben=['ValeCard','Ticket VR','Vale Shopping','Vale-alimentação','Vale-refeição'].map((nome,i)=>({id:'b'+i,nome,status:'confirmado'}));
export const catalogo={versao:2,empresa:{nomeFantasia:{valor:'Essência & Sabor · demonstração'}},pontos,equipamentos:maquinas,beneficios:ben,contas:[{id:'conta',nome:'Conta bancária fictícia'}],fornecedores:[{id:'fornecedor',nome:'Mercado Exemplo'}],operadoras:[{id:'op',nome:'Operadora fictícia'}],setores:[{id:'setor',nome:'Cozinha'}],condicoes:[],produtos:[1050,1000,900].map((c,i)=>({id:'pr'+i,nome:['Marmita Centro','Marmita Jardim','Marmita Praça'][i],precoCentavos:2000,custoCentavos:c})),preparacao:[{id:'h1',valorCentavos:50000},{id:'h2',valorCentavos:23000}]};
let seq=0;const uid=()=> '12345678-1234-4234-8234-'+String(++seq).padStart(12,'0');
const specs=[
 {abertura:20000,contado:24000,v:[['Crédito','CENTRO-01',18000,540],['Débito','CENTRO-02',12000,180],['Pix','CENTRO-01',15000,75],['Dinheiro',null,9000,0],['Benefício','CENTRO-01',6000,348,'b0'],['Benefício','CENTRO-01',10000,520,'b1']],d:[22000,12000,5000],q:35},
 {abertura:15000,contado:18000,v:[['Crédito','JARDIM-01',24000,720],['Débito','JARDIM-01',16000,240],['Pix','JARDIM-01',13500,95],['Dinheiro',null,6500,0],['Benefício','JARDIM-02',8000,576,'b2']],d:[19500,11500,3000],q:34},
 {abertura:10000,contado:17500,v:[['Crédito','PRACA-01',13000,390],['Débito','PRACA-01',7000,164],['Pix','PRACA-01',10000,60],['Dinheiro',null,10000,0]],d:[13500,8500,2500],q:20}
];
export const fechamentos=specs.map((s,i)=>{
 let f={...novo(pontos[i].id,dataDemo),id:uid(),revisao:1,status:'concluido',abertura:s.abertura,abertura_origem:'Contagem inicial',contado:s.contado,justificativa:i===1?'Diferença de R$ 5,00 conferida.':'',vendas_confirmadas:true,despesas_confirmadas:true};
 f.vendas=s.v.map(([meio,equipamento_id,bruto,taxa,beneficio_id])=>({id:uid(),meio,equipamento_id,beneficio_id:beneficio_id||null,bruto,desconto:0,taxa,taxa_fonte:taxa?'comprovante':'isento',juros:0,tributo:0,recebido:['Dinheiro','Pix'].includes(meio)?bruto-taxa:0,data_recebimento:['Dinheiro','Pix'].includes(meio)?dataDemo:null,data_prevista:'2026-12-21',conta_id:meio==='Dinheiro'?null:'conta',tipo:'resumo'}));
 f.despesas=[{valor:s.d[2],pago:s.d[2],meio:'Dinheiro',descricao:'Despesa em dinheiro'},{valor:s.d[0]-s.d[2],pago:s.d[1]-s.d[2],meio:'Pix',conta_id:'conta',descricao:'Despesa operacional'}].map(x=>({...x,id:uid(),natureza:'direta',categoria:'Operacional',data_pagamento:dataDemo,vencimento:dataDemo}));
 f.produtos=[{id:uid(),produto_id:'pr'+i,nome:catalogo.produtos[i].nome,quantidade:s.q,preco:2000,custo:catalogo.produtos[i].custoCentavos}];
 f.resumo=calcular(f);return f;
});
export function mockApi(){let rows=structuredClone(fechamentos);return {async listarFechamentos(e,de,ate){return structuredClone(rows.filter(x=>x.data>=de&&x.data<=ate))},async carregarFechamento(e,p,d){return structuredClone(rows.find(x=>x.ponto_id===p&&x.data===d)||null)},async salvarFechamento(e,f,acao,motivo){let i=rows.findIndex(x=>x.ponto_id===f.ponto_id&&x.data===f.data);if(i>=0&&rows[i].revisao!==f.revisao)throw Error('Revisão divergente');let row={...structuredClone(f),id:f.id||uid(),revisao:f.revisao+1,status:acao==='concluir'?'concluido':acao==='conferir'?'conferido':'rascunho',resumo:calcular(f)};if(i<0)rows.push(row);else rows[i]=row;return structuredClone(row)}}}
