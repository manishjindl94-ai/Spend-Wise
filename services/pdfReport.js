const PDFDocument = require('pdfkit');
const { formatPercent } = require('../lib/formatNumbers');
function formatMoney(value, currency = 'USD') {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency, currencyDisplay: 'code' }).format(Number(value || 0));
}

function buildPdfReport({ period, expenses, incomes, budget, categories, goals, currency = 'USD' }) {
  return new Promise((resolve, reject) => {
    const money = (value) => formatMoney(value, currency);
    const doc=new PDFDocument({margin:48,size:'A4',bufferPages:true}),chunks=[];
    doc.on('data',chunk=>chunks.push(chunk));doc.on('error',reject);doc.on('end',()=>resolve(Buffer.concat(chunks)));
    const green='#087f5b',ink='#18332d',muted='#63736e';
    doc.font('Helvetica-Bold').fontSize(22).fillColor(green).text('SpendWise',{continued:true}).fillColor(ink).text('  Financial Report');doc.moveDown(.25);doc.font('Helvetica').fontSize(10).fillColor(muted).text(`${period.from} to ${period.to} · Prepared ${new Date().toISOString().slice(0,10)}`);doc.moveDown();
    const totalIncome=incomes.reduce((sum,row)=>sum+Number(row.amount||0),0),totalExpenses=expenses.reduce((sum,row)=>sum+Number(row.amount||0),0),net=totalIncome-totalExpenses;
    doc.font('Helvetica-Bold').fontSize(13).fillColor(ink).text('Financial summary');doc.moveDown(.5);
    const savingsRate=totalIncome>0?formatPercent(net/totalIncome*100):'Unavailable (no income recorded)';
    for(const [label,value] of [['Total income',money(totalIncome)],['Total expenses',money(totalExpenses)],['Net cash flow',money(net)],['Savings rate',savingsRate],['Budget(s) in report period',money(budget)]]){const y=doc.y;doc.font('Helvetica').fontSize(10).fillColor(muted).text(label,48,y,{width:250});doc.fillColor(ink).text(value,300,y,{width:247,align:'right'});doc.y=y+16;}
    function section(title,rows,cols){if(doc.y>690)doc.addPage();doc.moveDown(.8).font('Helvetica-Bold').fontSize(13).fillColor(ink).text(title);doc.moveDown(.35);const widths=cols.map(()=> (doc.page.width-doc.page.margins.left-doc.page.margins.right)/cols.length);function header(){const y=doc.y;doc.font('Helvetica-Bold').fontSize(8).fillColor(green);cols.forEach((c,i)=>doc.text(c,doc.page.margins.left+widths.slice(0,i).reduce((a,b)=>a+b,0),y,{width:widths[i],lineBreak:false}));doc.y=y+14;}
      header();for(const row of rows){if(doc.y>740){doc.addPage();header();}const y=doc.y;doc.font('Helvetica').fontSize(8).fillColor(ink);cols.forEach((c,i)=>doc.text(String(row[c]??''),doc.page.margins.left+widths.slice(0,i).reduce((a,b)=>a+b,0),y,{width:widths[i],height:30,ellipsis:true,lineBreak:false}));doc.y=y+13;doc.strokeColor('#e1e9e5').moveTo(doc.page.margins.left,doc.y).lineTo(doc.page.width-doc.page.margins.right,doc.y).stroke();doc.moveDown(.3);}}
    section('Spending by category',categories.map(row=>({Category:row._id,Amount:money(row.amount)})),['Category','Amount']);
    section('Income breakdown',incomes.map(row=>({Date:row.date,Source:row.title,Category:row.category,Amount:money(row.amount)})),['Date','Source','Category','Amount']);
    section('Savings goals',goals.map(goal=>({Goal:goal.title,Saved:money(goal.savedAmount??goal.openingBalance),Target:money(goal.targetAmount)})),['Goal','Saved','Target']);
    section('Transactions',[...expenses.map(row=>({Date:row.date,Type:'Expense',Description:row.title,Category:row.category,Amount:money(row.amount)})),...incomes.map(row=>({Date:row.date,Type:'Income',Description:row.title,Category:row.category,Amount:money(row.amount)}))].sort((a,b)=>a.Date.localeCompare(b.Date)),['Date','Type','Description','Category','Amount']);
    const pages=doc.bufferedPageRange();for(let i=pages.start;i<pages.start+pages.count;i++){doc.switchToPage(i);doc.font('Helvetica').fontSize(8).fillColor(muted).text(`SpendWise · Confidential · Page ${i+1} of ${pages.count}`,48,doc.page.height-32,{align:'center',width:doc.page.width-96});}
    doc.end();
  });
}
module.exports={buildPdfReport,formatMoney};
