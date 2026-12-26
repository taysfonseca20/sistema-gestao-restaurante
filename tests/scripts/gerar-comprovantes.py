"""Somente dados fictícios; gera material reproduzível para homologação."""
from pathlib import Path
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import A5
from docx import Document
from openpyxl import Workbook
from PIL import Image
import subprocess,csv
out=Path('tests/fixtures/comprovantes');out.mkdir(exist_ok=True)
rows=[
 ['Unidade Centro','CENTRO-01','Crédito','180,00'],['Unidade Centro','CENTRO-01','Pix','150,00'],['Unidade Centro','CENTRO-01','ValeCard','60,00'],['Unidade Centro','CENTRO-01','Ticket VR','100,00'],['Unidade Centro','CENTRO-02','Débito','120,00'],['Unidade Centro','','Dinheiro','90,00'],
 ['Unidade Jardim','JARDIM-01','Crédito','240,00'],['Unidade Jardim','JARDIM-01','Débito','160,00'],['Unidade Jardim','JARDIM-01','Pix','135,00'],['Unidade Jardim','JARDIM-02','Vale Shopping','80,00'],['Unidade Jardim','','Dinheiro','65,00'],
 ['Unidade Praça','PRACA-01','Crédito','130,00'],['Unidade Praça','PRACA-01','Débito','70,00'],['Unidade Praça','PRACA-01','Pix','100,00'],['Unidade Praça','','Dinheiro','100,00']]
def receipt(name,lines,photo=True):
 p=out/(name+'.pdf'); c=canvas.Canvas(str(p),pagesize=A5);y=540;c.setFont('Helvetica',15)
 for line in ['DOCUMENTO FICTÍCIO — TESTE']+lines:
  c.drawString(18,y,line);y-=30
  if y<25:c.showPage();c.setFont('Helvetica',15);y=540
 c.save();(out/(name+'.txt')).write_text('\n'.join(lines),encoding='utf-8')
 if photo:subprocess.run(['pdftoppm','-f','1','-singlefile','-r','170','-png',str(p),str(out/name)],check=True)
for point,eq in dict.fromkeys((r[0],r[1]) for r in rows):
 v=[r for r in rows if r[:2]==[point,eq]];label=eq or point.split()[-1]+'-DINHEIRO'
 total=sum(int(x[3].replace(',','')) for x in v)
 receipt(label,['Relatório de vendas','Data: 18/12/2026','Ponto: '+point,'Terminal: '+(eq or 'Caixa físico')]+[x[2]+' R$ '+x[3] for x in v]+['Total R$ '+f'{total/100:.2f}'.replace('.',',')])
for point,amounts in [('Centro',[50,70,100]),('Jardim',[30,85,80]),('Praça',[25,60,50])]:
 for i,v in enumerate(amounts):receipt('Nota-'+point+'-'+str(i+1),['Nota de compra','Data: 18/12/2026','Ponto: Unidade '+point,'Fornecedor: Mercado Exemplo','Documento: TESTE-'+point+'-'+str(i+1),'Total R$ '+f'{v},00'],photo=i==0)
receipt('Beneficio-incompativel',['Relatório de vendas','Ponto: Unidade Praça','Terminal: PRACA-01','ValeCard R$ 30,00'])
receipt('Campo-ilegivel',['Relatório de vendas','Ponto: Unidade Centro','Terminal: CENTRO-01','Crédito R$ ???'])
receipt('Divergencia',['Relatório de vendas','Ponto: Unidade Centro','Terminal: CENTRO-01','Crédito R$ 180,00','Total R$ 170,00'])
import shutil
shutil.copyfile(out/'CENTRO-01.png',out/'CENTRO-01-copia.png')
im=Image.open(out/'CENTRO-01.png').convert('RGB');im.save(out/'CENTRO-01-digitalizado.pdf')
headers=['Ponto','Terminal','Modalidade','Bruto','Data']
data=[r+['18/12/2026'] for r in rows]
with (out/'Tres-pontos.csv').open('w',newline='',encoding='utf-8-sig') as f:
 w=csv.writer(f,delimiter=';');w.writerow(headers);w.writerows(data)
d=Document();d.add_heading('Essência & Sabor — fechamento fictício',0);t=d.add_table(rows=1,cols=len(headers))
for c,v in zip(t.rows[0].cells,headers):c.text=v
for r in data:
 for c,v in zip(t.add_row().cells,r):c.text=v
d.save(out/'Tres-pontos.docx')
w=Workbook();s=w.active;s.title='Vendas';s.append(headers)
for r in data:s.append(r)
w.save(out/'Tres-pontos.xlsx')
(out/'LEIA-ME.txt').write_text('Dados fictícios de 18/12/2026. Vendas totais R$ 1.780,00. Cada terminal tem seu comprovante. Arquivos duplicado, divergente, benefício incompatível e ilegível são casos negativos. Não contabilize na empresa real. As notas sintéticas representam despesas dos três pontos; conferir situação de pagamento conforme fixture original.\n',encoding='utf-8')
