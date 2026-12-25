import test from 'node:test';
import assert from 'node:assert/strict';
import {vazio} from '../js/cloud.js';
import {progressoCadastro,produtoCalculavel} from '../js/progresso.js';
test('novo estabelecimento começa com cinco etapas não preenchidas',()=>{
 const r=progressoCadastro(vazio());
 assert.equal(r.steps.length,5);assert.equal(r.done,0);assert.equal(r.started,false);assert.equal(r.priced,0);
});
test('progresso reflete dados reais, inclusive reativação e custos',()=>{
 const d=vazio();d.empresa.nomeFantasia={valor:'Teste'};d.pontos=[{status:'inativo'}];d.produtos=[{precoCentavos:2000}];
 assert.equal(progressoCadastro(d).done,1);
 d.pontos[0].status='confirmado';d.produtos[0].custoCentavos=1200;d.equipamentos=[{}];d.operadoras=[{}];d.fornecedores=[{}];d.contas=[{}];
 assert.equal(progressoCadastro(d).done,5);assert.equal(progressoCadastro(d).priced,1);
 assert.equal(produtoCalculavel({precoCentavos:100,custoCentavos:-1}),false);
});
test('histórico existente não retorna ao onboarding inicial',()=>{const d=vazio();d.preparacao=[{nome:'Histórico'}];assert.equal(progressoCadastro(d).started,true);});
