import test from 'node:test';
import assert from 'node:assert/strict';
import {calcular,validar,resumir,taxaCentavos,novo,compatibilidade,csvSeguro} from '../js/fechamento.js';
import {extrairCandidatos} from '../js/comprovantes.js';
import {catalogo,fechamentos,dataDemo,mockApi} from './fixtures/fechamento-demo.mjs';
const clone=()=>structuredClone(fechamentos[0]);
test('três pontos válidos, com valores calculados independentemente',()=>{for(const f of fechamentos)assert.deepEqual(validar(f,catalogo,true),[]);const r=resumir(fechamentos,catalogo.pontos,dataDemo);assert.equal(r.completo,true);for(const [k,v] of Object.entries({bruto:178000,taxas:3908,liquido:174092,recebido:63770,aReceber:110322,despesas:55000,pagas:32000,pendentes:23000,diferenca:-500,resultadoParcial:30342}))assert.equal(r.s[k],v,k)});
test('físico esperado por ponto e apenas dinheiro físico',()=>{assert.deepEqual(fechamentos.map(f=>calcular(f).esperado),[24000,18500,17500]);assert.deepEqual(fechamentos.map(f=>calcular(f).diferenca),[0,-500,0])});
test('rascunho não soma no consolidado',()=>{let f=structuredClone(fechamentos);f[1].status='rascunho';let r=resumir(f,catalogo.pontos,dataDemo);assert.equal(r.fechados,2);assert.equal(r.s.bruto,110000);assert.equal(r.completo,false)});
test('taxa contratual arredondada em centavos, não em ponto flutuante',()=>{assert.equal(taxaCentavos(15000,0,50),75);assert.equal(taxaCentavos(10001,0,275),275);assert.equal(taxaCentavos(100,101,5),null)});
test('não aceita maquininha de outro ponto',()=>{let f=clone();f.vendas[0].equipamento_id='JARDIM-01';assert.equal(compatibilidade(catalogo,f.ponto_id,f.vendas[0]),false);assert.ok(validar(f,catalogo,true).length)});
test('não aceita benefício em terminal sem autorização',()=>{let f=clone();f.vendas[4].equipamento_id='CENTRO-02';assert.ok(validar(f,catalogo,true).length)});
test('duplicidade de comprovante e resumo contra transação',()=>{let f=clone();f.documentos=[{hash:'a'.repeat(64)},{hash:'a'.repeat(64)}];f.vendas.push({...f.vendas[0],id:'other',tipo:'transacao'});assert.ok(validar(f,catalogo,true).length>=2)});
test('diferença física exige justificativa',()=>{let f=structuredClone(fechamentos[1]);f.justificativa='';assert.ok(validar(f,catalogo,true).some(e=>e.includes('Justifique')))});
test('despesa a pagar não reduz o caixa físico',()=>{let f=clone(),s=calcular(f);assert.equal(s.pendentes,10000);assert.equal(s.despesasDinheiro,5000)});
test('não fabrica líquido ou lucro se custo ou taxa desconhecidos',()=>{let f=clone();f.vendas[0].taxa=null;f.produtos[0].custo=null;let s=calcular(f);assert.equal(s.incompleto,true);assert.equal(s.resultadoParcial,null);assert.ok(validar(f,catalogo,true).length)});
test('abertura nova não é caixa zero presumido',()=>{let f=novo('p0',dataDemo);assert.equal(calcular(f).esperado,null);assert.ok(validar(f,catalogo,true).length)});
test('documento de maquininha lê valor impresso e ignora total como venda',()=>{let r=extrairCandidatos({lines:['Ponto: Unidade Centro','Terminal: CENTRO-01','Relatório de vendas','Crédito R$ 180,00','Pix R$ 150,00','Total R$ 330,00']});assert.deepEqual(r.map(x=>x.valor),[18000,15000]);assert.equal(r[0].totalImpresso,33000)});
test('compra paga por Pix não é venda',()=>{let r=extrairCandidatos({lines:['Nota de compra','Fornecedor: Mercado Teste','Pix R$ 25,00','Total R$ 25,00']});assert.equal(r[0].kind,'despesa');assert.equal(r[0].valor,2500)});
test('imagem sem valor legível requer preenchimento',()=>{let r=extrairCandidatos({lines:['Crédito ???']});assert.equal(r[0].valor,null)});
test('CSV neutraliza fórmulas',()=>assert.equal(csvSeguro('=HYPERLINK("https://exemplo")'),'"\'=HYPERLINK(""https://exemplo"")"'));
test('adaptador fictício conserva dados e trata revisão simultânea',async()=>{let api=mockApi(),f=await api.carregarFechamento('demo','p0',dataDemo);let r=await api.salvarFechamento('demo',f,'reabrir','Conferência');assert.equal(r.revisao,2);await assert.rejects(api.salvarFechamento('demo',f),/Revisão divergente/)});

test('fixture canônica: cada ponto tem a taxa, custo e resultado aprovados',()=>{
 const esperado=[[70000,1663,68337,23925,44412,22000,12000,10000,34550,11787],[68000,1631,66369,19905,46464,19500,11500,8000,34600,12269],[40000,614,39386,19940,19446,13500,8500,5000,19600,6286]];
 for(const [i,f] of fechamentos.entries()){const s=calcular(f);assert.deepEqual(['bruto','taxas','liquido','recebido','aReceber','despesas','pagas','pendentes','custos','resultadoParcial'].map(k=>s[k]),esperado[i]);}
 assert.deepEqual(fechamentos[0].vendas.map(x=>x.taxa),[558,210,75,0,270,550]);
 assert.deepEqual(fechamentos[1].vendas.map(x=>x.taxa),[912,304,95,0,320]);
 assert.deepEqual(fechamentos[2].vendas.map(x=>x.taxa),[429,125,60,0]);
});
test('despesa adicional de R$ 100 na Praça deixa resultado parcial negativo',()=>{const f=structuredClone(fechamentos[2]);f.despesas.push({valor:10000,pago:0,natureza:'direta'});assert.equal(calcular(f).resultadoParcial,-3714)});

test('relatório multiponto preserva o contexto de terminal e ponto de cada linha',()=>{let r=extrairCandidatos({lines:['Relatório de vendas','Data: 18/12/2026','Ponto: Unidade Centro','Terminal: CENTRO-01','Crédito R$ 180,00','Total R$ 180,00','Ponto: Unidade Jardim','Terminal: JARDIM-01','Débito R$ 160,00','Total R$ 160,00']});assert.deepEqual(r.map(x=>[x.ponto,x.equipamento,x.valor]),[['Unidade Centro','CENTRO-01',18000],['Unidade Jardim','JARDIM-01',16000]]);assert.equal(r[0].data,'2026-12-18');assert.notEqual(r[0].key,r[1].key)});
