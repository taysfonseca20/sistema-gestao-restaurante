const ativos=(dados,k)=>(dados[k]||[]).filter(x=>x.status!=='inativo');
export const produtoCalculavel=p=>p.status!=='inativo'&&Number.isFinite(p.precoCentavos)&&p.precoCentavos>0&&Number.isFinite(p.custoCentavos)&&p.custoCentavos>=0;
export function progressoCadastro(dados){
 const produtos=ativos(dados,'produtos');
 const steps=[
 ['Dados da empresa','empresa','store',['nomeFantasia','razaoSocial','cnpj'].some(k=>String(dados.empresa?.[k]?.valor||'').trim())],
 ['Pontos de venda','pontos','pin',ativos(dados,'pontos').length>0],
 ['Maquininhas e benefícios','equipamentos','card',ativos(dados,'equipamentos').length>0&&ativos(dados,'operadoras').length>0],
 ['Produtos e custos','produtos','box',produtos.length>0&&produtos.every(produtoCalculavel)],
 ['Fornecedores e contas','fornecedores','truck',ativos(dados,'fornecedores').length>0&&ativos(dados,'contas').length>0]
 ].map(([label,route,icon,done])=>({label,route,icon,done:!!done}));
 const done=steps.filter(s=>s.done).length;
 const started=Object.values(dados.empresa||{}).some(x=>String(x?.valor||'').trim())||Object.values(dados).some(x=>Array.isArray(x)&&x.length>0)||!!dados.identidade?.logo;
 return {steps,done,started,priced:produtos.filter(produtoCalculavel).length};
}
