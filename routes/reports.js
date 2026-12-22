const express = require('express');
const { percentNumber, formatPercent } = require('../lib/formatNumbers');
const { getDb, userRef } = require('../database/mongo');
const asyncHandler = require('../middleware/asyncHandler');
const { validDate } = require('../lib/validation');
const { goalsWithBalances } = require('../lib/goalBalances');
const { validatePreferredCurrency } = require('./settings');
const { buildPdfReport } = require('../services/pdfReport');
const router = express.Router();
const TYPES = ['transactions','income','expenses','category-spending','savings-contributions'];
const MAX_CSV_ROWS = 25000;
const MAX_PDF_TRANSACTIONS = 10000;
const MAX_PDF_GOALS = 500;
function tooLarge(res, format) { return res.status(413).json({ error: `This ${format} is too large. Narrow the date range and try again.` }); }
function range(query) {
  if (query.month || query.year) {
    const year=Number(query.year);
    if (!query.month && Number.isInteger(year) && year>=2000 && year<=2100) return {from:`${year}-01-01`,to:`${year}-12-31`};
    const month=Number(query.month);
    if(!Number.isInteger(month)||month<1||month>12||!Number.isInteger(year)||year<2000||year>2100)return null;
    return {from:`${year}-${String(month).padStart(2,'0')}-01`,to:new Date(Date.UTC(year,month,0)).toISOString().slice(0,10)};
  }
  if(!validDate(query.from)||!validDate(query.to)||query.from>query.to)return null;
  return {from:query.from,to:query.to};
}
const NUMERIC_RE = /^-?\d+(?:\.\d+)?$/;
function csvCell(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? `"${String(value)}"` : '""';
  let text = value == null ? '' : String(value);
  if (!NUMERIC_RE.test(text.trim()) && /^[\s]*[=+@\-\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}
function csvDate(value) {
  if (!value) return '';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10);
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10);
}
function csv(rows, headers) { return [headers.map(csvCell).join(','),...rows.map(row=>headers.map((key)=>csvCell(row[key])).join(','))].join('\r\n'); }
function csvRows(rows) { return rows.map((row) => row.map(csvCell).join(',')).join('\r\n'); }
async function periodBudget(db,userId,period){const [sy,sm]=period.from.split('-').map(Number),[ey,em]=period.to.split('-').map(Number);const filter=sy===ey?{userId,year:sy,month:{$gte:sm,$lte:em}}:{userId,$or:[{year:sy,month:{$gte:sm}},{year:{$gt:sy,$lt:ey}},{year:ey,month:{$lte:em}}]};const rows=await db.collection('budgets').find(filter).toArray();return rows.reduce((sum,row)=>sum+(Number(row.amount)||0),0);}
async function getPreferredCurrency(db,userId) {
  const user=await db.collection('users').findOne({_id:userId},{projection:{preferredCurrency:1}});
  return validatePreferredCurrency(user?.preferredCurrency)||'USD';
}
async function dataFor(db,userId,period,type) {
  const dateQuery={userId,date:{$gte:period.from,$lte:period.to}};
  if(type==='savings-contributions')return db.collection('savingsContributions').find({userId,date:dateQuery.date}).sort({date:1}).limit(MAX_CSV_ROWS+1).toArray();
  if(type==='income')return db.collection('incomes').find(dateQuery).sort({date:1}).limit(MAX_CSV_ROWS+1).toArray();
  if(type==='expenses')return db.collection('expenses').find(dateQuery).sort({date:1}).limit(MAX_CSV_ROWS+1).toArray();
  if(type==='category-spending')return db.collection('expenses').aggregate([{$match:dateQuery},{$group:{_id:'$category',amount:{$sum:'$amount'},count:{$sum:1}}},{$sort:{amount:-1}}]).toArray();
  const [expenses,incomes]=await Promise.all([db.collection('expenses').find(dateQuery).limit(MAX_CSV_ROWS+1).toArray(),db.collection('incomes').find(dateQuery).limit(MAX_CSV_ROWS+1).toArray()]);
  return [...expenses.map(x=>({...x,type:'expense'})),...incomes.map(x=>({...x,type:'income'}))].sort((a,b)=>a.date.localeCompare(b.date));
}
router.get('/preview',asyncHandler(async(req,res)=>{
  const period=range(req.query); if(!period)return res.status(400).json({error:'Choose a valid month or date range.'});
  const userId=userRef(req.session.userId),db=getDb();
  const currency=await getPreferredCurrency(db,userId);
  const [expenses,incomes,budget,categories,rawGoals]=await Promise.all([
    db.collection('expenses').find({userId,date:{$gte:period.from,$lte:period.to}}).limit(MAX_PDF_TRANSACTIONS+1).toArray(),
    db.collection('incomes').find({userId,date:{$gte:period.from,$lte:period.to}}).limit(MAX_PDF_TRANSACTIONS+1).toArray(),
    periodBudget(db,userId,period),
    db.collection('expenses').aggregate([{$match:{userId,date:{$gte:period.from,$lte:period.to}}},{$group:{_id:'$category',amount:{$sum:'$amount'}}},{$sort:{amount:-1}}]).toArray(),
    db.collection('savingsGoals').find({userId}).sort({createdAt:-1,_id:-1}).limit(MAX_PDF_GOALS+1).toArray(),
  ]);
  if(expenses.length+incomes.length>MAX_PDF_TRANSACTIONS||rawGoals.length>MAX_PDF_GOALS)return tooLarge(res,'report preview');
  const goals=await goalsWithBalances(db,userId,rawGoals);
  const income=incomes.reduce((s,x)=>s+x.amount,0),spent=expenses.reduce((s,x)=>s+x.amount,0);
  res.json({period,currency,...{income,expenses:spent,net:income-spent,savingsRate:income>0?(income-spent)/income*100:null,budget,budgetMonths:((Number(period.to.slice(0,4))-Number(period.from.slice(0,4)))*12+Number(period.to.slice(5,7))-Number(period.from.slice(5,7))+1),transactionCount:incomes.length+expenses.length,categories:categories.map(x=>({category:x._id,amount:x.amount})),goals:goals.map(g=>({title:g.title,target:Number(g.targetAmount),saved:Number(g.savedAmount??g.openingBalance)||0}))}});
}));
router.get('/csv',asyncHandler(async(req,res)=>{
  const period=range(req.query),type=req.query.type||'transactions'; if(!period)return res.status(400).json({error:'Choose a valid month or date range.'}); if(!TYPES.includes(type))return res.status(400).json({error:'Choose a supported CSV report type.'});
  const db=getDb(), userId=userRef(req.session.userId), dateQuery={userId,date:{$gte:period.from,$lte:period.to}};
  const currency=await getPreferredCurrency(db,userId);
  if(type==='category-spending') { const count=await db.collection('expenses').countDocuments(dateQuery); if(count>MAX_CSV_ROWS)return tooLarge(res,'CSV export'); }
  else { const collection=type==='income'?'incomes':type==='savings-contributions'?'savingsContributions':'expenses'; const count=await db.collection(collection).countDocuments(dateQuery); if(count>MAX_CSV_ROWS)return tooLarge(res,'CSV export'); if(type==='transactions'){const other=await db.collection('incomes').countDocuments(dateQuery);if(count+other>MAX_CSV_ROWS)return tooLarge(res,'CSV export');} }
  if(type==='transactions'){
    const [expenses,incomes,budget,categories,rawGoals]=await Promise.all([
      db.collection('expenses').find(dateQuery).sort({date:1,_id:1}).limit(MAX_CSV_ROWS+1).toArray(),
      db.collection('incomes').find(dateQuery).sort({date:1,_id:1}).limit(MAX_CSV_ROWS+1).toArray(),
      periodBudget(db,userId,period),
      db.collection('expenses').aggregate([{$match:dateQuery},{$group:{_id:'$category',amount:{$sum:'$amount'},count:{$sum:1}}},{$sort:{amount:-1}}]).toArray(),
      db.collection('savingsGoals').find({userId}).sort({createdAt:-1,_id:-1}).limit(MAX_PDF_GOALS+1).toArray(),
    ]);
    if(expenses.length+incomes.length>MAX_CSV_ROWS||rawGoals.length>MAX_PDF_GOALS)return tooLarge(res,'CSV export');
    const goals=await goalsWithBalances(db,userId,rawGoals);
    const totalIncome=incomes.reduce((s,x)=>s+(Number(x.amount)||0),0);
    const totalExpenses=expenses.reduce((s,x)=>s+(Number(x.amount)||0),0);
    const net=totalIncome-totalExpenses;
    const savingsRate=totalIncome>0?formatPercent(net/totalIncome*100):'Unavailable';
    const combined=[
      ...expenses.map((x)=>({...x,type:'Expense',signedAmount:-Math.abs(Number(x.amount)||0)})),
      ...incomes.map((x)=>({...x,type:'Income',signedAmount:Math.abs(Number(x.amount)||0)})),
    ].sort((a,b)=>csvDate(a.date).localeCompare(csvDate(b.date)));
    const lines=[
      ['Report Summary','Value'],
      ['Currency',currency],
      ['Period Start',period.from],
      ['Period End',period.to],
      ['Prepared Date',new Date().toISOString().slice(0,10)],
      ['Total Income',totalIncome.toFixed(2)],
      ['Total Expenses',totalExpenses.toFixed(2)],
      ['Net Cash Flow',net.toFixed(2)],
      ['Savings Rate',savingsRate],
      ['Period Budget',Number(budget||0).toFixed(2)],
      ['Transaction Count',String(combined.length)],
      [],
      ['Spending by Category','Amount', 'Currency','Share (%)','Transactions'],
      ...(categories.length?categories.map((row)=>{const amt=Number(row.amount)||0;const share=totalExpenses>0?percentNumber((amt/totalExpenses)*100):'0';return [row._id||'Other',amt.toFixed(2),currency,share,String(row.count||0)];}):[['No expenses in period','0.00',currency,'0','0']]),
      [],
      ['Savings Goals','Saved Amount','Target Amount','Currency','Progress (%)','Deadline'],
      ...(goals.length?goals.map((goal)=>{const saved=Number(goal.savedAmount??goal.openingBalance)||0;const target=Number(goal.targetAmount)||0;const pct=target>0?percentNumber((saved/target)*100):'0';return [goal.title||'',saved.toFixed(2),target.toFixed(2),currency,pct,csvDate(goal.deadline)];}):[['No savings goals','','',currency,'','']]),
      [],
      ['Date','Type','Title','Category','Amount','Currency','Signed Amount','Description'],
      ...combined.map((r)=>[csvDate(r.date),r.type,r.title||'',r.category||'',(Number(r.amount)||0).toFixed(2),currency,r.signedAmount.toFixed(2),r.description||'']),
    ];
    return sendCsv(res,csvRows(lines),type);
  }
  const rows=await dataFor(db,userId,period,type); if(rows.length>MAX_CSV_ROWS)return tooLarge(res,'CSV export');
  if(type==='category-spending'){
    const totalSpent=rows.reduce((sum,r)=>sum+(Number(r.amount)||0),0);
    const normalized=rows.map(({_id,amount,count})=>{const amt=Number(amount)||0;return {category:_id||'Other',amount:amt.toFixed(2),currency,count:String(count||0),share_percent:totalSpent>0?percentNumber((amt/totalSpent)*100):'0'};});
    return sendCsv(res,csv(normalized,['category','amount','currency','count','share_percent']),type);
  }
  if(type==='savings-contributions'){
    const goalIds=[...new Set(rows.map(r=>r.goalId))],goals=await getDb().collection('savingsGoals').find({_id:{$in:goalIds},userId:userRef(req.session.userId)}).toArray(),names=new Map(goals.map(g=>[String(g._id),g.title]));
    const normalized=rows.map(r=>({date:csvDate(r.date),goal:names.get(String(r.goalId))||'',type:r.type||'',amount:(Number(r.amount)||0).toFixed(2),currency,description:r.description||''}));
    return sendCsv(res,csv(normalized,['date','goal','type','amount','currency','description']),type);
  }
  const normalized=rows.map(r=>({date:csvDate(r.date),type:type==='income'?'Income':'Expense',title:r.title||'',category:r.category||'',amount:(Number(r.amount)||0).toFixed(2),currency,description:r.description||''}));
  sendCsv(res,csv(normalized,['date','type','title','category','amount','currency','description']),type);
}));
function sendCsv(res,body,type){res.set({'Content-Type':'text/csv; charset=utf-8','Content-Disposition':`attachment; filename="spendwise-${type}-${new Date().toISOString().slice(0,10)}.csv"`});res.send(`\uFEFF${body}`);}
router.get('/pdf',asyncHandler(async(req,res)=>{
  const period=range(req.query);if(!period)return res.status(400).json({error:'Choose a valid month or date range.'});
  const userId=userRef(req.session.userId),db=getDb();
  const currency=await getPreferredCurrency(db,userId);
  const rangeFilter={userId,date:{$gte:period.from,$lte:period.to}};
  const [expenseCount,incomeCount]=await Promise.all([db.collection('expenses').countDocuments(rangeFilter),db.collection('incomes').countDocuments(rangeFilter)]);
  if(expenseCount+incomeCount>MAX_PDF_TRANSACTIONS)return tooLarge(res,'PDF export');
  const [expenses,incomes,budget,categories,rawGoals]=await Promise.all([
    db.collection('expenses').find({userId,date:{$gte:period.from,$lte:period.to}}).sort({date:1}).limit(MAX_PDF_TRANSACTIONS+1).toArray(),db.collection('incomes').find({userId,date:{$gte:period.from,$lte:period.to}}).sort({date:1}).limit(MAX_PDF_TRANSACTIONS+1).toArray(),
    periodBudget(db,userId,period),
    db.collection('expenses').aggregate([{$match:{userId,date:{$gte:period.from,$lte:period.to}}},{$group:{_id:'$category',amount:{$sum:'$amount'}}},{$sort:{amount:-1}}]).toArray(),db.collection('savingsGoals').find({userId}).sort({createdAt:-1,_id:-1}).limit(MAX_PDF_GOALS+1).toArray(),
  ]);
  if(expenses.length+incomes.length>MAX_PDF_TRANSACTIONS||rawGoals.length>MAX_PDF_GOALS)return tooLarge(res,'PDF export');
  const goals=await goalsWithBalances(db,userId,rawGoals);
  const pdf=await buildPdfReport({period,expenses,incomes,budget,categories,goals,currency});
  res.set({'Content-Type':'application/pdf','Content-Disposition':`attachment; filename="spendwise-report-${period.from}-${period.to}.pdf"`});res.send(pdf);
}));
module.exports=router;module.exports.range=range;module.exports.csv=csv;module.exports.csvRows=csvRows;module.exports.csvCell=csvCell;module.exports.csvDate=csvDate;module.exports.MAX_CSV_ROWS=MAX_CSV_ROWS;module.exports.MAX_PDF_TRANSACTIONS=MAX_PDF_TRANSACTIONS;module.exports.MAX_PDF_GOALS=MAX_PDF_GOALS;
