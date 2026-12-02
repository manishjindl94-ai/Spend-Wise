#!/usr/bin/env node
const path = require('path');
const crypto = require('crypto');
const { openSqliteSource } = require('../database/db');
const { connectMongo, getDb, closeMongo, ObjectId } = require('../database/mongo');

const args = process.argv.slice(2);
const execute = args.includes('--execute');
function option(name, fallback) { const i=args.indexOf(name); return i>=0?args[i+1]:fallback; }
const sourcePath=path.resolve(option('--sqlite',path.join(__dirname,'../database/spendwise.db')));
const backupPath=option('--backup-file');
const stableId=(collection,id)=>new ObjectId(crypto.createHash('sha256').update(`${collection}:${id}`).digest('hex').slice(0,24));
const dateValue=(value)=>value?new Date(value):null;
function readTable(source,name){return source.prepare(`SELECT * FROM "${name.replaceAll('"','""')}"`).all();}
function hasTable(source,name){return source.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name)!=null;}
function columns(source,name){return source.prepare(`PRAGMA table_info("${name}")`).all().map(c=>c.name);}
function countByTable(source){const out={};for(const name of ['users','expenses','incomes','budgets','category_budgets','savings_goals','savings_contributions','recurring_transactions','recurring_occurrences'])out[name]=hasTable(source,name)?source.prepare(`SELECT COUNT(*) n FROM "${name}"`).get().n:0;return out;}
function normalize(source){
 const counts=countByTable(source), rows={};
 for(const name of Object.keys(counts)) rows[name]=hasTable(source,name)?readTable(source,name):[];
 return {counts,rows,tables:source.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map(x=>x.name)};
}
function referenceErrors(data){
 const errors=[], users=new Map(data.rows.users.map(r=>[r.id,r.id])), expenses=new Map(data.rows.expenses.map(r=>[r.id,r.user_id])), incomes=new Map(data.rows.incomes.map(r=>[r.id,r.user_id])), goals=new Map(data.rows.savings_goals.map(r=>[r.id,r.user_id])), schedules=new Map(data.rows.recurring_transactions.map(r=>[r.id,r.user_id]));
 for(const table of ['expenses','incomes','budgets','category_budgets','savings_goals','recurring_transactions','savings_contributions'])for(const row of data.rows[table])if(!users.has(row.user_id))errors.push({table,id:row.id,reference:'user_id'});
 for(const row of data.rows.savings_contributions)if(!goals.has(row.goal_id)||goals.get(row.goal_id)!==row.user_id)errors.push({table:'savings_contributions',id:row.id,reference:'goal_id'});
 for(const row of data.rows.recurring_occurrences){const scheduleOwner=schedules.get(row.schedule_id), targetMap=row.transaction_type==='income'?incomes:row.transaction_type==='expense'?expenses:null;if(scheduleOwner===undefined||scheduleOwner!==row.user_id||!targetMap||targetMap.get(row.transaction_id)!==row.user_id)errors.push({table:'recurring_occurrences',id:row.id,reference:'schedule_or_transaction'});}
 return errors;
}
async function main(){
 const source=openSqliteSource(sourcePath);
 try {
   const data=normalize(source);
   const integrity=source.pragma('integrity_check',{simple:true});
   if(integrity!=='ok')throw new Error(`SQLite integrity check failed: ${integrity}`);
   const sqliteForeignKeyErrors=source.pragma('foreign_key_check');
   const ownershipReferenceErrors=referenceErrors(data);
   let backupCheck=null;
   if(backupPath){const backup=openSqliteSource(path.resolve(backupPath));try{const check=backup.pragma('integrity_check',{simple:true});const counts=countByTable(backup);backupCheck={path:path.resolve(backupPath),integrity:check,countsMatch:JSON.stringify(counts)===JSON.stringify(data.counts),counts};if(check!=='ok'||!backupCheck.countsMatch)throw new Error('Backup integrity or record counts do not match the SQLite source.');}finally{backup.close();}}
   console.log(JSON.stringify({mode:execute?'EXECUTE':'DRY RUN',source:sourcePath,integrity,sqliteForeignKeyErrors:sqliteForeignKeyErrors.length,ownershipReferenceErrors,tables:data.tables,sourceCounts:data.counts,backup:backupCheck},null,2));
   if(sqliteForeignKeyErrors.length||ownershipReferenceErrors.length){process.exitCode=2;throw new Error('SQLite source contains broken ownership or relationship references.');}
   if(!execute){console.log('Dry run only. No database writes were made.');return;}
   if(!backupPath)throw new Error('Execution requires --backup-file pointing to a verified SQLite backup.');
   console.log('Verified backup integrity and source table counts.');
   await connectMongo(); const db=getDb(); const idFor=(table,id)=>stableId(table,id); const owner=(row)=>idFor('users',row.user_id);
   const migrationErrors=[]; let migrated={}; const expectedSourceIds={};
   const upsert=async(collection,docs)=>{expectedSourceIds[collection]=docs.map(doc=>doc.sourceId).filter(Boolean);let n=0;for(const doc of docs){try{await db.collection(collection).updateOne({_id:doc._id,sourceId:doc.sourceId},{$setOnInsert:doc},{upsert:true});n++;}catch(error){migrationErrors.push({collection,sourceId:doc.sourceId,error:error.message});}}migrated[collection]=n;};
   await upsert('users',data.rows.users.map(r=>({_id:idFor('users',r.id),sourceId:`users:${r.id}`,name:r.name,email:String(r.email).trim().toLowerCase(),password:r.password,createdAt:dateValue(r.created_at)||new Date()})));
   await upsert('expenses',data.rows.expenses.map(r=>({_id:idFor('expenses',r.id),sourceId:`expenses:${r.id}`,userId:owner(r),title:r.title,amount:Number(r.amount),category:r.category,date:r.date,description:r.description||null,createdAt:dateValue(r.created_at)||new Date()})));
   await upsert('incomes',data.rows.incomes.map(r=>({_id:idFor('incomes',r.id),sourceId:`incomes:${r.id}`,userId:owner(r),title:r.title,amount:Number(r.amount),category:r.category,date:r.date,description:r.description||null,createdAt:dateValue(r.created_at)||new Date()})));
   await upsert('budgets',data.rows.budgets.map(r=>({_id:idFor('budgets',r.id),sourceId:`budgets:${r.id}`,userId:owner(r),month:Number(r.month),year:Number(r.year),amount:Number(r.amount),createdAt:dateValue(r.created_at)||new Date(),updatedAt:dateValue(r.updated_at)||new Date()})));
   await upsert('categoryBudgets',data.rows.category_budgets.map(r=>({_id:idFor('category_budgets',r.id),sourceId:`category_budgets:${r.id}`,userId:owner(r),category:r.category,month:Number(r.month),year:Number(r.year),amount:Number(r.amount),createdAt:dateValue(r.created_at)||new Date(),updatedAt:dateValue(r.updated_at)||new Date()})));
   await upsert('savingsGoals',data.rows.savings_goals.map(r=>({_id:idFor('savings_goals',r.id),sourceId:`savings_goals:${r.id}`,userId:owner(r),title:r.title,targetAmount:Number(r.target_amount),openingBalance:Number(r.saved_amount)||0,savedAmount:Number(r.saved_amount)||0,openingBalanceAt:dateValue(r.created_at)||new Date(),deadline:r.deadline||null,description:r.description||null,createdAt:dateValue(r.created_at)||new Date(),updatedAt:dateValue(r.updated_at)||new Date()})));
   const scheduleRows=data.rows.recurring_transactions;
   await upsert('recurringTransactions',scheduleRows.map(r=>({_id:idFor('recurring_transactions',r.id),sourceId:`recurring_transactions:${r.id}`,userId:owner(r),type:r.type,title:r.title,amount:Number(r.amount),category:r.category,description:r.description||null,frequency:r.frequency,startDate:r.start_date,endDate:r.end_date||null,nextDueDate:r.next_due_date,anchorDay:Number(r.anchor_day),anchorMonth:Number(r.anchor_month),status:r.status,createdAt:dateValue(r.created_at)||new Date(),updatedAt:dateValue(r.updated_at)||new Date()})));
   await upsert('recurringOccurrences',data.rows.recurring_occurrences.map(r=>({_id:idFor('recurring_occurrences',r.id),sourceId:`recurring_occurrences:${r.id}`,scheduleId:idFor('recurring_transactions',r.schedule_id),userId:idFor('users',scheduleRows.find(s=>s.id===r.schedule_id)?.user_id),dueDate:r.due_date,transactionType:r.transaction_type,transactionId:idFor(r.transaction_type==='income'?'incomes':'expenses',r.transaction_id),createdAt:dateValue(r.created_at)||new Date()})));
   await upsert('savingsContributions',data.rows.savings_contributions.map(r=>({_id:idFor('savings_contributions',r.id),sourceId:`savings_contributions:${r.id}`,userId:owner(r),goalId:idFor('savings_goals',r.goal_id),type:r.type,amount:Number(r.amount),date:r.date,description:r.description||null,createdAt:dateValue(r.created_at)||new Date(),updatedAt:dateValue(r.updated_at)||new Date()})));
   const destination={};for(const [collection,sourceIds] of Object.entries(expectedSourceIds))destination[collection]=await db.collection(collection).countDocuments({sourceId:{$in:sourceIds}});
   const ownershipErrors=[];
   for(const collection of ['expenses','incomes','budgets','categoryBudgets','savingsGoals','recurringTransactions','savingsContributions']){const bad=await db.collection(collection).countDocuments({sourceId:{$exists:true},userId:{$nin:await db.collection('users').distinct('_id')}});if(bad)ownershipErrors.push({collection,orphanCount:bad});}
   const countMismatches=Object.entries(migrated).filter(([collection,count])=>destination[collection]!==count).map(([collection,count])=>({collection,migrated:count,destination:destination[collection]}));
   const passwordHashMismatches=[];for(const row of data.rows.users){const found=await db.collection('users').findOne({_id:idFor('users',row.id)},{projection:{password:1}});if(found?.password!==row.password)passwordHashMismatches.push({sourceId:`users:${row.id}`});}
   console.log(JSON.stringify({migrated,sourceCounts:data.counts,destinationSourceRecords:destination,countMismatches,passwordHashMismatches,errors:migrationErrors,ownershipErrors},null,2));
   if(migrationErrors.length||ownershipErrors.length||countMismatches.length||passwordHashMismatches.length||Object.values(data.counts).reduce((a,b)=>a+b,0)!==Object.values(migrated).reduce((a,b)=>a+b,0))process.exitCode=2;
 } finally {source.close();if(execute)await closeMongo();}
}
main().catch(async error=>{console.error(`Migration failed: ${error.message}`);if(execute)await closeMongo().catch(()=>{});process.exitCode=1;});
