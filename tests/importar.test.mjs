import test from 'node:test';
import assert from 'node:assert/strict';
import {interpretar,reconciliar,aplicarImportacao} from '../js/importar.js';
import {vazio} from '../js/cloud.js';
const origem={arquivo:'ficticio.xlsx'};
test('importação reconhece pontos, máquinas, benefícios e condições',()=>{
 const t=[
 {label:'Pontos',rows:[['Código','Ponto de venda'],['U1','Loja'],['U2','Ponto A']]},
 {label:'Máquinas',rows:[['ID','Operadora','Ponto','Modalidades','Benefícios'],['M1','Rede','Loja','Crédito, débito','ValeCard, Vale Shopping']]},
 {label:'Benefícios',rows:[['Código','Benefício'],['B1','ValeCard'],['B2','Vale Shopping']]},
 {label:'Taxas',rows:[['Equipamento','Modalidade','Taxa','Prazo'],['M1','Crédito','3,20%','D+30']]}];
 const r=interpretar(t,[],origem);assert.equal(r.items.length,6);assert.equal(r.items.at(-1).dados.taxa,3.2);assert.equal(r.items[2].dados.ponto,'Loja');
});
test('preço divergente é sinalizado, não cria dois produtos e preserva preço anterior',()=>{
 const before=interpretar([{label:'Produtos',rows:[['Código','Produto','Preço R$','Custo R$'],['P02','Marmita','22,00','12,50']]}],[],origem);
 const after=interpretar([{label:'Atualização',rows:[['Código','Produto','Preço R$'],['P02','Marmita','23,00']]}],[],origem);
 const changes=reconciliar(vazio(),[...before.items,...after.items]);assert.equal(changes.length,1);assert.equal(changes[0].conflito,true);assert.equal(changes[0].anterior.precoCentavos,2200);assert.equal(changes[0].dados.precoCentavos,2300);
 const d=aplicarImportacao(vazio(),before.items);const next=aplicarImportacao(d,reconciliar(d,after.items));assert.equal(next.produtos.length,1);assert.equal(next.produtos[0].precoCentavos,2300);assert.equal(next.produtos[0].historicoPrecos[0].precoCentavos,2200);
});
test('reimportação idêntica não duplica cadastros',()=>{const t=interpretar([{label:'Pontos',rows:[['Código','Nome'],['1','Loja']]}],[],origem);const d=aplicarImportacao(vazio(),t.items);assert.equal(reconciliar(d,t.items).length,0);});
test('histórico importado permanece preparação, não altera saldos',()=>{const r=interpretar([{label:'Vendas',rows:[['ID','Data','Ponto','Modalidade','Valor R$'],['1','2026-12-25','Loja','Pix','10,00']]}],[],origem);const d=aplicarImportacao(vazio(),r.items);assert.equal(d.preparacao[0].valorCentavos,1000);assert.equal(d.contas.length,0);});
